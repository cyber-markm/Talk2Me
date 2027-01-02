"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Globe2,
  Play,
  Share2,
  Trophy,
} from "lucide-react";
import { getAccentById } from "@/lib/accents";
import { shareTalk2MeApp } from "@/lib/share-app";
import { playTapChime } from "@/lib/sound-fx";
import {
  PROGRAM_WEEKS,
  THIRTY_DAY_PLAN,
  getNextProgramDay,
  type ProgramTaskTarget,
} from "@/lib/thirty-day-plan";
import type { AccentId, NativeLanguageId } from "@/lib/types";

interface ThirtyDayStageProps {
  accentId: AccentId;
  completedDays: number[];
  nativeLanguage: NativeLanguageId;
  onToggleDayComplete: (day: number) => void;
  onLaunchTask: (target: ProgramTaskTarget) => void;
  onBack: () => void;
}

const MILESTONE_DAYS = [
  { day: 7, label: "Day 7" },
  { day: 14, label: "Day 14" },
  { day: 21, label: "Day 21" },
  { day: 30, label: "Day 30" },
];

export function ThirtyDayStage({
  accentId,
  completedDays,
  nativeLanguage,
  onToggleDayComplete,
  onLaunchTask,
  onBack,
}: ThirtyDayStageProps) {
  const accent = getAccentById(accentId);
  const initialDay = getNextProgramDay(completedDays);
  const [selectedDayNum, setSelectedDayNum] = useState<number>(initialDay);
  const [shareState, setShareState] = useState<null | "shared" | "copied">(null);

  const handleShareMilestone = async (day: number, badge: string) => {
    playTapChime();
    const res = await shareTalk2MeApp(
      `I'm on Day ${day} (${badge}) of Talk2Me's free 30-Day Offline English Program!`
    );
    if (res === "shared" || res === "copied") {
      setShareState(res);
      window.setTimeout(() => setShareState(null), 2200);
    }
  };

  const completedSet = new Set(completedDays);
  const selectedDay =
    THIRTY_DAY_PLAN.find((d) => d.day === selectedDayNum) ?? THIRTY_DAY_PLAN[0];
  const activeWeekMeta =
    PROGRAM_WEEKS.find((w) => w.week === selectedDay.week) ?? PROGRAM_WEEKS[0];

  const doneCount = completedDays.length;
  const pct = Math.round((doneCount / 30) * 100);
  const isSelectedDone = completedSet.has(selectedDay.day);

  const handleSelectWeek = (weekNum: 1 | 2 | 3 | 4) => {
    playTapChime();
    const week = PROGRAM_WEEKS.find((w) => w.week === weekNum);
    if (!week) return;
    const firstOpen = week.days.find((d) => !completedSet.has(d));
    setSelectedDayNum(firstOpen ?? week.days[0]);
  };

  const handleSelectDay = (day: number) => {
    playTapChime();
    setSelectedDayNum(day);
  };

  const handleJumpNext = () => {
    playTapChime();
    if (selectedDay.day < 30) {
      setSelectedDayNum(selectedDay.day + 1);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 pb-12">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            playTapChime();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2DCD0] bg-white px-3 py-2 text-xs font-bold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/55"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </button>

        <span className="inline-flex items-center gap-1 rounded-full border border-[#DEC994] bg-[#FBF6E8] px-2.5 py-1 text-[11px] font-bold text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#14223E] dark:text-[#E2CB92]">
          <Globe2 className="h-3 w-3" />
          {accent.regionBadge} · {accent.shortLabel}
        </span>
      </div>

      {/* Hero Progress Card */}
      <div className="glass-card card-tactile space-y-4 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
              <CalendarDays className="h-3.5 w-3.5" />
              30 Days to Better English
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight tabular-nums text-[#0B1324] dark:text-[#F4F2EC]">
              {doneCount === 30
                ? "You finished all 30 days!"
                : `${doneCount} / 30 Days Complete`}
            </h1>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
              4–6 focused minutes a day using Talk2Me&apos;s bundled offline
              audio — zero internet or API quota required.
            </p>
          </div>
          <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-[#C29F52] bg-[#FBF6E8] text-center dark:border-[#C9A962]/60 dark:bg-[#101B33]">
            <span className="text-lg font-extrabold leading-none tabular-nums text-[#7A5B1A] dark:text-[#E2CB92]">
              {pct}%
            </span>
            <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Done
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-3.5 w-full overflow-hidden rounded-full border border-[#E6E0D3] bg-[#F2EFE7] dark:border-[#1E2B45] dark:bg-[#080F1E]">
          <div
            className="h-full w-full origin-left rounded-full bg-[#C29F52] transition-transform duration-300 ease-out dark:bg-[#D8BE82]"
            style={{
              transform: `scaleX(${Math.max(doneCount > 0 ? 0.04 : 0, Math.min(1, pct / 100))})`,
            }}
          />
        </div>

        {/* 4 Milestone Chips */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MILESTONE_DAYS.map((m) => {
            const reached = completedSet.has(m.day);
            return (
              <button
                key={m.day}
                type="button"
                onClick={() => handleSelectDay(m.day)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[11px] font-extrabold transition ${
                  reached
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200"
                    : "border-[#E6E0D3] bg-[#F9F7F2] text-slate-600 hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-400"
                }`}
              >
                {m.day === 30 ? (
                  <Trophy className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Award className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Week Selector Tabs */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PROGRAM_WEEKS.map((w) => {
          const isActive = w.week === activeWeekMeta.week;
          const weekDone = w.days.filter((d) => completedSet.has(d)).length;
          return (
            <button
              key={w.week}
              type="button"
              onClick={() => handleSelectWeek(w.week)}
              className={`glass-card card-tactile flex flex-col items-start gap-1 rounded-2xl p-3 text-left ${
                isActive ? "card-selected" : ""
              }`}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span
                  className={`text-[10px] font-extrabold uppercase tracking-wider ${
                    isActive
                      ? "text-[#8C6B23] dark:text-[#D8BE82]"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  Week {w.week}
                </span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    weekDone === w.days.length
                      ? "bg-emerald-600 text-white"
                      : "bg-[#F2EFE7] text-[#0B1324] dark:bg-[#121D35] dark:text-slate-300"
                  }`}
                >
                  {weekDone}/{w.days.length}
                </span>
              </div>
              <p className="line-clamp-1 text-xs font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                {w.title}
              </p>
              <p className="line-clamp-1 text-[10px] text-slate-500 dark:text-slate-400">
                Days {w.days[0]}–{w.days[w.days.length - 1]}
              </p>
            </button>
          );
        })}
      </div>

      {/* Day Stepper Strip */}
      <div className="glass-card rounded-2xl p-3.5 sm:p-4">
        <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
          <span className="font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
            Week {activeWeekMeta.week}: {activeWeekMeta.title}
          </span>
          <span className="hidden text-[11px] text-slate-500 dark:text-slate-400 sm:inline">
            {activeWeekMeta.subtitle}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {activeWeekMeta.days.map((dayNum) => {
            const done = completedSet.has(dayNum);
            const selected = dayNum === selectedDay.day;
            const isMilestone =
              dayNum === 7 || dayNum === 14 || dayNum === 21 || dayNum === 30;
            return (
              <button
                key={dayNum}
                type="button"
                onClick={() => handleSelectDay(dayNum)}
                className={`btn-3d-surface flex h-11 min-w-[3.1rem] flex-1 items-center justify-center gap-1 rounded-xl border px-2 text-xs font-extrabold transition ${
                  selected
                    ? "border-[#C29F52] bg-[#0B162C] text-[#D8BE82] ring-2 ring-[#C9A962]/45 dark:border-[#D8BE82] dark:bg-[#162544] dark:text-[#D8BE82]"
                    : done
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200"
                      : "border-[#E6E0D3] bg-[#F9F7F2] text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC]"
                }`}
              >
                {done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : isMilestone ? (
                  <Trophy className="h-3.5 w-3.5 shrink-0 text-[#C29F52] dark:text-[#D8BE82]" />
                ) : null}
                <span>D{dayNum}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Day Detail Card */}
      <div className="glass-card card-tactile space-y-5 rounded-3xl p-5 sm:p-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-[#0B162C] px-3 py-1 text-[11px] font-extrabold text-[#D8BE82] dark:bg-[#D8BE82] dark:text-[#060B17]">
                Day {selectedDay.day} of 30
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#E6E0D3] bg-[#F9F7F2] px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300">
                <Clock className="h-3 w-3" />~{selectedDay.minutes} min
              </span>
              {isSelectedDone && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-extrabold text-white">
                  <CheckCircle2 className="h-3 w-3" />
                  Completed
                </span>
              )}
            </div>
            <span className="text-[11px] font-extrabold text-[#8C6B23] dark:text-[#D8BE82]">
              +50 XP Reward
            </span>
          </div>

          <h2 className="text-xl font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC] sm:text-2xl">
            {selectedDay.title}
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {selectedDay.focus}
          </p>
        </div>

        {/* Milestone Callout */}
        {selectedDay.milestoneBadge && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DEC994] bg-[#FBF6E8] p-3.5 dark:border-[#C9A962]/40 dark:bg-[#C9A962]/10">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B162C] text-[#D8BE82] dark:bg-[#D8BE82] dark:text-[#060B17]">
                <Trophy className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
                  Week {selectedDay.week} Milestone
                </p>
                <p className="text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                  {selectedDay.milestoneBadge}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                void handleShareMilestone(
                  selectedDay.day,
                  selectedDay.milestoneBadge ?? "Milestone"
                )
              }
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#DEC994] bg-white px-3 py-1.5 text-xs font-bold text-[#7A5B1A] transition hover:border-[#C29F52] dark:border-[#C9A962]/40 dark:bg-[#101B33] dark:text-[#E2CB92]"
            >
              {shareState ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  {shareState === "shared" ? "Shared!" : "Copied!"}
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </>
              )}
            </button>
          </div>
        )}

        {/* Native Language Coaching Note */}
        <div className="rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-3.5 dark:border-[#1E2B45] dark:bg-[#080F1E]">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
            {nativeLanguage === "bisaya" ? "Bisaya Coach Tip" : "Tagalog Coach Tip"}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-sm">
            {nativeLanguage === "bisaya"
              ? selectedDay.bisayaNote
              : selectedDay.tagalogNote}
          </p>
        </div>

        {/* Day Task List */}
        <div className="space-y-2.5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Today&apos;s Offline Steps ({selectedDay.tasks.length})
          </p>
          {selectedDay.tasks.map((task, idx) => (
            <div
              key={`${selectedDay.day}-${idx}`}
              className="flex flex-col gap-3 rounded-2xl border border-[#E6E0D3] bg-white p-3.5 dark:border-[#1E2B45] dark:bg-[#0C1426] sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#F2EFE7] text-xs font-extrabold text-[#0B1324] dark:bg-[#16233E] dark:text-[#D8BE82]">
                  {idx + 1}
                </span>
                <div>
                  <p className="text-sm font-bold text-[#0B1324] dark:text-[#F4F2EC]">
                    {task.label}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {task.detail}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  playTapChime();
                  onLaunchTask(task.target);
                }}
                className="btn-3d-surface inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E2DCD0] bg-[#FCFBF8] px-3.5 py-2 text-xs font-extrabold text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#121D35] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/55"
              >
                <Play className="h-3 w-3 text-[#8C6B23] dark:text-[#D8BE82]" />
                {task.buttonLabel}
              </button>
            </div>
          ))}
        </div>

        {/* Complete CTA */}
        <div className="flex flex-col gap-2.5 border-t border-[#E6E0D3] pt-4 dark:border-[#1A2640] sm:flex-row">
          <button
            type="button"
            onClick={() => onToggleDayComplete(selectedDay.day)}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-extrabold ${
              isSelectedDone
                ? "btn-3d-surface border border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200"
                : "btn-3d-gold"
            }`}
          >
            <CheckCircle2 className="h-4.5 w-4.5" />
            {isSelectedDone
              ? `Day ${selectedDay.day} Completed (Tap to Undo)`
              : `Mark Day ${selectedDay.day} Complete (+50 XP)`}
          </button>

          {selectedDay.day < 30 && (
            <button
              type="button"
              onClick={handleJumpNext}
              className="btn-3d-navy inline-flex items-center justify-center gap-1.5 rounded-2xl px-5 py-3.5 text-sm font-extrabold sm:w-auto"
            >
              Day {selectedDay.day + 1}
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
