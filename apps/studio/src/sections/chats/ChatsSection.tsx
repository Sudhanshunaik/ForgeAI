import { useState } from "react";
import type { AgentProfileId } from "@/dots";
import type { DecisionRecallResult, GateNumber, StudioSnapshot } from "@/data";
import { ManagerChat } from "@/components/ManagerChat";
import { RightCanvas, type RightCanvasTab } from "@/components/RightCanvas";
import { ThreadsDrawer } from "./ThreadsDrawer";

export interface ChatsSectionProps {
  readonly snapshot: StudioSnapshot;
  readonly rightOpen: boolean;
  readonly rightTab: RightCanvasTab;
  readonly selectedGate: GateNumber;
  readonly highlightedDecisionId: string | null;
  readonly selectedPeekAgent: AgentProfileId | null;
  readonly onSelectRightTab: (tab: RightCanvasTab) => void;
  readonly onSelectGate: (gateNumber: GateNumber) => void;
  readonly onOpenGate: (gateNumber: GateNumber) => void;
  readonly onInspectDecision: (decisionId: string) => void;
  readonly onSendMessage: (text: string) => void;
  readonly onApproveGate: (gateNumber: GateNumber) => void;
  readonly onRequestChanges: (gateNumber: GateNumber, feedback: string) => void;
  readonly onRecallDecisions: (query: string) => Promise<DecisionRecallResult>;
  readonly onPeekAgent: (agentId: AgentProfileId) => void;
  readonly onOpenAllAgents: () => void;
  readonly onSelectThread: (threadId: string) => void;
  readonly onCreateThread: (agentId: AgentProfileId) => void;
  readonly onDeleteThread: (threadId: string) => void;
}

export function ChatsSection({
  snapshot,
  rightOpen,
  rightTab,
  selectedGate,
  highlightedDecisionId,
  selectedPeekAgent,
  onSelectRightTab,
  onSelectGate,
  onOpenGate,
  onInspectDecision,
  onSendMessage,
  onApproveGate,
  onRequestChanges,
  onRecallDecisions,
  onPeekAgent,
  onOpenAllAgents,
  onSelectThread,
  onCreateThread,
  onDeleteThread,
}: ChatsSectionProps) {
  const [threadsOpen, setThreadsOpen] = useState(false);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {threadsOpen && (
          <ThreadsDrawer
            threads={snapshot.threads}
            activeThreadId={snapshot.activeThreadId}
            onSelectThread={(id) => {
              onSelectThread(id);
            }}
            onCreateThread={(agentId) => {
              onCreateThread(agentId);
            }}
            onDeleteThread={onDeleteThread}
            onClose={() => setThreadsOpen(false)}
          />
        )}

        <ManagerChat
          snapshot={snapshot}
          selectedPeekAgent={selectedPeekAgent}
          threadsOpen={threadsOpen}
          onToggleThreads={() => setThreadsOpen((v) => !v)}
          onSendMessage={onSendMessage}
          onApproveGate={onApproveGate}
          onRequestChanges={onRequestChanges}
          onInspectDecision={onInspectDecision}
          onOpenGate={onOpenGate}
          onPeekAgent={onPeekAgent}
          onOpenAllAgents={onOpenAllAgents}
        />

        {rightOpen && (
          <div className="hidden h-full lg:flex lg:w-[46%] lg:shrink-0 xl:w-1/2">
            <RightCanvas
              snapshot={snapshot}
              activeTab={rightTab}
              onSelectTab={onSelectRightTab}
              selectedGate={selectedGate}
              onSelectGate={onSelectGate}
              highlightedDecisionId={highlightedDecisionId}
              onApproveGate={onApproveGate}
              onInspectDecision={onInspectDecision}
              onRecallDecisions={onRecallDecisions}
              onPeekAgent={onPeekAgent}
            />
          </div>
        )}
      </div>

      {rightOpen && (
        <div className="flex h-[46dvh] shrink-0 border-t border-hairline-strong lg:hidden">
          <RightCanvas
            snapshot={snapshot}
            activeTab={rightTab}
            onSelectTab={onSelectRightTab}
            selectedGate={selectedGate}
            onSelectGate={onSelectGate}
            highlightedDecisionId={highlightedDecisionId}
            onApproveGate={onApproveGate}
            onInspectDecision={onInspectDecision}
            onRecallDecisions={onRecallDecisions}
            onPeekAgent={onPeekAgent}
          />
        </div>
      )}
    </div>
  );
}
