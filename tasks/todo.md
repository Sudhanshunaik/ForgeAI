# Task Breakdown: ForgeAI Studio (V1)

> Implementation checklist aligned with [tasks/plan.md](plan.md) and approved module specs under [spec/](../spec/capability-map.md).

---

## Phase 1: Foundations (`forge-api` + `apps/studio` + `dots-assets`)

### Task 1: Implement Phase Gate 0–5 domain store (`forge-api`)

**Description:** Create the pure Python domain module `hermes_cli/forge_gates.py` defining the canonical Gate 0–5 schema, default 6-gate skeleton generator, atomic `gates.json` persistence (`tmp` + `os.replace`), and immutable review transition helpers (`approve` unlocking Gate `n+1`, `request_changes` requiring non-empty feedback).

**Acceptance criteria:**
- [ ] `load_gates(project_root)` synthesizes the ordered 6-gate skeleton (Gates 0–5) when `<project>/docs/gates/gates.json` does not exist and reads persisted state when present.
- [ ] `apply_gate_review(...)` returns new immutable gate state, requires non-empty `feedback` for `request_changes`, advances Gate `n+1` from `locked` to `in_progress` upon approval, and appends UTC timestamped history entries.
- [ ] `save_gates(project_root, gates)` writes atomically via temp file + `os.replace()`.

**Verification:**
- [ ] Tests pass: `uv run pytest tests/hermes_cli/test_forge_gates.py -v`
- [ ] Build succeeds: `python3 -m py_compile hermes_cli/forge_gates.py`
- [ ] Manual check: Inspect generated `gates.json` structure against `SPEC-forge-api.md`.

**Dependencies:** None

**Files likely touched:**
- `hermes_cli/forge_gates.py`
- `tests/hermes_cli/test_forge_gates.py`

**Estimated scope:** Small (2 files)

---

### Task 2: Add `/api/forge/*` FastAPI router and Pydantic models (`forge-api`)

**Description:** Add Pydantic request models to `hermes_cli/web_models.py`, implement `hermes_cli/web_routers/forge.py` exposing `/api/forge/capabilities`, `/api/forge/decisions*`, `/api/forge/gates*` (including traversal-hardened artifact serving and `/api/events` broadcast), and `/api/forge/headroom/metrics`, and register `forge.router` in `hermes_cli/web_server.py`.

**Acceptance criteria:**
- [ ] All 8 `/api/forge/*` endpoints match `SPEC-forge-api.md`, offload disk/HTTP I/O via `asyncio.to_thread`, and reuse Hermes's existing session-token auth middleware.
- [ ] `GET /api/forge/gates/{n}/artifact` enforces `_canonical_path` + `_path_is_under` containment and validates `decision_id` against `^(?:DECISION-)?(\d{1,6})$`.
- [ ] `GET /api/forge/headroom/metrics` times out at `<= 1.5s` and returns HTTP `200` with `{ online: false, ... }` when Headroom is stopped.

**Verification:**
- [ ] Tests pass: `uv run pytest tests/hermes_cli/test_doctor_web_dashboard_import.py -v`
- [ ] Build succeeds: `python3 -m py_compile hermes_cli/web_models.py hermes_cli/web_routers/forge.py hermes_cli/web_server.py`
- [ ] Manual check: Verify `app.routes` contains all `/api/forge/*` paths.

**Dependencies:** Task 1

**Files likely touched:**
- `hermes_cli/web_models.py`
- `hermes_cli/web_routers/forge.py`
- `hermes_cli/web_server.py`

**Estimated scope:** Medium (3 files)

---

### Task 3: Add `TestClient` integration, auth, and security tests for `forge-api`

**Description:** Write comprehensive real-filesystem `TestClient` tests in `tests/hermes_cli/test_forge_router.py` exercising all `/api/forge/*` endpoints against `tmp_path`, verifying Hermes session-token enforcement (`401`), path-traversal/symlink rejection (`400`/`403`), Hindsight-offline local recall fallback, Headroom online/offline handling, and `forge.gate.updated` event broadcast.

**Acceptance criteria:**
- [ ] Every `/api/forge/*` endpoint is exercised end-to-end against real files in `tmp_path` (zero mocked filesystem).
- [ ] Unauthenticated requests return `401`; `../` traversal, external symlinks, and invalid `decision_id` values return `400`/`403`.
- [ ] Line coverage across `hermes_cli/forge_gates.py` and `hermes_cli/web_routers/forge.py` is `>= 85%`.

**Verification:**
- [ ] Tests pass: `uv run pytest tests/hermes_cli/test_forge_gates.py tests/hermes_cli/test_forge_router.py -v --cov=hermes_cli.forge_gates --cov=hermes_cli.web_routers.forge --cov-report=term-missing`
- [ ] Build succeeds: Existing `tests/hermes_cli/test_dashboard_initial_profile_bootstrap.py` still passes.
- [ ] Manual check: Review coverage report for uncovered error paths.

**Dependencies:** Task 2

**Files likely touched:**
- `tests/hermes_cli/test_forge_router.py`

**Estimated scope:** Small (1 file)

---

### Task 4: Scaffold `apps/studio` Vite + React 19 + Tailwind v4 workspace

**Description:** Initialize the standalone `apps/studio` npm workspace package aligned with `web/package.json` versions (React 19, Vite 8, TypeScript 6, Tailwind CSS v4, `motion`, `lucide-react`, `@hermes/shared`), including `hermesDevToken()` proxy plugin + `/demos` dev middleware in `vite.config.ts`, Vitest jsdom setup, and Obsidian Forge CSS design tokens in `src/index.css`.

**Acceptance criteria:**
- [ ] `apps/studio` resolves cleanly inside root npm workspaces and imports `@hermes/shared` without type errors.
- [ ] `vite.config.ts` proxies `/api` (HTTP + WS) to `HERMES_DASHBOARD_URL` (`127.0.0.1:9119`), injects the dev session token in `serve` mode only, and supports `base: './'` for `$0` static hosting.
- [ ] `npm --workspace apps/studio run check` (`typecheck`, `test`, `lint`) and `build` run cleanly on the starter entry point.

**Verification:**
- [ ] Tests pass: `npm --workspace apps/studio run check`
- [ ] Build succeeds: `npm --workspace apps/studio run build`
- [ ] Manual check: Confirm `ForgeAI/web/` has zero modified files.

**Dependencies:** None *(parallel with Tasks 1–3)*

**Files likely touched:**
- `apps/studio/package.json`
- `apps/studio/tsconfig.json`
- `apps/studio/vite.config.ts`
- `apps/studio/vitest.config.ts`
- `apps/studio/index.html`
- `apps/studio/src/index.css`
- `apps/studio/src/main.tsx`

**Estimated scope:** Medium (config bootstrap)

---

### Task 5: Generate, isolate, and optimize all 13 Style B Cozy Plush `.webp` avatars (`dots-assets`)

**Description:** Generate the remaining 5 Style B (Cozy Plush & Soft Felt) specialist characters (`qa`, `devops`, `docs`, `performance`, `researcher`) matching our approved Style B sheet (`manager` through `security`), extract/crop all 13 characters cleanly with transparent alpha cutouts (`256×256` WebP), save to `apps/studio/public/dots/<id>.webp`, and verify each file is `<= 40 KB`.

**Acceptance criteria:**
- [ ] All 13 `agent-profiles/` roles have cohesive Style B wool-felt plush `.webp` assets in `apps/studio/public/dots/`.
- [ ] Every `.webp` is square (`256×256`), has clean transparent cutout framing (no dark square box), and is `<= 40 KB`.
- [ ] Visual inspection confirms crisp glossy bead eyes, no mouths/noses, and accurate signature accessories for all 13 agents.

**Verification:**
- [ ] Tests pass: `ls -lh apps/studio/public/dots/*.webp` (13 files, each `<= 40 KB`)
- [ ] Build succeeds: Asset check script confirms 13 valid RGBA WebP images.
- [ ] Manual check: Visually inspect every generated avatar with `read_file`.

**Dependencies:** Task 4 *(directory exists)*

**Files likely touched:**
- `apps/studio/public/dots/*.webp` (13 binary assets)
- `apps/studio/scripts/verify-dots.mjs`

**Estimated scope:** Medium (asset generation + optimization script)

---

### Task 6: Implement typed 13-agent registry, SVG fallback, and reactive `<ForgeDot />` (`dots-assets`)

**Description:** Create `apps/studio/src/dots/` containing the exhaustive 13-role `AGENT_DOT_REGISTRY`, geometric eyes-only `<DotFallbackSvg />`, animated accessible `<ForgeDot />` (sizes `xs`–`xl`, states `idle`/`thinking`/`working`/`awaiting_gate`/`passed`/`error`, GPU-only motion respecting `useReducedMotion()`), and unit/a11y tests.

**Acceptance criteria:**
- [ ] `AGENT_DOT_REGISTRY` uses `as const satisfies Record<AgentProfileId, AgentDotMeta>` covering all 13 `agent-profiles/` roles.
- [ ] `<ForgeDot />` renders all 5 sizes and 6 states with accurate `aria-label`, falls back cleanly to `<DotFallbackSvg />` on image `error`, and disables animations under `prefers-reduced-motion`.
- [ ] `src/dots` tests verify disk presence of all 13 `.webp` files and achieve `>= 90%` coverage.

**Verification:**
- [ ] Tests pass: `npm --workspace apps/studio run test -- src/dots`
- [ ] Build succeeds: `npm --workspace apps/studio run typecheck && npm --workspace apps/studio run lint`
- [ ] Manual check: Verify `dots` exports cleanly from `src/dots/index.ts`.

**Dependencies:** Tasks 4, 5

**Files likely touched:**
- `apps/studio/src/dots/types.ts`
- `apps/studio/src/dots/registry.ts`
- `apps/studio/src/dots/DotFallbackSvg.tsx`
- `apps/studio/src/dots/ForgeDot.tsx`
- `apps/studio/src/dots/ForgeDot.test.tsx`

**Estimated scope:** Medium (5 files)

---

## Checkpoint 1: After Tasks 1–6 (Foundations)
- [ ] `uv run pytest tests/hermes_cli/test_forge_gates.py tests/hermes_cli/test_forge_router.py` passes (`>= 85%` coverage)
- [ ] All 13 transparent Style B Cozy Plush `.webp` assets visually verified and `<= 40 KB` each
- [ ] `npm --workspace apps/studio run test -- src/dots` passes (`>= 90%` coverage)
- [ ] `npm --workspace apps/studio run check` passes cleanly

---

## Phase 2: Dual-Mode Data Layer (`studio-data`)

### Task 7: Define Studio domain types, startup mode probe, and mid-flight Demo fixtures (`studio-data`)

**Description:** Implement `apps/studio/src/data/types.ts` (immutable `StudioSnapshot`, `PhaseGateRecord`, `DecisionRecord`, `WorktreeRecord`, `KanbanCardSummary`, `InviteModalPreviewState`, `StudioDataAdapter`), `mode-probe.ts` (`1200ms` timeout + `?mode=` override), and `demo-fixtures.ts` containing the full Team Invite & Role Modal sprint paused at Phase Gate 3 (ADR-019, OpenAPI, `015_create_team_invites.sql`, `DECISION-101..104`, worktrees, Kanban cards, and 13 specialist Peek records).

**Acceptance criteria:**
- [ ] `detectStudioMode()` respects `?mode=demo`/`?mode=live` and silently returns `"demo"` within `<= 1.3s` when `/api/forge/capabilities` is unreachable.
- [ ] `createInitialDemoSnapshot()` returns a fresh deep-cloned snapshot paused at Gate 3 with all 13 `AgentProfileId` statuses populated.
- [ ] All domain types are `readonly` and zero UI/Tailwind imports exist under `src/data/`.

**Verification:**
- [ ] Tests pass: `npm --workspace apps/studio run test -- src/data/mode-probe.test.ts`
- [ ] Build succeeds: `npm --workspace apps/studio run typecheck`
- [ ] Manual check: Verify `DECISION-104` and Gate 0–5 fixtures match `agent_specifications_v2 (2).md`.

**Dependencies:** Tasks 2, 6

**Files likely touched:**
- `apps/studio/src/data/types.ts`
- `apps/studio/src/data/mode-probe.ts`
- `apps/studio/src/data/demo-fixtures.ts`
- `apps/studio/src/data/mode-probe.test.ts`

**Estimated scope:** Medium (4 files)

---

### Task 8: Build reactive `StaticDemoEngine` (`studio-data`)

**Description:** Implement `apps/studio/src/data/demo-engine.ts` delivering the full `$0` interactive demo experience: natural-language Gate 3 visual feedback parser (mutating `InviteModalPreviewState` for CTA color, role helper tooltip, compact density, heading/copy), Manager → Tech Lead → Frontend animated transition timers (`~2.2s`), Gate 3→4→5 approval cascade, local weighted `"Why?"` Decision recall, specialist Live Peek lookup, and leak-free `resetDemoSprint()`/`dispose()`.

**Acceptance criteria:**
- [ ] Requesting visual changes at Gate 3 (via `reviewGate` or `sendManagerMessage`) animates Manager → Tech Lead → Frontend (`working` → `awaiting_gate`) and updates `InviteModalPreviewState` deterministically.
- [ ] Approving Gate 3 unlocks Gate 4 (Reviewer/Security/QA audit summary) and approving Gate 4 unlocks Gate 5 (DevOps canary soak).
- [ ] `recallDecisions("SHA-256")` ranks `DECISION-104` #1; `resetDemoSprint()` cancels all active timers and restores the untouched Gate 3 baseline.

**Verification:**
- [ ] Tests pass: `npm --workspace apps/studio run test -- src/data/demo-engine.test.ts`
- [ ] Build succeeds: `npm --workspace apps/studio run typecheck`
- [ ] Manual check: Confirm zero outbound `fetch()` calls occur inside `StaticDemoEngine`.

**Dependencies:** Task 7

**Files likely touched:**
- `apps/studio/src/data/demo-engine.ts`
- `apps/studio/src/data/demo-engine.test.ts`

**Estimated scope:** Small (2 files)

---

### Task 9: Build `LiveHermesAdapter`, HTTP/WS client, and `<StudioProvider />` (`studio-data`)

**Description:** Implement `live-client.ts` (session token header + `?ticket=`/`?token=` WS auth matching `web/src/lib/api.ts`), `live-adapter.ts` wiring `@hermes/shared`'s `JsonRpcGatewayClient` (`/api/ws`), `/api/events`, `/api/plugins/kanban/board`, `/api/git/*`, `/api/profiles/*`, and `/api/forge/*` into `StudioDataAdapter`, and `studio-context.tsx` bridging the active adapter (plus live↔demo mode toggle) via React 19 `useSyncExternalStore`.

**Acceptance criteria:**
- [ ] `LiveHermesAdapter` streams `message.delta`/`message.complete` and maps `subagent.*`/`tool.*` events to live presence across the 13 `AgentProfileId`s.
- [ ] `reviewGate()` in Live Mode calls `POST /api/forge/gates/{n}/review` and forwards the review decision into the active Manager `/api/ws` session.
- [ ] Optional endpoint failures (Headroom stopped or Kanban plugin disabled) degrade cleanly without throwing; `live-adapter.test.ts` reaches `>= 85%` coverage.

**Verification:**
- [ ] Tests pass: `npm --workspace apps/studio run test -- src/data`
- [ ] Build succeeds: `npm --workspace apps/studio run check`
- [ ] Manual check: Confirm switching Live ↔ Demo calls `dispose()` on the outgoing adapter cleanly.

**Dependencies:** Tasks 2, 7, 8

**Files likely touched:**
- `apps/studio/src/data/live-client.ts`
- `apps/studio/src/data/live-adapter.ts`
- `apps/studio/src/data/studio-context.tsx`
- `apps/studio/src/data/index.ts`
- `apps/studio/src/data/live-adapter.test.ts`

**Estimated scope:** Medium (5 files)

---

## Checkpoint 2: After Tasks 7–9 (Data Layer)
- [ ] `npm --workspace apps/studio run test -- src/data` passes (`>= 85%` coverage)
- [ ] Mode probe, Demo Engine feedback loop, and Live Adapter contract tests all pass
- [ ] `npm --workspace apps/studio run check` passes with zero errors

---

## Phase 3: Adaptive 3-Zone Command Studio UI (`studio-shell`)

### Task 10: Build 3-Zone `App` shell, `TopBar`, `FleetRail`, and read-only `AgentPeekModal` (`studio-shell`)

**Description:** Implement the responsive Obsidian Forge 3-Zone layout in `App.tsx`, the 48px `TopBar` (brand, sprint pill, Reset Sprint in Demo Mode, Headroom savings pill, `[Live | Demo]` toggle, Portfolio trigger, dismissible `"How ForgeAI Works"` pill), the collapsible `FleetRail` listing all 13 Cozy Plush Dots (`Command` + `Specialists`), and the read-only `AgentPeekModal` (Worktree Diff, terminal log tail, SOUL boundaries, IAM rules).

**Acceptance criteria:**
- [ ] All 13 Cozy Plush Dots render in `FleetRail` with live status pills; clicking any specialist opens the read-only `AgentPeekModal` (honoring the Sole Point of Contact Invariant).
- [ ] Layout renders cleanly with zero horizontal overflow at `1440×900` & `1280×800` and collapses Left Rail / Right Canvas gracefully below `1024px`.
- [ ] No fake buttons appear for out-of-scope V1 items (no mic/voice button, no light-mode toggle).

**Verification:**
- [ ] Tests pass: `npm --workspace apps/studio run test -- src/components/FleetRail.test.tsx`
- [ ] Build succeeds: `npm --workspace apps/studio run check`
- [ ] Manual check: Verify `Escape` closes `AgentPeekModal` and focus returns cleanly.

**Dependencies:** Tasks 6, 9

**Files likely touched:**
- `apps/studio/src/App.tsx`
- `apps/studio/src/components/TopBar.tsx`
- `apps/studio/src/components/FleetRail.tsx`
- `apps/studio/src/components/AgentPeekModal.tsx`
- `apps/studio/src/components/FleetRail.test.tsx`

**Estimated scope:** Medium (5 files)

---

### Task 11: Build `ManagerChat` with inline Swarm Timeline, Decision chips, and Gate cards (`studio-shell`)

**Description:** Build the Center Stage Engineering Manager conversation (`ManagerChat.tsx` and focused inline card subcomponents): streaming Manager messages led by the golden-amber bow-tie Cozy Plush Dot, collapsible `SwarmTimelineCard`, clickable `Why? DECISION-XXX` chips (jumping Right Canvas to that Decision), inline `PhaseGateCard` (emerald **Approve Gate** + expandable inline **Request Changes** input), one-click judge quick-prompt pills, and keyboard-friendly composer.

**Acceptance criteria:**
- [ ] Clicking a `Why? DECISION-104` chip triggers `onInspectDecision("DECISION-104")` to focus that record in the Right Canvas.
- [ ] Inline `PhaseGateCard` submits `approve` or validated non-empty `request_changes` feedback directly through `useStudio().reviewGate(...)`.
- [ ] Judge quick-prompt pills populate/submit cleanly and `aria-live="polite"` announces Manager streaming updates.

**Verification:**
- [ ] Tests pass: `npm --workspace apps/studio run test -- src/components/ManagerChat.test.tsx`
- [ ] Build succeeds: `npm --workspace apps/studio run check`
- [ ] Manual check: Verify `Enter` sends and `Shift+Enter` inserts a newline without double-submitting.

**Dependencies:** Task 10

**Files likely touched:**
- `apps/studio/src/components/ManagerChat.tsx`
- `apps/studio/src/components/chat/InlineCards.tsx`
- `apps/studio/src/components/ManagerChat.test.tsx`

**Estimated scope:** Medium (3 files)

---

### Task 12: Build `RightCanvas`, `GateInspector`, and responsive `<InviteModalPreview />` (`studio-shell`)

**Description:** Build the 4-tab `RightCanvas` container, `GateInspector` (clickable Gate 0–5 stepper, ADR-019 / OpenAPI / SQL / PR Diff / Canary artifact views, and pinned bottom Active Git Worktrees strip opening specialist Live Peek), and the hero `<InviteModalPreview />` featuring animated `[Desktop 1440px | Tablet 768px | Mobile 390px]` switching that visibly updates in real time when judges request visual changes at Gate 3.

**Acceptance criteria:**
- [ ] Clicking Gates 0–5 in the stepper switches between real artifacts (`ADR-019`, `015_create_team_invites.sql`, Gate 3 interactive modal preview / Live Mode served screenshot, Gate 4 review summary, Gate 5 canary metrics).
- [ ] Viewport buttons resize the preview smoothly (`Desktop / Tablet / Mobile`) and `<InviteModalPreview />` reflects `InviteModalPreviewState` mutations (e.g., electric blue CTA + role helper tooltip).
- [ ] Clicking a Git worktree card opens that agent's read-only Live Peek diff.

**Verification:**
- [ ] Tests pass: `npm --workspace apps/studio run test -- src/components/gates/GateInspector.test.tsx`
- [ ] Build succeeds: `npm --workspace apps/studio run check`
- [ ] Manual check: Verify Live Mode image artifact URL uses `/api/forge/gates/3/artifact` with graceful fallback when absent.

**Dependencies:** Task 10 *(parallel with Tasks 11, 13)*

**Files likely touched:**
- `apps/studio/src/components/RightCanvas.tsx`
- `apps/studio/src/components/gates/GateInspector.tsx`
- `apps/studio/src/components/gates/InviteModalPreview.tsx`
- `apps/studio/src/components/gates/GateInspector.test.tsx`

**Estimated scope:** Medium (4 files)

---

### Task 13: Build `DecisionJournalPanel`, `SwarmGraphPanel`, and `KanbanReadOnlyPanel` (`studio-shell`)

**Description:** Implement the remaining three Right Canvas views plus the full `<App />` Demo Mode end-to-end integration test: `DecisionJournalPanel` (`"Why?"` recall search, Options Considered pros/cons matrix, blast radius, highlight flash on chip jump), `SwarmGraphPanel` (lightweight animated SVG hierarchy with clickable `<ForgeDot />` nodes and Gate callout), and `KanbanReadOnlyPanel` (4-column read-only status board with assignee Dots and dependency tags).

**Acceptance criteria:**
- [ ] Searching `"SHA-256"` or `"Redis"` in `DecisionJournalPanel` surfaces `DECISION-104` with full pros/cons comparison and highlights when jumped to from Manager Chat.
- [ ] `SwarmGraphPanel` renders the live Manager → Tech Lead → Specialists SVG hierarchy with animated handoff edges and opens Live Peek on node click.
- [ ] `App.test.tsx` proves the full Gate 3 feedback loop (`Request Changes` → live modal update → `Approve Gate` → Gate 4 → `Reset Sprint`) end-to-end.

**Verification:**
- [ ] Tests pass: `npm --workspace apps/studio run test`
- [ ] Build succeeds: `npm --workspace apps/studio run check`
- [ ] Manual check: Confirm `KanbanReadOnlyPanel` has zero drag handles or broken edit controls.

**Dependencies:** Tasks 10, 11, 12

**Files likely touched:**
- `apps/studio/src/components/decisions/DecisionJournalPanel.tsx`
- `apps/studio/src/components/swarm/SwarmGraphPanel.tsx`
- `apps/studio/src/components/kanban/KanbanReadOnlyPanel.tsx`
- `apps/studio/src/App.test.tsx`

**Estimated scope:** Medium (4 files)

---

## Checkpoint 3: After Tasks 10–13 (Studio UI)
- [ ] All `studio-shell` unit & full `<App />` E2E tests pass (`>= 80%` coverage)
- [ ] `npm --workspace apps/studio run check` passes (`typecheck`, `test`, `lint`)
- [ ] Core hackathon pitch flow (Gate 3 visual feedback loop + `"Why?"` Decision Journal + Agent Peek) works end-to-end

---

## Phase 4: Demo Apps Portfolio & `$0` Static Deployment (`portfolio-deploy`)

### Task 14: Build curated 11-app `PortfolioDrawer` with Featured demos and inline iframe preview (`portfolio-deploy`)

**Description:** Create `apps/studio/src/portfolio/catalog.ts` cataloging all 11 real `demo-apps/` (with `Earth 3D`, `RIGFORGE`, `NeonStrike FPS`, and `Chomp! Pac-Man` pinned as Featured and creator Cozy Plush Dot IDs attached), build `PortfolioDrawer.tsx` (category filters, ForgeAI branding, sandboxed inline iframe launcher + new-tab link using `resolveDemoAppUrl()`), wire it to `TopBar` (`?view=portfolio` supported), and add unit tests.

**Acceptance criteria:**
- [ ] All 11 `demo-apps/` appear in `PortfolioDrawer` with the 4 Featured demos highlighted at top and working category filters (`All`, `3D & Tools`, `Games`, `E-Commerce`).
- [ ] Clicking **Launch Inline** opens a dark modal with a properly sandboxed `<iframe>` pointed at `resolveDemoAppUrl(slug)` and an escape/close control.
- [ ] Zero upstream `"Rescape Hermes"` branding appears anywhere in the Portfolio UI.

**Verification:**
- [ ] Tests pass: `npm --workspace apps/studio run test -- src/portfolio`
- [ ] Build succeeds: `npm --workspace apps/studio run check`
- [ ] Manual check: Verify `?view=portfolio` opens the drawer directly on load.

**Dependencies:** Task 10

**Files likely touched:**
- `apps/studio/src/portfolio/catalog.ts`
- `apps/studio/src/portfolio/PortfolioDrawer.tsx`
- `apps/studio/src/portfolio/index.ts`
- `apps/studio/src/portfolio/PortfolioDrawer.test.tsx`
- `apps/studio/src/App.tsx`

**Estimated scope:** Medium (5 files)

---

### Task 15: Build zero-symlink `bundle-demos.mjs` static bundler (`portfolio-deploy`)

**Description:** Implement `apps/studio/scripts/bundle-demos.mjs` (zero external npm deps) wired into `apps/studio/package.json`'s `build` script: builds `demo-apps/pc-builder` (verifying `base: './'`), copies `pc-builder/dist/` and the 10 static HTML/CSS/JS demos cleanly into `apps/studio/dist/demos/<slug>/` (dereferencing symlinks, excluding `node_modules`/`.git`), emits `demos-manifest.json`, and fails the build if any expected `index.html` is missing.

**Acceptance criteria:**
- [ ] Running `npm --workspace apps/studio run build` outputs all 11 `apps/studio/dist/demos/<slug>/index.html` files with zero OS symlinks inside `dist/`.
- [ ] `pc-builder` ships only its built `dist/` bundle (no `node_modules/` or `.tsx` source files).
- [ ] Automated test (`bundle-demos.test.mjs`) verifies manifest completeness and symlink absence.

**Verification:**
- [ ] Tests pass: `node --test apps/studio/scripts/bundle-demos.test.mjs`
- [ ] Build succeeds: `npm --workspace apps/studio run build`
- [ ] Manual check: `find apps/studio/dist -type l` returns empty output.

**Dependencies:** Task 14

**Files likely touched:**
- `apps/studio/scripts/bundle-demos.mjs`
- `apps/studio/scripts/bundle-demos.test.mjs`
- `apps/studio/package.json`

**Estimated scope:** Small (3 files)

---

### Task 16: Add `$0` static hosting config and run full live-browser verification (`portfolio-deploy`)

**Description:** Add `apps/studio/vercel.json` (SPA rewrite excluding `/demos/*` and `/dots/*`, immutable cache headers for `/dots/*`), verify relative `BASE_URL` asset resolution for Cloudflare Pages & GitHub Pages compatibility, and run full verification: offline `vite preview` (zero backend) + real browser visual inspection across `1440×900`, `1280×800`, and `390×844` confirming Cozy Plush Dots, Gate 3 visual feedback loop, `"Why?"` Decision Journal, and playable `Earth 3D` / `RIGFORGE` / `NeonStrike`.

**Acceptance criteria:**
- [ ] `apps/studio/vercel.json` routes `/demos/*` and `/dots/*` directly while falling back SPA paths cleanly to `/index.html`.
- [ ] `npm --workspace apps/studio run preview` with Hermes stopped loads Studio in Demo Mode, all 13 Cozy Plush Dots, Gate 3 feedback loop, and playable bundled demos with zero `404` or console errors.
- [ ] Full Python (`uv run pytest tests/hermes_cli/test_forge_*.py`) and JS (`npm --workspace apps/studio run check && npm --workspace apps/studio run build`) suites pass green.

**Verification:**
- [ ] Tests pass: `uv run pytest tests/hermes_cli/test_forge_gates.py tests/hermes_cli/test_forge_router.py -v` and `npm --workspace apps/studio run check`
- [ ] Build succeeds: `npm --workspace apps/studio run build`
- [ ] Manual check: Visual inspection of rendered pages across Desktop (`1440×900`), Laptop (`1280×800`), and Mobile (`390×844`) viewports in browser.

**Dependencies:** Task 15

**Files likely touched:**
- `apps/studio/vercel.json`
- `apps/studio/README.md`

**Estimated scope:** Small (2 files)

---

## Checkpoint 4: Final Release Sign-Off
- [ ] All 16 tasks complete and verified
- [ ] All acceptance criteria across all 5 approved module specs satisfied
- [ ] Zero regressions in `ForgeAI/web/` or existing `tests/hermes_cli/` suites
- [ ] Ready to deploy at `$0` and demo live on `localhost`
