import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import {
  AGENT_DOT_REGISTRY,
  AGENT_PROFILE_IDS,
  ForgeDot,
  type AgentPresenceState,
  type AgentProfileId,
} from "@/dots";
import type { AgentStatusRecord } from "@/data";

export interface PlushDotDockProps {
  readonly agents: Record<AgentProfileId, AgentStatusRecord>;
  readonly selectedPeekAgent: AgentProfileId | null;
  readonly onSelectAgent: (agentId: AgentProfileId) => void;
  readonly onOpenAllAgents: () => void;
}

const DOCK_AGENTS: readonly AgentProfileId[] = [
  "manager",
  "tech_lead",
  "frontend",
  "backend",
  "architect",
];

function statusDotClass(state: AgentPresenceState): string {
  switch (state) {
    case "awaiting_gate":
      return "bg-apricot";
    case "working":
      return "bg-sky-300";
    case "thinking":
      return "bg-violet-300";
    case "passed":
      return "bg-emerald-400";
    case "error":
      return "bg-red-400";
    case "idle":
      return "bg-zinc-600";
  }
}

export function PlushDotDock({
  agents,
  selectedPeekAgent,
  onSelectAgent,
  onOpenAllAgents,
}: PlushDotDockProps) {
  return (
    <div
      role="region"
      aria-label="Active Plush Dot Dock"
      className="inline-flex items-center gap-2 rounded-full border border-hairline-strong bg-obsidian-2/95 px-2.5 py-1.5 shadow-[0_10px_32px_rgba(0,0,0,0.5)] backdrop-blur-md"
    >
      <div className="flex items-center gap-1.5">
        {DOCK_AGENTS.map((agentId) => {
          const meta = AGENT_DOT_REGISTRY[agentId];
          const status = agents[agentId];
          const isManager = agentId === "manager";
          const isSelected = selectedPeekAgent === agentId;
          return (
            <button
              key={agentId}
              type="button"
              onClick={() => onSelectAgent(agentId)}
              aria-label={
                isManager
                  ? `${meta.name} (${status.statusLabel}) — inspect manager boundaries`
                  : `Peek ${meta.name} (${status.statusLabel})`
              }
              title={`${meta.name} — ${status.statusLabel}`}
              className={`studio-focus rounded-full p-0.5 transition-transform duration-150 hover:-translate-y-0.5 ${
                isSelected ? "ring-1 ring-porcelain/60" : ""
              }`}
            >
              <ForgeDot agentId={agentId} state={status.state} size="sm" showBadge />
            </button>
          );
        })}
      </div>

      <span className="h-4 w-px bg-hairline" aria-hidden="true" />

      <button
        type="button"
        onClick={onOpenAllAgents}
        aria-label="Open Agent Fleet (13)"
        className="studio-focus rounded-full border border-hairline bg-obsidian-1 px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition-colors duration-150 hover:border-hairline-strong hover:bg-obsidian-3 hover:text-ink-primary whitespace-nowrap"
      >
        All 13
      </button>
    </div>
  );
}

export interface FleetRailProps {
  readonly open: boolean;
  readonly agents: Record<AgentProfileId, AgentStatusRecord>;
  readonly selectedPeekAgent: AgentProfileId | null;
  readonly onSelectAgent: (agentId: AgentProfileId) => void;
  readonly onClose: () => void;
}

const STATE_SORT_RANK: Record<AgentPresenceState, number> = {
  awaiting_gate: 0,
  working: 1,
  thinking: 2,
  error: 3,
  passed: 4,
  idle: 5,
};

export function FleetRail({
  open,
  agents,
  selectedPeekAgent,
  onSelectAgent,
  onClose,
}: FleetRailProps) {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const commandIds: readonly AgentProfileId[] = ["manager", "tech_lead"];
  const specialistIds = AGENT_PROFILE_IDS.filter(
    (id) => AGENT_DOT_REGISTRY[id].group === "specialist",
  )
    .slice()
    .sort((a, b) => {
      const rankDiff = STATE_SORT_RANK[agents[a].state] - STATE_SORT_RANK[agents[b].state];
      if (rankDiff !== 0) return rankDiff;
      return AGENT_DOT_REGISTRY[a].agentNumber - AGENT_DOT_REGISTRY[b].agentNumber;
    });

  const renderRow = (agentId: AgentProfileId) => {
    const meta = AGENT_DOT_REGISTRY[agentId];
    const status = agents[agentId];
    const isManager = agentId === "manager";
    const isSelected = selectedPeekAgent === agentId;
    const shortName = meta.name.replace(" Engineer", "").replace("System ", "");

    return (
      <li key={agentId}>
        <button
          type="button"
          onClick={() => {
            onClose();
            onSelectAgent(agentId);
          }}
          aria-label={
            isManager
              ? `${meta.name} (${status.statusLabel}) — inspect manager boundaries`
              : `Peek ${meta.name} (${status.statusLabel})`
          }
          className={`studio-focus flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors duration-150 ${
            isSelected
              ? "bg-obsidian-3 text-ink-primary"
              : "text-ink-secondary hover:bg-white/[0.04] hover:text-ink-primary"
          }`}
        >
          <ForgeDot agentId={agentId} state={status.state} size="sm" showBadge={false} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-medium text-ink-primary">{shortName}</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-tertiary">
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDotClass(status.state)}`}
              />
              <span className="truncate">{status.statusLabel}</span>
            </div>
          </div>
          <span className="font-mono text-[10.5px] text-ink-tertiary">
            #{meta.agentNumber}
          </span>
        </button>
      </li>
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sovereign AI Engineering Team Fleet"
          className="fixed inset-0 z-40 flex items-stretch justify-start bg-black/65 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.aside
            initial={reducedMotion ? false : { x: -24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reducedMotion ? undefined : { x: -24, opacity: 0 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-80 max-w-[88vw] flex-col border-r border-hairline-strong bg-obsidian-1"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-hairline px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-ink-primary">Agent Fleet (13)</h2>
                <p className="mt-0.5 text-[11px] text-ink-tertiary">
                  Select any Plush Dot for read-only Live Peek
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close fleet drawer"
                className="studio-focus inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-tertiary hover:bg-obsidian-2 hover:text-ink-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
              <div className="px-3 pb-1.5 text-[11px] font-medium text-ink-tertiary">Command</div>
              <ul className="space-y-0.5">{commandIds.map(renderRow)}</ul>

              <div className="my-4 border-t border-hairline" />

              <div className="px-3 pb-1.5 text-[11px] font-medium text-ink-tertiary">
                Specialists (11)
              </div>
              <ul className="space-y-0.5">{specialistIds.map(renderRow)}</ul>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
