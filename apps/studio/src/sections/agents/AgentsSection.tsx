import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import {
  AGENT_DOT_REGISTRY,
  AGENT_PROFILE_IDS,
  ForgeDot,
  type AgentProfileId,
} from "@/dots";
import type { ProfileSummary, StudioApiClient, StudioSnapshot } from "@/data";
import { AgentEditorPanel } from "./AgentEditorPanel";

type GroupFilter = "all" | "command" | "specialist";

export interface AgentsSectionProps {
  readonly snapshot: StudioSnapshot;
  readonly api: StudioApiClient;
  readonly initialAgentId?: AgentProfileId | null;
  readonly onStartSideChat: (agentId: AgentProfileId) => void;
}

export function AgentsSection({
  snapshot,
  api,
  initialAgentId,
  onStartSideChat,
}: AgentsSectionProps) {
  const [selectedOverride, setSelectedOverride] = useState<AgentProfileId | null>(null);
  const selectedId: AgentProfileId = selectedOverride ?? initialAgentId ?? "manager";
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState<GroupFilter>("all");
  const [profiles, setProfiles] = useState<readonly ProfileSummary[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(false);

  const loadProfiles = useCallback(async () => {
    setLoadingProfiles(true);
    try {
      const list = await api.listProfiles();
      setProfiles(list);
    } catch {
      // Backend offline or profiles endpoint unavailable — keep static 13-agent cast visible
    } finally {
      setLoadingProfiles(false);
    }
  }, [api]);

  useEffect(() => {
    let cancelled = false;
    void api
      .listProfiles()
      .then((list) => {
        if (!cancelled) setProfiles(list);
      })
      .catch(() => {
        // Keep static 13-agent cast visible when offline
      });
    return () => {
      cancelled = true;
    };
  }, [api]);

  const profileByName = new Map(profiles.map((p) => [p.name.toLowerCase(), p]));
  const normalized = query.trim().toLowerCase();

  const visibleIds = AGENT_PROFILE_IDS.filter((id) => {
    const meta = AGENT_DOT_REGISTRY[id];
    if (groupFilter !== "all" && meta.group !== groupFilter) return false;
    if (!normalized) return true;
    return (
      meta.name.toLowerCase().includes(normalized) ||
      meta.shortRole.toLowerCase().includes(normalized) ||
      meta.gateOwner.toLowerCase().includes(normalized) ||
      id.includes(normalized)
    );
  });

  const selectedProfile = profileByName.get(selectedId) ?? null;
  const selectedWorktree = snapshot.worktrees.find((w) => w.agentId === selectedId);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
      {/* Left/Main 13-Agent Plush Dot Fleet Grid */}
      <section
        aria-label="Cozy Plush Dots Fleet"
        className="flex min-h-0 min-w-0 flex-1 flex-col bg-obsidian-0"
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-hairline px-6 py-4">
          <div>
            <h1 className="text-sm font-semibold text-ink-primary">
              Agents / Dots ({AGENT_PROFILE_IDS.length})
            </h1>
            <p className="mt-0.5 text-xs text-ink-tertiary">
              Configure SOUL.md boundaries, per-agent models, and IAM policies for every Plush Dot.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-hairline bg-obsidian-1 px-2.5 py-1.5">
              <Search className="h-3.5 w-3.5 text-ink-tertiary" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search agents..."
                aria-label="Search agents"
                className="w-36 bg-transparent text-xs text-ink-primary placeholder:text-ink-tertiary focus:outline-none sm:w-44"
              />
            </div>

            <div
              role="group"
              aria-label="Filter agents by group"
              className="inline-flex rounded-lg border border-hairline bg-obsidian-1 p-0.5 text-xs"
            >
              {(
                [
                  { id: "all", label: "All" },
                  { id: "command", label: "Command" },
                  { id: "specialist", label: "Specialists" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGroupFilter(opt.id)}
                  aria-pressed={groupFilter === opt.id}
                  className={`studio-focus rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    groupFilter === opt.id
                      ? "bg-obsidian-3 text-ink-primary"
                      : "text-ink-tertiary hover:text-ink-secondary"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void loadProfiles()}
              disabled={loadingProfiles}
              aria-label="Refresh agent profiles"
              className="studio-focus inline-flex h-8 w-8 items-center justify-center rounded-lg border border-hairline bg-obsidian-1 text-ink-secondary hover:bg-obsidian-2 hover:text-ink-primary disabled:opacity-45"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingProfiles ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visibleIds.map((agentId) => {
              const meta = AGENT_DOT_REGISTRY[agentId];
              const status = snapshot.agents[agentId];
              const profile = profileByName.get(agentId);
              const active = selectedId === agentId;

              return (
                <button
                  key={agentId}
                  type="button"
                  onClick={() => setSelectedOverride(agentId)}
                  aria-pressed={active}
                  className={`studio-focus flex flex-col gap-3 rounded-2xl border p-4 text-left transition-colors ${
                    active
                      ? "border-apricot/50 bg-obsidian-2"
                      : "border-hairline bg-obsidian-1 hover:border-hairline-strong hover:bg-obsidian-2/60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <ForgeDot agentId={agentId} state={status.state} size="md" showBadge />
                    <span className="rounded-full border border-hairline bg-obsidian-0 px-2 py-0.5 font-mono text-[10px] text-ink-tertiary">
                      #{meta.agentNumber}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-semibold text-ink-primary">
                      {meta.name}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-ink-tertiary">
                      {meta.gateOwner} · {status.statusLabel}
                    </div>
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-hairline pt-2.5 font-mono text-[10.5px] text-ink-secondary">
                    <span className="truncate">
                      {profile?.model ?? snapshot.modelLabel}
                    </span>
                    <span
                      className={`shrink-0 ${
                        status.state === "working" || status.state === "awaiting_gate"
                          ? "text-apricot"
                          : status.state === "passed"
                            ? "text-emerald-400"
                            : "text-ink-tertiary"
                      }`}
                    >
                      {status.state.replace("_", " ")}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Right Configuration & SOUL Editor Panel */}
      <div className="h-[46dvh] shrink-0 border-t border-hairline lg:h-full lg:w-[44%] lg:border-t-0 xl:w-[520px]">
        <AgentEditorPanel
          key={`${selectedId}:${selectedProfile?.model ?? ""}:${selectedProfile?.provider ?? ""}`}
          agentId={selectedId}
          status={snapshot.agents[selectedId]}
          profile={selectedProfile}
          worktree={selectedWorktree}
          api={api}
          onStartSideChat={onStartSideChat}
          onProfileUpdated={() => void loadProfiles()}
        />
      </div>
    </div>
  );
}
