import { useCallback, useEffect, useState } from "react";
import { Check, Clock, Copy, Play, Plus, Radio, RefreshCw, Trash2, Webhook } from "lucide-react";
import { AGENT_PROFILE_IDS } from "@/dots";
import type {
  CronBlueprintItem,
  CronJobItem,
  MessagingChannelItem,
  StudioApiClient,
  WebhookItem,
} from "@/data";

export type AutomationsSubTabId = "schedules" | "webhooks" | "channels";

const VALID_SUBTABS: readonly AutomationsSubTabId[] = ["schedules", "webhooks", "channels"];

export interface AutomationsSectionProps {
  readonly api: StudioApiClient;
  readonly activeSubTab: string | null;
  readonly onSelectSubTab: (subTab: AutomationsSubTabId) => void;
}

export function AutomationsSection({
  api,
  activeSubTab,
  onSelectSubTab,
}: AutomationsSectionProps) {
  const currentTab: AutomationsSubTabId = (VALID_SUBTABS as readonly string[]).includes(
    activeSubTab ?? "",
  )
    ? (activeSubTab as AutomationsSubTabId)
    : "schedules";

  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Cron state
  const [jobs, setJobs] = useState<readonly CronJobItem[]>([]);
  const [blueprints, setBlueprints] = useState<readonly CronBlueprintItem[]>([]);
  const [creatingJob, setCreatingJob] = useState(false);
  const [jobName, setJobName] = useState("");
  const [jobSchedule, setJobSchedule] = useState("every 6h");
  const [jobPrompt, setJobPrompt] = useState("");
  const [jobProfile, setJobProfile] = useState("manager");

  // Webhooks state
  const [webhooksEnabled, setWebhooksEnabled] = useState(false);
  const [webhooks, setWebhooks] = useState<readonly WebhookItem[]>([]);
  const [creatingWebhook, setCreatingWebhook] = useState(false);
  const [whName, setWhName] = useState("");
  const [whPrompt, setWhPrompt] = useState("");
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  // Channels state
  const [channels, setChannels] = useState<readonly MessagingChannelItem[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [jRes, bRes, wRes, cRes] = await Promise.allSettled([
      api.listCronJobs(),
      api.listCronBlueprints(),
      api.listWebhooks(),
      api.listChannels(),
    ]);
    if (jRes.status === "fulfilled") setJobs(jRes.value);
    if (bRes.status === "fulfilled") setBlueprints(bRes.value);
    if (wRes.status === "fulfilled") {
      setWebhooksEnabled(wRes.value.enabled);
      setWebhooks(wRes.value.routes);
    }
    if (cRes.status === "fulfilled") setChannels(cRes.value);
    setLoading(false);
  }, [api]);

  useEffect(() => {
    let cancelled = false;
    void Promise.allSettled([
      api.listCronJobs(),
      api.listCronBlueprints(),
      api.listWebhooks(),
      api.listChannels(),
    ]).then(([jRes, bRes, wRes, cRes]) => {
      if (cancelled) return;
      if (jRes.status === "fulfilled") setJobs(jRes.value);
      if (bRes.status === "fulfilled") setBlueprints(bRes.value);
      if (wRes.status === "fulfilled") {
        setWebhooksEnabled(wRes.value.enabled);
        setWebhooks(wRes.value.routes);
      }
      if (cRes.status === "fulfilled") setChannels(cRes.value);
    });
    return () => {
      cancelled = true;
    };
  }, [api]);

  const runAction = async (key: string, fn: () => Promise<void>, successMessage?: string) => {
    setBusyId(key);
    setError(null);
    try {
      await fn();
      await loadAll();
      if (successMessage) {
        setNotice(successMessage);
        setTimeout(() => setNotice((curr) => (curr === successMessage ? null : curr)), 2400);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Automation action failed");
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateJob = async () => {
    if (!jobName.trim() || !jobSchedule.trim() || !jobPrompt.trim()) return;
    await runAction(
      "create-job",
      async () => {
        await api.createCronJob({
          name: jobName.trim(),
          schedule: jobSchedule.trim(),
          prompt: jobPrompt.trim(),
          profile: jobProfile,
        });
        setJobName("");
        setJobPrompt("");
        setCreatingJob(false);
      },
      "Schedule created",
    );
  };

  const handleCreateWebhook = async () => {
    if (!whName.trim()) return;
    await runAction(
      "create-webhook",
      async () => {
        await api.createWebhook({
          name: whName.trim(),
          prompt: whPrompt.trim() || undefined,
        });
        setWhName("");
        setWhPrompt("");
        setCreatingWebhook(false);
      },
      "Webhook route created",
    );
  };

  const handleCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl((curr) => (curr === url ? null : curr)), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <section
      aria-label="Automations, Webhooks, and Channels"
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-obsidian-0"
    >
      {/* Header + Sub-Tabs */}
      <div className="shrink-0 border-b border-hairline px-6 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-sm font-semibold text-ink-primary">Automations</h1>
            <p className="mt-0.5 text-xs text-ink-tertiary">
              Scheduled agent cron jobs, inbound webhooks, and messaging channels (Telegram & WhatsApp).
            </p>
          </div>

          <div className="flex items-center gap-2">
            {notice && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {notice}
              </span>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadAll()}
              aria-label="Refresh automations"
              className="studio-focus inline-flex h-8 w-8 items-center justify-center rounded-lg border border-hairline bg-obsidian-1 text-ink-secondary hover:bg-obsidian-2 hover:text-ink-primary disabled:opacity-45"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Automation categories"
          className="mt-4 flex items-center gap-1 overflow-x-auto"
        >
          {(
            [
              { id: "schedules", label: `Schedules (${jobs.length})`, icon: Clock },
              { id: "webhooks", label: `Webhooks (${webhooks.length})`, icon: Webhook },
              { id: "channels", label: `Channels (${channels.length})`, icon: Radio },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = currentTab === id;
            return (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onSelectSubTab(id)}
                className={`studio-focus inline-flex items-center gap-1.5 border-b-[1.5px] px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "border-apricot text-ink-primary"
                    : "border-transparent text-ink-tertiary hover:text-ink-secondary"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{label}</span>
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
        {currentTab === "schedules" && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-ink-primary">Scheduled Agent Jobs</h2>
              <button
                type="button"
                onClick={() => setCreatingJob((v) => !v)}
                className="studio-focus inline-flex h-8 items-center gap-1.5 rounded-lg bg-porcelain px-3 text-xs font-medium text-[#141110] hover:bg-white"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>New Trigger</span>
              </button>
            </div>

            {creatingJob && (
              <div className="space-y-3 rounded-2xl border border-hairline-strong bg-obsidian-1 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={jobName}
                    onChange={(e) => setJobName(e.target.value)}
                    placeholder="Job name (e.g. Nightly Security Audit)"
                    aria-label="Schedule name"
                    className="studio-focus rounded-lg border border-hairline bg-obsidian-0 px-3 py-2 text-xs text-ink-primary"
                  />
                  <input
                    type="text"
                    value={jobSchedule}
                    onChange={(e) => setJobSchedule(e.target.value)}
                    placeholder="0 2 * * * or every 6h"
                    aria-label="Cron schedule expression"
                    className="studio-focus rounded-lg border border-hairline bg-obsidian-0 px-3 py-2 font-mono text-xs text-ink-primary"
                  />
                  <select
                    value={jobProfile}
                    onChange={(e) => setJobProfile(e.target.value)}
                    aria-label="Target agent profile"
                    className="studio-focus rounded-lg border border-hairline bg-obsidian-0 px-3 py-2 font-mono text-xs text-ink-primary"
                  >
                    {AGENT_PROFILE_IDS.map((id) => (
                      <option key={id} value={id}>
                        {id}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={jobPrompt}
                  onChange={(e) => setJobPrompt(e.target.value)}
                  placeholder="Instruction prompt the agent executes on schedule..."
                  aria-label="Schedule prompt"
                  className="studio-focus w-full rounded-lg border border-hairline bg-obsidian-0 px-3 py-2 text-xs text-ink-primary"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCreatingJob(false)}
                    className="studio-focus rounded-lg border border-hairline px-3 py-1.5 text-xs text-ink-secondary hover:text-ink-primary"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busyId === "create-job" || !jobName.trim() || !jobPrompt.trim()}
                    onClick={() => void handleCreateJob()}
                    className="studio-focus rounded-lg bg-porcelain px-3.5 py-1.5 text-xs font-medium text-[#141110] hover:bg-white disabled:opacity-45"
                  >
                    Create Schedule
                  </button>
                </div>
              </div>
            )}

            {jobs.length === 0 ? (
              <p className="rounded-xl border border-hairline bg-obsidian-1 p-5 text-xs text-ink-tertiary">
                No scheduled jobs yet. Click New Trigger to run recurring audits, digests, or triage.
              </p>
            ) : (
              <div className="space-y-2.5">
                {jobs.map((job) => {
                  const busy = busyId === job.id;
                  return (
                    <div
                      key={job.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-hairline bg-obsidian-1 px-4 py-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              job.enabled ? "bg-emerald-400" : "bg-zinc-600"
                            }`}
                          />
                          <span className="text-[13px] font-semibold text-ink-primary">
                            {job.name}
                          </span>
                          <span className="rounded-full border border-hairline bg-obsidian-0 px-2 py-0.5 font-mono text-[10px] text-ink-tertiary">
                            {job.scheduleDisplay}
                          </span>
                          <span className="font-mono text-[10.5px] text-apricot">{job.profile}</span>
                        </div>
                        <p className="mt-1 line-clamp-1 text-xs text-ink-secondary">{job.prompt}</p>
                        {job.lastError && (
                          <p className="mt-1 font-mono text-[11px] text-red-300">{job.lastError}</p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(
                              job.id,
                              () => api.triggerCronJob(job.id, job.profile),
                              `Triggered ${job.name}`,
                            )
                          }
                          className="studio-focus inline-flex h-7 items-center gap-1 rounded-lg border border-hairline bg-obsidian-0 px-2.5 text-[11px] text-ink-secondary hover:border-hairline-strong hover:text-ink-primary disabled:opacity-45"
                        >
                          <Play className="h-3 w-3" aria-hidden="true" />
                          <span>Run now</span>
                        </button>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={job.enabled}
                          aria-label={`Toggle schedule ${job.name}`}
                          disabled={busy}
                          onClick={() =>
                            void runAction(job.id, () =>
                              job.enabled
                                ? api.pauseCronJob(job.id, job.profile)
                                : api.resumeCronJob(job.id, job.profile),
                            )
                          }
                          className={`studio-focus relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-45 ${
                            job.enabled ? "bg-emerald-400" : "bg-obsidian-3"
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 rounded-full bg-porcelain transition-transform ${
                              job.enabled ? "translate-x-4.5" : "translate-x-1"
                            }`}
                          />
                        </button>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void runAction(
                              job.id,
                              () => api.deleteCronJob(job.id, job.profile),
                              "Schedule deleted",
                            )
                          }
                          aria-label={`Delete schedule ${job.name}`}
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

            {blueprints.length > 0 && (
              <div className="border-t border-hairline pt-5">
                <h3 className="mb-2.5 text-xs font-semibold text-ink-primary">
                  Starter Blueprints ({blueprints.length})
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {blueprints.slice(0, 6).map((bp) => (
                    <button
                      key={bp.key}
                      type="button"
                      onClick={() => {
                        setJobName(bp.title);
                        setJobPrompt(bp.description);
                        setCreatingJob(true);
                      }}
                      className="studio-focus rounded-xl border border-hairline bg-obsidian-1/70 p-3.5 text-left transition-colors hover:border-hairline-strong hover:bg-obsidian-2"
                    >
                      <div className="text-xs font-medium text-ink-primary">{bp.title}</div>
                      <p className="mt-1 line-clamp-2 text-[11px] text-ink-tertiary">
                        {bp.description}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {currentTab === "webhooks" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-semibold text-ink-primary">Inbound Webhooks</h2>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                    webhooksEnabled
                      ? "border border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                      : "border border-hairline bg-obsidian-2 text-ink-tertiary"
                  }`}
                >
                  {webhooksEnabled ? "Enabled" : "Disabled"}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {!webhooksEnabled && (
                  <button
                    type="button"
                    onClick={() =>
                      void runAction("enable-wh", () => api.enableWebhooks(), "Webhooks enabled")
                    }
                    className="studio-focus inline-flex h-8 items-center rounded-lg border border-apricot/40 bg-apricot/15 px-3 text-xs font-medium text-apricot hover:bg-apricot/25"
                  >
                    Enable Webhooks
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCreatingWebhook((v) => !v)}
                  className="studio-focus inline-flex h-8 items-center gap-1.5 rounded-lg bg-porcelain px-3 text-xs font-medium text-[#141110] hover:bg-white"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>New Webhook</span>
                </button>
              </div>
            </div>

            {creatingWebhook && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-hairline-strong bg-obsidian-1 p-3">
                <input
                  type="text"
                  value={whName}
                  onChange={(e) => setWhName(e.target.value)}
                  placeholder="Route name (e.g. github-pr)"
                  aria-label="Webhook route name"
                  className="studio-focus w-48 rounded-lg border border-hairline bg-obsidian-0 px-2.5 py-1.5 font-mono text-xs text-ink-primary"
                />
                <input
                  type="text"
                  value={whPrompt}
                  onChange={(e) => setWhPrompt(e.target.value)}
                  placeholder="Prompt template on trigger..."
                  aria-label="Webhook prompt"
                  className="studio-focus min-w-[200px] flex-1 rounded-lg border border-hairline bg-obsidian-0 px-2.5 py-1.5 text-xs text-ink-primary"
                />
                <button
                  type="button"
                  disabled={!whName.trim()}
                  onClick={() => void handleCreateWebhook()}
                  className="studio-focus rounded-lg bg-porcelain px-3 py-1.5 text-xs font-medium text-[#141110] hover:bg-white disabled:opacity-45"
                >
                  Create
                </button>
              </div>
            )}

            {webhooks.length === 0 ? (
              <p className="rounded-xl border border-hairline bg-obsidian-1 p-5 text-xs text-ink-tertiary">
                No webhook subscriptions configured yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {webhooks.map((wh) => (
                  <div
                    key={wh.name}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-obsidian-1 px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-medium text-ink-primary">{wh.name}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-ink-tertiary">
                        <span className="truncate">{wh.url}</span>
                        {wh.url && (
                          <button
                            type="button"
                            onClick={() => void handleCopyUrl(wh.url)}
                            aria-label={`Copy URL for ${wh.name}`}
                            className="studio-focus rounded p-0.5 hover:text-ink-primary"
                          >
                            {copiedUrl === wh.url ? (
                              <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3 w-3" aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={wh.enabled}
                        aria-label={`Toggle webhook ${wh.name}`}
                        onClick={() =>
                          void runAction(wh.name, () => api.toggleWebhook(wh.name, !wh.enabled))
                        }
                        className={`studio-focus relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          wh.enabled ? "bg-apricot" : "bg-obsidian-3"
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 rounded-full bg-porcelain transition-transform ${
                            wh.enabled ? "translate-x-4.5" : "translate-x-1"
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => void runAction(wh.name, () => api.deleteWebhook(wh.name))}
                        aria-label={`Delete webhook ${wh.name}`}
                        className="studio-focus inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-tertiary hover:bg-obsidian-2 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {currentTab === "channels" && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {channels.length === 0 ? (
              <p className="col-span-full rounded-xl border border-hairline bg-obsidian-1 p-5 text-xs text-ink-tertiary">
                No messaging channels reported by local Hermes backend.
              </p>
            ) : (
              channels.map((ch) => {
                const connected = ch.state === "connected";
                const busy = busyId === ch.id;
                return (
                  <div
                    key={ch.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-hairline bg-obsidian-1 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-ink-primary">{ch.name}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                            connected
                              ? "border border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                              : "border border-hairline bg-obsidian-2 text-ink-tertiary"
                          }`}
                        >
                          {ch.state.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                        {ch.description}
                      </p>
                      {ch.errorMessage && (
                        <p className="mt-1.5 font-mono text-[11px] text-red-300">
                          {ch.errorMessage}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-hairline pt-3">
                      <button
                        type="button"
                        disabled={busy || !ch.configured}
                        onClick={() =>
                          void runAction(
                            ch.id,
                            async () => {
                              const res = await api.testChannel(ch.id);
                              setNotice(res.message || (res.ok ? `${ch.name} OK` : "Test failed"));
                            },
                          )
                        }
                        className="studio-focus inline-flex h-7 items-center rounded-lg border border-hairline bg-obsidian-0 px-2.5 text-[11px] text-ink-secondary hover:text-ink-primary disabled:opacity-45"
                      >
                        Test
                      </button>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={ch.enabled}
                        aria-label={`Toggle channel ${ch.name}`}
                        disabled={busy}
                        onClick={() =>
                          void runAction(ch.id, () => api.toggleChannel(ch.id, !ch.enabled))
                        }
                        className={`studio-focus relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-45 ${
                          ch.enabled ? "bg-apricot" : "bg-obsidian-3"
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 rounded-full bg-porcelain transition-transform ${
                            ch.enabled ? "translate-x-4.5" : "translate-x-1"
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </section>
  );
}
