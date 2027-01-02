"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  Loader2,
  Mic,
  Square,
  Volume2,
  WifiOff,
} from "lucide-react";
import { AccentSwitcherPill } from "@/components/AccentSwitcherPill";
import { playElementUrl } from "@/lib/offline-audio-player";
import { getOfflineDeck } from "@/lib/offline-interviews";
import { INTERVIEW_TRACKS } from "@/lib/scenarios";
import type { AccentId } from "@/lib/types";

const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==";

interface OfflineInterviewStageProps {
  initialTrackId?: string;
  accentId: AccentId;
  onSelectAccent: (accentId: AccentId) => void;
  speechSpeed: "normal" | "slow";
  isOnline: boolean;
  apiConfigured: boolean | null;
  onBack: () => void;
  onPracticeComplete: () => void;
}

function formatSeconds(total: number): string {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function OfflineInterviewStage({
  initialTrackId = "general-hr",
  accentId,
  onSelectAccent,
  speechSpeed,
  isOnline,
  apiConfigured,
  onBack,
  onPracticeComplete,
}: OfflineInterviewStageProps) {
  const [trackId, setTrackId] = useState(initialTrackId);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [showTip, setShowTip] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);

  const deck = useMemo(() => getOfflineDeck(trackId), [trackId]);
  const current = deck[questionIndex] ?? deck[0];

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const urlRef = useRef<string | null>(null);
  const qAudioRef = useRef<HTMLAudioElement | null>(null);
  const qBlobCacheRef = useRef<Map<string, string>>(new Map());
  const qSeqRef = useRef(0);

  const usingNaturalVoice = isOnline && apiConfigured !== false;
  const playbackRate = speechSpeed === "slow" ? 0.82 : 1.0;

  const stopQuestionAudio = useCallback(() => {
    qSeqRef.current += 1;
    const el = qAudioRef.current;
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
    setAudioLoading(false);
    setAudioPlaying(false);
  }, []);

  const clearUrl = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setRecordedUrl(null);
  }, []);

  const stopHardware = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (ctxRef.current) {
      ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setMicLevel(0);
  }, []);

  useEffect(() => {
    const cache = qBlobCacheRef.current;
    return () => {
      qSeqRef.current += 1;
      const el = qAudioRef.current;
      if (el) {
        el.onended = null;
        el.onerror = null;
        el.pause();
        el.removeAttribute("src");
        qAudioRef.current = null;
      }
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.onstop = null;
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopHardware();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, [stopHardware]);

  const handleHearQuestion = async () => {
    if (audioPlaying || audioLoading) {
      stopQuestionAudio();
      return;
    }
    stopRecording();
    stopQuestionAudio();
    setAudioNotice(null);

    if (!usingNaturalVoice) {
      setAudioNotice(
        "Connect online to hear the interviewer's natural voice — recording works 100% offline."
      );
      return;
    }

    const seq = qSeqRef.current;
    if (!qAudioRef.current) {
      const created = new Audio();
      created.preload = "auto";
      created.setAttribute("playsinline", "");
      qAudioRef.current = created;
    }
    const el = qAudioRef.current;

    const clearAudio = () => {
      if (seq === qSeqRef.current) {
        setAudioLoading(false);
        setAudioPlaying(false);
      }
    };

    const playUrl = (url: string) => {
      if (seq !== qSeqRef.current) return;
      el.onended = clearAudio;
      el.onerror = clearAudio;
      setAudioLoading(false);
      setAudioPlaying(true);
      void playElementUrl(el, url, playbackRate).catch(clearAudio);
    };

    const cacheKey = `${accentId}:question:${current.question.trim().toLowerCase()}`;
    const cachedUrl = qBlobCacheRef.current.get(cacheKey);
    if (cachedUrl) {
      playUrl(cachedUrl);
      return;
    }

    el.onended = null;
    el.onerror = null;
    el.dataset.resolvedUrl = "";
    el.src = SILENT_WAV_DATA_URI;
    void el
      .play()
      .then(() => {
        if (seq === qSeqRef.current && el.src === SILENT_WAV_DATA_URI) {
          el.pause();
          el.currentTime = 0;
        }
      })
      .catch(() => {});

    setAudioLoading(true);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch("/api/phrasebook-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phrase: current.question,
          accentId,
          tone: "question",
        }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error("Audio unavailable");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      qBlobCacheRef.current.set(cacheKey, url);
      playUrl(url);
    } catch {
      clearAudio();
      setAudioNotice(
        "Couldn't load the interviewer voice right now — please try again."
      );
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const stopRecording = useCallback(() => {
    setIsRecording(false);
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") {
      try {
        rec.stop();
      } catch {
        stopHardware();
      }
    } else {
      stopHardware();
    }
  }, [stopHardware]);

  const startRecording = async () => {
    setMicError(null);
    clearUrl();
    setElapsed(0);

    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError(
        "Microphone isn't available here. You can still practice answering out loud!"
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;

      let mimeType = "audio/webm";
      if (typeof MediaRecorder !== "undefined") {
        if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
          mimeType = "audio/webm;codecs=opus";
        } else if (MediaRecorder.isTypeSupported("audio/mp4")) {
          mimeType = "audio/mp4";
        }
      }
      const cleanMime = mimeType.split(";")[0];
      chunksRef.current = [];
      const rec = new MediaRecorder(stream, { mimeType });
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: cleanMime });
        chunksRef.current = [];
        stopHardware();
        if (blob.size > 500) {
          const url = URL.createObjectURL(blob);
          urlRef.current = url;
          setRecordedUrl(url);
        }
      };
      recorderRef.current = rec;
      rec.start(250);
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        setElapsed((prev) => prev + 1);
      }, 1000);

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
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
        "Microphone access was denied — you can still practice answering out loud."
      );
    }
  };

  const changeTrack = (nextTrackId: string) => {
    stopQuestionAudio();
    setAudioNotice(null);
    stopRecording();
    clearUrl();
    setTrackId(nextTrackId);
    setQuestionIndex(0);
    setCompleted(false);
  };

  const goQuestion = (delta: number) => {
    stopQuestionAudio();
    setAudioNotice(null);
    stopRecording();
    clearUrl();
    setElapsed(0);
    setQuestionIndex((prev) => Math.max(0, Math.min(deck.length - 1, prev + delta)));
  };

  const handleFinish = () => {
    stopRecording();
    onPracticeComplete();
    setCompleted(true);
  };

  if (completed) {
    return (
      <div className="mx-auto max-w-2xl pb-14">
        <div className="glass-card flex flex-col items-center gap-4 rounded-3xl p-8 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h2 className="text-2xl font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
            Awesome practice!
          </h2>
          <p className="max-w-md text-sm text-slate-600 dark:text-slate-300">
            Your daily speaking streak has been updated on this device. Repeat
            these questions anytime — even with zero internet.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                clearUrl();
                setQuestionIndex(0);
                setCompleted(false);
              }}
              className="rounded-xl border border-[#E2DCD0] bg-white px-5 py-2.5 text-sm font-semibold text-[#0B1324] transition hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-200 dark:hover:bg-[#121D35]"
            >
              Practice Again
            </button>
            <button
              type="button"
              onClick={onBack}
              className="gold-shimmer rounded-xl bg-[#0B162C] px-6 py-2.5 text-sm font-extrabold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 pb-14">
      {/* Top row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            stopRecording();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold text-slate-600 transition hover:bg-[#EAE5D9] hover:text-[#0B1324] dark:text-slate-300 dark:hover:bg-[#121D35] dark:hover:text-[#F4F2EC]"
        >
          <ArrowLeft className="h-4 w-4" />
          All Modes
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <AccentSwitcherPill
            accentId={accentId}
            onSelectAccent={(next) => {
              stopQuestionAudio();
              setAudioNotice(null);
              onSelectAccent(next);
            }}
          />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DEC994] bg-[#FBF6E8] px-3 py-1 text-xs font-bold text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#C9A962]/12 dark:text-[#E2CB92]">
            <WifiOff className="h-3.5 w-3.5" />
            Works 100% Offline
          </span>
        </div>
      </div>

      {/* Track selector */}
      <section className="glass-card space-y-3 rounded-2xl p-4 sm:p-5">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
            Offline Interview{" "}
            <span className="text-[#8C6B23] dark:text-[#D8BE82]">
              Self-Practice
            </span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
            Self-practice mode (no AI score) — answer real questions out loud,
            record your voice, and listen back with zero internet.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {INTERVIEW_TRACKS.map((track) => {
            const active = track.id === trackId;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => changeTrack(track.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? "border-[#0B162C] bg-[#0B162C] text-[#F6F3EC] shadow-xs dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#F4F2EC]"
                    : "border-[#E6E0D3] bg-[#F9F7F2] text-slate-700 hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300 dark:hover:bg-[#121D35]"
                }`}
              >
                {track.title}
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Question Card */}
      <section className="glass-card space-y-5 rounded-3xl p-6 sm:p-7">
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <span>
            Question {questionIndex + 1} of {deck.length}
          </span>
          <span className="font-mono text-[#0B1324] dark:text-[#F4F2EC]">
            {formatSeconds(elapsed)}
          </span>
        </div>

        <h2 className="text-2xl font-extrabold leading-snug tracking-tight text-[#0B1324] dark:text-[#F4F2EC] sm:text-3xl">
          &ldquo;{current.question}&rdquo;
        </h2>

        {/* Optional coaching tip */}
        <div>
          <button
            type="button"
            onClick={() => setShowTip((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8C6B23] hover:underline dark:text-[#D8BE82]"
          >
            <Lightbulb className="h-3.5 w-3.5" />
            {showTip ? "Hide tip" : "Show tip"}
          </button>
          {showTip && (
            <p className="mt-2 rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-3.5 py-2.5 text-xs leading-relaxed text-[#6B5016] dark:border-[#C9A962]/25 dark:bg-[#C9A962]/10 dark:text-[#E2CB92] sm:text-sm">
              {current.tip}
            </p>
          )}
        </div>

        {micError && (
          <p className="rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-3 py-2 text-xs font-medium text-[#6B5016] dark:border-[#C9A962]/30 dark:bg-[#C9A962]/10 dark:text-[#E2CB92]">
            {micError}
          </p>
        )}

        {audioNotice && (
          <p className="rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-3 py-2 text-xs font-medium text-[#6B5016] dark:border-[#C9A962]/30 dark:bg-[#C9A962]/10 dark:text-[#E2CB92]">
            {audioNotice}
          </p>
        )}

        {/* Record & replay controls */}
        <div className="flex flex-wrap items-center gap-3">
          {!isRecording ? (
            <button
              type="button"
              onClick={startRecording}
              className="gold-shimmer inline-flex items-center gap-2 rounded-xl bg-[#0B162C] px-6 py-3 text-sm font-extrabold text-[#F6F3EC] shadow-sm transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
            >
              <Mic className="h-4 w-4" />
              {recordedUrl ? "Record Again" : "Record Answer"}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Stop Recording
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleHearQuestion()}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-3 text-xs font-bold transition sm:text-sm ${
              audioPlaying || audioLoading
                ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#E2CB92]"
                : "border-[#E2DCD0] bg-white text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
            }`}
          >
            {audioLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#8C6B23] dark:text-[#D8BE82]" />
            ) : audioPlaying ? (
              <Square className="h-3.5 w-3.5 fill-current text-[#8C6B23] dark:text-[#D8BE82]" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#8C6B23] dark:text-[#D8BE82]" />
            )}
            {audioLoading
              ? "Loading..."
              : audioPlaying
                ? "Stop"
                : "Hear Question"}
          </button>

          {isRecording && (
            <div className="flex items-center gap-2 rounded-full border border-[#E6E0D3] bg-[#F9F7F2] px-3 py-1.5 dark:border-[#1E2B45] dark:bg-[#080F1E]">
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

        {recordedUrl && (
          <div className="rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1A2640] dark:bg-[#080F1E]">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Listen Back to Your Answer
            </p>
            <audio controls src={recordedUrl} className="w-full" />
          </div>
        )}

        {/* Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E0D3] pt-4 dark:border-[#1A2640]">
          <button
            type="button"
            disabled={questionIndex === 0}
            onClick={() => goQuestion(-1)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2DCD0] bg-white px-4 py-2 text-xs font-semibold text-[#0B1324] transition hover:border-[#C29F52]/60 disabled:opacity-40 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-200 dark:hover:bg-[#121D35]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Previous
          </button>

          {questionIndex < deck.length - 1 ? (
            <button
              type="button"
              onClick={() => goQuestion(1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B162C] px-5 py-2 text-xs font-bold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
            >
              Next Question
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Finish Practice
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
