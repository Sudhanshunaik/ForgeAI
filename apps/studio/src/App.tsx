import { lazy, Suspense, useCallback, useMemo, useState } from "react";
import type { AgentProfileId } from "@/dots";
import {
  StudioProvider,
  useStudio,
  useStudioRoute,
  type AgentPeekData,
  type GateNumber,
  type StudioApiClient,
  type StudioDataAdapter,
  type StudioSection,
} from "@/data";
import { AgentPeekModal } from "@/components/AgentPeekModal";
import { FleetRail } from "@/components/FleetRail";
import type { RightCanvasTab } from "@/components/RightCanvas";
import { BackendOfflineBanner } from "@/components/shell/BackendOfflineBanner";
import { LeftNavRail } from "@/components/shell/LeftNavRail";
import { TopBar } from "@/components/TopBar";
import { ChatsSection } from "@/sections/chats/ChatsSection";

const AgentsSection = lazy(() =>
  import("@/sections/agents/AgentsSection").then((m) => ({ default: m.AgentsSection })),
);
const AutomationsSection = lazy(() =>
  import("@/sections/automations/AutomationsSection").then((m) => ({
    default: m.AutomationsSection,
  })),
);
const PluginsSection = lazy(() =>
  import("@/sections/plugins/PluginsSection").then((m) => ({ default: m.PluginsSection })),
);
const ProjectsSection = lazy(() =>
  import("@/sections/projects/ProjectsSection").then((m) => ({ default: m.ProjectsSection })),
);
const SettingsSection = lazy(() =>
  import("@/sections/settings/SettingsSection").then((m) => ({ default: m.SettingsSection })),
);

function SectionFallback() {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center bg-obsidian-0 text-xs text-ink-tertiary">
      Loading section...
    </div>
  );
}

function StudioWorkspace() {
  const {
    snapshot,
    api,
    reconnect,
    refresh,
    setProjectPath,
    selectThread,
    createThread,
    deleteThread,
    sendMessage,
    reviewGate,
    recallDecisions,
    peekAgent,
  } = useStudio();

  const { route, navigate } = useStudioRoute();
  const activeSection = route.section;

  // Rail auto-collapses to 56px during 50/50 Chats+Inspector split unless user manually overrides
  const [rightOpen, setRightOpen] = useState(true);
  const [manualRailCollapsed, setManualRailCollapsed] = useState<boolean | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const railCollapsed =
    manualRailCollapsed !== null
      ? manualRailCollapsed
      : activeSection === "chats" && rightOpen;

  // Contextual Chat Inspector & Overlays
  const [rightTab, setRightTab] = useState<RightCanvasTab>("gates");
  const [manualGate, setManualGate] = useState<GateNumber | null>(null);
  const selectedGate = manualGate ?? snapshot.activeGateNumber;
  const [highlightedDecisionId, setHighlightedDecisionId] = useState<string | null>(null);

  const [fleetOpen, setFleetOpen] = useState(false);
  const [peekAgentId, setPeekAgentId] = useState<AgentProfileId | null>(null);
  const [peekData, setPeekData] = useState<AgentPeekData | null>(null);
  const [peekLoading, setPeekLoading] = useState(false);
  const [focusedAgentEditorId, setFocusedAgentEditorId] = useState<AgentProfileId | null>(null);

  const activeAgentsCount = useMemo(
    () =>
      Object.values(snapshot.agents).filter(
        (a) => a.state === "working" || a.state === "thinking" || a.state === "awaiting_gate",
      ).length,
    [snapshot.agents],
  );

  const pendingGatesCount = useMemo(
    () =>
      snapshot.gates.filter(
        (g) => g.status === "awaiting_review" || g.status === "changes_requested",
      ).length,
    [snapshot.gates],
  );

  const handleOpenPeek = useCallback(
    async (agentId: AgentProfileId) => {
      setPeekAgentId(agentId);
      setPeekLoading(true);
      setFleetOpen(false);
      try {
        const data = await peekAgent(agentId);
        setPeekData(data);
      } finally {
        setPeekLoading(false);
      }
    },
    [peekAgent],
  );

  const handleStartSideChat = useCallback(
    (agentId: AgentProfileId) => {
      navigate("chats");
      void createThread(agentId);
    },
    [createThread, navigate],
  );

  const handleOpenAgentEditor = useCallback(
    (agentId: AgentProfileId) => {
      setFocusedAgentEditorId(agentId);
      navigate("agents");
    },
    [navigate],
  );

  const handleInspectDecision = useCallback(
    (decisionId: string) => {
      navigate("chats");
      setRightOpen(true);
      setRightTab("decisions");
      setHighlightedDecisionId(decisionId);
    },
    [navigate],
  );

  const handleOpenGate = useCallback(
    (gateNumber: GateNumber) => {
      navigate("chats");
      setRightOpen(true);
      setRightTab("gates");
      setManualGate(gateNumber);
    },
    [navigate],
  );

  const handleSelectSection = useCallback(
    (section: StudioSection) => {
      navigate(section);
      // Reset manual override when entering 50/50 split so rail auto-collapses smoothly
      if (section === "chats" && rightOpen) {
        setManualRailCollapsed(null);
      }
    },
    [navigate, rightOpen],
  );

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-obsidian-0 text-ink-primary">
      <TopBar
        snapshot={snapshot}
        activeSection={activeSection}
        rightCanvasOpen={rightOpen}
        onOpenMobileNav={() => setMobileNavOpen(true)}
        onSelectProject={(path) => void setProjectPath(path)}
        onOpenModels={() => navigate("settings", "models")}
        onToggleFleet={() => setFleetOpen((v) => !v)}
        onToggleRightCanvas={() => setRightOpen((v) => !v)}
      />

      {snapshot.connectionState === "offline" && (
        <BackendOfflineBanner
          error={snapshot.connectionError}
          reconnecting={false}
          onRetry={() => void reconnect()}
        />
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <LeftNavRail
          activeSection={activeSection}
          collapsed={railCollapsed}
          mobileOpen={mobileNavOpen}
          connectionState={snapshot.connectionState}
          activeAgentsCount={activeAgentsCount}
          pendingGatesCount={pendingGatesCount}
          onSelectSection={handleSelectSection}
          onToggleCollapsed={() => setManualRailCollapsed(!railCollapsed)}
          onCloseMobile={() => setMobileNavOpen(false)}
        />

        <main className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
          <Suspense fallback={<SectionFallback />}>
            {activeSection === "chats" && (
              <ChatsSection
                snapshot={snapshot}
                rightOpen={rightOpen}
                rightTab={rightTab}
                selectedGate={selectedGate}
                highlightedDecisionId={highlightedDecisionId}
                selectedPeekAgent={peekAgentId}
                onSelectRightTab={setRightTab}
                onSelectGate={setManualGate}
                onOpenGate={handleOpenGate}
                onInspectDecision={handleInspectDecision}
                onSendMessage={(text) => void sendMessage(text)}
                onApproveGate={(gateNumber) => {
                  setManualGate(null);
                  void reviewGate(gateNumber, "approve");
                }}
                onRequestChanges={(gateNumber, feedback) =>
                  void reviewGate(gateNumber, "request_changes", feedback)
                }
                onRecallDecisions={recallDecisions}
                onPeekAgent={(id) => void handleOpenPeek(id)}
                onOpenAllAgents={() => setFleetOpen(true)}
                onSelectThread={(id) => void selectThread(id)}
                onCreateThread={(agentId) => void createThread(agentId)}
                onDeleteThread={(id) => void deleteThread(id)}
              />
            )}

            {activeSection === "agents" && (
              <AgentsSection
                snapshot={snapshot}
                api={api}
                initialAgentId={focusedAgentEditorId}
                onStartSideChat={handleStartSideChat}
              />
            )}

            {activeSection === "projects" && (
              <ProjectsSection
                key={snapshot.projectPath}
                snapshot={snapshot}
                api={api}
                onSelectProject={(path) => void setProjectPath(path)}
                onRefreshStudio={() => void refresh()}
              />
            )}

            {activeSection === "plugins" && (
              <PluginsSection
                api={api}
                activeSubTab={route.subTab}
                onSelectSubTab={(subTab) => navigate("plugins", subTab)}
              />
            )}

            {activeSection === "automations" && (
              <AutomationsSection
                api={api}
                activeSubTab={route.subTab}
                onSelectSubTab={(subTab) => navigate("automations", subTab)}
              />
            )}

            {activeSection === "settings" && (
              <SettingsSection
                api={api}
                headroom={snapshot.headroom}
                activeSubTab={route.subTab}
                onSelectSubTab={(subTab) => navigate("settings", subTab)}
                onStudioRefresh={() => void refresh()}
              />
            )}
          </Suspense>
        </main>
      </div>

      {/* Quick Slide-over Full 13-Agent Fleet Sheet */}
      <FleetRail
        open={fleetOpen}
        agents={snapshot.agents}
        selectedPeekAgent={peekAgentId}
        onSelectAgent={(id) => void handleOpenPeek(id)}
        onClose={() => setFleetOpen(false)}
      />

      {/* Read-Only Agent Live Peek Modal (with Side Chat & Configure quick links) */}
      <AgentPeekModal
        agentId={peekAgentId}
        peekData={peekData}
        loading={peekLoading}
        onClose={() => setPeekAgentId(null)}
        onStartSideChat={handleStartSideChat}
        onOpenAgentEditor={handleOpenAgentEditor}
      />
    </div>
  );
}

export interface AppProps {
  readonly adapterOverride?: StudioDataAdapter;
  readonly apiOverride?: StudioApiClient;
  readonly disableProbe?: boolean;
}

export default function App({ adapterOverride, apiOverride, disableProbe }: AppProps = {}) {
  return (
    <StudioProvider
      adapterOverride={adapterOverride}
      apiOverride={apiOverride}
      disableProbe={disableProbe}
    >
      <StudioWorkspace />
    </StudioProvider>
  );
}
