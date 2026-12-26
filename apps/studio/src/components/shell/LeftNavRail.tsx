import { useEffect, type ComponentType } from "react";
import {
  FolderGit2,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Puzzle,
  Settings,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import type { ConnectionState, StudioSection } from "@/data";

export interface NavItemConfig {
  readonly id: StudioSection;
  readonly label: string;
  readonly description: string;
  readonly icon: ComponentType<{ className?: string }>;
}

const PRIMARY_NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: "chats",
    label: "Chats",
    description: "Manager sprints & specialist Side Chats",
    icon: MessageSquare,
  },
  {
    id: "agents",
    label: "Agents",
    description: "13 Cozy Plush Dots, SOUL.md & IAM",
    icon: Sparkles,
  },
  {
    id: "projects",
    label: "Projects",
    description: "Workspace repos, files & Git diffs",
    icon: FolderGit2,
  },
  {
    id: "plugins",
    label: "Plugins",
    description: "Plugins, Skills, MCP servers & Tools",
    icon: Puzzle,
  },
  {
    id: "automations",
    label: "Automations",
    description: "Cron schedules, Webhooks & Channels",
    icon: Zap,
  },
];

export interface LeftNavRailProps {
  readonly activeSection: StudioSection;
  readonly collapsed: boolean;
  readonly mobileOpen: boolean;
  readonly connectionState: ConnectionState;
  readonly activeAgentsCount: number;
  readonly pendingGatesCount: number;
  readonly onSelectSection: (section: StudioSection) => void;
  readonly onToggleCollapsed: () => void;
  readonly onCloseMobile: () => void;
}

export function LeftNavRail({
  activeSection,
  collapsed,
  mobileOpen,
  connectionState,
  activeAgentsCount,
  pendingGatesCount,
  onSelectSection,
  onToggleCollapsed,
  onCloseMobile,
}: LeftNavRailProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  const statusDotClass =
    connectionState === "online"
      ? "bg-emerald-400"
      : connectionState === "connecting"
        ? "bg-apricot animate-pulse"
        : "bg-red-400";

  const statusText =
    connectionState === "online"
      ? "Hermes Live"
      : connectionState === "connecting"
        ? "Connecting..."
        : "Backend Offline";

  const renderNavButton = (item: NavItemConfig, showText: boolean) => {
    const Icon = item.icon;
    const active = activeSection === item.id;
    const badgeCount =
      item.id === "chats" && pendingGatesCount > 0
        ? pendingGatesCount
        : item.id === "agents" && activeAgentsCount > 0
          ? activeAgentsCount
          : null;

    return (
      <li key={item.id}>
        <button
          type="button"
          onClick={() => {
            onSelectSection(item.id);
            onCloseMobile();
          }}
          aria-label={!showText ? item.label : undefined}
          aria-current={active ? "page" : undefined}
          title={showText ? item.description : `${item.label} — ${item.description}`}
          className={`studio-focus group relative flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors duration-150 ${
            showText ? "" : "justify-center"
          } ${
            active
              ? "bg-obsidian-2 text-ink-primary"
              : "text-ink-tertiary hover:bg-white/[0.04] hover:text-ink-primary"
          }`}
        >
          {active && (
            <span
              aria-hidden="true"
              className="absolute top-2 bottom-2 left-0 w-[2.5px] rounded-r-full bg-apricot"
            />
          )}
          <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
            <Icon
              className={`h-[18px] w-[18px] transition-colors ${
                active ? "text-apricot" : "text-ink-tertiary group-hover:text-ink-secondary"
              }`}
              aria-hidden="true"
            />
            {!showText && badgeCount !== null && (
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-apricot"
              />
            )}
          </span>
          {showText && (
            <>
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
                {item.label}
              </span>
              {badgeCount !== null && (
                <span className="rounded-full bg-obsidian-3 px-1.5 py-0.5 font-mono text-[10px] text-apricot">
                  {badgeCount}
                </span>
              )}
            </>
          )}
        </button>
      </li>
    );
  };

  const renderRailContent = (showText: boolean, isMobileDrawer: boolean) => (
    <div className="flex h-full min-h-0 flex-col bg-obsidian-1">
      {isMobileDrawer && (
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-hairline px-4">
          <span className="text-xs font-semibold tracking-tight text-ink-primary">
            ForgeAI Studio
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="studio-focus inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-tertiary hover:bg-obsidian-2 hover:text-ink-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <nav
        aria-label="Primary studio sections"
        className="min-h-0 flex-1 overflow-y-auto px-2 py-3"
      >
        <ul className="space-y-1">
          {PRIMARY_NAV_ITEMS.map((item) => renderNavButton(item, showText))}
        </ul>
      </nav>

      {/* Pinned Bottom Utility Dock: Connection + Settings + Collapse */}
      <div className="shrink-0 space-y-1 border-t border-hairline px-2 py-2.5">
        <div
          title={statusText}
          className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[11px] text-ink-tertiary ${
            showText ? "" : "justify-center"
          }`}
        >
          <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${statusDotClass}`} />
          {showText && <span className="truncate font-mono">{statusText}</span>}
        </div>

        <button
          type="button"
          onClick={() => {
            onSelectSection("settings");
            onCloseMobile();
          }}
          aria-label={!showText ? "Settings" : undefined}
          aria-current={activeSection === "settings" ? "page" : undefined}
          title="Settings — Models, API Keys, Memory & Gateway"
          className={`studio-focus group relative flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors duration-150 ${
            showText ? "" : "justify-center"
          } ${
            activeSection === "settings"
              ? "bg-obsidian-2 text-ink-primary"
              : "text-ink-tertiary hover:bg-white/[0.04] hover:text-ink-primary"
          }`}
        >
          {activeSection === "settings" && (
            <span
              aria-hidden="true"
              className="absolute top-2 bottom-2 left-0 w-[2.5px] rounded-r-full bg-apricot"
            />
          )}
          <Settings
            className={`h-[18px] w-[18px] shrink-0 ${
              activeSection === "settings"
                ? "text-apricot"
                : "text-ink-tertiary group-hover:text-ink-secondary"
            }`}
            aria-hidden="true"
          />
          {showText && <span className="truncate text-[13px] font-medium">Settings</span>}
        </button>

        {!isMobileDrawer && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? "Expand navigation rail" : "Collapse navigation rail"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand navigation rail" : "Collapse navigation rail"}
            className={`studio-focus hidden w-full items-center gap-3 rounded-xl px-2.5 py-2 text-ink-tertiary transition-colors duration-150 hover:bg-white/[0.04] hover:text-ink-primary lg:flex ${
              showText ? "" : "justify-center"
            }`}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
            )}
            {showText && <span className="truncate text-xs">Collapse rail</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible icon rail (56px collapsed / 220px expanded) */}
      <aside
        aria-label="ForgeAI Navigation Rail"
        className={`hidden h-full shrink-0 border-r border-hairline transition-[width] duration-200 ease-out lg:block ${
          collapsed ? "w-14" : "w-[220px]"
        }`}
      >
        {renderRailContent(!collapsed, false)}
      </aside>

      {/* Mobile slide-over navigation drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ForgeAI Mobile Navigation"
          className="fixed inset-0 z-50 flex bg-black/65 backdrop-blur-[2px] lg:hidden"
          onClick={onCloseMobile}
        >
          <div
            className="h-full w-64 max-w-[82vw] border-r border-hairline-strong"
            onClick={(e) => e.stopPropagation()}
          >
            {renderRailContent(true, true)}
          </div>
        </div>
      )}
    </>
  );
}
