<div align="center">

<p>
  <img src="apps/studio/public/dots/manager.webp" width="52" alt="Engineering Manager" />
  <img src="apps/studio/public/dots/tech_lead.webp" width="52" alt="Tech Lead" />
  <img src="apps/studio/public/dots/architect.webp" width="52" alt="System Architect" />
  <img src="apps/studio/public/dots/backend.webp" width="52" alt="Backend Engineer" />
  <img src="apps/studio/public/dots/frontend.webp" width="52" alt="Frontend Engineer" />
</p>

<h1>Raptor AI</h1>

<p><strong>A local-first Engineering Agent OS — 13 specialized autonomous agents, Human-in-the-Loop Phase Gates 0–5, a searchable "Why?" Decision Journal, and a 6-section Command Studio running on your own machine.</strong></p>

<p>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-0c0b0d?style=for-the-badge&logo=open-source-initiative&logoColor=ef9a63" alt="License: MIT" /></a>
  <a href="agent-profiles/"><img src="https://img.shields.io/badge/Agent_Fleet-13_Specialists-0c0b0d?style=for-the-badge&logoColor=ef9a63" alt="13 Specialist Agents" /></a>
  <a href="apps/studio/"><img src="https://img.shields.io/badge/Studio-React_19_%2B_Vite_8-0c0b0d?style=for-the-badge&logo=react&logoColor=7dd3fc" alt="React 19 + Vite 8" /></a>
  <a href="hermes_cli/web_routers/forge.py"><img src="https://img.shields.io/badge/Backend-FastAPI_%2B_JSON--RPC-0c0b0d?style=for-the-badge&logo=fastapi&logoColor=6ee7b7" alt="FastAPI + JSON-RPC" /></a>
  <a href="#core-principles"><img src="https://img.shields.io/badge/Privacy-100%25_Local--First-0c0b0d?style=for-the-badge&logo=shield&logoColor=6ee7b7" alt="100% Local-First" /></a>
</p>

<p>
  <a href="#raptor-ai-studio">Studio UI</a> &middot;
  <a href="#the-13-agent-fleet">13-Agent Fleet</a> &middot;
  <a href="#phase-gates--why-engine">Phase Gates &amp; Why Engine</a> &middot;
  <a href="#architecture">Architecture</a> &middot;
  <a href="#quickstart">Quickstart</a> &middot;
  <a href="#built-with-raptor-ai">Showcase Apps</a>
</p>

</div>

---

## Overview

**Raptor AI** turns your workstation into a disciplined, locally hosted software engineering organization. Instead of one monolithic chat assistant juggling architecture, migrations, UI, and security in a single tangled context, Raptor AI orchestrates **13 domain-scoped agents** — each with its own `SOUL.md` boundary contract, per-agent model assignment, IAM policy, and isolated Git worktree.

You stay in the **Engineering Manager** seat: approving or requesting changes at explicit **Phase Gates (0–5)**, inspecting architectural trade-offs through the **"Why?" Decision Journal**, opening focused **Side Chats** with any specialist when you want a deep dive, and managing repos, plugins, skills, MCP servers, and scheduled automations from **Raptor AI Studio**.

---

## Core Principles

| Principle | How Raptor AI Enforces It |
|---|---|
| **Local-First Sovereignty** | Agent runtimes, SQLite session state, Git worktrees, Decision YAML records, and optional local LLMs live on your machine with zero mandatory cloud dependency. |
| **Strict Domain Separation** | 13 agents own crisp slices of the SDLC (`architect`, `database`, `backend`, `frontend`, `reviewer`, `security`, `qa`, `devops`, `docs`, `performance`, `researcher`) coordinated by `manager` and `tech_lead`. |
| **Human-in-the-Loop Phase Gates** | Work moves through atomic **Gates 0–5** (`docs/gates/gates.json`). Every gate requires human approval or structured change requests before downstream phases unlock. |
| **Permanent "Why?" Memory** | Major technical choices are recorded as structured `DECISION-XXX.yaml` records (problem, options considered, pros/cons, blast radius) searchable via Hindsight or local semantic recall. |
| **Token-Efficient Context** | Built-in **Headroom** compression proxy (`agent/headroom_proxy.py`) trims redundant context locally and surfaces live token-savings telemetry in the Studio bar. |

---

## Raptor AI Studio

[`apps/studio/`](apps/studio/) is a **Luminous Porcelain Dark** (`#0c0b0d` obsidian, warm apricot `#ef9a63`) Engineering Agent OS with a collapsible left icon rail (`56px` collapsed / `220px` expanded, auto-collapsing during 50/50 split sessions) and a global Project/Repository switcher in the top bar.

| Section | Route | Capabilities |
|---|---|---|
| **Chats** | `#/chats` | Engineering Manager main sprint threads + Muse-style direct **Side Chats** with any specialist Dot, live WebSocket streaming (`/api/ws`), inline Gate cards & `Why? DECISION-XXX` chips, and a collapsible 50/50 Right Inspector (`Gate Inspector`, `Decisions`, `Swarm Graph`, `Kanban`). |
| **Agents / Dots** | `#/agents` | Full 13-agent Cozy Plush Dots roster with live presence rings, in-app `SOUL.md` editor, per-agent provider/model & routing configuration, IAM (`allow` / `ask` / `deny`) policy editor, and active Git worktree view. |
| **Projects / Files** | `#/projects` | Discovered local repositories switcher, cycle-guarded lazy file tree & line-numbered viewer, live `git status`, Git worktree create/remove, and colorized unified diff inspector. |
| **Plugins / Extensions** | `#/plugins` | Unified 4-tab extensibility hub: **Plugins** (enable/disable/remove + curated catalog install), **Skills** (toggle + inline `SKILL.md` editor), **MCP** (configure, test tool discovery, catalog install), and **Tools** (toolset toggles). |
| **Automations** | `#/automations` | **Schedules** (Cron job creation, pause/resume, manual trigger, starter blueprints), **Webhooks** (enable, create/toggle routes, copy ingress URLs), and **Channels** (Telegram, WhatsApp, Discord, Slack status, toggle & test). |
| **Settings** | `#/settings` | **Models & Local LLMs** (primary model switcher + GPU/VRAM hardware telemetry), **Providers & Keys** (searchable `.env` key manager with configured-only filter), **Memory & Headroom** (memory provider switch + compression metrics), and **System & Config** (Gateway start/stop/restart, host CPU/RAM/Disk stats, Doctor/Security Audit, raw `config.yaml`). |

---

## Architecture

```mermaid
graph LR
    Human["Human Engineer"]

    subgraph Studio["Raptor AI Studio (React 19 + Vite 8 · :5174)"]
        Rail["Collapsible Left Rail<br/>Chats · Agents · Projects<br/>Plugins · Automations · Settings"]
        Chat["Manager Sprints &<br/>Specialist Side Chats"]
        Inspector["Right Inspector<br/>Gates · Decisions · Swarm · Kanban"]
    end

    subgraph Backend["Hermes FastAPI + JSON-RPC Gateway (:9119)"]
        WS["/api/ws<br/>Streaming Turn & Session RPC"]
        ForgeAPI["/api/forge/*<br/>Gates 0–5 · Why? Journal · Headroom"]
        CoreAPI["/api/*<br/>Profiles · Git · FS · Plugins · Skills<br/>MCP · Cron · Webhooks · Models"]
    end

    subgraph Runtime["Local Autonomous Runtime"]
        Fleet["13-Agent Sovereign Fleet<br/>(SOUL.md + IAM + Git Worktrees)"]
        Kanban["Kanban Dependency Engine"]
        Journal["Decision Journal YAML +<br/>Hindsight Recall"]
        Headroom["Headroom Compression Proxy (:8787)"]
        LLM["Local LLMs (Ollama / vLLM / llama.cpp)<br/>or Configured Providers"]
    end

    Human <--> Studio
    Studio <-->|"HTTP + WebSocket"| Backend
    WS <--> Fleet
    ForgeAPI <--> Journal
    ForgeAPI <--> Headroom
    CoreAPI <--> Kanban
    CoreAPI <--> Fleet
    Fleet <--> Headroom
    Headroom <--> LLM
```

A detailed editable system diagram is also included at [`hermes-agent-architecture.svg`](hermes-agent-architecture.svg) ([`.excalidraw`](hermes-agent-architecture.excalidraw)).

---

## The 13-Agent Fleet

Every agent is defined under [`agent-profiles/`](agent-profiles/) with isolated state, tailored `SOUL.md` rules, and a signature **Cozy Plush Dot** identity in Raptor AI Studio:

| Avatar | # | Profile ID | Role | Gate Ownership | Responsibility |
|---|---|---|---|---|---|
| <img src="apps/studio/public/dots/manager.webp" width="36" alt="Manager" /> | 1 | `manager` | **Engineering Manager** | Gates 0–5 | Primary human liaison, sprint decomposition, HITL gatekeeper, and 24/7 "Why?" recall. |
| <img src="apps/studio/public/dots/tech_lead.webp" width="36" alt="Tech Lead" /> | 2 | `tech_lead` | **Tech Lead** | Orchestrator | Owns the Kanban dependency board, Git worktree isolation, and specialist arbitration. |
| <img src="apps/studio/public/dots/backend.webp" width="36" alt="Backend" /> | 3 | `backend` | **Backend Engineer** | Gate 3 (API) | REST/WS endpoints, transaction safety, schema validation, and integration tests. |
| <img src="apps/studio/public/dots/frontend.webp" width="36" alt="Frontend" /> | 4 | `frontend` | **Frontend Engineer** | Gate 3 (Visual) | Responsive React/UI components, accessibility, and multi-viewport verification. |
| <img src="apps/studio/public/dots/reviewer.webp" width="36" alt="Reviewer" /> | 5 | `reviewer` | **Code Reviewer** | Gate 4 (Code) | Independent adversarial diff audits with severity-grouped findings and proof tests. |
| <img src="apps/studio/public/dots/architect.webp" width="36" alt="Architect" /> | 6 | `architect` | **System Architect** | Gate 1 | Formal ADRs, OpenAPI contracts, system boundaries, and Decision Records. |
| <img src="apps/studio/public/dots/security.webp" width="36" alt="Security" /> | 7 | `security` | **Security Engineer** | Gate 4 (Security) | STRIDE threat modeling, OWASP checks, secret hygiene, and path/auth hardening. |
| <img src="apps/studio/public/dots/qa.webp" width="36" alt="QA" /> | 8 | `qa` | **QA Engineer** | Gate 4 (QA) | Mutation testing, edge-case chaos, concurrency bursts, and regression suites. |
| <img src="apps/studio/public/dots/devops.webp" width="36" alt="DevOps" /> | 9 | `devops` | **DevOps / SRE** | Gate 5 | Staging canary rollouts, health soaks, deployment config, and rollbacks. |
| <img src="apps/studio/public/dots/database.webp" width="36" alt="Database" /> | 10 | `database` | **Database Engineer** | Gate 2 | Zero-downtime SQL migrations, lock analysis, indexing, and rollback scripts. |
| <img src="apps/studio/public/dots/docs.webp" width="36" alt="Docs" /> | 11 | `docs` | **Documentation Eng** | Post-Deploy | Keeps OpenAPI specs, READMEs, runbooks, and `.env` templates synchronized. |
| <img src="apps/studio/public/dots/performance.webp" width="36" alt="Performance" /> | 12 | `performance` | **Performance Analyst** | Gate 3 &amp; 4 | Bundle budgets, latency deltas, query profiling, and hot-path benchmarks. |
| <img src="apps/studio/public/dots/researcher.webp" width="36" alt="Researcher" /> | 13 | `researcher` | **Researcher** | Recon | Sourced documentation lookup, RFC verification, and dependency matrices. |

---

## Phase Gates & "Why?" Engine

Multi-agent sprints follow a gated lifecycle persisted atomically to `<project>/docs/gates/gates.json` ([`hermes_cli/forge_gates.py`](hermes_cli/forge_gates.py)) and exposed through [`hermes_cli/web_routers/forge.py`](hermes_cli/web_routers/forge.py):

```text
[Gate 0: Scope] ──▶ [Gate 1: Architecture] ──▶ [Gate 2: Database] ──▶ [Gate 3: Build & Visual] ──▶ [Gate 4: Review / Sec / QA] ──▶ [Gate 5: Canary Deploy]
```

- **Approve or Request Changes:** `POST /api/forge/gates/{0..5}/review` writes immutable feedback history, unlocks `gate + 1` on approval, updates linked `DECISION-XXX` statuses, and forwards your review straight into the active Manager session.
- **"Why?" Decision Journal:** [`tools/decision_journal.py`](tools/decision_journal.py) stores every architectural trade-off in `<project>/docs/decisions/DECISION-XXX.yaml`. Query `POST /api/forge/decisions/recall` from the Studio `Decisions` tab (uses Hindsight when running, transparently falls back to local semantic scoring).
- **Kanban Orchestration:** Multi-agent work tracks task dependencies cleanly via `hermes kanban`:

```bash
hermes kanban boards create auth-service
hermes kanban boards switch auth-service
hermes kanban create --title "Implement JWT Auth Endpoints" --assignee backend
hermes kanban link <backend_card_id> <frontend_card_id>
```

---

## Quickstart

### Prerequisites

- **OS:** Linux, macOS, or WSL2
- **Python:** 3.11+ (`uv` recommended)
- **Node.js:** 20+
- **LLM Backend:** Local [Ollama](https://ollama.com) / [vLLM](https://github.com/vllm-project/vllm) / llama.cpp, or any OpenAI-compatible provider key configured in Settings.

### 1. Clone & Install

```bash
git clone https://github.com/Sudhanshunaik/Raptor-AI.git
cd Raptor-AI

# Install Python backend
uv sync
# or: pip install -e ".[web]"

# Install Studio frontend workspace
npm --workspace apps/studio install
```

### 2. Provision the 13 Agent Profiles

```bash
for role in manager tech_lead backend frontend reviewer architect security qa devops database docs performance researcher; do
  hermes profile create "$role"
  cp "agent-profiles/$role/SOUL.md" "$HOME/.hermes/profiles/$role/SOUL.md"
  cp "agent-profiles/$role/profile.yaml" "$HOME/.hermes/profiles/$role/config.yaml"
done
```

### 3. Launch Backend + Raptor AI Studio

```bash
# Terminal 1 — Start the local Hermes FastAPI & WebSocket server (127.0.0.1:9119)
hermes web --no-open

# Terminal 2 — Launch Raptor AI Studio (http://localhost:5174, auto-proxies /api and /api/ws)
cd apps/studio && npm run dev
```

Open **http://localhost:5174** in your browser. Use **Settings → Models & Local LLMs** or **Settings → Providers & Keys** to bind your local model or API key.

> **Tip:** To also run the optional local **Headroom** context-compression proxy (`127.0.0.1:8787`), start it via the Headroom scripts under `agent/headroom_proxy.py` — Studio automatically detects it and displays live token savings in the top bar.

---

## Built with Raptor AI

End-to-end applications designed, implemented, and verified using Raptor AI's multi-agent workflow live under [`demo-apps/`](demo-apps/):

| Application | Stack | Highlights |
|---|---|---|
| **[RIGFORGE PC Builder](demo-apps/pc-builder/)** | React + Vite + TypeScript | 65+ PC components, real-time socket/chipset compatibility checks, wattage estimation, and tier forecasting. |
| **[Earth 3D](demo-apps/earth-3d/)** | Three.js + WebGL | Interactive Earth with PBR shaders, ocean specular reflections, cloud rotation, rim scattering, and city lights. |
| **[NeonStrike FPS](demo-apps/shooter-game/)** | Vanilla JS + Canvas | Dependency-free 3D raycast arena FPS with bot pathfinding, multiple weapons, and dash mechanics. |
| **[Chomp!](demo-apps/pacman-game/)** | Vanilla JS + Canvas | Arcade maze-chase game with 4 distinct ghost AI behaviors, sound synth, and swipe/keyboard controls. |
| **[Neon Snake](demo-apps/snake-game/)** | Vanilla JS + Canvas | Neon arcade snake with speed scaling and score tracking. |
| **[MegaCart](demo-apps/flipkart-clone/)** | HTML5 + CSS3 + JS | E-commerce storefront with category rails, carousels, cart drawer, and 3-step checkout flow. |
| **[PhoneHub](demo-apps/phone-store/)** &amp; **[MobileMart](demo-apps/mobile-store/)** | HTML5 + CSS3 + JS | Smartphone marketplaces with spec filters, brand sorting, quick-view modals, and persistent carts. |
| **[AgriFresh](demo-apps/agri-store/)** | HTML5 + CSS3 + JS | Farm-to-table collective storefront for organic produce, cold-pressed oils, and grains. |
| **[Maison R&eacute;tro](demo-apps/vintage-store/)** | HTML5 + CSS3 + JS | Curated vintage fashion boutique with decade filters (`70s`/`80s`/`90s`) and condition grades. |
| **[CalcStudio](demo-apps/calculator-app/)** | HTML5 + CSS3 + JS | Clean responsive desktop/web calculator utility. |
| **[Webroot Portal](demo-apps/webroot/)** | HTML5 + CSS3 | Unified showcase portal indexing the demo suite. |

---

## Repository Structure

```text
Raptor-AI/
├── apps/
│   ├── studio/                    # Raptor AI Studio — 6-section local-first Engineering Agent OS
│   │   ├── public/dots/           # 13 Style B Cozy Plush Dot avatars (.webp)
│   │   └── src/
│   │       ├── components/        # TopBar, LeftNavRail, ManagerChat, RightCanvas, AgentPeekModal
│   │       ├── data/              # LiveHermesAdapter, StudioApiClient, hash router, regression tests
│   │       ├── dots/              # Exhaustive 13-agent registry & reactive <ForgeDot />
│   │       └── sections/          # chats/, agents/, projects/, plugins/, automations/, settings/
│   ├── shared/                    # Shared JSON-RPC WebSocket client & generated gateway contracts
│   └── desktop/                   # Native Electron desktop shell
├── agent-profiles/                # 13 specialized agent SOUL.md & profile.yaml definitions
├── agent/                         # Core LLM runtime, permissions IAM, Headroom compression proxy
├── hermes_cli/
│   ├── forge_gates.py             # Atomic Phase Gate 0–5 state & transition store
│   └── web_routers/
│       └── forge.py               # /api/forge/* FastAPI router (gates, decisions, headroom)
├── tui_gateway/                   # Multiplexed JSON-RPC session & streaming turn gateway
├── tools/
│   └── decision_journal.py        # DECISION-XXX.yaml journal & Hindsight/local recall
├── plugins/ & skills/             # Built-in Kanban, browser, memory, and reusable SKILL.md packs
├── web/                           # Legacy Hermes admin dashboard (preserved intact)
├── demo-apps/                     # 11 showcase applications built with Raptor AI
└── tests/                         # Python pytest suites (including test_forge_gates & test_forge_router)
```

---

## Testing & Verification

```bash
# Raptor AI Studio — TypeScript check, Vitest unit/regression/E2E suite, ESLint, and production build
cd apps/studio
npm run typecheck
npm run test
npm run lint
npm run build

# Raptor AI Python API — Phase Gates & /api/forge/* router tests
cd ..
uv run pytest tests/hermes_cli/test_forge_gates.py tests/hermes_cli/test_forge_router.py -v
```

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Raptor AI Studio UI** | React 19, Vite 8, TypeScript 6, Tailwind CSS v4, `motion`, `lucide-react`, Vitest |
| **Backend &amp; Gateway** | Python 3.11+, FastAPI, Pydantic v2, JSON-RPC WebSockets (`/api/ws`), SQLite |
| **Agent Infrastructure** | Hermes Core Engine, 13 `SOUL.md` Profiles, Per-Agent IAM, Git Worktrees, Kanban Plugin |
| **Memory &amp; Efficiency** | Decision Journal (`YAML`), Hindsight Semantic Recall, Headroom Context Compression Proxy |

---

## Contributors

- **Sudhanshu Naik** ([@Sudhanshunaik](https://github.com/Sudhanshunaik))
- **Arjit Pai** — Collaborator &amp; Developer

---

## License

Licensed under the [MIT License](LICENSE).
