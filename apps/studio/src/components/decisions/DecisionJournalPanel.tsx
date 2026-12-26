import { useState } from "react";
import { Check, ChevronDown, ChevronRight, Search } from "lucide-react";
import { ForgeDot } from "@/dots";
import type { DecisionRecallResult, DecisionRecord } from "@/data";

export interface DecisionJournalPanelProps {
  readonly decisions: readonly DecisionRecord[];
  readonly highlightedDecisionId: string | null;
  readonly onRecall: (query: string) => Promise<DecisionRecallResult>;
}

function DecisionEntry({
  decision,
  highlighted,
  defaultExpanded,
}: {
  readonly decision: DecisionRecord;
  readonly highlighted: boolean;
  readonly defaultExpanded: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const showDetails = highlighted || expanded;
  const status = decision.human_review_status.status;

  return (
    <article
      data-decision-id={decision.decision_id}
      className={`py-4 transition-colors ${
        highlighted ? "-mx-5 border-l-2 border-l-apricot bg-white/[0.02] px-5" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <ForgeDot agentId={decision.agentId} state="passed" size="xs" showBadge={false} />
          <span className="font-mono text-xs font-semibold text-apricot">
            {decision.decision_id}
          </span>
          <span className="truncate text-[11px] text-ink-tertiary">{decision.agent}</span>
        </div>
        <span
          className={`shrink-0 font-mono text-[10.5px] uppercase ${
            status === "APPROVED"
              ? "text-emerald-400"
              : status === "REQUESTED_CHANGES"
                ? "text-red-400"
                : "text-apricot"
          }`}
        >
          {status}
        </span>
      </div>

      <h3 className="mt-2 text-sm font-semibold text-ink-primary">{decision.title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{decision.rationale}</p>

      {decision.options_considered.length > 0 && (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={showDetails}
            className="studio-focus inline-flex items-center gap-1 text-[11px] font-medium text-ink-tertiary transition-colors hover:text-ink-primary"
          >
            {showDetails ? (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Options Considered ({decision.options_considered.length})</span>
          </button>

          {showDetails && (
            <div className="mt-2 space-y-2">
              {decision.options_considered.map((opt) => {
                const chosen = decision.chosen_option
                  .toLowerCase()
                  .includes(opt.option.slice(0, 8).toLowerCase());
                return (
                  <div
                    key={opt.option}
                    className={`rounded-lg border px-3 py-2 text-xs ${
                      chosen
                        ? "border-emerald-500/30 bg-emerald-500/[0.04]"
                        : "border-hairline bg-obsidian-0/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-ink-primary">{opt.option}</span>
                      {chosen && (
                        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10.5px] text-emerald-400">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Chosen
                        </span>
                      )}
                    </div>
                    {opt.pros.length > 0 && (
                      <p className="mt-1 text-[11px] text-ink-secondary">
                        + {opt.pros.join(" · ")}
                      </p>
                    )}
                    {opt.cons.length > 0 && (
                      <p className="mt-0.5 text-[11px] text-ink-tertiary">
                        − {opt.cons.join(" · ")}
                      </p>
                    )}
                  </div>
                );
              })}

              {decision.blast_radius.components_affected.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-[10.5px] text-ink-tertiary">
                  <span>{decision.blast_radius.components_affected.join(" · ")}</span>
                  <span>Reversibility: {decision.blast_radius.reversibility}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export function DecisionJournalPanel({
  decisions,
  highlightedDecisionId,
  onRecall,
}: DecisionJournalPanelProps) {
  const [query, setQuery] = useState("");
  const [recallResults, setRecallResults] = useState<readonly DecisionRecord[] | null>(null);
  const [recallSource, setRecallSource] = useState<string | null>(null);

  const visibleDecisions = recallResults ?? decisions;

  const handleSearch = async (raw: string) => {
    setQuery(raw);
    if (!raw.trim()) {
      setRecallResults(null);
      setRecallSource(null);
      return;
    }
    const res = await onRecall(raw.trim());
    setRecallResults(res.results);
    setRecallSource(res.source);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Quiet Borderless Search Header */}
      <div className="flex shrink-0 items-center gap-2.5 border-b border-hairline px-5 py-3">
        <Search className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
        <label htmlFor="decision-why-search" className="sr-only">
          Search Decision Journal Why Engine
        </label>
        <input
          id="decision-why-search"
          type="search"
          value={query}
          onChange={(e) => void handleSearch(e.target.value)}
          placeholder='Ask "Why did we use SHA-256 instead of Redis?"'
          className="min-w-0 flex-1 bg-transparent text-xs text-ink-primary placeholder:text-ink-tertiary focus:outline-none"
        />
        {recallSource && (
          <span className="shrink-0 font-mono text-[10px] text-ink-tertiary uppercase">
            {recallSource}
          </span>
        )}
      </div>

      {/* Editorial Divided List */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5">
        {visibleDecisions.length === 0 ? (
          <div className="py-8 text-xs text-ink-tertiary">
            No matching Decision Records found for &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <div className="divide-y divide-hairline">
            {visibleDecisions.map((d, idx) => (
              <DecisionEntry
                key={d.decision_id}
                decision={d}
                highlighted={highlightedDecisionId === d.decision_id}
                defaultExpanded={idx === 0}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
