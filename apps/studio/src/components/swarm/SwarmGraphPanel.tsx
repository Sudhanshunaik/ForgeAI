import { useReducedMotion } from "motion/react";
import { AGENT_DOT_REGISTRY, ForgeDot, type AgentProfileId } from "@/dots";
import type { StudioSnapshot } from "@/data";

export interface SwarmGraphPanelProps {
  readonly snapshot: StudioSnapshot;
  readonly onPeekAgent: (agentId: AgentProfileId) => void;
}

const EXECUTION_ROW: readonly AgentProfileId[] = ["architect", "database", "backend", "frontend"];
const AUDIT_ROW: readonly AgentProfileId[] = ["reviewer", "security", "qa", "devops"];

export function SwarmGraphPanel({ snapshot, onPeekAgent }: SwarmGraphPanelProps) {
  const reducedMotion = useReducedMotion();
  const activeGate = snapshot.gates[snapshot.activeGateNumber];

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-5 py-5">
      <div className="mb-4 flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-ink-secondary">Live Sovereign Topology</span>
        <span className="font-mono text-[11px] text-apricot">
          {activeGate ? `Gate ${activeGate.number}` : "Standby"}
        </span>
      </div>

      {/* Clean Architectural Topology Surface — zero wallpaper dots or neon glow */}
      <div className="rounded-xl border border-hairline bg-obsidian-0 px-4 py-5">
        <div className="flex flex-col items-center">
          {/* Tier 1: Engineering Manager */}
          <button
            type="button"
            onClick={() => onPeekAgent("manager")}
            className="studio-focus flex items-center gap-2.5 rounded-xl border border-hairline-strong bg-obsidian-1 px-3.5 py-2 transition-colors hover:bg-obsidian-2"
          >
            <ForgeDot
              agentId="manager"
              state={snapshot.agents.manager.state}
              size="sm"
              showBadge={false}
            />
            <div className="text-left">
              <div className="text-xs font-semibold text-ink-primary">Engineering Manager</div>
              <div className="font-mono text-[10.5px] text-ink-tertiary">
                {snapshot.agents.manager.statusLabel}
              </div>
            </div>
          </button>

          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <line
              x1="12"
              y1="0"
              x2="12"
              y2="24"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="1.25"
            />
          </svg>

          {/* Tier 2: Tech Lead */}
          <button
            type="button"
            onClick={() => onPeekAgent("tech_lead")}
            className="studio-focus flex items-center gap-2.5 rounded-xl border border-hairline bg-obsidian-1 px-3.5 py-2 transition-colors hover:border-hairline-strong hover:bg-obsidian-2"
          >
            <ForgeDot
              agentId="tech_lead"
              state={snapshot.agents.tech_lead.state}
              size="sm"
              showBadge={false}
            />
            <div className="text-left">
              <div className="text-xs font-semibold text-ink-primary">Tech Lead</div>
              <div className="font-mono text-[10.5px] text-ink-tertiary">
                {snapshot.worktrees.length} worktrees
              </div>
            </div>
          </button>

          {/* Fan-out SVG connectors */}
          <svg
            viewBox="0 0 360 28"
            className="h-7 w-full max-w-sm"
            aria-hidden="true"
            fill="none"
          >
            <path d="M180 0 C180 14 45 12 45 28" stroke="rgba(255,255,255,0.14)" strokeWidth="1.25" />
            <path d="M180 0 C180 14 135 12 135 28" stroke="rgba(255,255,255,0.14)" strokeWidth="1.25" />
            <path d="M180 0 C180 14 225 12 225 28" stroke="rgba(255,255,255,0.14)" strokeWidth="1.25" />
            <path
              d="M180 0 C180 14 315 12 315 28"
              stroke="rgba(239,154,99,0.78)"
              strokeWidth="1.5"
              strokeDasharray={reducedMotion ? undefined : "4 4"}
            />
          </svg>
        </div>

        {/* Tier 3: Parallel Build Specialists */}
        <div className="grid grid-cols-2 gap-2">
          {EXECUTION_ROW.map((id) => {
            const meta = AGENT_DOT_REGISTRY[id];
            const status = snapshot.agents[id];
            const isGateHold = status.state === "awaiting_gate";
            return (
              <button
                key={id}
                type="button"
                onClick={() => onPeekAgent(id)}
                className={`studio-focus flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${
                  isGateHold
                    ? "border-apricot/50 bg-obsidian-1"
                    : "border-hairline bg-obsidian-1 hover:border-hairline-strong"
                }`}
              >
                <ForgeDot agentId={id} state={status.state} size="sm" showBadge={false} />
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-ink-primary">
                    {meta.name.replace(" Engineer", "").replace("System ", "")}
                  </div>
                  <div className="truncate font-mono text-[10.5px] text-ink-tertiary">
                    {status.statusLabel}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Tier 4: Downstream Gates 4 & 5 */}
        <div className="mt-4 border-t border-hairline pt-3.5">
          <div className="mb-2 text-[11px] font-medium text-ink-tertiary">
            Gates 4 &amp; 5 Verification
          </div>
          <div className="grid grid-cols-2 gap-2">
            {AUDIT_ROW.map((id) => {
              const meta = AGENT_DOT_REGISTRY[id];
              const status = snapshot.agents[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onPeekAgent(id)}
                  className="studio-focus flex items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/[0.04]"
                >
                  <ForgeDot agentId={id} state={status.state} size="xs" showBadge={false} />
                  <div className="min-w-0">
                    <div className="truncate text-xs text-ink-secondary">
                      {meta.name.replace(" Engineer", "")}
                    </div>
                    <div className="truncate font-mono text-[10px] text-ink-tertiary">
                      {status.statusLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <p className="mt-3 text-xs text-ink-tertiary">
        Select any Plush Dot to inspect its isolated Git worktree diff, logs, and IAM policy.
      </p>
    </div>
  );
}
