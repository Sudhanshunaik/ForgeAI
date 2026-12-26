import { JsonRpcGatewayClient, type GatewayEvent } from "@hermes/shared";
import { AGENT_DOT_REGISTRY, AGENT_PROFILE_IDS, type AgentPresenceState, type AgentProfileId } from "@/dots";
import { probeForgeBackend } from "./backend-probe";
import { createLiveHttpClient, type LiveHttpClient } from "./live-client";
import { createStudioApiClient, type StudioApiClient } from "./studio-api";
import type {
  AgentPeekData,
  AgentPermissionRule,
  AgentStatusRecord,
  ChatMessage,
  ChatThreadSummary,
  DecisionRecallResult,
  DecisionRecord,
  ForgeCapabilities,
  GateNumber,
  GateStatus,
  HeadroomMetrics,
  KanbanCardSummary,
  PhaseGateRecord,
  StudioDataAdapter,
  StudioSnapshot,
  WorktreeRecord,
} from "./types";

function nowClock(): string {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}

export function resolveAgentId(raw: string | undefined): AgentProfileId {
  const normalized = (raw ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if ((AGENT_PROFILE_IDS as readonly string[]).includes(normalized)) {
    return normalized as AgentProfileId;
  }
  if (normalized.includes("architect")) return "architect";
  if (normalized.includes("database") || normalized.includes("db")) return "database";
  if (normalized.includes("backend")) return "backend";
  if (normalized.includes("frontend")) return "frontend";
  if (normalized.includes("review")) return "reviewer";
  if (normalized.includes("secur")) return "security";
  if (normalized.includes("qa")) return "qa";
  if (normalized.includes("devops") || normalized.includes("sre")) return "devops";
  if (normalized.includes("doc")) return "docs";
  if (normalized.includes("perf")) return "performance";
  if (normalized.includes("research")) return "researcher";
  if (normalized.includes("lead")) return "tech_lead";
  return "manager";
}

function initialLiveAgents(): Record<AgentProfileId, AgentStatusRecord> {
  const entries = AGENT_PROFILE_IDS.map((id) => [
    id,
    {
      agentId: id,
      state: id === "manager" ? ("working" as const) : ("idle" as const),
      statusLabel: id === "manager" ? "Online" : "Standby",
    },
  ]);
  return Object.fromEntries(entries) as Record<AgentProfileId, AgentStatusRecord>;
}

interface RawGateResponse {
  number: number;
  id: string;
  name: string;
  owner_agent?: string;
  status: GateStatus;
  summary: string;
  artifacts?: { id?: string; label?: string; kind?: string; rel_path?: string; content?: string }[];
  decision_ids?: string[];
  updated_at?: string | null;
  feedback_history?: {
    action: "approve" | "request_changes";
    feedback: string;
    timestamp: string;
    decision_ids?: string[];
  }[];
}

function mapRawGate(g: RawGateResponse): PhaseGateRecord {
  const num = Math.max(0, Math.min(5, g.number)) as GateNumber;
  return {
    number: num,
    id: g.id || `gate-${num}`,
    name: g.name,
    ownerAgent: resolveAgentId(g.owner_agent),
    status: g.status,
    summary: g.summary,
    artifacts: (g.artifacts ?? []).map((a, idx) => ({
      id: a.id ?? `g${num}-art-${idx}`,
      label: a.label ?? a.rel_path ?? `Artifact ${idx + 1}`,
      kind: (a.kind as PhaseGateRecord["artifacts"][number]["kind"]) ?? "markdown",
      relPath: a.rel_path,
      content: a.content,
    })),
    decisionIds: g.decision_ids ?? [],
    updatedAt: g.updated_at ?? null,
    feedbackHistory: (g.feedback_history ?? []).map((f) => ({
      action: f.action,
      feedback: f.feedback,
      timestamp: f.timestamp,
      decisionIds: f.decision_ids ?? [],
    })),
  };
}

function mapRawDecision(raw: Record<string, unknown>): DecisionRecord {
  const agentName = String(raw.agent ?? "System Architect");
  const ctx = (raw.context ?? {}) as Record<string, unknown>;
  const blast = (raw.blast_radius ?? {}) as Record<string, unknown>;
  const review = (raw.human_review_status ?? {}) as Record<string, unknown>;
  const rawOptions = Array.isArray(raw.options_considered) ? raw.options_considered : [];
  return {
    decision_id: String(raw.decision_id ?? "DECISION-001"),
    timestamp: String(raw.timestamp ?? new Date().toISOString()),
    agent: agentName,
    agentId: resolveAgentId(agentName),
    phase_gate: String(raw.phase_gate ?? "Gate 1: Architecture & Contract"),
    title: String(raw.title ?? "Untitled Decision"),
    context: {
      problem: String(ctx.problem ?? ""),
      scale_target: String(ctx.scale_target ?? ""),
    },
    options_considered: rawOptions.map((o) => {
      const rec = (o ?? {}) as Record<string, unknown>;
      return {
        option: String(rec.option ?? ""),
        pros: Array.isArray(rec.pros) ? rec.pros.map(String) : [],
        cons: Array.isArray(rec.cons) ? rec.cons.map(String) : [],
        cost_complexity: rec.cost_complexity ? String(rec.cost_complexity) : undefined,
      };
    }),
    chosen_option: String(raw.chosen_option ?? ""),
    rationale: String(raw.rationale ?? ""),
    blast_radius: {
      components_affected: Array.isArray(blast.components_affected)
        ? blast.components_affected.map(String)
        : [],
      reversibility: String(blast.reversibility ?? "Moderate"),
    },
    human_review_status: {
      status:
        review.status === "APPROVED" || review.status === "REQUESTED_CHANGES"
          ? review.status
          : "PENDING",
      notes: review.notes ? String(review.notes) : undefined,
      updated_at: review.updated_at ? String(review.updated_at) : undefined,
    },
  };
}

function welcomeMessage(agentId: AgentProfileId, projectPath: string): ChatMessage {
  const meta = AGENT_DOT_REGISTRY[agentId];
  const isSide = agentId !== "manager";
  return {
    id: `welcome-${agentId}-${Date.now()}`,
    role: "manager",
    agentId,
    text: isSide
      ? `Side Chat open with **${meta.name}** for \`${projectPath}\`. Ask focused ${meta.shortRole.toLowerCase()} questions without cluttering your main Engineering Manager sprint.`
      : `Connected to **Engineering Manager** for \`${projectPath}\`. Start a sprint, ask "Why did we...?" against your Decision Journal, or inspect active Phase Gates on the right.`,
    timestamp: nowClock(),
  };
}

export interface LiveHermesAdapterOptions {
  readonly capabilities?: ForgeCapabilities | null;
  readonly httpClient?: LiveHttpClient;
  readonly gatewayClient?: JsonRpcGatewayClient;
  readonly autoConnect?: boolean;
  readonly fetchImpl?: typeof fetch;
}

export class LiveHermesAdapter implements StudioDataAdapter {
  readonly http: LiveHttpClient;
  readonly api: StudioApiClient;
  private readonly gateway: JsonRpcGatewayClient;
  private readonly fetchImpl?: typeof fetch;
  private snapshot: StudioSnapshot;
  private readonly listeners = new Set<() => void>();
  private readonly unsubs: Array<() => void> = [];
  private sessionId: string | null = null;
  private streamingMsgId: string | null = null;
  private msgCounter = 1;
  private disposed = false;

  constructor(options: LiveHermesAdapterOptions = {}) {
    this.fetchImpl = options.fetchImpl;
    this.http = options.httpClient ?? createLiveHttpClient(options.fetchImpl);
    this.api = createStudioApiClient(this.http);
    this.gateway =
      options.gatewayClient ??
      new JsonRpcGatewayClient({
        closedErrorMessage: "Hermes gateway WebSocket closed",
        connectErrorMessage: "Could not connect to Hermes gateway",
        notConnectedErrorMessage: "Hermes gateway is not connected",
        requestIdPrefix: "forge",
      });

    const initialCaps = options.capabilities ?? null;
    const projectPath = initialCaps?.defaultProjectPath || ".";
    const sprintName = projectPath.split(/[\\/]/).filter(Boolean).pop() ?? "ForgeAI";

    this.snapshot = {
      connectionState: initialCaps ? "online" : "connecting",
      connectionError: null,
      projectPath,
      workspaces: initialCaps
        ? [{ path: projectPath, label: sprintName, kind: "default", sessionsCount: 0 }]
        : [],
      sprintName,
      modelLabel: "Local Model",
      providerLabel: "Hermes",
      activeThreadId: null,
      activeChatAgentId: "manager",
      threads: [],
      agents: initialLiveAgents(),
      messages: initialCaps ? [welcomeMessage("manager", projectPath)] : [],
      gates: [],
      activeGateNumber: 0,
      decisions: [],
      worktrees: [],
      kanbanCards: [],
      headroom: {
        online: Boolean(initialCaps?.features.headroom),
        requestsTotal: 0,
        compressCalls: 0,
        tokensBefore: 0,
        tokensAfter: 0,
        tokensSaved: 0,
        savingsPct: 0,
      },
      busy: false,
    };

    this.attachGatewayListeners();
    if (options.autoConnect !== false) {
      if (initialCaps) {
        void this.hydrate(initialCaps);
      } else {
        void this.reconnect();
      }
    }
  }

  /** Re-arms listeners and starts connection (safe across React StrictMode remounts). */
  start(connect = true): void {
    this.disposed = false;
    if (this.unsubs.length === 0) {
      this.attachGatewayListeners();
    }
    if (connect) {
      void this.reconnect();
    }
  }

  getSnapshot(): StudioSnapshot {
    return this.snapshot;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(next: StudioSnapshot): void {
    if (this.disposed) return;
    this.snapshot = next;
    for (const listener of this.listeners) {
      listener();
    }
  }

  private setAgentState(agentId: AgentProfileId, state: AgentPresenceState, statusLabel: string): void {
    this.emit({
      ...this.snapshot,
      agents: {
        ...this.snapshot.agents,
        [agentId]: {
          ...this.snapshot.agents[agentId],
          state,
          statusLabel,
        },
      },
    });
  }

  private attachGatewayListeners(): void {
    const isOtherSession = (ev: GatewayEvent): boolean =>
      Boolean(ev.session_id && this.sessionId && ev.session_id !== this.sessionId);

    const onDelta = (ev: GatewayEvent<"message.delta">) => {
      if (isOtherSession(ev)) return;
      const chunk = String((ev.payload as { text?: string } | undefined)?.text ?? "");
      if (!chunk) return;
      const activeAgent = this.snapshot.activeChatAgentId;
      if (!this.streamingMsgId) {
        this.msgCounter += 1;
        this.streamingMsgId = `live-m-${this.msgCounter}`;
        this.emit({
          ...this.snapshot,
          busy: true,
          messages: [
            ...this.snapshot.messages,
            {
              id: this.streamingMsgId,
              role: "manager",
              agentId: activeAgent,
              text: chunk,
              timestamp: nowClock(),
              streaming: true,
            },
          ],
        });
        return;
      }
      const targetId = this.streamingMsgId;
      this.emit({
        ...this.snapshot,
        messages: this.snapshot.messages.map((m) =>
          m.id === targetId ? { ...m, text: m.text + chunk } : m,
        ),
      });
    };

    const onComplete = (ev: GatewayEvent<"message.complete">) => {
      if (isOtherSession(ev)) return;
      const payload = (ev.payload ?? {}) as {
        text?: string;
        rendered?: string;
        status?: string;
        error?: string;
      };
      const finalText =
        typeof payload.text === "string" && payload.text.trim().length > 0
          ? payload.text
          : typeof payload.rendered === "string" && payload.rendered.trim().length > 0
            ? payload.rendered
            : typeof payload.error === "string"
              ? payload.error
              : "";
      const isError = payload.status === "error" || Boolean(payload.error);
      const targetId = this.streamingMsgId;
      const activeAgent = this.snapshot.activeChatAgentId;
      this.streamingMsgId = null;

      let nextMessages = this.snapshot.messages;
      if (targetId) {
        nextMessages = this.snapshot.messages.map((m) =>
          m.id === targetId ? { ...m, text: m.text || finalText, streaming: false } : m,
        );
      } else if (finalText) {
        this.msgCounter += 1;
        nextMessages = [
          ...this.snapshot.messages,
          {
            id: `live-m-${this.msgCounter}`,
            role: "manager",
            agentId: activeAgent,
            text: finalText,
            timestamp: nowClock(),
          },
        ];
      }

      this.emit({
        ...this.snapshot,
        busy: false,
        agents: {
          ...this.snapshot.agents,
          [activeAgent]: {
            ...this.snapshot.agents[activeAgent],
            state: isError ? "error" : "working",
            statusLabel: isError ? "Error" : "Online",
          },
        },
        messages: nextMessages,
      });
      void this.refresh();
    };

    const onThinkingOrStatus = (ev: GatewayEvent) => {
      if (isOtherSession(ev)) return;
      const text = String((ev.payload as { text?: string } | undefined)?.text ?? "").trim();
      if (!text) return;
      const activeAgent = this.snapshot.activeChatAgentId;
      this.setAgentState(activeAgent, "thinking", text.slice(0, 48));
    };

    const onSubagent = (ev: GatewayEvent) => {
      const payload = (ev.payload ?? {}) as Record<string, unknown>;
      const roleHint = String(payload.profile ?? payload.role ?? payload.name ?? payload.agent ?? "");
      const agentId = resolveAgentId(roleHint);
      if (ev.type === "subagent.complete") {
        this.setAgentState(agentId, "passed", "Completed");
      } else if (ev.type === "subagent.thinking") {
        this.setAgentState(agentId, "thinking", "Thinking...");
      } else {
        this.setAgentState(agentId, "working", String(payload.tool ?? "Working"));
      }
    };

    this.unsubs.push(
      this.gateway.on("message.delta", onDelta),
      this.gateway.on("message.complete", onComplete),
      this.gateway.on("thinking.delta", onThinkingOrStatus),
      this.gateway.on("status.update", onThinkingOrStatus),
      this.gateway.on("subagent.start", onSubagent),
      this.gateway.on("subagent.thinking", onSubagent),
      this.gateway.on("subagent.tool", onSubagent),
      this.gateway.on("subagent.complete", onSubagent),
    );

    if (typeof this.gateway.onState === "function") {
      this.unsubs.push(
        this.gateway.onState((state) => {
          if (state !== "closed" && state !== "error") return;
          if (!this.snapshot.busy) return;
          this.streamingMsgId = null;
          this.sessionId = null;
          const activeAgent = this.snapshot.activeChatAgentId;
          this.emit({
            ...this.snapshot,
            busy: false,
            agents: {
              ...this.snapshot.agents,
              [activeAgent]: {
                ...this.snapshot.agents[activeAgent],
                state: "error",
                statusLabel: "Disconnected",
              },
            },
          });
        }),
      );
    }
  }

  async reconnect(): Promise<void> {
    this.emit({
      ...this.snapshot,
      connectionState: "connecting",
      connectionError: null,
    });
    const probe = await probeForgeBackend({ fetchImpl: this.fetchImpl });
    if (!probe.online || !probe.capabilities) {
      this.emit({
        ...this.snapshot,
        connectionState: "offline",
        connectionError: probe.error ?? "Local Hermes backend is not reachable.",
      });
      return;
    }
    await this.hydrate(probe.capabilities);
  }

  private async ensureWsConnected(): Promise<boolean> {
    if (this.gateway.connectionState === "open") return true;
    const wsUrl = await this.http.buildWsUrl("/api/ws");
    if (!wsUrl || this.disposed) return false;
    await this.gateway.connect(wsUrl);
    return !this.disposed;
  }

  private async ensureWsSession(profile: AgentProfileId): Promise<string | null> {
    try {
      if (!(await this.ensureWsConnected())) return null;
      const created = await this.gateway.request<{ session_id?: string }>("session.create", {
        profile,
        cwd: this.snapshot.projectPath,
      });
      this.sessionId = created.session_id ?? null;
      return this.sessionId;
    } catch {
      return null;
    }
  }

  async hydrate(capabilities: ForgeCapabilities): Promise<void> {
    const projectPath = capabilities.defaultProjectPath || this.snapshot.projectPath || ".";
    const sprintName = projectPath.split(/[\\/]/).filter(Boolean).pop() ?? "ForgeAI";
    this.emit({
      ...this.snapshot,
      connectionState: "online",
      connectionError: null,
      projectPath,
      sprintName,
      messages:
        this.snapshot.messages.length > 0
          ? this.snapshot.messages
          : [welcomeMessage("manager", projectPath)],
    });

    await this.refresh();
    await this.ensureWsSession(this.snapshot.activeChatAgentId);
  }

  async refresh(): Promise<void> {
    const project = encodeURIComponent(this.snapshot.projectPath);
    const [
      gatesRes,
      decisionsRes,
      headroomRes,
      worktreesRes,
      kanbanRes,
      workspacesRes,
      sessionsRes,
      modelRes,
    ] = await Promise.allSettled([
      this.http.getJson<{ gates: RawGateResponse[] }>(`/api/forge/gates?project=${project}`),
      this.http.getJson<{ decisions: Record<string, unknown>[] }>(
        `/api/forge/decisions?project=${project}`,
      ),
      this.http.getJson<Record<string, unknown>>("/api/forge/headroom/metrics"),
      this.http.getJson<{ worktrees?: Record<string, unknown>[] }>(
        `/api/git/worktrees?path=${project}`,
      ),
      this.http.getJson<{
        tasks?: Record<string, unknown>[];
        columns?: Array<{ name?: string; tasks?: Record<string, unknown>[] }>;
      }>("/api/plugins/kanban/board"),
      this.api.listWorkspaces(false),
      this.http.getJson<{ sessions?: Array<Record<string, unknown>> }>(
        "/api/sessions?limit=30&order=recent",
      ),
      this.api.getModelInfo(),
    ]);

    const gates =
      gatesRes.status === "fulfilled" && Array.isArray(gatesRes.value?.gates)
        ? gatesRes.value.gates.map(mapRawGate)
        : this.snapshot.gates;

    const decisions =
      decisionsRes.status === "fulfilled" && Array.isArray(decisionsRes.value?.decisions)
        ? decisionsRes.value.decisions.map(mapRawDecision)
        : this.snapshot.decisions;

    const headroom: HeadroomMetrics =
      headroomRes.status === "fulfilled"
        ? {
            online: Boolean(headroomRes.value.online),
            requestsTotal: Number(headroomRes.value.requests_total ?? 0),
            compressCalls: Number(headroomRes.value.compress_calls ?? 0),
            tokensBefore: Number(headroomRes.value.tokens_before ?? 0),
            tokensAfter: Number(headroomRes.value.tokens_after ?? 0),
            tokensSaved: Number(headroomRes.value.tokens_saved ?? 0),
            savingsPct: Number(headroomRes.value.savings_pct ?? 0),
          }
        : this.snapshot.headroom;

    const worktrees: readonly WorktreeRecord[] =
      worktreesRes.status === "fulfilled" && Array.isArray(worktreesRes.value.worktrees)
        ? worktreesRes.value.worktrees.map((wt, idx) => {
            const branch = String(wt.branch ?? wt.head ?? `worktree-${idx}`);
            const wtPath = String(wt.path ?? "");
            return {
              id: `live-wt-${idx}`,
              branch,
              path: wtPath,
              agentId: resolveAgentId(branch),
              status: "active",
              testsLabel: wt.bare ? "Bare" : "Active",
              summary: wtPath,
              modifiedFiles: [],
              diffPreview: `Branch: ${branch}\nPath: ${wtPath}`,
            };
          })
        : this.snapshot.worktrees;

    const mapKanbanColumn = (raw: string): KanbanCardSummary["column"] => {
      const col = raw.toLowerCase();
      if (col === "running" || col === "in_progress") return "in_progress";
      if (col === "blocked" || col === "review") return "review";
      if (col === "done" || col === "completed") return "done";
      return "todo";
    };

    const kanbanCards: readonly KanbanCardSummary[] =
      kanbanRes.status === "fulfilled"
        ? (() => {
            const rawBoard = kanbanRes.value ?? {};
            const flatTasks: Array<{ task: Record<string, unknown>; col: string }> = Array.isArray(
              rawBoard.columns,
            )
              ? rawBoard.columns.flatMap((c) =>
                  Array.isArray(c.tasks)
                    ? c.tasks.map((task) => ({ task, col: String(c.name ?? "todo") }))
                    : [],
                )
              : Array.isArray(rawBoard.tasks)
                ? rawBoard.tasks.map((task) => ({
                    task,
                    col: String(task.column ?? task.status ?? "todo"),
                  }))
                : [];
            return flatTasks.map(({ task, col }, idx) => ({
              id: String(task.id ?? `K-${idx + 1}`),
              title: String(task.title ?? "Task"),
              column: mapKanbanColumn(col),
              assignee: resolveAgentId(String(task.assignee ?? "tech_lead")),
              blockedBy: Array.isArray(task.blocked_by) ? task.blocked_by.map(String) : [],
              gateTag: String(task.gate ?? col),
            }));
          })()
        : this.snapshot.kanbanCards;

    const workspaces =
      workspacesRes.status === "fulfilled"
        ? workspacesRes.value.workspaces
        : this.snapshot.workspaces;

    const fetchedThreads: readonly ChatThreadSummary[] =
      sessionsRes.status === "fulfilled" && Array.isArray(sessionsRes.value.sessions)
        ? sessionsRes.value.sessions.map((s) => {
            const profileRaw = String(s.profile ?? "manager");
            const agentId = resolveAgentId(profileRaw);
            const title =
              (typeof s.title === "string" && s.title.trim()) ||
              (typeof s.preview === "string" && s.preview.trim().slice(0, 48)) ||
              `${AGENT_DOT_REGISTRY[agentId].name} Session`;
            return {
              id: String(s.id ?? ""),
              title,
              agentId,
              isSideChat: agentId !== "manager",
              updatedAt: Number(s.last_active ?? s.started_at ?? 0),
              messageCount: Number(s.message_count ?? 0),
              preview: typeof s.preview === "string" ? s.preview : "",
              isActive: Boolean(s.is_active),
            };
          }).filter((t) => t.id.length > 0)
        : this.snapshot.threads;

    // Preserve a newly created active thread before its first turn persists in /api/sessions
    const currentActiveThread = this.snapshot.activeThreadId
      ? this.snapshot.threads.find((t) => t.id === this.snapshot.activeThreadId)
      : undefined;
    const threads: readonly ChatThreadSummary[] =
      currentActiveThread && !fetchedThreads.some((t) => t.id === currentActiveThread.id)
        ? [currentActiveThread, ...fetchedThreads]
        : fetchedThreads;

    const modelLabel =
      modelRes.status === "fulfilled" && modelRes.value.model
        ? modelRes.value.model
        : this.snapshot.modelLabel;
    const providerLabel =
      modelRes.status === "fulfilled" && modelRes.value.provider
        ? modelRes.value.provider
        : this.snapshot.providerLabel;

    const activeGate =
      gates.find((g) => g.status === "awaiting_review" || g.status === "changes_requested") ??
      gates.find((g) => g.status === "in_progress") ??
      gates[0];

    this.emit({
      ...this.snapshot,
      workspaces,
      threads,
      modelLabel,
      providerLabel,
      gates,
      activeGateNumber: activeGate ? activeGate.number : this.snapshot.activeGateNumber,
      decisions,
      worktrees,
      kanbanCards,
      headroom,
    });
  }

  async setProjectPath(rawPath: string): Promise<void> {
    const clean = rawPath.trim();
    if (!clean || clean === this.snapshot.projectPath) return;
    const sprintName = clean.split(/[\\/]/).filter(Boolean).pop() ?? clean;
    const hasWorkspace = this.snapshot.workspaces.some((w) => w.path === clean);
    this.emit({
      ...this.snapshot,
      projectPath: clean,
      sprintName,
      workspaces: hasWorkspace
        ? this.snapshot.workspaces
        : [{ path: clean, label: sprintName, kind: "project", sessionsCount: 0 }, ...this.snapshot.workspaces],
    });
    await this.refresh();
  }

  async selectThread(threadId: string): Promise<void> {
    const thread = this.snapshot.threads.find((t) => t.id === threadId);
    const agentId = thread?.agentId ?? "manager";
    this.sessionId = null;
    this.emit({
      ...this.snapshot,
      activeThreadId: threadId,
      activeChatAgentId: agentId,
      busy: true,
    });

    // Resume stored session on the WS gateway so prompt.submit routes to the live session_id
    try {
      if (await this.ensureWsConnected()) {
        const resumed = await this.gateway.request<{ session_id?: string }>("session.resume", {
          session_id: threadId,
          profile: agentId,
        });
        this.sessionId = resumed.session_id ?? null;
      }
    } catch {
      this.sessionId = null;
    }

    try {
      const res = await this.http.getJson<{
        messages?: Array<{ role?: string; content?: string | null; timestamp?: number }>;
      }>(`/api/sessions/${encodeURIComponent(threadId)}/messages?limit=200&order=oldest`);

      const mapped: ChatMessage[] = (res.messages ?? [])
        .filter((m) => (m.role === "user" || m.role === "assistant") && Boolean(m.content))
        .map((m, idx) => ({
          id: `${threadId}-m-${idx}`,
          role: m.role === "user" ? "human" : "manager",
          agentId: m.role === "user" ? undefined : agentId,
          text: String(m.content ?? ""),
          timestamp: m.timestamp
            ? new Date(m.timestamp * 1000).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              })
            : nowClock(),
        }));

      this.emit({
        ...this.snapshot,
        busy: false,
        messages: mapped.length > 0 ? mapped : [welcomeMessage(agentId, this.snapshot.projectPath)],
      });
    } catch {
      this.emit({
        ...this.snapshot,
        busy: false,
        messages: [welcomeMessage(agentId, this.snapshot.projectPath)],
      });
    }
  }

  async createThread(agentId: AgentProfileId, title?: string): Promise<void> {
    const meta = AGENT_DOT_REGISTRY[agentId];
    const createdSessionId = await this.ensureWsSession(agentId);
    const threadId = createdSessionId ?? `local-${agentId}-${Date.now()}`;
    const newThread: ChatThreadSummary = {
      id: threadId,
      title: title?.trim() || (agentId === "manager" ? `${this.snapshot.sprintName} Sprint` : `${meta.name} Side Chat`),
      agentId,
      isSideChat: agentId !== "manager",
      updatedAt: Math.floor(Date.now() / 1000),
      messageCount: 0,
      preview: "",
      isActive: true,
    };
    const withoutDup = this.snapshot.threads.filter((t) => t.id !== threadId);
    this.emit({
      ...this.snapshot,
      activeThreadId: threadId,
      activeChatAgentId: agentId,
      threads: [newThread, ...withoutDup],
      messages: [welcomeMessage(agentId, this.snapshot.projectPath)],
    });
  }

  async deleteThread(threadId: string): Promise<void> {
    try {
      await this.http.deleteJson(`/api/sessions/${encodeURIComponent(threadId)}`);
    } catch {
      // Remove locally even if thread was not yet persisted on disk
    }
    const remaining = this.snapshot.threads.filter((t) => t.id !== threadId);
    const deletingActive = this.snapshot.activeThreadId === threadId;
    this.emit({
      ...this.snapshot,
      threads: remaining,
      activeThreadId: deletingActive ? null : this.snapshot.activeThreadId,
      activeChatAgentId: deletingActive ? "manager" : this.snapshot.activeChatAgentId,
      messages: deletingActive
        ? [welcomeMessage("manager", this.snapshot.projectPath)]
        : this.snapshot.messages,
    });
  }

  async sendMessage(rawText: string): Promise<void> {
    const text = rawText.trim();
    if (!text) return;
    const activeAgent = this.snapshot.activeChatAgentId;
    this.msgCounter += 1;
    this.emit({
      ...this.snapshot,
      busy: true,
      agents: {
        ...this.snapshot.agents,
        [activeAgent]: {
          ...this.snapshot.agents[activeAgent],
          state: "thinking",
          statusLabel: "Thinking...",
        },
      },
      messages: [
        ...this.snapshot.messages,
        { id: `live-h-${this.msgCounter}`, role: "human", text, timestamp: nowClock() },
      ],
    });

    try {
      if (!this.sessionId || this.gateway.connectionState !== "open") {
        await this.ensureWsSession(activeAgent);
      }
      if (this.sessionId) {
        await this.gateway.request("prompt.submit", {
          session_id: this.sessionId,
          text,
        });
        return;
      }

      const recall = await this.recallDecisions(text);
      const top = recall.results[0];
      this.msgCounter += 1;
      this.emit({
        ...this.snapshot,
        busy: false,
        agents: {
          ...this.snapshot.agents,
          [activeAgent]: {
            ...this.snapshot.agents[activeAgent],
            state: "working",
            statusLabel: "Online",
          },
        },
        messages: [
          ...this.snapshot.messages,
          {
            id: `live-m-${this.msgCounter}`,
            role: "manager",
            agentId: activeAgent,
            text: top
              ? `Found ${top.decision_id} (${top.title}): ${top.rationale}`
              : "Gateway WebSocket session is offline — start `hermes gateway start` to stream live turns.",
            timestamp: nowClock(),
            cards: top
              ? [{ kind: "decision_chip", decisionId: top.decision_id, title: top.title }]
              : undefined,
          },
        ],
      });
    } catch (err) {
      this.msgCounter += 1;
      this.emit({
        ...this.snapshot,
        busy: false,
        agents: {
          ...this.snapshot.agents,
          [activeAgent]: {
            ...this.snapshot.agents[activeAgent],
            state: "error",
            statusLabel: "WS Error",
          },
        },
        messages: [
          ...this.snapshot.messages,
          {
            id: `live-err-${this.msgCounter}`,
            role: "manager",
            agentId: activeAgent,
            text: `Could not deliver message to local Hermes gateway (${err instanceof Error ? err.message : "unknown error"}).`,
            timestamp: nowClock(),
          },
        ],
      });
    }
  }

  async reviewGate(
    gateNumber: GateNumber,
    action: "approve" | "request_changes",
    feedback = "",
  ): Promise<void> {
    const gate = this.snapshot.gates.find((g) => g.number === gateNumber);
    const res = await this.http.postJson<{ gates: RawGateResponse[] }>(
      `/api/forge/gates/${gateNumber}/review`,
      {
        project: this.snapshot.projectPath,
        action,
        feedback,
        decision_ids: gate?.decisionIds ?? [],
      },
    );
    const updatedGates = res.gates.map(mapRawGate);
    this.emit({ ...this.snapshot, gates: updatedGates });

    const promptText =
      action === "approve"
        ? `APPROVE Phase Gate ${gateNumber}${feedback.trim() ? ` — ${feedback.trim()}` : ""}`
        : `REQUEST CHANGES on Phase Gate ${gateNumber}: ${feedback.trim()}`;
    if (this.sessionId) {
      await this.sendMessage(promptText);
    }
  }

  async recallDecisions(query: string): Promise<DecisionRecallResult> {
    const res = await this.http.postJson<{
      source: "hindsight" | "local";
      query: string;
      results: Record<string, unknown>[];
    }>("/api/forge/decisions/recall", {
      project: this.snapshot.projectPath,
      query,
      limit: 5,
    });
    return {
      source: res.source,
      query: res.query,
      results: (res.results ?? []).map(mapRawDecision),
    };
  }

  async peekAgent(agentId: AgentProfileId): Promise<AgentPeekData> {
    const status = this.snapshot.agents[agentId];
    const [soulRes, permRes] = await Promise.allSettled([
      this.http.getJson<{ content?: string }>(`/api/profiles/${encodeURIComponent(agentId)}/soul`),
      this.http.getJson<{
        permissions?: AgentPermissionRule[];
        rules?: AgentPermissionRule[];
      }>(`/api/profiles/${encodeURIComponent(agentId)}/permissions`),
    ]);
    const soulText = soulRes.status === "fulfilled" ? String(soulRes.value.content ?? "") : "";
    const soulLines = soulText
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.startsWith("- "))
      .slice(0, 6)
      .map((l) => l.replace(/^-\s*/, ""));

    const permissions =
      permRes.status === "fulfilled"
        ? (permRes.value.permissions ?? permRes.value.rules ?? [])
        : [];

    const worktree = this.snapshot.worktrees.find((w) => w.agentId === agentId);
    const activeCard = this.snapshot.kanbanCards.find((c) => c.assignee === agentId);

    return {
      agentId,
      state: status.state,
      statusLabel: status.statusLabel,
      worktree,
      activeCard,
      terminalLogs: worktree
        ? [`Active worktree: ${worktree.path} (${worktree.branch})`]
        : ["Connected to local Hermes profile — awaiting next dispatch."],
      soulOwns: soulLines.length > 0 ? soulLines : ["Loaded from local Hermes profile."],
      soulBoundaries: [
        "Start a Side Chat for focused specialist Q&A, or route sprint changes via Engineering Manager.",
      ],
      permissions,
    };
  }

  dispose(): void {
    this.disposed = true;
    for (const unsub of this.unsubs) {
      unsub();
    }
    this.unsubs.length = 0;
    this.listeners.clear();
    this.gateway.close();
  }
}
