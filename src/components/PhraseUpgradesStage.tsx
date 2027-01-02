"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Globe2,
  Mic,
  Square,
  Volume2,
  WifiOff,
} from "lucide-react";
import { getAccentById } from "@/lib/accents";
import { getOfflineUpgradeAudio } from "@/lib/offline-audio-lookup";
import {
  playElementUrl,
  prefetchAudioUrl,
  resolveCachedAudioUrl,
} from "@/lib/offline-audio-player";
import {
  PHRASE_UPGRADES,
  PHRASE_UPGRADE_CATEGORIES,
  type PhraseUpgradeCategory,
} from "@/lib/phrase-upgrades";
import { playSuccessChime } from "@/lib/sound-fx";
import {
  createSpeechCheckSession,
  isSpeechCheckSupported,
  scoreSpokenMatch,
  type SpeechCheckResult,
} from "@/lib/speech-check";
import type { AccentId, NativeLanguageId } from "@/lib/types";

interface PhraseUpgradesStageProps {
  accentId: AccentId;
  speechSpeed: "normal" | "slow";
  onChangeSpeechSpeed: (speed: "normal" | "slow") => void;
  nativeLanguage: NativeLanguageId;
  savedPhrases: string[];
  onBack: () => void;
  onPracticeComplete: () => void;
  onTogglePhrasebookItem: (item: {
    kind: "upgrade" | "word";
    original?: string;
    phrase: string;
    note: string;
    sourceTitle: string;
  }) => boolean;
  onOpenPhrasebook: () => void;
}

export function PhraseUpgradesStage({
  accentId,
  speechSpeed,
  onChangeSpeechSpeed,
  nativeLanguage,
  savedPhrases,
  onBack,
  onPracticeComplete,
  onTogglePhrasebookItem,
  onOpenPhrasebook,
}: PhraseUpgradesStageProps) {
  const accent = getAccentById(accentId);
  const [category, setCategory] = useState<PhraseUpgradeCategory>("All");
  const [cardIndex, setCardIndex] = useState(0);
  const [practicedIds, setPracticedIds] = useState<string[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [speechCheckSupported, setSpeechCheckSupported] = useState(false);
  const [isCheckingSpeech, setIsCheckingSpeech] = useState(false);
  const [speechResult, setSpeechResult] = useState<SpeechCheckResult | null>(
    null
  );
  const [speechCheckError, setSpeechCheckError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; saved: boolean } | null>(
    null
  );

  const speechCheckRef = useRef<{ stop: () => void } | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const recordedUrlRef = useRef<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const seqRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const filteredCards = useMemo(() => {
    if (category === "All") return PHRASE_UPGRADES;
    return PHRASE_UPGRADES.filter((c) => c.category === category);
  }, [category]);

  const safeIndex = Math.min(cardIndex, Math.max(0, filteredCards.length - 1));
  const activeCard = filteredCards[safeIndex] ?? PHRASE_UPGRADES[0];
  const staticUpgradeUrl = getOfflineUpgradeAudio(accentId, activeCard.id).url;
  const hasOfflineVoice = Boolean(staticUpgradeUrl);
  useEffect(() => {
    prefetchAudioUrl(staticUpgradeUrl);
    const nextCard = filteredCards[safeIndex + 1];
    if (nextCard) {
      prefetchAudioUrl(getOfflineUpgradeAudio(accentId, nextCard.id).url);
    }
  }, [accentId, staticUpgradeUrl, filteredCards, safeIndex]);
  const savedSet = new Set(savedPhrases.map((p) => p.trim().toLowerCase()));
  const isSaved = savedSet.has(activeCard.sayThis.trim().toLowerCase());
  const isPracticed = practicedIds.includes(activeCard.id);
  const tipText =
    nativeLanguage === "tagalog" ? activeCard.tagalogTip : activeCard.bisayaTip;
  const tipLabel = nativeLanguage === "tagalog" ? "Tagalog Tip" : "Bisaya Tip";

  const stopSpeech = () => {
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
    setIsSpeaking(false);
  };

  const clearRecordedUrl = () => {
    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
    }
    setRecordedUrl(null);
  };

  const stopRecording = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (ctxRef.current) {
      void ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
    setMicLevel(0);
    setIsRecording(false);
  };

  useEffect(() => {
    return () => {
      stopSpeech();
      if (audioRef.current) {
        audioRef.current.removeAttribute("src");
        audioRef.current = null;
      }
      stopRecording();
      clearRecordedUrl();
      if (toastTimerRef.current !== null) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  const handleListen = () => {
    if (isSpeaking) {
      stopSpeech();
      return;
    }
    stopRecording();
    stopSpeech();
    const seq = seqRef.current;

    const speakFallback = () => {
      if (seq !== seqRef.current) return;
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setIsSpeaking(false);
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(activeCard.sayThis);
        utterance.lang = accent.languageCode;
        utterance.rate = speechSpeed === "slow" ? 0.78 : 0.94;
        const voices = window.speechSynthesis.getVoices();
        const match =
          voices.find(
            (v) => v.lang.toLowerCase() === accent.languageCode.toLowerCase()
          ) ?? voices.find((v) => v.lang.toLowerCase().startsWith("en-"));
        if (match) utterance.voice = match;
        utterance.onend = () => {
          if (seq === seqRef.current) setIsSpeaking(false);
        };
        utterance.onerror = () => {
          if (seq === seqRef.current) setIsSpeaking(false);
        };
        setIsSpeaking(true);
        window.speechSynthesis.speak(utterance);
      } catch {
        if (seq === seqRef.current) setIsSpeaking(false);
      }
    };

    if (staticUpgradeUrl) {
      if (!audioRef.current) {
        const el = new Audio();
        el.preload = "auto";
        el.setAttribute("playsinline", "");
        audioRef.current = el;
      }
      const el = audioRef.current;
      el.onended = () => {
        if (seq === seqRef.current) setIsSpeaking(false);
      };
      el.onerror = speakFallback;
      const rate = speechSpeed === "slow" ? 0.8 : 1.0;
      setIsSpeaking(true);
      void resolveCachedAudioUrl(staticUpgradeUrl, 4000).then((resolved) => {
        if (seq !== seqRef.current) return;
        if (!resolved) {
          speakFallback();
          return;
        }
        void playElementUrl(el, resolved, rate).catch(speakFallback);
      });
      return;
    }

    speakFallback();
  };

  const startRecording = async () => {
    stopSpeech();
    setMicError(null);
    clearRecordedUrl();
    if (typeof navigator === "undefined" || !navigator.mediaDevices) {
      setMicError(
        "Microphone isn't available here — you can still practice saying the phrase out loud."
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        if (chunksRef.current.length > 0) {
          const blob = new Blob(chunksRef.current, {
            type: recorder.mimeType || "audio/webm",
          });
          const url = URL.createObjectURL(blob);
          recordedUrlRef.current = url;
          setRecordedUrl(url);
        }
      };
      recorder.start();
      setIsRecording(true);

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        const src = ctx.createMediaStreamSource(stream);
        src.connect(analyser);
        ctxRef.current = ctx;
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (!streamRef.current) return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          setMicLevel(Math.min(1, sum / data.length / 75));
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }
    } catch {
      setMicError(
        "Microphone access was denied — you can still read and repeat out loud."
      );
    }
  };

  const handleToggleSave = () => {
    const saved = onTogglePhrasebookItem({
      kind: "upgrade",
      original: activeCard.insteadOf,
      phrase: activeCard.sayThis,
      note: activeCard.why,
      sourceTitle: "Native Upgrades",
    });
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({
      message: saved ? "Saved to Phrasebook" : "Removed from Phrasebook",
      saved,
    });
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setToast(null);
    }, 2500);
  };

  const stopSpeechCheck = () => {
    if (speechCheckRef.current) {
      speechCheckRef.current.stop();
      speechCheckRef.current = null;
    }
    setIsCheckingSpeech(false);
  };

  useEffect(() => {
    setSpeechCheckSupported(isSpeechCheckSupported());
    return () => {
      stopSpeechCheck();
    };
  }, []);

  const handleCheckClarity = () => {
    if (isCheckingSpeech) {
      stopSpeechCheck();
      return;
    }
    stopSpeech();
    stopRecording();
    stopSpeechCheck();
    setSpeechResult(null);
    setSpeechCheckError(null);
    const session = createSpeechCheckSession(accent.languageCode, {
      onResult: (transcript) => {
        const res = scoreSpokenMatch(activeCard.sayThis, transcript);
        setSpeechResult(res);
        if (res.passed) playSuccessChime();
      },
      onError: (msg) => {
        setSpeechCheckError(msg);
      },
      onEnd: () => {
        speechCheckRef.current = null;
        setIsCheckingSpeech(false);
      },
    });
    if (session) {
      speechCheckRef.current = session;
      setIsCheckingSpeech(true);
    }
  };

  const handleMarkPracticedAndNext = () => {
    stopSpeech();
    stopRecording();
    stopSpeechCheck();
    setSpeechResult(null);
    setSpeechCheckError(null);
    if (!practicedIds.includes(activeCard.id)) {
      const next = [...practicedIds, activeCard.id];
      setPracticedIds(next);
      if (practicedIds.length === 0) {
        onPracticeComplete();
      }
    }
    if (safeIndex < filteredCards.length - 1) {
      clearRecordedUrl();
      setCardIndex(safeIndex + 1);
    }
  };

  const changeCategory = (next: PhraseUpgradeCategory) => {
    stopSpeech();
    stopRecording();
    stopSpeechCheck();
    setSpeechResult(null);
    setSpeechCheckError(null);
    clearRecordedUrl();
    setCategory(next);
    setCardIndex(0);
  };

  const jumpToCard = (idx: number) => {
    stopSpeech();
    stopRecording();
    stopSpeechCheck();
    setSpeechResult(null);
    setSpeechCheckError(null);
    clearRecordedUrl();
    setCardIndex(idx);
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 pb-14">
      {/* Top Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            stopSpeech();
            stopRecording();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold text-slate-600 transition hover:bg-[#EAE5D9] hover:text-[#0B1324] dark:text-slate-300 dark:hover:bg-[#121D35] dark:hover:text-[#F4F2EC]"
        >
          <ArrowLeft className="h-4 w-4" />
          All Modes
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-[#DEC994] bg-[#FBF6E8] px-2.5 py-1 text-[11px] font-bold text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#14223E] dark:text-[#E2CB92]">
            <Globe2 className="h-3 w-3" />
            {accent.regionBadge} · {accent.shortLabel}
          </span>
          <div className="inline-flex rounded-xl border border-[#E2DCD0] bg-[#F2EFE7] p-0.5 dark:border-[#1E2B45] dark:bg-[#0C1426]">
            {(["normal", "slow"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  if (mode !== speechSpeed) {
                    stopSpeech();
                    onChangeSpeechSpeed(mode);
                  }
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  speechSpeed === mode
                    ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#162544] dark:text-[#D8BE82]"
                    : "text-slate-600 hover:text-[#0B1324] dark:text-slate-400"
                }`}
              >
                {mode === "normal" ? "Normal" : "Slow"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {toast && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-4 py-2 text-xs font-bold text-[#6B5016] shadow-xs dark:border-[#C9A962]/30 dark:bg-[#101B33] dark:text-[#E2CB92]">
          <span>{toast.message}</span>
          {toast.saved && (
            <button
              type="button"
              onClick={() => {
                setToast(null);
                onOpenPhrasebook();
              }}
              className="rounded-lg bg-[#0B162C] px-2.5 py-1 text-[11px] font-bold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
            >
              View
            </button>
          )}
        </div>
      )}

      {/* Header + Category Filter */}
      <section className="glass-card space-y-4 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
              Filipino-to-Native{" "}
              <span className="text-[#8C6B23] dark:text-[#D8BE82]">
                Upgrades
              </span>
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
              Self-practice mode (no AI score) — swap common Filipino-English
              habits for natural global phrasing, works 100% offline.
            </p>
          </div>
          {practicedIds.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {practicedIds.length} / {PHRASE_UPGRADES.length} practiced
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {PHRASE_UPGRADE_CATEGORIES.map((cat) => {
            const active = category === cat;
            const count =
              cat === "All"
                ? PHRASE_UPGRADES.length
                : PHRASE_UPGRADES.filter((c) => c.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => changeCategory(cat)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? "border-[#0B162C] bg-[#0B162C] text-[#F6F3EC] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#F4F2EC]"
                    : "border-[#E6E0D3] bg-[#F9F7F2] text-slate-700 hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300 dark:hover:bg-[#121D35]"
                }`}
              >
                {cat}{" "}
                <span
                  className={`ml-0.5 text-[11px] ${
                    active ? "text-[#D8BE82]" : "text-slate-400 dark:text-slate-500"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Phrase Card */}
      <section className="glass-card space-y-5 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-[#F2EFE7] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0B162C] dark:bg-[#121D35] dark:text-slate-300">
              {activeCard.category}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Card {safeIndex + 1} of {filteredCards.length}
            </span>
          </div>

          <button
            type="button"
            aria-pressed={isSaved}
            title={
              isSaved ? "Tap to unsave from Phrasebook" : "Save to Phrasebook"
            }
            onClick={handleToggleSave}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              isSaved
                ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:border-rose-500/40 dark:hover:bg-rose-950/40 dark:hover:text-rose-200"
                : "border-[#E2DCD0] bg-white text-slate-700 hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300 dark:hover:border-[#C9A962]/60"
            }`}
          >
            {isSaved ? (
              <>
                <BookmarkCheck className="h-3.5 w-3.5" />
                Saved
              </>
            ) : (
              <>
                <Bookmark className="h-3.5 w-3.5" />
                Save to Phrasebook
              </>
            )}
          </button>
        </div>

        {/* Instead Of -> Say This */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1A2640] dark:bg-[#080F1E]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Instead of
            </span>
            <p className="mt-1.5 text-base font-semibold text-slate-500 line-through dark:text-slate-400 sm:text-lg">
              &ldquo;{activeCard.insteadOf}&rdquo;
            </p>
          </div>
          <div className="rounded-2xl border border-[#C29F52] bg-[#FBF6E8] p-4 dark:border-[#C9A962]/50 dark:bg-[#101B33]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
              Say this naturally
            </span>
            <p className="mt-1.5 text-base font-extrabold leading-snug text-[#0B1324] dark:text-[#F4F2EC] sm:text-lg">
              &ldquo;{activeCard.sayThis}&rdquo;
            </p>
          </div>
        </div>

        {/* Why + Native Tip */}
        <div className="space-y-2 rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1A2640] dark:bg-[#080F1E]">
          <p className="text-xs leading-relaxed text-[#0B1324] dark:text-[#F4F2EC] sm:text-sm">
            <strong className="text-[#8C6B23] dark:text-[#D8BE82]">Why:</strong>{" "}
            {activeCard.why}
          </p>
          <p className="border-t border-[#E6E0D3] pt-2 text-xs leading-relaxed text-[#6B5016] dark:border-[#1A2640] dark:text-[#E2CB92] sm:text-sm">
            <strong>{tipLabel}:</strong> {tipText}
          </p>
          <p className="border-t border-[#E6E0D3] pt-2 text-xs italic text-slate-600 dark:border-[#1A2640] dark:text-slate-300 sm:text-sm">
            Example: &ldquo;{activeCard.exampleInContext}&rdquo;
          </p>
        </div>

        {micError && (
          <p className="rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-3 py-2 text-xs font-medium text-[#6B5016] dark:border-[#C9A962]/30 dark:bg-[#C9A962]/10 dark:text-[#E2CB92]">
            {micError}
          </p>
        )}

        {/* Listen + Record & Compare */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleListen}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
              isSpeaking
                ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#E2CB92]"
                : "border-[#E2DCD0] bg-white text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
            }`}
          >
            {isSpeaking ? (
              <Square className="h-3.5 w-3.5 fill-current text-[#8C6B23] dark:text-[#D8BE82]" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#8C6B23] dark:text-[#D8BE82]" />
            )}
            {isSpeaking ? "Stop" : "Listen"}
          </button>

          {!isRecording ? (
            <button
              type="button"
              onClick={() => {
                stopSpeechCheck();
                void startRecording();
              }}
              className="gold-shimmer inline-flex items-center gap-2 rounded-xl bg-[#0B162C] px-5 py-2.5 text-xs font-extrabold text-[#F6F3EC] shadow-xs transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B] sm:text-sm"
            >
              <Mic className="h-4 w-4" />
              {recordedUrl ? "Record Again" : "Record & Compare"}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700 sm:text-sm"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop Recording
            </button>
          )}

          {speechCheckSupported && !isRecording && (
            <button
              type="button"
              onClick={handleCheckClarity}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
                isCheckingSpeech
                  ? "border-rose-400 bg-rose-600 text-white hover:bg-rose-700"
                  : "border-[#E2DCD0] bg-white text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
              }`}
            >
              <CheckCircle2 className="h-4 w-4 text-current" />
              {isCheckingSpeech
                ? "Listening..."
                : speechResult
                  ? "Check Again"
                  : "Check Clarity"}
            </button>
          )}

          {isRecording && (
            <div className="flex items-center gap-2 rounded-full border border-[#E6E0D3] bg-white px-3 py-1.5 dark:border-[#1E2B45] dark:bg-[#0C1426]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
              <div className="h-2 w-20 overflow-hidden rounded-full bg-[#E6E0D3] dark:bg-[#1E2B45]">
                <div
                  className="h-full w-full origin-left rounded-full bg-emerald-500 transition-transform duration-75 ease-out"
                  style={{
                    transform: `scaleX(${Math.max(0.1, Math.min(1, micLevel))})`,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {speechCheckError && (
          <p className="rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-3 py-2 text-xs font-medium text-[#6B5016] dark:border-[#C9A962]/30 dark:bg-[#C9A962]/10 dark:text-[#E2CB92]">
            {speechCheckError}
          </p>
        )}

        {speechResult && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
              speechResult.passed
                ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-100"
                : "border-[#DEC994] bg-[#FBF6E8] text-[#0B1324] dark:border-[#C9A962]/35 dark:bg-[#C9A962]/10 dark:text-[#F4F2EC]"
            }`}
          >
            <p className="font-extrabold">
              {speechResult.passed
                ? `Clear! ${speechResult.matchPct}% match`
                : `${speechResult.matchPct}% match — try once more`}
            </p>
            <p className="mt-0.5 opacity-90">
              Heard: &ldquo;{speechResult.heard}&rdquo;
              {!speechResult.passed && speechResult.missedWords.length > 0 && (
                <>
                  {" "}
                  · Watch:{" "}
                  <strong>{speechResult.missedWords.join(", ")}</strong>
                </>
              )}
            </p>
          </div>
        )}

        {recordedUrl && (
          <div className="pt-1">
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Your Recording
            </p>
            <audio controls src={recordedUrl} className="w-full" />
          </div>
        )}

        {/* Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E0D3] pt-4 dark:border-[#1A2640]">
          <button
            type="button"
            disabled={safeIndex === 0}
            onClick={() => jumpToCard(Math.max(0, safeIndex - 1))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2DCD0] bg-white px-4 py-2 text-xs font-semibold text-[#0B1324] transition hover:border-[#C29F52]/60 disabled:opacity-40 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-200 dark:hover:bg-[#121D35]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Previous
          </button>

          <button
            type="button"
            onClick={handleMarkPracticedAndNext}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B162C] px-5 py-2 text-xs font-bold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
          >
            {isPracticed ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            {safeIndex < filteredCards.length - 1
              ? "Mark Practiced & Next"
              : isPracticed
                ? "Practiced"
                : "Mark Practiced"}
            {safeIndex < filteredCards.length - 1 && (
              <ArrowRight className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </section>

      {/* Quick Browse List */}
      <section className="glass-card space-y-3 rounded-2xl p-4 sm:p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Jump to any phrase
        </p>
        <div className="flex flex-wrap gap-2">
          {filteredCards.map((card, idx) => {
            const active = idx === safeIndex;
            const done = practicedIds.includes(card.id);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => jumpToCard(idx)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-left text-xs font-semibold transition ${
                  active
                    ? "border-[#C29F52] bg-[#FBF6E8] text-[#0B1324] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#F4F2EC]"
                    : "border-[#E6E0D3] bg-[#F9F7F2] text-slate-700 hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300"
                }`}
              >
                {done && (
                  <Check className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                )}
                <span className="max-w-[180px] truncate">{card.insteadOf}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
