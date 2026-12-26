import { useCallback, useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  Folder,
  FolderGit2,
  FolderOpen,
  GitBranch,
  RefreshCw,
} from "lucide-react";
import type { FsEntry, FsTextFile, StudioApiClient, StudioSnapshot } from "@/data";
import { GitWorktreesPanel } from "./GitWorktreesPanel";

type ProjectViewMode = "files" | "git";

export interface ProjectsSectionProps {
  readonly snapshot: StudioSnapshot;
  readonly api: StudioApiClient;
  readonly onSelectProject: (path: string) => void;
  readonly onRefreshStudio: () => void;
}

export function ProjectsSection({
  snapshot,
  api,
  onSelectProject,
  onRefreshStudio,
}: ProjectsSectionProps) {
  const [viewMode, setViewMode] = useState<ProjectViewMode>("files");
  const [entriesByDir, setEntriesByDir] = useState<Record<string, readonly FsEntry[]>>({});
  const [expandedDirs, setExpandedDirs] = useState<ReadonlySet<string>>(
    () => new Set([snapshot.projectPath]),
  );
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<FsTextFile | null>(null);
  const [loadingTree, setLoadingTree] = useState(true);
  const [loadingFile, setLoadingFile] = useState(false);
  const [treeError, setTreeError] = useState<string | null>(null);

  const loadDirectory = useCallback(
    async (dirPath: string) => {
      setLoadingTree(true);
      try {
        const res = await api.listDirectory(dirPath);
        if (res.error) setTreeError(res.error);
        setEntriesByDir((prev) => ({ ...prev, [dirPath]: res.entries }));
      } finally {
        setLoadingTree(false);
      }
    },
    [api],
  );

  useEffect(() => {
    let cancelled = false;
    void api
      .listDirectory(snapshot.projectPath)
      .then((res) => {
        if (cancelled) return;
        setTreeError(res.error ?? null);
        setEntriesByDir({ [snapshot.projectPath]: res.entries });
      })
      .catch((err) => {
        if (!cancelled) {
          setTreeError(err instanceof Error ? err.message : "Could not read workspace directory");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingTree(false);
      });

    return () => {
      cancelled = true;
    };
  }, [api, snapshot.projectPath]);

  const handleToggleDir = async (dirPath: string) => {
    const next = new Set(expandedDirs);
    if (next.has(dirPath)) {
      next.delete(dirPath);
      setExpandedDirs(next);
      return;
    }
    next.add(dirPath);
    setExpandedDirs(next);
    if (!entriesByDir[dirPath]) {
      await loadDirectory(dirPath);
    }
  };

  const handleSelectFile = async (filePath: string) => {
    setSelectedFilePath(filePath);
    setViewMode("files");
    setLoadingFile(true);
    try {
      const res = await api.readTextFile(filePath);
      setFileContent(res);
    } catch {
      setFileContent(null);
    } finally {
      setLoadingFile(false);
    }
  };

  const renderTree = (
    dirPath: string,
    depth: number,
    visited: ReadonlySet<string> = new Set(),
  ) => {
    if (depth > 12 || visited.has(dirPath)) return null;
    const nextVisited = new Set(visited);
    nextVisited.add(dirPath);
    const entries = entriesByDir[dirPath] ?? [];
    return (
      <ul className="space-y-0.5">
        {entries.map((entry) => {
          const isExpanded = expandedDirs.has(entry.path);
          const isSelected = selectedFilePath === entry.path;

          return (
            <li key={entry.path}>
              <button
                type="button"
                onClick={() =>
                  entry.isDirectory
                    ? void handleToggleDir(entry.path)
                    : void handleSelectFile(entry.path)
                }
                style={{ paddingLeft: `${depth * 14 + 8}px` }}
                className={`studio-focus flex w-full items-center gap-1.5 rounded-lg py-1 pr-2 text-left font-mono text-[11.5px] transition-colors ${
                  isSelected
                    ? "bg-obsidian-3 text-ink-primary"
                    : "text-ink-secondary hover:bg-white/[0.04] hover:text-ink-primary"
                }`}
              >
                {entry.isDirectory ? (
                  <>
                    {isExpanded ? (
                      <ChevronDown className="h-3 w-3 shrink-0 text-ink-tertiary" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-3 w-3 shrink-0 text-ink-tertiary" aria-hidden="true" />
                    )}
                    {isExpanded ? (
                      <FolderOpen className="h-3.5 w-3.5 shrink-0 text-apricot" aria-hidden="true" />
                    ) : (
                      <Folder className="h-3.5 w-3.5 shrink-0 text-apricot/80" aria-hidden="true" />
                    )}
                  </>
                ) : (
                  <>
                    <span className="w-3 shrink-0" aria-hidden="true" />
                    <FileCode2 className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
                  </>
                )}
                <span className="min-w-0 truncate">{entry.name}</span>
              </button>
              {entry.isDirectory && isExpanded && renderTree(entry.path, depth + 1, nextVisited)}
            </li>
          );
        })}
      </ul>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
      {/* Left Sidebar: Workspaces + File Tree */}
      <aside
        aria-label="Workspace Repositories and Files"
        className="flex h-[38dvh] w-full shrink-0 flex-col border-b border-hairline bg-obsidian-1 md:h-full md:w-72 md:border-r md:border-b-0"
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-hairline px-4">
          <span className="text-xs font-semibold text-ink-primary">Workspace Files</span>
          <button
            type="button"
            onClick={() => void loadDirectory(snapshot.projectPath)}
            aria-label="Refresh directory tree"
            className="studio-focus inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-tertiary hover:bg-obsidian-2 hover:text-ink-primary"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingTree ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Discovered Repos Quick Switch */}
        {snapshot.workspaces.length > 1 && (
          <div className="shrink-0 border-b border-hairline px-3 py-2.5">
            <div className="mb-1.5 px-1 text-[10.5px] font-medium text-ink-tertiary">
              Repositories
            </div>
            <div className="flex flex-wrap gap-1.5">
              {snapshot.workspaces.slice(0, 6).map((ws) => {
                const active = ws.path === snapshot.projectPath;
                return (
                  <button
                    key={ws.path}
                    type="button"
                    onClick={() => onSelectProject(ws.path)}
                    className={`studio-focus inline-flex max-w-full items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10.5px] transition-colors ${
                      active
                        ? "border-apricot/40 bg-apricot/10 text-apricot"
                        : "border-hairline bg-obsidian-0 text-ink-secondary hover:text-ink-primary"
                    }`}
                  >
                    <FolderGit2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{ws.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2.5">
          {treeError ? (
            <p className="px-2 py-2 text-xs text-red-300">{treeError}</p>
          ) : loadingTree ? (
            <p className="px-2 py-2 text-xs text-ink-tertiary">Loading directory...</p>
          ) : (
            renderTree(snapshot.projectPath, 0)
          )}
        </div>
      </aside>

      {/* Main Content: File Preview | Git Worktrees & Diffs */}
      <section aria-label="Project Inspector" className="flex min-h-0 min-w-0 flex-1 flex-col bg-obsidian-0">
        <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-hairline px-5">
          <div role="tablist" aria-label="Project views" className="flex items-center gap-1">
            <button
              role="tab"
              type="button"
              aria-selected={viewMode === "files"}
              onClick={() => setViewMode("files")}
              className={`studio-focus inline-flex items-center gap-1.5 border-b-[1.5px] px-2.5 py-2.5 text-xs font-medium transition-colors ${
                viewMode === "files"
                  ? "border-porcelain text-ink-primary"
                  : "border-transparent text-ink-tertiary hover:text-ink-secondary"
              }`}
            >
              <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>File Viewer</span>
            </button>
            <button
              role="tab"
              type="button"
              aria-selected={viewMode === "git"}
              onClick={() => setViewMode("git")}
              className={`studio-focus inline-flex items-center gap-1.5 border-b-[1.5px] px-2.5 py-2.5 text-xs font-medium transition-colors ${
                viewMode === "git"
                  ? "border-porcelain text-ink-primary"
                  : "border-transparent text-ink-tertiary hover:text-ink-secondary"
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Git & Worktrees ({snapshot.worktrees.length})</span>
            </button>
          </div>

          <span className="hidden truncate font-mono text-[11px] text-ink-tertiary lg:inline">
            {selectedFilePath ?? snapshot.projectPath}
          </span>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">
          {viewMode === "git" ? (
            <GitWorktreesPanel
              key={snapshot.projectPath}
              projectPath={snapshot.projectPath}
              worktrees={snapshot.worktrees}
              api={api}
              onRefreshStudio={onRefreshStudio}
            />
          ) : loadingFile ? (
            <div className="p-6 text-xs text-ink-tertiary">Reading file...</div>
          ) : fileContent ? (
            <div className="flex h-full min-h-0 flex-col">
              <div className="flex shrink-0 items-center justify-between border-b border-hairline bg-obsidian-1/50 px-5 py-2 font-mono text-[11px] text-ink-tertiary">
                <span className="truncate text-ink-secondary">{fileContent.path}</span>
                <span className="shrink-0">
                  {fileContent.language} · {(fileContent.byteSize / 1024).toFixed(1)} KB
                  {fileContent.truncated ? " (truncated)" : ""}
                </span>
              </div>
              {fileContent.binary ? (
                <div className="p-6 text-xs text-ink-tertiary">
                  Binary file ({fileContent.mimeType}) — text preview unavailable.
                </div>
              ) : (
                <div className="min-h-0 flex-1 overflow-auto p-4">
                  <pre className="font-mono text-xs leading-relaxed text-ink-primary/90">
                    {fileContent.text.split("\n").map((line, i) => (
                      <div key={i} className="flex gap-4">
                        <span className="w-10 shrink-0 select-none text-right text-ink-tertiary/60">
                          {i + 1}
                        </span>
                        <span className="min-w-0 flex-1 whitespace-pre">{line}</span>
                      </div>
                    ))}
                  </pre>
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center p-8 text-center">
              <FileCode2 className="h-7 w-7 text-ink-tertiary/60" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-ink-primary">Select a file to inspect</p>
              <p className="mt-1 max-w-xs text-xs text-ink-tertiary">
                Browse files on the left or switch to Git & Worktrees to review specialist branches
                and diffs.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
