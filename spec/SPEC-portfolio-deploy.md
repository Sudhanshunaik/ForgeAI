# Spec: Demo Apps Portfolio & `$0` Static Deployment (`portfolio-deploy`) — V1

> **Module ID:** `portfolio-deploy` (see [capability-map.md](capability-map.md))  
> **Depends on:** `studio-shell` ([SPEC-studio-shell.md](SPEC-studio-shell.md))  
> **Status:** Approved (2026-12-20)

---

## Objective

Turn ForgeAI's real built showcase applications in `demo-apps/` into a seamless, playable **Portfolio Drawer** inside ForgeAI Studio, and package both `apps/studio` and all bundled `demo-apps/` into a self-contained, zero-symlink static artifact (`apps/studio/dist/`) that deploys for **`$0` forever** on Vercel, Cloudflare Pages, or GitHub Pages — with every demo app opening reliably inline or in a new tab with zero broken paths or backend requirements.

### Showcase Catalog (`demo-apps/` Inventory)

Curated from the real static apps committed in `ForgeAI/demo-apps/` (10 static HTML/CSS/JS apps bundled by default; `pc-builder` was omitted from GitHub by `.gitignore`'s `data/` rule and is automatically detected & bundled once its `dist/` is restored):

| Slug | Title | Category | Stack | Build Step |
|---|---|---|---|---|
| `earth-3d` | Earth 3D | 3D Simulation | Three.js + WebGL | Static copy (Featured) |
| `shooter-game` | NeonStrike FPS | Arena FPS | Vanilla JS + Canvas | Static copy (Featured) |
| `pacman-game` | Chomp! | Arcade Game | Vanilla JS + Canvas | Static copy (Featured) |
| `flipkart-clone` | MegaCart | E-Commerce | HTML5 + CSS3 + JS | Static copy (Featured) |
| `snake-game` | Neon Snake | Arcade Game | Vanilla JS + Canvas | Static copy |
| `phone-store` | PhoneHub | Marketplace | HTML5 + CSS3 + JS | Static copy |
| `agri-store` | AgriFresh | Farm Collective | HTML5 + CSS3 + JS | Static copy |
| `vintage-store` | Maison Rétro | Boutique | HTML5 + CSS3 + JS | Static copy |
| `mobile-store` | MobileMart | Storefront | HTML5 + CSS3 + JS | Static copy |
| `calculator-app` | CalcStudio | Utility | HTML5 + CSS3 + JS | Static copy |

### User Flows

1. **Portfolio Drawer (`PortfolioDrawer.tsx`):**
   - Triggered from the Top Bar's **Portfolio** button (also reachable via `?view=portfolio` URL param).
   - Displays category filter chips (`All`, `3D & Tools`, `Games`, `E-Commerce`), crisp obsidian cards with stack pills, tiny `<ForgeDot size="xs" />` creator badges, and two buttons per app:
     - **Launch Inline** — opens a full-bleed dark modal embedding the real playable app in a sandboxed `<iframe>` (`sandbox="allow-scripts allow-same-origin allow-forms allow-popups"`) with an instant "Open in New Tab ↗" escape hatch.
     - **Open Tab ↗** — opens `./demos/<slug>/index.html` directly.
2. **Self-Contained `$0` Static Build Pipeline (`bundle-demos.mjs`):**
   - Runs automatically as part of `npm --workspace apps/studio run build` (and also provides a dev middleware inside `apps/studio/vite.config.ts` serving `../../demo-apps/*` at `/demos/*` so every demo app works identically in `npm run dev`!).
   - Builds `demo-apps/pc-builder` (verifying `dist/index.html` exists) and copies all 11 showcase apps cleanly into `apps/studio/dist/demos/<slug>/` **dereferencing symlinks and skipping `node_modules` / `.git`**.
   - Verifies every manifest entry has an existing `index.html` inside `dist/demos/<slug>/index.html`; fails the build immediately if any demo is missing.
3. **Zero-Cost Hosting Presets (`$0` Forever):**
   - Ships `apps/studio/vercel.json` with clean SPA rewrites (excluding `/demos/(.*)` and `/dots/(.*)` so static sub-apps and WebP assets serve directly!) and long-lived immutable cache headers for `/dots/*`.
   - Ships a static fallback/base-path compatible Vite config (`base: './'` option or `VITE_BASE_PATH`) so the same output deploys cleanly to **Vercel**, **Cloudflare Pages**, or **GitHub Pages** at `$0`.

---

## Tech Stack

- **Build Script:** Node.js 22+ ESM (`apps/studio/scripts/bundle-demos.mjs`, zero extra npm dependencies — uses `node:fs`, `node:path`, `node:child_process`)
- **UI:** React 19, Tailwind CSS v4, `motion`, `lucide-react`, `<ForgeDot />` from `dots-assets`
- **Hosting Targets (`$0` Free Tier):** Vercel Hobby / Cloudflare Pages / GitHub Pages
- **Test runner:** `vitest` + build-artifact verification script

---

## Commands

```bash
# Build Studio + bundle all playable demo-apps into apps/studio/dist/demos/
npm --workspace apps/studio run build

# Run portfolio component & bundle integrity tests
npm --workspace apps/studio run test -- src/portfolio

# Preview the exact $0 static production artifact locally (with zero Python backend running!)
npm --workspace apps/studio run preview
```

---

## Project Structure

```text
apps/studio/
├── vercel.json                        # $0 Vercel static config (SPA fallback excluding /demos/* & /dots/*, asset cache headers)
├── scripts/
│   └── bundle-demos.mjs               # Builds pc-builder, copies all 11 demo-apps into dist/demos/<slug>/, validates index.html
└── src/
    └── portfolio/
        ├── catalog.ts                 # Typed readonly DEMO_APPS_CATALOG (11 real apps, metadata, creator agent IDs, relative hrefs)
        ├── PortfolioDrawer.tsx        # Slide-over/modal gallery with category filters, Cozy Plush creator badges & inline iframe launcher
        ├── PortfolioDrawer.test.tsx   # Vitest coverage: filtering, iframe modal launch, sandbox attrs, catalog completeness
        └── index.ts                   # Public module barrel
```

---

## Code Style

Zero-dependency Node ESM scripts with explicit error reporting and strict relative asset URLs (`./demos/<slug>/index.html`) so deployments work at both domain root (`/`) and subpath (`/ForgeAI/` on GitHub Pages).

```ts
export interface DemoAppEntry {
  readonly slug: string;
  readonly title: string;
  readonly tagline: string;
  readonly category: "3d-tools" | "games" | "ecommerce";
  readonly stack: readonly string[];
  readonly builtBy: readonly AgentProfileId[];
  readonly featured?: boolean;
}

export function resolveDemoAppUrl(slug: string, baseUrl: string = import.meta.env.BASE_URL): string {
  const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return `${normalizedBase}demos/${encodeURIComponent(slug)}/index.html`;
}
```

Key conventions:
- Always resolve `/demos/<slug>/` via `import.meta.env.BASE_URL` so GitHub Pages subpath hosting never 404s.
- Never copy `node_modules/`, `.git/`, or source TypeScript files from `demo-apps/pc-builder/` into `dist/demos/pc-builder/` — copy ONLY its built `dist/` folder.
- Strip upstream `"Rescape Hermes"` wording from Portfolio UI copy — present everything cleanly under **ForgeAI** branding (leaving original `demo-apps/` source files intact unless requested).

---

## Testing Strategy

- **Framework:** `vitest` + `@testing-library/react` + Node build verification
- **Test location:** `apps/studio/src/portfolio/PortfolioDrawer.test.tsx` and `apps/studio/scripts/bundle-demos.test.mjs`
- **Coverage target:** `>= 85%` across `apps/studio/src/portfolio/*`.
- **Required test levels:**
  1. **Catalog & Component tests:** All 11 catalog entries render; category filter narrows visible cards cleanly; clicking **Launch Inline** renders the sandboxed `<iframe>` with the exact `resolveDemoAppUrl(slug)` path; Escape key and Close button dismiss cleanly.
  2. **Build Artifact Verification:** Running `npm --workspace apps/studio run build` produces `dist/index.html`, all 13 `dist/dots/*.webp`, and all 11 `dist/demos/<slug>/index.html` files with zero dangling symlinks and total `dist/demos/` payload checked for sanity.
  3. **Offline Static Preview Check:** Launching `vite preview` (with Hermes stopped) verifies the full Studio boots in Demo Mode, Portfolio opens, and both static HTML apps (`earth-3d`, `shooter-game`) and the built React app (`pc-builder`) load cleanly with zero 404s.

---

## Boundaries

- **Always:**
  - Keep the entire deployable output in `apps/studio/dist/` 100% static (`$0` hosting, zero runtime server dependencies).
  - Sandbox inline preview iframes cleanly and validate every bundled demo `index.html` at build time.
  - Keep existing `demo-apps/*` source code untouched so original demos remain authentic artifacts built by ForgeAI.
- **Ask first:**
  - Excluding any of the 11 `demo-apps/` from the bundle or modifying files inside `demo-apps/` themselves.
  - Adding a GitHub Actions auto-deploy workflow to `.github/workflows/`.
- **Never:**
  - Leave broken OS symlinks in `apps/studio/dist/demos/` (CDN deployers reject or break symlinks).
  - Introduce any paid cloud service, serverless database, or metered API dependency for the public deployment.
  - Break `demo-apps/webroot/index.html` if anything else references it.

---

## Success Criteria

- [ ] `npm --workspace apps/studio run build` cleanly builds `apps/studio` + `demo-apps/pc-builder` and emits all 11 playable demos under `apps/studio/dist/demos/<slug>/index.html` with zero symlinks or missing assets.
- [ ] Opening `Portfolio` inside ForgeAI Studio lets judges filter all 11 apps, see which Cozy Plush Dots built them, and play apps inline or in a new tab.
- [ ] Running `npm --workspace apps/studio run preview` with no Python backend running loads Studio in Demo Mode, all 13 Cozy Plush Dots, and playable `Earth 3D`, `RIGFORGE`, and `NeonStrike` with zero `404` or console errors.
- [ ] Deploying `apps/studio/dist/` (or connecting the repo to Vercel / Cloudflare Pages / GitHub Pages with root `apps/studio`) succeeds at `$0` with zero server configuration.
- [ ] `npm --workspace apps/studio run test -- src/portfolio` passes with `>= 85%` coverage.

---

## Out of Scope (Deferred)

- **Adding new demo applications beyond the 11 already in `demo-apps/`** — Deferred to V2.
- **Per-demo historical transcript / Git PR replay viewer** — Deferred to V2; V1 displays each app's title, stack, description, creator Dots, and live playable launch.
- **Custom paid domain / backend cloud tunneling** — Excluded per `$0` hosting constraint.

---

## Resolved Questions

1. **Primary `$0` hosting provider:** Approved — ship both `vercel.json` and `base: './'` compatibility so the static output deploys at `$0` on Vercel, Cloudflare Pages, or GitHub Pages.
2. **Featured demos:** Approved — pin `Earth 3D`, `RIGFORGE PC Builder`, `NeonStrike 3D FPS`, and `Chomp! Pac-Man` as Featured at the top of the Portfolio Drawer.
