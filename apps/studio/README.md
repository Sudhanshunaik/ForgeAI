# ForgeAI Studio

Local-first **Engineering Agent OS** for the **13-Agent Sovereign AI Engineering Team**, built in Luminous Porcelain Dark with **Style B (Cozy Plush & Soft Felt) ForgeAI Dots**.

## Sections

- **Chats (`#/chats`)** — Engineering Manager sprint threads + Muse-style direct **Side Chats** with any specialist Plush Dot, paired with the collapsible 50/50 Right Inspector (`Gate Inspector`, `Decisions`, `Swarm Graph`, `Kanban`).
- **Agents (`#/agents`)** — Full 13-agent Cozy Plush Dots roster with live `SOUL.md` editor, per-agent model & routing configuration, IAM permission rules, and active worktree inspection.
- **Projects (`#/projects`)** — Global workspace/repository switcher, lazy file tree & viewer, Git worktree management, and unified diff inspector.
- **Plugins (`#/plugins`)** — Unified extensibility hub with sub-tabs for `Plugins`, `Skills` (including `SKILL.md` editor), `MCP` servers (test, add, catalog install), and `Tools`.
- **Automations (`#/automations`)** — Scheduled Cron jobs & blueprints, inbound Webhooks, and messaging Channels (Telegram, WhatsApp).
- **Settings (`#/settings`)** — Primary & local LLM models + GPU/VRAM hardware telemetry, Providers & API keys, Memory provider & Headroom compression stats, and Gateway daemon / raw `config.yaml` controls.

## Commands

```bash
# Start local Hermes backend (default http://127.0.0.1:9119)
hermes web --no-open

# Run ForgeAI Studio dev server (auto-proxies /api and /api/ws)
npm run dev

# Typecheck, tests, and lint
npm run check

# Production build
npm run build
```
