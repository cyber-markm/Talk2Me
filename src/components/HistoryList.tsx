"use client";

import { useRef, useState } from "react";
import {
  Award,
  Bookmark,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  Flame,
  Globe2,
  Loader2,
  Mic,
  Share2,
  Trash2,
  TrendingUp,
  Trophy,
  Upload,
  X,
} from "lucide-react";
import { getAccentById } from "@/lib/accents";
import {
  computeLevelInfo,
  exportUserBackup,
  importUserBackup,
} from "@/lib/local-progress";
import { getScenarioByConfig } from "@/lib/scenarios";
import { shareOrDownloadProgressCard } from "@/lib/share-card";
import type { AccentId, SavedSession, StreakData, XpData } from "@/lib/types";

interface HistoryListProps {
  accentId: AccentId;
  sessions: SavedSession[];
  streak: StreakData;
  xpData: XpData;
  completedProgramDays: number[];
  phrasebookCount: number;
  warmupDoneToday: boolean;
  onImportSuccess: () => void;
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

function localDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function HistoryList({
  accentId,
  sessions,
  streak,
  xpData,
  completedProgramDays,
  phrasebookCount,
  warmupDoneToday,
  onImportSuccess,
  onSelect,
  onClearAll,
  onClose,
}: HistoryListProps) {
  const activeAccent = getAccentById(accentId);
  const levelInfo = computeLevelInfo(xpData.totalXp);
  const [tab, setTab] = useState<"progress" | "sessions">("progress");
  const [backupStatus, setBackupStatus] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [sharingCard, setSharingCard] = useState(false);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Weekly practice dots (last 7 local days)
  const activeSet = new Set(streak.activeDates ?? []);
  if (streak.lastPracticeDate) activeSet.add(streak.lastPracticeDate);
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = localDayKey(d);
    const label = d.toLocaleDateString(undefined, { weekday: "narrow" });
    return { key, label, active: activeSet.has(key), isToday: i === 6 };
  });

  // Scores from saved sessions (oldest -> newest for sparkline)
  const scored = sessions
    .map((s) => ({
      id: s.id,
      score: s.teleprompterMeta
        ? s.teleprompterMeta.feedback.overallScore
        : s.feedback?.overallScore,
      createdAt: s.createdAt,
    }))
    .filter(
      (item): item is { id: string; score: number; createdAt: number } =>
        typeof item.score === "number" && Number.isFinite(item.score) && item.score > 0
    )
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(-12);

  const avgScore =
    scored.length > 0
      ? Math.round(scored.reduce((sum, item) => sum + item.score, 0) / scored.length)
      : null;
  const bestScore =
    scored.length > 0 ? Math.max(...scored.map((item) => item.score)) : null;

  const sparklinePoints = (() => {
    if (scored.length === 0) return "";
    const width = 260;
    const height = 56;
    const padX = 8;
    const padY = 8;
    if (scored.length === 1) {
      const y = height - padY - (scored[0].score / 100) * (height - padY * 2);
      return `${width / 2},${y}`;
    }
    return scored
      .map((item, idx) => {
        const x =
          padX + (idx / (scored.length - 1)) * (width - padX * 2);
        const y =
          height - padY - (Math.max(0, Math.min(100, item.score)) / 100) * (height - padY * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  })();

  const badges = [
    {
      id: "first-step",
      label: "First Step",
      desc: "1 session",
      unlocked: streak.totalSessions >= 1,
      icon: Mic,
    },
    {
      id: "streak-3",
      label: "3-Day Streak",
      desc: "3 days",
      unlocked: streak.bestStreak >= 3,
      icon: Flame,
    },
    {
      id: "streak-7",
      label: "7-Day Legend",
      desc: "7 days",
      unlocked: streak.bestStreak >= 7,
      icon: Trophy,
    },
    {
      id: "phrases-5",
      label: "Phrase Collector",
      desc: "5 saved",
      unlocked: phrasebookCount >= 5,
      icon: Bookmark,
    },
    {
      id: "warmup-pro",
      label: "Warm-Up Pro",
      desc: "Today done",
      unlocked: warmupDoneToday,
      icon: CheckCircle2,
    },
    {
      id: "scorer-80",
      label: "80+ Scorer",
      desc: "Score 80+",
      unlocked: (bestScore ?? 0) >= 80,
      icon: Award,
    },
    {
      id: "plan-week-1",
      label: "30-Day Starter",
      desc: "7/30 days",
      unlocked: completedProgramDays.length >= 7,
      icon: CalendarDays,
    },
    {
      id: "plan-30",
      label: "30-Day Grad",
      desc: "30/30 days",
      unlocked: completedProgramDays.length >= 30,
      icon: Trophy,
    },
  ];

  const unlockedCount = badges.filter((b) => b.unlocked).length;

  const handleShareProgressCard = async () => {
    setSharingCard(true);
    setShareStatus(null);
    try {
      const outcome = await shareOrDownloadProgressCard({
        level: xpData.level,
        rankTitle: xpData.rankTitle,
        totalXp: xpData.totalXp,
        currentStreak: streak.currentStreak,
        bestStreak: streak.bestStreak,
        totalSessions: streak.totalSessions,
        programDaysDone: completedProgramDays.length,
        phrasebookCount,
        last7Active: last7Days.map((d) => d.active),
        unlockedBadges: badges.filter((b) => b.unlocked).map((b) => b.label),
        accentLabel: activeAccent.label,
      });
      setShareStatus(
        outcome === "shared"
          ? "Progress card shared!"
          : "Progress card PNG downloaded!"
      );
    } catch {
      setShareStatus("Could not generate progress card right now.");
    } finally {
      setSharingCard(false);
    }
  };

  const handleExport = () => {
    try {
      const json = exportUserBackup();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `talk2me-backup-${localDayKey(new Date())}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBackupStatus({
        ok: true,
        text: "Backup file downloaded to your device.",
      });
    } catch {
      setBackupStatus({
        ok: false,
        text: "Could not export backup right now.",
      });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const res = importUserBackup(text);
      if (res.ok) {
        onImportSuccess();
        setBackupStatus({
          ok: true,
          text: res.summary ?? "Backup restored successfully.",
        });
      } else {
        setBackupStatus({
          ok: false,
          text: res.error ?? "Could not restore backup.",
        });
      }
    } catch {
      setBackupStatus({
        ok: false,
        text: "Could not read that backup file.",
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#050914]/50 backdrop-blur-[2px] dark:bg-black/70">
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#E6E0D3] bg-[#F6F3EC] shadow-xl dark:border-[#1A2640] dark:bg-[#050914]">
        {/* Header */}
        <div className="safe-pt flex items-center justify-between gap-2 border-b border-[#E6E0D3] bg-[#FCFBF8] px-5 py-4 dark:border-[#1A2640] dark:bg-[#080F1E]">
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
              My Progress &amp; History
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Saved on your device — works 100% offline
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-xl p-2 text-slate-500 transition hover:bg-[#F2EFE7] hover:text-[#0B1324] dark:text-slate-400 dark:hover:bg-[#121D35] dark:hover:text-[#F4F2EC]"
            aria-label="Close progress drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="border-b border-[#E6E0D3] bg-[#FCFBF8] px-4 py-3 dark:border-[#1A2640] dark:bg-[#080F1E]">
          <div className="inline-flex w-full rounded-xl border border-[#E6E0D3] bg-[#F2EFE7] p-0.5 dark:border-[#1E2B45] dark:bg-[#0C1426]">
            <button
              type="button"
              onClick={() => setTab("progress")}
              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                tab === "progress"
                  ? "bg-white text-[#0B1324] shadow-xs dark:bg-[#162544] dark:text-[#F4F2EC]"
                  : "text-slate-600 hover:text-[#0B1324] dark:text-slate-400 dark:hover:text-[#F4F2EC]"
              }`}
            >
              Progress
            </button>
            <button
              type="button"
              onClick={() => setTab("sessions")}
              className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold tabular-nums transition ${
                tab === "sessions"
                  ? "bg-white text-[#0B1324] shadow-xs dark:bg-[#162544] dark:text-[#F4F2EC]"
                  : "text-slate-600 hover:text-[#0B1324] dark:text-slate-400 dark:hover:text-[#F4F2EC]"
              }`}
            >
              Sessions ({new Intl.NumberFormat().format(sessions.length)})
            </button>
          </div>
        </div>

        {/* Body */}
        <div
          className={`flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[#F6F3EC] p-4 dark:bg-[#050914] ${
            tab === "sessions" && sessions.length > 0 ? "" : "safe-pb"
          }`}
        >
          {tab === "progress" ? (
            <>
              {/* Speaker Level & XP Progress */}
              <div className="glass-card space-y-2.5 rounded-2xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0B162C] text-xs font-extrabold tabular-nums text-[#D8BE82] dark:bg-[#D8BE82] dark:text-[#060B17]">
                      L{xpData.level}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                        {xpData.rankTitle}
                      </p>
                      <p className="text-[11px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                        {new Intl.NumberFormat().format(xpData.totalXp)} XP total
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] font-bold tabular-nums text-[#8C6B23] dark:text-[#D8BE82]">
                    {new Intl.NumberFormat().format(
                      Math.max(0, xpData.nextLevelXp - xpData.totalXp)
                    )}{" "}
                    XP to Lv. {xpData.level + 1}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EAE5D9] dark:bg-[#16233E]">
                  <div
                    className="h-full w-full origin-left rounded-full bg-[#C29F52] transition-transform duration-300 ease-out dark:bg-[#D8BE82]"
                    style={{
                      transform: `scaleX(${Math.max(0, Math.min(1, levelInfo.progressPct / 100))})`,
                    }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                    <CalendarDays className="h-3.5 w-3.5 text-[#8C6B23] dark:text-[#D8BE82]" />
                    30-Day Program: {completedProgramDays.length} / 30 days
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#DEC994] bg-[#FBF6E8] px-2 py-0.5 text-[10px] font-bold text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#14223E] dark:text-[#E2CB92]">
                    <Globe2 className="h-3 w-3" />
                    {activeAccent.shortLabel}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={sharingCard}
                  onClick={handleShareProgressCard}
                  className="btn-3d-gold inline-flex w-full items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-extrabold disabled:opacity-60"
                >
                  {sharingCard ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Share2 className="h-3.5 w-3.5" />
                  )}
                  {sharingCard ? "Creating PNG Card..." : "Share My Progress Card"}
                </button>
                {shareStatus && (
                  <p className="text-center text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    {shareStatus}
                  </p>
                )}
              </div>

              {/* Weekly Dots + Stat Tiles */}
              <div className="glass-card space-y-4 rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
                    Last 7 Days
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {last7Days.filter((d) => d.active).length} / 7 active
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1.5 text-center">
                  {last7Days.map((day) => (
                    <div key={day.key} className="flex flex-col items-center gap-1.5">
                      <div
                        className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-bold sm:h-8 sm:w-8 ${
                          day.active
                            ? "border-emerald-400 bg-emerald-500 text-white"
                            : day.isToday
                              ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962] dark:bg-[#101B33] dark:text-[#D8BE82]"
                              : "border-[#E6E0D3] bg-[#F9F7F2] text-slate-400 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-500"
                        }`}
                      >
                        {day.active ? "✓" : day.label}
                      </div>
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        {day.isToday ? "Today" : day.label}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-[#E6E0D3] pt-3 dark:border-[#1A2640]">
                  <div className="rounded-xl bg-[#F9F7F2] p-2.5 text-center dark:bg-[#080F1E]">
                    <p className="text-lg font-extrabold tabular-nums text-[#0B1324] dark:text-[#F4F2EC]">
                      {new Intl.NumberFormat().format(streak.currentStreak)}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      Current Streak
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F9F7F2] p-2.5 text-center dark:bg-[#080F1E]">
                    <p className="text-lg font-extrabold tabular-nums text-[#8C6B23] dark:text-[#D8BE82]">
                      {new Intl.NumberFormat().format(streak.bestStreak)}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      Best Streak
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F9F7F2] p-2.5 text-center dark:bg-[#080F1E]">
                    <p className="text-lg font-extrabold tabular-nums text-[#0B1324] dark:text-[#F4F2EC]">
                      {new Intl.NumberFormat().format(streak.totalSessions)}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      Sessions
                    </p>
                  </div>
                </div>
              </div>

              {/* Speaking Score Trend */}
              <div className="glass-card space-y-3 rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
                    <TrendingUp className="h-3.5 w-3.5" />
                    Score Trend
                  </span>
                  {avgScore !== null && bestScore !== null && (
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Avg <strong>{avgScore}</strong> · Best{" "}
                      <strong>{bestScore}</strong>
                    </span>
                  )}
                </div>

                {scored.length === 0 ? (
                  <p className="rounded-xl bg-[#F9F7F2] p-3 text-center text-xs text-slate-500 dark:bg-[#080F1E] dark:text-slate-400">
                    Complete a live call, interview, or scored teleprompter
                    reading to see your score curve here!
                  </p>
                ) : (
                  <svg
                    viewBox="0 0 260 56"
                    className="h-16 w-full overflow-visible rounded-xl bg-[#F9F7F2] p-1 dark:bg-[#080F1E]"
                    role="img"
                    aria-label={`Score trend across ${scored.length} ${scored.length === 1 ? "session" : "sessions"}`}
                  >
                    <line
                      x1="8"
                      y1="28"
                      x2="252"
                      y2="28"
                      stroke="currentColor"
                      strokeDasharray="3 3"
                      className="text-slate-300 dark:text-slate-700"
                    />
                    {scored.length > 1 && (
                      <polyline
                        fill="none"
                        stroke="#C29F52"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={sparklinePoints}
                      />
                    )}
                    {scored.map((item, idx) => {
                      const x =
                        scored.length === 1
                          ? 130
                          : 8 + (idx / (scored.length - 1)) * 244;
                      const y =
                        48 - (Math.max(0, Math.min(100, item.score)) / 100) * 40;
                      return (
                        <circle
                          key={item.id}
                          cx={x}
                          cy={y}
                          r="3.5"
                          className="fill-[#0B162C] stroke-[#D8BE82] dark:fill-[#D8BE82] dark:stroke-[#050914]"
                          strokeWidth="1.5"
                        />
                      );
                    })}
                  </svg>
                )}
              </div>

              {/* Milestone Badges */}
              <div className="glass-card space-y-3 rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
                    Milestone Badges
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {unlockedCount} / {badges.length} unlocked
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {badges.map((b) => {
                    const Icon = b.icon;
                    return (
                      <div
                        key={b.id}
                        className={`flex items-center gap-2.5 rounded-xl border p-2.5 ${
                          b.unlocked
                            ? "border-[#C29F52] bg-[#FBF6E8] dark:border-[#C9A962]/55 dark:bg-[#101B33]"
                            : "border-[#E6E0D3] bg-[#F9F7F2] opacity-55 dark:border-[#1A2640] dark:bg-[#080F1E]"
                        }`}
                      >
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                            b.unlocked
                              ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#D8BE82] dark:text-[#060B17]"
                              : "bg-[#EAE5D9] text-slate-500 dark:bg-[#121D35] dark:text-slate-500"
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#0B1324] dark:text-[#F4F2EC]">
                            {b.label}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            {b.unlocked ? "Unlocked!" : b.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Backup & Restore */}
              <div className="glass-card space-y-3 rounded-2xl p-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
                    Backup &amp; Restore
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Switching phones? Save a copy of your streak, Phrasebook,
                    saved scripts, and history.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExport}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B162C] px-3 py-2.5 text-xs font-bold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export Backup
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2DCD0] bg-white px-3 py-2.5 text-xs font-bold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC]"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Restore Backup
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </div>
                {backupStatus && (
                  <p
                    className={`rounded-xl border px-3 py-2 text-[11px] font-semibold ${
                      backupStatus.ok
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200"
                        : "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/40 dark:text-rose-200"
                    }`}
                  >
                    {backupStatus.text}
                  </p>
                )}
              </div>
            </>
          ) : sessions.length === 0 ? (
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
                    <p
                      title={
                        isTeleprompter
                          ? session.teleprompterMeta?.roleTitle
                          : scenario.title
                      }
                      className="truncate text-sm font-bold text-[#0B1324] dark:text-[#F4F2EC]"
                    >
                      {isTeleprompter
                        ? session.teleprompterMeta?.roleTitle
                        : scenario.title}
                    </p>
                    <p className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      {formatDate(session.createdAt)} ·{" "}
                      {Math.floor(session.durationSeconds / 60)}m{" "}
                      {session.durationSeconds % 60}s
                    </p>
                  </div>
                  {typeof score === "number" && (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#C29F52] bg-[#FBF6E8] text-sm font-extrabold tabular-nums text-[#6B5016] dark:border-[#C9A962]/65 dark:bg-[#101B33] dark:text-[#E2CB92]">
                      {score}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>

        {tab === "sessions" && sessions.length > 0 && (
          <div className="safe-pb border-t border-[#E6E0D3] bg-[#FCFBF8] p-4 dark:border-[#1A2640] dark:bg-[#080F1E]">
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
