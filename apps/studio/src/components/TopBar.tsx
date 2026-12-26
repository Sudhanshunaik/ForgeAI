import { useEffect, useRef, useState } from "react";
import { ChevronDown, Cpu, FolderGit2, Menu, PanelRight } from "lucide-react";
import { ForgeDot, type AgentProfileId } from "@/dots";
import type { StudioSection, StudioSnapshot } from "@/data";

export interface TopBarProps {
  readonly snapshot: StudioSnapshot;
  readonly activeSection: StudioSection;
  readonly rightCanvasOpen: boolean;
  readonly onOpenMobileNav: () => void;
  readonly onSelectProject: (path: string) => void;
  readonly onOpenModels: () => void;
  readonly onToggleFleet: () => void;
  readonly onToggleRightCanvas: () => void;
}

const CLUSTER_AGENTS: readonly AgentProfileId[] = [
  "manager",
  "tech_lead",
  "frontend",
  "backend",
  "architect",
];

export function TopBar({
  snapshot,
  activeSection,
  rightCanvasOpen,
  onOpenMobileNav,
  onSelectProject,
  onOpenModels,
  onToggleFleet,
  onToggleRightCanvas,
}: TopBarProps) {
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [customPath, setCustomPath] = useState("");
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!projectMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProjectMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setProjectMenuOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [projectMenuOpen]);

  const handleApplyCustomPath = () => {
    const clean = customPath.trim();
    if (!clean) return;
    onSelectProject(clean);
    setCustomPath("");
    setProjectMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-hairline bg-obsidian-0 px-4 sm:px-5">
      {/* Left: Mobile Nav Trigger + Geometric Dot Mark + Global Active Project Switcher */}
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="studio-focus inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-secondary hover:bg-obsidian-2 hover:text-ink-primary lg:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        <span
          aria-hidden="true"
          className="grid h-4 w-4 shrink-0 grid-cols-2 gap-[3px] p-[2px]"
        >
          <span className="rounded-full bg-porcelain" />
          <span className="rounded-full bg-porcelain/75" />
          <span className="rounded-full bg-porcelain/45" />
          <span className="rounded-full bg-apricot" />
        </span>

        <span className="shrink-0 text-[13.5px] font-semibold tracking-tight text-ink-primary">
          ForgeAI
        </span>

        <span className="text-ink-tertiary/45" aria-hidden="true">
          /
        </span>

        {/* Global Project / Workspace Switcher */}
        <div ref={menuRef} className="relative min-w-0">
          <button
            type="button"
            onClick={() => setProjectMenuOpen((v) => !v)}
            aria-expanded={projectMenuOpen}
            aria-haspopup="listbox"
            title={`Active workspace: ${snapshot.projectPath}`}
            className="studio-focus inline-flex max-w-[200px] items-center gap-1.5 rounded-lg border border-transparent px-2 py-1 font-mono text-xs text-ink-secondary transition-colors hover:border-hairline hover:bg-obsidian-1 hover:text-ink-primary sm:max-w-[260px]"
          >
            <FolderGit2 className="h-3.5 w-3.5 shrink-0 text-apricot" aria-hidden="true" />
            <span className="truncate">{snapshot.sprintName}</span>
            <ChevronDown className="h-3 w-3 shrink-0 text-ink-tertiary" aria-hidden="true" />
          </button>

          {projectMenuOpen && (
            <div
              role="listbox"
              aria-label="Switch active project workspace"
              className="absolute top-full left-0 z-50 mt-1.5 w-80 max-w-[90vw] rounded-xl border border-hairline-strong bg-obsidian-1 p-2 shadow-[0_16px_48px_rgba(0,0,0,0.65)]"
            >
              <div className="px-2 py-1 text-[11px] font-medium text-ink-tertiary">
                Active Project / Repository
              </div>

              <div className="max-h-56 space-y-0.5 overflow-y-auto py-1">
                {snapshot.workspaces.length === 0 ? (
                  <div className="px-2 py-2 font-mono text-[11px] text-ink-tertiary">
                    {snapshot.projectPath}
                  </div>
                ) : (
                  snapshot.workspaces.map((ws) => {
                    const active = ws.path === snapshot.projectPath;
                    return (
                      <button
                        key={ws.path}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          onSelectProject(ws.path);
                          setProjectMenuOpen(false);
                        }}
                        className={`studio-focus flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                          active
                            ? "bg-obsidian-3 text-ink-primary"
                            : "text-ink-secondary hover:bg-white/[0.04] hover:text-ink-primary"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-medium">{ws.label}</span>
                          <span className="font-mono text-[10px] text-ink-tertiary uppercase">
                            {ws.kind}
                          </span>
                        </div>
                        <span className="truncate font-mono text-[10.5px] text-ink-tertiary">
                          {ws.path}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="mt-1.5 flex items-center gap-1.5 border-t border-hairline pt-2">
                <input
                  type="text"
                  value={customPath}
                  onChange={(e) => setCustomPath(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleApplyCustomPath();
                  }}
                  placeholder="/path/to/local/repo"
                  aria-label="Open custom workspace path"
                  className="studio-focus min-w-0 flex-1 rounded-lg border border-hairline bg-obsidian-0 px-2.5 py-1.5 font-mono text-[11px] text-ink-primary placeholder:text-ink-tertiary"
                />
                <button
                  type="button"
                  onClick={handleApplyCustomPath}
                  disabled={!customPath.trim()}
                  className="studio-focus rounded-lg bg-porcelain px-2.5 py-1.5 text-[11px] font-medium text-[#141110] hover:bg-white disabled:opacity-45"
                >
                  Open
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right: Quiet Headroom + Quick Model Pill + 5-Dot Fleet Cluster + Right Canvas Toggle */}
      <div className="flex shrink-0 items-center gap-2.5">
        <span
          className="hidden items-center gap-1.5 font-mono text-[11px] text-ink-tertiary xl:inline-flex whitespace-nowrap"
          title="Headroom local context compression telemetry"
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              snapshot.headroom.online ? "bg-emerald-400" : "bg-zinc-600"
            }`}
          />
          {snapshot.headroom.online ? (
            <span>Headroom -{snapshot.headroom.savingsPct.toFixed(0)}% tokens</span>
          ) : (
            <span>Headroom standby</span>
          )}
        </span>

        {/* Clickable Active Model Pill -> Settings -> Models */}
        <button
          type="button"
          onClick={onOpenModels}
          title={`${snapshot.providerLabel} · ${snapshot.modelLabel} — click to configure models`}
          className="studio-focus hidden h-7 max-w-[190px] items-center gap-1.5 rounded-full border border-hairline bg-obsidian-1 px-2.5 font-mono text-[11px] text-ink-secondary transition-colors hover:border-hairline-strong hover:bg-obsidian-2 hover:text-ink-primary md:inline-flex"
        >
          <Cpu className="h-3 w-3 shrink-0 text-apricot" aria-hidden="true" />
          <span className="truncate">{snapshot.modelLabel}</span>
        </button>

        {/* Compact Overlapping 5-Plush-Dot Cluster (+8) */}
        <button
          type="button"
          onClick={onToggleFleet}
          aria-label="Toggle agent fleet panel"
          title="Agent Fleet (13) — inspect all Plush Dots"
          className="studio-focus hidden items-center rounded-full border border-hairline bg-obsidian-1 py-0.5 pr-2.5 pl-1 transition-colors duration-150 hover:border-hairline-strong hover:bg-obsidian-2 sm:inline-flex"
        >
          <span className="flex items-center -space-x-1.5" aria-hidden="true">
            {CLUSTER_AGENTS.map((id) => (
              <ForgeDot
                key={id}
                agentId={id}
                state={snapshot.agents[id].state}
                size="xs"
                showBadge={false}
              />
            ))}
          </span>
          <span className="ml-2 font-mono text-[11px] font-medium text-ink-secondary">+8</span>
        </button>

        {activeSection === "chats" && (
          <button
            type="button"
            onClick={onToggleRightCanvas}
            aria-label="Toggle right inspector panel"
            aria-pressed={rightCanvasOpen}
            className={`studio-focus inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors duration-150 hover:bg-obsidian-2 hover:text-ink-primary ${
              rightCanvasOpen ? "text-ink-secondary" : "text-ink-tertiary"
            }`}
          >
            <PanelRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </header>
  );
}
