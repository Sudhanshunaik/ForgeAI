"""Phase Gate 0-5 domain state and atomic JSON store for ForgeAI Studio.

Persists human-in-the-loop gate status, artifacts, linked decision IDs, and
review feedback history at ``<project>/docs/gates/gates.json`` using atomic
temp-file replacement so concurrent reads never observe partial writes.
"""

from __future__ import annotations

import copy
import datetime
import json
import os
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Literal, Mapping, Optional, Sequence, Tuple

GateStatus = Literal[
    "locked",
    "in_progress",
    "awaiting_review",
    "approved",
    "changes_requested",
]
GateReviewAction = Literal["approve", "request_changes"]

VALID_GATE_NUMBERS = frozenset(range(6))
VALID_GATE_STATUSES = frozenset(
    {"locked", "in_progress", "awaiting_review", "approved", "changes_requested"}
)
VALID_REVIEW_ACTIONS = frozenset({"approve", "request_changes"})

_GATE_TEMPLATES: Tuple[Dict[str, Any], ...] = (
    {
        "number": 0,
        "id": "gate-0",
        "name": "Requirement Intake & Scope",
        "owner_agent": "manager",
        "default_status": "in_progress",
        "summary": "Scope clarification brief locked with the human stakeholder.",
    },
    {
        "number": 1,
        "id": "gate-1",
        "name": "Architecture & Contract",
        "owner_agent": "architect",
        "default_status": "locked",
        "summary": "Architecture Decision Record (ADR) and OpenAPI contract.",
    },
    {
        "number": 2,
        "id": "gate-2",
        "name": "Database Migration",
        "owner_agent": "database",
        "default_status": "locked",
        "summary": "Schema migrations, lock risk analysis, and rollback scripts.",
    },
    {
        "number": 3,
        "id": "gate-3",
        "name": "Visual & UX Inspection",
        "owner_agent": "frontend",
        "default_status": "locked",
        "summary": "Multi-viewport UI inspection (Desktop, Tablet, Mobile) and accessibility review.",
    },
    {
        "number": 4,
        "id": "gate-4",
        "name": "Code & Security Merge",
        "owner_agent": "reviewer",
        "default_status": "locked",
        "summary": "Adversarial code review, STRIDE security scan, and QA test pass report.",
    },
    {
        "number": 5,
        "id": "gate-5",
        "name": "Release & Deployment",
        "owner_agent": "devops",
        "default_status": "locked",
        "summary": "Staging canary rollout, health soak telemetry, and go/no-go approval.",
    },
)


def _utc_now_iso() -> str:
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def default_gates_skeleton() -> List[Dict[str, Any]]:
    """Return a fresh, immutable-safe default 6-gate skeleton (Gates 0-5)."""
    return [
        {
            "number": tpl["number"],
            "id": tpl["id"],
            "name": tpl["name"],
            "owner_agent": tpl["owner_agent"],
            "status": tpl["default_status"],
            "summary": tpl["summary"],
            "artifacts": [],
            "decision_ids": [],
            "updated_at": None,
            "feedback_history": [],
        }
        for tpl in _GATE_TEMPLATES
    ]


def get_gates_file(project_root: Path) -> Path:
    """Resolve ``<project>/docs/gates/gates.json``."""
    return project_root / "docs" / "gates" / "gates.json"


def _normalize_gate_entry(raw: Mapping[str, Any], template: Mapping[str, Any]) -> Dict[str, Any]:
    raw_status = str(raw.get("status", template["default_status"])).strip().lower()
    status = raw_status if raw_status in VALID_GATE_STATUSES else template["default_status"]
    artifacts = raw.get("artifacts")
    decision_ids = raw.get("decision_ids")
    feedback_history = raw.get("feedback_history")
    return {
        "number": int(template["number"]),
        "id": str(raw.get("id") or template["id"]),
        "name": str(raw.get("name") or template["name"]),
        "owner_agent": str(raw.get("owner_agent") or template["owner_agent"]),
        "status": status,
        "summary": str(raw.get("summary") or template["summary"]),
        "artifacts": copy.deepcopy(list(artifacts)) if isinstance(artifacts, list) else [],
        "decision_ids": [str(item) for item in decision_ids] if isinstance(decision_ids, list) else [],
        "updated_at": raw.get("updated_at") if isinstance(raw.get("updated_at"), str) else None,
        "feedback_history": (
            copy.deepcopy(list(feedback_history)) if isinstance(feedback_history, list) else []
        ),
    }


def load_gates(project_root: Path) -> List[Dict[str, Any]]:
    """Load persisted Gates 0-5 or synthesize the canonical default skeleton."""
    gates_file = get_gates_file(project_root)
    if not gates_file.exists():
        return default_gates_skeleton()

    try:
        payload = json.loads(gates_file.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ValueError(f"Failed to parse gates store at {gates_file}: {exc}") from exc

    raw_items: Any = payload.get("gates") if isinstance(payload, dict) else payload
    if not isinstance(raw_items, list):
        raise ValueError(f"Invalid gates store format at {gates_file}: expected list")

    by_number: Dict[int, Mapping[str, Any]] = {}
    for entry in raw_items:
        if isinstance(entry, Mapping) and isinstance(entry.get("number"), int):
            by_number[entry["number"]] = entry

    return [
        _normalize_gate_entry(by_number[tpl["number"]], tpl)
        if tpl["number"] in by_number
        else _normalize_gate_entry({}, tpl)
        for tpl in _GATE_TEMPLATES
    ]


def save_gates(project_root: Path, gates: Sequence[Mapping[str, Any]]) -> Path:
    """Atomically write Gates 0-5 to ``<project>/docs/gates/gates.json``."""
    gates_file = get_gates_file(project_root)
    gates_file.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(
        {
            "version": 1,
            "updated_at": _utc_now_iso(),
            "gates": [dict(g) for g in gates],
        },
        indent=2,
    ) + "\n"

    tmp_path: Optional[str] = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            dir=str(gates_file.parent),
            prefix=".gates-",
            suffix=".tmp",
            delete=False,
        ) as tmp:
            tmp_path = tmp.name
            tmp.write(serialized)
            tmp.flush()
            os.fsync(tmp.fileno())
        os.replace(tmp_path, gates_file)
        tmp_path = None
    finally:
        if tmp_path is not None:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass
    return gates_file


def apply_gate_review(
    gates: Sequence[Mapping[str, Any]],
    gate_number: int,
    action: str,
    *,
    feedback: str = "",
    decision_ids: Optional[Sequence[str]] = None,
    now_iso: Optional[str] = None,
) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """Return updated immutable gate list and the modified gate record.

    Raises ``ValueError`` for invalid gate numbers, unknown actions, or
    ``request_changes`` without non-empty feedback.
    """
    if gate_number not in VALID_GATE_NUMBERS:
        raise ValueError(f"Gate number must be between 0 and 5, got {gate_number}")

    normalized_action = str(action or "").strip().lower()
    if normalized_action not in VALID_REVIEW_ACTIONS:
        raise ValueError(f"Unsupported gate review action: {action!r}")

    clean_feedback = str(feedback or "").strip()
    if normalized_action == "request_changes" and not clean_feedback:
        raise ValueError("Non-empty feedback is required when requesting changes")

    timestamp = now_iso or _utc_now_iso()
    linked_ids = [str(d).strip() for d in (decision_ids or []) if str(d).strip()]
    next_gates = [copy.deepcopy(dict(g)) for g in gates]

    target_idx = next(
        (idx for idx, g in enumerate(next_gates) if g.get("number") == gate_number),
        None,
    )
    if target_idx is None:
        raise ValueError(f"Gate {gate_number} missing from gate list")

    target = next_gates[target_idx]
    target["status"] = "approved" if normalized_action == "approve" else "changes_requested"
    target["updated_at"] = timestamp

    existing_ids = list(target.get("decision_ids") or [])
    for d_id in linked_ids:
        if d_id not in existing_ids:
            existing_ids.append(d_id)
    target["decision_ids"] = existing_ids

    history = list(target.get("feedback_history") or [])
    history.append(
        {
            "action": normalized_action,
            "feedback": clean_feedback,
            "decision_ids": linked_ids,
            "timestamp": timestamp,
        }
    )
    target["feedback_history"] = history

    if normalized_action == "approve" and gate_number < 5:
        for downstream in next_gates:
            if downstream.get("number") == gate_number + 1 and downstream.get("status") == "locked":
                downstream["status"] = "in_progress"
                downstream["updated_at"] = timestamp
                break

    return next_gates, copy.deepcopy(target)
