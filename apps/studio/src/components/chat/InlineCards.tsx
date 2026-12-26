import { useState } from "react";
import { ArrowUpRight, ChevronDown, ChevronRight, Send } from "lucide-react";
import { ForgeDot } from "@/dots";
import type { GateNumber, PhaseGateRecord, SwarmTimelineStep } from "@/data";

export function SwarmTimelineCard({ steps }: { readonly steps: readonly SwarmTimelineStep[] }) {
  const [expanded, setExpanded] = useState(false);

  const passedCount = steps.filter((s) => s.status === "passed").length;
  const gateHold = steps.find((s) => s.status === "awaiting_gate");
  const summaryLabel = gateHold
    ? `${passedCount} passed · ${gateHold.label} awaiting review`
    : `${passedCount}/${steps.length} phases complete`;

  return (
    <div>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="studio-focus inline-flex items-center gap-2 rounded-full border border-hairline bg-obsidian-1 px-3 py-1 text-xs text-ink-secondary transition-colors hover:border-hairline-strong hover:text-ink-primary"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
        <span>{summaryLabel}</span>
        {expanded ? (
          <ChevronDown className="h-3 w-3 text-ink-tertiary" aria-hidden="true" />
        ) : (
          <ChevronRight className="h-3 w-3 text-ink-tertiary" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <ul className="mt-2.5 divide-y divide-hairline rounded-xl border border-hairline bg-obsidian-1/80">
          {steps.map((step) => (
            <li
              key={step.id}
              className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <ForgeDot
                  agentId={step.agentId}
                  state={
                    step.status === "passed"
                      ? "passed"
                      : step.status === "awaiting_gate"
                        ? "awaiting_gate"
                        : step.status === "in_progress"
                          ? "working"
                          : "idle"
                  }
                  size="xs"
                  showBadge={false}
                />
                <div className="min-w-0">
                  <div className="truncate font-medium text-ink-primary">{step.label}</div>
                  <div className="truncate text-[11px] text-ink-tertiary">{step.detail}</div>
                </div>
              </div>
              <span
                className={`shrink-0 font-mono text-[11px] whitespace-nowrap ${
                  step.status === "passed"
                    ? "text-emerald-400"
                    : step.status === "awaiting_gate"
                      ? "text-apricot"
                      : "text-ink-secondary"
                }`}
              >
                {step.status === "passed"
                  ? "Passed"
                  : step.status === "awaiting_gate"
                    ? "Review"
                    : "Active"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function DecisionChip({
  decisionId,
  title,
  onClick,
}: {
  readonly decisionId: string;
  readonly title: string;
  readonly onClick: (decisionId: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onClick(decisionId)}
      className="studio-focus inline-flex max-w-full items-center gap-1.5 text-left text-xs text-ink-tertiary transition-colors duration-150 hover:text-porcelain"
    >
      <span className="min-w-0 truncate">
        <span className="font-mono text-ink-secondary">Why? {decisionId}:</span> {title}
      </span>
      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    </button>
  );
}

export interface PhaseGateCardProps {
  readonly gate: PhaseGateRecord;
  readonly busy: boolean;
  readonly onApprove: (gateNumber: GateNumber) => void;
  readonly onRequestChanges: (gateNumber: GateNumber, feedback: string) => void;
  readonly onOpenGate: (gateNumber: GateNumber) => void;
}

export function PhaseGateCard({
  gate,
  busy,
  onApprove,
  onRequestChanges,
  onOpenGate,
}: PhaseGateCardProps) {
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const isApproved = gate.status === "approved";

  const handleSubmitFeedback = () => {
    const clean = feedbackText.trim();
    if (!clean) return;
    onRequestChanges(gate.number, clean);
    setFeedbackText("");
    setFeedbackOpen(false);
  };

  return (
    <div className="rounded-2xl border border-hairline bg-obsidian-1 p-5 transition-colors">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpenGate(gate.number)}
          className="studio-focus text-left text-[13.5px] font-semibold text-ink-primary transition-colors hover:text-apricot"
        >
          Phase Gate {gate.number} · {gate.name}
        </button>

        {isApproved && (
          <span className="shrink-0 font-mono text-[11px] text-emerald-400">Approved</span>
        )}
      </div>

      <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">{gate.summary}</p>

      {!isApproved && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => onApprove(gate.number)}
              className="studio-focus inline-flex items-center justify-center rounded-lg bg-porcelain px-4 py-2 text-xs font-semibold text-[#141110] transition-colors duration-150 hover:bg-white disabled:opacity-45"
            >
              Approve Gate {gate.number}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => setFeedbackOpen((v) => !v)}
              aria-expanded={feedbackOpen}
              className="studio-focus inline-flex items-center justify-center rounded-lg border border-hairline-strong bg-transparent px-3.5 py-2 text-xs font-medium text-ink-secondary transition-colors duration-150 hover:bg-obsidian-2 hover:text-ink-primary disabled:opacity-45"
            >
              Request Changes
            </button>
          </div>

          {feedbackOpen && (
            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              <label htmlFor={`gate-feedback-${gate.number}`} className="sr-only">
                Feedback for Phase Gate {gate.number}
              </label>
              <input
                id={`gate-feedback-${gate.number}`}
                type="text"
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSubmitFeedback();
                  }
                }}
                placeholder='e.g. "Make the Invite button electric blue and add a role tooltip"'
                className="studio-focus min-w-0 flex-1 rounded-lg border border-hairline-strong bg-obsidian-0 px-3 py-2 text-xs text-ink-primary placeholder:text-ink-tertiary"
              />
              <button
                type="button"
                disabled={busy || !feedbackText.trim()}
                onClick={handleSubmitFeedback}
                className="studio-focus inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-porcelain px-3.5 py-2 text-xs font-semibold text-[#141110] transition-colors hover:bg-white disabled:opacity-40"
              >
                <Send className="h-3 w-3" aria-hidden="true" />
                <span>Send to Team</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
