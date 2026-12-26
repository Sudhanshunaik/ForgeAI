import { useEffect, useState } from "react";
import { Check, GitBranch, MessageSquarePlus, Plus, Save, Shield, Trash2 } from "lucide-react";
import { AGENT_DOT_REGISTRY, ForgeDot, type AgentProfileId } from "@/dots";
import type {
  AgentPermissionRule,
  AgentStatusRecord,
  ProfileSummary,
  StudioApiClient,
  WorktreeRecord,
} from "@/data";

type EditorTab = "soul" | "model" | "iam" | "worktree";

export interface AgentEditorPanelProps {
  readonly agentId: AgentProfileId;
  readonly status: AgentStatusRecord;
  readonly profile: ProfileSummary | null;
  readonly worktree?: WorktreeRecord;
  readonly api: StudioApiClient;
  readonly onStartSideChat: (agentId: AgentProfileId) => void;
  readonly onProfileUpdated: () => void;
}

export function AgentEditorPanel({
  agentId,
  status,
  profile,
  worktree,
  api,
  onStartSideChat,
  onProfileUpdated,
}: AgentEditorPanelProps) {
  const meta = AGENT_DOT_REGISTRY[agentId];
  const [tab, setTab] = useState<EditorTab>("soul");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // SOUL state
  const [soulText, setSoulText] = useState("");
  const [soulDirty, setSoulDirty] = useState(false);

  // Model & Role state
  const [provider, setProvider] = useState(profile?.provider ?? "openrouter");
  const [model, setModel] = useState(profile?.model ?? "");
  const [description, setDescription] = useState(profile?.description ?? "");

  // IAM state
  const [rules, setRules] = useState<readonly AgentPermissionRule[]>([]);
  const [newAction, setNewAction] = useState("shell");
  const [newResource, setNewResource] = useState("*");
  const [newEffect, setNewEffect] = useState<AgentPermissionRule["effect"]>("allow");

  useEffect(() => {
    let cancelled = false;
    void Promise.allSettled([
      api.getProfileSoul(agentId),
      api.getProfilePermissions(agentId),
    ]).then(([soulRes, permRes]) => {
      if (cancelled) return;
      setSoulText(soulRes.status === "fulfilled" ? soulRes.value.content : "");
      setRules(permRes.status === "fulfilled" ? permRes.value : []);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [agentId, api]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setError(null);
    setTimeout(() => setNotice((curr) => (curr === msg ? null : curr)), 2400);
  };

  const handleSaveSoul = async () => {
    setSaving(true);
    setError(null);
    try {
      await api.updateProfileSoul(agentId, soulText);
      setSoulDirty(false);
      showNotice("SOUL.md saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save SOUL.md");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveModelAndRole = async () => {
    setSaving(true);
    setError(null);
    try {
      if (model.trim()) {
        await api.updateProfileModel(agentId, provider.trim() || "local", model.trim());
      }
      await api.updateProfileDescription(agentId, description.trim());
      onProfileUpdated();
      showNotice("Model & role saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update model/role");
    } finally {
      setSaving(false);
    }
  };

  const handleAddRule = () => {
    const cleanAction = newAction.trim();
    const cleanResource = newResource.trim();
    if (!cleanAction || !cleanResource) return;
    setRules((prev) => [
      ...prev,
      { action: cleanAction, resource: cleanResource, effect: newEffect },
    ]);
  };

  const handleSavePermissions = async () => {
    setSaving(true);
    setError(null);
    try {
      await api.updateProfilePermissions(agentId, rules);
      showNotice("IAM permissions saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save permissions");
    } finally {
      setSaving(false);
    }
  };

  return (
    <aside
      aria-label={`${meta.name} configuration`}
      className="flex h-full min-h-0 flex-col border-l border-hairline bg-obsidian-1"
    >
      {/* Header */}
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-hairline px-6 py-5">
        <div className="flex min-w-0 items-center gap-3.5">
          <ForgeDot agentId={agentId} state={status.state} size="lg" showBadge />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-ink-primary">{meta.name}</h2>
              <span className="rounded-full border border-hairline bg-obsidian-2 px-2 py-0.5 font-mono text-[10px] text-ink-secondary">
                #{meta.agentNumber} · {meta.gateOwner}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
              {meta.personalityTagline}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onStartSideChat(agentId)}
          className="studio-focus inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-porcelain px-3 text-xs font-medium text-[#141110] transition-colors hover:bg-white"
        >
          <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{agentId === "manager" ? "New Sprint" : "Start Side Chat"}</span>
        </button>
      </div>

      {/* Sub-tabs */}
      <div
        role="tablist"
        aria-label="Agent settings sections"
        className="flex shrink-0 items-center justify-between gap-2 border-b border-hairline px-5"
      >
        <div className="flex items-center gap-1 overflow-x-auto">
          {(
            [
              { id: "soul", label: "SOUL.md" },
              { id: "model", label: "Model & Role" },
              { id: "iam", label: `IAM (${rules.length})` },
              { id: "worktree", label: "Worktree" },
            ] as const
          ).map(({ id, label }) => (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`studio-focus border-b-[1.5px] px-2.5 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === id
                  ? "border-porcelain text-ink-primary"
                  : "border-transparent text-ink-tertiary hover:text-ink-secondary"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {notice && (
          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
            <Check className="h-3 w-3" aria-hidden="true" />
            {notice}
          </span>
        )}
      </div>

      {error && (
        <div className="shrink-0 border-b border-red-400/25 bg-red-500/10 px-6 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Body */}
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        {loading ? (
          <p className="text-xs text-ink-tertiary">Loading {meta.name} profile...</p>
        ) : tab === "soul" ? (
          <div className="flex h-full min-h-[280px] flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-ink-secondary">
                System identity & domain boundaries for{" "}
                <code className="font-mono text-porcelain">{agentId}</code>
              </span>
              <button
                type="button"
                disabled={saving || !soulDirty}
                onClick={() => void handleSaveSoul()}
                className="studio-focus inline-flex h-7 items-center gap-1.5 rounded-lg bg-porcelain px-3 text-xs font-medium text-[#141110] hover:bg-white disabled:opacity-45"
              >
                <Save className="h-3 w-3" aria-hidden="true" />
                <span>{saving ? "Saving..." : "Save SOUL.md"}</span>
              </button>
            </div>
            <textarea
              aria-label="SOUL.md content"
              value={soulText}
              onChange={(e) => {
                setSoulText(e.target.value);
                setSoulDirty(true);
              }}
              placeholder={`# ${meta.name}\nDefine domain ownership, deliverables, and boundaries...`}
              className="studio-focus min-h-[260px] flex-1 resize-y rounded-xl border border-hairline bg-obsidian-0 p-4 font-mono text-xs leading-relaxed text-ink-primary placeholder:text-ink-tertiary"
            />
          </div>
        ) : tab === "model" ? (
          <div className="max-w-lg space-y-4">
            <div>
              <label
                htmlFor="agent-provider-input"
                className="block text-xs font-medium text-ink-secondary"
              >
                Provider
              </label>
              <input
                id="agent-provider-input"
                type="text"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                placeholder="local / ollama / openrouter / anthropic"
                className="studio-focus mt-1.5 w-full rounded-lg border border-hairline bg-obsidian-0 px-3 py-2 font-mono text-xs text-ink-primary"
              />
            </div>

            <div>
              <label
                htmlFor="agent-model-input"
                className="block text-xs font-medium text-ink-secondary"
              >
                Assigned Model
              </label>
              <input
                id="agent-model-input"
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="deepseek-v4-flash"
                className="studio-focus mt-1.5 w-full rounded-lg border border-hairline bg-obsidian-0 px-3 py-2 font-mono text-xs text-ink-primary"
              />
            </div>

            <div>
              <label
                htmlFor="agent-desc-input"
                className="block text-xs font-medium text-ink-secondary"
              >
                Routing Description (used by Kanban & Manager dispatch)
              </label>
              <textarea
                id="agent-desc-input"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe when Engineering Manager should dispatch work to this Dot..."
                className="studio-focus mt-1.5 w-full rounded-lg border border-hairline bg-obsidian-0 px-3 py-2 text-xs leading-relaxed text-ink-primary"
              />
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveModelAndRole()}
              className="studio-focus inline-flex h-8 items-center gap-1.5 rounded-lg bg-porcelain px-3.5 text-xs font-medium text-[#141110] hover:bg-white disabled:opacity-45"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{saving ? "Saving..." : "Save Model & Role"}</span>
            </button>
          </div>
        ) : tab === "iam" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-ink-secondary">
                <Shield className="h-3.5 w-3.5 text-apricot" aria-hidden="true" />
                <span>Permission rules (last matching rule wins)</span>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSavePermissions()}
                className="studio-focus inline-flex h-7 items-center gap-1.5 rounded-lg bg-porcelain px-3 text-xs font-medium text-[#141110] hover:bg-white disabled:opacity-45"
              >
                <Save className="h-3 w-3" aria-hidden="true" />
                <span>{saving ? "Saving..." : "Save IAM"}</span>
              </button>
            </div>

            {/* Add rule bar */}
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-hairline bg-obsidian-0 p-2.5">
              <input
                type="text"
                value={newAction}
                onChange={(e) => setNewAction(e.target.value)}
                placeholder="action (e.g. shell, write)"
                aria-label="Permission action"
                className="studio-focus w-32 rounded-lg border border-hairline bg-obsidian-1 px-2.5 py-1.5 font-mono text-xs text-ink-primary"
              />
              <input
                type="text"
                value={newResource}
                onChange={(e) => setNewResource(e.target.value)}
                placeholder="resource (e.g. src/*)"
                aria-label="Permission resource"
                className="studio-focus min-w-[140px] flex-1 rounded-lg border border-hairline bg-obsidian-1 px-2.5 py-1.5 font-mono text-xs text-ink-primary"
              />
              <select
                value={newEffect}
                onChange={(e) => setNewEffect(e.target.value as AgentPermissionRule["effect"])}
                aria-label="Permission effect"
                className="studio-focus rounded-lg border border-hairline bg-obsidian-1 px-2.5 py-1.5 font-mono text-xs text-ink-primary"
              >
                <option value="allow">allow</option>
                <option value="ask">ask</option>
                <option value="deny">deny</option>
              </select>
              <button
                type="button"
                onClick={handleAddRule}
                className="studio-focus inline-flex h-7 items-center gap-1 rounded-lg border border-hairline-strong bg-obsidian-2 px-2.5 text-xs text-ink-primary hover:bg-obsidian-3"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>

            {rules.length === 0 ? (
              <p className="text-xs text-ink-tertiary">
                No custom IAM overrides configured for {meta.name}.
              </p>
            ) : (
              <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-obsidian-0/70">
                {rules.map((rule, idx) => (
                  <li
                    key={`${rule.action}-${rule.resource}-${idx}`}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 font-mono text-xs"
                  >
                    <span className="min-w-0 truncate text-ink-secondary">
                      <span className="text-ink-primary">{rule.action}</span> → {rule.resource}
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`text-[11px] uppercase ${
                          rule.effect === "allow"
                            ? "text-emerald-400"
                            : rule.effect === "ask"
                              ? "text-apricot"
                              : "text-red-400"
                        }`}
                      >
                        {rule.effect}
                      </span>
                      <button
                        type="button"
                        onClick={() => setRules((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Remove rule ${rule.action}`}
                        className="studio-focus rounded p-1 text-ink-tertiary hover:bg-obsidian-2 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {worktree ? (
              <>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-hairline bg-obsidian-0 px-4 py-3 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <GitBranch className="h-4 w-4 shrink-0 text-apricot" aria-hidden="true" />
                    <span className="truncate font-mono text-ink-primary">{worktree.branch}</span>
                  </div>
                  <span className="font-mono text-[11px] text-emerald-400">
                    {worktree.testsLabel}
                  </span>
                </div>
                <div className="font-mono text-[11px] text-ink-tertiary">{worktree.path}</div>
                <pre className="overflow-x-auto rounded-xl border border-hairline bg-obsidian-0 p-4 font-mono text-xs leading-relaxed text-ink-secondary">
                  {worktree.diffPreview}
                </pre>
              </>
            ) : (
              <p className="text-xs text-ink-tertiary">
                No active Git worktree checked out for {meta.name} right now.
              </p>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
