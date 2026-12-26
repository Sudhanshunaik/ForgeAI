import { Download, Trash2 } from "lucide-react";
import type { PluginCatalogEntry, PluginRow } from "@/data";

export interface PluginsSubTabProps {
  readonly plugins: readonly PluginRow[];
  readonly catalog: readonly PluginCatalogEntry[];
  readonly query: string;
  readonly busyName: string | null;
  readonly onTogglePlugin: (name: string, enable: boolean) => void;
  readonly onInstallCatalog: (entry: PluginCatalogEntry) => void;
  readonly onRemovePlugin: (name: string) => void;
}

export function PluginsSubTab({
  plugins,
  catalog,
  query,
  busyName,
  onTogglePlugin,
  onInstallCatalog,
  onRemovePlugin,
}: PluginsSubTabProps) {
  const q = query.trim().toLowerCase();
  const filteredInstalled = q
    ? plugins.filter(
        (p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q),
      )
    : plugins;

  const filteredCatalog = catalog.filter((c) => {
    if (c.installed) return false;
    if (!q) return true;
    return c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold text-ink-primary">
            Installed Plugins ({filteredInstalled.length})
          </h2>
        </div>

        {filteredInstalled.length === 0 ? (
          <p className="rounded-xl border border-hairline bg-obsidian-1 p-5 text-xs text-ink-tertiary">
            No matching installed plugins found.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filteredInstalled.map((plugin) => {
              const enabled = plugin.runtimeStatus === "enabled";
              const busy = busyName === plugin.name;
              return (
                <div
                  key={plugin.name}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-hairline bg-obsidian-1 p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-semibold text-ink-primary">
                          {plugin.name}
                        </div>
                        <div className="mt-0.5 font-mono text-[10.5px] text-ink-tertiary">
                          v{plugin.version} · {plugin.source}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] ${
                          enabled
                            ? "border border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                            : "border border-hairline bg-obsidian-2 text-ink-tertiary"
                        }`}
                      >
                        {plugin.runtimeStatus}
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                      {plugin.description || "Local Hermes agent plugin."}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-hairline pt-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={`Toggle plugin ${plugin.name}`}
                      disabled={busy}
                      onClick={() => onTogglePlugin(plugin.name, !enabled)}
                      className={`studio-focus relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-45 ${
                        enabled ? "bg-apricot" : "bg-obsidian-3"
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 rounded-full bg-porcelain transition-transform ${
                          enabled ? "translate-x-4.5" : "translate-x-1"
                        }`}
                      />
                    </button>

                    {plugin.canRemove && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onRemovePlugin(plugin.name)}
                        aria-label={`Remove plugin ${plugin.name}`}
                        className="studio-focus inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-tertiary hover:bg-obsidian-2 hover:text-red-400 disabled:opacity-45"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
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
            Curated Catalog ({filteredCatalog.length})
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
                      <span className="rounded-full border border-hairline bg-obsidian-2 px-2 py-0.5 font-mono text-[10px] text-ink-tertiary uppercase">
                        {entry.tier}
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                      {entry.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-hairline pt-3">
                    <span className="truncate font-mono text-[10.5px] text-ink-tertiary">
                      {entry.capabilitySummary || entry.maintainer}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onInstallCatalog(entry)}
                      className="studio-focus inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg bg-porcelain px-2.5 text-xs font-medium text-[#141110] hover:bg-white disabled:opacity-45"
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
