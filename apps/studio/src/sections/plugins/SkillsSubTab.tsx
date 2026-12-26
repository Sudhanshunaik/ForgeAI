import { useState } from "react";
import { FileText, Save, X } from "lucide-react";
import type { SkillDetail, SkillItem, StudioApiClient } from "@/data";

export interface SkillsSubTabProps {
  readonly skills: readonly SkillItem[];
  readonly query: string;
  readonly busyName: string | null;
  readonly api: StudioApiClient;
  readonly onToggleSkill: (name: string, enabled: boolean) => void;
}

export function SkillsSubTab({
  skills,
  query,
  busyName,
  api,
  onToggleSkill,
}: SkillsSubTabProps) {
  const [selectedSkill, setSelectedSkill] = useState<SkillDetail | null>(null);
  const [draftContent, setDraftContent] = useState("");
  const [loadingSkill, setLoadingSkill] = useState(false);
  const [savingSkill, setSavingSkill] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? skills.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q),
      )
    : skills;

  const handleOpenSkill = async (name: string) => {
    setLoadingSkill(true);
    setSavedNotice(false);
    try {
      const detail = await api.getSkillContent(name);
      setSelectedSkill(detail);
      setDraftContent(detail.content);
    } finally {
      setLoadingSkill(false);
    }
  };

  const handleSaveSkill = async () => {
    if (!selectedSkill) return;
    setSavingSkill(true);
    try {
      await api.updateSkillContent(selectedSkill.name, draftContent);
      setSelectedSkill({ ...selectedSkill, content: draftContent });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } finally {
      setSavingSkill(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 lg:flex-row">
      <div className="min-w-0 flex-1 space-y-2">
        {filtered.length === 0 ? (
          <p className="rounded-xl border border-hairline bg-obsidian-1 p-5 text-xs text-ink-tertiary">
            No matching skills found.
          </p>
        ) : (
          filtered.map((skill) => {
            const busy = busyName === skill.name;
            const active = selectedSkill?.name === skill.name;
            return (
              <div
                key={skill.name}
                className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors ${
                  active
                    ? "border-apricot/45 bg-obsidian-2"
                    : "border-hairline bg-obsidian-1 hover:border-hairline-strong"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-[13px] font-medium text-ink-primary">
                      {skill.name}
                    </span>
                    <span className="rounded-full border border-hairline bg-obsidian-0 px-2 py-0.5 font-mono text-[10px] text-ink-tertiary">
                      {skill.category || "general"}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-xs text-ink-secondary">
                    {skill.description || "Reusable SKILL.md instruction pack."}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleOpenSkill(skill.name)}
                    className="studio-focus inline-flex h-7 items-center gap-1 rounded-lg border border-hairline bg-obsidian-0 px-2.5 text-[11px] text-ink-secondary hover:border-hairline-strong hover:text-ink-primary"
                  >
                    <FileText className="h-3 w-3" aria-hidden="true" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={skill.enabled}
                    aria-label={`Toggle skill ${skill.name}`}
                    disabled={busy}
                    onClick={() => onToggleSkill(skill.name, !skill.enabled)}
                    className={`studio-focus relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-45 ${
                      skill.enabled ? "bg-apricot" : "bg-obsidian-3"
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-porcelain transition-transform ${
                        skill.enabled ? "translate-x-4.5" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Inline SKILL.md Editor Drawer */}
      {(selectedSkill || loadingSkill) && (
        <aside className="flex w-full shrink-0 flex-col rounded-2xl border border-hairline-strong bg-obsidian-1 p-4 lg:w-[440px]">
          {loadingSkill || !selectedSkill ? (
            <p className="text-xs text-ink-tertiary">Loading SKILL.md...</p>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3">
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-ink-primary">
                    {selectedSkill.name}
                  </div>
                  <div className="truncate font-mono text-[10.5px] text-ink-tertiary">
                    {selectedSkill.path}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={savingSkill}
                    onClick={() => void handleSaveSkill()}
                    className="studio-focus inline-flex h-7 items-center gap-1 rounded-lg bg-porcelain px-2.5 text-xs font-medium text-[#141110] hover:bg-white disabled:opacity-45"
                  >
                    <Save className="h-3 w-3" aria-hidden="true" />
                    <span>{savedNotice ? "Saved" : savingSkill ? "Saving..." : "Save"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedSkill(null)}
                    aria-label="Close skill editor"
                    className="studio-focus inline-flex h-7 w-7 items-center justify-center rounded-lg text-ink-tertiary hover:bg-obsidian-2 hover:text-ink-primary"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <textarea
                aria-label="SKILL.md content"
                value={draftContent}
                onChange={(e) => setDraftContent(e.target.value)}
                rows={16}
                className="studio-focus mt-3 flex-1 resize-y rounded-xl border border-hairline bg-obsidian-0 p-3 font-mono text-xs leading-relaxed text-ink-primary"
              />
            </>
          )}
        </aside>
      )}
    </div>
  );
}
