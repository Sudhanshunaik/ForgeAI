# Implementation Plan: ForgeAI Studio (V1)

Source specs:
- [spec/capability-map.md](../spec/capability-map.md)
- [spec/SPEC-forge-api.md](../spec/SPEC-forge-api.md)
- [spec/SPEC-dots-assets.md](../spec/SPEC-dots-assets.md)
- [spec/SPEC-studio-data.md](../spec/SPEC-studio-data.md)
- [spec/SPEC-studio-shell.md](../spec/SPEC-studio-shell.md)
- [spec/SPEC-portfolio-deploy.md](../spec/SPEC-portfolio-deploy.md)

---

## Overview

We are building **ForgeAI Studio**, a dedicated dark-mode **Adaptive 3-Zone Command Studio** (`apps/studio`) featuring all 13 ForgeAI agents as animated **Style B (Cozy Plush & Soft Felt) ForgeAI Dots**. On `localhost`, Studio wires directly into the Hermes FastAPI server (`/api/ws`, Kanban, Git worktrees, Profiles, plus new thin `/api/forge/*` routers for Decision Journal, Phase Gates 0–5, and Headroom metrics). On public `$0` static hosts (Vercel / Cloudflare Pages / GitHub Pages), Studio boots silently into a pre-loaded mid-flight **Team Invite & Role Modal** sprint paused at **Phase Gate 3** with a live-reactive visual feedback loop, interactive `"Why?"` Decision Journal recall, and a playable **Portfolio Drawer** bundling all 11 real `demo-apps/`.

---

## Dependency Graph

```text
   forge-api (Tasks 1-3)            apps/studio scaffold + dots-assets (Tasks 4-6)
            │                                            │
            ▼                                            │
     studio-data (Tasks 7-9)                             │
            │                                            │
            └─────────────────────┬──────────────────────┘
                                  ▼
                        studio-shell (Tasks 10-13)
                                  │
                                  ▼
                      portfolio-deploy (Tasks 14-16)
```

---

## Architecture Decisions

1. **Isolated workspace package (`apps/studio`):** Reuses `"workspaces": ["apps/*"]` in root `package.json` for zero-friction `@hermes/shared` imports (`JsonRpcGatewayClient`, `GatewayEventMap`), keeps upstream `web/` completely untouched for Hermes admin pages, and outputs a clean standalone static bundle (`apps/studio/dist/`).
2. **Thin Python edge routers (`hermes_cli/web_routers/forge.py` + `hermes_cli/forge_gates.py`):** Honors `AGENTS.md`'s narrow-waist rule — zero new core LLM tools, zero new auth schemes, atomic file writes for `<project>/docs/gates/gates.json`, strict `_fs_path` / `_path_is_under` containment, and `asyncio.to_thread` offloading.
3. **Mode-agnostic `StudioDataAdapter` + React 19 `useSyncExternalStore`:** UI components never branch on `fetch` vs. mocks; both `LiveHermesAdapter` and `StaticDemoEngine` emit immutable `StudioSnapshot` updates and cleanly dispose timers/WebSockets on mode switch or reset.
4. **Transparent Cozy Plush WebP sprites (`<= 40 KB` each) + SVG fallback:** Delivers unmistakable Style B felt/plush warmth at 60fps across all 13 Dots with GPU-only `transform`/`opacity` animations, `prefers-reduced-motion` support, and `< 520 KB` total character asset payload.
5. **Lightweight SVG + `motion` Swarm Graph & Zero-Symlink Demo Bundler:** Keeps the `$0` static bundle fast (no React Flow bloat) and dereferences/builds all 11 `demo-apps/` cleanly into `apps/studio/dist/demos/<slug>/` with build-time `index.html` verification.

---

## Parallelization Opportunities

- **Safe to parallelize (Phase 1):**
  - Lane A: `forge-api` Python backend (Tasks 1–3)
  - Lane B: `apps/studio` Vite/React/Tailwind scaffold + `dots-assets` 13 Cozy Plush Dots generation & `<ForgeDot />` component (Tasks 4–6)
- **Safe to parallelize (Phase 3, after Task 10):**
  - `ManagerChat` (Task 11), `GateInspector` + `InviteModalPreview` (Task 12), and `DecisionJournalPanel` / `SwarmGraphPanel` / `KanbanReadOnlyPanel` (Task 13) all consume the frozen `StudioDataAdapter` contract and can be implemented cleanly in parallel.
- **Must be sequential:**
  - Task 7 (`studio-data` types/fixtures) before Tasks 8 & 9.
  - Task 10 (`App.tsx` 3-Zone shell) integrates Tasks 11–13 before Task 14 (`PortfolioDrawer`) wires into `TopBar`.
  - Task 15 (`bundle-demos.mjs`) before Task 16 (`vercel.json` + offline preview verification).

---

## Task List

Full task details, acceptance criteria, and verification steps live in [tasks/todo.md](todo.md).

### Phase 1: Foundations (`forge-api` + `apps/studio` + `dots-assets`)
- [x] Task 1: Implement Phase Gate 0–5 domain store (`hermes_cli/forge_gates.py`)
- [x] Task 2: Add `/api/forge/*` FastAPI router and Pydantic models (`forge.py`)
- [x] Task 3: Add `TestClient` integration, auth, and security traversal tests for `forge-api`
- [x] Task 4: Scaffold `apps/studio` Vite + React 19 + Tailwind v4 workspace
- [x] Task 5: Generate, isolate, and optimize all 13 Style B Cozy Plush `.webp` avatars
- [x] Task 6: Implement typed 13-agent registry, SVG fallback, and reactive `<ForgeDot />`

### Checkpoint 1: Foundations
- [x] `pytest tests/hermes_cli/test_forge_gates.py tests/hermes_cli/test_forge_router.py` passes (13/13, 90% coverage)
- [x] All 13 transparent Style B `.webp` avatars verified (`<= 40 KB` each, 136.3 KB total) and `src/dots` tests pass (100% coverage)

### Phase 2: Dual-Mode Data Layer (`studio-data`)
- [x] Task 7: Define Studio domain types, startup mode probe, and pre-loaded Gate 3 demo fixtures
- [x] Task 8: Build reactive `StaticDemoEngine` (Gate 3 feedback parser, Gate 3→4→5 progression, `"Why?"` recall)
- [x] Task 9: Build `LiveHermesAdapter`, session-token client, and `<StudioProvider />` context

### Checkpoint 2: Data Layer
- [x] `npm --workspace apps/studio run test -- src/data` passes (13/13)
- [x] Both Live Adapter contract tests and Demo Engine feedback-loop tests pass cleanly

### Phase 3: Adaptive 3-Zone Command Studio UI (`studio-shell`)
- [x] Task 10: Build responsive 3-Zone `App` shell, `TopBar`, `FleetRail`, and read-only `AgentPeekModal`
- [x] Task 11: Build `ManagerChat` with inline Swarm Timeline, Decision chips, Gate cards, and quick-prompt pills
- [x] Task 12: Build `RightCanvas`, `GateInspector`, active worktree strip, and responsive `<InviteModalPreview />`
- [x] Task 13: Build `DecisionJournalPanel`, `SwarmGraphPanel`, and `KanbanReadOnlyPanel`

### Checkpoint 3: Studio UI
- [x] End-to-end `<App />` test verifies Gate 3 visual feedback loop → Approve Gate → Gate 4 → Reset Sprint
- [x] `npm --workspace apps/studio run check` passes (25/25 tests, 80.7% line coverage, 0 type/lint errors)

### Phase 4: Demo Apps Portfolio & `$0` Static Deployment (`portfolio-deploy`)
- [x] Task 14: Build curated 10-app `PortfolioDrawer` with Featured apps, filters, and sandboxed inline iframe modal
- [x] Task 15: Build zero-symlink `bundle-demos.mjs` script bundling 10 static demos (plus optional `pc-builder` when restored) into `dist/demos/`
- [x] Task 16: Add `$0` hosting config (`vercel.json`, `BASE_URL` checks, README) — live Chrome inspection ready once Chrome remote debugging is enabled (or visit `http://127.0.0.1:4174/`)

### Checkpoint 4: Release Ready
- [x] `npm run build` succeeds (272ms, 141 KB JS gzipped) with all 13 Dots + 10 demos verified in `apps/studio/dist/` (0 symlinks)
- [ ] Live Chrome viewport walkthrough (`1440×900`, `1280×800`, `390×844`) — pending Chrome remote debugging or user check at `http://127.0.0.1:4174/`

---

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Visual inconsistency or rough cutout edges across 13 generated Cozy Plush Dots | High | Generate in consistent Style B dark-studio lighting using the approved cast sheet as visual reference, isolate backgrounds cleanly via Python Pillow/rembg or clean alpha feathering, visually inspect every single `.webp` via `read_file` before proceeding |
| Path traversal or symlink escape on `/api/forge/gates/{n}/artifact` | High | Strictly enforce `_fs_path` + `_canonical_path(require_exists=True)` + `_path_is_under(project_root, target)` plus explicit unit tests for `../` and external symlinks |
| Live Hermes `/api/ws` or `/api/forge/*` unavailable on public URL causes error banner | High | `detectStudioMode()` runs a single `1200ms` aborted probe and silently defaults to `StaticDemoEngine`; optional live endpoints (Headroom, Kanban) degrade gracefully without throwing |
| `demo-apps/webroot/` symlinks break on Vercel / Cloudflare Pages / GitHub Pages | Medium | `bundle-demos.mjs` builds `pc-builder` (`base: './'`) and performs real recursive file copies (no symlinks, skipping `node_modules`) into `apps/studio/dist/demos/<slug>/` with build-time `index.html` assertion |
| 3-zone layout cramps or overflows on judge laptops (`1280×800`) or phones (`390×844`) | Medium | Flexible `min-w-0` panes, collapsible Left Rail (`260px` → `64px`) and Right Canvas, responsive slide-over drawers below `1024px`, verified across all 3 viewports in browser |

---

## Open Questions

None — all module specs and open questions were approved on 2026-12-20. Ready for human sign-off on this implementation plan before Phase 4 execution begins.
