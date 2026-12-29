# Spec: Dual-Mode Studio Data Layer (`studio-data`) — V1

> **Module ID:** `studio-data` (see [capability-map.md](capability-map.md))  
> **Depends on:** `forge-api` ([SPEC-forge-api.md](SPEC-forge-api.md))  
> **Status:** Approved (2026-12-20)

---

## Objective

Provide a clean, strongly typed, mode-agnostic data and state layer (`StudioDataAdapter` + React context/store) that powers `studio-shell` identically across two execution modes:

1. **Live Hermes Mode (`localhost`):** Automatically connects to the running Hermes FastAPI server (`forge-api`, `/api/ws` JSON-RPC via `@hermes/shared`, `/api/plugins/kanban/*`, `/api/git/*`, `/api/profiles/*`) so judges at a live booth can chat with the real Engineering Manager, interrogate live Decision Journal YAML files, inspect active Git worktrees/Kanban boards, and approve or request changes at real Phase Gates.
2. **Static Demo Mode (`$0` public URL & stage fast-forward):** Runs completely in-browser with zero backend dependencies, pre-loaded with the **Team Invite & Role Modal** sprint paused cleanly at **Phase Gate 3: Visual & UX Inspection** — including a genuinely reactive Gate 3 visual feedback loop, interactive `"Why?"` Decision Journal recall, realistic specialist Live Peek data (diffs, terminal logs, SOUL summaries, IAM rules), and 1-click **Reset Sprint** between judges.

### Key Architectural Contracts

1. **Automatic Mode Probe (`detectStudioMode`):**
   - Honors explicit URL override `?mode=demo` or `?mode=live`.
   - Otherwise calls `GET /api/forge/capabilities` with a `1200ms` `AbortController` timeout.
   - Resolves silently to `"demo"` when unreachable (public `$0` static host) — never flashes a red network error on public deployments!
   - When `capabilities.live === true`, exposes both `"live"` and `"demo"` in the Top Bar toggle so presenters can switch seamlessly during a pitch.
2. **Unified `StudioDataAdapter` Interface:**
   - `loadSnapshot(projectPath?: string): Promise<StudioSnapshot>` — returns full immutable state (`sprint`, `agents[13]`, `messages[]`, `gates[6]`, `decisions[]`, `worktrees[]`, `kanbanCards[]`, `headroom`).
   - `sendManagerMessage(text: string): Promise<void>` — in Live Mode submits via `JsonRpcGatewayClient` (`prompt.submit` targeting the `manager` profile session) and streams `message.delta`, `tool.start`, `subagent.*` events; in Demo Mode parses judge intent (`"Why ...?"`, Gate 3 visual tweak requests like *"make button blue"*, *"add role tooltip"*, *"light preview"*, or general sprint questions) and streams realistic chunked responses + live Dot state transitions.
   - `reviewGate(gateNumber: GateNumber, action: "approve" | "request_changes", feedback?: string): Promise<void>`:
     - **Live Mode:** Calls `POST /api/forge/gates/{n}/review` AND forwards the structured approval/feedback message into the active Manager `/api/ws` session so the Manager reacts live.
     - **Demo Mode:**
       - On `request_changes` at Gate 3: sets Manager → `thinking`, Tech Lead → `working`, Frontend → `working` for `~2.2s`, updates the live `InviteModalSpec` visual config (button color, helper tooltip, role badge, copy) based on the judge's feedback text, appends a live worktree commit/log entry, and returns Frontend to `awaiting_gate` with the visibly updated modal!
       - On `approve` at Gate 3: advances seamlessly through Gate 4 (Code Reviewer catching & fixing a mock edge case + Security + QA green checks) → Gate 4 awaiting review → Gate 5 DevOps Canary → Completed!
   - `recallDecisions(query: string): Promise<DecisionRecallResult>` — calls `POST /api/forge/decisions/recall` in Live Mode or runs local weighted token scoring over demo `DecisionRecord[]` in Demo Mode.
   - `peekAgent(agentId: AgentProfileId): Promise<AgentPeekData>` — fetches `/api/profiles/{id}/soul`, `/api/profiles/{id}/permissions`, active Kanban card/log, and worktree diff in Live Mode, or returns rich pre-authored specialist telemetry in Demo Mode.
   - `resetDemoSprint(): void` — cleanly resets the pre-loaded mid-flight sprint to Gate 3 in Demo Mode.
   - `subscribe(listener: (snapshot: StudioSnapshot) => void): () => void` — immutable state updates driving React via `useSyncExternalStore`.

---

## Tech Stack

- **Language:** TypeScript 6 (`strict: true`)
- **Shared transport:** `@hermes/shared` (`JsonRpcGatewayClient`, `GatewayEvent`, `buildHermesWebSocketUrl`) from `apps/shared`
- **State bridge:** Pure immutable store + React 19 `useSyncExternalStore` (zero external Redux/Zustand bloat)
- **Test runner:** `vitest` (with mock `fetch` / `WebSocket` harnesses for `LiveHermesAdapter`, real deterministic tests for `StaticDemoEngine`)

---

## Commands

```bash
# Run studio-data unit & adapter contract tests (from ForgeAI/)
npm --workspace apps/studio run test -- src/data

# Typecheck & lint
npm --workspace apps/studio run typecheck
npm --workspace apps/studio run lint
```

---

## Project Structure

```text
apps/studio/src/data/
├── types.ts                  # Immutable domain contracts: StudioSnapshot, PhaseGateRecord, DecisionRecord, WorktreeRecord, KanbanCardSummary, InviteModalPreviewState, StudioDataAdapter
├── mode-probe.ts             # detectStudioMode() with 1200ms AbortController timeout + ?mode= override
├── live-client.ts            # Thin typed HTTP helper (X-Hermes-Session-Token + ?ticket= WS auth matching web/src/lib/api.ts)
├── live-adapter.ts           # LiveHermesAdapter: /api/ws JSON-RPC + /api/events + /api/plugins/kanban + /api/git + /api/profiles + /api/forge/*
├── demo-fixtures.ts          # Pre-loaded mid-flight Team Invite & Role Modal sprint (Gate 3 paused, ADR-019, OpenAPI, 015_invites.sql, DECISION-101..104, worktrees, Kanban, 13 agent peeks)
├── demo-engine.ts            # StaticDemoEngine: reactive Gate 3 feedback parser (mutates live modal preview), Gate 3→4→5 progression, "Why?" recall, realistic streaming timers, resetDemoSprint()
├── studio-context.tsx        # <StudioProvider /> & useStudio() hook bridging active adapter via useSyncExternalStore
├── demo-engine.test.ts       # Unit tests for Gate 3 feedback loop, Gate progression, "Why?" recall, reset immutability
├── live-adapter.test.ts      # Contract tests for LiveHermesAdapter (JSON-RPC events -> agent presence mapping, forge-api calls, graceful offline fallback)
└── index.ts                  # Public module barrel
```

---

## Code Style

Pure immutable snapshot transitions (never mutate arrays/records in place), strict discriminated unions for inline chat cards, and explicit cleanup of every timer and WebSocket listener.

```ts
export type InlineCard =
  | { readonly kind: "swarm_timeline"; readonly steps: readonly SwarmTimelineStep[] }
  | { readonly kind: "decision_chip"; readonly decisionId: string; readonly title: string }
  | { readonly kind: "phase_gate"; readonly gateNumber: GateNumber; readonly status: GateStatus };

export interface StudioDataAdapter {
  readonly mode: StudioMode;
  getSnapshot(): StudioSnapshot;
  subscribe(listener: () => void): () => void;
  sendManagerMessage(text: string): Promise<void>;
  reviewGate(
    gateNumber: GateNumber,
    action: "approve" | "request_changes",
    feedback?: string,
  ): Promise<void>;
  recallDecisions(query: string): Promise<DecisionRecallResult>;
  peekAgent(agentId: AgentProfileId): Promise<AgentPeekData>;
  resetDemoSprint?(): void;
  dispose(): void;
}
```

Key conventions:
- Every state change replaces `snapshot` with a new top-level object reference so `useSyncExternalStore` triggers minimal, predictable re-renders.
- Every `setTimeout` inside `StaticDemoEngine` is tracked in an active timer set and cleared inside `dispose()` and `resetDemoSprint()` so unmounted components or rapid resets never leak stale events.
- Auth tokens are read from `window.__HERMES_SESSION_TOKEN__` (or Vite dev proxy injection, mirroring `web/vite.config.ts`) and never persisted to `localStorage`.

---

## Testing Strategy

- **Framework:** `vitest` (Node/jsdom)
- **Test location:** `apps/studio/src/data/*.test.ts`
- **Coverage target:** `>= 85%` across `apps/studio/src/data/*`.
- **Required test levels:**
  1. **Mode Probe tests:** `?mode=demo` skips network fetch; unreachable `/api/forge/capabilities` resolves cleanly to `"demo"` within `1.2s`; healthy probe resolves to `"live"` with feature flags.
  2. **Demo Engine tests:** Pre-loaded snapshot starts paused at Gate 3 with all 13 agents present; `reviewGate(3, "request_changes", "Make button electric blue and add a role tooltip")` transitions Frontend Dot (`working` → `awaiting_gate`) and updates `InviteModalPreviewState` (`ctaVariant: "blue"`, `showRoleTooltip: true`); `reviewGate(3, "approve")` unlocks Gate 4; `recallDecisions("SHA-256")` ranks `DECISION-104` #1; `resetDemoSprint()` cancels pending timers and restores the clean Gate 3 baseline.
  3. **Live Adapter contract tests:** Verifies `subagent.start` / `subagent.complete` / `tool.start` / `message.delta` JSON-RPC events map cleanly to the 13 `AgentProfileId` presence states; verifies `reviewGate` invokes both `POST /api/forge/gates/{n}/review` and Manager `prompt.submit`; verifies offline Headroom or Kanban gracefully degrades without throwing.

---

## Boundaries

- **Always:**
  - Keep `studio-data` 100% decoupled from React DOM styling/Tailwind (only pure TS + thin React provider).
  - Support instant clean switching between Live Mode and Demo Mode without page reload.
  - Guarantee Demo Mode makes **zero outbound network requests** (except the single silent startup probe unless `?mode=demo`).
- **Ask first:**
  - Adding any third-party state management library (e.g. Zustand, TanStack Query) instead of native React 19 `useSyncExternalStore`.
  - Modifying `@hermes/shared` wire contract files in `apps/shared`.
- **Never:**
  - Store secrets or LLM API keys in browser storage or Demo Mode fixtures.
  - Let a failed optional endpoint (e.g., Kanban plugin disabled or Headroom proxy stopped) crash `loadSnapshot()` in Live Mode.
  - Mutate shared fixture objects in place during Demo Mode interactions (always deep-clone baseline on init & reset).

---

## Success Criteria

- [ ] On a `$0` static host (no backend), `detectStudioMode()` silently boots into Demo Mode in `< 1.3s` with zero console errors or red error banners.
- [ ] On `localhost` with `hermes web` running, `LiveHermesAdapter` connects to `/api/ws`, `/api/forge/*`, `/api/git/worktrees`, `/api/profiles`, and `/api/plugins/kanban/board`, streaming real Manager responses and reflecting live subagent presence across the 13 Dots.
- [ ] In Demo Mode, requesting visual changes at Phase Gate 3 (e.g. button color, tooltip, role copy, compact spacing) visibly animates Manager → Tech Lead → Frontend Dot and updates the live Gate 3 preview state within `~2.5s`.
- [ ] Asking `"Why did we use SHA-256?"` or searching `"Redis"` returns `DECISION-104` with options considered, rationale, and blast radius in both Live Mode and Demo Mode.
- [ ] Clicking **Reset Sprint** cleanly restores the mid-flight Gate 3 state with zero lingering timers.
- [ ] `npm --workspace apps/studio run test -- src/data`, `typecheck`, and `lint` pass with `>= 85%` coverage.

---

## Out of Scope (Deferred)

- **Browser `localStorage` persistence of Demo Mode edits across page reloads** — Deferred to V2; judges refreshing a public URL should always land cleanly on the crisp pre-loaded Gate 3 pitch state.
- **Multi-sprint concurrent WebSocket multiplexing** — Deferred to V2; V1 focuses on one active sprint per Studio window.
- **Kanban write mutations (card drag/create/delete)** — Explicitly out of scope for V1 (read-only live status view).

---

## Resolved Questions

1. **Vite dev server auto-token injection:** Approved — `apps/studio/vite.config.ts` will reuse the `hermesDevToken()` proxy plugin pattern from `web/vite.config.ts` so local dev auto-authenticates against `127.0.0.1:9119`.
