# Spec: ForgeAI Cozy Plush Dots Character Pack (`dots-assets`) — V1

> **Module ID:** `dots-assets` (see [capability-map.md](capability-map.md))  
> **Depends on:** None (root visual identity module; consumed by `studio-shell`)  
> **Status:** Approved (2026-12-20)

---

## Objective

Create the complete, cohesive **13-agent Style B (Cozy Plush & Soft Felt) ForgeAI Dots** character system and its reactive `<ForgeDot />` React presence component inside `apps/studio/`. Every agent in `agent-profiles/` gets an unmistakable, warm plushie silhouette with glossy bead eyes and one signature accessory — contrasting memorably against ForgeAI Studio's razor-sharp obsidian dark UI while remaining crisp at `24px–96px` and lightweight enough for `$0` static hosting.

### Complete 13-Agent Cast Contract

| # | Profile ID (`agent-profiles/`) | Display Name | Silhouette & Hue | Signature Accessory | Gate Ownership |
|---|---|---|---|---|---|
| 1 | `manager` | Engineering Manager | Golden-amber fuzzy sphere (`#f59e0b`) | Stitched charcoal felt bow tie | Gatekeeper (Gates 0–5) |
| 2 | `tech_lead` | Tech Lead | Sky-cyan plush squircle (`#22d3ee`) | Matte round spectacles + stitched badge | Swarm Commander |
| 3 | `architect` | System Architect | Lavender-indigo rounded triangle (`#8b5cf6`) | Square drafting glasses | Gate 1 |
| 4 | `database` | Database Engineer | Denim-blue stitched stacked cushion-cylinder (`#3b82f6`) | Thin wire round spectacles | Gate 2 |
| 5 | `backend` | Backend Engineer | Mint-emerald plush pill/capsule (`#10b981`) | Padded charcoal studio headphones | Gate 3 (API) |
| 6 | `frontend` | Frontend Engineer | Peach-coral puffy cloud-blob (`#fb7185`) | Knitted warm-amber beret | Gate 3 (Visual) |
| 7 | `reviewer` | Code Reviewer | Silver-gray plush hexagon (`#94a3b8`) | Skeptical tilted bead eyes + brass monocle | Gate 4 (Code) |
| 8 | `security` | Security Engineer | Berry-crimson plush shield-blob (`#ef4444`) | Sleek dark matte sunglasses | Gate 4 (Security) |
| 9 | `qa` | QA Engineer | Zesty lime-yellow plush star/burst blob (`#a3e635`) | Stitched charcoal lab goggles | Gate 4 (QA) |
| 10 | `devops` | DevOps / SRE | Ocean-teal plush rounded rocket-capsule (`#14b8a6`) | Miniature stitched amber hard hat | Gate 5 |
| 11 | `docs` | Documentation Eng | Warm cream-ivory plush rounded book-squircle (`#f5f0e1`) | Stitched coral bookmark tab | Post-Deploy |
| 12 | `performance` | Performance Analyst | Vivid tangerine aerodynamic teardrop dot (`#fb923c`) | Sleek dark racing visor | Gate 3 & 4 |
| 13 | `researcher` | Researcher | Soft seafoam-sky plush rounded owl-orb (`#38bdf8`) | Miniature stitched brass magnifying lens | Recon / Support |

### Reactive Presence States (`AgentPresenceState`)

`<ForgeDot />` renders any agent across 6 live visual states using GPU-composited animations (`transform` & `opacity` only):
- `idle` — Calm lowered prominence (`opacity: 0.72`), crisp subtle border ring, zero bounce.
- `thinking` — Soft breathing scale (`1.0 → 1.04`) + gentle rotating subtle halo ring.
- `working` — Vibrant agent-accent ring glow + playful plushie micro-bob + orbiting activity spark dot.
- `awaiting_gate` — Prominent forge-amber (`#f59e0b`) double-pulse attention halo + compact amber gate dot badge.
- `passed` — Crisp emerald (`#10b981`) check micro-badge pinned bottom-right.
- `error` — Crimson (`#ef4444`) border ring + subtle one-shot horizontal attention shake.

---

## Tech Stack

- **Workspace package:** `apps/studio` (React 19, TypeScript 6, Vite 8, Tailwind CSS v4)
- **Motion:** `motion` (`motion/react`, `useReducedMotion`) — aligned with `web/package.json`
- **Icons (micro-badges):** `lucide-react` (`Check`, `AlertTriangle`, `ShieldAlert`)
- **Asset format:** Transparent/edge-blended square WebP (`256×256` `@2x` retina display, `<= 40 KB` per character, total cast `<= 520 KB`) with zero-network inline SVG geometric fallback (`DotFallbackSvg`)
- **Test runner:** `vitest` + `@testing-library/react`

---

## Commands

```bash
# Run dots-assets unit & accessibility tests (from ForgeAI/)
npm --workspace apps/studio run test -- src/dots

# Typecheck and lint
npm --workspace apps/studio run typecheck
npm --workspace apps/studio run lint

# Verify asset bundle budget (each avatar <= 40 KB WebP)
ls -lh apps/studio/public/dots/*.webp
```

---

## Project Structure

```text
apps/studio/
├── public/
│   └── dots/
│       ├── manager.webp
│       ├── tech_lead.webp
│       ├── architect.webp
│       ├── database.webp
│       ├── backend.webp
│       ├── frontend.webp
│       ├── reviewer.webp
│       ├── security.webp
│       ├── qa.webp
│       ├── devops.webp
│       ├── docs.webp
│       ├── performance.webp
│       └── researcher.webp
└── src/
    └── dots/
        ├── types.ts               # AgentProfileId (13-union), AgentPresenceState, DotSize, AgentDotMeta
        ├── registry.ts            # Immutable typed catalog mapping all 13 AgentProfileIds -> visual & domain metadata
        ├── DotFallbackSvg.tsx     # Crisp geometric eyes-only SVG fallback matching each agent's silhouette & hue
        ├── ForgeDot.tsx           # Reactive animated plush avatar with presence ring, status badge & a11y label
        ├── ForgeDot.test.tsx      # Vitest coverage: all 13 IDs, all 6 states, reduced-motion, img fallback, a11y
        └── index.ts               # Public module barrel
```

---

## Code Style

Strict TypeScript, readonly immutable registry records, Tailwind v4 tokens, `motion/react` with `useReducedMotion` honored on every animated variant, and accessible `role="img"` labels.

```tsx
import { motion, useReducedMotion } from "motion/react";
import { AGENT_DOT_REGISTRY } from "./registry";
import type { AgentPresenceState, AgentProfileId, DotSize } from "./types";

const SIZE_PX: Record<DotSize, number> = {
  xs: 24,
  sm: 32,
  md: 44,
  lg: 64,
  xl: 96,
};

export interface ForgeDotProps {
  readonly agentId: AgentProfileId;
  readonly state?: AgentPresenceState;
  readonly size?: DotSize;
  readonly showBadge?: boolean;
  readonly className?: string;
}

export function ForgeDot({
  agentId,
  state = "idle",
  size = "md",
  showBadge = true,
  className,
}: ForgeDotProps) {
  const reducedMotion = useReducedMotion();
  const meta = AGENT_DOT_REGISTRY[agentId];
  const px = SIZE_PX[size];

  return (
    <motion.span
      role="img"
      aria-label={`${meta.name} — ${state.replace("_", " ")}`}
      animate={reducedMotion || state !== "working" ? undefined : { y: [0, -2.5, 0] }}
      transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
      style={{ width: px, height: px }}
      className={className}
    >
      {/* Ring glow + plush WebP avatar + fallback + micro-badge */}
    </motion.span>
  );
}
```

Key conventions:
- `AGENT_DOT_REGISTRY` uses `as const satisfies Record<AgentProfileId, AgentDotMeta>` so missing any of the 13 `agent-profiles/` IDs fails `tsc` immediately.
- Never hardcode raw image paths in UI consumers; always read from `AGENT_DOT_REGISTRY[agentId]`.
- Keep animations strictly on `transform` and `opacity` so all 13 Dots animate smoothly at 60fps in the left rail and Swarm Graph.

---

## Testing Strategy

- **Framework:** `vitest` + `@testing-library/react` + `jsdom`
- **Test location:** `apps/studio/src/dots/ForgeDot.test.tsx` and `apps/studio/src/dots/registry.test.ts`
- **Coverage target:** `>= 90%` across `apps/studio/src/dots/*`.
- **Required test levels:**
  1. **Contract tests (`registry.test.ts`):** Every directory in `agent-profiles/` (all 13 roles) has a complete registry entry with valid hex accent, non-empty label, and existing `public/dots/<id>.webp` asset file on disk.
  2. **Component & Accessibility tests (`ForgeDot.test.tsx`):** Renders all 5 sizes (`xs`–`xl`) and all 6 presence states (`idle`, `thinking`, `working`, `awaiting_gate`, `passed`, `error`); exposes accurate `aria-label`; switches gracefully to `<DotFallbackSvg />` on image `onError`; disables bounce/pulse keyframes when `useReducedMotion()` returns `true`.
  3. **Visual / Asset Budget check:** Automated script or test verifies all 13 `.webp` files exist, are square (`256×256` or `512×512`), and each is `<= 40 KB` so the full cast loads in `< 300ms` on free static hosting.

---

## Boundaries

- **Always:**
  - Keep all 13 Cozy Plush Dots visually consistent (same wool-felt texture, soft rim lighting, glossy bead eyes only — no mouths/noses/limbs, transparent or cleanly isolated dark-obsidian-ready circular framing).
  - Honor `prefers-reduced-motion` across all animations.
  - Provide `<DotFallbackSvg />` so zero broken image icons can ever appear on stage.
- **Ask first:**
  - Changing any agent's signature color or accessory from the approved cast table above.
  - Switching character format from optimized WebP sprites to runtime WebGL/Rive/Lottie bundles.
- **Never:**
  - Commit multi-megabyte uncompressed PNGs into `apps/studio/public/dots/` (hurts `$0` static CDN load speed).
  - Hardcode only the original 5 README agents (all 13 `agent-profiles/` roles are first-class).
  - Couple `dots-assets` to `studio-data` or Hermes API imports (keep it a pure leaf presentation module).

---

## Success Criteria

- [ ] All 13 Cozy Plush & Soft Felt avatars (`manager` through `researcher`) are generated in cohesive Style B art direction, cleanly cropped/isolated onto transparent backgrounds, and saved as `<= 40 KB` square `.webp` files under `apps/studio/public/dots/`.
- [ ] `AGENT_DOT_REGISTRY` enforces compile-time exhaustiveness across all 13 `agent-profiles/` IDs.
- [ ] `<ForgeDot />` renders crisply across `24px`, `32px`, `44px`, `64px`, and `96px` with distinct, legible visual differentiation for all 6 presence states (`idle`, `thinking`, `working`, `awaiting_gate`, `passed`, `error`).
- [ ] Triggering an image load error cleanly renders `<DotFallbackSvg />` with matching hue & geometric eyes-only silhouette.
- [ ] `prefers-reduced-motion` disables motion loops while preserving static state badges & rings.
- [ ] `npm --workspace apps/studio run test -- src/dots`, `typecheck`, and `lint` all pass with `>= 90%` coverage.

---

## Out of Scope (Deferred)

- **3D interactive WebGL plush shaders or cursor-tracking eye rigging** — Deferred to V2; crisp studio-lit WebP Cozy Plush avatars + `motion` spring/ring presence hit 95% of the visual magic with zero GPU drain during live local LLM inference.
- **User-customizable Dot creator / accessory wardrobe (`chatgpt.com/dots`-style builder)** — Deferred to V2; V1 ships a curated, iconic 13-agent Sovereign Engineering Team cast.
- **Alternate material packs (Style A Matte Clay / Style C Frosted Glass runtime skin switcher)** — Deferred to V2; Style B Cozy Plush is our singular flagship look for V1.

---

## Resolved Questions

1. **Avatar framing shape:** Approved — all 13 Cozy Plush `.webp` assets will be transparent cutouts (no dark square box) so each silhouette floats cleanly inside pulsing status rings and on the Swarm Graph.
2. **Remaining 5 specialist accessories:** Approved — `QA` (lime-yellow star + lab goggles), `DevOps` (teal rocket-capsule + amber hard hat), `Docs` (ivory book-squircle + coral bookmark), `Performance` (tangerine teardrop + racing visor), and `Researcher` (seafoam owl-orb + brass magnifying lens).
