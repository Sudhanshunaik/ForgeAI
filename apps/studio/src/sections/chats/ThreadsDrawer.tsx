import { useState } from "react";
import { Plus, Search, Trash2, X } from "lucide-react";
import { AGENT_DOT_REGISTRY, AGENT_PROFILE_IDS, ForgeDot, type AgentProfileId } from "@/dots";
import type { ChatThreadSummary } from "@/data";

export interface ThreadsDrawerProps {
  readonly threads: readonly ChatThreadSummary[];
  readonly activeThreadId: string | null;
  readonly onSelectThread: (threadId: string) => void;
  readonly onCreateThread: (agentId: AgentProfileId) => void;
  readonly onDeleteThread: (threadId: string) => void;
  readonly onClose: () => void;
}

const SPECIALIST_IDS: readonly AgentProfileId[] = AGENT_PROFILE_IDS.filter((id) => id !== "manager");

export function ThreadsDrawer({
  threads,
  activeThreadId,
  onSelectThread,
  onCreateThread,
  onDeleteThread,
  onClose,
}: ThreadsDrawerProps) {
  const [query, setQuery] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);

  const normalized = query.trim().toLowerCase();
  const filtered = normalized
    ? threads.filter(
        (t) =>
          t.title.toLowerCase().includes(normalized) ||
          AGENT_DOT_REGISTRY[t.agentId].name.toLowerCase().includes(normalized),
      )
    : threads;

  const mainSprints = filtered.filter((t) => !t.isSideChat);
  const sideChats = filtered.filter((t) => t.isSideChat);

  const renderThreadRow = (thread: ChatThreadSummary) => {
    const active = thread.id === activeThreadId;
    const meta = AGENT_DOT_REGISTRY[thread.agentId];
    return (
      <li key={thread.id} className="group flex items-center gap-1">
        <button
          type="button"
          onClick={() => onSelectThread(thread.id)}
          className={`studio-focus flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
            active
              ? "bg-obsidian-3 text-ink-primary"
              : "text-ink-secondary hover:bg-white/[0.04] hover:text-ink-primary"
          }`}
        >
          <ForgeDot agentId={thread.agentId} state="idle" size="xs" showBadge={false} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-medium">{thread.title}</div>
            <div className="truncate text-[10.5px] text-ink-tertiary">
              {meta.shortRole}
              {thread.messageCount > 0 ? ` · ${thread.messageCount} msgs` : ""}
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => onDeleteThread(thread.id)}
          aria-label={`Delete thread ${thread.title}`}
          className="studio-focus inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-ink-tertiary opacity-0 transition-opacity hover:bg-obsidian-3 hover:text-red-400 group-hover:opacity-100 focus:opacity-100"
        >
          <Trash2 className="h-3 w-3" aria-hidden="true" />
        </button>
      </li>
    );
  };

  return (
    <aside
      aria-label="Sprints and Side Chats"
      className="flex h-full w-64 shrink-0 flex-col border-r border-hairline bg-obsidian-1"
    >
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-hairline px-3.5">
        <span className="text-xs font-semibold text-ink-primary">Threads</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onCreateThread("manager")}
            title="New Engineering Manager Sprint"
            className="studio-focus inline-flex h-7 items-center gap-1 rounded-lg bg-porcelain px-2 text-[11px] font-medium text-[#141110] hover:bg-white"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            <span>Sprint</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close threads panel"
            className="studio-focus inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-tertiary hover:bg-obsidian-2 hover:text-ink-primary"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="shrink-0 border-b border-hairline px-3 py-2">
        <div className="flex items-center gap-2 rounded-lg border border-hairline bg-obsidian-0 px-2.5 py-1.5">
          <Search className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter threads..."
            aria-label="Filter threads"
            className="min-w-0 flex-1 bg-transparent text-xs text-ink-primary placeholder:text-ink-tertiary focus:outline-none"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-2.5 py-3">
        {/* Main Sprints (Engineering Manager) */}
        <section>
          <div className="mb-1.5 flex items-center justify-between px-2">
            <span className="text-[11px] font-medium text-ink-tertiary">
              Main Sprints (Manager)
            </span>
            <span className="font-mono text-[10px] text-ink-tertiary">{mainSprints.length}</span>
          </div>
          {mainSprints.length === 0 ? (
            <p className="px-2 py-1.5 text-[11px] text-ink-tertiary">
              No Manager sprints yet. Click + Sprint to start one.
            </p>
          ) : (
            <ul className="space-y-0.5">{mainSprints.map(renderThreadRow)}</ul>
          )}
        </section>

        {/* Side Chats (Specialists — Muse Style) */}
        <section className="border-t border-hairline pt-4">
          <div className="mb-1.5 flex items-center justify-between px-2">
            <span className="text-[11px] font-medium text-ink-tertiary">
              Side Chats (Specialists)
            </span>
            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              aria-expanded={pickerOpen}
              className="studio-focus inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-apricot hover:bg-obsidian-2"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>Side Chat</span>
            </button>
          </div>

          {pickerOpen && (
            <div
              role="region"
              aria-label="Pick specialist for Side Chat"
              className="mb-2.5 grid grid-cols-2 gap-1 rounded-xl border border-hairline-strong bg-obsidian-0 p-2"
            >
              {SPECIALIST_IDS.map((agentId) => {
                const meta = AGENT_DOT_REGISTRY[agentId];
                return (
                  <button
                    key={agentId}
                    type="button"
                    onClick={() => {
                      setPickerOpen(false);
                      onCreateThread(agentId);
                    }}
                    className="studio-focus flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[11px] text-ink-secondary transition-colors hover:bg-obsidian-2 hover:text-ink-primary"
                  >
                    <ForgeDot agentId={agentId} state="idle" size="xs" showBadge={false} />
                    <span className="truncate">{meta.name.replace(" Engineer", "").replace("System ", "")}</span>
                  </button>
                );
              })}
            </div>
          )}

          {sideChats.length === 0 ? (
            <p className="px-2 py-1.5 text-[11px] text-ink-tertiary">
              Open a focused Side Chat with Researcher, Reviewer, or any Plush Dot.
            </p>
          ) : (
            <ul className="space-y-0.5">{sideChats.map(renderThreadRow)}</ul>
          )}
        </section>
      </div>
    </aside>
  );
}
