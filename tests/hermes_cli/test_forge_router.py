"""Integration, auth, and security traversal tests for hermes_cli.web_routers.forge."""

from __future__ import annotations

import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.responses import JSONResponse
from fastapi.testclient import TestClient

from hermes_cli.web_routers import forge as forge_router_mod
from tools import decision_journal


_TEST_TOKEN = "forge-test-session-token-123"


def _build_test_app() -> FastAPI:
    """Mount forge.router behind Hermes's exact session-token auth contract."""
    app = FastAPI()
    app.state.event_channels = {}

    @app.middleware("http")
    async def session_auth_guard(request, call_next):
        if request.url.path.startswith("/api/"):
            header = request.headers.get("X-Hermes-Session-Token", "")
            if header != _TEST_TOKEN:
                return JSONResponse(status_code=401, content={"detail": "Unauthorized"})
        return await call_next(request)

    app.include_router(forge_router_mod.router)
    return app


@pytest.fixture()
def client() -> TestClient:
    return TestClient(_build_test_app())


@pytest.fixture()
def auth_headers() -> dict[str, str]:
    return {"X-Hermes-Session-Token": _TEST_TOKEN}


def _seed_decision(project: Path, decision_id: str = "DECISION-104") -> Path:
    decisions_dir = project / "docs" / "decisions"
    decisions_dir.mkdir(parents=True, exist_ok=True)
    record = {
        "decision_id": decision_id,
        "timestamp": "2026-12-20T05:00:00+00:00",
        "agent": "System Architect",
        "phase_gate": "Gate 1: Architecture & Contract",
        "title": "Invite Token Hashing & Expiry TTL",
        "context": {
            "problem": "Prevent raw invite token leakage if DB is compromised",
            "scale_target": "10,000 DAU",
        },
        "options_considered": [
            {"option": "A: Plaintext token", "pros": ["Simple"], "cons": ["DB leak exposes invites"]},
            {"option": "B: SHA-256 hash in DB + 7d TTL", "pros": ["Zero plaintext tokens"], "cons": ["Requires hash on verify"]},
        ],
        "chosen_option": "Option B",
        "rationale": "SHA-256 prevents DB dump replay without adding Redis.",
        "blast_radius": {"components_affected": ["Auth API", "DB"], "reversibility": "Moderate"},
        "human_review_status": {"status": "PENDING"},
    }
    return decision_journal.save_decision_yaml(decisions_dir, record)


def test_unauthenticated_requests_rejected_401(client: TestClient, tmp_path: Path) -> None:
    for method, url in [
        ("GET", "/api/forge/capabilities"),
        ("GET", f"/api/forge/decisions?project={tmp_path}"),
        ("GET", f"/api/forge/gates?project={tmp_path}"),
        ("GET", "/api/forge/headroom/metrics"),
    ]:
        resp = client.request(method, url)
        assert resp.status_code == 401


def test_capabilities_returns_live_flags(
    client: TestClient,
    auth_headers: dict[str, str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        forge_router_mod,
        "_probe_headroom_metrics_sync",
        lambda port=None: {"online": False, "port": 8787},
    )
    resp = client.get("/api/forge/capabilities", headers=auth_headers)
    assert resp.status_code == 200
    body = resp.json()
    assert body["live"] is True
    assert body["features"]["decisions"] is True
    assert body["features"]["gates"] is True
    assert body["features"]["headroom"] is False
    assert body["features"]["ws"] is True


def test_decisions_list_get_recall_and_status_update(
    client: TestClient,
    auth_headers: dict[str, str],
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(decision_journal, "recall_from_hindsight", lambda bank, q: None)
    monkeypatch.setattr(decision_journal, "retain_in_hindsight", lambda bank, d: False)

    # Empty project returns [] without creating docs/decisions/
    empty_resp = client.get("/api/forge/decisions", params={"project": str(tmp_path)}, headers=auth_headers)
    assert empty_resp.status_code == 200
    assert empty_resp.json()["decisions"] == []
    assert not (tmp_path / "docs" / "decisions").exists()

    _seed_decision(tmp_path, "DECISION-104")

    list_resp = client.get("/api/forge/decisions", params={"project": str(tmp_path)}, headers=auth_headers)
    assert list_resp.status_code == 200
    assert len(list_resp.json()["decisions"]) == 1

    # Accepts both DECISION-104 and 104
    get_resp = client.get("/api/forge/decisions/104", params={"project": str(tmp_path)}, headers=auth_headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["decision"]["decision_id"] == "DECISION-104"

    # Recall falls back cleanly to local YAML semantic search when Hindsight is offline
    recall_resp = client.post(
        "/api/forge/decisions/recall",
        json={"project": str(tmp_path), "query": "why SHA-256 instead of Redis"},
        headers=auth_headers,
    )
    assert recall_resp.status_code == 200
    recall_data = recall_resp.json()
    assert recall_data["source"] == "local"
    assert recall_data["results"][0]["decision_id"] == "DECISION-104"

    # Update status persists cleanly
    patch_resp = client.patch(
        "/api/forge/decisions/DECISION-104/status",
        json={"project": str(tmp_path), "status": "APPROVED", "notes": "Verified at Gate 1"},
        headers=auth_headers,
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["decision"]["human_review_status"]["status"] == "APPROVED"

    # Invalid decision_id format blocked with 400; encoded slash never resolves to 200
    bad_id = client.get("/api/forge/decisions/DECISION-abc", params={"project": str(tmp_path)}, headers=auth_headers)
    assert bad_id.status_code == 400
    slash_id = client.get("/api/forge/decisions/..%2Fsecret", params={"project": str(tmp_path)}, headers=auth_headers)
    assert slash_id.status_code in (400, 404)
    missing_id = client.get("/api/forge/decisions/DECISION-999", params={"project": str(tmp_path)}, headers=auth_headers)
    assert missing_id.status_code == 404


def test_gates_review_syncs_decisions_and_broadcasts_event(
    client: TestClient,
    auth_headers: dict[str, str],
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(decision_journal, "retain_in_hindsight", lambda bank, d: False)
    broadcasts: list[tuple[str, str]] = []

    async def fake_broadcast(app, channel: str, payload: str) -> None:
        broadcasts.append((channel, payload))

    monkeypatch.setattr(forge_router_mod, "_broadcast_event", fake_broadcast)
    _seed_decision(tmp_path, "DECISION-104")

    # Initial skeleton
    init_resp = client.get("/api/forge/gates", params={"project": str(tmp_path)}, headers=auth_headers)
    assert init_resp.status_code == 200
    assert len(init_resp.json()["gates"]) == 6

    # Request changes without feedback -> 400
    empty_fb = client.post(
        "/api/forge/gates/3/review",
        json={"project": str(tmp_path), "action": "request_changes", "feedback": ""},
        headers=auth_headers,
    )
    assert empty_fb.status_code == 400

    # Approve Gate 0 -> unlocks Gate 1, updates DECISION-104, emits event
    approve_resp = client.post(
        "/api/forge/gates/0/review",
        json={
            "project": str(tmp_path),
            "action": "approve",
            "feedback": "Proceed to architecture",
            "decision_ids": ["DECISION-104"],
        },
        headers=auth_headers,
    )
    assert approve_resp.status_code == 200
    payload = approve_resp.json()
    assert payload["gate"]["status"] == "approved"
    assert payload["gates"][1]["status"] == "in_progress"
    assert payload["synced_decision_ids"] == ["DECISION-104"]

    # Confirm event broadcast
    assert len(broadcasts) == 1
    channel, raw_frame = broadcasts[0]
    assert channel == "forge"
    frame = json.loads(raw_frame)
    assert frame["type"] == "forge.gate.updated"
    assert frame["payload"]["gate_number"] == 0
    assert frame["payload"]["status"] == "approved"


def test_gate_artifact_serving_and_traversal_defense(
    client: TestClient,
    auth_headers: dict[str, str],
    tmp_path: Path,
) -> None:
    project = tmp_path / "proj"
    docs_dir = project / "docs" / "gates"
    docs_dir.mkdir(parents=True)
    adr_file = docs_dir / "ADR-019.md"
    adr_file.write_text("# ADR-019\nUse SHA-256.\n", encoding="utf-8")

    # Valid text artifact
    ok_resp = client.get(
        "/api/forge/gates/1/artifact",
        params={"project": str(project), "rel_path": "docs/gates/ADR-019.md"},
        headers=auth_headers,
    )
    assert ok_resp.status_code == 200
    assert "ADR-019" in ok_resp.text

    # Valid PNG artifact
    png_file = docs_dir / "desktop.png"
    png_file.write_bytes(b"\x89PNG\r\n\x1a\n" + b"\x00" * 16)
    img_resp = client.get(
        "/api/forge/gates/3/artifact",
        params={"project": str(project), "rel_path": "docs/gates/desktop.png"},
        headers=auth_headers,
    )
    assert img_resp.status_code == 200
    assert img_resp.headers["content-type"].startswith("image/png")

    # Path traversal blocked
    secret_outside = tmp_path / "outside_secret.txt"
    secret_outside.write_text("TOP SECRET", encoding="utf-8")
    trav_resp = client.get(
        "/api/forge/gates/1/artifact",
        params={"project": str(project), "rel_path": "../outside_secret.txt"},
        headers=auth_headers,
    )
    assert trav_resp.status_code == 403

    # External symlink escape blocked
    escape_link = docs_dir / "escape.txt"
    escape_link.symlink_to(secret_outside)
    sym_resp = client.get(
        "/api/forge/gates/1/artifact",
        params={"project": str(project), "rel_path": "docs/gates/escape.txt"},
        headers=auth_headers,
    )
    assert sym_resp.status_code == 403

    # Absolute path blocked
    abs_resp = client.get(
        "/api/forge/gates/1/artifact",
        params={"project": str(project), "rel_path": str(secret_outside)},
        headers=auth_headers,
    )
    assert abs_resp.status_code == 403


def test_headroom_metrics_online_and_offline(
    client: TestClient,
    auth_headers: dict[str, str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Offline port -> HTTP 200 graceful online: false
    monkeypatch.setenv("HEADROOM_PORT", "1")
    offline_resp = client.get("/api/forge/headroom/metrics", headers=auth_headers)
    assert offline_resp.status_code == 200
    assert offline_resp.json()["online"] is False
    assert offline_resp.json()["savings_pct"] == 0.0

    # Online mock Headroom HTTP server
    class _MetricsHandler(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            body = json.dumps(
                {
                    "requests_total": 12,
                    "compress_calls": 9,
                    "tokens_before": 10000,
                    "tokens_after": 5900,
                    "tokens_saved": 4100,
                    "uptime_seconds": 320,
                }
            ).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, format, *args):  # noqa: A002
            return

    server = HTTPServer(("127.0.0.1", 0), _MetricsHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        monkeypatch.setenv("HEADROOM_PORT", str(port))
        online_resp = client.get("/api/forge/headroom/metrics", headers=auth_headers)
        assert online_resp.status_code == 200
        data = online_resp.json()
        assert data["online"] is True
        assert data["tokens_saved"] == 4100
        assert data["savings_pct"] == 41.0
    finally:
        server.shutdown()
        server.server_close()
