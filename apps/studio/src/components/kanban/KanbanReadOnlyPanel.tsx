import { ForgeDot, type AgentProfileId } from "@/dots";
import type { KanbanCardSummary } from "@/data";

export interface KanbanReadOnlyPanelProps {
  readonly cards: readonly KanbanCardSummary[];
  readonly onPeekAgent: (agentId: AgentProfileId) => void;
}

const COLUMNS: readonly {
  readonly id: KanbanCardSummary["column"];
  readonly label: string;
  readonly dotClass: string;
}[] = [
  { id: "review", label: "Gate Review", dotClass: "bg-apricot" },
  { id: "in_progress", label: "In Progress", dotClass: "bg-sky-300" },
  { id: "todo", label: "Todo", dotClass: "bg-zinc-600" },
  { id: "done", label: "Done", dotClass: "bg-emerald-400" },
];

export function KanbanReadOnlyPanel({ cards, onPeekAgent }: KanbanReadOnlyPanelProps) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-hairline px-5 py-2.5 text-xs">
        <span className="font-medium text-ink-secondary">Sprint Board</span>
        <span className="font-mono text-[11px] text-ink-tertiary">
          Read-Only Live View
        </span>
      </div>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
        {COLUMNS.map((col) => {
          const items = cards.filter((c) => c.column === col.id);
          return (
            <section key={col.id} aria-label={`${col.label} column`}>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary">
                  <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${col.dotClass}`} />
                  <span>{col.label}</span>
                </h3>
                <span className="font-mono text-[11px] text-ink-tertiary">{items.length}</span>
              </div>

              {items.length === 0 ? (
                <p className="py-1 text-xs text-ink-tertiary">No cards.</p>
              ) : (
                <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-obsidian-0/60">
                  {items.map((card) => (
                    <li
                      key={card.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 font-mono text-[10.5px] text-ink-tertiary">
                          <span>{card.id}</span>
                          <span>·</span>
                          <span>{card.gateTag}</span>
                        </div>
                        <div className="mt-0.5 truncate font-medium text-ink-primary">
                          {card.title}
                        </div>
                        {card.blockedBy.length > 0 && (
                          <div className="mt-1 font-mono text-[10px] text-ink-tertiary">
                            Blocked by {card.blockedBy.join(", ")}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onPeekAgent(card.assignee)}
                        aria-label={`Peek ${card.assignee} assigned to ${card.id}`}
                        className="studio-focus shrink-0 rounded-full"
                      >
                        <ForgeDot
                          agentId={card.assignee}
                          state={
                            col.id === "done"
                              ? "passed"
                              : col.id === "review"
                                ? "awaiting_gate"
                                : col.id === "in_progress"
                                  ? "working"
                                  : "idle"
                          }
                          size="xs"
                          showBadge={false}
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
