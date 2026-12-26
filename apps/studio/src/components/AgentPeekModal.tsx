import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { GitBranch, MessageSquarePlus, Sliders, X } from "lucide-react";
import { AGENT_DOT_REGISTRY, ForgeDot, type AgentProfileId } from "@/dots";
import type { AgentPeekData } from "@/data";

export interface AgentPeekModalProps {
  readonly agentId: AgentProfileId | null;
  readonly peekData: AgentPeekData | null;
  readonly loading: boolean;
  readonly onClose: () => void;
  readonly onStartSideChat?: (agentId: AgentProfileId) => void;
  readonly onOpenAgentEditor?: (agentId: AgentProfileId) => void;
}

type PeekTab = "diff" | "logs" | "soul" | "iam";

function effectTone(effect: "allow" | "ask" | "deny"): string {
  if (effect === "allow") return "text-emerald-400";
  if (effect === "ask") return "text-apricot";
  return "text-red-400";
}

export function AgentPeekModal({
  agentId,
  peekData,
  loading,
  onClose,
  onStartSideChat,
  onOpenAgentEditor,
}: AgentPeekModalProps) {
  const [tab, setTab] = useState<PeekTab>("diff");
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!agentId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [agentId, onClose]);

  const meta = agentId ? AGENT_DOT_REGISTRY[agentId] : null;

  return (
    <AnimatePresence>
      {agentId && meta && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="agent-peek-title"
          className="fixed inset-0 z-50 flex items-center justify-end bg-black/70 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <motion.div
            initial={reducedMotion ? false : { x: 32, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reducedMotion ? undefined : { x: 32, opacity: 0 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-xl flex-col border-l border-hairline-strong bg-obsidian-1"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-hairline px-6 py-5">
              <div className="flex items-center gap-3.5">
                <ForgeDot
                  agentId={agentId}
                  state={peekData?.state ?? "idle"}
                  size="lg"
                  showBadge={false}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h2 id="agent-peek-title" className="text-sm font-semibold text-ink-primary">
                      {meta.name}
                    </h2>
                    <span className="font-mono text-[11px] text-ink-tertiary">
                      #{meta.agentNumber} · {meta.gateOwner}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    {meta.personalityTagline}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close live peek"
                className="studio-focus inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-tertiary transition-colors hover:bg-obsidian-2 hover:text-ink-primary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Active worktree summary line */}
            {peekData?.worktree && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-obsidian-0/50 px-6 py-2.5 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <GitBranch className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
                  <span className="truncate font-mono text-ink-secondary">
                    {peekData.worktree.path}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-emerald-400">
                  {peekData.worktree.testsLabel}
                </span>
              </div>
            )}

            {/* Minimal Text Tabs */}
            <div
              role="tablist"
              aria-label="Live Peek sections"
              className="flex shrink-0 gap-1 border-b border-hairline px-5"
            >
              {(
                [
                  { id: "diff", label: "Worktree Diff" },
                  { id: "logs", label: "Live Logs" },
                  { id: "soul", label: "SOUL Rules" },
                  { id: "iam", label: "IAM Policy" },
                ] as const
              ).map(({ id, label }) => (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`studio-focus border-b-[1.5px] px-2.5 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    tab === id
                      ? "border-porcelain text-ink-primary"
                      : "border-transparent text-ink-tertiary hover:text-ink-secondary"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Content */}
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 text-xs">
              {loading || !peekData ? (
                <div className="py-4 text-ink-tertiary">
                  Inspecting isolated agent telemetry...
                </div>
              ) : tab === "diff" ? (
                <div className="space-y-4">
                  {peekData.worktree ? (
                    <>
                      <p className="leading-relaxed text-ink-secondary">
                        {peekData.worktree.summary}
                      </p>
                      <div className="font-mono text-[11px] text-ink-tertiary">
                        {peekData.worktree.modifiedFiles.join(" · ")}
                      </div>
                      <pre className="overflow-x-auto rounded-xl border border-hairline bg-obsidian-0 p-4 font-mono text-xs leading-relaxed text-zinc-200">
                        {peekData.worktree.diffPreview}
                      </pre>
                    </>
                  ) : (
                    <div className="py-4 text-ink-tertiary">
                      No active Git worktree checked out for {meta.name} in this sprint phase.
                    </div>
                  )}
                </div>
              ) : tab === "logs" ? (
                <div className="space-y-1.5 rounded-xl border border-hairline bg-obsidian-0 p-4 font-mono text-xs">
                  {peekData.terminalLogs.map((line, i) => (
                    <div key={`${i}-${line.slice(0, 16)}`} className="leading-relaxed text-ink-secondary">
                      {line}
                    </div>
                  ))}
                </div>
              ) : tab === "soul" ? (
                <div className="space-y-6">
                  <section>
                    <h3 className="text-xs font-semibold text-ink-primary">Domain Ownership</h3>
                    <ul className="mt-2.5 space-y-2 text-ink-secondary">
                      {peekData.soulOwns.map((item) => (
                        <li key={item} className="leading-relaxed">
                          • {item}
                        </li>
                      ))}
                    </ul>
                  </section>
                  <section className="border-t border-hairline pt-5">
                    <h3 className="text-xs font-semibold text-ink-primary">
                      Hard Boundaries (Does Not Do)
                    </h3>
                    <ul className="mt-2.5 space-y-2 text-ink-secondary">
                      {peekData.soulBoundaries.map((item) => (
                        <li key={item} className="leading-relaxed">
                          • {item}
                        </li>
                      ))}
                    </ul>
                  </section>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-ink-tertiary">
                    Enforced by <code className="font-mono text-ink-secondary">agent/permissions.py</code> (last matching rule wins).
                  </p>
                  <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-obsidian-0/60">
                    {peekData.permissions.map((rule) => (
                      <li
                        key={`${rule.action}-${rule.resource}-${rule.effect}`}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 font-mono"
                      >
                        <span className="min-w-0 truncate text-ink-secondary">
                          <span className="text-ink-primary">{rule.action}</span> → {rule.resource}
                        </span>
                        <span
                          className={`shrink-0 text-[11px] uppercase ${effectTone(rule.effect)}`}
                        >
                          {rule.effect}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-hairline px-6 py-3">
              <span className="text-[11px] text-ink-tertiary">
                Read-only Live Peek
              </span>
              <div className="flex items-center gap-2">
                {onOpenAgentEditor && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAgentEditor(agentId);
                    }}
                    className="studio-focus inline-flex h-7 items-center gap-1.5 rounded-lg border border-hairline bg-obsidian-2 px-2.5 text-xs font-medium text-ink-secondary hover:border-hairline-strong hover:text-ink-primary"
                  >
                    <Sliders className="h-3 w-3" aria-hidden="true" />
                    <span>Configure</span>
                  </button>
                )}
                {onStartSideChat && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onStartSideChat(agentId);
                    }}
                    className="studio-focus inline-flex h-7 items-center gap-1.5 rounded-lg bg-porcelain px-3 text-xs font-medium text-[#141110] hover:bg-white"
                  >
                    <MessageSquarePlus className="h-3 w-3" aria-hidden="true" />
                    <span>{agentId === "manager" ? "New Sprint" : "Start Side Chat"}</span>
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
