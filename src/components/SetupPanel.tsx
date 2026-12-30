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
  Gauge,
  Globe2,
  Headphones,
  Loader2,
  MessageCircle,
  MessageSquareQuote,
  Mic,
  Search,
  Square,
  Tv,
  Volume2,
  WifiOff,
  X,
} from "lucide-react";
import { ACCENTS, getAccentById, type AccentOption } from "@/lib/accents";
import offlineAudioManifest from "@/lib/offline-audio-manifest.json";
import { FeedbackSection } from "@/components/FeedbackSection";
import { Talk2MeCompanion } from "@/components/Talk2MeCompanion";
import { computeLevelInfo } from "@/lib/local-progress";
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
  PACE_OPTIONS,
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
  step,
  title,
  icon,
  right,
}: {
  step: number;
  title: string;
  icon?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2.5">
        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#0B162C] text-xs font-extrabold text-[#F6F3EC] shadow-xs dark:bg-[#14223E] dark:text-[#D8BE82] dark:ring-1 dark:ring-[#C9A962]/30">
          {step}
        </span>
        <h2 className="flex items-center gap-1.5 text-base font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
          {icon}
          {title}
        </h2>
      </div>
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
  streak,
  xpData,
  dailyQuests,
  completedProgramDays,
  sfxEnabled,
  onToggleSfx,
  onChange,
  onStartCall,
  onStartDailyChallenge,
  onOpenTeleprompter,
  onOpenOfflineInterview,
  onOpenSoundDrills,
  onOpenPhraseUpgrades,
  onOpenShadowing,
  onOpenQuiz,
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
  const levelInfo = computeLevelInfo(xpData.totalXp);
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
  const [showAccentSwitcher, setShowAccentSwitcher] = useState(false);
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
      utterance.rate = 0.95;
      const voices = window.speechSynthesis.getVoices();
      const exact = voices.find(
        (v) => v.lang.toLowerCase() === accent.languageCode.toLowerCase()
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

    const playUrl = (url: string) => {
      if (seq !== previewSeqRef.current) return;
      el.onended = () => {
        if (seq === previewSeqRef.current) setPreviewingAccentId(null);
      };
      el.onerror = () => {
        if (seq === previewSeqRef.current) playBrowserFallback(accent, seq);
      };
      el.playbackRate = 1;
      el.src = url;
      setLoadingAccentId(null);
      setPreviewingAccentId(accentId);
      void el.play().catch(() => {
        if (seq === previewSeqRef.current) playBrowserFallback(accent, seq);
      });
    };

    const staticAccentUrl = OFFLINE_ACCENTS[accentId];
    if (staticAccentUrl) {
      playUrl(staticAccentUrl);
      return;
    }

    if (!isOnline || apiConfigured === false) {
      playBrowserFallback(accent, seq);
      return;
    }

    const cachedUrl = previewBlobCacheRef.current.get(accentId);
    if (cachedUrl) {
      playUrl(cachedUrl);
      return;
    }

    // Unlock persistent HTMLAudioElement synchronously inside the user tap for mobile browsers
    el.onended = null;
    el.onerror = null;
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
    const timeoutId = window.setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(
        `/api/accent-preview?accent=${encodeURIComponent(accentId)}`,
        { signal: controller.signal }
      );
      if (!res.ok) throw new Error("Preview unavailable");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      previewBlobCacheRef.current.set(accentId, url);
      playUrl(url);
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
    setShowAccentSwitcher(false);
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
      {/* Daily Limit Reached Banner */}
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
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
                {resetInfo ? (
                  <>
                    Come back at{" "}
                    <strong className="text-[#8C6B23] dark:text-[#D8BE82]">
                      {resetInfo.localTime}
                    </strong>{" "}
                    ({resetInfo.countdown}) — free AI calls refresh
                    automatically.
                  </>
                ) : (
                  "Free AI calls refresh automatically tomorrow."
                )}{" "}
                Meanwhile, practice unlimited with our 100% offline modes:
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenWarmup}
              className="inline-flex items-center justify-center rounded-xl bg-[#0B162C] px-3.5 py-2 text-xs font-bold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
            >
              2-Min Warm-Up
            </button>
            <button
              type="button"
              onClick={onOpenQuiz}
              className="inline-flex items-center justify-center rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-2 text-xs font-semibold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#121D35] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
            >
              Quiz Game
            </button>
            <button
              type="button"
              onClick={onOpenSoundDrills}
              className="inline-flex items-center justify-center rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-2 text-xs font-semibold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#121D35] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
            >
              Sound Drills
            </button>
          </div>
        </div>
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div className="glass-card flex flex-col gap-3 rounded-2xl !border-[#DEC994] p-4 dark:!border-[#C9A962]/30 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
            <div className="space-y-0.5 text-sm">
              <p className="font-semibold text-[#0B1324] dark:text-[#F4F2EC]">
                You&apos;re offline right now
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                Live AI calls need internet, but{" "}
                <strong>30-Day Program</strong>, <strong>Quiz Game</strong>,{" "}
                <strong>Sound Drills</strong>, <strong>Native Upgrades</strong>,{" "}
                <strong>Shadowing</strong>, and <strong>Teleprompter</strong>{" "}
                all work 100% offline.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenThirtyDay}
              className="inline-flex items-center justify-center rounded-xl bg-[#0B162C] px-3.5 py-2 text-xs font-semibold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
            >
              30-Day Plan
            </button>
            <button
              type="button"
              onClick={onOpenQuiz}
              className="inline-flex items-center justify-center rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-2 text-xs font-semibold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#121D35] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
            >
              Quiz Game
            </button>
          </div>
        </div>
      )}

      {/* API Key Banner (if not set) */}
      {apiConfigured === false && (
        <div className="glass-card flex flex-col gap-3 rounded-2xl !border-[#DEC994] p-4 dark:!border-[#C9A962]/30 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-[#0B1324] dark:text-[#F4F2EC]">
                Voice setup needed
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                Add your{" "}
                <code className="rounded border border-[#E6E0D3] bg-[#F9F7F2] px-1.5 py-0.5 text-xs font-semibold text-[#0B1324] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC]">
                  GEMINI_API_KEY
                </code>{" "}
                to{" "}
                <code className="rounded border border-[#E6E0D3] bg-[#F9F7F2] px-1.5 py-0.5 text-xs font-semibold text-[#0B1324] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC]">
                  .env.local
                </code>{" "}
                and restart to start live calls.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onPreviewSample}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-4 py-2 text-xs font-semibold text-[#7A5B1A] transition hover:bg-[#F5EBD0] dark:border-[#C9A962]/35 dark:bg-[#121D35] dark:text-[#E2CB92] dark:hover:bg-[#182644]"
          >
            <Eye className="h-3.5 w-3.5" />
            Sample Scorecard
          </button>
        </div>
      )}

      {/* Runtime error callout */}
      {errorMessage && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-100">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-300" />
          <p>{errorMessage}</p>
        </div>
      )}
    </>
  );

  /* ===================================================================== */
  /* FOCUSED MODE SETUP VIEW (after clicking Live Conversation / Interview) */
  /* ===================================================================== */
  if (setupMode !== null) {
    const isInterview = setupMode === "interview";
    return (
      <div className="mx-auto w-full max-w-4xl space-y-6 pb-8">
        {/* Top Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              playTapChime();
              stopPreview();
              setShowAccentSwitcher(false);
              onChangeSetupMode(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2DCD0] bg-white px-3.5 py-2 text-xs font-bold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/55"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#DEC994] bg-[#FBF6E8] py-1 pl-3 pr-1.5 text-xs font-bold text-[#7A5B1A] dark:border-[#C9A962]/35 dark:bg-[#101B33] dark:text-[#E2CB92]">
              <Globe2 className="h-3.5 w-3.5" />
              <span>
                {activeAccent.regionBadge} · {activeAccent.shortLabel}
              </span>
              <button
                type="button"
                onClick={() => void handlePreviewAccent(activeAccent.id)}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#DEC994] bg-white text-[#7A5B1A] transition hover:bg-[#F5EBD0] dark:border-[#C9A962]/35 dark:bg-[#162544] dark:text-[#D8BE82]"
                aria-label={`Hear ${activeAccent.shortLabel} accent`}
              >
                {previewingAccentId === activeAccent.id ? (
                  <Square className="h-2.5 w-2.5 fill-current" />
                ) : (
                  <Volume2 className="h-3 w-3" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapChime();
                  setShowAccentSwitcher((prev) => !prev);
                }}
                className="rounded-full bg-[#0B162C] px-2 py-0.5 text-[10px] font-extrabold text-[#D8BE82] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17]"
              >
                {showAccentSwitcher ? "Done" : "Change"}
              </button>
            </div>
          </div>
        </div>

        {/* Inline Accent Switcher (only when user taps Change) */}
        {showAccentSwitcher && (
          <div className="glass-card space-y-3 rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
              <span>Switch Speaker Accent (saved across the whole app)</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {ACCENTS.map((accent) => {
                const active = config.accentId === accent.id;
                const isPlaying = previewingAccentId === accent.id;
                return (
                  <div
                    key={accent.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      playTapChime();
                      onSelectAccent(accent.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectAccent(accent.id);
                      }
                    }}
                    className={`flex cursor-pointer flex-col gap-2 rounded-xl border p-2.5 text-left transition ${
                      active
                        ? "card-selected bg-[#FBF6E8] dark:bg-[#101B33]"
                        : "border-[#E6E0D3] bg-[#F9F7F2] hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#080F1E]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold ${
                          active
                            ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#D8BE82] dark:text-[#060B17]"
                            : "bg-[#EAE5D9] text-[#0B1324] dark:bg-[#121D35] dark:text-slate-300"
                        }`}
                      >
                        {accent.regionBadge}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handlePreviewAccent(accent.id);
                        }}
                        className="rounded-full p-1 text-slate-500 hover:text-[#7A5B1A] dark:text-slate-300 dark:hover:text-[#D8BE82]"
                        aria-label={`Hear ${accent.shortLabel}`}
                      >
                        {isPlaying ? (
                          <Square className="h-3 w-3 fill-current" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                    <span className="text-xs font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                      {accent.shortLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Mode Title */}
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
            {isInterview ? (
              <Briefcase className="h-3.5 w-3.5" />
            ) : (
              <MessageCircle className="h-3.5 w-3.5" />
            )}
            {isInterview ? "Job Interview Setup" : "Live Conversation Setup"}
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC] sm:text-3xl">
            {isInterview
              ? "Pick your interview track & style"
              : "Pick a real-life topic to talk about"}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Speaking with{" "}
            <strong className="text-[#0B1324] dark:text-[#F4F2EC]">
              {activeAccent.label}
            </strong>{" "}
            · ~3–5 min · includes a 0–100 AI scorecard.
          </p>
        </div>

        {statusBanners}

        {/* Step 1: Topic or Interview Track */}
        <section className="space-y-3.5">
          <SectionHeading
            step={1}
            title={
              isInterview
                ? "Choose Job Interview Track"
                : "Choose a Real-Life Topic"
            }
            right={
              selectedScenarioTitle && (
                <span className="rounded-full border border-[#E6E0D3] bg-white px-3 py-1 text-xs font-medium text-slate-600 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300">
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
                  value={scenarioSearch}
                  onChange={(e) => setScenarioSearch(e.target.value)}
                  placeholder="Search topics (e.g. grocery, haircut, school, flight)..."
                  className="w-full rounded-xl border border-[#E2DCD0] bg-white py-2.5 pl-10 pr-9 text-sm text-[#0B1324] placeholder-slate-400 shadow-xs outline-none transition focus:border-[#C29F52] focus:ring-2 focus:ring-[#C29F52]/20 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:placeholder-slate-500 dark:focus:border-[#C9A962] dark:focus:ring-[#C9A962]/15"
                />
                {scenarioSearch && (
                  <button
                    type="button"
                    onClick={() => setScenarioSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-[#F2EFE7] hover:text-[#0B1324] dark:hover:bg-[#121D35] dark:hover:text-[#F4F2EC]"
                    aria-label="Clear scenario search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {CONVERSATION_CATEGORIES.map((category) => {
                  const active = activeCategory === category;
                  const count =
                    category === "All"
                      ? CONVERSATION_SCENARIOS.length
                      : CONVERSATION_SCENARIOS.filter(
                          (item) => item.tag === category
                        ).length;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setActiveCategory(category)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-[#0B162C] bg-[#0B162C] text-[#F6F3EC] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#F4F2EC]"
                          : "border-[#E2DCD0] bg-white text-slate-700 hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300 dark:hover:border-[#C9A962]/45"
                      }`}
                    >
                      {category}{" "}
                      <span
                        className={`ml-0.5 text-[11px] ${
                          active
                            ? "text-[#D8BE82]"
                            : "text-slate-400 dark:text-slate-500"
                        }`}
                      >
                        {count}
                      </span>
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
                className="rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-1.5 text-xs font-semibold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#121D35] dark:text-[#F4F2EC]"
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
                            ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#162544] dark:text-[#D8BE82] dark:ring-1 dark:ring-[#C9A962]/30"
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
                className="rounded-xl border border-[#E2DCD0] bg-white px-5 py-2 text-xs font-semibold text-[#0B1324] transition hover:border-[#C29F52]/60 hover:bg-[#FCFBF8] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/45 dark:hover:bg-[#121D35]"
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
                <span>Or type your own situation to practice</span>
                {showCustomScenario ? (
                  <ChevronUp className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-500 dark:text-slate-400" />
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
                    placeholder="Example: Calling to reschedule a haircut, introducing myself to a new neighbor, or explaining my class project..."
                    className="w-full resize-none rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-2.5 text-sm text-[#0B1324] placeholder-slate-400 outline-none focus:border-[#C29F52] focus:ring-2 focus:ring-[#C29F52]/20 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC] dark:placeholder-slate-500 dark:focus:border-[#C9A962] dark:focus:ring-[#C9A962]/15"
                  />
                  {config.customScenario?.trim() && (
                    <div className="flex items-center justify-between text-[11px] text-[#8C6B23] dark:text-[#D8BE82]">
                      <span>
                        Using your custom topic instead of the cards above.
                      </span>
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
                          ? "border-[#C29F52] bg-white ring-1 ring-[#C29F52]/30 dark:border-[#C9A962] dark:bg-[#101B33] dark:ring-[#C9A962]/30"
                          : "border-[#E6E0D3] bg-[#F9F7F2] hover:border-[#C29F52]/50 dark:border-[#1A2640] dark:bg-[#080F1E] dark:hover:border-[#C9A962]/40"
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
                className="flex w-full items-center justify-between rounded-xl border border-[#E6E0D3] bg-[#F9F7F2] px-3.5 py-2.5 text-xs font-semibold text-[#0B1324] transition hover:bg-[#F1ECE0] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC] dark:hover:bg-[#121D35]"
              >
                <span>Optional: Tailor to a real Job Description</span>
                {showJobDetails ? (
                  <ChevronUp className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-500 dark:text-slate-400" />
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
                    placeholder="Target role (e.g., Project Coordinator, Nurse, Virtual Assistant)"
                    className="w-full rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-2.5 text-sm text-[#0B1324] placeholder-slate-400 outline-none transition focus:border-[#C29F52] focus:ring-2 focus:ring-[#C29F52]/20 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC] dark:placeholder-slate-500 dark:focus:border-[#C9A962] dark:focus:ring-[#C9A962]/15"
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
                    placeholder="About you (optional): briefly mention your background, studies, or skills so the interviewer asks relevant questions..."
                    className="w-full resize-none rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-2.5 text-sm text-[#0B1324] placeholder-slate-400 outline-none transition focus:border-[#C29F52] focus:ring-2 focus:ring-[#C29F52]/20 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC] dark:placeholder-slate-500 dark:focus:border-[#C9A962] dark:focus:ring-[#C9A962]/15"
                  />
                  <textarea
                    rows={4}
                    value={config.jobDescription ?? ""}
                    onChange={(e) =>
                      onChange({ ...config, jobDescription: e.target.value })
                    }
                    placeholder="Paste key responsibilities from the job post so the AI asks matching questions..."
                    className="w-full resize-none rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-2.5 text-sm text-[#0B1324] placeholder-slate-400 outline-none transition focus:border-[#C29F52] focus:ring-2 focus:ring-[#C29F52]/20 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC] dark:placeholder-slate-500 dark:focus:border-[#C9A962] dark:focus:ring-[#C9A962]/15"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E0D3] pt-3 dark:border-[#1A2640]">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                No internet or just warming up?
              </p>
              <button
                type="button"
                onClick={onOpenOfflineInterview}
                className="rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-1.5 text-xs font-bold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#121D35] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
              >
                Practice Offline (Record &amp; Replay)
              </button>
            </div>
          </section>
        )}

        {/* Step 2: Speed & Language Helper */}
        <section className="space-y-3.5">
          <SectionHeading
            step={2}
            title="Speed & Language Helper"
            icon={
              <Gauge className="h-4 w-4 text-[#8C6B23] dark:text-[#D8BE82]" />
            }
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="glass-card space-y-2.5 rounded-2xl p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Speaking Speed
              </div>
              <div className="grid grid-cols-3 gap-2">
                {PACE_OPTIONS.map((pace) => {
                  const active = config.pace === pace.id;
                  return (
                    <button
                      key={pace.id}
                      type="button"
                      onClick={() => onChange({ ...config, pace: pace.id })}
                      className={`rounded-xl border px-2 py-2.5 text-center text-xs font-bold transition ${
                        active
                          ? "border-[#0B162C] bg-[#0B162C] text-[#F6F3EC] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#F4F2EC]"
                          : "border-[#E6E0D3] bg-[#F9F7F2] text-slate-700 hover:bg-[#F1ECE0] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300 dark:hover:bg-[#121D35]"
                      }`}
                    >
                      {pace.label.split(" ")[0]}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {PACE_OPTIONS.find((p) => p.id === config.pace)?.description}
              </p>
            </div>

            <div className="glass-card flex flex-col justify-between gap-2.5 rounded-2xl p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Language Helper
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {NATIVE_LANGUAGE_OPTIONS.map((opt) => {
                  const active = activeLanguage === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        playTapChime();
                        onSelectNativeLanguage(opt.id);
                      }}
                      className={`rounded-xl border px-2.5 py-2 text-center text-xs font-bold transition ${
                        active
                          ? "border-[#C29F52] bg-[#FBF6E8] text-[#0B1324] ring-1 ring-[#C29F52]/30 dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#F4F2EC] dark:ring-[#C9A962]/30"
                          : "border-[#E6E0D3] bg-[#F9F7F2] text-slate-700 hover:bg-[#F1ECE0] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300 dark:hover:bg-[#121D35]"
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {activeLanguageOption.description}
              </p>
            </div>
          </div>
        </section>

        {/* Sticky Frosted Glass Action Bar */}
        <div className="glass-bar safe-pb sticky bottom-3 z-20 flex flex-col gap-3 rounded-2xl border border-[#E2DCD0] p-3.5 dark:border-[#1E2B45] sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Headphones className="h-3.5 w-3.5 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
              <span className="truncate">
                <strong className="text-[#8C6B23] dark:text-[#D8BE82]">
                  {activeAccent.shortLabel}
                </strong>{" "}
                ·{" "}
                <span className="font-bold text-[#0B1324] dark:text-[#F4F2EC]">
                  {selectedScenarioTitle}
                </span>
              </span>
            </div>
            {isOnline && (
              <p className="pl-5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {dailyLimitReached ? (
                  <>
                    {resetInfo
                      ? `Free AI calls refresh at ${resetInfo.localTime} (${resetInfo.countdown})`
                      : "Today's free AI calls used up — refreshes tomorrow"}{" "}
                    ·{" "}
                    <button
                      type="button"
                      onClick={onOpenSupport}
                      className="font-bold text-[#8C6B23] underline dark:text-[#D8BE82]"
                    >
                      support the creator
                    </button>
                  </>
                ) : (
                  <>
                    Est. 3–5 min per call (10 min max)
                    {liveCallsRemaining !== null && (
                      <>
                        {" "}
                        · {liveCallsRemaining} of {liveCallsLimit} free AI calls
                        left today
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
  /* CLEAN HOME HUB (calm, focused, Accent-first)                           */
  /* ===================================================================== */
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 pb-8">
      {/* Compact Hero */}
      <div className="space-y-1.5 text-center sm:text-left">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC] sm:text-4xl">
          Practice speaking English{" "}
          <span className="text-[#8C6B23] underline decoration-[#C9A962]/65 decoration-2 underline-offset-4 dark:text-[#D8BE82]">
            out loud, with confidence.
          </span>
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
          Made for everyone — pick your speaker accent once, then practice real
          daily chats, interviews, or 100% offline drills at your own pace.
        </p>
      </div>

      {/* Interactive Voice Companion + Level/XP + Streak Studio Card */}
      <div className="glass-card card-tactile space-y-4 rounded-3xl p-4 sm:p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <Talk2MeCompanion
            mood={companionMood}
            streakDays={streak.currentStreak}
            level={xpData.level}
            rankTitle={xpData.rankTitle}
            sfxEnabled={sfxEnabled}
            onToggleSfx={onToggleSfx}
          />

          <div className="flex flex-col gap-2.5 md:w-72 md:shrink-0">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E87A3E]/30 bg-[#E87A3E]/10 px-2.5 py-1 text-xs font-extrabold text-[#C85A1F] dark:border-[#E87A3E]/35 dark:bg-[#E87A3E]/15 dark:text-[#F5A06E]">
                <Flame className="h-3.5 w-3.5" />
                {streak.currentStreak > 0
                  ? `${streak.currentStreak}-day streak`
                  : "0-day streak"}
              </span>
              <span className="text-xs font-extrabold text-[#8C6B23] dark:text-[#D8BE82]">
                {xpData.totalXp} XP
              </span>
            </div>

            <div className="space-y-1">
              <div className="h-3 w-full overflow-hidden rounded-full border border-[#E6E0D3] bg-[#F2EFE7] dark:border-[#1E2B45] dark:bg-[#080F1E]">
                <div
                  className="h-full rounded-full bg-[#C29F52] transition-all duration-500 dark:bg-[#D8BE82]"
                  style={{ width: `${levelInfo.progressPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                <span>Lv. {xpData.level}</span>
                <span>
                  {Math.max(0, xpData.nextLevelXp - xpData.totalXp)} XP to Lv.{" "}
                  {xpData.level + 1}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  playTapChime();
                  onOpenWarmup();
                }}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold ${
                  warmupDoneToday
                    ? "btn-3d-surface border border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200"
                    : !isOnline || dailyLimitReached
                      ? "btn-3d-navy"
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

              {isOnline && !dailyLimitReached ? (
                <button
                  type="button"
                  onClick={() => {
                    playTapChime();
                    onStartDailyChallenge();
                  }}
                  className="btn-3d-navy inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold"
                >
                  <Mic className="h-3.5 w-3.5" />
                  3-Min Talk
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playTapChime();
                    onOpenQuiz();
                  }}
                  className="btn-3d-gold inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold"
                >
                  <Ear className="h-3.5 w-3.5" />
                  Quiz Game
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 3 Interactive Daily Quests Strip */}
        <div className="border-t border-[#E6E0D3] pt-3.5 dark:border-[#1A2640]">
          <div className="mb-2.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
            <span className="text-[#8C6B23] dark:text-[#D8BE82]">
              Today&apos;s Daily Quests
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              {questsDoneCount} / 3 complete
              {dailyQuests.xpEarnedToday > 0
                ? ` · +${dailyQuests.xpEarnedToday} XP today`
                : ""}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {[
              {
                id: "warmup" as const,
                title: "2-Min Warm-Up",
                sub: "Sound pair + phrase + 30s",
                reward: "+25 XP",
                done: dailyQuests.warmup,
                onClick: onOpenWarmup,
              },
              {
                id: "drill" as const,
                title: "Offline Voice Drill",
                sub: "Drills, Quiz, Upgrades or Shadowing",
                reward: "+30 XP",
                done: dailyQuests.drill,
                onClick: onOpenSoundDrills,
              },
              {
                id: "speak" as const,
                title: "Speak Out Loud",
                sub:
                  isOnline && !dailyLimitReached
                    ? "Live Call or Teleprompter"
                    : "Teleprompter or Offline Q&A",
                reward: "+50 XP",
                done: dailyQuests.speak,
                onClick:
                  isOnline && !dailyLimitReached
                    ? onStartDailyChallenge
                    : onOpenTeleprompter,
              },
            ].map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  playTapChime();
                  q.onClick();
                }}
                className={`btn-3d-surface flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left ${
                  q.done
                    ? "border-emerald-300 bg-emerald-50/90 dark:border-emerald-500/35 dark:bg-emerald-500/12"
                    : "border-[#E6E0D3] bg-[#F9F7F2] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:hover:border-[#C9A962]/55"
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                    {q.title}
                  </p>
                  <p className="truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {q.sub}
                  </p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    q.done
                      ? "bg-emerald-600 text-white"
                      : "border border-[#DEC994] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#14223E] dark:text-[#E2CB92]"
                  }`}
                >
                  {q.done ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" />
                      Done
                    </>
                  ) : (
                    q.reward
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* HIGHLIGHTED ACTIVE SPEAKER ACCENT SPOTLIGHT (saved app-wide) */}
      <section className="glass-card card-tactile space-y-4 rounded-3xl !border-[#C29F52]/65 p-4 dark:!border-[#C9A962]/50 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0B162C] text-[#D8BE82] ring-1 ring-[#C9A962]/45 dark:bg-[#162544]">
              <Globe2 className="h-5 w-5" />
            </div>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
                  Active Speaker Accent
                </h2>
                <span className="rounded-full border border-[#DEC994] bg-[#FBF6E8] px-2 py-0.5 text-[10px] font-bold text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#14223E] dark:text-[#E2CB92]">
                  Saved across your app
                </span>
              </div>
              <p className="text-lg font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
                {activeAccent.label}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {activeAccent.feel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handlePreviewAccent(activeAccent.id)}
            className="btn-3d-gold inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-extrabold"
          >
            {loadingAccentId === activeAccent.id ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : previewingAccentId === activeAccent.id ? (
              <Square className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
            {previewingAccentId === activeAccent.id
              ? "Stop Preview"
              : "Hear Voice"}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {ACCENTS.map((accent) => {
            const active = config.accentId === accent.id;
            const isPlaying = previewingAccentId === accent.id;
            return (
              <div
                key={accent.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  playTapChime();
                  onSelectAccent(accent.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectAccent(accent.id);
                  }
                }}
                className={`flex cursor-pointer items-center justify-between gap-1.5 rounded-2xl border px-3 py-2.5 transition ${
                  active
                    ? "card-selected bg-[#FBF6E8] dark:bg-[#101B33]"
                    : "border-[#E6E0D3] bg-[#F9F7F2] hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#080F1E]"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                      active
                        ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#D8BE82] dark:text-[#060B17]"
                        : "bg-[#EAE5D9] text-[#0B1324] dark:bg-[#121D35] dark:text-slate-300"
                    }`}
                  >
                    {accent.regionBadge}
                  </span>
                  <span className="truncate text-xs font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                    {accent.shortLabel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void handlePreviewAccent(accent.id);
                  }}
                  aria-label={`Hear ${accent.shortLabel} accent`}
                  className="shrink-0 rounded-full p-1 text-slate-500 transition hover:text-[#7A5B1A] dark:text-slate-400 dark:hover:text-[#D8BE82]"
                >
                  {isPlaying ? (
                    <Square className="h-3 w-3 fill-current" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {statusBanners}

      {/* Mobile PWA Install Prompt */}
      <InstallAppBanner />

      {/* Live AI Practice (2 focused entry cards) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
            Live AI Voice Practice
          </h2>
          {isOnline && liveCallsRemaining !== null && !dailyLimitReached && (
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {liveCallsRemaining} of {liveCallsLimit} free calls left today
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => openModeSetup("conversation")}
            className="glass-card card-tactile group flex flex-col items-start gap-3 rounded-2xl p-5 text-left"
          >
            <div className="flex w-full items-center justify-between">
              <div className="rounded-xl bg-[#0B162C] p-2.5 text-[#D8BE82] dark:bg-[#162544] dark:ring-1 dark:ring-[#C9A962]/35">
                <MessageCircle className="h-5 w-5" />
              </div>
              <span className="rounded-full border border-[#DEC994]/80 bg-[#FBF6E8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#7A5B1A] dark:border-[#C9A962]/25 dark:bg-[#C9A962]/12 dark:text-[#E2CB92]">
                {CONVERSATION_SCENARIOS.length} Topics · +100 XP
              </span>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-base font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                Live Conversation
                <ArrowRight className="h-4 w-4 text-[#8C6B23] transition group-hover:translate-x-0.5 dark:text-[#D8BE82]" />
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Practice everyday chats, travel, school, social banter, and work
                with your <strong>{activeAccent.shortLabel}</strong> partner
                (0–100 AI scorecard).
              </p>
            </div>
            <span className="mt-auto text-xs font-extrabold text-[#8C6B23] dark:text-[#D8BE82]">
              Choose Topic &amp; Start →
            </span>
          </button>

          <button
            type="button"
            onClick={() => openModeSetup("interview")}
            className="glass-card card-tactile group flex flex-col items-start gap-3 rounded-2xl p-5 text-left"
          >
            <div className="flex w-full items-center justify-between">
              <div className="rounded-xl bg-[#0B162C] p-2.5 text-[#D8BE82] dark:bg-[#162544] dark:ring-1 dark:ring-[#C9A962]/35">
                <Briefcase className="h-5 w-5" />
              </div>
              <span className="rounded-full border border-[#DEC994]/80 bg-[#FBF6E8] px-2.5 py-0.5 text-[10px] font-extrabold text-[#7A5B1A] dark:border-[#C9A962]/25 dark:bg-[#C9A962]/12 dark:text-[#E2CB92]">
                {INTERVIEW_TRACKS.length} Tracks · +100 XP
              </span>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-base font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                Job Interview
                <ArrowRight className="h-4 w-4 text-[#8C6B23] transition group-hover:translate-x-0.5 dark:text-[#D8BE82]" />
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Rehearse general HR, remote roles, or custom job posts with a{" "}
                <strong>{activeAccent.shortLabel}</strong> interviewer (0–100
                AI scorecard).
              </p>
            </div>
            <span className="mt-auto text-xs font-extrabold text-[#8C6B23] dark:text-[#D8BE82]">
              Choose Track &amp; Start →
            </span>
          </button>
        </div>
      </section>

      {/* Featured 30 Days to Better English Offline Program Card */}
      <div className="glass-card card-tactile flex flex-col gap-4 rounded-3xl p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0B162C] text-[#D8BE82] ring-1 ring-[#C9A962]/40 dark:bg-[#162544]">
            <CalendarDays className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
                100% Offline · Free
              </span>
              <span className="rounded-full border border-[#DEC994] bg-[#FBF6E8] px-2 py-0.5 text-[10px] font-extrabold text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#14223E] dark:text-[#E2CB92]">
                {programDoneCount === 30
                  ? "30 / 30 Complete"
                  : `Day ${nextProgramDay} of 30`}
              </span>
            </div>
            <h2 className="text-base font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
              30 Days to Better English
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Guided 4–6 min daily plan using bundled native audio — sounds,
              natural phrasing, shadowing &amp; interviews.
            </p>
            <div className="flex items-center gap-2.5 pt-0.5">
              <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#E6E0D3] bg-[#F2EFE7] dark:border-[#1E2B45] dark:bg-[#080F1E]">
                <div
                  className="h-full rounded-full bg-[#C29F52] transition-all duration-500 dark:bg-[#D8BE82]"
                  style={{
                    width: `${Math.max(programDoneCount > 0 ? 4 : 0, programPct)}%`,
                  }}
                />
              </div>
              <span className="shrink-0 text-[10px] font-extrabold text-[#8C6B23] dark:text-[#D8BE82]">
                {programDoneCount}/30
              </span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            playTapChime();
            onOpenThirtyDay();
          }}
          className="btn-3d-gold inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl px-5 py-3 text-xs font-extrabold sm:text-sm"
        >
          {programDoneCount === 0
            ? "Start Day 1"
            : programDoneCount === 30
              ? "Review Plan"
              : `Continue Day ${nextProgramDay}`}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Self-Guided Offline Practice */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
            Self-Guided &amp; Offline Practice
          </h2>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
            Unlimited · No AI Quota
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {/* Teleprompter */}
          <button
            type="button"
            onClick={() => {
              playTapChime();
              onOpenTeleprompter();
            }}
            className="glass-card card-tactile group flex flex-col items-start gap-2.5 rounded-2xl p-4 text-left"
          >
            <div className="flex w-full items-center justify-between">
              <div className="rounded-xl bg-[#FBF6E8] p-2 text-[#8C6B23] ring-1 ring-[#DEC994] dark:bg-[#C9A962]/14 dark:text-[#D8BE82] dark:ring-[#C9A962]/25">
                <Tv className="h-4.5 w-4.5" />
              </div>
              <span className="rounded-full border border-[#DEC994]/80 bg-[#FBF6E8] px-2 py-0.5 text-[10px] font-extrabold text-[#7A5B1A] dark:border-[#C9A962]/25 dark:bg-[#C9A962]/12 dark:text-[#E2CB92]">
                +60 XP
              </span>
            </div>
            <div className="font-bold text-[#0B1324] dark:text-[#F4F2EC]">
              Teleprompter
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Read scrolling scripts aloud like a reporter, host, or speaker.
            </p>
          </button>

          {/* Sound Drills */}
          <button
            type="button"
            onClick={() => {
              playTapChime();
              onOpenSoundDrills();
            }}
            className="glass-card card-tactile group flex flex-col items-start gap-2.5 rounded-2xl p-4 text-left"
          >
            <div className="flex w-full items-center justify-between">
              <div className="rounded-xl bg-[#FBF6E8] p-2 text-[#8C6B23] ring-1 ring-[#DEC994] dark:bg-[#C9A962]/14 dark:text-[#D8BE82] dark:ring-[#C9A962]/25">
                <AudioWaveform className="h-4.5 w-4.5" />
              </div>
              <span className="rounded-full border border-[#DEC994]/80 bg-[#FBF6E8] px-2 py-0.5 text-[10px] font-extrabold text-[#7A5B1A] dark:border-[#C9A962]/25 dark:bg-[#C9A962]/12 dark:text-[#E2CB92]">
                +30 XP
              </span>
            </div>
            <div className="font-bold text-[#0B1324] dark:text-[#F4F2EC]">
              Sound Drills
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Sharpen P/F, B/V, TH, and vowel sounds with Bisaya &amp; Tagalog
              tips.
            </p>
          </button>

          {/* Native Upgrades */}
          <button
            type="button"
            onClick={() => {
              playTapChime();
              onOpenPhraseUpgrades();
            }}
            className="glass-card card-tactile group flex flex-col items-start gap-2.5 rounded-2xl p-4 text-left"
          >
            <div className="flex w-full items-center justify-between">
              <div className="rounded-xl bg-[#FBF6E8] p-2 text-[#8C6B23] ring-1 ring-[#DEC994] dark:bg-[#C9A962]/14 dark:text-[#D8BE82] dark:ring-[#C9A962]/25">
                <MessageSquareQuote className="h-4.5 w-4.5" />
              </div>
              <span className="rounded-full border border-[#DEC994]/80 bg-[#FBF6E8] px-2 py-0.5 text-[10px] font-extrabold text-[#7A5B1A] dark:border-[#C9A962]/25 dark:bg-[#C9A962]/12 dark:text-[#E2CB92]">
                +30 XP
              </span>
            </div>
            <div className="font-bold text-[#0B1324] dark:text-[#F4F2EC]">
              Native Upgrades
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Swap stiff phrases for warm, natural everyday English.
            </p>
          </button>

          {/* Shadowing Studio */}
          <button
            type="button"
            onClick={() => {
              playTapChime();
              onOpenShadowing();
            }}
            className="glass-card card-tactile group flex flex-col items-start gap-2.5 rounded-2xl p-4 text-left"
          >
            <div className="flex w-full items-center justify-between">
              <div className="rounded-xl bg-[#FBF6E8] p-2 text-[#8C6B23] ring-1 ring-[#DEC994] dark:bg-[#C9A962]/14 dark:text-[#D8BE82] dark:ring-[#C9A962]/25">
                <Headphones className="h-4.5 w-4.5" />
              </div>
              <span className="rounded-full border border-[#DEC994]/80 bg-[#FBF6E8] px-2 py-0.5 text-[10px] font-extrabold text-[#7A5B1A] dark:border-[#C9A962]/25 dark:bg-[#C9A962]/12 dark:text-[#E2CB92]">
                +30 XP
              </span>
            </div>
            <div className="font-bold text-[#0B1324] dark:text-[#F4F2EC]">
              Shadowing Studio
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Listen to native rhythm, echo each line, and compare your voice.
            </p>
          </button>

          {/* Listening & Swap Quiz */}
          <button
            type="button"
            onClick={() => {
              playTapChime();
              onOpenQuiz();
            }}
            className="glass-card card-tactile group flex flex-col items-start gap-2.5 rounded-2xl p-4 text-left"
          >
            <div className="flex w-full items-center justify-between">
              <div className="rounded-xl bg-[#FBF6E8] p-2 text-[#8C6B23] ring-1 ring-[#DEC994] dark:bg-[#C9A962]/14 dark:text-[#D8BE82] dark:ring-[#C9A962]/25">
                <Ear className="h-4.5 w-4.5" />
              </div>
              <span className="rounded-full border border-[#DEC994]/80 bg-[#FBF6E8] px-2 py-0.5 text-[10px] font-extrabold text-[#7A5B1A] dark:border-[#C9A962]/25 dark:bg-[#C9A962]/12 dark:text-[#E2CB92]">
                +40 XP
              </span>
            </div>
            <div className="font-bold text-[#0B1324] dark:text-[#F4F2EC]">
              Listening &amp; Swap Quiz
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Ear Trainer &amp; Native Swap games with instant combo streaks.
            </p>
          </button>

          {/* Offline Interview Q&A */}
          <button
            type="button"
            onClick={() => {
              playTapChime();
              onOpenOfflineInterview();
            }}
            className="glass-card card-tactile group flex flex-col items-start gap-2.5 rounded-2xl p-4 text-left"
          >
            <div className="flex w-full items-center justify-between">
              <div className="rounded-xl bg-[#FBF6E8] p-2 text-[#8C6B23] ring-1 ring-[#DEC994] dark:bg-[#C9A962]/14 dark:text-[#D8BE82] dark:ring-[#C9A962]/25">
                <Briefcase className="h-4.5 w-4.5" />
              </div>
              <span className="rounded-full border border-[#DEC994]/80 bg-[#FBF6E8] px-2 py-0.5 text-[10px] font-extrabold text-[#7A5B1A] dark:border-[#C9A962]/25 dark:bg-[#C9A962]/12 dark:text-[#E2CB92]">
                +60 XP
              </span>
            </div>
            <div className="font-bold text-[#0B1324] dark:text-[#F4F2EC]">
              Offline Interview Q&amp;A
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Record and replay answers to real interview questions anytime.
            </p>
          </button>
        </div>
      </section>

      {/* User Feedback Section (at the very bottom, above the footer) */}
      <div className="pt-2">
        <FeedbackSection isOnline={isOnline} />
      </div>
    </div>
  );
}
