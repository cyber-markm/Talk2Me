"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Ear,
  Flame,
  Globe2,
  MessageSquareQuote,
  RotateCcw,
  Trophy,
  Volume2,
  XCircle,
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
import { PHRASE_UPGRADES, type PhraseUpgradeCard } from "@/lib/phrase-upgrades";
import { SOUND_DRILL_DECKS } from "@/lib/sound-drills";
import { playSuccessChime, playTapChime } from "@/lib/sound-fx";
import type { AccentId, NativeLanguageId, PhrasebookItem } from "@/lib/types";

type QuizMode = "ear" | "swap";

interface EarQuestion {
  deckId: string;
  deckTitle: string;
  targetWord: string;
  otherWord: string;
  choices: [string, string];
  contrastHint: string;
  mouthCue: string;
  bisayaTip: string;
  tagalogTip: string;
}

interface SwapQuestion {
  card: PhraseUpgradeCard;
  choices: string[];
}

interface QuizGameStageProps {
  accentId: AccentId;
  speechSpeed: "normal" | "slow";
  onChangeSpeechSpeed: (speed: "normal" | "slow") => void;
  nativeLanguage: NativeLanguageId;
  savedPhrases: string[];
  onBack: () => void;
  onFinishRound: (score: number, total: number, modeLabel: string) => void;
  onTogglePhrasebookItem: (
    item: Omit<PhrasebookItem, "id" | "createdAt" | "mastered">
  ) => boolean;
  onOpenPhrasebook: () => void;
}

const ROUND_SIZE = 8;

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildEarQuestions(accentId: AccentId): EarQuestion[] {
  const pool: EarQuestion[] = [];
  for (const deck of SOUND_DRILL_DECKS) {
    for (const pair of deck.pairs) {
      const leftUrl = getOfflineDrillWordUrl(accentId, deck.id, pair.left).url;
      const rightUrl = getOfflineDrillWordUrl(accentId, deck.id, pair.right).url;
      if (!leftUrl || !rightUrl) continue;
      const pickLeft = Math.random() < 0.5;
      const targetWord = pickLeft ? pair.left : pair.right;
      const otherWord = pickLeft ? pair.right : pair.left;
      const choices: [string, string] =
        Math.random() < 0.5 ? [pair.left, pair.right] : [pair.right, pair.left];
      pool.push({
        deckId: deck.id,
        deckTitle: deck.title,
        targetWord,
        otherWord,
        choices,
        contrastHint: pair.contrastHint,
        mouthCue: deck.mouthCue,
        bisayaTip: deck.bisayaTip,
        tagalogTip: deck.tagalogTip,
      });
    }
  }
  return shuffle(pool).slice(0, ROUND_SIZE);
}

function buildSwapQuestions(accentId: AccentId): SwapQuestion[] {
  const available = PHRASE_UPGRADES.filter((c) =>
    Boolean(getOfflineUpgradeAudio(accentId, c.id).url)
  );
  const selected = shuffle(available).slice(0, ROUND_SIZE);
  return selected.map((card) => {
    const sameCat = available.filter(
      (c) => c.id !== card.id && c.category === card.category
    );
    const otherCat = available.filter(
      (c) => c.id !== card.id && c.category !== card.category
    );
    const distractors = shuffle([...shuffle(sameCat).slice(0, 2), ...otherCat])
      .filter((c) => c.sayThis !== card.sayThis)
      .slice(0, 2)
      .map((c) => c.sayThis);
    return {
      card,
      choices: shuffle([card.sayThis, ...distractors]),
    };
  });
}

function getComboLabel(combo: number): string | null {
  if (combo >= 5) return "5x Combo!";
  if (combo >= 3) return "3x Combo!";
  if (combo >= 2) return "2x Streak";
  return null;
}

export function QuizGameStage({
  accentId,
  speechSpeed,
  onChangeSpeechSpeed,
  nativeLanguage,
  savedPhrases,
  onBack,
  onFinishRound,
  onTogglePhrasebookItem,
  onOpenPhrasebook,
}: QuizGameStageProps) {
  const accent = getAccentById(accentId);
  const [mode, setMode] = useState<QuizMode>("ear");
  const [earQuestions, setEarQuestions] = useState<EarQuestion[]>(() =>
    buildEarQuestions(accentId)
  );
  const [swapQuestions, setSwapQuestions] = useState<SwapQuestion[]>(() =>
    buildSwapQuestions(accentId)
  );
  const [qIndex, setQIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [finished, setFinished] = useState(false);
  const [playingKey, setPlayingKey] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const seqRef = useRef(0);
  const rewardFiredRef = useRef(false);

  const getAudio = () => {
    if (!audioRef.current) {
      const el = new Audio();
      el.preload = "auto";
      el.setAttribute("playsinline", "");
      audioRef.current = el;
    }
    return audioRef.current;
  };

  const stopAudio = useCallback(() => {
    seqRef.current += 1;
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
    setPlayingKey(null);
  }, []);

  useEffect(() => {
    return () => {
      seqRef.current += 1;
      const el = audioRef.current;
      if (el) {
        el.onended = null;
        el.onerror = null;
        el.pause();
        el.removeAttribute("src");
        audioRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const playClip = useCallback(
    (
      key: string,
      url: string | undefined,
      fallbackText: string,
      rate = 1
    ) => {
      stopAudio();
      const seq = seqRef.current;
      const playSpeechFallback = () => {
        if (seq !== seqRef.current) return;
        if (typeof window === "undefined" || !("speechSynthesis" in window)) {
          setPlayingKey(null);
          return;
        }
        try {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(fallbackText);
          u.lang = accent.languageCode;
          u.rate = rate;
          u.onend = () => {
            if (seq === seqRef.current) setPlayingKey(null);
          };
          u.onerror = () => {
            if (seq === seqRef.current) setPlayingKey(null);
          };
          setPlayingKey(key);
          window.speechSynthesis.speak(u);
        } catch {
          if (seq === seqRef.current) setPlayingKey(null);
        }
      };

      if (!url) {
        playSpeechFallback();
        return;
      }

      const el = getAudio();
      el.onended = () => {
        if (seq === seqRef.current) setPlayingKey(null);
      };
      el.onerror = () => {
        if (seq === seqRef.current) playSpeechFallback();
      };
      setPlayingKey(key);
      void resolveCachedAudioUrl(url, 4000).then((resolved) => {
        if (seq !== seqRef.current) return;
        if (!resolved) {
          playSpeechFallback();
          return;
        }
        void playElementUrl(el, resolved, rate).catch(() => {
          if (seq === seqRef.current) playSpeechFallback();
        });
      });
    },
    [stopAudio, accent.languageCode]
  );

  const resetRound = useCallback(
    (nextMode: QuizMode) => {
      stopAudio();
      setMode(nextMode);
      if (nextMode === "ear") {
        setEarQuestions(buildEarQuestions(accentId));
      } else {
        setSwapQuestions(buildSwapQuestions(accentId));
      }
      setQIndex(0);
      setSelectedAnswer(null);
      setScore(0);
      setCombo(0);
      setMaxCombo(0);
      setFinished(false);
      rewardFiredRef.current = false;
    },
    [stopAudio, accentId]
  );

  const total =
    mode === "ear" ? earQuestions.length : swapQuestions.length;
  const activeEar = mode === "ear" ? earQuestions[qIndex] : undefined;
  const activeSwap = mode === "swap" ? swapQuestions[qIndex] : undefined;
  const correctAnswer =
    mode === "ear" ? activeEar?.targetWord : activeSwap?.card.sayThis;

  useEffect(() => {
    if (finished) return;
    if (mode === "ear" && activeEar) {
      prefetchAudioUrl(
        getOfflineDrillWordUrl(accentId, activeEar.deckId, activeEar.choices[0]).url
      );
      prefetchAudioUrl(
        getOfflineDrillWordUrl(accentId, activeEar.deckId, activeEar.choices[1]).url
      );
      const nextEar = earQuestions[qIndex + 1];
      if (nextEar) {
        prefetchAudioUrl(
          getOfflineDrillWordUrl(accentId, nextEar.deckId, nextEar.targetWord).url
        );
      }
    } else if (mode === "swap" && activeSwap) {
      prefetchAudioUrl(getOfflineUpgradeAudio(accentId, activeSwap.card.id).url);
      const nextSwap = swapQuestions[qIndex + 1];
      if (nextSwap) {
        prefetchAudioUrl(getOfflineUpgradeAudio(accentId, nextSwap.card.id).url);
      }
    }
  }, [finished, mode, accentId, activeEar, activeSwap, earQuestions, swapQuestions, qIndex]);

  const handleListenEar = () => {
    if (!activeEar) return;
    const url = getOfflineDrillWordUrl(
      accentId,
      activeEar.deckId,
      activeEar.targetWord
    ).url;
    playClip(
      "ear-target",
      url,
      activeEar.targetWord,
      speechSpeed === "slow" ? 0.78 : 1
    );
  };

  const handleAnswer = (choice: string) => {
    if (selectedAnswer !== null || !correctAnswer) return;
    setSelectedAnswer(choice);
    const isRight = choice === correctAnswer;

    if (isRight) {
      playSuccessChime();
      setScore((s) => s + 1);
      setCombo((c) => {
        const next = c + 1;
        setMaxCombo((m) => Math.max(m, next));
        return next;
      });
    } else {
      playTapChime();
      setCombo(0);
    }

    if (mode === "swap" && activeSwap) {
      const url = getOfflineUpgradeAudio(accentId, activeSwap.card.id).url;
      playClip(
        `swap-${activeSwap.card.id}`,
        url,
        activeSwap.card.sayThis,
        speechSpeed === "slow" ? 0.85 : 1
      );
    }
  };

  const handleNext = () => {
    stopAudio();
    playTapChime();
    if (qIndex + 1 >= total) {
      setFinished(true);
      if (!rewardFiredRef.current) {
        rewardFiredRef.current = true;
        onFinishRound(
          score,
          total,
          mode === "ear" ? "Ear Trainer Quiz" : "Native Swap Quiz"
        );
      }
      return;
    }
    const nextIdx = qIndex + 1;
    setQIndex(nextIdx);
    setSelectedAnswer(null);

    if (mode === "ear") {
      const nextQ = earQuestions[nextIdx];
      if (nextQ) {
        const url = getOfflineDrillWordUrl(
          accentId,
          nextQ.deckId,
          nextQ.targetWord
        ).url;
        playClip(
          "ear-target",
          url,
          nextQ.targetWord,
          speechSpeed === "slow" ? 0.78 : 1
        );
      }
    }
  };

  const comboLabel = getComboLabel(combo);
  const progressPct = finished
    ? 100
    : Math.round(((qIndex + (selectedAnswer ? 1 : 0)) / Math.max(1, total)) * 100);

  const isSwapSaved = activeSwap
    ? savedPhrases.includes(activeSwap.card.sayThis.trim().toLowerCase())
    : false;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 pb-12">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            stopAudio();
            playTapChime();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2DCD0] bg-white px-3 py-2 text-xs font-bold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/55"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-[#DEC994] bg-[#FBF6E8] px-2.5 py-1 text-[11px] font-bold text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#14223E] dark:text-[#E2CB92]">
            <Globe2 className="h-3 w-3" />
            {accent.regionBadge} · {accent.shortLabel}
          </span>
          <div className="inline-flex rounded-xl border border-[#E2DCD0] bg-[#F2EFE7] p-0.5 dark:border-[#1E2B45] dark:bg-[#0C1426]">
            {(["normal", "slow"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  playTapChime();
                  onChangeSpeechSpeed(s);
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  speechSpeed === s
                    ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#162544] dark:text-[#D8BE82]"
                    : "text-slate-600 hover:text-[#0B1324] dark:text-slate-400 dark:hover:text-[#F4F2EC]"
                }`}
              >
                {s === "normal" ? "Normal" : "Slow"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            playTapChime();
            resetRound("ear");
          }}
          className={`glass-card card-tactile flex items-center gap-3 rounded-2xl p-3.5 text-left ${
            mode === "ear" ? "card-selected" : ""
          }`}
        >
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              mode === "ear"
                ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#162544] dark:text-[#D8BE82] dark:ring-1 dark:ring-[#C9A962]/35"
                : "bg-[#F2EFE7] text-[#0B1324] dark:bg-[#121D35] dark:text-slate-300"
            }`}
          >
            <Ear className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
              Ear Trainer
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              Which word did you hear?
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            playTapChime();
            resetRound("swap");
          }}
          className={`glass-card card-tactile flex items-center gap-3 rounded-2xl p-3.5 text-left ${
            mode === "swap" ? "card-selected" : ""
          }`}
        >
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              mode === "swap"
                ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#162544] dark:text-[#D8BE82] dark:ring-1 dark:ring-[#C9A962]/35"
                : "bg-[#F2EFE7] text-[#0B1324] dark:bg-[#121D35] dark:text-slate-300"
            }`}
          >
            <MessageSquareQuote className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
              Native Swap
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              Pick the natural phrase
            </p>
          </div>
        </button>
      </div>

      {/* Live Progress Strip */}
      {!finished && (
        <div className="glass-card space-y-2.5 rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
            <span className="tabular-nums text-[#0B1324] dark:text-[#F4F2EC]">
              Question {qIndex + 1} / {total}
            </span>
            <div className="flex items-center gap-2">
              {comboLabel && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#E87A3E]/35 bg-[#E87A3E]/12 px-2.5 py-0.5 text-[11px] font-extrabold text-[#C85A1F] dark:text-[#F5A06E]">
                  <Flame className="h-3 w-3" />
                  {comboLabel}
                </span>
              )}
              <span className="tabular-nums text-[#8C6B23] dark:text-[#D8BE82]">
                Score: {score}
              </span>
            </div>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#E6E0D3] bg-[#F2EFE7] dark:border-[#1E2B45] dark:bg-[#080F1E]">
            <div
              className="h-full w-full origin-left rounded-full bg-[#C29F52] transition-transform duration-300 ease-out dark:bg-[#D8BE82]"
              style={{
                transform: `scaleX(${Math.max(0.04, Math.min(1, progressPct / 100))})`,
              }}
            />
          </div>
        </div>
      )}

      {/* Finished Summary */}
      {finished ? (
        <div className="glass-card card-tactile space-y-5 rounded-3xl p-6 text-center sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0B162C] text-[#D8BE82] ring-2 ring-[#C9A962]/45 dark:bg-[#D8BE82] dark:text-[#060B17]">
            <Trophy className="h-8 w-8" />
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
              {mode === "ear" ? "Ear Trainer Complete" : "Native Swap Complete"}
            </p>
            <h2 className="text-3xl font-extrabold tabular-nums text-[#0B1324] dark:text-[#F4F2EC]">
              {score} / {total} Correct
            </h2>
            <p className="mx-auto max-w-md text-sm text-slate-600 dark:text-slate-300">
              {score >= 7
                ? "Awesome ear! Your listening reflex and natural phrasing are getting razor sharp."
                : score >= 5
                  ? "Solid round! Replay once more to lock in the trickier pairs and beat your combo."
                  : "Great warm-up! Every tap trains your ear — replay and use Slow speed whenever you like."}
            </p>
          </div>

          <div className="mx-auto grid max-w-sm grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-3 dark:border-[#1E2B45] dark:bg-[#080F1E]">
              <p className="text-lg font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                {Math.round((score / Math.max(1, total)) * 100)}%
              </p>
              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                Accuracy
              </p>
            </div>
            <div className="rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-3 dark:border-[#1E2B45] dark:bg-[#080F1E]">
              <p className="text-lg font-extrabold text-[#C85A1F] dark:text-[#F5A06E]">
                {maxCombo}x
              </p>
              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                Best Combo
              </p>
            </div>
            <div className="rounded-2xl border border-[#DEC994] bg-[#FBF6E8] p-3 dark:border-[#C9A962]/35 dark:bg-[#101B33]">
              <p className="text-lg font-extrabold text-[#7A5B1A] dark:text-[#E2CB92]">
                +40
              </p>
              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                XP Earned
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => {
                playTapChime();
                resetRound(mode);
              }}
              className="btn-3d-gold inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm font-extrabold"
            >
              <RotateCcw className="h-4 w-4" />
              Play Again
            </button>
            <button
              type="button"
              onClick={() => {
                playTapChime();
                resetRound(mode === "ear" ? "swap" : "ear");
              }}
              className="btn-3d-navy inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm font-extrabold"
            >
              Try {mode === "ear" ? "Native Swap Quiz" : "Ear Trainer"}
            </button>
          </div>
        </div>
      ) : mode === "ear" && activeEar ? (
        /* Ear Trainer Question Card */
        <div className="glass-card card-tactile space-y-5 rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full border border-[#DEC994] bg-[#FBF6E8] px-3 py-1 text-[11px] font-extrabold text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#14223E] dark:text-[#E2CB92]">
              {activeEar.deckTitle}
            </span>
          </div>

          <div className="space-y-3 text-center">
            <h2 className="text-xl font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
              Which word did you hear?
            </h2>
            <button
              type="button"
              onClick={handleListenEar}
              className="btn-3d-navy mx-auto inline-flex items-center justify-center gap-2.5 rounded-2xl px-7 py-4 text-sm font-extrabold"
            >
              <Volume2
                className={`h-5 w-5 text-[#D8BE82] ${
                  playingKey === "ear-target" ? "animate-gentle-pulse" : ""
                }`}
              />
              {playingKey === "ear-target" ? "Playing..." : "Tap to Listen"}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {activeEar.choices.map((word) => {
              const answered = selectedAnswer !== null;
              const isSelected = selectedAnswer === word;
              const isCorrect = word === activeEar.targetWord;
              let styleClass =
                "border-[#E2DCD0] bg-white text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/55";
              if (answered && isCorrect) {
                styleClass =
                  "border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-100";
              } else if (answered && isSelected && !isCorrect) {
                styleClass =
                  "border-rose-400 bg-rose-50 text-rose-900 dark:border-rose-500/60 dark:bg-rose-950/40 dark:text-rose-100";
              }

              return (
                <button
                  key={word}
                  type="button"
                  onClick={() => {
                    if (!answered) {
                      handleAnswer(word);
                    } else {
                      const url = getOfflineDrillWordUrl(
                        accentId,
                        activeEar.deckId,
                        word
                      ).url;
                      playClip(
                        `compare-${word}`,
                        url,
                        word,
                        speechSpeed === "slow" ? 0.78 : 1
                      );
                    }
                  }}
                  className={`btn-3d-surface flex items-center justify-between gap-3 rounded-2xl border-2 px-5 py-4 text-left ${styleClass}`}
                >
                  <span className="text-lg font-extrabold capitalize">
                    {word}
                  </span>
                  {answered ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                      <Volume2 className="h-4 w-4 opacity-75" />
                      {isCorrect ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-300" />
                      ) : isSelected ? (
                        <XCircle className="h-5 w-5 text-rose-600 dark:text-rose-300" />
                      ) : null}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {selectedAnswer !== null && (
            <div className="space-y-3 rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1E2B45] dark:bg-[#080F1E]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  className={`text-sm font-extrabold ${
                    selectedAnswer === activeEar.targetWord
                      ? "text-emerald-700 dark:text-emerald-300"
                      : "text-rose-700 dark:text-rose-300"
                  }`}
                >
                  {selectedAnswer === activeEar.targetWord
                    ? `Spot on! You heard "${activeEar.targetWord}".`
                    : `Close! That clip was "${activeEar.targetWord}".`}
                </p>
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Tap either word above to compare
                </span>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <strong>Contrast:</strong> {activeEar.contrastHint}.{" "}
                {activeEar.mouthCue}
              </p>
              <p className="text-xs leading-relaxed text-[#7A5B1A] dark:text-[#E2CB92]">
                <strong>
                  {nativeLanguage === "bisaya" ? "Bisaya Tip:" : "Tagalog Tip:"}
                </strong>{" "}
                {nativeLanguage === "bisaya"
                  ? activeEar.bisayaTip
                  : activeEar.tagalogTip}
              </p>
              <button
                type="button"
                onClick={handleNext}
                className="btn-3d-gold inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold"
              >
                {qIndex + 1 >= total ? "See Results" : "Next Word"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      ) : activeSwap ? (
        /* Native Swap Question Card */
        <div className="glass-card card-tactile space-y-5 rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full border border-[#DEC994] bg-[#FBF6E8] px-3 py-1 text-[11px] font-extrabold text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#14223E] dark:text-[#E2CB92]">
              {activeSwap.card.category}
            </span>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Pick the most natural global phrase
            </span>
          </div>

          <div className="rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 text-center dark:border-[#1E2B45] dark:bg-[#080F1E]">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Instead of saying
            </p>
            <p className="mt-1 text-lg font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
              &ldquo;{activeSwap.card.insteadOf}&rdquo;
            </p>
          </div>

          <div className="space-y-2.5">
            {activeSwap.choices.map((choice) => {
              const answered = selectedAnswer !== null;
              const isSelected = selectedAnswer === choice;
              const isCorrect = choice === activeSwap.card.sayThis;
              let styleClass =
                "border-[#E2DCD0] bg-white text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/55";
              if (answered && isCorrect) {
                styleClass =
                  "border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-100";
              } else if (answered && isSelected && !isCorrect) {
                styleClass =
                  "border-rose-400 bg-rose-50 text-rose-900 dark:border-rose-500/60 dark:bg-rose-950/40 dark:text-rose-100";
              }

              return (
                <button
                  key={choice}
                  type="button"
                  disabled={answered}
                  onClick={() => handleAnswer(choice)}
                  className={`btn-3d-surface flex w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3.5 text-left text-sm font-bold disabled:cursor-default ${styleClass}`}
                >
                  <span>&ldquo;{choice}&rdquo;</span>
                  {answered && isCorrect && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-300" />
                  )}
                  {answered && isSelected && !isCorrect && (
                    <XCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-300" />
                  )}
                </button>
              );
            })}
          </div>

          {selectedAnswer !== null && (
            <div className="space-y-3 rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1E2B45] dark:bg-[#080F1E]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  className={`text-sm font-extrabold ${
                    selectedAnswer === activeSwap.card.sayThis
                      ? "text-emerald-700 dark:text-emerald-300"
                      : "text-rose-700 dark:text-rose-300"
                  }`}
                >
                  {selectedAnswer === activeSwap.card.sayThis
                    ? "Natural choice! Hear how smooth it sounds."
                    : "Here's the natural phrase to remember:"}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const url = getOfflineUpgradeAudio(
                        accentId,
                        activeSwap.card.id
                      ).url;
                      playClip(
                        `swap-${activeSwap.card.id}`,
                        url,
                        activeSwap.card.sayThis,
                        speechSpeed === "slow" ? 0.85 : 1
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#E2DCD0] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#D8BE82]"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    Replay
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTogglePhrasebookItem({
                        kind: "upgrade",
                        original: activeSwap.card.insteadOf,
                        phrase: activeSwap.card.sayThis,
                        note: activeSwap.card.why,
                        sourceTitle: "Native Swap Quiz",
                      });
                    }}
                    className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                      isSwapSaved
                        ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200"
                        : "border-[#E2DCD0] bg-white text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC]"
                    }`}
                  >
                    {isSwapSaved ? (
                      <BookmarkCheck className="h-3.5 w-3.5" />
                    ) : (
                      <Bookmark className="h-3.5 w-3.5" />
                    )}
                    {isSwapSaved ? "Saved" : "Save"}
                  </button>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {activeSwap.card.why}
              </p>
              <p className="text-xs leading-relaxed text-[#7A5B1A] dark:text-[#E2CB92]">
                <strong>
                  {nativeLanguage === "bisaya" ? "Bisaya Tip:" : "Tagalog Tip:"}
                </strong>{" "}
                {nativeLanguage === "bisaya"
                  ? activeSwap.card.bisayaTip
                  : activeSwap.card.tagalogTip}
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleNext}
                  className="btn-3d-gold inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold"
                >
                  {qIndex + 1 >= total ? "See Results" : "Next Phrase"}
                  <ArrowRight className="h-4 w-4" />
                </button>
                {isSwapSaved && (
                  <button
                    type="button"
                    onClick={() => {
                      stopAudio();
                      onOpenPhrasebook();
                    }}
                    className="btn-3d-surface inline-flex items-center justify-center rounded-xl border border-[#E2DCD0] bg-white px-4 py-3 text-xs font-extrabold text-[#0B1324] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC]"
                  >
                    View Saved
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
