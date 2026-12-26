import type { AgentProfileId } from "@/dots";
import type { DecisionRecallResult, GateNumber, StudioSnapshot } from "@/data";
import { DecisionJournalPanel } from "./decisions/DecisionJournalPanel";
import { GateInspector } from "./gates/GateInspector";
import { KanbanReadOnlyPanel } from "./kanban/KanbanReadOnlyPanel";
import { SwarmGraphPanel } from "./swarm/SwarmGraphPanel";

export type RightCanvasTab = "gates" | "decisions" | "swarm" | "kanban";

export interface RightCanvasProps {
  readonly snapshot: StudioSnapshot;
  readonly activeTab: RightCanvasTab;
  readonly onSelectTab: (tab: RightCanvasTab) => void;
  readonly selectedGate: GateNumber;
  readonly onSelectGate: (gateNumber: GateNumber) => void;
  readonly highlightedDecisionId: string | null;
  readonly onApproveGate: (gateNumber: GateNumber) => void;
  readonly onInspectDecision: (decisionId: string) => void;
  readonly onRecallDecisions: (query: string) => Promise<DecisionRecallResult>;
  readonly onPeekAgent: (agentId: AgentProfileId) => void;
}

export function RightCanvas({
  snapshot,
  activeTab,
  onSelectTab,
  selectedGate,
  onSelectGate,
  highlightedDecisionId,
  onApproveGate,
  onInspectDecision,
  onRecallDecisions,
  onPeekAgent,
}: RightCanvasProps) {
  const hasPendingGate = snapshot.gates.some(
    (g) => g.status === "awaiting_review" || g.status === "changes_requested",
  );

  const tabs: readonly {
    readonly id: RightCanvasTab;
    readonly label: string;
    readonly badge?: boolean;
  }[] = [
    { id: "gates", label: "Gate Inspector", badge: hasPendingGate },
    { id: "decisions", label: "Decisions" },
    { id: "swarm", label: "Swarm Graph" },
    { id: "kanban", label: "Kanban" },
  ];

  return (
    <aside
      aria-label="Context Inspector Canvas"
      className="flex h-full min-h-0 w-full flex-col border-l border-hairline bg-obsidian-1"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-hairline px-5">
        <div
          role="tablist"
          aria-label="Inspector views"
          className="flex min-w-0 items-center gap-1 overflow-x-auto"
        >
          {tabs.map(({ id, label, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onSelectTab(id)}
                className={`studio-focus relative inline-flex shrink-0 items-center gap-1.5 border-b-[1.5px] px-2.5 py-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "border-porcelain text-ink-primary"
                    : "border-transparent text-ink-tertiary hover:text-ink-secondary"
                }`}
              >
                <span>{label}</span>
                {badge && (
                  <span
                    aria-label="Pending gate review"
                    className="h-1.5 w-1.5 rounded-full bg-apricot"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        {activeTab === "gates" && (
          <GateInspector
            snapshot={snapshot}
            selectedGate={selectedGate}
            onSelectGate={onSelectGate}
            onApproveGate={onApproveGate}
            onInspectDecision={onInspectDecision}
            onPeekAgent={onPeekAgent}
          />
        )}
        {activeTab === "decisions" && (
          <DecisionJournalPanel
            decisions={snapshot.decisions}
            highlightedDecisionId={highlightedDecisionId}
            onRecall={onRecallDecisions}
          />
        )}
        {activeTab === "swarm" && (
          <SwarmGraphPanel snapshot={snapshot} onPeekAgent={onPeekAgent} />
        )}
        {activeTab === "kanban" && (
          <KanbanReadOnlyPanel cards={snapshot.kanbanCards} onPeekAgent={onPeekAgent} />
        )}
      </div>
    </aside>
  );
}
