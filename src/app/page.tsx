"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AudioLines,
  Bookmark,
  Heart,
  History,
  Info,
  Moon,
  Smartphone,
  Sun,
  X,
} from "lucide-react";
import { CallStage } from "@/components/CallStage";
import { ConfettiBurst } from "@/components/ConfettiBurst";
import { ConsentModal } from "@/components/ConsentModal";
import { DailyWarmupModal } from "@/components/DailyWarmupModal";
import { FeedbackCard } from "@/components/FeedbackCard";
import { HistoryList } from "@/components/HistoryList";
import { NoFreezeStage } from "@/components/NoFreezeStage";
import { OfflineInterviewStage } from "@/components/OfflineInterviewStage";
import { OnboardingModal } from "@/components/OnboardingModal";
import { PhraseUpgradesStage } from "@/components/PhraseUpgradesStage";
import { PhrasebookDrawer } from "@/components/PhrasebookDrawer";
import { QuizGameStage } from "@/components/QuizGameStage";
import { SetupPanel } from "@/components/SetupPanel";
import { ShadowingStage } from "@/components/ShadowingStage";
import { SoundDrillsStage } from "@/components/SoundDrillsStage";
import { SupportModal } from "@/components/SupportModal";
import { TeleprompterStage } from "@/components/TeleprompterStage";
import { ThirtyDayStage } from "@/components/ThirtyDayStage";
import { useLiveVoiceSession } from "@/hooks/useLiveVoiceSession";
import {
  EMPTY_STREAK,
  EMPTY_XP,
  addItemsToPhrasebook,
  addXp,
  completeDailyQuest,
  emptyDailyQuests,
  hasCompletedOnboarding,
  isWarmupDoneToday,
  loadCompletedProgramDays,
  loadDailyQuests,
  loadPhrasebook,
  loadSfxEnabled,
  loadStreak,
  loadUserPreferences,
  loadXpData,
  markOnboardingDone,
  patchUserPreferences,
  recordPracticeToday,
  savePhrasebook,
  saveSfxEnabled,
  saveUserPreferences,
  togglePhrasebookItem,
  toggleProgramDay,
} from "@/lib/local-progress";
import {
  playLevelUpChime,
  playSuccessChime,
  playTapChime,
} from "@/lib/sound-fx";
import {
  SAMPLE_CONFIG,
  SAMPLE_FEEDBACK_REPORT,
  SAMPLE_TRANSCRIPT,
} from "@/lib/sample-feedback";
import { resolveNativeLanguage } from "@/lib/languages";
import { CONVERSATION_SCENARIOS, INTERVIEW_TRACKS, getScenarioByConfig } from "@/lib/scenarios";
import { SUPPORT_CONFIG } from "@/lib/support";
import type { ProgramTaskTarget } from "@/lib/thirty-day-plan";
import type {
  AccentId,
  AppView,
  DailyQuestId,
  DailyQuestProgress,
  FeedbackReport,
  NativeLanguageId,
  PhrasebookItem,
  SavedSession,
  SessionConfig,
  StreakData,
  TeleprompterFeedback,
  TranscriptEntry,
  UserPreferences,
  XpData,
} from "@/lib/types";

const STORAGE_KEY = "talk2me_sessions_v1";
const THEME_STORAGE_KEY = "talk2me_theme_v1";
const CONSENT_STORAGE_KEY = "talk2me_consent_v1";

const DEFAULT_CONFIG: SessionConfig = {
  mode: "conversation",
  accentId: "us",
  pace: "natural",
  scenarioId: "small-talk",
  nativeLanguage: "bisaya",
  cebuanoCoaching: true,
  interviewerStyle: "professional",
};

export default function HomePage() {
  const [view, setView] = useState<AppView>("setup");
  const [config, setConfig] = useState<SessionConfig>(DEFAULT_CONFIG);
  const [apiConfigured, setApiConfigured] = useState<boolean | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [sessions, setSessions] = useState<SavedSession[]>([]);
  const [streak, setStreak] = useState<StreakData>(EMPTY_STREAK);
  const [xpData, setXpData] = useState<XpData>(EMPTY_XP);
  const [dailyQuests, setDailyQuests] =
    useState<DailyQuestProgress>(emptyDailyQuests);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [speechSpeed, setSpeechSpeed] = useState<"normal" | "slow">("normal");
  const [completedProgramDays, setCompletedProgramDays] = useState<number[]>(
    []
  );
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [setupMode, setSetupMode] = useState<null | "conversation" | "interview">(
    null
  );
  const [returnView, setReturnView] = useState<AppView | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);
  const [xpToast, setXpToast] = useState<{
    label: string;
    leveledUp?: boolean;
  } | null>(null);
  const [phrasebook, setPhrasebook] = useState<PhrasebookItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showPhrasebook, setShowPhrasebook] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [showLimits, setShowLimits] = useState(false);
  const [liveCallsRemaining, setLiveCallsRemaining] = useState<number | null>(
    null
  );
  const [liveCallsLimit, setLiveCallsLimit] = useState<number>(5);
  const [globalLimitReached, setGlobalLimitReached] = useState(false);
  const [limitsResetAt, setLimitsResetAt] = useState<string | null>(null);
  const [warmupDoneToday, setWarmupDoneToday] = useState(false);
  const [showWarmupModal, setShowWarmupModal] = useState(false);
  const [hasConsented, setHasConsented] = useState(false);
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [pendingAction, setPendingAction] = useState<
    null | "call" | "teleprompter" | "offline-interview" | "sound-drills"
  >(null);

  // Feedback screen state
  const [activeTranscript, setActiveTranscript] = useState<TranscriptEntry[]>(
    []
  );
  const [activeDuration, setActiveDuration] = useState(0);
  const [activeFeedback, setActiveFeedback] = useState<FeedbackReport | null>(
    null
  );
  const [activeTeleprompterMeta, setActiveTeleprompterMeta] =
    useState<SavedSession["teleprompterMeta"]>(undefined);
  const [activeUserAudioUrl, setActiveUserAudioUrl] = useState<string | null>(
    null
  );
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackIsSample, setFeedbackIsSample] = useState(false);
  const [feedbackConfig, setFeedbackConfig] =
    useState<SessionConfig>(DEFAULT_CONFIG);

  const live = useLiveVoiceSession();

  const replaceUserAudioUrl = useCallback((nextUrl: string | null) => {
    setActiveUserAudioUrl((prev) => {
      if (prev && prev !== nextUrl && prev.startsWith("blob:")) {
        URL.revokeObjectURL(prev);
      }
      return nextUrl;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (activeUserAudioUrl && activeUserAudioUrl.startsWith("blob:")) {
        URL.revokeObjectURL(activeUserAudioUrl);
      }
    };
  }, [activeUserAudioUrl]);

  const getPracticePhrases = useCallback(() => {
    return phrasebook
      .filter((item) => !item.mastered && item.phrase.trim().length > 0)
      .slice(0, 3)
      .map((item) => item.phrase.trim());
  }, [phrasebook]);

  const refreshLimits = useCallback(() => {
    fetch("/api/limits")
      .then((res) => res.json())
      .then(
        (data: {
          liveCallsRemaining?: number;
          liveCallsLimit?: number;
          globalLimitReached?: boolean;
          resetAt?: string;
        }) => {
          if (typeof data.liveCallsRemaining === "number") {
            setLiveCallsRemaining(data.liveCallsRemaining);
          }
          if (typeof data.liveCallsLimit === "number") {
            setLiveCallsLimit(data.liveCallsLimit);
          }
          if (typeof data.globalLimitReached === "boolean") {
            setGlobalLimitReached(data.globalLimitReached);
          }
          if (typeof data.resetAt === "string") {
            setLimitsResetAt(data.resetAt);
          }
        }
      )
      .catch(() => {});
  }, []);

  const reloadLocalData = useCallback(() => {
    try {
      setStreak(loadStreak());
      setXpData(loadXpData());
      setDailyQuests(loadDailyQuests());
      setSfxEnabled(loadSfxEnabled());
      setCompletedProgramDays(loadCompletedProgramDays());
      setPhrasebook(loadPhrasebook());
      setWarmupDoneToday(isWarmupDoneToday());
      const savedPrefs = loadUserPreferences();
      if (savedPrefs) {
        const savedSpeed = savedPrefs.speed === "slow" ? "slow" : "normal";
        setSpeechSpeed(savedSpeed);
        setConfig((prev) => ({
          ...prev,
          accentId: savedPrefs.accentId,
          nativeLanguage: savedPrefs.nativeLanguage,
          pace: savedSpeed === "slow" ? "steady" : "natural",
          cebuanoCoaching: true,
          mode: savedPrefs.goal === "interview" ? "interview" : "conversation",
          scenarioId:
            savedPrefs.goal === "interview"
              ? INTERVIEW_TRACKS[0].id
              : savedPrefs.goal === "work"
                ? CONVERSATION_SCENARIOS.find((s) => s.tag === "Work")?.id ??
                  CONVERSATION_SCENARIOS[0].id
                : CONVERSATION_SCENARIOS[0].id,
        }));
      }
      if (!hasCompletedOnboarding()) {
        setShowOnboarding(true);
      }
      setHasConsented(
        localStorage.getItem(CONSENT_STORAGE_KEY) === "accepted_v1"
      );
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedSession[];
        if (Array.isArray(parsed)) setSessions(parsed);
      } else {
        setSessions([]);
      }
    } catch {
      // ignore invalid storage
    }
  }, []);

  const syncThemeColorMeta = useCallback((mode: "light" | "dark") => {
    try {
      let meta = document.querySelector<HTMLMetaElement>(
        'meta[name="theme-color"][data-talk2me-theme="1"]'
      );
      if (!meta) {
        meta = document.createElement("meta");
        meta.setAttribute("name", "theme-color");
        meta.setAttribute("data-talk2me-theme", "1");
        document.head.appendChild(meta);
      }
      meta.setAttribute("content", mode === "dark" ? "#050914" : "#F6F3EC");
    } catch {
      // ignore meta errors
    }
  }, []);

  useEffect(() => {
    const initialTheme = document.documentElement.classList.contains("dark")
      ? "dark"
      : "light";
    setTheme(initialTheme);
    syncThemeColorMeta(initialTheme);
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const handleOnline = () => {
      setIsOnline(true);
      refreshLimits();
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    fetch("/api/health")
      .then((res) => res.json())
      .then((data: { configured?: boolean }) =>
        setApiConfigured(Boolean(data.configured))
      )
      .catch(() => setApiConfigured(null));

    refreshLimits();
    reloadLocalData();

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [refreshLimits, reloadLocalData]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      if (next === "dark") {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
      syncThemeColorMeta(next);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, [syncThemeColorMeta]);

  const persistSessions = useCallback((next: SavedSession[]) => {
    setSessions(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next.slice(0, 30)));
    } catch {
      // ignore quota issues
    }
  }, []);

  const launchCall = useCallback(async () => {
    setFeedbackIsSample(false);
    setFeedbackError(null);
    setActiveFeedback(null);
    setActiveTeleprompterMeta(undefined);
    replaceUserAudioUrl(null);
    setView("call");
    const practicePhrases = getPracticePhrases();
    await live.startSession({
      ...config,
      practicePhrases: practicePhrases.length > 0 ? practicePhrases : undefined,
    });
    refreshLimits();
  }, [config, getPracticePhrases, live, refreshLimits, replaceUserAudioUrl]);

  const handleStartCall = useCallback(() => {
    if (!hasConsented) {
      setPendingAction("call");
      setShowConsentModal(true);
      return;
    }
    void launchCall();
  }, [hasConsented, launchCall]);

  const handleStartDailyChallenge = useCallback(() => {
    const dayIndex = Math.floor(Date.now() / 86_400_000);
    const dailyScenario =
      CONVERSATION_SCENARIOS[dayIndex % CONVERSATION_SCENARIOS.length];
    const dailyConfig: SessionConfig = {
      ...config,
      mode: "conversation",
      scenarioId: dailyScenario.id,
      customScenario: "",
    };
    setConfig(dailyConfig);

    if (!hasConsented) {
      setPendingAction("call");
      setShowConsentModal(true);
      return;
    }

    setFeedbackIsSample(false);
    setFeedbackError(null);
    setActiveFeedback(null);
    setActiveTeleprompterMeta(undefined);
    replaceUserAudioUrl(null);
    setView("call");
    const practicePhrases = getPracticePhrases();
    void live
      .startSession({
        ...dailyConfig,
        practicePhrases:
          practicePhrases.length > 0 ? practicePhrases : undefined,
      })
      .then(() => refreshLimits());
  }, [config, getPracticePhrases, hasConsented, live, refreshLimits, replaceUserAudioUrl]);

  const handleOpenTeleprompter = useCallback(() => {
    if (!hasConsented) {
      setPendingAction("teleprompter");
      setShowConsentModal(true);
      return;
    }
    setView("teleprompter");
  }, [hasConsented]);

  const handleOpenOfflineInterview = useCallback(() => {
    if (!hasConsented) {
      setPendingAction("offline-interview");
      setShowConsentModal(true);
      return;
    }
    setView("offline-interview");
  }, [hasConsented]);

  const handleOpenSoundDrills = useCallback(() => {
    if (!hasConsented) {
      setPendingAction("sound-drills");
      setShowConsentModal(true);
      return;
    }
    setView("sound-drills");
  }, [hasConsented]);

  const handleAcceptConsent = useCallback(() => {
    setHasConsented(true);
    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, "accepted_v1");
    } catch {
      // ignore storage errors
    }
    const action = pendingAction;
    setPendingAction(null);
    setShowConsentModal(false);
    if (action === "call") {
      void launchCall();
    } else if (action === "teleprompter") {
      setView("teleprompter");
    } else if (action === "offline-interview") {
      setView("offline-interview");
    } else if (action === "sound-drills") {
      setView("sound-drills");
    }
  }, [launchCall, pendingAction]);

  const showXpBanner = useCallback((label: string, leveledUp = false) => {
    setXpToast({ label, leveledUp });
    window.setTimeout(() => {
      setXpToast((curr) => (curr?.label === label ? null : curr));
    }, 3200);
  }, []);

  const rewardPractice = useCallback(
    (
      questId: DailyQuestId,
      questXp: number,
      label: string,
      forceConfetti = false
    ) => {
      setStreak(recordPracticeToday());
      const q = completeDailyQuest(questId, questXp);
      setDailyQuests(q.quests);
      if (q.newlyCompleted) {
        setXpData(q.xp);
        if (q.leveledUp) {
          playLevelUpChime();
          setConfettiKey((k) => k + 1);
          showXpBanner(
            `Level Up! Lv. ${q.xp.level} ${q.xp.rankTitle} (+${questXp} XP)`,
            true
          );
        } else {
          playSuccessChime();
          setConfettiKey((k) => k + 1);
          showXpBanner(`+${questXp} XP · Quest Complete!`, false);
        }
      } else {
        const bonus = addXp(15);
        setXpData(bonus.xp);
        if (bonus.leveledUp) {
          playLevelUpChime();
          setConfettiKey((k) => k + 1);
          showXpBanner(
            `Level Up! Lv. ${bonus.xp.level} ${bonus.xp.rankTitle} (+15 XP)`,
            true
          );
        } else {
          playSuccessChime();
          if (forceConfetti) setConfettiKey((k) => k + 1);
          showXpBanner(`+15 XP · ${label}`, false);
        }
      }
    },
    [showXpBanner]
  );

  const handleToggleSfx = useCallback(() => {
    setSfxEnabled((prev) => {
      const next = !prev;
      saveSfxEnabled(next);
      setXpData((x) => ({ ...x, sfxEnabled: next }));
      if (next) playTapChime();
      return next;
    });
  }, []);

  const handlePracticeComplete = useCallback(() => {
    setStreak(recordPracticeToday());
  }, []);

  const savedPhrases = phrasebook.map((p) => p.phrase.trim().toLowerCase());

  const handleTogglePhrasebookItem = useCallback(
    (item: Omit<PhrasebookItem, "id" | "createdAt" | "mastered">) => {
      const result = togglePhrasebookItem(item);
      setPhrasebook(result.items);
      if (result.saved) {
        const bonus = addXp(10);
        setXpData(bonus.xp);
        playTapChime();
        if (bonus.leveledUp) {
          playLevelUpChime();
          setConfettiKey((k) => k + 1);
          showXpBanner(
            `Level Up! Lv. ${bonus.xp.level} ${bonus.xp.rankTitle}`,
            true
          );
        } else {
          showXpBanner("+10 XP · Phrase Saved!");
        }
      }
      return result.saved;
    },
    [showXpBanner]
  );

  const handleSelectAccent = useCallback((accentId: AccentId) => {
    live.resetError();
    setConfig((prev) => ({ ...prev, accentId }));
    patchUserPreferences({ accentId });
  }, [live]);

  const handleSelectNativeLanguage = useCallback((lang: NativeLanguageId) => {
    setConfig((prev) => ({
      ...prev,
      nativeLanguage: lang,
      cebuanoCoaching: true,
    }));
    patchUserPreferences({ nativeLanguage: lang });
  }, []);

  const handleSelectSpeechSpeed = useCallback((speed: "normal" | "slow") => {
    setSpeechSpeed(speed);
    setConfig((prev) => ({
      ...prev,
      pace: speed === "slow" ? "steady" : "natural",
    }));
    patchUserPreferences({ speed });
  }, []);

  const handleBackFromSubView = useCallback(() => {
    if (returnView) {
      const target = returnView;
      setReturnView(null);
      setView(target);
      return;
    }
    setView("setup");
  }, [returnView]);

  const handleToggleProgramDayComplete = useCallback(
    (day: number) => {
      const { days, completedNow } = toggleProgramDay(day);
      setCompletedProgramDays(days);
      if (!completedNow) {
        playTapChime();
        return;
      }
      setStreak(recordPracticeToday());
      const q = completeDailyQuest("drill", 50);
      setDailyQuests(q.quests);
      const isMilestone = day === 7 || day === 14 || day === 21 || day === 30;
      if (q.newlyCompleted) {
        setXpData(q.xp);
        if (q.leveledUp || isMilestone) {
          playLevelUpChime();
        } else {
          playSuccessChime();
        }
        setConfettiKey((k) => k + 1);
        showXpBanner(
          q.leveledUp
            ? `Level Up! Lv. ${q.xp.level} ${q.xp.rankTitle} · Day ${day} Done!`
            : isMilestone
              ? `Milestone Unlocked! Day ${day} Complete (+50 XP)`
              : `+50 XP · Day ${day} Complete!`,
          q.leveledUp || isMilestone
        );
      } else {
        const bonus = addXp(50);
        setXpData(bonus.xp);
        if (bonus.leveledUp || isMilestone) {
          playLevelUpChime();
        } else {
          playSuccessChime();
        }
        setConfettiKey((k) => k + 1);
        showXpBanner(
          bonus.leveledUp
            ? `Level Up! Lv. ${bonus.xp.level} ${bonus.xp.rankTitle} · Day ${day} Done!`
            : isMilestone
              ? `Milestone Unlocked! Day ${day} Complete (+50 XP)`
              : `+50 XP · Day ${day} Complete!`,
          bonus.leveledUp || isMilestone
        );
      }
    },
    [showXpBanner]
  );

  const handleLaunchProgramTask = useCallback(
    (target: ProgramTaskTarget) => {
      if (target === "warmup") {
        setShowWarmupModal(true);
        return;
      }
      setReturnView("thirty-day");
      setView(target);
    },
    []
  );

  const handleCompleteOnboarding = useCallback(
    (prefs: UserPreferences, startProgramDay1: boolean) => {
      saveUserPreferences(prefs);
      markOnboardingDone();
      setConfig((prev) => ({
        ...prev,
        accentId: prefs.accentId,
        nativeLanguage: prefs.nativeLanguage,
        cebuanoCoaching: true,
        mode: prefs.goal === "interview" ? "interview" : "conversation",
        scenarioId:
          prefs.goal === "interview"
            ? INTERVIEW_TRACKS[0].id
            : prefs.goal === "work"
              ? CONVERSATION_SCENARIOS.find((s) => s.tag === "Work")?.id ??
                CONVERSATION_SCENARIOS[0].id
              : CONVERSATION_SCENARIOS[0].id,
      }));
      setShowOnboarding(false);
      playSuccessChime();
      if (startProgramDay1) {
        setView("thirty-day");
      }
    },
    []
  );

  const handleSkipOnboarding = useCallback(() => {
    markOnboardingDone();
    setShowOnboarding(false);
  }, []);

  // If the live session failed before staying active, return cleanly to setup with error shown
  useEffect(() => {
    if (view === "call" && live.status === "error") {
      setView("setup");
    }
  }, [view, live.status]);

  const handleEndCall = useCallback(async () => {
    const result = await live.endSession();
    setActiveTranscript(result.transcript);
    setActiveDuration(result.durationSeconds);
    replaceUserAudioUrl(result.userAudioUrl ?? null);
    setFeedbackConfig(config);
    setFeedbackIsSample(false);
    setFeedbackError(null);
    setActiveFeedback(null);
    setActiveTeleprompterMeta(undefined);
    setFeedbackLoading(true);
    setView("feedback");

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config,
          transcript: result.transcript,
          durationSeconds: result.durationSeconds,
        }),
      });
      const data = (await res.json()) as {
        feedback?: FeedbackReport;
        error?: string;
      };
      if (!res.ok || !data.feedback) {
        throw new Error(data.error || "Could not generate feedback scorecard.");
      }

      setActiveFeedback(data.feedback);
      rewardPractice(
        "speak",
        100,
        "Live Session Complete!",
        (data.feedback.overallScore ?? 0) >= 80
      );

      // Auto-save upgrades into My Phrasebook (offline-ready)
      if (data.feedback.naturalUpgrades?.length) {
        const scenarioTitle = config.customScenario?.trim()
          ? "Custom Topic"
          : getScenarioByConfig(config).title;
        const updatedBook = addItemsToPhrasebook(
          data.feedback.naturalUpgrades.map((u) => ({
            kind: "upgrade",
            original: u.youSaid,
            phrase: u.nativeAlternative,
            note: u.why,
            sourceTitle: scenarioTitle,
          }))
        );
        setPhrasebook(updatedBook);
      }

      const newSession: SavedSession = {
        id: `${Date.now()}`,
        createdAt: Date.now(),
        durationSeconds: result.durationSeconds,
        config,
        transcript: result.transcript,
        feedback: data.feedback,
      };
      persistSessions([newSession, ...sessions]);
    } catch (err) {
      setFeedbackError(
        err instanceof Error
          ? err.message
          : "Could not score this session right now."
      );
    } finally {
      setFeedbackLoading(false);
    }
  }, [config, live, persistSessions, sessions]);

  const handleSaveTeleprompterTake = useCallback(
    (take: {
      roleTitle: string;
      targetWpm: number;
      durationSeconds: number;
      scriptText: string;
      feedback: TeleprompterFeedback;
    }) => {
      const newSession: SavedSession = {
        id: `tp-${Date.now()}`,
        createdAt: Date.now(),
        durationSeconds: take.durationSeconds,
        config: {
          ...config,
          mode: "teleprompter",
        },
        transcript: [],
        teleprompterMeta: {
          roleTitle: take.roleTitle,
          targetWpm: take.targetWpm,
          scriptExcerpt: take.scriptText.slice(0, 160),
          feedback: take.feedback,
        },
      };
      // Auto-save words to practice into My Phrasebook
      if (take.feedback.wordSpotlights?.length) {
        const updatedBook = addItemsToPhrasebook(
          take.feedback.wordSpotlights.map((spot) => ({
            kind: "word",
            phrase: spot.wordOrPhrase,
            note: spot.tip,
            sourceTitle: "Teleprompter",
          }))
        );
        setPhrasebook(updatedBook);
      }

      setSessions((prev) => {
        const next = [newSession, ...prev].slice(0, 30);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [config]
  );

  const handlePreviewSample = useCallback(() => {
    setFeedbackConfig(SAMPLE_CONFIG);
    setActiveTranscript(SAMPLE_TRANSCRIPT);
    setActiveDuration(195);
    setActiveFeedback(SAMPLE_FEEDBACK_REPORT);
    setActiveTeleprompterMeta(undefined);
    replaceUserAudioUrl(null);
    setFeedbackError(null);
    setFeedbackLoading(false);
    setFeedbackIsSample(true);
    setView("feedback");
  }, [replaceUserAudioUrl]);

  const handleSelectHistory = useCallback((session: SavedSession) => {
    setFeedbackConfig(session.config);
    setActiveTranscript(session.transcript);
    setActiveDuration(session.durationSeconds);
    setActiveFeedback(session.feedback ?? null);
    setActiveTeleprompterMeta(session.teleprompterMeta);
    replaceUserAudioUrl(null);
    setFeedbackError(null);
    setFeedbackLoading(false);
    setFeedbackIsSample(false);
    setShowHistory(false);
    setView("feedback");
  }, [replaceUserAudioUrl]);

  return (
    <div className="relative min-h-dvh text-[#0B1324] transition-colors duration-200 dark:text-[#F4F2EC]">
      <ConfettiBurst triggerKey={confettiKey} />
      {xpToast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-modal-in fixed left-1/2 top-20 z-[80] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-full border-2 border-[#D8BE82] bg-[#0B162C] px-5 py-2.5 text-center text-xs font-extrabold text-[#F6F3EC] shadow-xl dark:bg-[#101B33]"
        >
          <span className={xpToast.leveledUp ? "text-[#D8BE82]" : ""}>
            {xpToast.label}
          </span>
        </div>
      )}
      {/* Subtle midnight navy + champagne ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -left-24 -top-32 h-[24rem] w-[30rem] rounded-full bg-[#0B162C]/5 blur-3xl dark:bg-[#162B54]/30" />
        <div className="absolute right-0 -top-28 h-[24rem] w-[32rem] rounded-full bg-[#C9A962]/8 blur-3xl dark:bg-[#C9A962]/7" />
      </div>

      {/* Always-mounted hidden audio element for WebRTC playback */}
      <audio ref={live.audioElementRef} autoPlay playsInline className="hidden" />

      {/* Frosted glass sticky header */}
      <header className="glass-bar safe-pt sticky top-0 z-30 border-b border-[#E6E0D3] transition-colors dark:border-[#1A2640]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={() => {
              if (view !== "call") {
                live.resetError();
                setSetupMode(null);
                setReturnView(null);
                setView("setup");
              }
            }}
            className="flex min-w-0 items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B162C] text-[#D8BE82] shadow-xs dark:bg-[#121F3B] dark:text-[#D8BE82] dark:ring-1 dark:ring-[#C9A962]/40">
              <AudioLines className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-base font-extrabold leading-none tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
                Talk2Me
              </div>
              <div className="mt-0.5 hidden truncate text-[11px] font-medium text-slate-500 dark:text-slate-400 min-[380px]:block">
                English Speaking Practice
              </div>
            </div>
          </button>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setShowPhrasebook(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2DCD0] bg-white px-3 py-2 text-xs font-semibold text-[#0B1324] transition hover:border-[#C29F52]/60 hover:bg-[#FCFBF8] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/45 dark:hover:bg-[#121D35]"
            >
              <Bookmark className="h-3.5 w-3.5 text-[#0B162C]/75 dark:text-slate-300" />
              <span className="hidden sm:inline">Phrasebook</span>
              {phrasebook.length > 0 && (
                <span
                  title={`${new Intl.NumberFormat().format(phrasebook.length)} saved phrases`}
                  className="rounded-full bg-[#F2EFE7] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#0B162C] dark:bg-[#16233E] dark:text-[#D8BE82]"
                >
                  {phrasebook.length > 99 ? "99+" : phrasebook.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowHistory(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2DCD0] bg-white px-3 py-2 text-xs font-semibold text-[#0B1324] transition hover:border-[#C29F52]/60 hover:bg-[#FCFBF8] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/45 dark:hover:bg-[#121D35]"
            >
              <History className="h-3.5 w-3.5 text-[#0B162C]/75 dark:text-slate-300" />
              <span className="hidden sm:inline">Progress</span>
              {sessions.length > 0 && (
                <span
                  title={`${new Intl.NumberFormat().format(sessions.length)} saved sessions`}
                  className="rounded-full bg-[#F2EFE7] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#0B162C] dark:bg-[#16233E] dark:text-[#D8BE82]"
                >
                  {sessions.length > 99 ? "99+" : sessions.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowSupportModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-3 py-2 text-xs font-bold text-[#7A5B1A] transition hover:bg-[#F5EBD0] dark:border-[#C9A962]/35 dark:bg-[#C9A962]/10 dark:text-[#E2CB92] dark:hover:bg-[#C9A962]/18"
              title="Support the Creator — visit Mark's portfolio"
            >
              <Heart className="h-3.5 w-3.5 text-[#8C6B23] dark:text-[#D8BE82]" />
              <span className="hidden sm:inline">Support</span>
            </button>
            <button
              type="button"
              onClick={() => setShowLimits(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2DCD0] bg-white px-3 py-2 text-xs font-semibold text-[#0B1324] transition hover:border-[#C29F52]/60 hover:bg-[#FCFBF8] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/45 dark:hover:bg-[#121D35]"
            >
              <Info className="h-3.5 w-3.5 text-[#0B162C]/75 dark:text-slate-300" />
              <span className="hidden sm:inline">Tips</span>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2DCD0] bg-white text-[#0B1324] transition hover:border-[#C29F52]/60 hover:bg-[#FCFBF8] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#D8BE82] dark:hover:border-[#C9A962]/45 dark:hover:bg-[#121D35]"
              aria-label="Toggle light and dark mode"
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-[#D8BE82]" />
              ) : (
                <Moon className="h-4 w-4 text-[#0B162C]" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main key={view} className="animate-fade-up mx-auto max-w-5xl px-4 pt-6 sm:px-6 sm:pt-8">
        {view === "setup" && (
          <SetupPanel
            config={config}
            setupMode={setupMode}
            onChangeSetupMode={setSetupMode}
            onSelectAccent={handleSelectAccent}
            onSelectNativeLanguage={handleSelectNativeLanguage}
            speechSpeed={speechSpeed}
            onChangeSpeechSpeed={handleSelectSpeechSpeed}
            streak={streak}
            xpData={xpData}
            dailyQuests={dailyQuests}
            completedProgramDays={completedProgramDays}
            sfxEnabled={sfxEnabled}
            onToggleSfx={handleToggleSfx}
            onChange={(next) => {
              live.resetError();
              setConfig(next);
            }}
            onStartCall={handleStartCall}
            onStartDailyChallenge={handleStartDailyChallenge}
            onOpenTeleprompter={handleOpenTeleprompter}
            onOpenOfflineInterview={handleOpenOfflineInterview}
            onOpenSoundDrills={handleOpenSoundDrills}
            onOpenPhraseUpgrades={() => {
              setReturnView(null);
              setView("phrase-upgrades");
            }}
            onOpenShadowing={() => {
              setReturnView(null);
              setView("shadowing");
            }}
            onOpenQuiz={() => {
              setReturnView(null);
              setView("quiz");
            }}
            onOpenNoFreeze={() => {
              setReturnView(null);
              setView("no-freeze");
            }}
            onOpenThirtyDay={() => {
              setReturnView(null);
              setView("thirty-day");
            }}
            onOpenWarmup={() => setShowWarmupModal(true)}
            warmupDoneToday={warmupDoneToday}
            onPreviewSample={handlePreviewSample}
            apiConfigured={apiConfigured}
            isOnline={isOnline}
            liveCallsRemaining={liveCallsRemaining}
            liveCallsLimit={liveCallsLimit}
            globalLimitReached={globalLimitReached}
            limitsResetAt={limitsResetAt}
            onOpenSupport={() => setShowSupportModal(true)}
            errorMessage={live.errorMessage}
          />
        )}

        {view === "thirty-day" && (
          <ThirtyDayStage
            accentId={config.accentId}
            onSelectAccent={handleSelectAccent}
            completedDays={completedProgramDays}
            nativeLanguage={resolveNativeLanguage(config)}
            onToggleDayComplete={handleToggleProgramDayComplete}
            onLaunchTask={handleLaunchProgramTask}
            onBack={() => {
              setReturnView(null);
              setView("setup");
            }}
          />
        )}

        {view === "no-freeze" && (
          <NoFreezeStage
            accentId={config.accentId}
            onBack={handleBackFromSubView}
            onCompleteChallenge={(secs) =>
              rewardPractice("speak", 40, `No-Freeze (${secs}s)!`, secs >= 30)
            }
          />
        )}

        {view === "quiz" && (
          <QuizGameStage
            accentId={config.accentId}
            onSelectAccent={handleSelectAccent}
            speechSpeed={speechSpeed}
            onChangeSpeechSpeed={handleSelectSpeechSpeed}
            nativeLanguage={resolveNativeLanguage(config)}
            savedPhrases={savedPhrases}
            onBack={handleBackFromSubView}
            onFinishRound={(score, total, modeLabel) =>
              rewardPractice(
                "drill",
                40,
                `${modeLabel}: ${score}/${total}!`,
                score >= 6
              )
            }
            onTogglePhrasebookItem={handleTogglePhrasebookItem}
            onOpenPhrasebook={() => setShowPhrasebook(true)}
          />
        )}

        {view === "phrase-upgrades" && (
          <PhraseUpgradesStage
            accentId={config.accentId}
            onSelectAccent={handleSelectAccent}
            speechSpeed={speechSpeed}
            onChangeSpeechSpeed={handleSelectSpeechSpeed}
            nativeLanguage={resolveNativeLanguage(config)}
            savedPhrases={savedPhrases}
            onBack={handleBackFromSubView}
            onPracticeComplete={() =>
              rewardPractice("drill", 30, "Native Upgrades Practiced!")
            }
            onTogglePhrasebookItem={handleTogglePhrasebookItem}
            onOpenPhrasebook={() => setShowPhrasebook(true)}
          />
        )}

        {view === "offline-interview" && (
          <OfflineInterviewStage
            initialTrackId={
              config.mode === "interview" ? config.scenarioId : "general-hr"
            }
            accentId={config.accentId}
            onSelectAccent={handleSelectAccent}
            speechSpeed={speechSpeed}
            isOnline={isOnline}
            apiConfigured={apiConfigured}
            onBack={handleBackFromSubView}
            onPracticeComplete={() =>
              rewardPractice("speak", 60, "Interview Practice Done!")
            }
          />
        )}

        {view === "shadowing" && (
          <ShadowingStage
            accentId={config.accentId}
            onSelectAccent={handleSelectAccent}
            speechSpeed={speechSpeed}
            onChangeSpeechSpeed={handleSelectSpeechSpeed}
            nativeLanguage={resolveNativeLanguage(config)}
            savedPhrases={savedPhrases}
            onBack={handleBackFromSubView}
            onPracticeComplete={() =>
              rewardPractice("drill", 30, "Dialogue Practiced!")
            }
            onTogglePhrasebookItem={handleTogglePhrasebookItem}
            onOpenPhrasebook={() => setShowPhrasebook(true)}
          />
        )}

        {view === "sound-drills" && (
          <SoundDrillsStage
            accentId={config.accentId}
            onSelectAccent={handleSelectAccent}
            speechSpeed={speechSpeed}
            onChangeSpeechSpeed={handleSelectSpeechSpeed}
            nativeLanguage={resolveNativeLanguage(config)}
            apiConfigured={apiConfigured}
            isOnline={isOnline}
            savedPhrases={savedPhrases}
            onBack={handleBackFromSubView}
            onPracticeComplete={() =>
              rewardPractice("drill", 30, "Sound Drill Complete!")
            }
            onTogglePhrasebookItem={handleTogglePhrasebookItem}
            onOpenPhrasebook={() => setShowPhrasebook(true)}
          />
        )}

        {view === "teleprompter" && (
          <TeleprompterStage
            nativeLanguage={resolveNativeLanguage(config)}
            onChangeNativeLanguage={handleSelectNativeLanguage}
            apiConfigured={apiConfigured}
            isOnline={isOnline}
            streakDays={streak.currentStreak}
            onBack={handleBackFromSubView}
            onPracticeComplete={() =>
              rewardPractice("speak", 60, "Teleprompter Take Done!")
            }
            onSaveTake={handleSaveTeleprompterTake}
          />
        )}

        {view === "call" && (
          <CallStage
            config={config}
            status={live.status}
            isMuted={live.isMuted}
            isModelSpeaking={live.isModelSpeaking}
            userVolume={live.userVolume}
            transcript={live.transcript}
            elapsedSeconds={live.elapsedSeconds}
            resolvedVoice={live.resolvedVoice}
            resolvedModel={live.resolvedModel}
            duplexFallback={live.duplexFallback}
            onSetMuted={live.setMuted}
            onToggleMute={live.toggleMute}
            onSendQuickPrompt={live.sendQuickPrompt}
            onEndCall={handleEndCall}
          />
        )}

        {view === "feedback" && (
          <FeedbackCard
            config={feedbackConfig}
            durationSeconds={activeDuration}
            transcript={activeTranscript}
            feedback={activeFeedback}
            teleprompterMeta={activeTeleprompterMeta}
            loading={feedbackLoading}
            error={feedbackError}
            isSample={feedbackIsSample}
            streakDays={streak.currentStreak}
            userAudioUrl={activeUserAudioUrl}
            speechSpeed={speechSpeed}
            isOnline={isOnline}
            apiConfigured={apiConfigured}
            savedPhrases={savedPhrases}
            onTogglePhrasebookItem={handleTogglePhrasebookItem}
            onOpenSupport={() => setShowSupportModal(true)}
            onPracticeAgain={() => {
              if (activeTeleprompterMeta) {
                setView("teleprompter");
                return;
              }
              setConfig(feedbackConfig);
              replaceUserAudioUrl(null);
              setView("setup");
              const practicePhrases = getPracticePhrases();
              setTimeout(() => {
                void live.startSession({
                  ...feedbackConfig,
                  practicePhrases:
                    practicePhrases.length > 0 ? practicePhrases : undefined,
                });
                setView("call");
              }, 0);
            }}
            onBackToSetup={() => {
              live.resetError();
              setView("setup");
            }}
          />
        )}
      </main>

      {/* Subtle Legal Disclaimer Footer */}
      {view !== "call" && (
        <footer className="mx-auto max-w-5xl border-t border-[#E6E0D3] px-4 py-6 text-center text-xs text-slate-500 dark:border-[#1A2640] dark:text-slate-400 sm:px-6">
          <p>
            AI speaking practice only — not real HR, medical, financial, or
            legal advice. Never share real passwords or sensitive personal info.
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-semibold">
            <button
              type="button"
              onClick={() => setShowSupportModal(true)}
              className="inline-flex items-center gap-1 text-[#0B1324] hover:text-[#8C6B23] hover:underline dark:text-[#D8BE82]"
            >
              <Heart className="h-3.5 w-3.5 text-[#8C6B23] dark:text-[#D8BE82]" />
              Support the Creator
            </button>
            <a
              href={SUPPORT_CONFIG.androidApkUrl}
              download="Talk2Me.apk"
              className="inline-flex items-center gap-1 hover:text-[#8C6B23] hover:underline dark:hover:text-[#D8BE82]"
            >
              <Smartphone className="h-3.5 w-3.5 text-[#8C6B23] dark:text-[#D8BE82]" />
              Android APK
            </a>
            <button
              type="button"
              onClick={() => {
                setView("setup");
                setTimeout(() => {
                  document
                    .getElementById("feedback-section")
                    ?.scrollIntoView({ behavior: "smooth" });
                }, 60);
              }}
              className="hover:text-[#8C6B23] hover:underline dark:hover:text-[#D8BE82]"
            >
              Send Feedback
            </button>
            <Link
              href="/terms"
              className="hover:text-[#8C6B23] hover:underline dark:hover:text-[#D8BE82]"
            >
              Terms of Use
            </Link>
            <Link
              href="/privacy"
              className="hover:text-[#8C6B23] hover:underline dark:hover:text-[#D8BE82]"
            >
              Privacy Policy
            </Link>
            <button
              type="button"
              onClick={() => {
                setPendingAction(null);
                setShowConsentModal(true);
              }}
              className="hover:text-[#8C6B23] hover:underline dark:hover:text-[#D8BE82]"
            >
              AI Safety Notice
            </button>
          </div>
        </footer>
      )}

      {/* First-Time Welcome Setup Modal */}
      {showOnboarding && (
        <OnboardingModal
          initialAccentId={config.accentId}
          initialLanguage={resolveNativeLanguage(config)}
          onComplete={handleCompleteOnboarding}
          onSkip={handleSkipOnboarding}
        />
      )}

      {/* Daily 2-Min Offline Warm-Up Modal */}
      {showWarmupModal && (
        <DailyWarmupModal
          accentId={config.accentId}
          speechSpeed={speechSpeed}
          nativeLanguage={resolveNativeLanguage(config)}
          savedPhrases={savedPhrases}
          alreadyDoneToday={warmupDoneToday}
          onTogglePhrasebookItem={handleTogglePhrasebookItem}
          onComplete={() => {
            setWarmupDoneToday(true);
            rewardPractice("warmup", 25, "Warm-Up Complete!");
          }}
          onClose={() => setShowWarmupModal(false)}
        />
      )}

      {/* Buy Me a Coffee Support Modal */}
      {showSupportModal && (
        <SupportModal onClose={() => setShowSupportModal(false)} />
      )}

      {/* One-Time Consent & Safety Modal */}
      {showConsentModal && (
        <ConsentModal
          onAccept={handleAcceptConsent}
          onCancel={() => {
            setPendingAction(null);
            setShowConsentModal(false);
          }}
        />
      )}

      {/* My Phrasebook Drawer */}
      {showPhrasebook && (
        <PhrasebookDrawer
          items={phrasebook}
          accentId={config.accentId}
          onSelectAccent={handleSelectAccent}
          speechSpeed={speechSpeed}
          apiConfigured={apiConfigured}
          isOnline={isOnline}
          onToggleMastered={(id) => {
            setPhrasebook((prev) => {
              const next = prev.map((item) =>
                item.id === id ? { ...item, mastered: !item.mastered } : item
              );
              savePhrasebook(next);
              return next;
            });
          }}
          onDelete={(id) => {
            setPhrasebook((prev) => {
              const next = prev.filter((item) => item.id !== id);
              savePhrasebook(next);
              return next;
            });
          }}
          onAddManual={(phrase, note) => {
            const next = addItemsToPhrasebook([
              {
                kind: "word",
                phrase,
                note,
                sourceTitle: "Added by you",
              },
            ]);
            setPhrasebook(next);
          }}
          onClose={() => setShowPhrasebook(false)}
        />
      )}

      {/* Saved History & Progress Drawer */}
      {showHistory && (
        <HistoryList
          accentId={config.accentId}
          sessions={sessions}
          streak={streak}
          xpData={xpData}
          completedProgramDays={completedProgramDays}
          phrasebookCount={phrasebook.length}
          warmupDoneToday={warmupDoneToday}
          onImportSuccess={reloadLocalData}
          onSelect={handleSelectHistory}
          onClearAll={() => persistSessions([])}
          onClose={() => setShowHistory(false)}
        />
      )}

      {/* Helpful Tips Modal */}
      {showLimits && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050914]/55 p-4 backdrop-blur-sm dark:bg-black/75">
          <div className="glass-card animate-modal-in w-full max-w-md space-y-4 rounded-3xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                  Quick Speaking Tips
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Get the most out of your practice sessions
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLimits(false)}
                className="rounded-xl p-1.5 text-slate-500 transition hover:bg-[#F2EFE7] hover:text-[#0B1324] dark:text-slate-400 dark:hover:bg-[#121D35] dark:hover:text-[#F4F2EC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              <div className="rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-3.5 dark:border-[#1A2640] dark:bg-[#080F1E]">
                <p className="font-bold text-[#0B1324] dark:text-[#F4F2EC]">
                  Speak out loud, don&apos;t worry about mistakes
                </p>
                <p className="mt-1 text-slate-600 dark:text-slate-400">
                  We keep the conversation flowing naturally and share helpful
                  feedback once you finish. Best session length is 3–5 minutes
                  (up to 10 minutes max per live call).
                </p>
              </div>
              <div className="rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-3.5 dark:border-[#1A2640] dark:bg-[#080F1E]">
                <p className="font-bold text-[#0B1324] dark:text-[#F4F2EC]">
                  Use headphones in noisy places
                </p>
                <p className="mt-1 text-slate-600 dark:text-slate-400">
                  Background fan or street noise can interrupt the mic while you
                  are speaking.
                </p>
              </div>
              <div className="rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-3.5 dark:border-[#1A2640] dark:bg-[#080F1E]">
                <p className="font-bold text-[#0B1324] dark:text-[#F4F2EC]">
                  Internet connection needed
                </p>
                <p className="mt-1 text-slate-600 dark:text-slate-400">
                  Live voice calls need Wi-Fi or mobile data. Teleprompter,
                  Phrasebook, and Offline Interviews work without internet.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowLimits(false)}
              className="gold-shimmer w-full rounded-xl bg-[#0B162C] py-2.5 text-sm font-bold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
