"""ForgeAI Studio backend routes — Decision Journal, Phase Gates 0-5, Headroom metrics, and capability probe.

Mounted at ``/api/forge/*`` inside ``hermes_cli.web_server`` so every route
automatically inherits Hermes's canonical session-token authentication middleware.
All blocking file I/O and local HTTP telemetry probes run via ``asyncio.to_thread``.
"""

from __future__ import annotations

import asyncio
import datetime
import json
import logging
import mimetypes
import os
import re
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import FileResponse, PlainTextResponse

from agent.headroom_proxy import DEFAULT_HEADROOM_PORT
from hermes_cli import forge_gates
from hermes_cli.web_models import (
    ForgeDecisionRecallBody,
    ForgeDecisionStatusUpdateBody,
    ForgeGateReviewBody,
)
from hermes_cli.web_routers.chat_ws import _broadcast_event
from hermes_cli.web_server_files import _canonical_path, _fs_path, _path_is_under
from tools import decision_journal

log = logging.getLogger("hermes_cli.web_routers.forge")

router = APIRouter(prefix="/api/forge", tags=["forge"])

_DECISION_ID_RE = re.compile(r"^(?:DECISION-)?(\d{1,6})$", re.IGNORECASE)
_HEADROOM_TIMEOUT_S = 1.5
_MAX_TEXT_ARTIFACT_BYTES = 2 * 1024 * 1024
_IMAGE_SUFFIXES = frozenset({".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"})
_FORGE_EVENT_CHANNEL = "forge"


def _default_project_root() -> Path:
    return Path.cwd().resolve()


def _resolve_project_root(raw_project: Optional[str], *, require_exists: bool = False) -> Path:
    if raw_project is None or not str(raw_project).strip():
        root = _default_project_root()
    else:
        root = _fs_path(str(raw_project))
    if require_exists:
        resolved = _canonical_path(root, require_exists=True)
        if not resolved.is_dir():
            raise HTTPException(status_code=400, detail="Project path is not a directory")
        return resolved
    return root


def _normalize_decision_id(raw_id: str) -> str:
    cleaned = str(raw_id or "").strip()
    match = _DECISION_ID_RE.match(cleaned)
    if not match:
        raise HTTPException(status_code=400, detail="Invalid decision_id format")
    return f"DECISION-{int(match.group(1)):03d}"


def _headroom_port() -> int:
    raw = os.environ.get("HEADROOM_PORT", "").strip()
    if raw.isdigit():
        port = int(raw)
        if 1 <= port <= 65535:
            return port
    return DEFAULT_HEADROOM_PORT


def _probe_headroom_metrics_sync(port: Optional[int] = None) -> Dict[str, Any]:
    target_port = port if port is not None else _headroom_port()
    offline_payload: Dict[str, Any] = {
        "online": False,
        "port": target_port,
        "requests_total": 0,
        "compress_calls": 0,
        "tokens_before": 0,
        "tokens_after": 0,
        "tokens_saved": 0,
        "savings_pct": 0.0,
        "uptime_seconds": 0,
    }
    url = f"http://127.0.0.1:{target_port}/v1/metrics"
    req = urllib.request.Request(url, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=_HEADROOM_TIMEOUT_S) as resp:
            if not (200 <= resp.status < 300):
                return offline_payload
            data = json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, ConnectionRefusedError, OSError, ValueError):
        return offline_payload

    tokens_before = int(data.get("tokens_before") or 0)
    tokens_after = int(data.get("tokens_after") or 0)
    tokens_saved = int(data.get("tokens_saved") or 0)
    savings_pct = round((tokens_saved / tokens_before) * 100.0, 1) if tokens_before > 0 else 0.0
    return {
        "online": True,
        "port": target_port,
        "requests_total": int(data.get("requests_total") or 0),
        "compress_calls": int(data.get("compress_calls") or 0),
        "tokens_before": tokens_before,
        "tokens_after": tokens_after,
        "tokens_saved": tokens_saved,
        "savings_pct": savings_pct,
        "uptime_seconds": int(data.get("uptime_seconds") or 0),
    }


def _kanban_available_sync() -> bool:
    try:
        from plugins.kanban.dashboard import plugin_api as _kanban_api  # noqa: F401
        return True
    except Exception:
        return False


def _list_decisions_sync(project_root: Path) -> List[Dict[str, Any]]:
    decisions_dir = project_root / "docs" / "decisions"
    if not decisions_dir.is_dir():
        return []
    return decision_journal.list_decisions(decisions_dir)


def _get_decision_sync(project_root: Path, decision_id: str) -> Optional[Dict[str, Any]]:
    decisions_dir = project_root / "docs" / "decisions"
    file_path = decisions_dir / f"{decision_id}.yaml"
    if not file_path.is_file():
        return None
    return decision_journal.load_decision_yaml(file_path)


def _recall_decisions_sync(project_root: Path, query: str, limit: int) -> Dict[str, Any]:
    bank_id = project_root.name or "sovereign_swarm"
    hindsight_results = decision_journal.recall_from_hindsight(bank_id, query)
    if hindsight_results:
        return {
            "source": "hindsight",
            "query": query,
            "results": hindsight_results[:limit],
        }
    decisions_dir = project_root / "docs" / "decisions"
    local_results = (
        decision_journal.local_semantic_recall(decisions_dir, query)
        if decisions_dir.is_dir()
        else []
    )
    return {
        "source": "local",
        "query": query,
        "results": local_results[:limit],
    }


def _update_decision_status_sync(
    project_root: Path,
    decision_id: str,
    status: str,
    notes: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    decisions_dir = project_root / "docs" / "decisions"
    file_path = decisions_dir / f"{decision_id}.yaml"
    existing = decision_journal.load_decision_yaml(file_path) if file_path.is_file() else None
    if existing is None:
        return None

    updated = dict(existing)
    review_meta = dict(updated.get("human_review_status") or {})
    review_meta["status"] = status.upper()
    review_meta["updated_at"] = datetime.datetime.now(datetime.timezone.utc).isoformat()
    if notes is not None and notes.strip():
        review_meta["notes"] = notes.strip()
    updated["human_review_status"] = review_meta

    decision_journal.save_decision_yaml(decisions_dir, updated)
    bank_id = project_root.name or "sovereign_swarm"
    decision_journal.retain_in_hindsight(bank_id, updated)
    return updated


def _review_gate_sync(
    project_root: Path,
    gate_number: int,
    action: str,
    feedback: str,
    decision_ids: List[str],
) -> Dict[str, Any]:
    normalized_ids = [_normalize_decision_id(d_id) for d_id in decision_ids]
    current_gates = forge_gates.load_gates(project_root)
    next_gates, updated_gate = forge_gates.apply_gate_review(
        current_gates,
        gate_number,
        action,
        feedback=feedback,
        decision_ids=normalized_ids,
    )
    forge_gates.save_gates(project_root, next_gates)

    decision_status = "APPROVED" if action == "approve" else "REQUESTED_CHANGES"
    synced_decisions: List[str] = []
    for d_id in normalized_ids:
        updated_dec = _update_decision_status_sync(
            project_root,
            d_id,
            decision_status,
            notes=feedback or None,
        )
        if updated_dec is not None:
            synced_decisions.append(d_id)

    return {
        "project": str(project_root),
        "gate": updated_gate,
        "gates": next_gates,
        "synced_decision_ids": synced_decisions,
    }


def _resolve_gate_artifact_sync(project_root: Path, rel_path: str) -> Path:
    cleaned = str(rel_path or "").strip()
    if not cleaned or "\0" in cleaned:
        raise HTTPException(status_code=400, detail="Artifact rel_path is required")
    if Path(cleaned).is_absolute():
        raise HTTPException(status_code=403, detail="Absolute artifact paths are forbidden")

    canonical_root = _canonical_path(project_root, require_exists=True)
    if not canonical_root.is_dir():
        raise HTTPException(status_code=400, detail="Project path is not a directory")

    raw_target = canonical_root / cleaned
    try:
        resolved_target = raw_target.resolve(strict=True)
    except FileNotFoundError:
        # Check whether an unresolvable path attempted traversal before reporting 404
        non_strict = raw_target.resolve(strict=False)
        if not _path_is_under(canonical_root, non_strict):
            raise HTTPException(status_code=403, detail="Artifact path escapes project root")
        raise HTTPException(status_code=404, detail="Artifact not found")
    except (OSError, RuntimeError):
        raise HTTPException(status_code=400, detail="Invalid artifact path")

    if not _path_is_under(canonical_root, resolved_target):
        raise HTTPException(status_code=403, detail="Artifact path escapes project root")
    if not resolved_target.is_file():
        raise HTTPException(status_code=400, detail="Artifact path is not a file")
    return resolved_target


async def _emit_forge_event(request: Request, event_type: str, payload: Dict[str, Any]) -> None:
    try:
        frame = json.dumps({"type": event_type, "payload": payload})
        await _broadcast_event(request.app, _FORGE_EVENT_CHANNEL, frame)
    except Exception:
        log.debug("Could not broadcast forge event %s", event_type, exc_info=True)


@router.get("/capabilities")
async def forge_capabilities_route() -> Dict[str, Any]:
    headroom, kanban_ok, default_root = await asyncio.gather(
        asyncio.to_thread(_probe_headroom_metrics_sync),
        asyncio.to_thread(_kanban_available_sync),
        asyncio.to_thread(_default_project_root),
    )
    return {
        "version": "1.0.0",
        "live": True,
        "features": {
            "decisions": True,
            "gates": True,
            "headroom": bool(headroom["online"]),
            "kanban": bool(kanban_ok),
            "git": True,
            "ws": True,
        },
        "default_project_path": str(default_root),
    }


@router.get("/decisions")
async def list_decisions_route(project: Optional[str] = Query(None)) -> Dict[str, Any]:
    project_root = _resolve_project_root(project)
    decisions = await asyncio.to_thread(_list_decisions_sync, project_root)
    return {"project": str(project_root), "decisions": decisions}


@router.get("/decisions/{decision_id}")
async def get_decision_route(
    decision_id: str,
    project: Optional[str] = Query(None),
) -> Dict[str, Any]:
    normalized_id = _normalize_decision_id(decision_id)
    project_root = _resolve_project_root(project)
    record = await asyncio.to_thread(_get_decision_sync, project_root, normalized_id)
    if record is None:
        raise HTTPException(status_code=404, detail=f"Decision {normalized_id} not found")
    return {"project": str(project_root), "decision": record}


@router.post("/decisions/recall")
async def recall_decisions_route(body: ForgeDecisionRecallBody) -> Dict[str, Any]:
    clean_query = body.query.strip()
    if not clean_query:
        raise HTTPException(status_code=400, detail="Recall query must not be empty")
    bounded_limit = max(1, min(int(body.limit or 5), 25))
    project_root = _resolve_project_root(body.project)
    return await asyncio.to_thread(_recall_decisions_sync, project_root, clean_query, bounded_limit)


@router.patch("/decisions/{decision_id}/status")
async def update_decision_status_route(
    decision_id: str,
    body: ForgeDecisionStatusUpdateBody,
    request: Request,
) -> Dict[str, Any]:
    normalized_id = _normalize_decision_id(decision_id)
    project_root = _resolve_project_root(body.project)
    updated = await asyncio.to_thread(
        _update_decision_status_sync,
        project_root,
        normalized_id,
        body.status,
        body.notes,
    )
    if updated is None:
        raise HTTPException(status_code=404, detail=f"Decision {normalized_id} not found")
    await _emit_forge_event(
        request,
        "forge.decision.updated",
        {"project": str(project_root), "decision_id": normalized_id, "status": body.status},
    )
    return {"project": str(project_root), "decision": updated}


@router.get("/gates")
async def list_gates_route(project: Optional[str] = Query(None)) -> Dict[str, Any]:
    project_root = _resolve_project_root(project)
    try:
        gates = await asyncio.to_thread(forge_gates.load_gates, project_root)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return {"project": str(project_root), "gates": gates}


@router.post("/gates/{gate_number}/review")
async def review_gate_route(
    gate_number: int,
    body: ForgeGateReviewBody,
    request: Request,
) -> Dict[str, Any]:
    if gate_number not in forge_gates.VALID_GATE_NUMBERS:
        raise HTTPException(status_code=400, detail="Gate number must be between 0 and 5")
    project_root = _resolve_project_root(body.project)
    try:
        result = await asyncio.to_thread(
            _review_gate_sync,
            project_root,
            gate_number,
            body.action,
            body.feedback,
            body.decision_ids,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    await _emit_forge_event(
        request,
        "forge.gate.updated",
        {
            "project": result["project"],
            "gate_number": gate_number,
            "action": body.action,
            "status": result["gate"]["status"],
        },
    )
    return result


@router.get("/gates/{gate_number}/artifact")
async def get_gate_artifact_route(
    gate_number: int,
    rel_path: str = Query(...),
    project: Optional[str] = Query(None),
):
    if gate_number not in forge_gates.VALID_GATE_NUMBERS:
        raise HTTPException(status_code=400, detail="Gate number must be between 0 and 5")
    project_root = _resolve_project_root(project, require_exists=True)
    target = await asyncio.to_thread(_resolve_gate_artifact_sync, project_root, rel_path)

    suffix = target.suffix.lower()
    if suffix in _IMAGE_SUFFIXES:
        media_type, _ = mimetypes.guess_type(str(target))
        return FileResponse(path=str(target), media_type=media_type or "application/octet-stream")

    size = target.stat().st_size
    if size > _MAX_TEXT_ARTIFACT_BYTES:
        raise HTTPException(status_code=413, detail="Artifact exceeds 2 MB preview limit")
    content = await asyncio.to_thread(target.read_text, encoding="utf-8", errors="replace")
    media_type, _ = mimetypes.guess_type(str(target))
    return PlainTextResponse(content=content, media_type=media_type or "text/plain; charset=utf-8")


@router.get("/headroom/metrics")
async def headroom_metrics_route() -> Dict[str, Any]:
    return await asyncio.to_thread(_probe_headroom_metrics_sync)
