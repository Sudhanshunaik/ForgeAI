# Spec: Adaptive 3-Zone Command Studio UI (`studio-shell`) — V1

> **Module ID:** `studio-shell` (see [capability-map.md](capability-map.md))  
> **Depends on:** `dots-assets` ([SPEC-dots-assets.md](SPEC-dots-assets.md)), `studio-data` ([SPEC-studio-data.md](SPEC-studio-data.md))  
> **Status:** Approved (2026-12-20)

---

## Objective

Build the flagship **Adaptive 3-Zone Command Studio** web application in `apps/studio/` — blending **Obsidian Forge** dark-mode engineering precision (`#050507`, crisp `1px` structural borders, amber/cyan/emerald semantic accents) with the unmistakable warmth of all 13 **Style B (Cozy Plush & Soft Felt) ForgeAI Dots**. Every pixel optimizes for the hackathon judge's first 60 seconds: immediate clarity of the 13-agent Sovereign Engineering Team, the live **Phase Gate 3 visual feedback loop**, the **"Why?" Decision Journal**, read-only specialist **Live Peek**, and clean responsive behavior on laptops and judge devices.

### Layout & Core Zone Specifications

1. **Top Telemetry Bar (`48px` height, full width):**
   - **Left:** ForgeAI wordmark + Sprint pill (`Sprint: team-invite-modal`) + 1-click **Reset Sprint** icon button (visible in Demo Mode for back-to-back judge demos).
   - **Center:** Environment pill (`100% Local · DeepSeek V4` in Live Mode, or `Interactive Demo · Mid-Flight Sprint` in Demo Mode) + live **Headroom** token-savings pill (`Headroom -41% tokens`, dimmed cleanly when offline).
   - **Right:** `[Live | Demo]` segmented mode switcher (disables `Live` with helpful tooltip `"Run local Hermes backend to enable Live Mode"` when on public static URL) + **Portfolio** button (triggers `portfolio-deploy` drawer) + pane collapse toggles.

2. **Zone 1 — Left Rail (`260px` desktop, collapsible to `64px` icon strip; slide-over drawer `< 1024px`): Living 13-Agent Fleet Roster**
   - Header: `AGENT FLEET (13)` + active count indicator (`4 active`).
   - Structured cleanly into two scannable groups:
     - **Command:** `manager` (always anchored at top with live presence ring & `"Talking"` / `"Gatekeeper"` pill) and `tech_lead` (`"Orchestrating"`).
     - **Specialists (11):** `architect`, `database`, `backend`, `frontend`, `reviewer`, `security`, `qa`, `devops`, `docs`, `performance`, `researcher` — sorted with active / gate-blocked specialists pinned above idle ones, each displaying its **Style B `<ForgeDot size="sm" />`**, role title, and concise status pill (`Gate 1 Passed`, `12/12 Tests`, `Gate 3 Review`, `Idle`).
   - **Sole Point of Contact Invariant:** Clicking any specialist does **not** open a separate chat thread — it opens the **Read-Only Live Peek Sheet** showing:
     - Large `<ForgeDot size="lg" />` + role tagline + active Git worktree branch & status badge
     - Current Kanban card & latest terminal/tool execution tail
     - Tabbed mini-inspector: `Worktree Diff` (syntax-styled unified diff), `SOUL Boundaries` (owns / does-not-own), and `IAM Rules` (`allow` / `ask` / `deny` chips from `agent/permissions.py`)
     - Footer note: *"Insulated by Buffer Invariant — route feedback through Engineering Manager."*

3. **Zone 2 — Center Stage (`flex-1`, min `400px`): Engineering Manager Conversation + Inline Intelligent UI**
   - Header strip: `<ForgeDot agentId="manager" size="sm" />` **Engineering Manager** · *Sole Point of Contact* + subtle Gate 0–5 mini progress dots.
   - Conversational stream pairing clean readable prose with **inline interactive widgets**:
     - **Swarm Timeline Card** (collapsible): ordered phase rows with tiny `<ForgeDot size="xs" />` specialist avatars and live statuses (`Passed`, `In Progress`, `Awaiting Gate`).
     - **Clickable `"Why?"` Decision Chips** (`Why? DECISION-104: SHA-256 Token Hashing`): clicking immediately switches the Right Canvas to `Decisions` and focuses that Decision Record with a subtle amber flash highlight.
     - **Inline Phase Gate Review Card (`Gate 0–5`)**: amber-accented executive review card summarizing deliverables, linked Decision IDs, blast radius, an emerald **Approve Gate** button, and an expandable **Request Changes** inline input box (pressing Submit triggers `reviewGate(n, "request_changes", feedback)`).
   - **Bottom Composer Dock:**
     - One-click **Judge Quick-Prompt Pills** above the input (`"Why SHA-256 instead of Redis?"`, `"Make Invite button blue + add role tooltip"`, `"What is Backend working on?"`) so judges can test magic moments with a single click!
     - Clean rounded obsidian prompt bar (`Message Engineering Manager...`) with `Enter` to send / `Shift+Enter` for newline (no fake voice button, honoring V1 out-of-scope!).

4. **Zone 3 — Right Context Canvas (`38%` width, `420px–580px`, collapsible; bottom/tab view on `< 1024px`)**
   - 4 crisp underline tabs with live notification badges (e.g. amber dot on `Gate Inspector` when a gate awaits review):
     1. **`Gate Inspector` (default active):**
        - Compact horizontal **Phase Gate 0 → 5 Stepper** allowing judges to click back through approved gates (Gate 0 Scope Brief, Gate 1 `ADR-019` & OpenAPI contract, Gate 2 `015_create_team_invites.sql` + `0ms` lock analysis) or inspect the active **Gate 3 Visual & UX Inspection** (and Gates 4–5 once unlocked!).
        - **Gate 3 Hero Interactive Viewport Preview:** Segmented `[Desktop 1440px | Tablet 768px | Mobile 390px]` switcher resizing the preview frame smoothly with `motion` layout animation! In Demo Mode renders a real interactive `<InviteModalPreview />` that visibly reflects judge feedback (button theme, role helper tooltip, compact density, custom heading); in Live Mode displays served screenshots from `/api/forge/gates/3/artifact` (with clean fallback if none uploaded yet).
        - Bottom pinned **Active Git Worktrees Strip** (`worktree/backend-invites · 12/12 PASS`, `worktree/frontend-invites · Awaiting Approval`) with tiny `<ForgeDot size="xs" />` badges — clicking a worktree opens that specialist's Live Peek diff!
     2. **`Decisions ("Why" Engine)`:**
        - Instant search/recall bar (`Ask "Why did we...?"`) wired to `recallDecisions()`.
        - Expandable Decision Cards displaying `DECISION-XXX`, author `<ForgeDot size="xs" />`, associated Gate, Problem Context, **Options Considered** comparison table (Pros / Cons / Complexity with Chosen Option highlighted), Rationale, Blast Radius chips, Reversibility, and `APPROVED / PENDING / REQUESTED_CHANGES` badge.
     3. **`Swarm Graph`:**
        - Clean responsive hierarchical SVG topology (`Human → Engineering Manager → Tech Lead → Parallel Specialists`) rendered with real `<ForgeDot />` nodes, animated dashed/luminous SVG flow edges along active handoffs, and an amber Gate checkpoint callout on the active edge. Clicking any node opens its Live Peek.
     4. **`Kanban` (Read-Only Live View):**
        - Compact 4-column board (`Todo`, `In Progress`, `Review`, `Done`) showing task cards, assignee `<ForgeDot size="xs" />`, dependency tags (`Blocked by #2`), and active worker pulse. Clearly read-only (no drag handles).

---

## Tech Stack

- **Workspace package:** `apps/studio`
- **Core:** React 19, Vite 8, TypeScript 6, Tailwind CSS v4 (`@tailwindcss/vite`)
- **Animation:** `motion` (`motion/react` — layout transitions, AnimatePresence drawers, subtle timeline reveals; always honors `useReducedMotion`)
- **Icons:** `lucide-react`
- **Typography:** `Inter` / system grotesque sans + `JetBrains Mono` / system monospace for branch names, SQL, diffs, and `DECISION-XXX` IDs
- **Test runner:** `vitest` + `@testing-library/react` + `@testing-library/user-event`

---

## Commands

```bash
# Run studio dev server (with Vite proxy to local Hermes backend on :9119)
npm --workspace apps/studio run dev

# Run all studio-shell component & integration tests
npm --workspace apps/studio run test

# Typecheck, lint, and production build
npm --workspace apps/studio run check
npm --workspace apps/studio run build
```

---

## Project Structure

```text
apps/studio/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
└── src/
    ├── main.tsx
    ├── index.css                      # Obsidian Forge design tokens (@theme variables, crisp hairline borders, custom scrollbars)
    ├── App.tsx                        # <StudioProvider /> + Adaptive 3-Zone responsive shell + keyboard shortcuts
    └── components/
        ├── TopBar.tsx                 # Brand, sprint pill, Reset Demo button, Headroom pill, Live/Demo toggle, Portfolio trigger
        ├── FleetRail.tsx              # Left 13-agent Cozy Plush Dots roster (Command + Specialists)
        ├── AgentPeekModal.tsx         # Read-only Live Peek drawer (Worktree Diff, terminal log, SOUL boundaries, IAM rules)
        ├── ManagerChat.tsx            # Center thread, SwarmTimelineCard, DecisionChip, PhaseGateCard, quick-prompt chips, composer
        ├── RightCanvas.tsx            # 4-tab container (Gate Inspector, Decisions, Swarm Graph, Kanban)
        ├── gates/
        │   ├── GateInspector.tsx      # Gate 0–5 stepper + artifact viewer + active worktree strip
        │   └── InviteModalPreview.tsx # Live-reactive Team Invite & Role Modal rendered inside Desktop/Tablet/Mobile viewport frame
        ├── decisions/
        │   └── DecisionJournalPanel.tsx # "Why?" recall search + Options Considered pros/cons cards + blast radius
        ├── swarm/
        │   └── SwarmGraphPanel.tsx    # Hierarchical SVG topology with live <ForgeDot /> nodes & animated handoffs
        └── kanban/
            └── KanbanReadOnlyPanel.tsx # 4-column read-only live status board with assignee Dots & dependency tags
```

---

## Code Style

Obsidian Forge semantic CSS tokens (`bg-obsidian-0`, `bg-obsidian-1`, `border-hairline`, `text-ink-primary`, `text-ink-secondary`, `accent-amber`, `accent-cyan`, `accent-emerald`), focused components (`< 250` lines each), no raw opacity hacks on text (`>= 0.7` floor, minimum `12px` readable text size), and accessible keyboard navigation.

```tsx
interface PhaseGateCardProps {
  readonly gate: PhaseGateRecord;
  readonly busy: boolean;
  readonly onApprove: (gateNumber: GateNumber) => void;
  readonly onRequestChanges: (gateNumber: GateNumber, feedback: string) => void;
  readonly onInspectDecision: (decisionId: string) => void;
}
```

Key conventions:
- Every component consumes data exclusively via `useStudio()` or explicit readonly props — zero direct `fetch()` calls inside React UI components.
- Never show raw compiler stack traces or blank white flashes; every tab and drawer has intentional dark-obsidian loading/empty states.
- Use `aria-live="polite"` on Manager streaming replies and Gate status transitions.

---

## Testing Strategy

- **Framework:** `vitest` + `@testing-library/react` + `@testing-library/user-event` + `jsdom`
- **Test location:** Co-located `*.test.tsx` files alongside major panels (`ManagerChat.test.tsx`, `GateInspector.test.tsx`, `DecisionJournalPanel.test.tsx`, `FleetRail.test.tsx`, `App.test.tsx`).
- **Coverage target:** `>= 80%` across `apps/studio/src/components/*`.
- **Required test levels:**
  1. **Component tests:** Left rail lists all 13 agents and opens read-only Live Peek on specialist click; Decision chips jump the Right Canvas to the `Decisions` tab and highlight the matching `DECISION-XXX`; Viewport switcher toggles `Desktop / Tablet / Mobile` frame widths.
  2. **End-to-End UI Flow test (`App.test.tsx` in Demo Mode):** Boots full `<App />` in Demo Mode → verifies Gate 3 active → submits `"Make the Invite button blue and add a role tooltip"` via Request Changes → verifies Manager + Frontend response and updated blue button + tooltip inside `<InviteModalPreview />` → clicks **Approve Gate** → verifies Gate 4 activates → clicks **Reset Sprint** → restores clean Gate 3 state.
  3. **Live Browser Visual Verification:** Inspect rendered app across Desktop (`1440×900`), Laptop (`1280×800`), and Mobile (`390×844`) viewports with zero console errors or horizontal overflow.

---

## Boundaries

- **Always:**
  - Keep `studio-shell` strictly dark-mode Obsidian Forge with `>= 4.5:1` WCAG text contrast and `>= 12px` minimum readable text size.
  - Preserve the **Sole Point of Contact Invariant** — specialist clicks open read-only Live Peek, never a rival chat box.
  - Keep components modular (`< 400` lines each, zero god-components).
- **Ask first:**
  - Adding heavy visualization libraries (e.g., `@xyflow/react`, `three`, `recharts`) when lightweight native SVG + `motion` keeps the `$0` static bundle tiny and fast.
  - Adding a new top-level route or sidebar page beyond the 3-Zone Studio + Portfolio Drawer.
- **Never:**
  - Add fake/broken buttons for out-of-scope V1 items (no mic/voice button, no light-mode toggle, no fake Kanban drag handles, no Hermes Settings/Cron/OAuth tabs).
  - Embed raw xterm.js terminal inside the Center Manager Chat.
  - Modify any file inside `ForgeAI/web/`.

---

## Success Criteria

- [ ] First paint renders all 3 zones crisply at `1440×900` and `1280×800` with zero scroll-trap or horizontal overflow, and gracefully collapses Left Rail + Right Canvas into drawers/tabs below `1024px`.
- [ ] All 13 Style B Cozy Plush Dots appear in the Left Rail with live reactive states and open the read-only Live Peek sheet on click.
- [ ] Clicking a `Why? DECISION-104` chip inside Manager Chat focuses `DECISION-104` in the Right Canvas `Decisions` tab within one render frame.
- [ ] Submitting visual feedback at Phase Gate 3 visibly animates the Manager → Tech Lead → Frontend handoff and updates `<InviteModalPreview />` across Desktop/Tablet/Mobile viewports.
- [ ] Clicking **Approve Gate** advances the Phase Gate stepper and streams the Manager's handoff update cleanly; clicking **Reset Sprint** resets Demo Mode instantaneously.
- [ ] `npm --workspace apps/studio run check` (`typecheck`, `test`, `lint`) and `build` pass with zero errors and `>= 80%` test coverage.

---

## Out of Scope (Deferred)

- **Light mode / multi-theme switcher** — Explicitly deferred to V2 per confirmed intent.
- **Live voice / microphone / TTS controls** — Explicitly deferred to V2 per confirmed intent.
- **Drag-and-drop Kanban editing & inline ticket creation** — Explicitly deferred to V2; Kanban tab is read-only live telemetry in V1.
- **Editable React Flow / node-wiring Swarm Graph** — Deferred to V2; V1 renders a sleek interactive clickable SVG topology with live animated handoffs.

---

## Resolved Questions

1. **Swarm Graph rendering:** Approved — build with lightweight, crisp interactive SVG + `motion` (no React Flow bloat).
2. **Default Landing State:** Approved — land judges directly inside the pre-loaded mid-flight Gate 3 sprint with a compact dismissible `"How ForgeAI Works"` helper pill.
