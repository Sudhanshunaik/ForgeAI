import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AGENT_PROFILE_IDS, type AgentProfileId } from "@/dots";
import type {
  AgentStatusRecord,
  StudioApiClient,
  StudioDataAdapter,
  StudioSnapshot,
} from "@/data";
import App from "./App";

function createTestAgents(): Record<(typeof AGENT_PROFILE_IDS)[number], AgentStatusRecord> {
  return Object.fromEntries(
    AGENT_PROFILE_IDS.map((id) => [
      id,
      {
        agentId: id,
        state: id === "manager" ? "working" : id === "frontend" ? "awaiting_gate" : "idle",
        statusLabel: id === "manager" ? "Online" : id === "frontend" ? "Gate 3" : "Standby",
      },
    ]),
  ) as Record<(typeof AGENT_PROFILE_IDS)[number], AgentStatusRecord>;
}

function createTestAdapter(overrides?: Partial<StudioSnapshot>): {
  adapter: StudioDataAdapter;
  setSnapshot: (next: StudioSnapshot) => void;
} {
  let snapshot: StudioSnapshot = {
    connectionState: "online",
    connectionError: null,
    projectPath: "/repo/forgeai",
    workspaces: [
      { path: "/repo/forgeai", label: "forgeai", kind: "default", sessionsCount: 3 },
      { path: "/repo/payments", label: "payments", kind: "repo", sessionsCount: 1 },
    ],
    sprintName: "forgeai",
    modelLabel: "deepseek-v4-flash",
    providerLabel: "local",
    activeThreadId: "t-1",
    activeChatAgentId: "manager",
    threads: [
      {
        id: "t-1",
        title: "Team Invite Sprint",
        agentId: "manager",
        isSideChat: false,
        updatedAt: 1000,
        messageCount: 2,
        preview: "Gate 3 ready",
        isActive: true,
      },
      {
        id: "t-2",
        title: "Auth RFC Recon",
        agentId: "researcher",
        isSideChat: true,
        updatedAt: 950,
        messageCount: 1,
        preview: "Checked OAuth spec",
        isActive: false,
      },
    ],
    agents: createTestAgents(),
    messages: [
      {
        id: "m-1",
        role: "manager",
        agentId: "manager",
        text: "Phase Gate 3 is ready for review.",
        timestamp: "12:00",
        cards: [
          { kind: "decision_chip", decisionId: "DECISION-104", title: "SHA-256 Token Hashing" },
          { kind: "phase_gate", gateNumber: 3 },
        ],
      },
    ],
    gates: [
      {
        number: 3,
        id: "gate-3",
        name: "Visual & UX Inspection",
        ownerAgent: "frontend",
        status: "awaiting_review",
        summary: "Verify responsive layout",
        artifacts: [{ id: "a1", label: "gate3.md", kind: "markdown", content: "# Visual Check" }],
        decisionIds: ["DECISION-104"],
        updatedAt: null,
        feedbackHistory: [],
      },
    ],
    activeGateNumber: 3,
    decisions: [
      {
        decision_id: "DECISION-104",
        timestamp: "2026-12-26T00:00:00Z",
        agent: "System Architect",
        agentId: "architect",
        phase_gate: "Gate 1",
        title: "SHA-256 Token Hashing",
        context: { problem: "Store invite tokens safely", scale_target: "100k invites" },
        options_considered: [{ option: "SHA-256 in Postgres", pros: ["Simple"], cons: ["None"] }],
        chosen_option: "SHA-256 in Postgres",
        rationale: "Zero Redis ops overhead",
        blast_radius: { components_affected: ["auth"], reversibility: "Easy" },
        human_review_status: { status: "APPROVED" },
      },
    ],
    worktrees: [
      {
        id: "wt-1",
        branch: "feat/backend-invites",
        path: "/repo/wt-be",
        agentId: "backend",
        status: "passing",
        testsLabel: "12/12 PASS",
        summary: "Backend API worktree",
        modifiedFiles: ["src/api.ts"],
        diffPreview: "+export const ok = true;",
      },
    ],
    kanbanCards: [
      {
        id: "K-104",
        title: "Build Invite UI",
        column: "review",
        assignee: "frontend",
        blockedBy: [],
        gateTag: "Gate 3",
      },
    ],
    headroom: {
      online: true,
      requestsTotal: 20,
      compressCalls: 12,
      tokensBefore: 10000,
      tokensAfter: 5900,
      tokensSaved: 4100,
      savingsPct: 41,
    },
    busy: false,
    ...overrides,
  };

  const listeners = new Set<() => void>();
  const emit = () => {
    for (const l of listeners) l();
  };

  const adapter: StudioDataAdapter = {
    getSnapshot: () => snapshot,
    subscribe: (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    reconnect: vi.fn(async () => {
      snapshot = { ...snapshot, connectionState: "online", connectionError: null };
      emit();
    }),
    refresh: vi.fn(async () => {}),
    setProjectPath: vi.fn(async (path: string) => {
      const sprintName = path.split("/").filter(Boolean).pop() ?? path;
      snapshot = { ...snapshot, projectPath: path, sprintName };
      emit();
    }),
    selectThread: vi.fn(async (id: string) => {
      const found = snapshot.threads.find((t) => t.id === id);
      snapshot = {
        ...snapshot,
        activeThreadId: id,
        activeChatAgentId: found?.agentId ?? "manager",
      };
      emit();
    }),
    createThread: vi.fn(async (agentId) => {
      const id = `new-${agentId}`;
      snapshot = {
        ...snapshot,
        activeThreadId: id,
        activeChatAgentId: agentId,
        threads: [
          {
            id,
            title: `${agentId} thread`,
            agentId,
            isSideChat: agentId !== "manager",
            updatedAt: 2000,
            messageCount: 0,
            preview: "",
            isActive: true,
          },
          ...snapshot.threads,
        ],
      };
      emit();
    }),
    deleteThread: vi.fn(async (id: string) => {
      snapshot = { ...snapshot, threads: snapshot.threads.filter((t) => t.id !== id) };
      emit();
    }),
    sendMessage: vi.fn(async (text: string) => {
      snapshot = {
        ...snapshot,
        messages: [
          ...snapshot.messages,
          { id: `h-${snapshot.messages.length}`, role: "human", text, timestamp: "12:01" },
        ],
      };
      emit();
    }),
    reviewGate: vi.fn(async () => {}),
    recallDecisions: vi.fn(async (query: string) => ({
      source: "local" as const,
      query,
      results: snapshot.decisions,
    })),
    peekAgent: vi.fn(async (agentId: AgentProfileId) => ({
      agentId,
      state: snapshot.agents[agentId].state,
      statusLabel: snapshot.agents[agentId].statusLabel,
      worktree: snapshot.worktrees.find((w) => w.agentId === agentId),
      terminalLogs: ["Running tests..."],
      soulOwns: ["Owns backend endpoints"],
      soulBoundaries: ["Never touches UI"],
      permissions: [{ action: "shell", resource: "pytest", effect: "allow" as const }],
    })),
    dispose: vi.fn(),
  };

  return {
    adapter,
    setSnapshot: (next) => {
      snapshot = next;
      emit();
    },
  };
}

function createMockApi(): StudioApiClient {
  return {
    listWorkspaces: vi.fn().mockResolvedValue({ defaultCwd: "/repo/forgeai", workspaces: [] }),
    listDirectory: vi.fn(async (path: string) =>
      path.endsWith("/src")
        ? { entries: [{ name: "index.ts", path: `${path}/index.ts`, isDirectory: false }] }
        : {
            entries: [
              { name: "src", path: `${path}/src`, isDirectory: true },
              { name: "README.md", path: `${path}/README.md`, isDirectory: false },
            ],
          },
    ),
    readTextFile: vi.fn().mockResolvedValue({
      path: "/repo/forgeai/README.md",
      text: "# ForgeAI\nLocal sovereign engineering team",
      language: "markdown",
      mimeType: "text/markdown",
      byteSize: 42,
      binary: false,
      truncated: false,
    }),
    getGitStatus: vi.fn().mockResolvedValue({
      branch: "main",
      clean: false,
      staged: 0,
      modified: 1,
      untracked: 0,
    }),
    listGitBranches: vi.fn().mockResolvedValue(["main", "feat/backend-invites"]),
    listGitReviewFiles: vi.fn().mockResolvedValue([{ path: "src/api.ts", status: "M" }]),
    getGitReviewDiff: vi.fn().mockResolvedValue("@@ -1 +1 @@\n-old\n+new"),
    addGitWorktree: vi.fn().mockResolvedValue(undefined),
    removeGitWorktree: vi.fn().mockResolvedValue(undefined),

    listProfiles: vi.fn().mockResolvedValue([
      {
        name: "backend",
        path: "~/.hermes/profiles/backend",
        isDefault: false,
        model: "deepseek-flash",
        provider: "local",
        skillCount: 3,
        gatewayRunning: true,
        description: "Backend specialist",
      },
    ]),
    getProfileSoul: vi.fn().mockResolvedValue({ content: "# Backend SOUL\n- APIs", exists: true }),
    updateProfileSoul: vi.fn().mockResolvedValue(undefined),
    getProfilePermissions: vi.fn().mockResolvedValue([{ action: "shell", resource: "pytest*", effect: "allow" }]),
    updateProfilePermissions: vi.fn().mockResolvedValue(undefined),
    updateProfileModel: vi.fn().mockResolvedValue(undefined),
    updateProfileDescription: vi.fn().mockResolvedValue(undefined),

    listPluginsHub: vi.fn().mockResolvedValue([
      {
        name: "kanban",
        version: "1.2.0",
        description: "Multi-agent Kanban board",
        source: "builtin",
        runtimeStatus: "enabled",
        canRemove: false,
        authRequired: false,
        path: "plugins/kanban",
      },
    ]),
    listPluginCatalog: vi.fn().mockResolvedValue([
      {
        name: "linear-sync",
        description: "Sync Kanban with Linear",
        repo: "https://github.com/forgeai/linear-sync",
        tier: "official",
        maintainer: "ForgeAI",
        installed: false,
        capabilitySummary: "Tools · Hooks",
      },
    ]),
    enablePlugin: vi.fn().mockResolvedValue(undefined),
    disablePlugin: vi.fn().mockResolvedValue(undefined),
    installPlugin: vi.fn().mockResolvedValue(undefined),
    removePlugin: vi.fn().mockResolvedValue(undefined),

    listSkills: vi.fn().mockResolvedValue([
      { name: "tdd-workflow", description: "Test-first engineering", category: "software-development", enabled: true },
    ]),
    toggleSkill: vi.fn().mockResolvedValue(undefined),
    getSkillContent: vi.fn().mockResolvedValue({ name: "tdd-workflow", content: "# TDD", path: "skills/tdd/SKILL.md" }),
    updateSkillContent: vi.fn().mockResolvedValue(undefined),

    listMcpServers: vi.fn().mockResolvedValue([
      { name: "github", transport: "http", url: "https://mcp.github.local", command: null, enabled: true, toolsCount: 14 },
    ]),
    listMcpCatalog: vi.fn().mockResolvedValue([
      { name: "postgres", description: "SQL inspection", transport: "stdio", authType: "none", installed: false, enabled: false },
    ]),
    setMcpServerEnabled: vi.fn().mockResolvedValue(undefined),
    testMcpServer: vi.fn().mockResolvedValue({ ok: true, toolsCount: 14 }),
    addMcpServer: vi.fn().mockResolvedValue(undefined),
    installMcpCatalog: vi.fn().mockResolvedValue(undefined),
    removeMcpServer: vi.fn().mockResolvedValue(undefined),

    listToolsets: vi.fn().mockResolvedValue([
      { name: "terminal", label: "Terminal", description: "Run local shell commands", platform: "linux", enabled: true, configured: true, tools: ["bash", "exec"] },
    ]),
    toggleToolset: vi.fn().mockResolvedValue(undefined),

    listCronJobs: vi.fn().mockResolvedValue([
      {
        id: "cron-1",
        name: "Nightly Security Audit",
        profile: "security",
        prompt: "Scan dependencies",
        scheduleDisplay: "0 2 * * *",
        enabled: true,
        lastStatus: "ok",
        lastError: null,
        lastRunAt: null,
        nextRunAt: null,
      },
    ]),
    listCronBlueprints: vi.fn().mockResolvedValue([]),
    createCronJob: vi.fn().mockResolvedValue(undefined),
    pauseCronJob: vi.fn().mockResolvedValue(undefined),
    resumeCronJob: vi.fn().mockResolvedValue(undefined),
    triggerCronJob: vi.fn().mockResolvedValue(undefined),
    deleteCronJob: vi.fn().mockResolvedValue(undefined),

    listWebhooks: vi.fn().mockResolvedValue({
      enabled: true,
      baseUrl: "http://127.0.0.1:9119/webhooks",
      routes: [
        { name: "github-pr", description: "PR review", events: ["pull_request"], url: "http://127.0.0.1:9119/webhooks/github-pr", enabled: true, secretSet: true },
      ],
    }),
    enableWebhooks: vi.fn().mockResolvedValue(undefined),
    createWebhook: vi.fn().mockResolvedValue(undefined),
    toggleWebhook: vi.fn().mockResolvedValue(undefined),
    deleteWebhook: vi.fn().mockResolvedValue(undefined),

    listChannels: vi.fn().mockResolvedValue([
      { id: "telegram", name: "Telegram", description: "Bot gateway", enabled: true, configured: true, state: "connected", errorMessage: null },
    ]),
    toggleChannel: vi.fn().mockResolvedValue(undefined),
    testChannel: vi.fn().mockResolvedValue({ ok: true, message: "Telegram reachable" }),

    getModelInfo: vi.fn().mockResolvedValue({
      model: "deepseek-v4-flash",
      provider: "local",
      contextLength: 128000,
      supportsTools: true,
      supportsVision: false,
      supportsReasoning: true,
    }),
    getModelOptions: vi.fn().mockResolvedValue([
      { id: "local", label: "Local Ollama", configured: true, models: ["deepseek-v4-flash", "deepseek-flash"] },
    ]),
    setMainModel: vi.fn().mockResolvedValue(undefined),
    getLocalModelHardware: vi.fn().mockResolvedValue({
      available: true,
      gpuName: "RTX 4090",
      vramTotalGb: 24,
      vramUsedGb: 10,
      ramTotalGb: 64,
      runtimeRunning: true,
      activeModel: "deepseek-v4-flash",
    }),
    listEnvVars: vi.fn().mockResolvedValue([
      { key: "OPENROUTER_API_KEY", isSet: true, redactedValue: "sk-***", description: "OpenRouter key", category: "Providers", isPassword: true },
    ]),
    setEnvVar: vi.fn().mockResolvedValue(undefined),
    deleteEnvVar: vi.fn().mockResolvedValue(undefined),
    getMemoryStatus: vi.fn().mockResolvedValue({
      active: "hindsight",
      providers: [
        { name: "hindsight", description: "Semantic memory", available: true, configured: true, status: "ready" },
        { name: "builtin", description: "Local markdown", available: true, configured: true, status: "ready" },
      ],
    }),
    setMemoryProvider: vi.fn().mockResolvedValue(undefined),
    getGatewayStatus: vi.fn().mockResolvedValue({
      running: true,
      state: "running",
      version: "1.4.0",
      activeSessions: 2,
      configPath: "~/.hermes/config.yaml",
      hermesHome: "~/.hermes",
    }),
    getSystemStats: vi.fn().mockResolvedValue({
      os: "Linux",
      arch: "x86_64",
      hostname: "forge-box",
      pythonVersion: "3.12",
      cpuPercent: 18,
      memoryPercent: 44,
      memoryUsedGb: 14.2,
      memoryTotalGb: 32,
      diskPercent: 52,
    }),
    gatewayAction: vi.fn().mockResolvedValue(undefined),
    runOpsCheck: vi.fn().mockResolvedValue({ ok: true, message: "Doctor passed" }),
    getRawConfig: vi.fn().mockResolvedValue({ yaml: "model: deepseek-v4-flash\n", path: "~/.hermes/config.yaml" }),
    saveRawConfig: vi.fn().mockResolvedValue(undefined),
  };
}

describe("ForgeAI Studio Full Multi-Section Agent OS", () => {
  it("navigates across all 6 live sections (Chats, Agents, Projects, Plugins, Automations, Settings) with zero Demo Mode", async () => {
    window.location.hash = "#/chats";
    const user = userEvent.setup();
    const { adapter } = createTestAdapter();
    const api = createMockApi();

    render(<App adapterOverride={adapter} apiOverride={api} disableProbe />);

    // Zero Demo/Portfolio artifacts remain
    expect(screen.queryByRole("button", { name: /^Demo$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Portfolio/i })).not.toBeInTheDocument();

    // 1. Chats tab: Threads & Muse-style Side Chats + Decision jump + Live Peek
    expect(screen.getByText(/Headroom -41% tokens/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Toggle threads and side chats/i }));
    expect(screen.getByText("Main Sprints (Manager)")).toBeInTheDocument();
    expect(screen.getByText("Side Chats (Specialists)")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Side Chat$/i }));
    const picker = screen.getByRole("region", { name: /Pick specialist for Side Chat/i });
    await user.click(within(picker).getByRole("button", { name: /Researcher/i }));
    expect(adapter.createThread).toHaveBeenCalledWith("researcher", undefined);

    await user.click(screen.getByRole("button", { name: /Why\? DECISION-104:/i }));
    expect(screen.getAllByText(/SHA-256 Token Hashing/i).length).toBeGreaterThan(0);

    // 2. Agents / Dots tab: 13 Plush Dots + SOUL.md save
    const rail = screen.getByRole("complementary", { name: /ForgeAI Navigation Rail/i });
    await user.click(within(rail).getByRole("button", { name: /Agents/i }));
    expect(await screen.findByText(/Agents \/ Dots \(13\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Backend Engineer/i }));
    const soulBox = await screen.findByLabelText(/SOUL\.md content/i);
    await user.type(soulBox, "\n- Enforce strict schemas");
    await user.click(screen.getByRole("button", { name: /Save SOUL\.md/i }));
    expect(api.updateProfileSoul).toHaveBeenCalledWith("backend", expect.stringContaining("Enforce strict schemas"));

    // 3. Projects / Files tab: File viewer + Git & Worktrees diff
    await user.click(within(rail).getByRole("button", { name: /Projects/i }));
    await user.click(await screen.findByRole("button", { name: /README\.md/i }));
    expect(await screen.findByText(/Local sovereign engineering team/i)).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Git & Worktrees/i }));
    expect(await screen.findByText(/feat\/backend-invites/i)).toBeInTheDocument();

    // 4. Plugins / Extensions tab: Option A sub-tabs (Plugins | Skills | MCP | Tools)
    await user.click(within(rail).getByRole("button", { name: /Plugins/i }));
    expect(await screen.findByText("kanban")).toBeInTheDocument();
    await user.click(screen.getByRole("switch", { name: /Toggle plugin kanban/i }));
    expect(api.disablePlugin).toHaveBeenCalledWith("kanban");

    await user.click(screen.getByRole("tab", { name: /Skills/i }));
    expect(await screen.findByText("tdd-workflow")).toBeInTheDocument();
    await user.click(screen.getByRole("switch", { name: /Toggle skill tdd-workflow/i }));
    expect(api.toggleSkill).toHaveBeenCalledWith("tdd-workflow", false);

    await user.click(screen.getByRole("tab", { name: /MCP/i }));
    expect(await screen.findByText("github")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Test$/i }));
    expect(await screen.findByText(/14 tools discovered/i)).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Tools/i }));
    expect(await screen.findByText("Terminal")).toBeInTheDocument();

    // 5. Automations tab: Schedules | Webhooks | Channels
    await user.click(within(rail).getByRole("button", { name: /Automations/i }));
    expect(await screen.findByText("Nightly Security Audit")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Run now/i }));
    expect(api.triggerCronJob).toHaveBeenCalledWith("cron-1", "security");

    await user.click(screen.getByRole("tab", { name: /Webhooks/i }));
    expect(await screen.findByText("github-pr")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Channels/i }));
    expect(await screen.findByText("Telegram")).toBeInTheDocument();

    // 6. Settings tab: Models | Keys | Memory & Headroom | System & Config
    await user.click(within(rail).getByRole("button", { name: /Settings/i }));
    expect(await screen.findByText(/RTX 4090/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Providers & Keys/i }));
    expect(await screen.findByText("OPENROUTER_API_KEY")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Memory & Headroom/i }));
    expect(await screen.findByText(/Headroom Context Compression/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /System & Config/i }));
    expect(await screen.findByText(/Hermes Gateway Daemon/i)).toBeInTheDocument();
  });

  it("displays the Backend Offline banner with retry action when Hermes is unreachable", async () => {
    window.location.hash = "#/chats";
    const user = userEvent.setup();
    const { adapter } = createTestAdapter({
      connectionState: "offline",
      connectionError: "Connection refused on 127.0.0.1:9119",
    });
    const api = createMockApi();

    render(<App adapterOverride={adapter} apiOverride={api} disableProbe />);
    expect(screen.getByText(/Local Hermes backend offline/i)).toBeInTheDocument();
    expect(screen.getByText(/hermes web --no-open/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Retry/i }));
    expect(adapter.reconnect).toHaveBeenCalled();
  });

  it("supports project switching, rail collapse, Live Peek side-chat jump, and CRUD forms across tabs", async () => {
    window.location.hash = "#/chats";
    const user = userEvent.setup();
    const { adapter } = createTestAdapter();
    const api = createMockApi();

    render(<App adapterOverride={adapter} apiOverride={api} disableProbe />);

    // TopBar global project switcher
    await user.click(screen.getByRole("button", { name: /forgeai/i }));
    await user.click(screen.getByRole("option", { name: /payments/i }));
    expect(adapter.setProjectPath).toHaveBeenCalledWith("/repo/payments");

    // Expand rail + open Model pill shortcut -> Settings -> Models
    await user.click(screen.getByRole("button", { name: /Expand navigation rail/i }));
    await user.click(screen.getByRole("button", { name: /deepseek-v4-flash/i }));
    expect(await screen.findByText(/Active Primary Model/i)).toBeInTheDocument();

    // Settings: save key, switch memory, trigger gateway restart & doctor
    await user.click(screen.getByRole("button", { name: /Providers & Keys/i }));
    await user.type(screen.getByLabelText(/Environment key name/i), "DEMO_KEY");
    await user.type(screen.getByLabelText(/Environment key value/i), "secret");
    await user.click(screen.getByRole("button", { name: /Save Key/i }));
    expect(api.setEnvVar).toHaveBeenCalledWith("DEMO_KEY", "secret");

    await user.click(screen.getByRole("button", { name: /Memory & Headroom/i }));
    await user.click(screen.getByRole("button", { name: /^Activate$/i }));
    expect(api.setMemoryProvider).toHaveBeenCalledWith("builtin");

    await user.click(screen.getByRole("button", { name: /System & Config/i }));
    await user.click(screen.getByRole("button", { name: /^Restart$/i }));
    expect(api.gatewayAction).toHaveBeenCalledWith("restart");
    await user.click(screen.getByRole("button", { name: /Run Doctor/i }));
    expect(api.runOpsCheck).toHaveBeenCalledWith("doctor");

    // Automations: create cron schedule & webhook
    const rail = screen.getByRole("complementary", { name: /ForgeAI Navigation Rail/i });
    await user.click(within(rail).getByRole("button", { name: /Automations/i }));
    await user.click(await screen.findByRole("button", { name: /New Trigger/i }));
    await user.type(screen.getByLabelText(/Schedule name/i), "Daily Digest");
    await user.type(screen.getByLabelText(/Schedule prompt/i), "Summarize PRs");
    await user.click(screen.getByRole("button", { name: /Create Schedule/i }));
    expect(api.createCronJob).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Daily Digest", prompt: "Summarize PRs" }),
    );

    await user.click(screen.getByRole("tab", { name: /Webhooks/i }));
    await user.click(screen.getByRole("button", { name: /New Webhook/i }));
    await user.type(screen.getByLabelText(/Webhook route name/i), "ci-hook");
    await user.click(screen.getByRole("button", { name: /^Create$/i }));
    expect(api.createWebhook).toHaveBeenCalledWith(expect.objectContaining({ name: "ci-hook" }));

    // Agents: IAM add + save & Model/Role save
    await user.click(within(rail).getByRole("button", { name: /Agents/i }));
    await screen.findByText(/Agents \/ Dots \(13\)/i);
    await user.click(screen.getByRole("tab", { name: /Model & Role/i }));
    await user.type(screen.getByLabelText(/Assigned Model/i), "deepseek-v4-flash");
    await user.click(screen.getByRole("button", { name: /Save Model & Role/i }));
    expect(api.updateProfileModel).toHaveBeenCalled();

    await user.click(screen.getByRole("tab", { name: /IAM/i }));
    await user.click(screen.getByRole("button", { name: /^Add$/i }));
    await user.click(screen.getByRole("button", { name: /Save IAM/i }));
    expect(api.updateProfilePermissions).toHaveBeenCalled();

    // Plugins: SKILL.md editor & Add MCP Server
    await user.click(within(rail).getByRole("button", { name: /Plugins/i }));
    await user.click(await screen.findByRole("tab", { name: /Skills/i }));
    await user.click(await screen.findByRole("button", { name: /^Edit$/i }));
    expect(await screen.findByLabelText(/SKILL\.md content/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Save$/i }));
    expect(api.updateSkillContent).toHaveBeenCalled();

    await user.click(screen.getByRole("tab", { name: /MCP/i }));
    await user.click(screen.getByRole("button", { name: /Add MCP Server/i }));
    await user.type(screen.getByLabelText(/MCP server name/i), "linear");
    await user.type(screen.getByLabelText(/MCP endpoint or command/i), "https://mcp.linear.app");
    await user.click(screen.getByRole("button", { name: /^Save$/i }));
    expect(api.addMcpServer).toHaveBeenCalledWith({ name: "linear", url: "https://mcp.linear.app" });
  });

  it("exercises Chats Right Inspector tabs, Gate review, Live Peek modal, Fleet drawer, and Git worktree actions", async () => {
    window.location.hash = "#/chats";
    const user = userEvent.setup();
    const { adapter } = createTestAdapter();
    const api = createMockApi();

    render(<App adapterOverride={adapter} apiOverride={api} disableProbe />);

    // Send a message to Engineering Manager
    const composer = screen.getByLabelText(/Message Engineering Manager/i);
    await user.type(composer, "Run phase gate checks{Enter}");
    expect(adapter.sendMessage).toHaveBeenCalledWith("Run phase gate checks");

    // Request changes & approve Gate 3 from inline card
    await user.click(screen.getByRole("button", { name: /Request Changes/i }));
    await user.type(screen.getByLabelText(/Feedback for Phase Gate 3/i), "Tighten spacing");
    await user.click(screen.getByRole("button", { name: /Send to Team/i }));
    expect(adapter.reviewGate).toHaveBeenCalledWith(3, "request_changes", "Tighten spacing");

    await user.click(screen.getAllByRole("button", { name: /Approve Gate 3/i })[0]!);
    expect(adapter.reviewGate).toHaveBeenCalledWith(3, "approve", undefined);

    // Switch through Swarm Graph, Kanban, and Decisions search in Right Canvas
    await user.click(screen.getAllByRole("tab", { name: /Swarm Graph/i })[0]!);
    expect(screen.getAllByText(/Live Sovereign Topology/i)[0]).toBeInTheDocument();

    await user.click(screen.getAllByRole("tab", { name: /Kanban/i })[0]!);
    expect(screen.getAllByText(/K-104/i)[0]).toBeInTheDocument();

    await user.click(screen.getAllByRole("tab", { name: /Decisions/i })[0]!);
    const search = screen.getAllByLabelText(/Search Decision Journal/i)[0]!;
    await user.type(search, "SHA-256{Enter}");
    expect(adapter.recallDecisions).toHaveBeenCalled();

    // Open Gate 0-5 worktree tray in Gate Inspector
    await user.click(screen.getAllByRole("tab", { name: /Gate Inspector/i })[0]!);
    const tray = screen.getAllByRole("button", { name: /1 active worktrees · Gate 0–5/i })[0]!;
    await user.click(tray);
    expect(screen.getAllByRole("group", { name: /Phase Gate selector/i })[0]).toBeInTheDocument();

    // Open Fleet drawer, peek Backend Engineer, switch Peek tabs, then jump to Side Chat
    await user.click(screen.getByRole("button", { name: /Open Agent Fleet \(13\)/i }));
    expect(screen.getByText(/Agent Fleet \(13\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Close fleet drawer/i }));

    await user.click(screen.getAllByRole("button", { name: /Peek Backend Engineer/i })[0]!);
    const dialogs = screen.getAllByRole("dialog");
    const dialog = dialogs[dialogs.length - 1]!;
    await user.click(within(dialog).getByRole("tab", { name: /Live Logs/i }));
    await user.click(within(dialog).getByRole("tab", { name: /SOUL Rules/i }));
    await user.click(within(dialog).getByRole("tab", { name: /IAM Policy/i }));
    await user.click(within(dialog).getByRole("button", { name: /Start Side Chat/i }));
    expect(adapter.createThread).toHaveBeenCalledWith("backend", undefined);

    // Projects tab: expand directory + create and remove Git worktree
    const rail = screen.getByRole("complementary", { name: /ForgeAI Navigation Rail/i });
    await user.click(within(rail).getByRole("button", { name: /Projects/i }));
    await user.click(await screen.findByRole("button", { name: /^src$/i }));
    expect(api.listDirectory).toHaveBeenCalledWith("/repo/forgeai/src");

    await user.click(screen.getByRole("tab", { name: /Git & Worktrees/i }));
    await user.click(await screen.findByRole("button", { name: /New Worktree/i }));
    await user.type(screen.getByLabelText(/Worktree branch name/i), "feat/ui");
    await user.type(screen.getByLabelText(/Worktree target path/i), "../wt-ui");
    await user.click(screen.getByRole("button", { name: /^Create$/i }));
    expect(api.addGitWorktree).toHaveBeenCalledWith("/repo/forgeai", "feat/ui", "../wt-ui");

    await user.click(screen.getByRole("button", { name: /Remove worktree feat\/backend-invites/i }));
    expect(api.removeGitWorktree).toHaveBeenCalledWith("/repo/forgeai", "/repo/wt-be");
  });
});
