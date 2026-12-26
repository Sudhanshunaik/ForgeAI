import { useState } from "react";
import { Download, Play, Plus, Trash2 } from "lucide-react";
import type { McpCatalogItem, McpServerItem, ToolsetItem } from "@/data";

export interface McpSubTabProps {
  readonly servers: readonly McpServerItem[];
  readonly catalog: readonly McpCatalogItem[];
  readonly query: string;
  readonly busyName: string | null;
  readonly testResults: Readonly<Record<string, string>>;
  readonly onToggleServer: (name: string, enabled: boolean) => void;
  readonly onTestServer: (name: string) => void;
  readonly onRemoveServer: (name: string) => void;
  readonly onAddServer: (body: { name: string; url?: string; command?: string }) => Promise<void>;
  readonly onInstallCatalog: (name: string) => void;
}

export function McpSubTab({
  servers,
  catalog,
  query,
  busyName,
  testResults,
  onToggleServer,
  onTestServer,
  onRemoveServer,
  onAddServer,
  onInstallCatalog,
}: McpSubTabProps) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [endpoint, setEndpoint] = useState("");
  const [transport, setTransport] = useState<"http" | "stdio">("http");

  const q = query.trim().toLowerCase();
  const filteredServers = q
    ? servers.filter((s) => s.name.toLowerCase().includes(q))
    : servers;
  const filteredCatalog = catalog.filter(
    (c) => !c.installed && (!q || c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)),
  );

  const handleSubmitAdd = async () => {
    const cleanName = name.trim();
    const cleanEndpoint = endpoint.trim();
    if (!cleanName || !cleanEndpoint) return;
    await onAddServer(
      transport === "http"
        ? { name: cleanName, url: cleanEndpoint }
        : { name: cleanName, command: cleanEndpoint },
    );
    setName("");
    setEndpoint("");
    setAdding(false);
  };

  return (
    <div className="space-y-6">
      <section>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-ink-primary">
            Configured MCP Servers ({filteredServers.length})
          </h2>
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className="studio-focus inline-flex h-7 items-center gap-1 rounded-lg border border-hairline bg-obsidian-1 px-2.5 text-xs text-ink-secondary hover:border-hairline-strong hover:text-ink-primary"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            <span>Add MCP Server</span>
          </button>
        </div>

        {adding && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-hairline-strong bg-obsidian-1 p-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Server name (e.g. github)"
              aria-label="MCP server name"
              className="studio-focus w-40 rounded-lg border border-hairline bg-obsidian-0 px-2.5 py-1.5 font-mono text-xs text-ink-primary"
            />
            <select
              value={transport}
              onChange={(e) => setTransport(e.target.value as "http" | "stdio")}
              aria-label="MCP transport"
              className="studio-focus rounded-lg border border-hairline bg-obsidian-0 px-2.5 py-1.5 font-mono text-xs text-ink-primary"
            >
              <option value="http">HTTP URL</option>
              <option value="stdio">Stdio Command</option>
            </select>
            <input
              type="text"
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              placeholder={transport === "http" ? "https://mcp.example.com/sse" : "npx -y @modelcontextprotocol/server-github"}
              aria-label="MCP endpoint or command"
              className="studio-focus min-w-[200px] flex-1 rounded-lg border border-hairline bg-obsidian-0 px-2.5 py-1.5 font-mono text-xs text-ink-primary"
            />
            <button
              type="button"
              disabled={!name.trim() || !endpoint.trim()}
              onClick={() => void handleSubmitAdd()}
              className="studio-focus rounded-lg bg-porcelain px-3 py-1.5 text-xs font-medium text-[#141110] hover:bg-white disabled:opacity-45"
            >
              Save
            </button>
          </div>
        )}

        {filteredServers.length === 0 ? (
          <p className="rounded-xl border border-hairline bg-obsidian-1 p-5 text-xs text-ink-tertiary">
            No MCP servers configured yet. Install from catalog below or add a custom server.
          </p>
        ) : (
          <div className="space-y-2">
            {filteredServers.map((server) => {
              const busy = busyName === server.name;
              const testMsg = testResults[server.name];
              return (
                <div
                  key={server.name}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-obsidian-1 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-medium text-ink-primary">{server.name}</span>
                      <span className="rounded-full border border-hairline bg-obsidian-0 px-2 py-0.5 font-mono text-[10px] text-ink-tertiary uppercase">
                        {server.transport}
                      </span>
                      {server.toolsCount !== null && (
                        <span className="font-mono text-[10.5px] text-emerald-400">
                          {server.toolsCount} tools
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[11px] text-ink-tertiary">
                      {server.url ?? server.command ?? "Configured locally"}
                    </div>
                    {testMsg && (
                      <div className="mt-1 font-mono text-[11px] text-apricot">{testMsg}</div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onTestServer(server.name)}
                      className="studio-focus inline-flex h-7 items-center gap-1 rounded-lg border border-hairline bg-obsidian-0 px-2.5 text-[11px] text-ink-secondary hover:border-hairline-strong hover:text-ink-primary disabled:opacity-45"
                    >
                      <Play className="h-3 w-3" aria-hidden="true" />
                      <span>Test</span>
                    </button>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={server.enabled}
                      aria-label={`Toggle MCP server ${server.name}`}
                      disabled={busy}
                      onClick={() => onToggleServer(server.name, !server.enabled)}
                      className={`studio-focus relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-45 ${
                        server.enabled ? "bg-apricot" : "bg-obsidian-3"
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 rounded-full bg-porcelain transition-transform ${
                          server.enabled ? "translate-x-4.5" : "translate-x-1"
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onRemoveServer(server.name)}
                      aria-label={`Remove MCP server ${server.name}`}
                      className="studio-focus inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-tertiary hover:bg-obsidian-2 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {filteredCatalog.length > 0 && (
        <section className="border-t border-hairline pt-6">
          <h2 className="mb-3 text-xs font-semibold text-ink-primary">
            MCP Catalog ({filteredCatalog.length})
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredCatalog.map((entry) => {
              const busy = busyName === entry.name;
              return (
                <div
                  key={entry.name}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-hairline bg-obsidian-1/70 p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-semibold text-ink-primary">
                        {entry.name}
                      </span>
                      <span className="font-mono text-[10px] text-ink-tertiary uppercase">
                        {entry.transport}
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs text-ink-secondary">
                      {entry.description}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-hairline pt-3">
                    <span className="font-mono text-[10.5px] text-ink-tertiary">
                      Auth: {entry.authType}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onInstallCatalog(entry.name)}
                      className="studio-focus inline-flex h-7 items-center gap-1 rounded-lg bg-porcelain px-2.5 text-xs font-medium text-[#141110] hover:bg-white disabled:opacity-45"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      <span>{busy ? "Installing..." : "Install"}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

export interface ToolsSubTabProps {
  readonly toolsets: readonly ToolsetItem[];
  readonly query: string;
  readonly busyName: string | null;
  readonly onToggleToolset: (name: string, enabled: boolean) => void;
}

export function ToolsSubTab({
  toolsets,
  query,
  busyName,
  onToggleToolset,
}: ToolsSubTabProps) {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? toolsets.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.label.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q),
      )
    : toolsets;

  if (filtered.length === 0) {
    return (
      <p className="rounded-xl border border-hairline bg-obsidian-1 p-5 text-xs text-ink-tertiary">
        No matching toolsets found.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {filtered.map((ts) => {
        const busy = busyName === ts.name;
        return (
          <div
            key={ts.name}
            className="flex flex-col justify-between gap-3 rounded-2xl border border-hairline bg-obsidian-1 p-4"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[13px] font-semibold text-ink-primary">
                    {ts.label || ts.name}
                  </div>
                  <div className="mt-0.5 font-mono text-[10.5px] text-ink-tertiary">
                    {ts.name} · {ts.tools.length} tools
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={ts.enabled}
                  aria-label={`Toggle toolset ${ts.name}`}
                  disabled={busy}
                  onClick={() => onToggleToolset(ts.name, !ts.enabled)}
                  className={`studio-focus relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-45 ${
                    ts.enabled ? "bg-apricot" : "bg-obsidian-3"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-porcelain transition-transform ${
                      ts.enabled ? "translate-x-4.5" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-secondary">{ts.description}</p>
            </div>

            {ts.tools.length > 0 && (
              <div className="flex flex-wrap gap-1.5 border-t border-hairline pt-2.5">
                {ts.tools.slice(0, 6).map((toolName) => (
                  <span
                    key={toolName}
                    className="rounded-md border border-hairline bg-obsidian-0 px-2 py-0.5 font-mono text-[10.5px] text-ink-tertiary"
                  >
                    {toolName}
                  </span>
                ))}
                {ts.tools.length > 6 && (
                  <span className="font-mono text-[10.5px] text-ink-tertiary">
                    +{ts.tools.length - 6} more
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
