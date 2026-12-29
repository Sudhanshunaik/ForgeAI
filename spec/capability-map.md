# Capability Map: ForgeAI Studio (V1)

> Approved on 2026-12-20. Trace all module specs, plans, and tasks back to these stable module IDs.
> Source intent: [docs/intent/forgeai-studio-ui.md](../docs/intent/forgeai-studio-ui.md)

| Module id | Responsibility | Depends on | Spec | Status |
|---|---|---|---|---|
| `forge-api` | Thin FastAPI routers in `hermes_cli/web_routers/` exposing `tools/decision_journal.py`, Phase Gate 0–5 state/approvals, `agent/headroom_proxy.py` metrics, and capability probe | — | [SPEC-forge-api.md](SPEC-forge-api.md) | Approved |
| `dots-assets` | Complete 13-agent **Style B (Cozy Plush & Soft Felt)** character pack, typed role registry, and reactive `<ForgeDot />` presence component | — | [SPEC-dots-assets.md](SPEC-dots-assets.md) | Approved |
| `studio-data` | Typed Studio domain contract + dual-mode provider: automatic Live Hermes adapter (`/api/ws`, `/api/plugins/kanban/*`, `/api/git/*`, `/api/profiles/*`, `forge-api`) on `localhost`, plus deterministic `$0` Static Demo Engine (pre-loaded Team Invite Modal mid-flight sprint, Gate 3 feedback loop, Decision `"Why?"` recall) | `forge-api` | [SPEC-studio-data.md](SPEC-studio-data.md) | Approved |
| `studio-shell` | Adaptive 3-Zone Command Studio UI in `apps/studio/`: Top telemetry bar, Left 13-agent Cozy Plush Fleet Rail + read-only Live Peek, Center Manager Chat (inline Swarm Timeline, `DECISION-XXX` chips, Gate 0–5 Approve/Request Changes), Right Switchable Canvas (`Gate Inspector`, `Decision Journal`, `Swarm Graph & Worktrees`, read-only `Kanban`) | `dots-assets`, `studio-data` | [SPEC-studio-shell.md](SPEC-studio-shell.md) | Approved |
| `portfolio-deploy` | `demo-apps/` Portfolio Drawer + Vite build pipeline bundling playable showcase apps into static output for `$0` hosting (Vercel / Cloudflare Pages / GitHub Pages) | `studio-shell` | [SPEC-portfolio-deploy.md](SPEC-portfolio-deploy.md) | Approved |

## Build Order

```text
forge-api, dots-assets (parallel)
        │
        ▼
   studio-data
        │
        ▼
   studio-shell
        │
        ▼
 portfolio-deploy
```

## Locked Architectural Assumptions

1. **Repo placement:** New workspace package at `apps/studio` (covered by `"workspaces": ["apps/*"]` in root `package.json`, granting direct `@hermes/shared` imports while keeping `web/` untouched for Hermes admin).
2. **Frontend stack:** React 19 + Vite + TypeScript + Tailwind CSS v4 + `motion` + `lucide-react` (aligned with `web/package.json`).
3. **Backend auth:** All `forge-api` routes reuse Hermes's existing ephemeral session-token middleware (no second auth scheme).
4. **Viewport target:** Modern desktop browsers (`1280px–1920px+`) first, with graceful responsive collapse on tablet/mobile for public URL viewers.
5. **Spec governance:** Each module runs `Specify → Plan → Tasks → Implement` in dependency order.
