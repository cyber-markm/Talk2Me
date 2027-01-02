"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  RotateCcw,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { getAccentById } from "@/lib/accents";
import {
  getOfflineDrillWordUrl,
  getOfflineUpgradeAudio,
} from "@/lib/offline-audio-lookup";
import {
  playElementUrl,
  prefetchAudioUrl,
  resolveCachedAudioUrl,
} from "@/lib/offline-audio-player";
import { markWarmupDoneToday } from "@/lib/local-progress";
import { OFFLINE_INTERVIEW_DECKS } from "@/lib/offline-interviews";
import { PHRASE_UPGRADES } from "@/lib/phrase-upgrades";
import { SOUND_DRILL_DECKS } from "@/lib/sound-drills";
import type { AccentId, NativeLanguageId } from "@/lib/types";

interface DailyWarmupModalProps {
  accentId: AccentId;
  speechSpeed: "normal" | "slow";
  nativeLanguage: NativeLanguageId;
  savedPhrases: string[];
  alreadyDoneToday: boolean;
  onTogglePhrasebookItem: (item: {
    kind: "upgrade" | "word";
    original?: string;
    phrase: string;
    note: string;
    sourceTitle: string;
  }) => boolean;
  onComplete: () => void;
  onClose: () => void;
}

export function DailyWarmupModal({
  accentId,
  speechSpeed,
  nativeLanguage,
  savedPhrases,
  alreadyDoneToday,
  onTogglePhrasebookItem,
  onComplete,
  onClose,
}: DailyWarmupModalProps) {
  const accent = getAccentById(accentId);
  const playbackRate = speechSpeed === "slow" ? 0.8 : 1.0;
  const [checked, setChecked] = useState<[boolean, boolean, boolean]>([
    alreadyDoneToday,
    alreadyDoneToday,
    alreadyDoneToday,
  ]);
  const [done, setDone] = useState(alreadyDoneToday);
  const [playingPair, setPlayingPair] = useState(false);
  const [speakingUpgrade, setSpeakingUpgrade] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(30);
  const [timerRunning, setTimerRunning] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pairTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqRef = useRef(0);

  const { deck, pair, upgrade, interviewQ } = useMemo(() => {
    const dayIndex = Math.floor(Date.now() / 86_400_000);
    const chosenDeck = SOUND_DRILL_DECKS[dayIndex % SOUND_DRILL_DECKS.length];
    const chosenPair = chosenDeck.pairs[dayIndex % chosenDeck.pairs.length];
    const chosenUpgrade = PHRASE_UPGRADES[dayIndex % PHRASE_UPGRADES.length];
    const allQuestions = Object.values(OFFLINE_INTERVIEW_DECKS).flat();
    const chosenQ = allQuestions[dayIndex % allQuestions.length];
    return {
      deck: chosenDeck,
      pair: chosenPair,
      upgrade: chosenUpgrade,
      interviewQ: chosenQ,
    };
  }, []);

  const savedSet = new Set(savedPhrases.map((p) => p.trim().toLowerCase()));
  const isUpgradeSaved = savedSet.has(upgrade.sayThis.trim().toLowerCase());
  const tipText =
    nativeLanguage === "tagalog" ? upgrade.tagalogTip : upgrade.bisayaTip;
  const tipLabel = nativeLanguage === "tagalog" ? "Tagalog Tip" : "Bisaya Tip";

  const stopAudio = () => {
    seqRef.current += 1;
    if (pairTimerRef.current !== null) {
      clearTimeout(pairTimerRef.current);
      pairTimerRef.current = null;
    }
    const el = audioRef.current;
    if (el) {
      el.onended = null;
      el.onerror = null;
      el.pause();
      try {
        el.currentTime = 0;
      } catch {
        // ignore
      }
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setPlayingPair(false);
    setSpeakingUpgrade(false);
  };

  useEffect(() => {
    return () => {
      stopAudio();
      if (audioRef.current) {
        audioRef.current.removeAttribute("src");
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    if (timerSeconds <= 0) {
      setTimerRunning(false);
      setChecked((prev) => [prev[0], prev[1], true]);
      return;
    }
    const id = window.setTimeout(() => {
      setTimerSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [timerRunning, timerSeconds]);

  const toggleCheck = (index: 0 | 1 | 2) => {
    setChecked((prev) => {
      const next: [boolean, boolean, boolean] = [...prev];
      next[index] = !next[index];
      return next;
    });
  };

  useEffect(() => {
    prefetchAudioUrl(getOfflineDrillWordUrl(accentId, deck.id, pair.left).url);
    prefetchAudioUrl(getOfflineDrillWordUrl(accentId, deck.id, pair.right).url);
    prefetchAudioUrl(getOfflineUpgradeAudio(accentId, upgrade.id).url);
  }, [accentId, deck.id, pair.left, pair.right, upgrade.id]);

  const handlePlayPair = () => {
    if (playingPair) {
      stopAudio();
      return;
    }
    stopAudio();
    const seq = seqRef.current;
    const leftUrl = getOfflineDrillWordUrl(accentId, deck.id, pair.left).url;
    const rightUrl = getOfflineDrillWordUrl(accentId, deck.id, pair.right).url;

    const fallbackSpeak = () => {
      if (seq !== seqRef.current) return;
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setPlayingPair(false);
        return;
      }
      try {
        const u = new SpeechSynthesisUtterance(`${pair.left}. ... ${pair.right}.`);
        u.lang = accent.languageCode;
        u.rate = speechSpeed === "slow" ? 0.78 : 0.92;
        u.onend = () => {
          if (seq === seqRef.current) setPlayingPair(false);
        };
        u.onerror = () => {
          if (seq === seqRef.current) setPlayingPair(false);
        };
        setPlayingPair(true);
        window.speechSynthesis.speak(u);
      } catch {
        setPlayingPair(false);
      }
    };

    if (!leftUrl || !rightUrl) {
      fallbackSpeak();
      return;
    }

    if (!audioRef.current) {
      const el = new Audio();
      el.preload = "auto";
      el.setAttribute("playsinline", "");
      audioRef.current = el;
    }
    const el = audioRef.current;
    setPlayingPair(true);
    void Promise.all([
      resolveCachedAudioUrl(leftUrl, 4000),
      resolveCachedAudioUrl(rightUrl, 4000),
    ]).then(([leftRes, rightRes]) => {
      if (seq !== seqRef.current) return;
      if (!leftRes || !rightRes) {
        fallbackSpeak();
        return;
      }
      el.onended = () => {
        if (seq !== seqRef.current) return;
        pairTimerRef.current = setTimeout(() => {
          pairTimerRef.current = null;
          if (seq !== seqRef.current) return;
          el.onended = () => {
            if (seq === seqRef.current) setPlayingPair(false);
          };
          el.onerror = fallbackSpeak;
          void playElementUrl(el, rightRes, playbackRate).catch(fallbackSpeak);
        }, speechSpeed === "slow" ? 550 : 350);
      };
      el.onerror = fallbackSpeak;
      void playElementUrl(el, leftRes, playbackRate).catch(fallbackSpeak);
    });
  };

  const handleListenUpgrade = () => {
    if (speakingUpgrade) {
      stopAudio();
      return;
    }
    stopAudio();
    const seq = seqRef.current;

    const fallbackSpeak = () => {
      if (seq !== seqRef.current) return;
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setSpeakingUpgrade(false);
        return;
      }
      try {
        const u = new SpeechSynthesisUtterance(upgrade.sayThis);
        u.lang = accent.languageCode;
        u.rate = speechSpeed === "slow" ? 0.78 : 0.94;
        u.onend = () => {
          if (seq === seqRef.current) setSpeakingUpgrade(false);
        };
        u.onerror = () => {
          if (seq === seqRef.current) setSpeakingUpgrade(false);
        };
        setSpeakingUpgrade(true);
        window.speechSynthesis.speak(u);
      } catch {
        setSpeakingUpgrade(false);
      }
    };

    const staticUrl = getOfflineUpgradeAudio(accentId, upgrade.id).url;
    if (staticUrl) {
      if (!audioRef.current) {
        const el = new Audio();
        el.preload = "auto";
        el.setAttribute("playsinline", "");
        audioRef.current = el;
      }
      const el = audioRef.current;
      el.onended = () => {
        if (seq === seqRef.current) setSpeakingUpgrade(false);
      };
      el.onerror = fallbackSpeak;
      setSpeakingUpgrade(true);
      void resolveCachedAudioUrl(staticUrl, 4000).then((resolved) => {
        if (seq !== seqRef.current) return;
        if (!resolved) {
          fallbackSpeak();
          return;
        }
        void playElementUrl(el, resolved, playbackRate).catch(fallbackSpeak);
      });
      return;
    }

    fallbackSpeak();
  };

  const handleFinish = () => {
    stopAudio();
    setTimerRunning(false);
    markWarmupDoneToday();
    setChecked([true, true, true]);
    if (!alreadyDoneToday && !done) {
      onComplete();
    }
    setDone(true);
  };

  const completedCount = checked.filter(Boolean).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050914]/55 p-4 backdrop-blur-sm dark:bg-black/75">
      <div className="glass-card animate-modal-in flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E6E0D3] bg-[#FCFBF8] px-5 py-4 dark:border-[#1A2640] dark:bg-[#080F1E]">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
              <Flame className="h-3.5 w-3.5" />
              100% Offline · Free Forever
            </div>
            <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
              Daily 2-Minute Warm-Up
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {completedCount} of 3 quick drills checked today
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopAudio();
              onClose();
            }}
            className="shrink-0 rounded-xl p-1.5 text-slate-500 transition hover:bg-[#F2EFE7] hover:text-[#0B1324] dark:text-slate-400 dark:hover:bg-[#121D35] dark:hover:text-[#F4F2EC]"
            aria-label="Close warm-up"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-5">
          {done && (
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                Warm-up complete! Your daily speaking streak is updated on this
                device.
              </span>
            </div>
          )}

          {/* Step 1: Sound Pair */}
          <div className="space-y-2.5 rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1A2640] dark:bg-[#080F1E]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                1. Sound Pair · {deck.shortLabel}
              </span>
              <button
                type="button"
                onClick={() => toggleCheck(0)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold transition ${
                  checked[0]
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200"
                    : "border-[#E2DCD0] bg-white text-slate-600 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300"
                }`}
              >
                <Check className="h-3 w-3" />
                {checked[0] ? "Done" : "Check"}
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-base font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                  {pair.left} <span className="text-slate-400">/</span>{" "}
                  {pair.right}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {pair.contrastHint} — say both out loud 3 times
                </p>
              </div>
              <button
                type="button"
                onClick={handlePlayPair}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  playingPair
                    ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#E2CB92]"
                    : "border-[#E2DCD0] bg-white text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC]"
                }`}
              >
                {playingPair ? (
                  <Square className="h-3 w-3 fill-current text-[#8C6B23] dark:text-[#D8BE82]" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-[#8C6B23] dark:text-[#D8BE82]" />
                )}
                {playingPair ? "Stop" : "Play"}
              </button>
            </div>
          </div>

          {/* Step 2: Native Upgrade */}
          <div className="space-y-2.5 rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1A2640] dark:bg-[#080F1E]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                2. Native Upgrade
              </span>
              <button
                type="button"
                onClick={() => toggleCheck(1)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold transition ${
                  checked[1]
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200"
                    : "border-[#E2DCD0] bg-white text-slate-600 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300"
                }`}
              >
                <Check className="h-3 w-3" />
                {checked[1] ? "Done" : "Check"}
              </button>
            </div>
            <p className="text-xs text-slate-500 line-through dark:text-slate-400">
              {upgrade.insteadOf}
            </p>
            <p className="text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
              &ldquo;{upgrade.sayThis}&rdquo;
            </p>
            <p className="text-[11px] leading-relaxed text-[#6B5016] dark:text-[#E2CB92]">
              <strong>{tipLabel}:</strong> {tipText}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleListenUpgrade}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2DCD0] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC]"
              >
                {speakingUpgrade ? (
                  <Square className="h-3 w-3 fill-current text-[#8C6B23] dark:text-[#D8BE82]" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-[#8C6B23] dark:text-[#D8BE82]" />
                )}
                {speakingUpgrade ? "Stop" : "Listen"}
              </button>
              <button
                type="button"
                aria-pressed={isUpgradeSaved}
                onClick={() =>
                  onTogglePhrasebookItem({
                    kind: "upgrade",
                    original: upgrade.insteadOf,
                    phrase: upgrade.sayThis,
                    note: upgrade.why,
                    sourceTitle: "Daily Warm-Up",
                  })
                }
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  isUpgradeSaved
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:border-rose-500/40 dark:hover:bg-rose-950/40 dark:hover:text-rose-200"
                    : "border-[#E2DCD0] bg-white text-slate-700 hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300"
                }`}
              >
                {isUpgradeSaved ? (
                  <>
                    <BookmarkCheck className="h-3 w-3" />
                    Saved
                  </>
                ) : (
                  <>
                    <Bookmark className="h-3 w-3" />
                    Save
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Step 3: 30s Quick Answer */}
          <div className="space-y-2.5 rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1A2640] dark:bg-[#080F1E]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                3. 30-Second Quick Answer
              </span>
              <button
                type="button"
                onClick={() => toggleCheck(2)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold transition ${
                  checked[2]
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200"
                    : "border-[#E2DCD0] bg-white text-slate-600 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300"
                }`}
              >
                <Check className="h-3 w-3" />
                {checked[2] ? "Done" : "Check"}
              </button>
            </div>
            <p className="text-sm font-bold text-[#0B1324] dark:text-[#F4F2EC]">
              &ldquo;{interviewQ.question}&rdquo;
            </p>
            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
              Tip: {interviewQ.tip}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  if (timerRunning) {
                    setTimerRunning(false);
                  } else {
                    if (timerSeconds === 0) setTimerSeconds(30);
                    setTimerRunning(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B162C] px-3 py-1.5 text-[11px] font-bold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
              >
                <Clock className="h-3 w-3" />
                {timerRunning ? `Pause (${timerSeconds}s)` : timerSeconds === 30 ? "Start 30s" : `Resume (${timerSeconds}s)`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSeconds(30);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2DCD0] bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[#E6E0D3] bg-[#FCFBF8] px-5 py-3.5 dark:border-[#1A2640] dark:bg-[#080F1E]">
          <button
            type="button"
            onClick={() => {
              stopAudio();
              onClose();
            }}
            className="rounded-xl border border-[#E2DCD0] bg-white px-4 py-2 text-xs font-semibold text-[#0B1324] transition hover:bg-[#F2EFE7] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-200 dark:hover:bg-[#121D35]"
          >
            {done ? "Close" : "Later"}
          </button>
          {!done && (
            <button
              type="button"
              onClick={handleFinish}
              className="gold-shimmer inline-flex items-center gap-1.5 rounded-xl bg-[#0B162C] px-5 py-2 text-xs font-extrabold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Finish Warm-Up &amp; Count Streak
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
