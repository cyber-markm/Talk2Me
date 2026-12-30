"use client";

import { Clock, Trash2, X } from "lucide-react";
import { getAccentById } from "@/lib/accents";
import { getScenarioByConfig } from "@/lib/scenarios";
import type { SavedSession } from "@/lib/types";

interface HistoryListProps {
  sessions: SavedSession[];
  onSelect: (session: SavedSession) => void;
  onClearAll: () => void;
  onClose: () => void;
}

function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

export function HistoryList({
  sessions,
  onSelect,
  onClearAll,
  onClose,
}: HistoryListProps) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#050914]/50 backdrop-blur-[2px] dark:bg-black/70">
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#E6E0D3] bg-[#F6F3EC] shadow-xl dark:border-[#1A2640] dark:bg-[#050914]">
        <div className="flex items-center justify-between border-b border-[#E6E0D3] bg-[#FCFBF8] px-5 py-4 dark:border-[#1A2640] dark:bg-[#080F1E]">
          <div>
            <h2 className="text-base font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
              Practice History
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your past practice sessions
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-500 transition hover:bg-[#F2EFE7] hover:text-[#0B1324] dark:text-slate-400 dark:hover:bg-[#121D35] dark:hover:text-[#F4F2EC]"
            aria-label="Close history"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#F6F3EC] p-4 dark:bg-[#050914]">
          {sessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Clock className="h-8 w-8 text-slate-400 dark:text-slate-600" />
              <p className="mt-3 text-sm font-semibold text-[#0B1324] dark:text-[#F4F2EC]">
                No saved sessions yet
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                Finish a voice call or teleprompter reading to save your
                feedback here automatically.
              </p>
            </div>
          ) : (
            sessions.map((session) => {
              const isTeleprompter = Boolean(session.teleprompterMeta);
              const accent = getAccentById(session.config.accentId);
              const scenario = getScenarioByConfig(session.config);
              const score = isTeleprompter
                ? session.teleprompterMeta?.feedback.overallScore
                : session.feedback?.overallScore;

              return (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => onSelect(session)}
                  className="glass-card glass-interactive flex w-full items-center justify-between gap-3 rounded-2xl p-4 text-left"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
                      <span
                        className={
                          isTeleprompter
                            ? "text-[#8C6B23] dark:text-[#D8BE82]"
                            : "text-[#0B162C] dark:text-slate-300"
                        }
                      >
                        {isTeleprompter ? "Teleprompter" : session.config.mode}
                      </span>
                      <span className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {isTeleprompter
                          ? `~${session.teleprompterMeta?.feedback.estimatedWpm} words/min`
                          : accent.shortLabel}
                      </span>
                    </div>
                    <p className="truncate text-sm font-bold text-[#0B1324] dark:text-[#F4F2EC]">
                      {isTeleprompter
                        ? session.teleprompterMeta?.roleTitle
                        : scenario.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {formatDate(session.createdAt)} ·{" "}
                      {Math.floor(session.durationSeconds / 60)}m{" "}
                      {session.durationSeconds % 60}s
                    </p>
                  </div>
                  {typeof score === "number" && (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#C29F52] bg-[#FBF6E8] text-sm font-extrabold text-[#6B5016] dark:border-[#C9A962]/65 dark:bg-[#101B33] dark:text-[#E2CB92]">
                      {score}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>

        {sessions.length > 0 && (
          <div className="border-t border-[#E6E0D3] bg-[#FCFBF8] p-4 dark:border-[#1A2640] dark:bg-[#080F1E]">
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#E2DCD0] bg-white py-2.5 text-xs font-semibold text-slate-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300 dark:hover:border-rose-500/50 dark:hover:bg-rose-950/40 dark:hover:text-rose-200"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Saved History
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
