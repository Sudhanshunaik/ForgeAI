import { useEffect, useRef, useState } from "react";
import { ArrowUp, History } from "lucide-react";
import { AGENT_DOT_REGISTRY, ForgeDot, type AgentProfileId } from "@/dots";
import type { GateNumber, StudioSnapshot } from "@/data";
import { PlushDotDock } from "./FleetRail";
import { DecisionChip, PhaseGateCard, SwarmTimelineCard } from "./chat/InlineCards";

export interface ManagerChatProps {
  readonly snapshot: StudioSnapshot;
  readonly selectedPeekAgent: AgentProfileId | null;
  readonly threadsOpen: boolean;
  readonly onToggleThreads: () => void;
  readonly onSendMessage: (text: string) => void;
  readonly onApproveGate: (gateNumber: GateNumber) => void;
  readonly onRequestChanges: (gateNumber: GateNumber, feedback: string) => void;
  readonly onInspectDecision: (decisionId: string) => void;
  readonly onOpenGate: (gateNumber: GateNumber) => void;
  readonly onPeekAgent: (agentId: AgentProfileId) => void;
  readonly onOpenAllAgents: () => void;
}

function renderFormattedProse(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-ink-primary">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={idx}
          className="rounded bg-obsidian-2 px-1.5 py-0.5 font-mono text-[12px] text-porcelain"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function ManagerChat({
  snapshot,
  selectedPeekAgent,
  threadsOpen,
  onToggleThreads,
  onSendMessage,
  onApproveGate,
  onRequestChanges,
  onInspectDecision,
  onOpenGate,
  onPeekAgent,
  onOpenAllAgents,
}: ManagerChatProps) {
  const [draft, setDraft] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeAgentId = snapshot.activeChatAgentId;
  const activeAgentMeta = AGENT_DOT_REGISTRY[activeAgentId];
  const isSideChat = activeAgentId !== "manager";
  const activeThread = snapshot.threads.find((t) => t.id === snapshot.activeThreadId);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [snapshot.messages.length]);

  const handleSubmit = () => {
    const clean = draft.trim();
    if (!clean || snapshot.busy) return;
    onSendMessage(clean);
    setDraft("");
  };

  return (
    <section
      aria-label={`${activeAgentMeta.name} Conversation`}
      className="flex min-h-0 min-w-0 flex-1 flex-col bg-obsidian-0"
    >
      {/* Compact Conversation Header: Threads Toggle + Active Dot + Mode Badge */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-hairline px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleThreads}
            aria-label="Toggle threads and side chats"
            aria-pressed={threadsOpen}
            className={`studio-focus inline-flex h-7 items-center gap-1.5 rounded-lg border px-2 text-xs transition-colors ${
              threadsOpen
                ? "border-hairline-strong bg-obsidian-2 text-ink-primary"
                : "border-transparent text-ink-tertiary hover:border-hairline hover:bg-obsidian-1 hover:text-ink-primary"
            }`}
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Threads</span>
          </button>

          <ForgeDot
            agentId={activeAgentId}
            state={snapshot.agents[activeAgentId]?.state ?? "idle"}
            size="xs"
            showBadge={false}
          />
          <span className="truncate text-xs font-semibold text-ink-primary">
            {activeThread?.title ?? activeAgentMeta.name}
          </span>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] ${
              isSideChat
                ? "border border-forge-cyan/30 bg-forge-cyan/10 text-forge-cyan"
                : "border border-apricot/30 bg-apricot/10 text-apricot"
            }`}
          >
            {isSideChat ? `Side Chat · ${activeAgentMeta.shortRole}` : "Main Sprint"}
          </span>
        </div>

        <span className="hidden font-mono text-[11px] text-ink-tertiary md:inline">
          {snapshot.messages.length} messages
        </span>
      </div>

      {/* Editorial Conversation Stream */}
      <div
        aria-live="polite"
        className="min-h-0 flex-1 overflow-y-auto px-6 py-8 sm:px-10"
      >
        <div className="mx-auto max-w-[580px] space-y-8">
          {snapshot.messages.map((msg) => {
            const isHuman = msg.role === "human";

            if (isHuman) {
              return (
                <article key={msg.id} className="flex justify-end">
                  <div className="max-w-[82%] rounded-2xl border border-hairline bg-obsidian-2 px-4 py-2.5 text-sm leading-relaxed text-ink-primary">
                    <p className="whitespace-pre-wrap">{renderFormattedProse(msg.text)}</p>
                  </div>
                </article>
              );
            }

            const speakerId = msg.agentId ?? activeAgentId;
            const speakerMeta = AGENT_DOT_REGISTRY[speakerId];

            return (
              <article key={msg.id} className="flex items-start gap-3.5">
                <div className="mt-0.5 shrink-0">
                  <ForgeDot
                    agentId={speakerId}
                    state={msg.streaming ? "thinking" : snapshot.agents[speakerId].state}
                    size="sm"
                    showBadge={false}
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-3.5">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[13px] font-semibold text-ink-primary">
                      {speakerMeta.name}
                    </span>
                    <span className="font-mono text-[11px] text-ink-tertiary">
                      {msg.timestamp}
                    </span>
                  </div>

                  <p className="whitespace-pre-wrap text-[14.5px] leading-[1.7] text-ink-primary/90">
                    {renderFormattedProse(msg.text)}
                  </p>

                  {msg.cards && msg.cards.length > 0 && (
                    <div className="space-y-3.5 pt-1">
                      {msg.cards.map((card, idx) => {
                        if (card.kind === "swarm_timeline") {
                          return (
                            <SwarmTimelineCard
                              key={`${msg.id}-tl-${idx}`}
                              steps={card.steps}
                            />
                          );
                        }
                        if (card.kind === "decision_chip") {
                          return (
                            <div key={`${msg.id}-dec-${card.decisionId}`}>
                              <DecisionChip
                                decisionId={card.decisionId}
                                title={card.title}
                                onClick={onInspectDecision}
                              />
                            </div>
                          );
                        }
                        const gate = snapshot.gates.find((g) => g.number === card.gateNumber);
                        if (!gate) return null;
                        return (
                          <PhaseGateCard
                            key={`${msg.id}-gate-${gate.number}`}
                            gate={gate}
                            busy={snapshot.busy}
                            onApprove={onApproveGate}
                            onRequestChanges={onRequestChanges}
                            onOpenGate={onOpenGate}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Bottom Floating Plush Dot Dock + Porcelain Pill Composer */}
      <div className="shrink-0 px-6 pt-2 pb-6 sm:px-10">
        <div className="mx-auto flex max-w-[580px] flex-col items-center gap-3.5">
          <PlushDotDock
            agents={snapshot.agents}
            selectedPeekAgent={selectedPeekAgent}
            onSelectAgent={onPeekAgent}
            onOpenAllAgents={onOpenAllAgents}
          />

          <div className="flex w-full items-center gap-2 rounded-full border border-hairline-strong bg-obsidian-1 py-2 pr-2 pl-5 transition-colors focus-within:border-porcelain/30">
            <label htmlFor="manager-composer" className="sr-only">
              Message {activeAgentMeta.name}
            </label>
            <textarea
              id="manager-composer"
              rows={1}
              value={draft}
              disabled={snapshot.busy}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder={
                isSideChat
                  ? `Side Chat with ${activeAgentMeta.name}...`
                  : "Message Engineering Manager..."
              }
              className="max-h-24 min-h-[24px] min-w-0 flex-1 resize-none bg-transparent py-0.5 text-sm text-ink-primary placeholder:text-ink-tertiary focus:outline-none disabled:opacity-60"
            />
            <button
              type="button"
              disabled={snapshot.busy || !draft.trim()}
              onClick={handleSubmit}
              aria-label={`Send message to ${activeAgentMeta.name}`}
              className="studio-focus inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-porcelain text-[#141110] transition-colors duration-150 hover:bg-white disabled:bg-obsidian-3 disabled:text-ink-tertiary"
            >
              <ArrowUp className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
