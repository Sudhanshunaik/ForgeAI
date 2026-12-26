import { useState } from "react";
import { Cpu, KeyRound, Play, RotateCw, Save, ShieldCheck, Square, Trash2 } from "lucide-react";
import type {
  EnvVarEntry,
  GatewayStatusData,
  HeadroomMetrics,
  LocalModelHardware,
  MemoryStatusData,
  ModelInfoData,
  ModelProviderOption,
  SystemStatsData,
} from "@/data";

export function ModelsSettingsPanel({
  modelInfo,
  options,
  hardware,
  busy,
  onSelectMainModel,
}: {
  readonly modelInfo: ModelInfoData | null;
  readonly options: readonly ModelProviderOption[];
  readonly hardware: LocalModelHardware | null;
  readonly busy: boolean;
  readonly onSelectMainModel: (provider: string, model: string) => void;
}) {
  const [provider, setProvider] = useState(modelInfo?.provider ?? options[0]?.id ?? "local");
  const [model, setModel] = useState(modelInfo?.model ?? "");

  const selectedProviderOpt = options.find((o) => o.id === provider);
  const vramPct =
    hardware?.vramTotalGb && hardware.vramUsedGb !== null
      ? Math.min(100, Math.round((hardware.vramUsedGb / hardware.vramTotalGb) * 100))
      : null;

  return (
    <div className="max-w-3xl space-y-6">
      {/* Active Main Model */}
      <div className="rounded-2xl border border-hairline bg-obsidian-1 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-ink-primary">Active Primary Model</div>
            <div className="mt-1 font-mono text-sm text-apricot">
              {modelInfo ? `${modelInfo.provider} / ${modelInfo.model}` : "Not loaded"}
            </div>
          </div>
          {modelInfo && modelInfo.contextLength > 0 && (
            <span className="rounded-full border border-hairline bg-obsidian-0 px-2.5 py-1 font-mono text-[11px] text-ink-secondary">
              {(modelInfo.contextLength / 1000).toFixed(0)}k context
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <select
            aria-label="Model provider"
            value={provider}
            onChange={(e) => {
              const nextProv = e.target.value;
              setProvider(nextProv);
              const firstModel = options.find((o) => o.id === nextProv)?.models[0];
              if (firstModel) setModel(firstModel);
            }}
            className="studio-focus rounded-lg border border-hairline bg-obsidian-0 px-3 py-2 font-mono text-xs text-ink-primary"
          >
            {options.length === 0 ? (
              <option value={provider}>{provider}</option>
            ) : (
              options.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label} {opt.configured ? "✓" : ""}
                </option>
              ))
            )}
          </select>

          <input
            type="text"
            aria-label="Model identifier"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            list="forge-model-suggestions"
            placeholder="deepseek-v4-flash"
            className="studio-focus rounded-lg border border-hairline bg-obsidian-0 px-3 py-2 font-mono text-xs text-ink-primary sm:col-span-2"
          />
          <datalist id="forge-model-suggestions">
            {(selectedProviderOpt?.models ?? []).map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </div>

        <div className="mt-3 flex justify-end">
          <button
            type="button"
            disabled={busy || !model.trim()}
            onClick={() => onSelectMainModel(provider, model.trim())}
            className="studio-focus inline-flex h-8 items-center gap-1.5 rounded-lg bg-porcelain px-3.5 text-xs font-medium text-[#141110] hover:bg-white disabled:opacity-45"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Set Primary Model</span>
          </button>
        </div>
      </div>

      {/* Local LLM Hardware Bar */}
      <div className="rounded-2xl border border-hairline bg-obsidian-1 p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
            <Cpu className="h-4 w-4 text-apricot" aria-hidden="true" />
            <span>Local Model Runtime & Hardware</span>
          </div>
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
              hardware?.runtimeRunning
                ? "border border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                : "border border-hairline bg-obsidian-0 text-ink-tertiary"
            }`}
          >
            {hardware?.runtimeRunning ? "Runtime Active" : "Runtime Standby"}
          </span>
        </div>

        <div className="mt-3 space-y-2 text-xs text-ink-secondary">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11.5px]">
            <span>{hardware?.gpuName ?? "Local CPU / Unified Memory"}</span>
            <span>
              {hardware?.vramTotalGb
                ? `${hardware.vramUsedGb ?? 0} / ${hardware.vramTotalGb} GB VRAM`
                : hardware?.ramTotalGb
                  ? `${hardware.ramTotalGb} GB System RAM`
                  : "Hardware telemetry unavailable"}
            </span>
          </div>
          {vramPct !== null && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-obsidian-0">
              <div
                className="h-full rounded-full bg-apricot transition-all"
                style={{ width: `${vramPct}%` }}
              />
            </div>
          )}
          {hardware?.activeModel && (
            <div className="font-mono text-[11px] text-ink-tertiary">
              Loaded local weights: <span className="text-ink-primary">{hardware.activeModel}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function KeysSettingsPanel({
  envVars,
  busy,
  onSaveKey,
  onDeleteKey,
}: {
  readonly envVars: readonly EnvVarEntry[];
  readonly busy: boolean;
  readonly onSaveKey: (key: string, value: string) => void;
  readonly onDeleteKey: (key: string) => void;
}) {
  const [newKey, setNewKey] = useState("");
  const [newVal, setNewVal] = useState("");
  const [filter, setFilter] = useState("");
  const [onlySet, setOnlySet] = useState(false);

  const q = filter.trim().toLowerCase();
  const visibleVars = envVars.filter((entry) => {
    if (onlySet && !entry.isSet) return false;
    if (!q) return true;
    return (
      entry.key.toLowerCase().includes(q) ||
      entry.description.toLowerCase().includes(q) ||
      entry.category.toLowerCase().includes(q)
    );
  });

  const handleAdd = () => {
    if (!newKey.trim() || !newVal.trim()) return;
    onSaveKey(newKey.trim(), newVal.trim());
    setNewKey("");
    setNewVal("");
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-hairline bg-obsidian-1 p-4">
        <KeyRound className="h-4 w-4 shrink-0 text-apricot" aria-hidden="true" />
        <input
          type="text"
          value={newKey}
          onChange={(e) => setNewKey(e.target.value)}
          placeholder="ENV_KEY_NAME"
          aria-label="Environment key name"
          className="studio-focus w-48 rounded-lg border border-hairline bg-obsidian-0 px-2.5 py-1.5 font-mono text-xs text-ink-primary"
        />
        <input
          type="password"
          value={newVal}
          onChange={(e) => setNewVal(e.target.value)}
          placeholder="Secret value..."
          aria-label="Environment key value"
          className="studio-focus min-w-[180px] flex-1 rounded-lg border border-hairline bg-obsidian-0 px-2.5 py-1.5 font-mono text-xs text-ink-primary"
        />
        <button
          type="button"
          disabled={busy || !newKey.trim() || !newVal.trim()}
          onClick={handleAdd}
          className="studio-focus rounded-lg bg-porcelain px-3 py-1.5 text-xs font-medium text-[#141110] hover:bg-white disabled:opacity-45"
        >
          Save Key
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={`Filter ${envVars.length} keys (e.g. OPENROUTER, DEEPSEEK)...`}
          aria-label="Filter environment keys"
          className="studio-focus min-w-[220px] flex-1 rounded-lg border border-hairline bg-obsidian-1 px-3 py-1.5 text-xs text-ink-primary placeholder:text-ink-tertiary"
        />
        <button
          type="button"
          aria-pressed={onlySet}
          onClick={() => setOnlySet((v) => !v)}
          className={`studio-focus rounded-lg border px-3 py-1.5 text-xs transition-colors ${
            onlySet
              ? "border-apricot/45 bg-apricot/15 text-apricot"
              : "border-hairline bg-obsidian-1 text-ink-secondary hover:text-ink-primary"
          }`}
        >
          Configured only ({envVars.filter((v) => v.isSet).length})
        </button>
      </div>

      {visibleVars.length === 0 ? (
        <p className="rounded-xl border border-hairline bg-obsidian-1 p-5 text-xs text-ink-tertiary">
          No matching environment keys.
        </p>
      ) : (
        <div className="divide-y divide-hairline rounded-2xl border border-hairline bg-obsidian-1">
          {visibleVars.map((entry) => (
            <div
              key={entry.key}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-medium text-ink-primary">{entry.key}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                      entry.isSet
                        ? "border border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                        : "border border-hairline bg-obsidian-0 text-ink-tertiary"
                    }`}
                  >
                    {entry.isSet ? entry.redactedValue ?? "set" : "unset"}
                  </span>
                </div>
                {entry.description && (
                  <p className="mt-0.5 text-[11px] text-ink-tertiary">{entry.description}</p>
                )}
              </div>

              {entry.isSet && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onDeleteKey(entry.key)}
                  aria-label={`Delete key ${entry.key}`}
                  className="studio-focus inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-tertiary hover:bg-obsidian-2 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MemoryHeadroomPanel({
  memory,
  headroom,
  busy,
  onSelectMemoryProvider,
}: {
  readonly memory: MemoryStatusData | null;
  readonly headroom: HeadroomMetrics;
  readonly busy: boolean;
  readonly onSelectMemoryProvider: (provider: string) => void;
}) {
  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-2xl border border-hairline bg-obsidian-1 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-ink-primary">Headroom Context Compression</h2>
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
              headroom.online
                ? "border border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                : "border border-hairline bg-obsidian-0 text-ink-tertiary"
            }`}
          >
            {headroom.online ? `-${headroom.savingsPct.toFixed(1)}% tokens` : "Offline"}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Requests", value: String(headroom.requestsTotal) },
            { label: "Compressions", value: String(headroom.compressCalls) },
            { label: "Tokens Saved", value: headroom.tokensSaved.toLocaleString() },
            { label: "Savings", value: `${headroom.savingsPct.toFixed(1)}%` },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-hairline bg-obsidian-0 p-3">
              <div className="text-[10.5px] text-ink-tertiary">{stat.label}</div>
              <div className="mt-1 font-mono text-sm font-semibold text-ink-primary">
                {stat.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-hairline bg-obsidian-1 p-5">
        <h2 className="text-xs font-semibold text-ink-primary">
          Memory Provider (Active: <span className="font-mono text-apricot">{memory?.active ?? "builtin"}</span>)
        </h2>
        <div className="mt-3 space-y-2">
          {(memory?.providers ?? []).map((p) => {
            const active = memory?.active === p.name;
            return (
              <div
                key={p.name}
                className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                  active ? "border-apricot/45 bg-obsidian-2" : "border-hairline bg-obsidian-0/70"
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-ink-primary">{p.name}</div>
                  <p className="mt-0.5 text-[11px] text-ink-tertiary">{p.description}</p>
                </div>
                <button
                  type="button"
                  disabled={busy || active || !p.available}
                  onClick={() => onSelectMemoryProvider(p.name)}
                  className="studio-focus shrink-0 rounded-lg border border-hairline bg-obsidian-1 px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:text-ink-primary disabled:opacity-45"
                >
                  {active ? "Active" : "Activate"}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function SystemConfigPanel({
  gateway,
  stats,
  rawYaml,
  configPath,
  busy,
  onGatewayAction,
  onRunOpsCheck,
  onSaveRawYaml,
}: {
  readonly gateway: GatewayStatusData | null;
  readonly stats: SystemStatsData | null;
  readonly rawYaml: string;
  readonly configPath: string;
  readonly busy: boolean;
  readonly onGatewayAction: (action: "start" | "stop" | "restart") => void;
  readonly onRunOpsCheck: (kind: "doctor" | "security-audit") => void;
  readonly onSaveRawYaml: (yaml: string) => void;
}) {
  const [yamlDraft, setYamlDraft] = useState(rawYaml);

  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-2xl border border-hairline bg-obsidian-1 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xs font-semibold text-ink-primary">Hermes Gateway Daemon</h2>
            <p className="mt-0.5 font-mono text-[11px] text-ink-tertiary">
              {gateway
                ? `v${gateway.version} · ${gateway.running ? "Running" : "Stopped"} · ${gateway.activeSessions} active sessions`
                : "Gateway status unavailable"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => onGatewayAction("start")}
              className="studio-focus inline-flex h-7 items-center gap-1 rounded-lg border border-hairline bg-obsidian-0 px-2.5 text-xs text-emerald-300 hover:border-hairline-strong"
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              Start
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onGatewayAction("restart")}
              className="studio-focus inline-flex h-7 items-center gap-1 rounded-lg border border-hairline bg-obsidian-0 px-2.5 text-xs text-apricot hover:border-hairline-strong"
            >
              <RotateCw className="h-3 w-3" aria-hidden="true" />
              Restart
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onGatewayAction("stop")}
              className="studio-focus inline-flex h-7 items-center gap-1 rounded-lg border border-hairline bg-obsidian-0 px-2.5 text-xs text-red-300 hover:border-hairline-strong"
            >
              <Square className="h-3 w-3" aria-hidden="true" />
              Stop
            </button>
          </div>
        </div>

        {stats && (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-hairline bg-obsidian-0 p-3">
              <div className="text-[10.5px] text-ink-tertiary">Host</div>
              <div className="mt-1 truncate font-mono text-xs text-ink-primary">
                {stats.hostname} ({stats.arch})
              </div>
            </div>
            <div className="rounded-xl border border-hairline bg-obsidian-0 p-3">
              <div className="text-[10.5px] text-ink-tertiary">CPU</div>
              <div className="mt-1 font-mono text-xs text-ink-primary">
                {stats.cpuPercent !== null ? `${stats.cpuPercent.toFixed(0)}%` : "—"}
              </div>
            </div>
            <div className="rounded-xl border border-hairline bg-obsidian-0 p-3">
              <div className="text-[10.5px] text-ink-tertiary">Memory</div>
              <div className="mt-1 font-mono text-xs text-ink-primary">
                {stats.memoryUsedGb !== null && stats.memoryTotalGb !== null
                  ? `${stats.memoryUsedGb}/${stats.memoryTotalGb} GB`
                  : "—"}
              </div>
            </div>
            <div className="rounded-xl border border-hairline bg-obsidian-0 p-3">
              <div className="text-[10.5px] text-ink-tertiary">Disk</div>
              <div className="mt-1 font-mono text-xs text-ink-primary">
                {stats.diskPercent !== null ? `${stats.diskPercent.toFixed(0)}%` : "—"}
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2 border-t border-hairline pt-4">
          <button
            type="button"
            disabled={busy}
            onClick={() => onRunOpsCheck("doctor")}
            className="studio-focus inline-flex h-7 items-center gap-1.5 rounded-lg border border-hairline bg-obsidian-0 px-3 text-xs text-ink-secondary hover:text-ink-primary"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            Run Doctor
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onRunOpsCheck("security-audit")}
            className="studio-focus inline-flex h-7 items-center gap-1.5 rounded-lg border border-hairline bg-obsidian-0 px-3 text-xs text-ink-secondary hover:text-ink-primary"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-apricot" aria-hidden="true" />
            Security Audit
          </button>
        </div>
      </div>

      {/* Raw config.yaml */}
      <div className="rounded-2xl border border-hairline bg-obsidian-1 p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold text-ink-primary">Raw Configuration</h2>
            <p className="font-mono text-[10.5px] text-ink-tertiary">{configPath}</p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => onSaveRawYaml(yamlDraft)}
            className="studio-focus inline-flex h-7 items-center gap-1.5 rounded-lg bg-porcelain px-3 text-xs font-medium text-[#141110] hover:bg-white disabled:opacity-45"
          >
            <Save className="h-3 w-3" aria-hidden="true" />
            Save config.yaml
          </button>
        </div>
        <textarea
          aria-label="Raw config.yaml editor"
          rows={12}
          value={yamlDraft}
          onChange={(e) => setYamlDraft(e.target.value)}
          className="studio-focus mt-3 w-full resize-y rounded-xl border border-hairline bg-obsidian-0 p-3 font-mono text-xs leading-relaxed text-ink-primary"
        />
      </div>
    </div>
  );
}
