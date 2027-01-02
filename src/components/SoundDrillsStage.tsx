"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Globe2,
  Loader2,
  Mic,
  Square,
  Volume2,
} from "lucide-react";
import { getAccentById } from "@/lib/accents";
import {
  getOfflineDrillDeckCoverage,
  getOfflineDrillSentenceUrl,
  getOfflineDrillWordUrl,
} from "@/lib/offline-audio-lookup";
import {
  playElementUrl,
  prefetchAudioUrl,
  resolveCachedAudioUrl,
} from "@/lib/offline-audio-player";
import { SOUND_DRILL_DECKS } from "@/lib/sound-drills";
import { playSuccessChime } from "@/lib/sound-fx";
import {
  createSpeechCheckSession,
  isSpeechCheckSupported,
  scoreSpokenMatch,
  type SpeechCheckResult,
} from "@/lib/speech-check";
import type { AccentId, NativeLanguageId } from "@/lib/types";

interface SoundDrillsStageProps {
  accentId: AccentId;
  speechSpeed: "normal" | "slow";
  onChangeSpeechSpeed: (speed: "normal" | "slow") => void;
  nativeLanguage: NativeLanguageId;
  apiConfigured: boolean | null;
  isOnline: boolean;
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

export function SoundDrillsStage({
  accentId,
  speechSpeed,
  onChangeSpeechSpeed,
  nativeLanguage,
  apiConfigured,
  isOnline,
  savedPhrases,
  onBack,
  onPracticeComplete,
  onTogglePhrasebookItem,
  onOpenPhrasebook,
}: SoundDrillsStageProps) {
  const [deckIndex, setDeckIndex] = useState(0);
  const [completedDecks, setCompletedDecks] = useState<string[]>([]);
  const [toast, setToast] = useState<{ message: string; saved: boolean } | null>(
    null
  );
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
  const [loadingItemKey, setLoadingItemKey] = useState<string | null>(null);
  const [playingItemKey, setPlayingItemKey] = useState<string | null>(null);

  const speechCheckRef = useRef<{ stop: () => void } | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const recordedUrlRef = useRef<string | null>(null);
  const playbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const blobCacheRef = useRef<Map<string, string>>(new Map());
  const playbackSeqRef = useRef(0);
  const pairTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const accent = getAccentById(accentId);
  const activeDeck = SOUND_DRILL_DECKS[deckIndex] ?? SOUND_DRILL_DECKS[0];
  const deckCoverage = getOfflineDrillDeckCoverage(accentId, activeDeck.id);
  const activeDeckAudio = deckCoverage;
  const hasOfflineDeckAudio = deckCoverage.hasAnyExact;
  const savedSet = new Set(savedPhrases.map((p) => p.trim().toLowerCase()));
  const tipText =
    nativeLanguage === "tagalog" ? activeDeck.tagalogTip : activeDeck.bisayaTip;
  const tipLabel = nativeLanguage === "tagalog" ? "Tagalog Tip" : "Bisaya Tip";
  const usingNaturalVoice = isOnline && apiConfigured !== false;

  const SILENT_WAV_DATA_URI =
    "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==";

  const getPlaybackAudioElement = () => {
    if (!playbackAudioRef.current) {
      const el = new Audio();
      el.preload = "auto";
      el.setAttribute("playsinline", "");
      playbackAudioRef.current = el;
    }
    return playbackAudioRef.current;
  };

  const stopPlayback = () => {
    playbackSeqRef.current += 1;
    if (pairTimerRef.current !== null) {
      clearTimeout(pairTimerRef.current);
      pairTimerRef.current = null;
    }
    const el = playbackAudioRef.current;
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
    setLoadingItemKey(null);
    setPlayingItemKey(null);
  };

  const clearAudioUrl = () => {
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
        // ignore stop errors
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (ctxRef.current) {
      void ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
    setMicLevel(0);
    setIsRecording(false);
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
  }, []);

  useEffect(() => {
    const cache = blobCacheRef.current;
    return () => {
      stopPlayback();
      stopSpeechCheck();
      if (toastTimerRef.current !== null) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      if (playbackAudioRef.current) {
        playbackAudioRef.current.removeAttribute("src");
        playbackAudioRef.current = null;
      }
      stopRecording();
      clearAudioUrl();
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, []);

  const playBrowserFallback = (
    itemKey: string,
    fallbackText: string,
    seq: number
  ) => {
    if (seq !== playbackSeqRef.current) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setLoadingItemKey(null);
      setPlayingItemKey(null);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(fallbackText);
      utterance.lang = accent.languageCode;
      utterance.rate = speechSpeed === "slow" ? 0.72 : 0.95;
      const voices = window.speechSynthesis.getVoices();
      const match =
        voices.find(
          (v) => v.lang.toLowerCase() === accent.languageCode.toLowerCase()
        ) ?? voices.find((v) => v.lang.toLowerCase().startsWith("en-"));
      if (match) utterance.voice = match;
      utterance.onend = () => {
        if (seq === playbackSeqRef.current) setPlayingItemKey(null);
      };
      utterance.onerror = () => {
        if (seq === playbackSeqRef.current) setPlayingItemKey(null);
      };
      setLoadingItemKey(null);
      setPlayingItemKey(itemKey);
      window.speechSynthesis.speak(utterance);
    } catch {
      if (seq === playbackSeqRef.current) {
        setLoadingItemKey(null);
        setPlayingItemKey(null);
      }
    }
  };

  const playUrlInstant = (
    itemKey: string,
    staticOrBlobUrl: string,
    rate: number,
    seq: number,
    fallbackText: string,
    isBlob = false
  ) => {
    const el = getPlaybackAudioElement();
    el.onended = () => {
      if (seq === playbackSeqRef.current) setPlayingItemKey(null);
    };
    el.onerror = () => {
      if (seq === playbackSeqRef.current) {
        playBrowserFallback(itemKey, fallbackText, seq);
      }
    };
    if (isBlob) {
      setLoadingItemKey(null);
      setPlayingItemKey(itemKey);
      void playElementUrl(el, staticOrBlobUrl, rate).catch(() => {
        if (seq === playbackSeqRef.current) {
          playBrowserFallback(itemKey, fallbackText, seq);
        }
      });
      return;
    }
    setLoadingItemKey(null);
    setPlayingItemKey(itemKey);
    void resolveCachedAudioUrl(staticOrBlobUrl, 4000).then((resolved) => {
      if (seq !== playbackSeqRef.current) return;
      if (!resolved) {
        playBrowserFallback(itemKey, fallbackText, seq);
        return;
      }
      void playElementUrl(el, resolved, rate).catch(() => {
        if (seq === playbackSeqRef.current) {
          playBrowserFallback(itemKey, fallbackText, seq);
        }
      });
    });
  };

  useEffect(() => {
    const sent = getOfflineDrillSentenceUrl(accentId, activeDeck.id);
    if (sent.exact) prefetchAudioUrl(sent.url);
    for (const pair of activeDeck.pairs) {
      const left = getOfflineDrillWordUrl(accentId, activeDeck.id, pair.left);
      const right = getOfflineDrillWordUrl(accentId, activeDeck.id, pair.right);
      if (left.exact) prefetchAudioUrl(left.url);
      if (right.exact) prefetchAudioUrl(right.url);
    }
  }, [accentId, activeDeck]);

  const playDrillItem = async (itemKey: string, fallbackText: string) => {
    if (playingItemKey === itemKey || loadingItemKey === itemKey) {
      stopPlayback();
      return;
    }

    stopPlayback();
    const seq = playbackSeqRef.current;
    const el = getPlaybackAudioElement();
    const wordRate = speechSpeed === "slow" ? 0.78 : 1.0;
    const sentenceRate = speechSpeed === "slow" ? 0.8 : 1.0;

    const tryBundledOffline = (requireExact: boolean): boolean => {
      if (itemKey === "sentence") {
        const sent = getOfflineDrillSentenceUrl(accentId, activeDeck.id);
        if (sent.url && (!requireExact || sent.exact)) {
          playUrlInstant(itemKey, sent.url, sentenceRate, seq, fallbackText);
          return true;
        }
        return false;
      }
      const wordMatch = /^word:(\d+):(left|right)$/.exec(itemKey);
      if (wordMatch) {
        const idx = Number.parseInt(wordMatch[1], 10);
        const side = wordMatch[2] as "left" | "right";
        const word = activeDeck.pairs[idx]?.[side];
        if (!word) return false;
        const entry = getOfflineDrillWordUrl(accentId, activeDeck.id, word);
        if (entry.url && (!requireExact || entry.exact)) {
          playUrlInstant(itemKey, entry.url, wordRate, seq, fallbackText);
          return true;
        }
        return false;
      }
      const pairMatch = /^pair:(\d+)$/.exec(itemKey);
      if (pairMatch) {
        const idx = Number.parseInt(pairMatch[1], 10);
        const pair = activeDeck.pairs[idx];
        if (!pair) return false;
        const leftEntry = getOfflineDrillWordUrl(accentId, activeDeck.id, pair.left);
        const rightEntry = getOfflineDrillWordUrl(accentId, activeDeck.id, pair.right);
        if (
          leftEntry.url &&
          rightEntry.url &&
          (!requireExact || (leftEntry.exact && rightEntry.exact))
        ) {
          setLoadingItemKey(null);
          setPlayingItemKey(itemKey);
          void Promise.all([
            resolveCachedAudioUrl(leftEntry.url, 4000),
            resolveCachedAudioUrl(rightEntry.url, 4000),
          ]).then(([leftRes, rightRes]) => {
            if (seq !== playbackSeqRef.current) return;
            if (!leftRes || !rightRes) {
              playBrowserFallback(itemKey, fallbackText, seq);
              return;
            }
            el.onended = () => {
              if (seq !== playbackSeqRef.current) return;
              const gapMs = speechSpeed === "slow" ? 600 : 350;
              pairTimerRef.current = setTimeout(() => {
                pairTimerRef.current = null;
                if (seq !== playbackSeqRef.current) return;
                playUrlInstant(itemKey, rightRes, wordRate, seq, fallbackText, true);
              }, gapMs);
            };
            el.onerror = () => {
              if (seq === playbackSeqRef.current) {
                playBrowserFallback(itemKey, fallbackText, seq);
              }
            };
            void playElementUrl(el, leftRes, wordRate).catch(() => {
              if (seq === playbackSeqRef.current) {
                playBrowserFallback(itemKey, fallbackText, seq);
              }
            });
          });
          return true;
        }
      }
      return false;
    };

    const tryMatchingDeviceAccentVoice = (): boolean => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return false;
      }
      const targetLang = accent.languageCode.toLowerCase();
      const voices = window.speechSynthesis.getVoices();
      const exactMatch = voices.find((v) =>
        v.lang.toLowerCase().startsWith(targetLang)
      );
      if (!exactMatch) return false;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(fallbackText);
        utterance.voice = exactMatch;
        utterance.lang = accent.languageCode;
        utterance.rate = speechSpeed === "slow" ? 0.72 : 0.95;
        utterance.onend = () => {
          if (seq === playbackSeqRef.current) setPlayingItemKey(null);
        };
        utterance.onerror = () => {
          if (seq === playbackSeqRef.current) setPlayingItemKey(null);
        };
        setLoadingItemKey(null);
        setPlayingItemKey(itemKey);
        window.speechSynthesis.speak(utterance);
        return true;
      } catch {
        return false;
      }
    };

    // 1. Play exact pre-generated offline clip for this accent immediately (<5ms, $0 API)
    if (tryBundledOffline(true)) return;

    // 2. Otherwise check in-memory accent cache, then live TTS API, then matching locale voice
    const cacheKey = `${accentId}:${activeDeck.id}:${itemKey}:${speechSpeed}`;
    const cachedUrl = blobCacheRef.current.get(cacheKey);
    if (cachedUrl) {
      playUrlInstant(itemKey, cachedUrl, 1.0, seq, fallbackText, true);
      return;
    }

    if (!usingNaturalVoice) {
      if (tryMatchingDeviceAccentVoice()) return;
      if (tryBundledOffline(false)) return;
      playBrowserFallback(itemKey, fallbackText, seq);
      return;
    }

    // Unlock persistent HTMLAudioElement synchronously inside the user tap for mobile browsers
    el.onended = null;
    el.onerror = null;
    el.dataset.resolvedUrl = "";
    el.src = SILENT_WAV_DATA_URI;
    void el
      .play()
      .then(() => {
        if (seq === playbackSeqRef.current && el.src === SILENT_WAV_DATA_URI) {
          el.pause();
          el.currentTime = 0;
        }
      })
      .catch(() => {});

    setLoadingItemKey(itemKey);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5500);
    try {
      const qs = new URLSearchParams({
        deck: activeDeck.id,
        item: itemKey,
        speed: speechSpeed,
        accent: accentId,
      });
      const res = await fetch(`/api/sound-drill-audio?${qs.toString()}`, {
        signal: controller.signal,
      });
      if (!res.ok) throw new Error("Drill audio unavailable");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      blobCacheRef.current.set(cacheKey, url);
      playUrlInstant(itemKey, url, 1.0, seq, fallbackText, true);
    } catch {
      if (seq !== playbackSeqRef.current) return;
      if (tryMatchingDeviceAccentVoice()) return;
      if (tryBundledOffline(false)) return;
      playBrowserFallback(itemKey, fallbackText, seq);
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const startRecording = async () => {
    stopPlayback();
    setMicError(null);
    clearAudioUrl();
    if (typeof navigator === "undefined" || !navigator.mediaDevices) {
      setMicError(
        "Microphone isn't available here — you can still listen and practice out loud."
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
        "Microphone access was denied — you can still listen and repeat out loud."
      );
    }
  };

  const handleSelectDeck = (index: number) => {
    stopPlayback();
    stopRecording();
    stopSpeechCheck();
    setSpeechResult(null);
    setSpeechCheckError(null);
    clearAudioUrl();
    setDeckIndex(index);
  };

  const handleCheckClarity = () => {
    if (isCheckingSpeech) {
      stopSpeechCheck();
      return;
    }
    stopPlayback();
    stopRecording();
    stopSpeechCheck();
    setSpeechResult(null);
    setSpeechCheckError(null);
    const session = createSpeechCheckSession(accent.languageCode, {
      onResult: (transcript) => {
        const res = scoreSpokenMatch(activeDeck.practiceSentence, transcript);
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

  const handleChangeSpeed = (mode: "normal" | "slow") => {
    if (mode !== speechSpeed) {
      stopPlayback();
      onChangeSpeechSpeed(mode);
    }
  };

  const handleToggleItem = (
    phrase: string,
    note: string,
    kind: "word" | "upgrade" = "word"
  ) => {
    const saved = onTogglePhrasebookItem({
      kind,
      phrase,
      note,
      sourceTitle: activeDeck.title,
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

  const handleMarkDoneAndNext = () => {
    stopPlayback();
    stopRecording();
    if (!completedDecks.includes(activeDeck.id)) {
      const nextCompleted = [...completedDecks, activeDeck.id];
      setCompletedDecks(nextCompleted);
      if (completedDecks.length === 0) {
        onPracticeComplete();
      }
    }
    if (deckIndex < SOUND_DRILL_DECKS.length - 1) {
      clearAudioUrl();
      setDeckIndex((prev) => prev + 1);
    }
  };

  const isCurrentDone = completedDecks.includes(activeDeck.id);

  const renderPlayIcon = (itemKey: string, sizeClass = "h-3.5 w-3.5") => {
    if (loadingItemKey === itemKey) {
      return (
        <Loader2
          className={`${sizeClass} shrink-0 animate-spin text-[#8C6B23] dark:text-[#D8BE82]`}
        />
      );
    }
    if (playingItemKey === itemKey) {
      return (
        <Square
          className={`${sizeClass} shrink-0 fill-current text-[#8C6B23] dark:text-[#D8BE82]`}
        />
      );
    }
    return (
      <Volume2
        className={`${sizeClass} shrink-0 text-[#8C6B23] dark:text-[#D8BE82]`}
      />
    );
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 pb-14">
      {/* Top row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            stopPlayback();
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
                onClick={() => handleChangeSpeed(mode)}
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

      {/* Header + Deck selector */}
      <section className="glass-card space-y-4 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
              Sound{" "}
              <span className="text-[#8C6B23] dark:text-[#D8BE82]">Drills</span>
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
              {hasOfflineDeckAudio
                ? "Instant natural voice audio on your device — self-practice mode (no AI score), works 100% offline."
                : usingNaturalVoice
                  ? `Self-practice mode (no AI score) — natural ${accent.shortLabel} coach audio with offline fallback anytime.`
                  : "Self-practice mode (no AI score) — short \u201cRepeat After Me\u201d drills anytime without internet."}
            </p>
          </div>
          {completedDecks.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {completedDecks.length} / {SOUND_DRILL_DECKS.length} done
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {SOUND_DRILL_DECKS.map((deck, idx) => {
            const active = idx === deckIndex;
            const done = completedDecks.includes(deck.id);
            return (
              <button
                key={deck.id}
                type="button"
                onClick={() => handleSelectDeck(idx)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                  active
                    ? "border-[#0B162C] bg-[#0B162C] text-[#F6F3EC] shadow-xs dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#F4F2EC]"
                    : "border-[#E6E0D3] bg-[#F9F7F2] text-slate-700 hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300 dark:hover:bg-[#121D35]"
                }`}
              >
                {done && (
                  <Check className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                )}
                {deck.shortLabel}
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Drill Card */}
      <section className="glass-card space-y-5 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-block rounded-md bg-[#F2EFE7] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0B162C] dark:bg-[#121D35] dark:text-slate-300">
              {activeDeck.tag}
            </span>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
              {activeDeck.title}
            </h2>
          </div>
        </div>

        {/* Mouth Cue + Native Language Tip */}
        <div className="space-y-2.5 rounded-2xl border border-[#DEC994] bg-[#FBF6E8] p-4 dark:border-[#C9A962]/25 dark:bg-[#C9A962]/10">
          <p className="text-xs leading-relaxed text-[#0B1324] dark:text-[#F4F2EC] sm:text-sm">
            <strong className="text-[#8C6B23] dark:text-[#D8BE82]">
              How to say it:
            </strong>{" "}
            {activeDeck.mouthCue}
          </p>
          <p className="border-t border-[#DEC994]/70 pt-2 text-xs leading-relaxed text-[#6B5016] dark:border-[#C9A962]/20 dark:text-[#E2CB92] sm:text-sm">
            <strong>{tipLabel}:</strong> {tipText}
          </p>
        </div>

        {/* Contrast Pairs Grid */}
        <div className="space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Tap a word to listen, or play the pair
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activeDeck.pairs.map((pair, idx) => {
              const pairPhrase = `${pair.left} / ${pair.right}`;
              const pairSaveKey = `${activeDeck.id}-${pair.left}-${pair.right}`;
              const leftKey = `word:${idx}:left`;
              const rightKey = `word:${idx}:right`;
              const pairPlayKey = `pair:${idx}`;
              const isSaved = savedSet.has(pairPhrase.trim().toLowerCase());
              const isLeftActive =
                playingItemKey === leftKey || loadingItemKey === leftKey;
              const isRightActive =
                playingItemKey === rightKey || loadingItemKey === rightKey;
              const isPairActive =
                playingItemKey === pairPlayKey ||
                loadingItemKey === pairPlayKey;

              return (
                <div
                  key={pairSaveKey}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1A2640] dark:bg-[#080F1E]"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void playDrillItem(leftKey, pair.left)}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2.5 py-2 text-sm font-extrabold transition ${
                        isLeftActive
                          ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#E2CB92]"
                          : "border-[#E2DCD0] bg-white text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
                      }`}
                    >
                      {renderPlayIcon(leftKey, "h-3.5 w-3.5")}
                      {pair.left}
                    </button>
                    <button
                      type="button"
                      onClick={() => void playDrillItem(rightKey, pair.right)}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2.5 py-2 text-sm font-extrabold transition ${
                        isRightActive
                          ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#E2CB92]"
                          : "border-[#E2DCD0] bg-white text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
                      }`}
                    >
                      {renderPlayIcon(rightKey, "h-3.5 w-3.5")}
                      {pair.right}
                    </button>
                  </div>

                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {pair.contrastHint}
                  </p>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void playDrillItem(
                          pairPlayKey,
                          `${pair.left}. ... ${pair.right}.`
                        )
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                        isPairActive
                          ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#E2CB92]"
                          : "border-[#E2DCD0] bg-white text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
                      }`}
                    >
                      {renderPlayIcon(pairPlayKey, "h-3 w-3")}
                      {playingItemKey === pairPlayKey ? "Stop" : "Play pair"}
                    </button>

                    <button
                      type="button"
                      aria-pressed={isSaved}
                      title={
                        isSaved
                          ? "Tap to unsave from Phrasebook"
                          : "Save to Phrasebook"
                      }
                      onClick={() =>
                        handleToggleItem(pairPhrase, pair.contrastHint)
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                        isSaved
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:border-rose-500/40 dark:hover:bg-rose-950/40 dark:hover:text-rose-200"
                          : "border-[#E2DCD0] bg-white text-slate-700 hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300 dark:hover:border-[#C9A962]/60"
                      }`}
                    >
                      {isSaved ? (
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
              );
            })}
          </div>
        </div>

        {/* Practice Sentence Studio */}
        <div className="space-y-4 rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1A2640] dark:bg-[#080F1E] sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
              Practice Sentence
            </span>
            {(() => {
              const isSentenceSaved = savedSet.has(
                activeDeck.practiceSentence.trim().toLowerCase()
              );
              return (
                <button
                  type="button"
                  aria-pressed={isSentenceSaved}
                  title={
                    isSentenceSaved
                      ? "Tap to unsave from Phrasebook"
                      : "Save sentence to Phrasebook"
                  }
                  onClick={() =>
                    handleToggleItem(
                      activeDeck.practiceSentence,
                      `Practice sentence for ${activeDeck.title}`
                    )
                  }
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                    isSentenceSaved
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:border-rose-500/40 dark:hover:bg-rose-950/40 dark:hover:text-rose-200"
                      : "border-[#E2DCD0] bg-white text-slate-700 hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300"
                  }`}
                >
                  {isSentenceSaved ? (
                    <>
                      <BookmarkCheck className="h-3 w-3" />
                      Saved
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-3 w-3" />
                      Save Sentence
                    </>
                  )}
                </button>
              );
            })()}
          </div>

          <p className="text-lg font-extrabold leading-snug text-[#0B1324] dark:text-[#F4F2EC] sm:text-xl">
            &ldquo;{activeDeck.practiceSentence}&rdquo;
          </p>

          {micError && (
            <p className="rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-3 py-2 text-xs font-medium text-[#6B5016] dark:border-[#C9A962]/30 dark:bg-[#C9A962]/10 dark:text-[#E2CB92]">
              {micError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                void playDrillItem("sentence", activeDeck.practiceSentence)
              }
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
                playingItemKey === "sentence" || loadingItemKey === "sentence"
                  ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#E2CB92]"
                  : "border-[#E2DCD0] bg-white text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
              }`}
            >
              {renderPlayIcon("sentence", "h-4 w-4")}
              {playingItemKey === "sentence" ? "Stop" : "Listen"}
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
                {recordedUrl ? "Record Again" : "Record Yourself"}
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
                Compare Your Voice
              </p>
              <audio controls src={recordedUrl} className="w-full" />
            </div>
          )}
        </div>

        {/* Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E0D3] pt-4 dark:border-[#1A2640]">
          <button
            type="button"
            disabled={deckIndex === 0}
            onClick={() => handleSelectDeck(Math.max(0, deckIndex - 1))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2DCD0] bg-white px-4 py-2 text-xs font-semibold text-[#0B1324] transition hover:border-[#C29F52]/60 disabled:opacity-40 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-200 dark:hover:bg-[#121D35]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Previous
          </button>

          <button
            type="button"
            onClick={handleMarkDoneAndNext}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B162C] px-5 py-2 text-xs font-bold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
          >
            {isCurrentDone ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            {deckIndex < SOUND_DRILL_DECKS.length - 1
              ? "Mark Done & Next"
              : isCurrentDone
                ? "Completed"
                : "Mark Done"}
            {deckIndex < SOUND_DRILL_DECKS.length - 1 && (
              <ArrowRight className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </section>
    </div>
  );
}
