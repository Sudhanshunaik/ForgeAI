import { useCallback, useEffect, useState } from "react";
import { FileDiff, GitBranch, Plus, RefreshCw, Trash2 } from "lucide-react";
import { ForgeDot } from "@/dots";
import type { GitReviewFile, GitStatusInfo, StudioApiClient, WorktreeRecord } from "@/data";

export interface GitWorktreesPanelProps {
  readonly projectPath: string;
  readonly worktrees: readonly WorktreeRecord[];
  readonly api: StudioApiClient;
  readonly onRefreshStudio: () => void;
}

function diffLineClass(line: string): string {
  if (line.startsWith("+") && !line.startsWith("+++")) {
    return "bg-emerald-500/10 text-emerald-300";
  }
  if (line.startsWith("-") && !line.startsWith("---")) {
    return "bg-red-500/10 text-red-300";
  }
  if (line.startsWith("@@")) {
    return "text-forge-cyan";
  }
  return "text-ink-secondary";
}

export function GitWorktreesPanel({
  projectPath,
  worktrees,
  api,
  onRefreshStudio,
}: GitWorktreesPanelProps) {
  const [status, setStatus] = useState<GitStatusInfo | null>(null);
  const [changedFiles, setChangedFiles] = useState<readonly GitReviewFile[]>([]);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [diffText, setDiffText] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // New worktree form
  const [addingWorktree, setAddingWorktree] = useState(false);
  const [newBranch, setNewBranch] = useState("");
  const [newWtPath, setNewWtPath] = useState("");
  const [mutating, setMutating] = useState(false);

  const loadGitData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statusRes, filesRes] = await Promise.allSettled([
        api.getGitStatus(projectPath),
        api.listGitReviewFiles(projectPath),
      ]);
      if (statusRes.status === "fulfilled") setStatus(statusRes.value);
      if (filesRes.status === "fulfilled") {
        setChangedFiles(filesRes.value);
        setSelectedFile((prev) =>
          prev && filesRes.value.some((f) => f.path === prev)
            ? prev
            : (filesRes.value[0]?.path ?? null),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Git state");
    } finally {
      setLoading(false);
    }
  }, [api, projectPath]);

  useEffect(() => {
    let cancelled = false;
    void Promise.allSettled([
      api.getGitStatus(projectPath),
      api.listGitReviewFiles(projectPath),
    ]).then(([statusRes, filesRes]) => {
      if (cancelled) return;
      if (statusRes.status === "fulfilled") setStatus(statusRes.value);
      if (filesRes.status === "fulfilled") {
        setChangedFiles(filesRes.value);
        setSelectedFile((prev) =>
          prev && filesRes.value.some((f) => f.path === prev)
            ? prev
            : (filesRes.value[0]?.path ?? null),
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, [api, projectPath]);

  useEffect(() => {
    if (!selectedFile) return;
    let cancelled = false;
    void api
      .getGitReviewDiff(projectPath, selectedFile)
      .then((diff) => {
        if (!cancelled) setDiffText(diff);
      })
      .catch(() => {
        if (!cancelled) setDiffText("");
      });
    return () => {
      cancelled = true;
    };
  }, [api, projectPath, selectedFile]);

  const handleAddWorktree = async () => {
    const branch = newBranch.trim();
    const wtPath = newWtPath.trim();
    if (!branch || !wtPath) return;
    setMutating(true);
    setError(null);
    try {
      await api.addGitWorktree(projectPath, branch, wtPath);
      setNewBranch("");
      setNewWtPath("");
      setAddingWorktree(false);
      onRefreshStudio();
      await loadGitData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create worktree");
    } finally {
      setMutating(false);
    }
  };

  const handleRemoveWorktree = async (wtPath: string) => {
    setMutating(true);
    setError(null);
    try {
      await api.removeGitWorktree(projectPath, wtPath);
      onRefreshStudio();
      await loadGitData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove worktree");
    } finally {
      setMutating(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Git Status & Worktree Header Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-hairline px-5 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-obsidian-1 px-2.5 py-1 font-mono text-[11px] text-ink-primary">
            <GitBranch className="h-3 w-3 text-apricot" aria-hidden="true" />
            {status?.branch ?? "HEAD"}
          </span>
          {status && (
            <span className="font-mono text-[11px] text-ink-tertiary">
              {status.clean
                ? "Working tree clean"
                : `${status.staged} staged · ${status.modified} modified · ${status.untracked} untracked`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAddingWorktree((v) => !v)}
            className="studio-focus inline-flex h-7 items-center gap-1 rounded-lg border border-hairline bg-obsidian-1 px-2.5 text-xs text-ink-secondary hover:border-hairline-strong hover:text-ink-primary"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            <span>New Worktree</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadGitData()}
            aria-label="Refresh Git status"
            className="studio-focus inline-flex h-7 w-7 items-center justify-center rounded-lg border border-hairline bg-obsidian-1 text-ink-secondary hover:text-ink-primary disabled:opacity-45"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {error && (
        <div className="shrink-0 border-b border-red-400/25 bg-red-500/10 px-5 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {addingWorktree && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-hairline bg-obsidian-1 px-5 py-3">
          <input
            type="text"
            value={newBranch}
            onChange={(e) => setNewBranch(e.target.value)}
            placeholder="Branch (e.g. feat/auth-ui)"
            aria-label="Worktree branch name"
            className="studio-focus w-48 rounded-lg border border-hairline bg-obsidian-0 px-2.5 py-1.5 font-mono text-xs text-ink-primary"
          />
          <input
            type="text"
            value={newWtPath}
            onChange={(e) => setNewWtPath(e.target.value)}
            placeholder="Worktree path (e.g. ../wt-auth)"
            aria-label="Worktree target path"
            className="studio-focus min-w-[200px] flex-1 rounded-lg border border-hairline bg-obsidian-0 px-2.5 py-1.5 font-mono text-xs text-ink-primary"
          />
          <button
            type="button"
            disabled={mutating || !newBranch.trim() || !newWtPath.trim()}
            onClick={() => void handleAddWorktree()}
            className="studio-focus rounded-lg bg-porcelain px-3 py-1.5 text-xs font-medium text-[#141110] hover:bg-white disabled:opacity-45"
          >
            Create
          </button>
        </div>
      )}

      {/* Active Worktrees Strip */}
      <div className="shrink-0 border-b border-hairline px-5 py-3">
        <div className="mb-2 text-[11px] font-medium text-ink-tertiary">
          Active Git Worktrees ({worktrees.length})
        </div>
        {worktrees.length === 0 ? (
          <p className="text-xs text-ink-tertiary">No secondary worktrees detected for this repository.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {worktrees.map((wt) => (
              <div
                key={wt.id}
                className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-obsidian-1 px-3 py-1.5 text-xs"
              >
                <ForgeDot agentId={wt.agentId} state="idle" size="xs" showBadge={false} />
                <span className="font-mono text-ink-primary">{wt.branch}</span>
                <span className="max-w-[160px] truncate font-mono text-[10.5px] text-ink-tertiary">
                  {wt.path}
                </span>
                <button
                  type="button"
                  disabled={mutating}
                  onClick={() => void handleRemoveWorktree(wt.path)}
                  aria-label={`Remove worktree ${wt.branch}`}
                  className="studio-focus ml-1 rounded p-0.5 text-ink-tertiary hover:text-red-400"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Changed Files + Unified Diff Split */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        <div className="w-full shrink-0 overflow-y-auto border-b border-hairline bg-obsidian-1/60 p-3 md:w-64 md:border-r md:border-b-0">
          <div className="mb-2 flex items-center gap-1.5 px-2 text-[11px] font-medium text-ink-tertiary">
            <FileDiff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Changed Files ({changedFiles.length})</span>
          </div>
          {changedFiles.length === 0 ? (
            <p className="px-2 py-2 text-xs text-ink-tertiary">No uncommitted diffs.</p>
          ) : (
            <ul className="space-y-0.5">
              {changedFiles.map((file) => {
                const active = selectedFile === file.path;
                return (
                  <li key={file.path}>
                    <button
                      type="button"
                      onClick={() => setSelectedFile(file.path)}
                      className={`studio-focus flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left font-mono text-[11.5px] transition-colors ${
                        active
                          ? "bg-obsidian-3 text-ink-primary"
                          : "text-ink-secondary hover:bg-white/[0.04] hover:text-ink-primary"
                      }`}
                    >
                      <span className="min-w-0 truncate">{file.path}</span>
                      <span className="shrink-0 text-[10px] text-apricot">{file.status}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-auto bg-obsidian-0 p-4">
          {selectedFile ? (
            diffText ? (
              <pre className="font-mono text-xs leading-relaxed">
                {diffText.split("\n").map((line, i) => (
                  <div key={i} className={`px-2 ${diffLineClass(line)}`}>
                    {line || " "}
                  </div>
                ))}
              </pre>
            ) : (
              <p className="text-xs text-ink-tertiary">
                No diff content returned for <code className="font-mono">{selectedFile}</code>.
              </p>
            )
          ) : (
            <p className="text-xs text-ink-tertiary">
              Select a modified file to inspect its unified Git diff.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
