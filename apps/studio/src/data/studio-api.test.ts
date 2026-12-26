import { describe, expect, it, vi } from "vitest";
import type { LiveHttpClient } from "./live-client";
import { createStudioApiClient } from "./studio-api";

function makeMockHttp() {
  const getJson = vi.fn(async (path: string) => {
    if (path.startsWith("/api/chat/workspaces")) {
      return {
        default_cwd: "/work/main",
        projects: [{ name: "Alpha", primary_path: "/work/alpha" }],
        repos: [{ root: "/work/beta", label: "beta", sessions: 4 }],
      };
    }
    if (path.startsWith("/api/fs/list")) return { entries: [{ name: "a.ts", path: "/work/a.ts", isDirectory: false }] };
    if (path.startsWith("/api/fs/read-text")) return { path: "/work/a.ts", text: "hi", language: "ts", mimeType: "text/plain", byteSize: 2, binary: false, truncated: false };
    if (path.startsWith("/api/git/status")) return { branch: "main", clean: false, modified: 2 };
    if (path.startsWith("/api/git/branches")) return { branches: ["main", { name: "feat/x" }] };
    if (path.startsWith("/api/git/review/list")) return { files: [{ path: "a.ts", status: "M" }] };
    if (path.startsWith("/api/git/file-diff")) return { diff: "+line" };
    if (path === "/api/profiles") return { profiles: [{ name: "backend", path: "~/.hermes/backend", model: "ds", provider: "local" }] };
    if (path.includes("/soul")) return { content: "# SOUL", exists: true };
    if (path.includes("/permissions")) return { permissions: [{ action: "shell", resource: "*", effect: "ask" }] };
    if (path === "/api/dashboard/plugins/hub") return { plugins: [{ name: "kanban", version: "1.0", runtime_status: "enabled", can_remove: true }] };
    if (path === "/api/dashboard/plugins/catalog") return { entries: [{ name: "p1", description: "d", repo: "r", tier: "official", installed: false }] };
    if (path === "/api/skills") return [{ name: "tdd", description: "d", category: "dev", enabled: true }];
    if (path.startsWith("/api/skills/content")) return { name: "tdd", content: "# TDD", path: "tdd/SKILL.md" };
    if (path === "/api/mcp/servers") return { servers: [{ name: "gh", transport: "http", url: "https://x", enabled: true, tools: ["t1"] }] };
    if (path === "/api/mcp/catalog") return { entries: [{ name: "pg", description: "sql", transport: "stdio", auth_type: "none", installed: false, enabled: false }] };
    if (path === "/api/tools/toolsets") return [{ name: "terminal", label: "Terminal", description: "sh", platform: "linux", enabled: true, configured: true, tools: ["bash"] }];
    if (path.startsWith("/api/cron/jobs")) return [{ id: "c1", name: "Audit", profile: "security", prompt: "run", schedule: { expr: "0 2 * * *" }, enabled: true }];
    if (path === "/api/cron/blueprints") return { blueprints: [{ key: "b1", title: "Daily", description: "d", category: "ops", tags: [] }] };
    if (path === "/api/webhooks") return { enabled: true, base_url: "http://127.0.0.1/wh", subscriptions: [{ name: "pr", url: "http://127.0.0.1/wh/pr", enabled: true }] };
    if (path === "/api/messaging/platforms") return { platforms: [{ id: "telegram", name: "Telegram", description: "tg", enabled: true, configured: true, state: "connected" }] };
    if (path === "/api/model/info") return { model: "ds-v4", provider: "local", effective_context_length: 64000, capabilities: { supports_tools: true } };
    if (path.startsWith("/api/model/options")) return { providers: [{ id: "local", label: "Local", configured: true, models: [{ id: "ds-v4" }] }] };
    if (path === "/api/local-models/hardware") return { gpus: [{ name: "RTX 4090", vram_gb: 24 }], ram_gb: 64 };
    if (path === "/api/local-models/status") return { running: true, active_model: "ds-v4" };
    if (path === "/api/env") return { API_KEY: { is_set: true, redacted_value: "***", description: "key", category: "LLM", is_password: true } };
    if (path === "/api/memory") return { active: "hindsight", providers: [{ name: "hindsight", description: "mem", available: true, configured: true, status: "ready" }] };
    if (path === "/api/status") return { gateway_running: true, gateway_state: "running", version: "1.4", active_sessions: 2, config_path: "/c", hermes_home: "/h" };
    if (path === "/api/system/stats") return { os: "Linux", arch: "x86_64", hostname: "box", python_version: "3.12", cpu_percent: 12, memory: { used: 8 * 1024 ** 3, total: 32 * 1024 ** 3, percent: 25 }, disk: { percent: 40 } };
    if (path === "/api/config/raw") return { yaml: "model: ds\n", path: "/c/config.yaml" };
    return {};
  });

  const postJson = vi.fn().mockResolvedValue({ ok: true, tools: ["a", "b"], message: "ok" });
  const putJson = vi.fn().mockResolvedValue({ ok: true });
  const patchJson = vi.fn().mockResolvedValue({ ok: true });
  const deleteJson = vi.fn().mockResolvedValue({ ok: true });

  const http: LiveHttpClient = {
    getJson: getJson as LiveHttpClient["getJson"],
    postJson: postJson as LiveHttpClient["postJson"],
    putJson: putJson as LiveHttpClient["putJson"],
    patchJson: patchJson as LiveHttpClient["patchJson"],
    deleteJson: deleteJson as LiveHttpClient["deleteJson"],
    buildWsUrl: vi.fn().mockResolvedValue(null),
  };

  return { http, getJson, postJson, putJson, deleteJson };
}

describe("createStudioApiClient", () => {
  it("maps workspaces, files, git, profiles, extensions, automations, and settings cleanly", async () => {
    const { http, postJson, putJson, deleteJson } = makeMockHttp();
    const api = createStudioApiClient(http);

    const ws = await api.listWorkspaces(true);
    expect(ws.workspaces).toHaveLength(3);
    expect((await api.listDirectory("/work")).entries[0]?.name).toBe("a.ts");
    expect((await api.readTextFile("/work/a.ts")).text).toBe("hi");
    expect((await api.getGitStatus("/work")).branch).toBe("main");
    expect(await api.listGitBranches("/work")).toEqual(["main", "feat/x"]);
    expect((await api.listGitReviewFiles("/work"))[0]?.path).toBe("a.ts");
    expect(await api.getGitReviewDiff("/work", "a.ts")).toBe("+line");
    await api.addGitWorktree("/work", "feat/x", "/wt/x");
    await api.removeGitWorktree("/work", "/wt/x");

    expect((await api.listProfiles())[0]?.name).toBe("backend");
    expect((await api.getProfileSoul("backend")).content).toBe("# SOUL");
    await api.updateProfileSoul("backend", "# New");
    expect((await api.getProfilePermissions("backend"))[0]?.effect).toBe("ask");
    await api.updateProfilePermissions("backend", []);
    await api.updateProfileModel("backend", "local", "ds");
    await api.updateProfileDescription("backend", "desc");

    expect((await api.listPluginsHub())[0]?.runtimeStatus).toBe("enabled");
    expect((await api.listPluginCatalog())[0]?.tier).toBe("official");
    await api.enablePlugin("kanban");
    await api.disablePlugin("kanban");
    await api.installPlugin("repo", "p1");
    await api.removePlugin("kanban");

    expect((await api.listSkills())[0]?.name).toBe("tdd");
    await api.toggleSkill("tdd", false);
    expect((await api.getSkillContent("tdd")).content).toBe("# TDD");
    await api.updateSkillContent("tdd", "# Updated");

    expect((await api.listMcpServers())[0]?.toolsCount).toBe(1);
    expect((await api.listMcpCatalog())[0]?.name).toBe("pg");
    await api.setMcpServerEnabled("gh", false);
    expect((await api.testMcpServer("gh")).toolsCount).toBe(2);
    await api.addMcpServer({ name: "x", url: "https://x" });
    await api.installMcpCatalog("pg");
    await api.removeMcpServer("gh");

    expect((await api.listToolsets())[0]?.name).toBe("terminal");
    await api.toggleToolset("terminal", false);

    expect((await api.listCronJobs())[0]?.scheduleDisplay).toBe("0 2 * * *");
    expect((await api.listCronBlueprints())[0]?.key).toBe("b1");
    await api.createCronJob({ name: "j", schedule: "0 1 * * *", prompt: "hi", profile: "manager" });
    await api.pauseCronJob("c1", "security");
    await api.resumeCronJob("c1", "security");
    await api.triggerCronJob("c1", "security");
    await api.deleteCronJob("c1", "security");

    expect((await api.listWebhooks()).routes[0]?.name).toBe("pr");
    await api.enableWebhooks();
    await api.createWebhook({ name: "w1" });
    await api.toggleWebhook("pr", false);
    await api.deleteWebhook("pr");

    expect((await api.listChannels())[0]?.state).toBe("connected");
    await api.toggleChannel("telegram", false);
    expect((await api.testChannel("telegram")).ok).toBe(true);

    expect((await api.getModelInfo()).model).toBe("ds-v4");
    expect((await api.getModelOptions())[0]?.models).toEqual(["ds-v4"]);
    await api.setMainModel("local", "ds-v4");
    expect((await api.getLocalModelHardware()).gpuName).toBe("RTX 4090");
    expect((await api.listEnvVars())[0]?.key).toBe("API_KEY");
    await api.setEnvVar("K", "V");
    await api.deleteEnvVar("K");
    expect((await api.getMemoryStatus()).active).toBe("hindsight");
    await api.setMemoryProvider("builtin");
    expect((await api.getGatewayStatus()).running).toBe(true);
    expect((await api.getSystemStats()).memoryTotalGb).toBe(32);
    await api.gatewayAction("restart");
    expect((await api.runOpsCheck("doctor")).ok).toBe(true);
    expect((await api.getRawConfig()).yaml).toContain("model: ds");
    await api.saveRawConfig("model: ds-v4\n");

    expect(postJson).toHaveBeenCalled();
    expect(putJson).toHaveBeenCalled();
    expect(deleteJson).toHaveBeenCalled();
  });
});
