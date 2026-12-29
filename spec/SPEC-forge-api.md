# Spec: ForgeAI Backend API (`forge-api`) — V1

> **Module ID:** `forge-api` (see [capability-map.md](capability-map.md))  
> **Depends on:** None (root provider module; consumed by `studio-data`)  
> **Status:** Approved (2026-12-20)

---

## Objective

Expose ForgeAI's custom Python subsystems — the **Decision Journal & "Why" Engine** (`tools/decision_journal.py`), **Phase Gate 0–5 HITL state & approvals**, and **Headroom AI compression proxy telemetry** (`agent/headroom_proxy.py`) — over the existing Hermes FastAPI dashboard server (`hermes_cli/web_server.py`) so `studio-data` can drive real local hackathon demos without spawning ad-hoc shell commands from the browser.

### User Stories & Core Contracts

1. **Capability Discovery (`GET /api/forge/capabilities`):**
   - `studio-data` calls one lightweight endpoint at startup to verify the local ForgeAI backend is reachable, detect which subsystems are active (`decisions`, `gates`, `headroom`, `kanban`, `git`, `ws`), and obtain the default project root path.
2. **Decision Journal & "Why" Engine (`/api/forge/decisions*`):**
   - `GET /api/forge/decisions?project=<path>` — Lists all `DECISION-XXX.yaml` records sorted by ID (returns `{ project, decisions: [...] }`; never errors on an empty project).
   - `GET /api/forge/decisions/{decision_id}?project=<path>` — Fetches a single Decision Record (`400` on invalid ID format, `404` when absent).
   - `POST /api/forge/decisions/recall` — Accepts `{ project, query, limit? }`; queries Hindsight memory first and falls back transparently to `local_semantic_recall`, returning `{ source: "hindsight" | "local", query, results: [...] }`.
   - `PATCH /api/forge/decisions/{decision_id}/status` — Accepts `{ project, status: "PENDING" | "APPROVED" | "REQUESTED_CHANGES", notes? }`; updates the YAML file atomically, retains in Hindsight when reachable, broadcasts a `forge.decision.updated` event, and returns the updated record.
3. **Phase Gate 0–5 State, HITL Review & Artifact Preview (`/api/forge/gates*`):**
   - `GET /api/forge/gates?project=<path>` — Reads `<project>/docs/gates/gates.json` (or synthesizes the canonical 6-gate Gate 0 → Gate 5 default skeleton if the file does not exist yet), returning `{ project, gates: [...] }`.
   - `POST /api/forge/gates/{gate_number}/review` — Accepts `{ project, action: "approve" | "request_changes", feedback?: string, decision_ids?: string[] }`.
     - Validates `gate_number` in `0..5`.
     - Requires non-empty `feedback` when `action == "request_changes"` (`400` otherwise).
     - Persists the updated gate state atomically (`gates.json`), appends an immutable feedback/approval entry with UTC timestamp, unlocks `gate_number + 1` (`locked` → `in_progress`) upon approval, updates any linked `decision_ids` in `decision_journal`, and broadcasts a `forge.gate.updated` event on `/api/events`.
   - `GET /api/forge/gates/{gate_number}/artifact?project=<path>&rel_path=<relative>` — Safely reads a gate artifact (ADR Markdown, OpenAPI YAML, SQL migration, diff, or PNG/JPG/WebP viewport screenshot) strictly contained inside `<project>` via `_canonical_path` + `_path_is_under`. Rejects path traversal (`..`, absolute escape, symlink outside project) with `400`/`403`.
4. **Headroom Compression Telemetry (`GET /api/forge/headroom/metrics`):**
   - Queries the local Headroom proxy (`http://127.0.0.1:<port>/v1/metrics`, default `8787`) with a strict `1.5s` timeout.
   - Returns `{ online: true, port, requests_total, compress_calls, tokens_before, tokens_after, tokens_saved, savings_pct, uptime_seconds }` when healthy, or `{ online: false, port, requests_total: 0, compress_calls: 0, tokens_before: 0, tokens_after: 0, tokens_saved: 0, savings_pct: 0.0, uptime_seconds: 0 }` when stopped (HTTP `200`, never `500`).

---

## Tech Stack

- **Language:** Python 3.11+ (matching `.python-version` and `pyproject.toml`)
- **Framework:** FastAPI + Pydantic v2 (already installed via Hermes `web` extra)
- **Existing internal modules reused directly:**
  - `tools/decision_journal.py` (YAML journal + Hindsight retain/recall)
  - `agent/headroom_proxy.py` (`DEFAULT_HEADROOM_PORT`)
  - `hermes_cli/web_server_files.py` (`_fs_path`, `_canonical_path`, `_path_is_under`)
  - `hermes_cli/web_routers/chat_ws.py` (`_broadcast_event` for live `/api/events` fan-out)
- **Test runner:** `pytest` + `fastapi.testclient.TestClient`

---

## Commands

```bash
# Run forge-api unit & integration tests with coverage
pytest tests/hermes_cli/test_forge_router.py -v --cov=hermes_cli.web_routers.forge --cov=hermes_cli.forge_gates --cov-report=term-missing

# Run existing dashboard router regression tests
pytest tests/hermes_cli/test_dashboard_initial_profile_bootstrap.py tests/hermes_cli/test_doctor_web_dashboard_import.py -v

# Start the local backend server for manual verification
python -m hermes_cli.main web --no-open
```

---

## Project Structure

```text
hermes_cli/
├── forge_gates.py                 # Pure domain logic: Gate 0–5 schema, default skeleton, atomic gates.json store, review transitions
├── web_models.py                  # Add Pydantic request/response models for forge-api endpoints
├── web_routers/
│   └── forge.py                   # APIRouter exposing /api/forge/* (thin async wrappers + path hardening)
└── web_server.py                  # Mount forge.router alongside existing web_routers

tests/hermes_cli/
└── test_forge_router.py           # Real FastAPI TestClient integration + security/traversal + offline-fallback tests
```

---

## Code Style

Follow existing `hermes_cli/web_routers/` conventions (`git.py`, `_common.py`): thin async handlers, blocking disk/network work offloaded via `asyncio.to_thread`, strict path containment, immutable transition helpers, and explicit `HTTPException` error mapping.

```python
import asyncio
import re
from fastapi import APIRouter, HTTPException, Request

from hermes_cli.web_models import ForgeDecisionRecallBody
from hermes_cli.web_server_files import _fs_path

router = APIRouter(prefix="/api/forge", tags=["forge"])

_DECISION_ID_RE = re.compile(r"^(?:DECISION-)?(\d{1,6})$", re.IGNORECASE)


def _normalize_decision_id(raw_id: str) -> str:
    match = _DECISION_ID_RE.match(raw_id.strip())
    if not match:
        raise HTTPException(status_code=400, detail="Invalid decision_id format")
    return f"DECISION-{int(match.group(1)):03d}"


@router.post("/decisions/recall")
async def recall_decisions_route(body: ForgeDecisionRecallBody) -> dict:
    project_root = _fs_path(body.project)
    return await asyncio.to_thread(_recall_decisions_sync, project_root, body.query, body.limit)
```

Key conventions:
- Never mutate incoming dicts or cached gate templates in-place; build new dicts/lists on every state transition.
- Atomic JSON/YAML writes use a sibling temp file + `os.replace()` to prevent partial writes during live demos.
- Never log secrets or leak raw tracebacks in HTTP responses (`http_failure` maps unexpected errors cleanly).

---

## Testing Strategy

- **Framework:** `pytest` with real FastAPI `TestClient` mounted on the actual `hermes_cli.web_server` app (or minimal router mount) using `tmp_path` project directories — **no mocked filesystem**.
- **Test location:** `tests/hermes_cli/test_forge_router.py`
- **Coverage target:** `>= 85%` line & branch coverage across `hermes_cli/forge_gates.py` and `hermes_cli/web_routers/forge.py`.
- **Required test levels:**
  1. **Unit tests (`forge_gates.py`):** Default 6-gate skeleton generation, Gate `N` approve unlocking Gate `N+1`, `request_changes` requiring non-empty feedback, immutable history append, atomic persistence round-trip.
  2. **Integration tests (`forge.py`):** Full CRUD/recall cycle over real `DECISION-XXX.yaml` files in `tmp_path`, Hindsight-offline graceful fallback to `local_semantic_recall`, Headroom-offline graceful `online: false` response, Headroom-online live mock HTTP server response, and `/api/events` broadcast verification.
  3. **Security & Boundary tests:** Unauthenticated requests rejected (`401`) by Hermes's existing session-token middleware; path traversal attempts (`../etc/passwd`, symlinks outside project root, malformed `decision_id` like `../DECISION-001`) rejected with `400`/`403`.

---

## Boundaries

- **Always:**
  - Reuse Hermes's existing session-token authentication middleware on every `/api/forge/*` route.
  - Validate and canonicalize every `project` and `rel_path` parameter with `_fs_path` / `_canonical_path` / `_path_is_under`.
  - Offload file I/O and local HTTP probes via `asyncio.to_thread`.
  - Keep `tools/decision_journal.py` CLI behavior 100% backward-compatible.
- **Ask first:**
  - Adding any new Python package dependency to `pyproject.toml`.
  - Changing existing routes in `web_routers/` or altering `web_server.py` auth middleware behavior.
  - Adding new environment variables (per `AGENTS.md`, behavioral config belongs in `config.yaml`, not new `HERMES_*` env vars).
- **Never:**
  - Introduce a second authentication scheme or disable auth on `/api/forge/*`.
  - Serve files outside the requested `<project>` directory.
  - Allow Headroom or Hindsight downtime to cause a `500` on Studio load.
  - Add new core LLM model tools to `model_tools.py` (keep the core waist narrow per `AGENTS.md`).

---

## Success Criteria

- [ ] `GET /api/forge/capabilities` returns `200` with accurate live feature flags in `< 100ms` locally.
- [ ] `GET /api/forge/decisions`, `GET /api/forge/decisions/{id}`, `POST /api/forge/decisions/recall`, and `PATCH /api/forge/decisions/{id}/status` read/write real `<project>/docs/decisions/DECISION-*.yaml` files and degrade cleanly when Hindsight (`localhost:8888`) is offline.
- [ ] `GET /api/forge/gates` returns all 6 Phase Gates (0–5) for both brand-new and existing projects.
- [ ] `POST /api/forge/gates/{n}/review` persists approvals & change requests atomically to `<project>/docs/gates/gates.json`, advances Gate `n+1` on approval, updates linked Decision Records, and emits a `forge.gate.updated` event.
- [ ] `GET /api/forge/gates/{n}/artifact` serves text and image (`png`/`jpg`/`webp`) artifacts strictly inside `<project>` and rejects all path-traversal and symlink-escape vectors (`400`/`403`).
- [ ] `GET /api/forge/headroom/metrics` reports live token savings when Headroom is running and returns `{ online: false, ... }` with HTTP `200` within `1.6s` when stopped.
- [ ] All endpoints enforce Hermes's existing session-token auth (`401` without valid token) and pass `pytest` with `>= 85%` coverage and zero regressions in existing `tests/hermes_cli/` router suites.

---

## Out of Scope (Deferred)

- **Multi-project workspace switcher / registry DB** — Deferred to V2; V1 passes `?project=<path>` explicitly (defaulting to the server's active workspace root).
- **Automated headless browser screenshot capture triggered via HTTP** — Deferred to V2; Frontend agent continues capturing Gate 3 screenshots into `<project>/docs/gates/` during its run, and `forge-api` serves those artifacts cleanly.
- **Public cloud deployment of `forge-api`** — Explicitly excluded per confirmed intent (`$0` public URL runs purely static Demo Mode).

---

## Resolved Questions

1. **Gate storage path:** Approved — `<project>/docs/gates/gates.json` (mirroring `<project>/docs/decisions/DECISION-XXX.yaml`).
2. **Live Gate review flow:** Approved — `POST /api/forge/gates/{n}/review` persists state atomically and broadcasts `forge.gate.updated`, while the Studio UI forwards approvals/feedback into the active Manager `/api/ws` session to preserve prompt caching and live streaming.
