import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import type {
  McpCatalogItem,
  McpServerItem,
  PluginCatalogEntry,
  PluginRow,
  SkillItem,
  StudioApiClient,
  ToolsetItem,
} from "@/data";
import { McpSubTab, ToolsSubTab } from "./McpAndToolsSubTabs";
import { PluginsSubTab } from "./PluginsSubTab";
import { SkillsSubTab } from "./SkillsSubTab";

export type PluginsSubTabId = "plugins" | "skills" | "mcp" | "tools";

const VALID_SUBTABS: readonly PluginsSubTabId[] = ["plugins", "skills", "mcp", "tools"];

export interface PluginsSectionProps {
  readonly api: StudioApiClient;
  readonly activeSubTab: string | null;
  readonly onSelectSubTab: (subTab: PluginsSubTabId) => void;
}

export function PluginsSection({
  api,
  activeSubTab,
  onSelectSubTab,
}: PluginsSectionProps) {
  const currentTab: PluginsSubTabId = (VALID_SUBTABS as readonly string[]).includes(
    activeSubTab ?? "",
  )
    ? (activeSubTab as PluginsSubTabId)
    : "plugins";

  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [busyName, setBusyName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [plugins, setPlugins] = useState<readonly PluginRow[]>([]);
  const [pluginCatalog, setPluginCatalog] = useState<readonly PluginCatalogEntry[]>([]);
  const [skills, setSkills] = useState<readonly SkillItem[]>([]);
  const [mcpServers, setMcpServers] = useState<readonly McpServerItem[]>([]);
  const [mcpCatalog, setMcpCatalog] = useState<readonly McpCatalogItem[]>([]);
  const [toolsets, setToolsets] = useState<readonly ToolsetItem[]>([]);
  const [mcpTestResults, setMcpTestResults] = useState<Record<string, string>>({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [pRes, pcRes, sRes, mRes, mcRes, tRes] = await Promise.allSettled([
      api.listPluginsHub(),
      api.listPluginCatalog(),
      api.listSkills(),
      api.listMcpServers(),
      api.listMcpCatalog(),
      api.listToolsets(),
    ]);
    if (pRes.status === "fulfilled") setPlugins(pRes.value);
    if (pcRes.status === "fulfilled") setPluginCatalog(pcRes.value);
    if (sRes.status === "fulfilled") setSkills(sRes.value);
    if (mRes.status === "fulfilled") setMcpServers(mRes.value);
    if (mcRes.status === "fulfilled") setMcpCatalog(mcRes.value);
    if (tRes.status === "fulfilled") setToolsets(tRes.value);
    setLoading(false);
  }, [api]);

  useEffect(() => {
    let cancelled = false;
    void Promise.allSettled([
      api.listPluginsHub(),
      api.listPluginCatalog(),
      api.listSkills(),
      api.listMcpServers(),
      api.listMcpCatalog(),
      api.listToolsets(),
    ]).then(([pRes, pcRes, sRes, mRes, mcRes, tRes]) => {
      if (cancelled) return;
      if (pRes.status === "fulfilled") setPlugins(pRes.value);
      if (pcRes.status === "fulfilled") setPluginCatalog(pcRes.value);
      if (sRes.status === "fulfilled") setSkills(sRes.value);
      if (mRes.status === "fulfilled") setMcpServers(mRes.value);
      if (mcRes.status === "fulfilled") setMcpCatalog(mcRes.value);
      if (tRes.status === "fulfilled") setToolsets(tRes.value);
    });
    return () => {
      cancelled = true;
    };
  }, [api]);

  const runMutation = async (key: string, fn: () => Promise<void>) => {
    setBusyName(key);
    setError(null);
    try {
      await fn();
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Operation failed for ${key}`);
    } finally {
      setBusyName(null);
    }
  };

  return (
    <section
      aria-label="Plugins and Extensions Hub"
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-obsidian-0"
    >
      {/* Header + Option A Underline Sub-Tabs */}
      <div className="shrink-0 border-b border-hairline px-6 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-sm font-semibold text-ink-primary">Plugins & Extensions</h1>
            <p className="mt-0.5 text-xs text-ink-tertiary">
              Manage Hermes plugins, reusable SKILL.md packs, MCP servers, and toolsets.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-hairline bg-obsidian-1 px-2.5 py-1.5">
              <Search className="h-3.5 w-3.5 text-ink-tertiary" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter extensions..."
                aria-label="Filter extensions"
                className="w-40 bg-transparent text-xs text-ink-primary placeholder:text-ink-tertiary focus:outline-none sm:w-52"
              />
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => void loadAll()}
              aria-label="Refresh extensions"
              className="studio-focus inline-flex h-8 w-8 items-center justify-center rounded-lg border border-hairline bg-obsidian-1 text-ink-secondary hover:bg-obsidian-2 hover:text-ink-primary disabled:opacity-45"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Extension categories"
          className="mt-4 flex items-center gap-1 overflow-x-auto"
        >
          {(
            [
              { id: "plugins", label: `Plugins (${plugins.length})` },
              { id: "skills", label: `Skills (${skills.length})` },
              { id: "mcp", label: `MCP (${mcpServers.length})` },
              { id: "tools", label: `Tools (${toolsets.length})` },
            ] as const
          ).map(({ id, label }) => {
            const active = currentTab === id;
            return (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onSelectSubTab(id)}
                className={`studio-focus border-b-[1.5px] px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "border-apricot text-ink-primary"
                    : "border-transparent text-ink-tertiary hover:text-ink-secondary"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="shrink-0 border-b border-red-400/25 bg-red-500/10 px-6 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        {currentTab === "plugins" && (
          <PluginsSubTab
            plugins={plugins}
            catalog={pluginCatalog}
            query={query}
            busyName={busyName}
            onTogglePlugin={(name, enable) =>
              void runMutation(name, () =>
                enable ? api.enablePlugin(name) : api.disablePlugin(name),
              )
            }
            onInstallCatalog={(entry) =>
              void runMutation(entry.name, () => api.installPlugin(entry.repo, entry.name))
            }
            onRemovePlugin={(name) => void runMutation(name, () => api.removePlugin(name))}
          />
        )}

        {currentTab === "skills" && (
          <SkillsSubTab
            skills={skills}
            query={query}
            busyName={busyName}
            api={api}
            onToggleSkill={(name, enabled) =>
              void runMutation(name, () => api.toggleSkill(name, enabled))
            }
          />
        )}

        {currentTab === "mcp" && (
          <McpSubTab
            servers={mcpServers}
            catalog={mcpCatalog}
            query={query}
            busyName={busyName}
            testResults={mcpTestResults}
            onToggleServer={(name, enabled) =>
              void runMutation(name, () => api.setMcpServerEnabled(name, enabled))
            }
            onTestServer={(name) =>
              void runMutation(name, async () => {
                const res = await api.testMcpServer(name);
                setMcpTestResults((prev) => ({
                  ...prev,
                  [name]: res.ok
                    ? `Connected · ${res.toolsCount} tools discovered`
                    : `Error: ${res.error ?? "Connection failed"}`,
                }));
              })
            }
            onRemoveServer={(name) => void runMutation(name, () => api.removeMcpServer(name))}
            onAddServer={(body) => runMutation(body.name, () => api.addMcpServer(body))}
            onInstallCatalog={(name) => void runMutation(name, () => api.installMcpCatalog(name))}
          />
        )}

        {currentTab === "tools" && (
          <ToolsSubTab
            toolsets={toolsets}
            query={query}
            busyName={busyName}
            onToggleToolset={(name, enabled) =>
              void runMutation(name, () => api.toggleToolset(name, enabled))
            }
          />
        )}
      </div>
    </section>
  );
}
