"use client";

import { useState } from "react";
import {
  Bookmark,
  Check,
  Plus,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import type { PhrasebookItem } from "@/lib/types";

interface PhrasebookDrawerProps {
  items: PhrasebookItem[];
  onToggleMastered: (id: string) => void;
  onDelete: (id: string) => void;
  onAddManual: (phrase: string, note: string) => void;
  onClose: () => void;
}

type FilterTab = "practice" | "mastered" | "all";

export function PhrasebookDrawer({
  items,
  onToggleMastered,
  onDelete,
  onAddManual,
  onClose,
}: PhrasebookDrawerProps) {
  const [tab, setTab] = useState<FilterTab>("practice");
  const [showAdd, setShowAdd] = useState(false);
  const [newPhrase, setNewPhrase] = useState("");
  const [newNote, setNewNote] = useState("");

  const filtered = items.filter((item) => {
    if (tab === "practice") return !item.mastered;
    if (tab === "mastered") return item.mastered;
    return true;
  });

  const practiceCount = items.filter((i) => !i.mastered).length;
  const masteredCount = items.filter((i) => i.mastered).length;

  const speakPhrase = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-US";
      utterance.rate = 0.94;
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore speech synthesis errors
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPhrase.trim();
    if (!cleaned) return;
    onAddManual(cleaned, newNote.trim());
    setNewPhrase("");
    setNewNote("");
    setShowAdd(false);
    setTab("practice");
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#050914]/50 backdrop-blur-[2px] dark:bg-black/70">
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#E6E0D3] bg-[#F6F3EC] shadow-xl dark:border-[#1A2640] dark:bg-[#050914]">
        <div className="flex items-center justify-between border-b border-[#E6E0D3] bg-[#FCFBF8] px-5 py-4 dark:border-[#1A2640] dark:bg-[#080F1E]">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
              <Bookmark className="h-4 w-4 text-[#8C6B23] dark:text-[#D8BE82]" />
              My Phrasebook
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Saved on your device — works 100% offline
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-500 transition hover:bg-[#F2EFE7] hover:text-[#0B1324] dark:text-slate-400 dark:hover:bg-[#121D35] dark:hover:text-[#F4F2EC]"
            aria-label="Close phrasebook"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Filter tabs + Add button */}
        <div className="flex items-center justify-between gap-2 border-b border-[#E6E0D3] bg-[#FCFBF8] px-4 py-3 dark:border-[#1A2640] dark:bg-[#080F1E]">
          <div className="inline-flex rounded-xl border border-[#E6E0D3] bg-[#F2EFE7] p-0.5 dark:border-[#1E2B45] dark:bg-[#0C1426]">
            {[
              { id: "practice" as FilterTab, label: `Practice (${practiceCount})` },
              { id: "mastered" as FilterTab, label: `Done (${masteredCount})` },
              { id: "all" as FilterTab, label: "All" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  tab === t.id
                    ? "bg-white text-[#0B1324] shadow-xs dark:bg-[#162544] dark:text-[#F4F2EC]"
                    : "text-slate-600 hover:text-[#0B1324] dark:text-slate-400 dark:hover:text-[#F4F2EC]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAdd((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-xl bg-[#0B162C] px-3 py-1.5 text-xs font-bold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>

        {/* Manual Add Form */}
        {showAdd && (
          <form
            onSubmit={handleSubmit}
            className="space-y-2 border-b border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1A2640] dark:bg-[#080F1E]"
          >
            <input
              type="text"
              value={newPhrase}
              onChange={(e) => setNewPhrase(e.target.value)}
              placeholder="Phrase or word to remember..."
              maxLength={180}
              className="w-full rounded-xl border border-[#E2DCD0] bg-white px-3 py-2 text-xs text-[#0B1324] placeholder-slate-400 outline-none focus:border-[#C29F52] focus:ring-2 focus:ring-[#C29F52]/20 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:placeholder-slate-500 dark:focus:border-[#C9A962] dark:focus:ring-[#C9A962]/15"
            />
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Short tip or meaning (optional)"
              maxLength={220}
              className="w-full rounded-xl border border-[#E2DCD0] bg-white px-3 py-2 text-xs text-[#0B1324] placeholder-slate-400 outline-none focus:border-[#C29F52] focus:ring-2 focus:ring-[#C29F52]/20 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:placeholder-slate-500 dark:focus:border-[#C9A962] dark:focus:ring-[#C9A962]/15"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-[#EAE5D9] dark:text-slate-300 dark:hover:bg-[#121D35]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0B162C] px-3.5 py-1.5 text-xs font-bold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
              >
                Save Phrase
              </button>
            </div>
          </form>
        )}

        {/* Items list */}
        <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#F6F3EC] p-4 dark:bg-[#050914]">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Bookmark className="h-8 w-8 text-slate-400 dark:text-slate-600" />
              <p className="mt-3 text-sm font-semibold text-[#0B1324] dark:text-[#F4F2EC]">
                {tab === "mastered"
                  ? "No mastered phrases yet"
                  : "All caught up!"}
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                Upgrades and words to practice from your calls &amp;
                teleprompter readings show up here automatically.
              </p>
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                className="glass-card space-y-2 rounded-2xl p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded-md bg-[#F2EFE7] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0B162C] dark:bg-[#121D35] dark:text-slate-300">
                    {item.kind === "upgrade" ? "Better Way" : "Practice"} ·{" "}
                    {item.sourceTitle}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                    aria-label="Remove phrase"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {item.original && (
                  <p className="text-xs text-slate-500 line-through dark:text-slate-400">
                    {item.original}
                  </p>
                )}

                <p className="text-sm font-bold leading-snug text-[#0B1324] dark:text-[#F4F2EC]">
                  &ldquo;{item.phrase}&rdquo;
                </p>

                {item.note && (
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.note}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => speakPhrase(item.phrase)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2DCD0] bg-[#F9F7F2] px-2.5 py-1.5 text-xs font-semibold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-[#8C6B23] dark:text-[#D8BE82]" />
                    Listen
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleMastered(item.id)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                      item.mastered
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-200"
                        : "border-[#E2DCD0] bg-[#F9F7F2] text-[#0B1324] hover:border-emerald-500 hover:text-emerald-700 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-200"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {item.mastered ? "Mastered" : "Mark Done"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
