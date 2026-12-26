import { useCallback, useEffect, useState } from "react";
import { Brain, Check, Cpu, KeyRound, RefreshCw, Server } from "lucide-react";
import type {
  EnvVarEntry,
  GatewayStatusData,
  HeadroomMetrics,
  LocalModelHardware,
  MemoryStatusData,
  ModelInfoData,
  ModelProviderOption,
  StudioApiClient,
  SystemStatsData,
} from "@/data";
import {
  KeysSettingsPanel,
  MemoryHeadroomPanel,
  ModelsSettingsPanel,
  SystemConfigPanel,
} from "./SettingsPanels";

export type SettingsSubTabId = "models" | "keys" | "memory" | "system";

const VALID_SUBTABS: readonly SettingsSubTabId[] = ["models", "keys", "memory", "system"];

export interface SettingsSectionProps {
  readonly api: StudioApiClient;
  readonly headroom: HeadroomMetrics;
  readonly activeSubTab: string | null;
  readonly onSelectSubTab: (subTab: SettingsSubTabId) => void;
  readonly onStudioRefresh: () => void;
}

export function SettingsSection({
  api,
  headroom,
  activeSubTab,
  onSelectSubTab,
  onStudioRefresh,
}: SettingsSectionProps) {
  const currentTab: SettingsSubTabId = (VALID_SUBTABS as readonly string[]).includes(
    activeSubTab ?? "",
  )
    ? (activeSubTab as SettingsSubTabId)
    : "models";

  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [modelInfo, setModelInfo] = useState<ModelInfoData | null>(null);
  const [modelOptions, setModelOptions] = useState<readonly ModelProviderOption[]>([]);
  const [hardware, setHardware] = useState<LocalModelHardware | null>(null);
  const [envVars, setEnvVars] = useState<readonly EnvVarEntry[]>([]);
  const [memory, setMemory] = useState<MemoryStatusData | null>(null);
  const [gateway, setGateway] = useState<GatewayStatusData | null>(null);
  const [stats, setStats] = useState<SystemStatsData | null>(null);
  const [rawConfig, setRawConfig] = useState<{ yaml: string; path: string }>({
    yaml: "",
    path: "config.yaml",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [mRes, oRes, hwRes, envRes, memRes, gwRes, stRes, cfgRes] = await Promise.allSettled([
      api.getModelInfo(),
      api.getModelOptions(),
      api.getLocalModelHardware(),
      api.listEnvVars(),
      api.getMemoryStatus(),
      api.getGatewayStatus(),
      api.getSystemStats(),
      api.getRawConfig(),
    ]);
    if (mRes.status === "fulfilled") setModelInfo(mRes.value);
    if (oRes.status === "fulfilled") setModelOptions(oRes.value);
    if (hwRes.status === "fulfilled") setHardware(hwRes.value);
    if (envRes.status === "fulfilled") setEnvVars(envRes.value);
    if (memRes.status === "fulfilled") setMemory(memRes.value);
    if (gwRes.status === "fulfilled") setGateway(gwRes.value);
    if (stRes.status === "fulfilled") setStats(stRes.value);
    if (cfgRes.status === "fulfilled") setRawConfig(cfgRes.value);
    setLoading(false);
  }, [api]);

  useEffect(() => {
    let cancelled = false;
    void Promise.allSettled([
      api.getModelInfo(),
      api.getModelOptions(),
      api.getLocalModelHardware(),
      api.listEnvVars(),
      api.getMemoryStatus(),
      api.getGatewayStatus(),
      api.getSystemStats(),
      api.getRawConfig(),
    ]).then(([mRes, oRes, hwRes, envRes, memRes, gwRes, stRes, cfgRes]) => {
      if (cancelled) return;
      if (mRes.status === "fulfilled") setModelInfo(mRes.value);
      if (oRes.status === "fulfilled") setModelOptions(oRes.value);
      if (hwRes.status === "fulfilled") setHardware(hwRes.value);
      if (envRes.status === "fulfilled") setEnvVars(envRes.value);
      if (memRes.status === "fulfilled") setMemory(memRes.value);
      if (gwRes.status === "fulfilled") setGateway(gwRes.value);
      if (stRes.status === "fulfilled") setStats(stRes.value);
      if (cfgRes.status === "fulfilled") setRawConfig(cfgRes.value);
    });
    return () => {
      cancelled = true;
    };
  }, [api]);

  const runMutation = async (fn: () => Promise<void>, successMessage: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await loadAll();
      onStudioRefresh();
      setNotice(successMessage);
      setTimeout(() => setNotice((curr) => (curr === successMessage ? null : curr)), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Settings update failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-obsidian-0 md:flex-row">
      {/* Left Settings Sub-Navigation */}
      <aside
        aria-label="Settings categories"
        className="w-full shrink-0 border-b border-hairline bg-obsidian-1 p-3 md:w-56 md:border-r md:border-b-0"
      >
        <div className="mb-3 flex items-center justify-between px-2">
          <h1 className="text-xs font-semibold text-ink-primary">Settings</h1>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadAll()}
            aria-label="Refresh settings"
            className="studio-focus inline-flex h-6 w-6 items-center justify-center rounded-md text-ink-tertiary hover:bg-obsidian-2 hover:text-ink-primary"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          </button>
        </div>

        <nav className="flex gap-1 overflow-x-auto md:flex-col">
          {(
            [
              { id: "models", label: "Models & Local LLMs", icon: Cpu },
              { id: "keys", label: "Providers & Keys", icon: KeyRound },
              { id: "memory", label: "Memory & Headroom", icon: Brain },
              { id: "system", label: "System & Config", icon: Server },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = currentTab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onSelectSubTab(id)}
                className={`studio-focus flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-obsidian-3 text-ink-primary"
                    : "text-ink-tertiary hover:bg-white/[0.04] hover:text-ink-primary"
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${active ? "text-apricot" : "text-ink-tertiary"}`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Settings Content */}
      <section aria-label="Settings detail" className="flex min-h-0 min-w-0 flex-1 flex-col">
        {(notice || error) && (
          <div
            className={`shrink-0 border-b px-6 py-2 text-xs ${
              error
                ? "border-red-400/25 bg-red-500/10 text-red-300"
                : "border-emerald-400/25 bg-emerald-500/10 text-emerald-300"
            }`}
          >
            {error ? (
              error
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {notice}
              </span>
            )}
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
          {currentTab === "models" && (
            <ModelsSettingsPanel
              key={`${modelInfo?.provider ?? ""}:${modelInfo?.model ?? ""}`}
              modelInfo={modelInfo}
              options={modelOptions}
              hardware={hardware}
              busy={busy}
              onSelectMainModel={(provider, model) =>
                void runMutation(() => api.setMainModel(provider, model), "Primary model updated")
              }
            />
          )}

          {currentTab === "keys" && (
            <KeysSettingsPanel
              envVars={envVars}
              busy={busy}
              onSaveKey={(key, value) =>
                void runMutation(() => api.setEnvVar(key, value), `Saved ${key}`)
              }
              onDeleteKey={(key) =>
                void runMutation(() => api.deleteEnvVar(key), `Removed ${key}`)
              }
            />
          )}

          {currentTab === "memory" && (
            <MemoryHeadroomPanel
              memory={memory}
              headroom={headroom}
              busy={busy}
              onSelectMemoryProvider={(provider) =>
                void runMutation(
                  () => api.setMemoryProvider(provider),
                  `Switched memory provider to ${provider}`,
                )
              }
            />
          )}

          {currentTab === "system" && (
            <SystemConfigPanel
              key={rawConfig.yaml.slice(0, 64)}
              gateway={gateway}
              stats={stats}
              rawYaml={rawConfig.yaml}
              configPath={rawConfig.path}
              busy={busy}
              onGatewayAction={(action) =>
                void runMutation(() => api.gatewayAction(action), `Gateway ${action} requested`)
              }
              onRunOpsCheck={(kind) =>
                void runMutation(async () => {
                  const res = await api.runOpsCheck(kind);
                  if (!res.ok) throw new Error(res.message);
                }, `${kind} triggered`)
              }
              onSaveRawYaml={(yaml) =>
                void runMutation(() => api.saveRawConfig(yaml), "config.yaml saved")
              }
            />
          )}
        </div>
      </section>
    </div>
  );
}
