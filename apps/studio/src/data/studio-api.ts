import type { LiveHttpClient } from "./live-client";
import type {
  AgentPermissionRule,
  CronBlueprintItem,
  CronJobItem,
  EnvVarEntry,
  FsEntry,
  FsTextFile,
  GatewayStatusData,
  GitReviewFile,
  GitStatusInfo,
  LocalModelHardware,
  McpCatalogItem,
  McpServerItem,
  MemoryStatusData,
  MessagingChannelItem,
  ModelInfoData,
  ModelProviderOption,
  PluginCatalogEntry,
  PluginRow,
  ProfileSummary,
  SkillDetail,
  SkillItem,
  SystemStatsData,
  ToolsetItem,
  WebhookItem,
  WorkspaceOption,
} from "./types";

function encodePluginPath(name: string): string {
  return name.split("/").map(encodeURIComponent).join("/");
}

export interface StudioApiClient {
  // Workspaces & Files & Git
  listWorkspaces(scan?: boolean): Promise<{ defaultCwd: string; workspaces: readonly WorkspaceOption[] }>;
  listDirectory(path: string): Promise<{ entries: readonly FsEntry[]; error?: string }>;
  readTextFile(path: string): Promise<FsTextFile>;
  getGitStatus(path: string): Promise<GitStatusInfo>;
  listGitBranches(path: string): Promise<readonly string[]>;
  listGitReviewFiles(path: string): Promise<readonly GitReviewFile[]>;
  getGitReviewDiff(path: string, file: string): Promise<string>;
  addGitWorktree(path: string, branch: string, worktreePath: string): Promise<void>;
  removeGitWorktree(path: string, worktreePath: string): Promise<void>;

  // Agents / Profiles
  listProfiles(): Promise<readonly ProfileSummary[]>;
  getProfileSoul(name: string): Promise<{ content: string; exists: boolean }>;
  updateProfileSoul(name: string, content: string): Promise<void>;
  getProfilePermissions(name: string): Promise<readonly AgentPermissionRule[]>;
  updateProfilePermissions(name: string, permissions: readonly AgentPermissionRule[]): Promise<void>;
  updateProfileModel(name: string, provider: string, model: string): Promise<void>;
  updateProfileDescription(name: string, description: string): Promise<void>;

  // Extensions (Plugins, Skills, MCP, Toolsets)
  listPluginsHub(): Promise<readonly PluginRow[]>;
  listPluginCatalog(): Promise<readonly PluginCatalogEntry[]>;
  enablePlugin(name: string): Promise<void>;
  disablePlugin(name: string): Promise<void>;
  installPlugin(identifier: string, catalogName?: string): Promise<void>;
  removePlugin(name: string): Promise<void>;

  listSkills(): Promise<readonly SkillItem[]>;
  toggleSkill(name: string, enabled: boolean): Promise<void>;
  getSkillContent(name: string): Promise<SkillDetail>;
  updateSkillContent(name: string, content: string): Promise<void>;

  listMcpServers(): Promise<readonly McpServerItem[]>;
  listMcpCatalog(): Promise<readonly McpCatalogItem[]>;
  setMcpServerEnabled(name: string, enabled: boolean): Promise<void>;
  testMcpServer(name: string): Promise<{ ok: boolean; toolsCount: number; error?: string }>;
  addMcpServer(body: { name: string; url?: string; command?: string; args?: string[] }): Promise<void>;
  installMcpCatalog(name: string): Promise<void>;
  removeMcpServer(name: string): Promise<void>;

  listToolsets(): Promise<readonly ToolsetItem[]>;
  toggleToolset(name: string, enabled: boolean): Promise<void>;

  // Automations (Cron, Webhooks, Channels)
  listCronJobs(): Promise<readonly CronJobItem[]>;
  listCronBlueprints(): Promise<readonly CronBlueprintItem[]>;
  createCronJob(input: { name: string; schedule: string; prompt: string; profile?: string }): Promise<void>;
  pauseCronJob(id: string, profile?: string): Promise<void>;
  resumeCronJob(id: string, profile?: string): Promise<void>;
  triggerCronJob(id: string, profile?: string): Promise<void>;
  deleteCronJob(id: string, profile?: string): Promise<void>;

  listWebhooks(): Promise<{ enabled: boolean; baseUrl: string; routes: readonly WebhookItem[] }>;
  enableWebhooks(): Promise<void>;
  createWebhook(input: { name: string; description?: string; prompt?: string; events?: string[] }): Promise<void>;
  toggleWebhook(name: string, enabled: boolean): Promise<void>;
  deleteWebhook(name: string): Promise<void>;

  listChannels(): Promise<readonly MessagingChannelItem[]>;
  toggleChannel(id: string, enabled: boolean): Promise<void>;
  testChannel(id: string): Promise<{ ok: boolean; message: string }>;

  // Settings (Models, Keys, Memory, System & Config)
  getModelInfo(): Promise<ModelInfoData>;
  getModelOptions(): Promise<readonly ModelProviderOption[]>;
  setMainModel(provider: string, model: string): Promise<void>;
  getLocalModelHardware(): Promise<LocalModelHardware>;
  listEnvVars(): Promise<readonly EnvVarEntry[]>;
  setEnvVar(key: string, value: string): Promise<void>;
  deleteEnvVar(key: string): Promise<void>;
  getMemoryStatus(): Promise<MemoryStatusData>;
  setMemoryProvider(provider: string): Promise<void>;
  getGatewayStatus(): Promise<GatewayStatusData>;
  getSystemStats(): Promise<SystemStatsData>;
  gatewayAction(action: "start" | "stop" | "restart"): Promise<void>;
  runOpsCheck(kind: "doctor" | "security-audit"): Promise<{ ok: boolean; message: string }>;
  getRawConfig(): Promise<{ yaml: string; path: string }>;
  saveRawConfig(yamlText: string): Promise<void>;
}

export function createStudioApiClient(http: LiveHttpClient): StudioApiClient {
  return {
    async listWorkspaces(scan = false) {
      const qs = scan ? "?scan=1" : "";
      const raw = await http.getJson<{
        default_cwd?: string;
        projects?: Array<{ name?: string; primary_path?: string | null }>;
        repos?: Array<{ root?: string; label?: string; sessions?: number }>;
      }>(`/api/chat/workspaces${qs}`);
      const seen = new Set<string>();
      const workspaces: WorkspaceOption[] = [];
      const push = (path: string, label: string, kind: WorkspaceOption["kind"], sessionsCount: number) => {
        const clean = path.trim();
        if (!clean || seen.has(clean)) return;
        seen.add(clean);
        workspaces.push({ path: clean, label, kind, sessionsCount });
      };
      if (raw.default_cwd) {
        const name = raw.default_cwd.split(/[\\/]/).filter(Boolean).pop() ?? raw.default_cwd;
        push(raw.default_cwd, name, "default", 0);
      }
      for (const p of raw.projects ?? []) {
        if (p.primary_path) push(p.primary_path, p.name || p.primary_path, "project", 0);
      }
      for (const r of raw.repos ?? []) {
        if (r.root) push(r.root, r.label || r.root, "repo", Number(r.sessions ?? 0));
      }
      return { defaultCwd: raw.default_cwd ?? ".", workspaces };
    },

    async listDirectory(path: string) {
      const res = await http.getJson<{ entries?: FsEntry[]; error?: string }>(
        `/api/fs/list?path=${encodeURIComponent(path)}`,
      );
      return { entries: res.entries ?? [], error: res.error };
    },

    readTextFile(path: string) {
      return http.getJson<FsTextFile>(`/api/fs/read-text?path=${encodeURIComponent(path)}`);
    },

    async getGitStatus(path: string) {
      const raw = await http.getJson<Record<string, unknown>>(
        `/api/git/status?path=${encodeURIComponent(path)}`,
      );
      const staged = Number(raw.staged ?? (Array.isArray(raw.staged_files) ? raw.staged_files.length : 0));
      const modified = Number(
        raw.unstaged ?? raw.modified ?? raw.changed ?? (Array.isArray(raw.modified_files) ? raw.modified_files.length : 0),
      );
      const untracked = Number(raw.untracked ?? (Array.isArray(raw.untracked_files) ? raw.untracked_files.length : 0));
      return {
        branch: String(raw.branch ?? raw.head ?? "HEAD"),
        clean: Boolean(raw.clean ?? (staged === 0 && modified === 0 && untracked === 0)),
        staged,
        modified,
        untracked,
      };
    },

    async listGitBranches(path: string) {
      const raw = await http.getJson<{ branches?: Array<string | { name?: string }> }>(
        `/api/git/branches?path=${encodeURIComponent(path)}`,
      );
      return (raw.branches ?? [])
        .map((b) => (typeof b === "string" ? b : String(b.name ?? "")))
        .filter(Boolean);
    },

    async listGitReviewFiles(path: string) {
      const raw = await http.getJson<{
        files?: Array<Record<string, unknown>>;
        entries?: Array<Record<string, unknown>>;
      }>(`/api/git/review/list?path=${encodeURIComponent(path)}&scope=uncommitted`);
      const list = raw.files ?? raw.entries ?? [];
      return list.map((item) => ({
        path: String(item.path ?? item.file ?? ""),
        status: String(item.status ?? item.xy ?? "M"),
        staged: Boolean(item.staged),
        additions:
          typeof item.added === "number"
            ? item.added
            : typeof item.additions === "number"
              ? item.additions
              : undefined,
        deletions:
          typeof item.removed === "number"
            ? item.removed
            : typeof item.deletions === "number"
              ? item.deletions
              : undefined,
      })).filter((f) => f.path.length > 0);
    },

    async getGitReviewDiff(path: string, file: string) {
      try {
        const res = await http.getJson<{ diff?: string }>(
          `/api/git/review/diff?path=${encodeURIComponent(path)}&file=${encodeURIComponent(file)}&scope=uncommitted`,
        );
        if (res.diff) return res.diff;
      } catch {
        // Fallback to direct file-diff vs HEAD
      }
      const res = await http.getJson<{ diff?: string }>(
        `/api/git/file-diff?path=${encodeURIComponent(path)}&file=${encodeURIComponent(file)}`,
      );
      return res.diff ?? "";
    },

    async addGitWorktree(path: string, branch: string, worktreePath: string) {
      await http.postJson("/api/git/worktree/add", {
        path,
        branch,
        worktree_path: worktreePath,
      });
    },

    async removeGitWorktree(path: string, worktreePath: string) {
      await http.postJson("/api/git/worktree/remove", {
        path,
        worktree_path: worktreePath,
      });
    },

    // Agents / Profiles
    async listProfiles() {
      const raw = await http.getJson<{ profiles?: Array<Record<string, unknown>> }>("/api/profiles");
      return (raw.profiles ?? []).map((p) => ({
        name: String(p.name ?? ""),
        path: String(p.path ?? ""),
        isDefault: Boolean(p.is_default),
        model: p.model ? String(p.model) : null,
        provider: p.provider ? String(p.provider) : null,
        skillCount: Number(p.skill_count ?? 0),
        gatewayRunning: Boolean(p.gateway_running),
        description: String(p.description ?? ""),
      }));
    },

    async getProfileSoul(name: string) {
      const res = await http.getJson<{ content?: string; exists?: boolean }>(
        `/api/profiles/${encodeURIComponent(name)}/soul`,
      );
      return { content: res.content ?? "", exists: Boolean(res.exists) };
    },

    async updateProfileSoul(name: string, content: string) {
      await http.putJson(`/api/profiles/${encodeURIComponent(name)}/soul`, { content });
    },

    async getProfilePermissions(name: string) {
      const res = await http.getJson<{
        permissions?: AgentPermissionRule[];
        rules?: AgentPermissionRule[];
      }>(`/api/profiles/${encodeURIComponent(name)}/permissions`);
      return res.permissions ?? res.rules ?? [];
    },

    async updateProfilePermissions(name: string, permissions: readonly AgentPermissionRule[]) {
      await http.putJson(`/api/profiles/${encodeURIComponent(name)}/permissions`, {
        permissions,
      });
    },

    async updateProfileModel(name: string, provider: string, model: string) {
      await http.putJson(`/api/profiles/${encodeURIComponent(name)}/model`, { provider, model });
    },

    async updateProfileDescription(name: string, description: string) {
      await http.putJson(`/api/profiles/${encodeURIComponent(name)}/description`, { description });
    },

    // Extensions
    async listPluginsHub() {
      const res = await http.getJson<{ plugins?: Array<Record<string, unknown>> }>(
        "/api/dashboard/plugins/hub",
      );
      return (res.plugins ?? []).map((p) => ({
        name: String(p.name ?? ""),
        version: String(p.version ?? "0.0.0"),
        description: String(p.description ?? ""),
        source: String(p.source ?? "local"),
        runtimeStatus:
          p.runtime_status === "enabled" || p.runtime_status === "disabled"
            ? p.runtime_status
            : "inactive",
        canRemove: Boolean(p.can_remove),
        authRequired: Boolean(p.auth_required),
        path: String(p.path ?? ""),
      }));
    },

    async listPluginCatalog() {
      const res = await http.getJson<{ entries?: Array<Record<string, unknown>> }>(
        "/api/dashboard/plugins/catalog",
      );
      return (res.entries ?? []).map((e) => ({
        name: String(e.name ?? ""),
        description: String(e.description ?? ""),
        repo: String(e.repo ?? ""),
        tier: e.tier === "official" ? "official" : "community",
        maintainer: String(e.maintainer ?? ""),
        installed: Boolean(e.installed),
        capabilitySummary: String(e.capability_summary ?? ""),
      }));
    },

    async enablePlugin(name: string) {
      await http.postJson(`/api/dashboard/agent-plugins/${encodePluginPath(name)}/enable`);
    },

    async disablePlugin(name: string) {
      await http.postJson(`/api/dashboard/agent-plugins/${encodePluginPath(name)}/disable`);
    },

    async installPlugin(identifier: string, catalogName?: string) {
      await http.postJson("/api/dashboard/agent-plugins/install", {
        identifier,
        catalog_name: catalogName,
        enable: true,
      });
    },

    async removePlugin(name: string) {
      await http.deleteJson(`/api/dashboard/agent-plugins/${encodePluginPath(name)}`);
    },

    async listSkills() {
      const list = await http.getJson<SkillItem[]>("/api/skills");
      return Array.isArray(list) ? list : [];
    },

    async toggleSkill(name: string, enabled: boolean) {
      await http.putJson("/api/skills/toggle", { name, enabled });
    },

    getSkillContent(name: string) {
      return http.getJson<SkillDetail>(`/api/skills/content?name=${encodeURIComponent(name)}`);
    },

    async updateSkillContent(name: string, content: string) {
      await http.putJson("/api/skills/content", { name, content });
    },

    async listMcpServers() {
      const res = await http.getJson<{ servers?: Array<Record<string, unknown>> }>("/api/mcp/servers");
      return (res.servers ?? []).map((s) => ({
        name: String(s.name ?? ""),
        transport:
          s.transport === "http" || s.transport === "stdio" ? s.transport : "unknown",
        url: s.url ? String(s.url) : null,
        command: s.command ? String(s.command) : null,
        enabled: Boolean(s.enabled),
        toolsCount: Array.isArray(s.tools) ? s.tools.length : null,
      }));
    },

    async listMcpCatalog() {
      const res = await http.getJson<{ entries?: Array<Record<string, unknown>> }>("/api/mcp/catalog");
      return (res.entries ?? []).map((e) => ({
        name: String(e.name ?? ""),
        description: String(e.description ?? ""),
        transport: e.transport === "http" ? "http" : "stdio",
        authType:
          e.auth_type === "api_key" || e.auth_type === "oauth" ? e.auth_type : "none",
        installed: Boolean(e.installed),
        enabled: Boolean(e.enabled),
      }));
    },

    async setMcpServerEnabled(name: string, enabled: boolean) {
      await http.putJson(`/api/mcp/servers/${encodeURIComponent(name)}/enabled`, { enabled });
    },

    async testMcpServer(name: string) {
      const res = await http.postJson<{ ok?: boolean; error?: string; tools?: unknown[] }>(
        `/api/mcp/servers/${encodeURIComponent(name)}/test`,
      );
      return {
        ok: Boolean(res.ok),
        toolsCount: Array.isArray(res.tools) ? res.tools.length : 0,
        error: res.error,
      };
    },

    async addMcpServer(body) {
      await http.postJson("/api/mcp/servers", body);
    },

    async installMcpCatalog(name: string) {
      await http.postJson("/api/mcp/catalog/install", { name, env: {}, enable: true });
    },

    async removeMcpServer(name: string) {
      await http.deleteJson(`/api/mcp/servers/${encodeURIComponent(name)}`);
    },

    async listToolsets() {
      const list = await http.getJson<ToolsetItem[]>("/api/tools/toolsets");
      return Array.isArray(list) ? list : [];
    },

    async toggleToolset(name: string, enabled: boolean) {
      await http.putJson(`/api/tools/toolsets/${encodeURIComponent(name)}`, { enabled });
    },

    // Automations
    async listCronJobs() {
      const list = await http.getJson<Array<Record<string, unknown>>>("/api/cron/jobs?profile=all");
      if (!Array.isArray(list)) return [];
      return list.map((j) => {
        const sched = (j.schedule ?? {}) as { display?: string; expr?: string };
        return {
          id: String(j.id ?? ""),
          name: String(j.name ?? j.id ?? "Scheduled Job"),
          profile: String(j.profile ?? j.profile_name ?? "default"),
          prompt: String(j.prompt ?? j.script ?? ""),
          scheduleDisplay: String(j.schedule_display ?? sched.display ?? sched.expr ?? "Scheduled"),
          enabled: Boolean(j.enabled),
          lastStatus: j.last_status ? String(j.last_status) : null,
          lastError: j.last_error ? String(j.last_error) : null,
          lastRunAt: j.last_run_at ? String(j.last_run_at) : null,
          nextRunAt: j.next_run_at ? String(j.next_run_at) : null,
        };
      });
    },

    async listCronBlueprints() {
      const res = await http.getJson<{ blueprints?: CronBlueprintItem[] }>("/api/cron/blueprints");
      return res.blueprints ?? [];
    },

    async createCronJob(input) {
      const profile = input.profile || "default";
      await http.postJson(`/api/cron/jobs?profile=${encodeURIComponent(profile)}`, {
        name: input.name,
        schedule: input.schedule,
        prompt: input.prompt,
      });
    },

    async pauseCronJob(id: string, profile = "default") {
      await http.postJson(
        `/api/cron/jobs/${encodeURIComponent(id)}/pause?profile=${encodeURIComponent(profile)}`,
      );
    },

    async resumeCronJob(id: string, profile = "default") {
      await http.postJson(
        `/api/cron/jobs/${encodeURIComponent(id)}/resume?profile=${encodeURIComponent(profile)}`,
      );
    },

    async triggerCronJob(id: string, profile = "default") {
      await http.postJson(
        `/api/cron/jobs/${encodeURIComponent(id)}/trigger?profile=${encodeURIComponent(profile)}`,
      );
    },

    async deleteCronJob(id: string, profile = "default") {
      await http.deleteJson(
        `/api/cron/jobs/${encodeURIComponent(id)}?profile=${encodeURIComponent(profile)}`,
      );
    },

    async listWebhooks() {
      const res = await http.getJson<{
        enabled?: boolean;
        base_url?: string;
        subscriptions?: Array<Record<string, unknown>>;
      }>("/api/webhooks");
      return {
        enabled: Boolean(res.enabled),
        baseUrl: String(res.base_url ?? ""),
        routes: (res.subscriptions ?? []).map((w) => ({
          name: String(w.name ?? ""),
          description: String(w.description ?? ""),
          events: Array.isArray(w.events) ? w.events.map(String) : [],
          url: String(w.url ?? ""),
          enabled: Boolean(w.enabled),
          secretSet: Boolean(w.secret_set),
        })),
      };
    },

    async enableWebhooks() {
      await http.postJson("/api/webhooks/enable");
    },

    async createWebhook(input) {
      await http.postJson("/api/webhooks", input);
    },

    async toggleWebhook(name: string, enabled: boolean) {
      await http.putJson(`/api/webhooks/${encodeURIComponent(name)}/enabled`, { enabled });
    },

    async deleteWebhook(name: string) {
      await http.deleteJson(`/api/webhooks/${encodeURIComponent(name)}`);
    },

    async listChannels() {
      const res = await http.getJson<{ platforms?: Array<Record<string, unknown>> }>(
        "/api/messaging/platforms",
      );
      return (res.platforms ?? []).map((p) => ({
        id: String(p.id ?? ""),
        name: String(p.name ?? ""),
        description: String(p.description ?? ""),
        enabled: Boolean(p.enabled),
        configured: Boolean(p.configured),
        state: String(p.state ?? "not_configured"),
        errorMessage: p.error_message ? String(p.error_message) : null,
      }));
    },

    async toggleChannel(id: string, enabled: boolean) {
      await http.putJson(`/api/messaging/platforms/${encodeURIComponent(id)}`, { enabled });
    },

    async testChannel(id: string) {
      const res = await http.postJson<{ ok?: boolean; message?: string }>(
        `/api/messaging/platforms/${encodeURIComponent(id)}/test`,
      );
      return { ok: Boolean(res.ok), message: String(res.message ?? "") };
    },

    // Settings
    async getModelInfo() {
      const raw = await http.getJson<Record<string, unknown>>("/api/model/info");
      const caps = (raw.capabilities ?? {}) as Record<string, unknown>;
      return {
        model: String(raw.model ?? "Unknown model"),
        provider: String(raw.provider ?? "local"),
        contextLength: Number(raw.effective_context_length ?? raw.auto_context_length ?? 0),
        supportsTools: Boolean(caps.supports_tools),
        supportsVision: Boolean(caps.supports_vision),
        supportsReasoning: Boolean(caps.supports_reasoning),
      };
    },

    async getModelOptions() {
      const raw = await http.getJson<{
        providers?: Array<{
          slug?: string;
          id?: string;
          name?: string;
          label?: string;
          configured?: boolean;
          is_current?: boolean;
          models?: Array<string | { id?: string }>;
        }>;
      }>("/api/model/options?include_unconfigured=1");
      return (raw.providers ?? []).map((p) => {
        const id = String(p.slug ?? p.id ?? "");
        return {
          id,
          label: String(p.name ?? p.label ?? id),
          configured: Boolean(p.configured ?? p.is_current),
          models: (p.models ?? [])
            .map((m) => (typeof m === "string" ? m : String(m.id ?? "")))
            .filter(Boolean),
        };
      }).filter((p) => p.id.length > 0);
    },

    async setMainModel(provider: string, model: string) {
      await http.postJson("/api/model/set", { scope: "main", provider, model });
    },

    async getLocalModelHardware() {
      const [hwRes, statusRes] = await Promise.allSettled([
        http.getJson<Record<string, unknown>>("/api/local-models/hardware"),
        http.getJson<Record<string, unknown>>("/api/local-models/status"),
      ]);
      const hw = hwRes.status === "fulfilled" ? hwRes.value : {};
      const st = statusRes.status === "fulfilled" ? statusRes.value : {};
      const gpus = Array.isArray(hw.gpus) ? (hw.gpus as Record<string, unknown>[]) : [];
      const firstGpu = gpus[0] ?? {};
      const bytesToGb = (b: unknown) =>
        typeof b === "number" && b > 0 ? Number((b / 1024 ** 3).toFixed(1)) : null;

      return {
        available: hwRes.status === "fulfilled" || statusRes.status === "fulfilled",
        gpuName: firstGpu.name
          ? String(firstGpu.name)
          : hw.gpu_name
            ? String(hw.gpu_name)
            : hw.uma
              ? "Unified Memory (UMA)"
              : null,
        vramTotalGb:
          typeof firstGpu.vram_gb === "number"
            ? firstGpu.vram_gb
            : typeof hw.vram_total_gb === "number"
              ? hw.vram_total_gb
              : bytesToGb(hw.vram_total_bytes),
        vramUsedGb:
          typeof firstGpu.vram_used_gb === "number"
            ? firstGpu.vram_used_gb
            : typeof hw.vram_used_gb === "number"
              ? hw.vram_used_gb
              : bytesToGb(hw.vram_used_bytes),
        ramTotalGb:
          typeof hw.ram_gb === "number" ? hw.ram_gb : bytesToGb(hw.ram_total_bytes),
        runtimeRunning: Boolean(st.server_running ?? st.running),
        activeModel: st.active_model_id
          ? String(st.active_model_id)
          : st.active_model
            ? String(st.active_model)
            : null,
      };
    },

    async listEnvVars() {
      const map = await http.getJson<Record<string, Record<string, unknown>>>("/api/env");
      return Object.entries(map ?? {}).map(([key, info]) => ({
        key,
        isSet: Boolean(info.is_set),
        redactedValue: info.redacted_value ? String(info.redacted_value) : null,
        description: String(info.description ?? ""),
        category: String(info.category ?? "General"),
        isPassword: Boolean(info.is_password ?? true),
      }));
    },

    async setEnvVar(key: string, value: string) {
      await http.putJson("/api/env", { key, value });
    },

    async deleteEnvVar(key: string) {
      await http.deleteJson("/api/env", { key });
    },

    async getMemoryStatus() {
      const raw = await http.getJson<{
        active?: string;
        providers?: Array<Record<string, unknown>>;
      }>("/api/memory");
      return {
        active: String(raw.active ?? "builtin"),
        providers: (raw.providers ?? []).map((p) => ({
          name: String(p.name ?? ""),
          description: String(p.description ?? ""),
          available: Boolean(p.available),
          configured: Boolean(p.configured),
          status: String(p.status ?? "ready"),
        })),
      };
    },

    async setMemoryProvider(provider: string) {
      await http.putJson("/api/memory/provider", { provider });
    },

    async getGatewayStatus() {
      const raw = await http.getJson<Record<string, unknown>>("/api/status");
      return {
        running: Boolean(raw.gateway_running),
        state: raw.gateway_state ? String(raw.gateway_state) : null,
        version: String(raw.version ?? "1.0.0"),
        activeSessions: Number(raw.active_sessions ?? 0),
        configPath: String(raw.config_path ?? ""),
        hermesHome: String(raw.hermes_home ?? ""),
      };
    },

    async getSystemStats() {
      const raw = await http.getJson<Record<string, unknown>>("/api/system/stats");
      const mem = (raw.memory ?? {}) as Record<string, unknown>;
      const disk = (raw.disk ?? {}) as Record<string, unknown>;
      const toGb = (bytes: unknown) =>
        typeof bytes === "number" ? Number((bytes / 1024 ** 3).toFixed(1)) : null;
      return {
        os: String(raw.os ?? raw.platform ?? "Linux"),
        arch: String(raw.arch ?? ""),
        hostname: String(raw.hostname ?? "localhost"),
        pythonVersion: String(raw.python_version ?? ""),
        cpuPercent: typeof raw.cpu_percent === "number" ? raw.cpu_percent : null,
        memoryPercent: typeof mem.percent === "number" ? mem.percent : null,
        memoryUsedGb: toGb(mem.used),
        memoryTotalGb: toGb(mem.total),
        diskPercent: typeof disk.percent === "number" ? disk.percent : null,
      };
    },

    async gatewayAction(action) {
      await http.postJson(`/api/gateway/${action}`);
    },

    async runOpsCheck(kind) {
      const res = await http.postJson<{ ok?: boolean; message?: string; error?: string }>(
        `/api/ops/${kind}`,
      );
      return {
        ok: Boolean(res.ok),
        message: String(res.message ?? res.error ?? `${kind} started`),
      };
    },

    async getRawConfig() {
      const res = await http.getJson<{ yaml?: string; path?: string }>("/api/config/raw");
      return { yaml: res.yaml ?? "", path: res.path ?? "config.yaml" };
    },

    async saveRawConfig(yamlText: string) {
      await http.putJson("/api/config/raw", { yaml_text: yamlText });
    },
  };
}
