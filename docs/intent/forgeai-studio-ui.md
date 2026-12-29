# Statement of Intent — ForgeAI Studio UI

> Confirmed via `/interview-me` on 2026-12-20.

- **Outcome:** A dedicated dark-mode **Adaptive 3-Zone ForgeAI Studio** featuring all 13 agents as subtly animated **Style B (Cozy Plush & Soft Felt) ForgeAI Dots** — wired to live local Hermes APIs (plus thin Decision Journal, Phase Gate, and Headroom routers) and paired with a pre-loaded mid-flight sprint and `demo-apps/` Portfolio Drawer.
- **User:** Hackathon and tech competition judges (watching live on a demo laptop or clicking a public URL), driven by the team during 3–5 minute demos.
- **Why now:** ForgeAI's 13-agent swarm, Phase Gates 0–5, and `"Why?"` Decision Journal already exist in Python and specs (`agent_specifications_v2 (2).md`), but the inherited Hermes `web/` UI looks like a raw terminal/admin tool rather than a flagship Meta Muse / ChatGPT Dots–caliber agent workspace.
- **Success:** Within 60 seconds, a judge grasps the 13-agent Cozy Plush Dots team, experiences the centerpiece **Phase Gate 3 live visual feedback loop + `"Why?"` Decision Journal** (approving or requesting changes and inspecting rationale), peeks at specialist Git worktrees, and explores playable `demo-apps/` with zero crashes.
- **Constraint:** **`$0` cost to host publicly** — pure static free deployment (Vercel / Cloudflare Pages / GitHub Pages) serving interactive Demo Mode + playable `demo-apps/` online, seamlessly switching to real Live Hermes Mode on `localhost`; generous build timeline so we engineer cleanly without shortcuts.
- **Out of scope (V1):** Live voice/TTS, light mode, drag-and-drop Kanban editing (read-only live status view only), paid cloud backend / public live LLM hosting, and duplicating Hermes system admin screens (`Config`, `Env`, `Cron`, `MCP`, `Channels`, `Webhooks` stay in `web/`).
