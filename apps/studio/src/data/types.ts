import type { AgentPresenceState, AgentProfileId } from "@/dots";

export type StudioSection =
  | "chats"
  | "agents"
  | "projects"
  | "plugins"
  | "automations"
  | "settings";

export type ConnectionState = "connecting" | "online" | "offline";

export type GateNumber = 0 | 1 | 2 | 3 | 4 | 5;
export type GateStatus =
  | "locked"
  | "in_progress"
  | "awaiting_review"
  | "approved"
  | "changes_requested";

export interface ForgeCapabilities {
  readonly version: string;
  readonly live: boolean;
  readonly features: {
    readonly decisions: boolean;
    readonly gates: boolean;
    readonly headroom: boolean;
    readonly kanban: boolean;
    readonly git: boolean;
    readonly ws: boolean;
  };
  readonly defaultProjectPath: string;
}

export interface WorkspaceOption {
  readonly path: string;
  readonly label: string;
  readonly kind: "project" | "repo" | "default";
  readonly sessionsCount: number;
}

export interface ChatThreadSummary {
  readonly id: string;
  readonly title: string;
  readonly agentId: AgentProfileId;
  readonly isSideChat: boolean;
  readonly updatedAt: number;
  readonly messageCount: number;
  readonly preview: string;
  readonly isActive: boolean;
}

export interface AgentStatusRecord {
  readonly agentId: AgentProfileId;
  readonly state: AgentPresenceState;
  readonly statusLabel: string;
  readonly activeTask?: string;
}

export interface SwarmTimelineStep {
  readonly id: string;
  readonly label: string;
  readonly agentId: AgentProfileId;
  readonly status: "passed" | "in_progress" | "awaiting_gate" | "pending";
  readonly detail: string;
}

export type InlineCard =
  | { readonly kind: "swarm_timeline"; readonly steps: readonly SwarmTimelineStep[] }
  | { readonly kind: "decision_chip"; readonly decisionId: string; readonly title: string }
  | { readonly kind: "phase_gate"; readonly gateNumber: GateNumber };

export interface ChatMessage {
  readonly id: string;
  readonly role: "human" | "manager";
  readonly agentId?: AgentProfileId;
  readonly text: string;
  readonly timestamp: string;
  readonly streaming?: boolean;
  readonly cards?: readonly InlineCard[];
}

export interface GateArtifact {
  readonly id: string;
  readonly label: string;
  readonly kind: "markdown" | "yaml" | "sql" | "diff" | "preview" | "image" | "metrics";
  readonly relPath?: string;
  readonly content?: string;
}

export interface GateFeedbackEntry {
  readonly action: "approve" | "request_changes";
  readonly feedback: string;
  readonly timestamp: string;
  readonly decisionIds: readonly string[];
}

export interface PhaseGateRecord {
  readonly number: GateNumber;
  readonly id: string;
  readonly name: string;
  readonly ownerAgent: AgentProfileId;
  readonly status: GateStatus;
  readonly summary: string;
  readonly artifacts: readonly GateArtifact[];
  readonly decisionIds: readonly string[];
  readonly updatedAt: string | null;
  readonly feedbackHistory: readonly GateFeedbackEntry[];
}

export interface DecisionOption {
  readonly option: string;
  readonly pros: readonly string[];
  readonly cons: readonly string[];
  readonly cost_complexity?: string;
}

export interface DecisionRecord {
  readonly decision_id: string;
  readonly timestamp: string;
  readonly agent: string;
  readonly agentId: AgentProfileId;
  readonly phase_gate: string;
  readonly title: string;
  readonly context: {
    readonly problem: string;
    readonly scale_target: string;
  };
  readonly options_considered: readonly DecisionOption[];
  readonly chosen_option: string;
  readonly rationale: string;
  readonly blast_radius: {
    readonly components_affected: readonly string[];
    readonly reversibility: string;
  };
  readonly human_review_status: {
    readonly status: "PENDING" | "APPROVED" | "REQUESTED_CHANGES";
    readonly notes?: string;
    readonly updated_at?: string;
  };
}

export interface DecisionRecallResult {
  readonly source: "hindsight" | "local";
  readonly query: string;
  readonly results: readonly DecisionRecord[];
}

export interface WorktreeRecord {
  readonly id: string;
  readonly branch: string;
  readonly path: string;
  readonly agentId: AgentProfileId;
  readonly status: "passing" | "awaiting_gate" | "active" | "merged";
  readonly testsLabel: string;
  readonly summary: string;
  readonly modifiedFiles: readonly string[];
  readonly diffPreview: string;
}

export interface KanbanCardSummary {
  readonly id: string;
  readonly title: string;
  readonly column: "todo" | "in_progress" | "review" | "done";
  readonly assignee: AgentProfileId;
  readonly blockedBy: readonly string[];
  readonly gateTag: string;
}

export interface HeadroomMetrics {
  readonly online: boolean;
  readonly requestsTotal: number;
  readonly compressCalls: number;
  readonly tokensBefore: number;
  readonly tokensAfter: number;
  readonly tokensSaved: number;
  readonly savingsPct: number;
}

export interface AgentPermissionRule {
  readonly action: string;
  readonly resource: string;
  readonly effect: "allow" | "ask" | "deny";
}

export interface AgentPeekData {
  readonly agentId: AgentProfileId;
  readonly state: AgentPresenceState;
  readonly statusLabel: string;
  readonly worktree?: WorktreeRecord;
  readonly activeCard?: KanbanCardSummary;
  readonly terminalLogs: readonly string[];
  readonly soulOwns: readonly string[];
  readonly soulBoundaries: readonly string[];
  readonly permissions: readonly AgentPermissionRule[];
}

// ── Section API Domain Types ──────────────────────────────────────────────────

export interface ProfileSummary {
  readonly name: string;
  readonly path: string;
  readonly isDefault: boolean;
  readonly model: string | null;
  readonly provider: string | null;
  readonly skillCount: number;
  readonly gatewayRunning: boolean;
  readonly description: string;
}

export interface FsEntry {
  readonly name: string;
  readonly path: string;
  readonly isDirectory: boolean;
}

export interface FsTextFile {
  readonly path: string;
  readonly text: string;
  readonly language: string;
  readonly mimeType: string;
  readonly byteSize: number;
  readonly binary: boolean;
  readonly truncated: boolean;
}

export interface GitStatusInfo {
  readonly branch: string;
  readonly clean: boolean;
  readonly staged: number;
  readonly modified: number;
  readonly untracked: number;
}

export interface GitReviewFile {
  readonly path: string;
  readonly status: string;
  readonly staged?: boolean;
  readonly additions?: number;
  readonly deletions?: number;
}

export interface PluginRow {
  readonly name: string;
  readonly version: string;
  readonly description: string;
  readonly source: string;
  readonly runtimeStatus: "disabled" | "enabled" | "inactive";
  readonly canRemove: boolean;
  readonly authRequired: boolean;
  readonly path: string;
}

export interface PluginCatalogEntry {
  readonly name: string;
  readonly description: string;
  readonly repo: string;
  readonly tier: "official" | "community";
  readonly maintainer: string;
  readonly installed: boolean;
  readonly capabilitySummary: string;
}

export interface SkillItem {
  readonly name: string;
  readonly description: string;
  readonly category: string;
  readonly enabled: boolean;
}

export interface SkillDetail {
  readonly name: string;
  readonly content: string;
  readonly path: string;
}

export interface McpServerItem {
  readonly name: string;
  readonly transport: "http" | "stdio" | "unknown";
  readonly url: string | null;
  readonly command: string | null;
  readonly enabled: boolean;
  readonly toolsCount: number | null;
}

export interface McpCatalogItem {
  readonly name: string;
  readonly description: string;
  readonly transport: "http" | "stdio";
  readonly authType: "api_key" | "oauth" | "none";
  readonly installed: boolean;
  readonly enabled: boolean;
}

export interface ToolsetItem {
  readonly name: string;
  readonly label: string;
  readonly description: string;
  readonly platform: string;
  readonly enabled: boolean;
  readonly configured: boolean;
  readonly tools: readonly string[];
}

export interface CronJobItem {
  readonly id: string;
  readonly name: string;
  readonly profile: string;
  readonly prompt: string;
  readonly scheduleDisplay: string;
  readonly enabled: boolean;
  readonly lastStatus: string | null;
  readonly lastError: string | null;
  readonly lastRunAt: string | null;
  readonly nextRunAt: string | null;
}

export interface CronBlueprintItem {
  readonly key: string;
  readonly title: string;
  readonly description: string;
  readonly category: string;
  readonly tags: readonly string[];
}

export interface WebhookItem {
  readonly name: string;
  readonly description: string;
  readonly events: readonly string[];
  readonly url: string;
  readonly enabled: boolean;
  readonly secretSet: boolean;
}

export interface MessagingChannelItem {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly enabled: boolean;
  readonly configured: boolean;
  readonly state: string;
  readonly errorMessage: string | null;
}

export interface ModelInfoData {
  readonly model: string;
  readonly provider: string;
  readonly contextLength: number;
  readonly supportsTools: boolean;
  readonly supportsVision: boolean;
  readonly supportsReasoning: boolean;
}

export interface ModelProviderOption {
  readonly id: string;
  readonly label: string;
  readonly configured: boolean;
  readonly models: readonly string[];
}

export interface LocalModelHardware {
  readonly available: boolean;
  readonly gpuName: string | null;
  readonly vramTotalGb: number | null;
  readonly vramUsedGb: number | null;
  readonly ramTotalGb: number | null;
  readonly runtimeRunning: boolean;
  readonly activeModel: string | null;
}

export interface EnvVarEntry {
  readonly key: string;
  readonly isSet: boolean;
  readonly redactedValue: string | null;
  readonly description: string;
  readonly category: string;
  readonly isPassword: boolean;
}

export interface MemoryProviderItem {
  readonly name: string;
  readonly description: string;
  readonly available: boolean;
  readonly configured: boolean;
  readonly status: string;
}

export interface MemoryStatusData {
  readonly active: string;
  readonly providers: readonly MemoryProviderItem[];
}

export interface GatewayStatusData {
  readonly running: boolean;
  readonly state: string | null;
  readonly version: string;
  readonly activeSessions: number;
  readonly configPath: string;
  readonly hermesHome: string;
}

export interface SystemStatsData {
  readonly os: string;
  readonly arch: string;
  readonly hostname: string;
  readonly pythonVersion: string;
  readonly cpuPercent: number | null;
  readonly memoryPercent: number | null;
  readonly memoryUsedGb: number | null;
  readonly memoryTotalGb: number | null;
  readonly diskPercent: number | null;
}

// ── Studio Snapshot & Adapter ─────────────────────────────────────────────────

export interface StudioSnapshot {
  readonly connectionState: ConnectionState;
  readonly connectionError: string | null;
  readonly projectPath: string;
  readonly workspaces: readonly WorkspaceOption[];
  readonly sprintName: string;
  readonly modelLabel: string;
  readonly providerLabel: string;
  readonly activeThreadId: string | null;
  readonly activeChatAgentId: AgentProfileId;
  readonly threads: readonly ChatThreadSummary[];
  readonly agents: Record<AgentProfileId, AgentStatusRecord>;
  readonly messages: readonly ChatMessage[];
  readonly gates: readonly PhaseGateRecord[];
  readonly activeGateNumber: GateNumber;
  readonly decisions: readonly DecisionRecord[];
  readonly worktrees: readonly WorktreeRecord[];
  readonly kanbanCards: readonly KanbanCardSummary[];
  readonly headroom: HeadroomMetrics;
  readonly busy: boolean;
}

export interface StudioDataAdapter {
  getSnapshot(): StudioSnapshot;
  subscribe(listener: () => void): () => void;
  reconnect(): Promise<void>;
  refresh(): Promise<void>;
  setProjectPath(path: string): Promise<void>;
  selectThread(threadId: string): Promise<void>;
  createThread(agentId: AgentProfileId, title?: string): Promise<void>;
  deleteThread(threadId: string): Promise<void>;
  sendMessage(text: string): Promise<void>;
  reviewGate(
    gateNumber: GateNumber,
    action: "approve" | "request_changes",
    feedback?: string,
  ): Promise<void>;
  recallDecisions(query: string): Promise<DecisionRecallResult>;
  peekAgent(agentId: AgentProfileId): Promise<AgentPeekData>;
  dispose(): void;
}
