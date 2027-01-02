"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Globe2,
  Mic,
  RotateCcw,
  Shuffle,
  Square,
  Timer,
} from "lucide-react";
import { getAccentById } from "@/lib/accents";
import { NO_FREEZE_PROMPTS } from "@/lib/no-freeze-prompts";
import { playSuccessChime, playTapChime } from "@/lib/sound-fx";
import type { AccentId } from "@/lib/types";

interface SpeechRecognitionAltLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0?: SpeechRecognitionAltLike;
}

interface SpeechRecognitionEventLike {
  results?: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

const FILLER_REGEX = /\b(um+|uh+|er+|ah+|like|actually|basically|you know)\b/gi;

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function countFillers(text: string): number {
  return (text.match(FILLER_REGEX) ?? []).length;
}

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

function pickRandomIndex(exclude: number): number {
  if (NO_FREEZE_PROMPTS.length <= 1) return 0;
  let idx = exclude;
  while (idx === exclude) {
    idx = Math.floor(Math.random() * NO_FREEZE_PROMPTS.length);
  }
  return idx;
}

interface NoFreezeStageProps {
  accentId: AccentId;
  onBack: () => void;
  onCompleteChallenge: (spokenSeconds: number) => void;
}

type Phase = "ready" | "prep" | "speaking" | "done";

export function NoFreezeStage({
  accentId,
  onBack,
  onCompleteChallenge,
}: NoFreezeStageProps) {
  const accent = getAccentById(accentId);
  const [promptIndex, setPromptIndex] = useState(0);
  const [duration, setDuration] = useState<45 | 60>(60);
  const [phase, setPhase] = useState<Phase>("ready");
  const [prepLeft, setPrepLeft] = useState(5);
  const [speakLeft, setSpeakLeft] = useState(60);
  const [spokenSeconds, setSpokenSeconds] = useState(0);
  const [showHints, setShowHints] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [micNote, setMicNote] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const recUrlRef = useRef<string | null>(null);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);
  const startMsRef = useRef<number>(0);
  const rewardedRef = useRef(false);

  const activePrompt =
    NO_FREEZE_PROMPTS[promptIndex] ?? NO_FREEZE_PROMPTS[0];

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setSpeechSupported(Boolean(win.SpeechRecognition ?? win.webkitSpeechRecognition));
  }, []);

  const clearRecordedUrl = useCallback(() => {
    if (recUrlRef.current) {
      URL.revokeObjectURL(recUrlRef.current);
      recUrlRef.current = null;
    }
    setRecordedUrl(null);
  }, []);

  const stopHardware = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recogRef.current) {
      try {
        recogRef.current.onresult = null;
        recogRef.current.onerror = null;
        recogRef.current.onend = null;
        recogRef.current.abort();
      } catch {
        // ignore
      }
      recogRef.current = null;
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
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      stopHardware();
      if (recUrlRef.current) {
        URL.revokeObjectURL(recUrlRef.current);
        recUrlRef.current = null;
      }
    };
  }, [stopHardware]);

  const finishSpeaking = useCallback(() => {
    const elapsed = Math.min(
      duration,
      Math.max(0, Math.round((Date.now() - startMsRef.current) / 1000))
    );
    stopHardware();
    setSpokenSeconds(elapsed);
    setPhase("done");
    if (elapsed >= 10 && !rewardedRef.current) {
      rewardedRef.current = true;
      onCompleteChallenge(elapsed);
    }
  }, [duration, onCompleteChallenge, stopHardware]);

  const beginSpeaking = useCallback(async () => {
    clearRecordedUrl();
    setTranscript("");
    setMicNote(null);
    setSpeakLeft(duration);
    startMsRef.current = Date.now();
    rewardedRef.current = false;
    setPhase("speaking");
    playSuccessChime();

    // Start microphone recording (graceful fallback if unavailable/denied)
    if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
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
            recUrlRef.current = url;
            setRecordedUrl(url);
          }
        };
        recorder.start();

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
          audioCtxRef.current = ctx;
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
        setMicNote("Mic unavailable — speak out loud with the timer!");
      }
    } else {
      setMicNote("Mic unavailable — speak out loud with the timer!");
    }

    // Start on-device SpeechRecognition for WPM & filler count
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (Ctor) {
      try {
        const rec = new Ctor();
        rec.lang = accent.languageCode;
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (ev) => {
          if (!ev.results) return;
          const parts: string[] = [];
          for (let i = 0; i < ev.results.length; i++) {
            const txt = ev.results[i]?.[0]?.transcript;
            if (txt) parts.push(txt.trim());
          }
          setTranscript(parts.join(" ").trim());
        };
        rec.onerror = () => {
          // silent fallback — timer and recording still work
        };
        rec.onend = () => {
          // stop gracefully without auto-restarting
        };
        rec.start();
        recogRef.current = rec;
      } catch {
        // optional enhancement
      }
    }
  }, [accent.languageCode, clearRecordedUrl, duration]);

  // 5-second prep countdown
  useEffect(() => {
    if (phase !== "prep") return;
    if (prepLeft <= 0) {
      void beginSpeaking();
      return;
    }
    const id = window.setTimeout(() => {
      playTapChime();
      setPrepLeft((p) => p - 1);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, prepLeft, beginSpeaking]);

  // Speaking countdown
  useEffect(() => {
    if (phase !== "speaking") return;
    if (speakLeft <= 0) {
      finishSpeaking();
      return;
    }
    const id = window.setTimeout(() => {
      setSpeakLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, speakLeft, finishSpeaking]);

  const startPrep = () => {
    stopHardware();
    clearRecordedUrl();
    setTranscript("");
    setMicNote(null);
    setPrepLeft(5);
    setSpeakLeft(duration);
    playTapChime();
    setPhase("prep");
  };

  const resetToReady = (shuffleNext: boolean) => {
    stopHardware();
    clearRecordedUrl();
    setTranscript("");
    setMicNote(null);
    setShowHints(false);
    setSpokenSeconds(0);
    setPhase("ready");
    if (shuffleNext) {
      setPromptIndex((prev) => pickRandomIndex(prev));
    }
  };

  const wordCount = countWords(transcript);
  const fillerCount = countFillers(transcript);
  const wpm =
    spokenSeconds >= 5 && wordCount > 0
      ? Math.round((wordCount / spokenSeconds) * 60)
      : null;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 pb-12">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            stopHardware();
            playTapChime();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2DCD0] bg-white px-3 py-2 text-xs font-bold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-[#DEC994] bg-[#FBF6E8] px-2.5 py-1 text-[11px] font-bold text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#14223E] dark:text-[#E2CB92]">
            <Globe2 className="h-3 w-3" />
            {accent.regionBadge} · {accent.shortLabel}
          </span>
          {phase === "ready" && (
            <div className="inline-flex rounded-xl border border-[#E2DCD0] bg-[#F2EFE7] p-0.5 dark:border-[#1E2B45] dark:bg-[#0C1426]">
              {([45, 60] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    playTapChime();
                    setDuration(sec);
                    setSpeakLeft(sec);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    duration === sec
                      ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#162544]"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Card */}
      <section className="glass-card card-tactile space-y-5 rounded-3xl p-5 sm:p-7">
        {/* Prompt Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0B162C] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#D8BE82] dark:bg-[#162544]">
              <Timer className="h-3 w-3" />
              {duration}s No-Freeze
            </span>
            <span className="rounded-full border border-[#E6E0D3] bg-[#F9F7F2] px-2.5 py-1 text-[10px] font-bold text-slate-600 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300">
              {activePrompt.category}
            </span>
          </div>

          {phase === "ready" && (
            <button
              type="button"
              onClick={() => {
                playTapChime();
                setShowHints(false);
                setPromptIndex((prev) => pickRandomIndex(prev));
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E2DCD0] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#D8BE82]"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Shuffle
            </button>
          )}
        </div>

        {/* Prompt Text */}
        <h1 className="text-xl font-extrabold leading-snug tracking-tight text-[#0B1324] dark:text-[#F4F2EC] sm:text-2xl">
          &ldquo;{activePrompt.prompt}&rdquo;
        </h1>

        {/* READY PHASE */}
        {phase === "ready" && (
          <div className="space-y-4">
            <div>
              <button
                type="button"
                onClick={() => setShowHints((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#8C6B23] dark:text-[#D8BE82]"
              >
                Need 3 quick ideas?
                {showHints ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
              {showHints && (
                <ul className="mt-2 space-y-1.5 rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-3.5 text-xs font-medium text-slate-700 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300">
                  {activePrompt.hints.map((h) => (
                    <li key={h}>• {h}</li>
                  ))}
                </ul>
              )}
            </div>

            <button
              type="button"
              onClick={startPrep}
              className="btn-3d-gold inline-flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-sm font-extrabold"
            >
              <Mic className="h-4.5 w-4.5" />
              Start 5s Prep &amp; Speak
            </button>
            <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
              100% offline · self-practice (no AI score) · keep talking until
              the timer hits 0
            </p>
          </div>
        )}

        {/* PREP PHASE */}
        {phase === "prep" && (
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
              Take a breath &amp; gather one thought
            </p>
            <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-[#C29F52] bg-[#FBF6E8] text-4xl font-extrabold tabular-nums text-[#0B1324] dark:border-[#D8BE82] dark:bg-[#101B33] dark:text-[#F4F2EC]">
              {prepLeft}
            </div>
            <button
              type="button"
              onClick={() => resetToReady(false)}
              className="rounded-xl border border-[#E2DCD0] bg-white px-4 py-2 text-xs font-bold text-slate-600 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300"
            >
              Cancel
            </button>
          </div>
        )}

        {/* SPEAKING PHASE */}
        {phase === "speaking" && (
          <div className="flex flex-col items-center gap-4 py-3 text-center">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
              Speak nonstop
            </div>

            <div className="text-5xl font-extrabold tabular-nums text-[#0B1324] dark:text-[#F4F2EC]">
              {formatTimer(speakLeft)}
            </div>

            <div className="flex w-full max-w-xs items-center gap-2 rounded-full border border-[#E6E0D3] bg-[#F9F7F2] px-3 py-1.5 dark:border-[#1E2B45] dark:bg-[#080F1E]">
              <Mic className="h-3.5 w-3.5 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E6E0D3] dark:bg-[#1E2B45]">
                <div
                  className="h-full w-full origin-left rounded-full bg-emerald-500 transition-transform duration-75 ease-out"
                  style={{
                    transform: `scaleX(${Math.max(0.08, Math.min(1, micLevel))})`,
                  }}
                />
              </div>
              {speechSupported && (
                <span className="shrink-0 text-[10px] font-bold tabular-nums text-slate-600 dark:text-slate-300">
                  {wordCount} {wordCount === 1 ? "word" : "words"}
                </span>
              )}
            </div>

            {micNote && (
              <p className="text-xs text-[#7A5B1A] dark:text-[#E2CB92]">
                {micNote}
              </p>
            )}

            <button
              type="button"
              onClick={finishSpeaking}
              className="inline-flex items-center gap-2 rounded-2xl bg-rose-600 px-6 py-3 text-sm font-extrabold text-white transition hover:bg-rose-700"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Finish Early
            </button>
          </div>
        )}

        {/* DONE PHASE */}
        {phase === "done" && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-3 dark:border-[#1E2B45] dark:bg-[#080F1E]">
                <p className="text-xl font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                  {spokenSeconds}s
                </p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Time Spoken
                </p>
              </div>
              <div className="rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-3 dark:border-[#1E2B45] dark:bg-[#080F1E]">
                <p className="text-xl font-extrabold text-[#8C6B23] dark:text-[#D8BE82]">
                  {wpm ? `~${wpm}` : "—"}
                </p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Words / Min
                </p>
              </div>
              <div
                className={`rounded-2xl border p-3 ${
                  transcript && fillerCount <= 2
                    ? "border-emerald-300 bg-emerald-50 dark:border-emerald-500/35 dark:bg-emerald-500/15"
                    : "border-[#E6E0D3] bg-[#F9F7F2] dark:border-[#1E2B45] dark:bg-[#080F1E]"
                }`}
              >
                <p
                  className={`text-xl font-extrabold ${
                    transcript && fillerCount <= 2
                      ? "text-emerald-700 dark:text-emerald-300"
                      : "text-[#0B1324] dark:text-[#F4F2EC]"
                  }`}
                >
                  {transcript ? fillerCount : "—"}
                </p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Fillers
                </p>
              </div>
            </div>

            {recordedUrl && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Replay Your Take
                </p>
                <audio controls src={recordedUrl} className="w-full" />
              </div>
            )}

            {transcript && (
              <div className="rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-3.5 text-xs leading-relaxed text-slate-700 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300">
                <p className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
                  What the mic heard ({wordCount} {wordCount === 1 ? "word" : "words"})
                </p>
                &ldquo;{transcript}&rdquo;
              </div>
            )}

            <p className="text-center text-xs font-medium text-slate-600 dark:text-slate-400">
              {spokenSeconds >= 30
                ? "Awesome job keeping your voice going! That builds real speaking reflex."
                : spokenSeconds >= 10
                  ? "Solid warm-up — next round, aim to push past 30 seconds nonstop."
                  : "Short take — tap Try Same Prompt and aim for at least 10 seconds."}
            </p>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  playTapChime();
                  resetToReady(true);
                }}
                className="btn-3d-gold inline-flex flex-1 items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-extrabold"
              >
                <Shuffle className="h-4 w-4" />
                Next Prompt
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapChime();
                  resetToReady(false);
                }}
                className="btn-3d-surface inline-flex items-center justify-center gap-2 rounded-2xl border border-[#E2DCD0] bg-white px-5 py-3 text-sm font-extrabold text-[#0B1324] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC]"
              >
                <RotateCcw className="h-4 w-4" />
                Try Again
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
