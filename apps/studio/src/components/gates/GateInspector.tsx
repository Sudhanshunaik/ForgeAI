import { useState } from "react";
import { ArrowUpRight, ChevronDown, ChevronRight, FileText } from "lucide-react";
import { ForgeDot, type AgentProfileId } from "@/dots";
import type { GateNumber, StudioSnapshot } from "@/data";

export interface GateInspectorProps {
  readonly snapshot: StudioSnapshot;
  readonly selectedGate: GateNumber;
  readonly onSelectGate: (gateNumber: GateNumber) => void;
  readonly onApproveGate: (gateNumber: GateNumber) => void;
  readonly onInspectDecision: (decisionId: string) => void;
  readonly onPeekAgent: (agentId: AgentProfileId) => void;
}

export function GateInspector({
  snapshot,
  selectedGate,
  onSelectGate,
  onApproveGate,
  onInspectDecision,
  onPeekAgent,
}: GateInspectorProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const gate =
    snapshot.gates.find((g) => g.number === selectedGate) ??
    snapshot.gates[snapshot.activeGateNumber] ??
    snapshot.gates[0];

  if (!gate) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
        <p className="text-sm font-medium text-ink-primary">No Phase Gates initialized yet</p>
        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-ink-tertiary">
          Start a sprint with Engineering Manager or open a workspace with{" "}
          <code className="rounded bg-obsidian-2 px-1 py-0.5 font-mono text-[11px] text-porcelain">
            docs/gates/gates.json
          </code>{" "}
          to inspect Gates 0–5 live.
        </p>
      </div>
    );
  }

  const isReviewable =
    gate.status === "awaiting_review" || gate.status === "changes_requested";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-mono text-[11px] text-apricot">
              Phase Gate {gate.number}
            </div>
            <h2 className="mt-0.5 text-sm font-semibold text-ink-primary">{gate.name}</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{gate.summary}</p>
            {gate.decisionIds.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-3">
                {gate.decisionIds.map((dId) => (
                  <button
                    key={dId}
                    type="button"
                    onClick={() => onInspectDecision(dId)}
                    className="studio-focus inline-flex items-center gap-1 font-mono text-[11px] text-ink-secondary transition-colors hover:text-apricot"
                  >
                    <span>Why? {dId}</span>
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => onPeekAgent(gate.ownerAgent)}
            title={`Peek ${gate.ownerAgent}`}
            className="studio-focus shrink-0 rounded-full"
          >
            <ForgeDot
              agentId={gate.ownerAgent}
              state={snapshot.agents[gate.ownerAgent]?.state ?? "idle"}
              size="md"
              showBadge={false}
            />
          </button>
        </div>

        {gate.artifacts.length === 0 ? (
          <div className="rounded-xl border border-hairline bg-obsidian-0/65 p-5 text-xs text-ink-tertiary">
            No artifacts attached to Gate {gate.number} yet. Specialist worktree outputs will appear
            here as they complete.
          </div>
        ) : (
          gate.artifacts.map((artifact) => (
            <div
              key={artifact.id}
              className="rounded-xl border border-hairline bg-obsidian-0/75"
            >
              <div className="flex items-center justify-between gap-2 border-b border-hairline px-4 py-2.5 text-xs">
                <span className="flex min-w-0 items-center gap-2 font-mono text-ink-primary">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
                  <span className="truncate">{artifact.label}</span>
                </span>
                <span className="font-mono text-[10.5px] text-ink-tertiary uppercase">
                  {artifact.kind}
                </span>
              </div>

              {artifact.kind === "image" && artifact.relPath ? (
                <div className="p-4">
                  <img
                    src={`/api/forge/gates/${gate.number}/artifact?project=${encodeURIComponent(snapshot.projectPath)}&rel_path=${encodeURIComponent(artifact.relPath)}`}
                    alt={artifact.label}
                    className="w-full rounded-lg border border-hairline object-contain"
                  />
                </div>
              ) : artifact.content ? (
                <pre className="max-h-72 overflow-auto p-4 font-mono text-[11.5px] leading-relaxed text-ink-secondary">
                  {artifact.content}
                </pre>
              ) : (
                <div className="p-4 text-xs text-ink-tertiary">
                  Awaiting artifact capture from specialist worktree.
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Expandable Bottom Tray: Gate 0-5 Stepper + Active Worktrees */}
      {drawerOpen && (
        <div className="shrink-0 space-y-4 border-t border-hairline bg-obsidian-0/95 px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="group" aria-label="Phase Gate selector" className="flex items-center gap-1">
              {snapshot.gates.map((g) => {
                const selected = g.number === gate.number;
                const dotClass =
                  g.status === "approved"
                    ? "bg-emerald-400"
                    : g.status === "awaiting_review" || g.status === "changes_requested"
                      ? "bg-apricot"
                      : g.status === "in_progress"
                        ? "bg-sky-300"
                        : "bg-zinc-600";

                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onSelectGate(g.number)}
                    aria-pressed={selected}
                    title={`Gate ${g.number}: ${g.name}`}
                    className={`studio-focus inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-mono text-[11px] transition-colors ${
                      selected
                        ? "bg-obsidian-3 font-semibold text-ink-primary"
                        : "text-ink-tertiary hover:bg-white/[0.04] hover:text-ink-secondary"
                    }`}
                  >
                    <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                    <span>G{g.number}</span>
                  </button>
                );
              })}
            </div>

            {isReviewable && (
              <button
                type="button"
                disabled={snapshot.busy}
                onClick={() => onApproveGate(gate.number)}
                className="studio-focus text-xs font-medium text-apricot transition-colors hover:text-apricot-hover disabled:opacity-45"
              >
                Approve Gate {gate.number}
              </button>
            )}
          </div>

          {snapshot.worktrees.length > 0 && (
            <div className="space-y-1">
              {snapshot.worktrees.map((wt) => (
                <button
                  key={wt.id}
                  type="button"
                  onClick={() => onPeekAgent(wt.agentId)}
                  className="studio-focus flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-white/[0.04]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <ForgeDot
                      agentId={wt.agentId}
                      state={snapshot.agents[wt.agentId]?.state ?? "idle"}
                      size="xs"
                      showBadge={false}
                    />
                    <span className="min-w-0 truncate font-mono text-[11.5px] text-ink-secondary">
                      {wt.path}
                    </span>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-[11px] whitespace-nowrap ${
                      wt.status === "passing" || wt.status === "merged"
                        ? "text-emerald-400"
                        : "text-apricot"
                    }`}
                  >
                    {wt.testsLabel}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setDrawerOpen((v) => !v)}
        aria-expanded={drawerOpen}
        className="studio-focus flex h-11 shrink-0 items-center justify-between border-t border-hairline bg-obsidian-1 px-6 text-xs text-ink-tertiary transition-colors hover:text-ink-primary"
      >
        <span className="font-mono text-[11.5px]">
          {snapshot.worktrees.length} active worktrees · Gate 0–5
        </span>
        {drawerOpen ? (
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
