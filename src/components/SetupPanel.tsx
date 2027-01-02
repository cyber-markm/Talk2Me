"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  AudioWaveform,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Ear,
  Eye,
  Flame,
  Globe2,
  Headphones,
  Loader2,
  MessageCircle,
  MessageSquareQuote,
  Mic,
  Search,
  Square,
  Timer,
  Tv,
  Volume2,
  WifiOff,
  X,
} from "lucide-react";
import { ACCENTS, getAccentById, type AccentOption } from "@/lib/accents";
import {
  playElementUrl,
  resolveCachedAudioUrl,
} from "@/lib/offline-audio-player";
import offlineAudioManifest from "@/lib/offline-audio-manifest.json";
import { FeedbackSection } from "@/components/FeedbackSection";
import { Talk2MeCompanion } from "@/components/Talk2MeCompanion";
import { playTapChime } from "@/lib/sound-fx";
import { getNextProgramDay } from "@/lib/thirty-day-plan";
import { InstallAppBanner } from "@/components/InstallAppBanner";
import {
  NATIVE_LANGUAGE_OPTIONS,
  resolveNativeLanguage,
} from "@/lib/languages";
import { formatResetTimeInfo } from "@/lib/reset-time";
import {
  CONVERSATION_CATEGORIES,
  CONVERSATION_SCENARIOS,
  INTERVIEW_TRACKS,
  INTERVIEWER_STYLES,
} from "@/lib/scenarios";
import type {
  AccentId,
  DailyQuestProgress,
  NativeLanguageId,
  SessionConfig,
  StreakData,
  XpData,
} from "@/lib/types";

const OFFLINE_ACCENTS: Record<string, string> =
  offlineAudioManifest.accents ?? {};

interface SetupPanelProps {
  config: SessionConfig;
  setupMode: null | "conversation" | "interview";
  onChangeSetupMode: (mode: null | "conversation" | "interview") => void;
  onSelectAccent: (accentId: AccentId) => void;
  onSelectNativeLanguage: (lang: NativeLanguageId) => void;
  speechSpeed: "normal" | "slow";
  onChangeSpeechSpeed: (speed: "normal" | "slow") => void;
  streak: StreakData;
  xpData: XpData;
  dailyQuests: DailyQuestProgress;
  completedProgramDays: number[];
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  onChange: (next: SessionConfig) => void;
  onStartCall: () => void;
  onStartDailyChallenge: () => void;
  onOpenTeleprompter: () => void;
  onOpenOfflineInterview: () => void;
  onOpenSoundDrills: () => void;
  onOpenPhraseUpgrades: () => void;
  onOpenShadowing: () => void;
  onOpenQuiz: () => void;
  onOpenNoFreeze: () => void;
  onOpenThirtyDay: () => void;
  onOpenWarmup: () => void;
  warmupDoneToday: boolean;
  onPreviewSample: () => void;
  apiConfigured: boolean | null;
  isOnline: boolean;
  liveCallsRemaining: number | null;
  liveCallsLimit: number;
  globalLimitReached: boolean;
  limitsResetAt: string | null;
  onOpenSupport: () => void;
  errorMessage: string | null;
}

function SectionHeading({
  title,
  icon,
  right,
}: {
  title: string;
  icon?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-1.5 text-base font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
        {icon}
        {title}
      </h2>
      {right}
    </div>
  );
}

export function SetupPanel({
  config,
  setupMode,
  onChangeSetupMode,
  onSelectAccent,
  onSelectNativeLanguage,
  speechSpeed,
  onChangeSpeechSpeed,
  streak,
  xpData,
  dailyQuests,
  completedProgramDays,
  sfxEnabled,
  onToggleSfx,
  onChange,
  onStartCall,
  onOpenTeleprompter,
  onOpenOfflineInterview,
  onOpenSoundDrills,
  onOpenPhraseUpgrades,
  onOpenShadowing,
  onOpenQuiz,
  onOpenNoFreeze,
  onOpenThirtyDay,
  onOpenWarmup,
  warmupDoneToday,
  onPreviewSample,
  apiConfigured,
  isOnline,
  liveCallsRemaining,
  liveCallsLimit,
  globalLimitReached,
  limitsResetAt,
  onOpenSupport,
  errorMessage,
}: SetupPanelProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const dailyLimitReached = isOnline && liveCallsRemaining === 0;

  useEffect(() => {
    if (!dailyLimitReached || !limitsResetAt) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, [dailyLimitReached, limitsResetAt]);

  const resetInfo = formatResetTimeInfo(limitsResetAt, nowMs);
  const programDoneCount = completedProgramDays.length;
  const programPct = Math.round((programDoneCount / 30) * 100);
  const nextProgramDay = getNextProgramDay(completedProgramDays);
  const activeAccent = getAccentById(config.accentId);
  const questsDoneCount =
    Number(dailyQuests.warmup) +
    Number(dailyQuests.drill) +
    Number(dailyQuests.speak);
  const companionMood = !isOnline
    ? "offline"
    : dailyLimitReached
      ? "limit"
      : questsDoneCount > 0 || streak.currentStreak > 0
        ? "cheering"
        : "ready";

  const [showJobDetails, setShowJobDetails] = useState(
    Boolean(
      config.targetRole || config.jobDescription || config.candidateBackground
    )
  );
  const [showCustomScenario, setShowCustomScenario] = useState(
    Boolean(config.customScenario)
  );
  const [showQuickPrefs, setShowQuickPrefs] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [scenarioSearch, setScenarioSearch] = useState("");
  const [showAllScenarios, setShowAllScenarios] = useState(false);

  // 1-Tap Accent Preview state
  const [previewingAccentId, setPreviewingAccentId] = useState<AccentId | null>(
    null
  );
  const [loadingAccentId, setLoadingAccentId] = useState<AccentId | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewBlobCacheRef = useRef<Map<AccentId, string>>(new Map());
  const previewSeqRef = useRef(0);

  const SILENT_WAV_DATA_URI =
    "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==";

  const getPreviewAudioElement = () => {
    if (!previewAudioRef.current) {
      const el = new Audio();
      el.preload = "auto";
      el.setAttribute("playsinline", "");
      previewAudioRef.current = el;
    }
    return previewAudioRef.current;
  };

  const stopPreview = () => {
    previewSeqRef.current += 1;
    const el = previewAudioRef.current;
    if (el) {
      el.onended = null;
      el.onerror = null;
      el.pause();
      try {
        el.currentTime = 0;
      } catch {
        // ignore if not ready
      }
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setPreviewingAccentId(null);
    setLoadingAccentId(null);
  };

  useEffect(() => {
    const cache = previewBlobCacheRef.current;
    return () => {
      previewSeqRef.current += 1;
      const el = previewAudioRef.current;
      if (el) {
        el.onended = null;
        el.onerror = null;
        el.pause();
        el.removeAttribute("src");
        previewAudioRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, []);

  const playBrowserFallback = (accent: AccentOption, seq: number) => {
    if (seq !== previewSeqRef.current) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setLoadingAccentId(null);
      setPreviewingAccentId(null);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(accent.previewLine);
      utterance.lang = accent.languageCode;
      utterance.rate = speechSpeed === "slow" ? 0.8 : 0.95;
      const voices = window.speechSynthesis.getVoices();
      const exact = voices.find((v) =>
        v.lang.toLowerCase().startsWith(accent.languageCode.toLowerCase())
      );
      const english = voices.find((v) =>
        v.lang.toLowerCase().startsWith("en-")
      );
      if (exact || english) utterance.voice = exact ?? english ?? null;
      utterance.onend = () => {
        if (seq === previewSeqRef.current) setPreviewingAccentId(null);
      };
      utterance.onerror = () => {
        if (seq === previewSeqRef.current) setPreviewingAccentId(null);
      };
      setLoadingAccentId(null);
      setPreviewingAccentId(accent.id);
      window.speechSynthesis.speak(utterance);
    } catch {
      if (seq === previewSeqRef.current) {
        setLoadingAccentId(null);
        setPreviewingAccentId(null);
      }
    }
  };

  const handlePreviewAccent = async (accentId: AccentId) => {
    if (previewingAccentId === accentId || loadingAccentId === accentId) {
      stopPreview();
      return;
    }
    stopPreview();
    const seq = previewSeqRef.current;

    const accent = ACCENTS.find((a) => a.id === accentId) ?? ACCENTS[0];
    const el = getPreviewAudioElement();
    const rate = speechSpeed === "slow" ? 0.82 : 1;

    const playResolved = (url: string) => {
      if (seq !== previewSeqRef.current) return;
      el.onended = () => {
        if (seq === previewSeqRef.current) setPreviewingAccentId(null);
      };
      el.onerror = () => {
        if (seq === previewSeqRef.current) playBrowserFallback(accent, seq);
      };
      setLoadingAccentId(null);
      setPreviewingAccentId(accentId);
      void playElementUrl(el, url, rate).catch(() => {
        if (seq === previewSeqRef.current) playBrowserFallback(accent, seq);
      });
    };

    const staticAccentUrl = OFFLINE_ACCENTS[accentId];
    if (staticAccentUrl) {
      setLoadingAccentId(accentId);
      const resolved = await resolveCachedAudioUrl(staticAccentUrl, 4000);
      if (seq !== previewSeqRef.current) return;
      if (resolved) {
        playResolved(resolved);
        return;
      }
    }

    if (!isOnline || apiConfigured === false) {
      playBrowserFallback(accent, seq);
      return;
    }

    const cachedUrl = previewBlobCacheRef.current.get(accentId);
    if (cachedUrl) {
      playResolved(cachedUrl);
      return;
    }

    el.onended = null;
    el.onerror = null;
    el.dataset.resolvedUrl = "";
    el.src = SILENT_WAV_DATA_URI;
    void el
      .play()
      .then(() => {
        if (seq === previewSeqRef.current && el.src === SILENT_WAV_DATA_URI) {
          el.pause();
          el.currentTime = 0;
        }
      })
      .catch(() => {});

    setLoadingAccentId(accentId);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5500);
    try {
      const res = await fetch(
        `/api/accent-preview?accent=${encodeURIComponent(accentId)}`,
        { signal: controller.signal }
      );
      if (!res.ok) throw new Error("Preview unavailable");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      previewBlobCacheRef.current.set(accentId, url);
      playResolved(url);
    } catch {
      playBrowserFallback(accent, seq);
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const openModeSetup = (mode: "conversation" | "interview") => {
    playTapChime();
    const isAlreadyRightPool =
      mode === "interview"
        ? INTERVIEW_TRACKS.some((t) => t.id === config.scenarioId)
        : CONVERSATION_SCENARIOS.some((s) => s.id === config.scenarioId);
    const nextScenarioId = isAlreadyRightPool
      ? config.scenarioId
      : mode === "interview"
        ? INTERVIEW_TRACKS[0].id
        : CONVERSATION_SCENARIOS[0].id;
    onChange({
      ...config,
      mode,
      scenarioId: nextScenarioId,
    });
    setShowQuickPrefs(false);
    onChangeSetupMode(mode);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const activeLanguage = resolveNativeLanguage(config);
  const activeLanguageOption =
    NATIVE_LANGUAGE_OPTIONS.find((opt) => opt.id === activeLanguage) ??
    NATIVE_LANGUAGE_OPTIONS[0];

  const activeMode = setupMode ?? config.mode;
  const filteredScenarios =
    activeMode === "interview"
      ? INTERVIEW_TRACKS
      : CONVERSATION_SCENARIOS.filter((item) => {
          const matchesCategory =
            activeCategory === "All" || item.tag === activeCategory;
          const query = scenarioSearch.trim().toLowerCase();
          if (!query) return matchesCategory;
          return (
            matchesCategory &&
            (item.title.toLowerCase().includes(query) ||
              item.subtitle.toLowerCase().includes(query) ||
              item.tag.toLowerCase().includes(query))
          );
        });

  const canCollapseScenarios =
    activeMode === "conversation" &&
    activeCategory === "All" &&
    scenarioSearch.trim() === "";

  const scenarios = (() => {
    if (!canCollapseScenarios || showAllScenarios) return filteredScenarios;
    const initial = filteredScenarios.slice(0, 6);
    const selectedItem = filteredScenarios.find(
      (item) => item.id === config.scenarioId
    );
    if (selectedItem && !initial.some((item) => item.id === selectedItem.id)) {
      return [selectedItem, ...initial.slice(0, 5)];
    }
    return initial;
  })();

  const hasCustomScenario =
    activeMode === "conversation" && Boolean(config.customScenario?.trim());
  const selectedScenarioTitle = hasCustomScenario
    ? "Custom Topic"
    : (
        activeMode === "interview" ? INTERVIEW_TRACKS : CONVERSATION_SCENARIOS
      ).find((item) => item.id === config.scenarioId)?.title;

  const statusBanners = (
    <>
      {dailyLimitReached && (
        <div className="glass-card flex flex-col gap-3 rounded-2xl !border-[#DEC994] p-4 dark:!border-[#C9A962]/35 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FBF6E8] text-[#8C6B23] ring-1 ring-[#DEC994] dark:bg-[#C9A962]/12 dark:text-[#D8BE82] dark:ring-[#C9A962]/25">
              <Clock className="h-4.5 w-4.5" />
            </div>
            <div className="space-y-0.5 text-sm">
              <p className="font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                {globalLimitReached
                  ? "Today's free community live calls are full"
                  : `You've used all ${liveCallsLimit} free AI calls for today`}
              </p>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {resetInfo ? (
                  <>
                    Back at{" "}
                    <strong className="text-[#8C6B23] dark:text-[#D8BE82]">
                      {resetInfo.localTime}
                    </strong>{" "}
                    ({resetInfo.countdown}). Practice offline anytime below.
                  </>
                ) : (
                  "Free AI calls refresh tomorrow. Practice offline anytime below."
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenQuiz}
            className="btn-3d-gold inline-flex shrink-0 items-center justify-center rounded-xl px-4 py-2 text-xs font-extrabold"
          >
            Play Quiz Offline
          </button>
        </div>
      )}

      {!isOnline && (
        <div className="glass-card flex flex-col gap-3 rounded-2xl !border-[#DEC994] p-4 dark:!border-[#C9A962]/30 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
            <div className="space-y-0.5 text-sm">
              <p className="font-semibold text-[#0B1324] dark:text-[#F4F2EC]">
                You&apos;re offline
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                30-Day Plan, Quiz, Drills, Upgrades, Shadowing, and Teleprompter
                are all ready offline.
              </p>
            </div>
          </div>
        </div>
      )}

      {apiConfigured === false && (
        <div className="glass-card flex flex-col gap-3 rounded-2xl !border-[#DEC994] p-4 dark:!border-[#C9A962]/30 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-[#0B1324] dark:text-[#F4F2EC]">
                Voice setup needed
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Add{" "}
                <code className="rounded border border-[#E6E0D3] bg-[#F9F7F2] px-1.5 py-0.5 text-xs font-semibold text-[#0B1324] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC]">
                  GEMINI_API_KEY
                </code>{" "}
                to{" "}
                <code className="rounded border border-[#E6E0D3] bg-[#F9F7F2] px-1.5 py-0.5 text-xs font-semibold text-[#0B1324] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC]">
                  .env.local
                </code>{" "}
                for live calls.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onPreviewSample}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-4 py-2 text-xs font-semibold text-[#7A5B1A] transition hover:bg-[#F5EBD0] dark:border-[#C9A962]/35 dark:bg-[#121D35] dark:text-[#E2CB92]"
          >
            <Eye className="h-3.5 w-3.5" />
            Sample Scorecard
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-100">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-300" />
          <p>{errorMessage}</p>
        </div>
      )}
    </>
  );

  /* ===================================================================== */
  /* FOCUSED MODE SETUP VIEW (Live Conversation or Job Interview)           */
  /* ===================================================================== */
  if (setupMode !== null) {
    const isInterview = setupMode === "interview";
    return (
      <div className="mx-auto w-full max-w-4xl space-y-5 pb-8">
        {/* Clean Top Bar: Back + 1 Compact Summary/Edit Pill */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              playTapChime();
              stopPreview();
              setShowQuickPrefs(false);
              onChangeSetupMode(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2DCD0] bg-white px-3.5 py-2 text-xs font-bold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </button>

          <button
            type="button"
            onClick={() => {
              playTapChime();
              setShowQuickPrefs((prev) => !prev);
            }}
            className="inline-flex items-center gap-2 rounded-full border border-[#DEC994] bg-[#FBF6E8] py-1.5 pl-3 pr-2 text-xs font-bold text-[#7A5B1A] transition hover:bg-[#F5EBD0] dark:border-[#C9A962]/35 dark:bg-[#101B33] dark:text-[#E2CB92]"
          >
            <Globe2 className="h-3.5 w-3.5" />
            <span>
              {activeAccent.shortLabel} ·{" "}
              {speechSpeed === "slow" ? "Slow" : "Normal"} ·{" "}
              {activeLanguageOption.shortLabel}
            </span>
            <span className="rounded-full bg-[#0B162C] px-2 py-0.5 text-[10px] font-extrabold text-[#D8BE82] dark:bg-[#D8BE82] dark:text-[#060B17]">
              {showQuickPrefs ? "Done" : "Edit"}
            </span>
          </button>
        </div>

        {/* Optional Quick Preferences Panel (hidden until Edit is tapped) */}
        {showQuickPrefs && (
          <div className="glass-card space-y-4 rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
                App-Wide Voice Settings
              </span>
              <button
                type="button"
                onClick={() => void handlePreviewAccent(activeAccent.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-3 py-1 text-[11px] font-bold text-[#7A5B1A] dark:border-[#C9A962]/35 dark:bg-[#14223E] dark:text-[#E2CB92]"
              >
                {previewingAccentId === activeAccent.id ? (
                  <Square className="h-3 w-3 fill-current" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                {previewingAccentId === activeAccent.id ? "Stop" : "Hear Accent"}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {ACCENTS.map((accent) => {
                const active = config.accentId === accent.id;
                return (
                  <button
                    key={accent.id}
                    type="button"
                    onClick={() => {
                      playTapChime();
                      onSelectAccent(accent.id);
                    }}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? "border-[#C29F52] bg-[#0B162C] text-[#D8BE82] dark:border-[#D8BE82] dark:bg-[#162544]"
                        : "border-[#E6E0D3] bg-[#F9F7F2] text-[#0B1324] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300"
                    }`}
                  >
                    {accent.shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Speed
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#E2DCD0] bg-[#F2EFE7] p-0.5 dark:border-[#1E2B45] dark:bg-[#080F1E]">
                  {(["normal", "slow"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        playTapChime();
                        onChangeSpeechSpeed(s);
                      }}
                      className={`rounded-lg py-1.5 text-xs font-bold transition ${
                        speechSpeed === s
                          ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#162544]"
                          : "text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {s === "normal" ? "Normal" : "Slow"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Helper
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#E2DCD0] bg-[#F2EFE7] p-0.5 dark:border-[#1E2B45] dark:bg-[#080F1E]">
                  {NATIVE_LANGUAGE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        playTapChime();
                        onSelectNativeLanguage(opt.id);
                      }}
                      className={`rounded-lg py-1.5 text-xs font-bold transition ${
                        activeLanguage === opt.id
                          ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#162544]"
                          : "text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Mode Title */}
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC] sm:text-3xl">
            {isInterview ? "Job Interview" : "Live Conversation"}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {isInterview
              ? "Pick a track and style, then tap Start Interview."
              : "Pick a real-life topic, then tap Start Speaking."}
          </p>
        </div>

        {/* Optional Call Feel (Standard vs Full-Duplex Beta) */}
        {isOnline && (
          <div className="glass-card flex flex-col gap-2.5 rounded-2xl p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
                Call Feel
              </div>
              <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-400">
                {(config.callStyle ?? "standard") === "duplex"
                  ? "Full-duplex phone rhythm — auto-switches to Standard if the free beta slot is busy."
                  : "Turn-based with quick helper buttons & Bisaya/Tagalog rescue."}
              </p>
            </div>
            <div className="inline-flex shrink-0 rounded-xl border border-[#E2DCD0] bg-[#F2EFE7] p-0.5 dark:border-[#1E2B45] dark:bg-[#080F1E]">
              {(
                [
                  { id: "standard" as const, label: "Standard" },
                  { id: "duplex" as const, label: "Natural Flow (Beta)" },
                ] as const
              ).map((opt) => {
                const active = (config.callStyle ?? "standard") === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      playTapChime();
                      onChange({ ...config, callStyle: opt.id });
                    }}
                    className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#162544]"
                        : "text-slate-600 hover:text-[#0B1324] dark:text-slate-400 dark:hover:text-[#F4F2EC]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {statusBanners}

        {/* Topic or Interview Track */}
        <section className="space-y-3.5">
          <SectionHeading
            title={isInterview ? "Interview Track" : "Real-Life Topics"}
            right={
              selectedScenarioTitle && (
                <span
                  title={selectedScenarioTitle}
                  className="max-w-full truncate rounded-full border border-[#E6E0D3] bg-white px-3 py-1 text-xs font-medium text-slate-600 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300"
                >
                  Selected:{" "}
                  <span className="font-bold text-[#0B1324] dark:text-[#F4F2EC]">
                    {selectedScenarioTitle}
                  </span>
                </span>
              )
            }
          />

          {!isInterview && (
            <div className="space-y-3">
              <div className="relative max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  enterKeyHint="search"
                  value={scenarioSearch}
                  onChange={(e) => setScenarioSearch(e.target.value)}
                  placeholder="Search topics (e.g. grocery, school, flight)..."
                  className="w-full rounded-xl border border-[#E2DCD0] bg-white py-2.5 pl-10 pr-9 text-sm text-[#0B1324] placeholder-slate-400 shadow-xs outline-none transition focus:border-[#C29F52] focus:ring-2 focus:ring-[#C29F52]/20 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:placeholder-slate-500"
                />
                {scenarioSearch && (
                  <button
                    type="button"
                    onClick={() => setScenarioSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-[#F2EFE7] hover:text-[#0B1324] dark:hover:bg-[#121D35] dark:hover:text-[#F4F2EC]"
                    aria-label="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {CONVERSATION_CATEGORIES.map((category) => {
                  const active = activeCategory === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setActiveCategory(category)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-[#0B162C] bg-[#0B162C] text-[#F6F3EC] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#F4F2EC]"
                          : "border-[#E2DCD0] bg-white text-slate-700 hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300"
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {scenarios.length === 0 ? (
            <div className="glass-card flex flex-col items-center justify-center gap-2 rounded-2xl border-dashed px-4 py-10 text-center">
              <p className="text-sm font-semibold text-[#0B1324] dark:text-[#F4F2EC]">
                No topics match &ldquo;{scenarioSearch}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  setScenarioSearch("");
                  setActiveCategory("All");
                }}
                className="rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-1.5 text-xs font-semibold text-[#0B1324] dark:border-[#1E2B45] dark:bg-[#121D35] dark:text-[#F4F2EC]"
              >
                Clear filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {scenarios.map((item) => {
                const active = config.scenarioId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      playTapChime();
                      onChange({ ...config, scenarioId: item.id });
                    }}
                    className={`glass-card glass-interactive flex flex-col justify-between rounded-2xl p-4 text-left ${
                      active ? "card-selected" : ""
                    }`}
                  >
                    <div>
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          active
                            ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#162544] dark:text-[#D8BE82]"
                            : "bg-[#F2EFE7] text-[#0B162C] dark:bg-[#121D35] dark:text-slate-300"
                        }`}
                      >
                        {item.tag}
                      </span>
                      <div className="mt-2.5 text-sm font-bold text-[#0B1324] dark:text-[#F4F2EC]">
                        {item.title}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {item.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {canCollapseScenarios && filteredScenarios.length > 6 && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setShowAllScenarios((prev) => !prev)}
                className="rounded-xl border border-[#E2DCD0] bg-white px-5 py-2 text-xs font-semibold text-[#0B1324] transition hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC]"
              >
                {showAllScenarios
                  ? "Show fewer"
                  : `Show all ${filteredScenarios.length} topics`}
              </button>
            </div>
          )}

          {!isInterview && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowCustomScenario((prev) => !prev)}
                className="glass-card glass-interactive flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left text-xs font-bold text-[#0B1324] dark:text-[#F4F2EC]"
              >
                <span>Or type your own situation</span>
                {showCustomScenario ? (
                  <ChevronUp className="h-4 w-4 text-slate-500" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-500" />
                )}
              </button>
              {showCustomScenario && (
                <div className="glass-card mt-2 space-y-2 rounded-2xl p-4">
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={config.customScenario ?? ""}
                    onChange={(e) =>
                      onChange({ ...config, customScenario: e.target.value })
                    }
                    placeholder="Example: Calling to reschedule a haircut or explaining my class project..."
                    className="w-full resize-none rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-2.5 text-sm text-[#0B1324] placeholder-slate-400 outline-none focus:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC] dark:placeholder-slate-500"
                  />
                  {config.customScenario?.trim() && (
                    <div className="flex items-center justify-between text-[11px] text-[#8C6B23] dark:text-[#D8BE82]">
                      <span>Using your custom topic.</span>
                      <button
                        type="button"
                        onClick={() =>
                          onChange({ ...config, customScenario: "" })
                        }
                        className="font-bold underline"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Interview Extra Controls */}
        {isInterview && (
          <section className="glass-card space-y-4 rounded-2xl p-4 sm:p-5">
            <div className="space-y-2.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
                Interviewer Style
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {INTERVIEWER_STYLES.map((style) => {
                  const active =
                    (config.interviewerStyle ?? "professional") === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() =>
                        onChange({ ...config, interviewerStyle: style.id })
                      }
                      className={`rounded-xl border p-3 text-left transition ${
                        active
                          ? "border-[#C29F52] bg-white ring-1 ring-[#C29F52]/30 dark:border-[#C9A962] dark:bg-[#101B33]"
                          : "border-[#E6E0D3] bg-[#F9F7F2] dark:border-[#1A2640] dark:bg-[#080F1E]"
                      }`}
                    >
                      <div className="text-xs font-bold text-[#0B1324] dark:text-[#F4F2EC]">
                        {style.label}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                        {style.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowJobDetails((prev) => !prev)}
                className="flex w-full items-center justify-between rounded-xl border border-[#E6E0D3] bg-[#F9F7F2] px-3.5 py-2.5 text-xs font-semibold text-[#0B1324] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC]"
              >
                <span>Optional: Tailor to a real Job Description</span>
                {showJobDetails ? (
                  <ChevronUp className="h-4 w-4 text-slate-500" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-500" />
                )}
              </button>

              {showJobDetails && (
                <div className="mt-3 space-y-3">
                  <input
                    type="text"
                    value={config.targetRole ?? ""}
                    onChange={(e) =>
                      onChange({ ...config, targetRole: e.target.value })
                    }
                    placeholder="Target role (e.g., Project Coordinator, Nurse, VA)"
                    className="w-full rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-2.5 text-sm text-[#0B1324] placeholder-slate-400 outline-none focus:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC] dark:placeholder-slate-500"
                  />
                  <textarea
                    rows={3}
                    maxLength={1200}
                    value={config.candidateBackground ?? ""}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        candidateBackground: e.target.value,
                      })
                    }
                    placeholder="About you (optional)..."
                    className="w-full resize-none rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-2.5 text-sm text-[#0B1324] placeholder-slate-400 outline-none focus:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC] dark:placeholder-slate-500"
                  />
                  <textarea
                    rows={3}
                    value={config.jobDescription ?? ""}
                    onChange={(e) =>
                      onChange({ ...config, jobDescription: e.target.value })
                    }
                    placeholder="Paste key responsibilities from the job post..."
                    className="w-full resize-none rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-2.5 text-sm text-[#0B1324] placeholder-slate-400 outline-none focus:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC] dark:placeholder-slate-500"
                  />
                </div>
              )}
            </div>
          </section>
        )}

        {/* Sticky Frosted Glass Action Bar */}
        <div className="glass-bar safe-pb sticky bottom-3 z-20 flex flex-col gap-3 rounded-2xl border border-[#E2DCD0] p-3.5 dark:border-[#1E2B45] sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Headphones className="h-3.5 w-3.5 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
              <span className="truncate">
                <strong className="text-[#8C6B23] dark:text-[#D8BE82]">
                  {activeAccent.shortLabel}
                </strong>{" "}
                · {selectedScenarioTitle}
              </span>
            </div>
            {isOnline && (
              <p className="pl-5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {dailyLimitReached ? (
                  <>
                    {resetInfo
                      ? `Refreshes at ${resetInfo.localTime} (${resetInfo.countdown})`
                      : "Today's free AI calls used up"}{" "}
                    ·{" "}
                    <button
                      type="button"
                      onClick={onOpenSupport}
                      className="font-bold text-[#8C6B23] underline dark:text-[#D8BE82]"
                    >
                      support
                    </button>
                  </>
                ) : (
                  <>
                    Est. 3–5 min
                    {liveCallsRemaining !== null && (
                      <>
                        {" "}
                        · {liveCallsRemaining} of {liveCallsLimit} left today
                      </>
                    )}
                  </>
                )}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={dailyLimitReached}
            onClick={
              isOnline
                ? onStartCall
                : isInterview
                  ? onOpenOfflineInterview
                  : onOpenTeleprompter
            }
            className="btn-3d-navy inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl px-7 py-3 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto"
          >
            {dailyLimitReached ? (
              <Clock className="h-4 w-4" />
            ) : isOnline ? (
              <Mic className="h-4 w-4" />
            ) : (
              <WifiOff className="h-4 w-4" />
            )}
            {!isOnline
              ? isInterview
                ? "Practice Offline"
                : "Open Teleprompter"
              : dailyLimitReached
                ? resetInfo
                  ? `Back at ${resetInfo.shortTime}`
                  : "Limit Reached"
                : isInterview
                  ? "Start Interview"
                  : "Start Speaking"}
          </button>
        </div>
      </div>
    );
  }

  /* ===================================================================== */
  /* CLEAN "LESS IS MORE" HOME HUB                                          */
  /* ===================================================================== */
  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 pb-8">
      {/* Compact Hero */}
      <div className="space-y-1 text-center sm:text-left">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC] sm:text-4xl">
          Practice speaking English{" "}
          <span className="text-[#8C6B23] underline decoration-[#C9A962]/65 decoration-2 underline-offset-4 dark:text-[#D8BE82]">
            out loud.
          </span>
        </h1>
        <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
          Pick your speaker accent, speed, and helper once — used everywhere in
          Talk2Me.
        </p>
      </div>

      {/* UNIFIED STUDIO CARD (Companion + Accent + Universal Speed & Helper) */}
      <section className="glass-card card-tactile space-y-4 rounded-3xl p-4 sm:p-5">
        {/* Top Row: Companion + Streak/XP + Warm-Up */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Talk2MeCompanion
            mood={companionMood}
            streakDays={streak.currentStreak}
            level={xpData.level}
            rankTitle={xpData.rankTitle}
            sfxEnabled={sfxEnabled}
            onToggleSfx={onToggleSfx}
          />

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:flex-col sm:items-end">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#E87A3E]/30 bg-[#E87A3E]/10 px-2.5 py-1 text-xs font-extrabold tabular-nums text-[#C85A1F] dark:text-[#F5A06E]">
                <Flame className="h-3.5 w-3.5 shrink-0" />
                {new Intl.NumberFormat().format(streak.currentStreak)}d
              </span>
              <span className="rounded-full border border-[#DEC994] bg-[#FBF6E8] px-2.5 py-1 text-xs font-extrabold tabular-nums text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#14223E] dark:text-[#E2CB92]">
                {new Intl.NumberFormat().format(xpData.totalXp)} XP
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                playTapChime();
                onOpenWarmup();
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold ${
                warmupDoneToday
                  ? "btn-3d-surface border border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200"
                  : "btn-3d-gold"
              }`}
            >
              {warmupDoneToday ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <Flame className="h-3.5 w-3.5" />
              )}
              {warmupDoneToday ? "Warm-Up Done" : "2-Min Warm-Up"}
            </button>
          </div>
        </div>

        {/* Middle Row: Highlighted Speaker Accent (1 Hear Button + 5 Clean Pills) */}
        <div className="space-y-2.5 border-t border-[#E6E0D3] pt-3.5 dark:border-[#1A2640]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
              <Globe2 className="h-3.5 w-3.5" />
              Speaker Accent: {activeAccent.shortLabel}
            </span>
            <button
              type="button"
              onClick={() => void handlePreviewAccent(activeAccent.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-3 py-1 text-xs font-bold text-[#7A5B1A] transition hover:bg-[#F5EBD0] dark:border-[#C9A962]/35 dark:bg-[#14223E] dark:text-[#E2CB92]"
            >
              {loadingAccentId === activeAccent.id ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : previewingAccentId === activeAccent.id ? (
                <Square className="h-3 w-3 fill-current" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
              {previewingAccentId === activeAccent.id ? "Stop" : "Hear"}
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {ACCENTS.map((accent) => {
              const active = config.accentId === accent.id;
              return (
                <button
                  key={accent.id}
                  type="button"
                  onClick={() => {
                    playTapChime();
                    onSelectAccent(accent.id);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
                    active
                      ? "card-selected bg-[#0B162C] text-[#D8BE82] dark:bg-[#162544]"
                      : "border-[#E6E0D3] bg-[#F9F7F2] text-[#0B1324] hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300"
                  }`}
                >
                  <span className="text-[10px] opacity-75">
                    {accent.regionBadge}
                  </span>
                  {accent.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Row: Universal Speed + Language Helper */}
        <div className="grid grid-cols-1 gap-3 border-t border-[#E6E0D3] pt-3.5 dark:border-[#1A2640] sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Speed
            </span>
            <div className="inline-flex rounded-xl border border-[#E2DCD0] bg-[#F2EFE7] p-0.5 dark:border-[#1E2B45] dark:bg-[#080F1E]">
              {(["normal", "slow"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    playTapChime();
                    onChangeSpeechSpeed(s);
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    speechSpeed === s
                      ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#162544]"
                      : "text-slate-600 hover:text-[#0B1324] dark:text-slate-400"
                  }`}
                >
                  {s === "normal" ? "Normal" : "Slow"}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Helper
            </span>
            <div className="inline-flex rounded-xl border border-[#E2DCD0] bg-[#F2EFE7] p-0.5 dark:border-[#1E2B45] dark:bg-[#080F1E]">
              {NATIVE_LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    playTapChime();
                    onSelectNativeLanguage(opt.id);
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    activeLanguage === opt.id
                      ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#162544]"
                      : "text-slate-600 hover:text-[#0B1324] dark:text-slate-400"
                  }`}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {statusBanners}

      <InstallAppBanner />

      {/* Live AI Practice (2 clean entry cards) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
            Live AI Voice
          </h2>
          {isOnline && liveCallsRemaining !== null && !dailyLimitReached && (
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {liveCallsRemaining} of {liveCallsLimit} left today
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => openModeSetup("conversation")}
            className="glass-card card-tactile group flex items-center justify-between gap-3 rounded-2xl p-4 text-left"
          >
            <div className="flex min-w-0 items-start gap-3">
              <div className="shrink-0 rounded-xl bg-[#0B162C] p-2.5 text-[#D8BE82] dark:bg-[#162544]">
                <MessageCircle className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                  Live Conversation
                </div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {CONVERSATION_SCENARIOS.length} real-life topics · 0–100 score
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#8C6B23] transition group-hover:translate-x-0.5 dark:text-[#D8BE82]" />
          </button>

          <button
            type="button"
            onClick={() => openModeSetup("interview")}
            className="glass-card card-tactile group flex items-center justify-between gap-3 rounded-2xl p-4 text-left"
          >
            <div className="flex min-w-0 items-start gap-3">
              <div className="shrink-0 rounded-xl bg-[#0B162C] p-2.5 text-[#D8BE82] dark:bg-[#162544]">
                <Briefcase className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                  Job Interview
                </div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {INTERVIEW_TRACKS.length} career tracks · 0–100 score
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#8C6B23] transition group-hover:translate-x-0.5 dark:text-[#D8BE82]" />
          </button>
        </div>
      </section>

      {/* Compact 30 Days to Better English Banner */}
      <div className="glass-card card-tactile flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B162C] text-[#D8BE82] dark:bg-[#162544]">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="truncate text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                30 Days to Better English
              </h2>
              <span className="shrink-0 text-[11px] font-bold tabular-nums text-[#8C6B23] dark:text-[#D8BE82]">
                {programDoneCount}/30
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full border border-[#E6E0D3] bg-[#F2EFE7] dark:border-[#1E2B45] dark:bg-[#080F1E]">
              <div
                className="h-full w-full origin-left rounded-full bg-[#C29F52] transition-transform duration-300 ease-out dark:bg-[#D8BE82]"
                style={{
                  transform: `scaleX(${Math.max(programDoneCount > 0 ? 0.04 : 0, Math.min(1, programPct / 100))})`,
                }}
              />
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            playTapChime();
            onOpenThirtyDay();
          }}
          className="btn-3d-gold inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold"
        >
          {programDoneCount === 0
            ? "Start Day 1"
            : programDoneCount === 30
              ? "Review Plan"
              : `Day ${nextProgramDay}`}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Clean Offline Practice Grid (no badge clutter) */}
      <section className="space-y-3">
        <h2 className="text-base font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
          Offline Practice
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: "Sound Drills",
              desc: "Sharpen P/F, B/V, TH & vowels.",
              icon: AudioWaveform,
              onClick: onOpenSoundDrills,
            },
            {
              title: "Listening & Swap Quiz",
              desc: "Ear Trainer & natural phrasing game.",
              icon: Ear,
              onClick: onOpenQuiz,
            },
            {
              title: "Native Upgrades",
              desc: "Swap stiff phrases for natural ones.",
              icon: MessageSquareQuote,
              onClick: onOpenPhraseUpgrades,
            },
            {
              title: "Shadowing Studio",
              desc: "Echo native rhythm & compare voice.",
              icon: Headphones,
              onClick: onOpenShadowing,
            },
            {
              title: "Teleprompter",
              desc: "Read scrolling scripts aloud clearly.",
              icon: Tv,
              onClick: onOpenTeleprompter,
            },
            {
              title: "Offline Interview Q&A",
              desc: "Record answers anytime, no internet.",
              icon: Briefcase,
              onClick: onOpenOfflineInterview,
            },
            {
              title: "60s No-Freeze",
              desc: "Speak nonstop & beat the mental blank.",
              icon: Timer,
              onClick: onOpenNoFreeze,
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                type="button"
                onClick={() => {
                  playTapChime();
                  card.onClick();
                }}
                className="glass-card card-tactile flex items-start gap-3 rounded-2xl p-4 text-left"
              >
                <div className="shrink-0 rounded-xl bg-[#FBF6E8] p-2 text-[#8C6B23] ring-1 ring-[#DEC994] dark:bg-[#C9A962]/14 dark:text-[#D8BE82] dark:ring-[#C9A962]/25">
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                    {card.title}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {card.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* User Feedback Section (at the very bottom, above the footer) */}
      <div className="pt-2">
        <FeedbackSection isOnline={isOnline} />
      </div>
    </div>
  );
}
