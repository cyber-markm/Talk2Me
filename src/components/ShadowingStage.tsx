"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Globe2,
  Mic,
  Play,
  Square,
  Volume2,
  WifiOff,
} from "lucide-react";
import { getAccentById } from "@/lib/accents";
import { NATIVE_LANGUAGE_OPTIONS } from "@/lib/languages";
import offlineAudioManifest from "@/lib/offline-audio-manifest.json";
import { SHADOWING_DIALOGUES } from "@/lib/shadowing";
import type { AccentId, NativeLanguageId } from "@/lib/types";

const OFFLINE_SHADOWING: Record<string, Record<string, string>> =
  (offlineAudioManifest as { shadowing?: Record<string, Record<string, string>> })
    .shadowing ?? {};

interface ShadowingStageProps {
  accentId: AccentId;
  nativeLanguage: NativeLanguageId;
  savedPhrases: string[];
  onChangeNativeLanguage: (lang: NativeLanguageId) => void;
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

export function ShadowingStage({
  accentId,
  nativeLanguage,
  savedPhrases,
  onChangeNativeLanguage,
  onBack,
  onPracticeComplete,
  onTogglePhrasebookItem,
  onOpenPhrasebook,
}: ShadowingStageProps) {
  const accent = getAccentById(accentId);
  const [dialogueIndex, setDialogueIndex] = useState(0);
  const [speechSpeed, setSpeechSpeed] = useState<"normal" | "slow">("normal");
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [recordingLine, setRecordingLine] = useState<number | null>(null);
  const [recordedUrls, setRecordedUrls] = useState<Record<string, string>>({});
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<{ message: string; saved: boolean } | null>(
    null
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const seqRef = useRef(0);
  const chainTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const urlsRef = useRef<Record<string, string>>({});

  const activeDialogue = SHADOWING_DIALOGUES[dialogueIndex] ?? SHADOWING_DIALOGUES[0];
  const dialogueAudio = OFFLINE_SHADOWING[activeDialogue.id] ?? {};
  const hasOfflineDialogue = Object.keys(dialogueAudio).length > 0;
  const savedSet = new Set(savedPhrases.map((p) => p.trim().toLowerCase()));
  const tipText =
    nativeLanguage === "tagalog"
      ? activeDialogue.tagalogTip
      : activeDialogue.bisayaTip;
  const tipLabel = nativeLanguage === "tagalog" ? "Tagalog Tip" : "Bisaya Tip";
  const isDone = completedIds.includes(activeDialogue.id);
  const rate = speechSpeed === "slow" ? 0.8 : 1.0;

  const getAudioEl = () => {
    if (!audioRef.current) {
      const el = new Audio();
      el.preload = "auto";
      el.setAttribute("playsinline", "");
      audioRef.current = el;
    }
    return audioRef.current;
  };

  const stopAudio = () => {
    seqRef.current += 1;
    if (chainTimerRef.current !== null) {
      clearTimeout(chainTimerRef.current);
      chainTimerRef.current = null;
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
    setPlayingKey(null);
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
    setRecordingLine(null);
  };

  useEffect(() => {
    return () => {
      stopAudio();
      stopRecording();
      if (audioRef.current) {
        audioRef.current.removeAttribute("src");
        audioRef.current = null;
      }
      if (toastTimerRef.current !== null) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      Object.values(urlsRef.current).forEach((u) => URL.revokeObjectURL(u));
      urlsRef.current = {};
    };
  }, []);

  const playSingleLineInternal = (
    lineIdx: number,
    seq: number,
    onComplete: () => void
  ) => {
    const line = activeDialogue.lines[lineIdx];
    if (!line || seq !== seqRef.current) {
      onComplete();
      return;
    }
    const staticUrl = dialogueAudio[String(lineIdx)];

    const fallbackSpeak = () => {
      if (seq !== seqRef.current) return;
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        onComplete();
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(line.text);
        u.lang = accent.languageCode;
        u.rate = speechSpeed === "slow" ? 0.78 : 0.94;
        const voices = window.speechSynthesis.getVoices();
        const match =
          voices.find(
            (v) => v.lang.toLowerCase() === accent.languageCode.toLowerCase()
          ) ?? voices.find((v) => v.lang.toLowerCase().startsWith("en-"));
        if (match) u.voice = match;
        u.onend = () => {
          if (seq === seqRef.current) onComplete();
        };
        u.onerror = () => {
          if (seq === seqRef.current) onComplete();
        };
        window.speechSynthesis.speak(u);
      } catch {
        onComplete();
      }
    };

    if (staticUrl) {
      const el = getAudioEl();
      el.onended = () => {
        if (seq === seqRef.current) onComplete();
      };
      el.onerror = fallbackSpeak;
      el.playbackRate = rate;
      el.src = staticUrl;
      void el.play().catch(fallbackSpeak);
      return;
    }

    fallbackSpeak();
  };

  const handlePlayLine = (lineIdx: number) => {
    const key = `line-${lineIdx}`;
    if (playingKey === key) {
      stopAudio();
      return;
    }
    stopRecording();
    stopAudio();
    const seq = seqRef.current;
    setPlayingKey(key);
    playSingleLineInternal(lineIdx, seq, () => {
      if (seq === seqRef.current) setPlayingKey(null);
    });
  };

  const handlePlayFull = () => {
    if (playingKey === "full") {
      stopAudio();
      return;
    }
    stopRecording();
    stopAudio();
    const seq = seqRef.current;
    setPlayingKey("full");

    const playAt = (idx: number) => {
      if (seq !== seqRef.current) return;
      if (idx >= activeDialogue.lines.length) {
        setPlayingKey(null);
        return;
      }
      playSingleLineInternal(idx, seq, () => {
        if (seq !== seqRef.current) return;
        if (idx + 1 >= activeDialogue.lines.length) {
          setPlayingKey(null);
          return;
        }
        chainTimerRef.current = setTimeout(() => {
          chainTimerRef.current = null;
          playAt(idx + 1);
        }, 450);
      });
    };

    playAt(0);
  };

  const startEchoRecord = async (lineIdx: number) => {
    if (recordingLine === lineIdx) {
      stopRecording();
      return;
    }
    stopAudio();
    stopRecording();
    setMicError(null);
    const storageKey = `${activeDialogue.id}:${lineIdx}`;

    if (typeof navigator === "undefined" || !navigator.mediaDevices) {
      setMicError(
        "Microphone isn't available here — you can still echo each line out loud."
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
          if (urlsRef.current[storageKey]) {
            URL.revokeObjectURL(urlsRef.current[storageKey]);
          }
          const url = URL.createObjectURL(blob);
          urlsRef.current[storageKey] = url;
          setRecordedUrls((prev) => ({ ...prev, [storageKey]: url }));
        }
      };
      recorder.start();
      setRecordingLine(lineIdx);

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
        "Microphone access was denied — you can still echo each line out loud."
      );
    }
  };

  const handleToggleSave = (text: string, tip: string) => {
    const saved = onTogglePhrasebookItem({
      kind: "word",
      phrase: text,
      note: tip,
      sourceTitle: activeDialogue.title,
    });
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    setToast({
      message: saved ? "Saved to Phrasebook" : "Removed from Phrasebook",
      saved,
    });
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setToast(null);
    }, 2500);
  };

  const handleMarkDone = () => {
    stopAudio();
    stopRecording();
    if (!completedIds.includes(activeDialogue.id)) {
      const next = [...completedIds, activeDialogue.id];
      setCompletedIds(next);
      if (completedIds.length === 0) onPracticeComplete();
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 pb-14">
      {/* Top row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            stopAudio();
            stopRecording();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold text-slate-600 transition hover:bg-[#EAE5D9] hover:text-[#0B1324] dark:text-slate-300 dark:hover:bg-[#121D35] dark:hover:text-[#F4F2EC]"
        >
          <ArrowLeft className="h-4 w-4" />
          All Modes
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#E2DCD0] bg-white p-1 dark:border-[#1E2B45] dark:bg-[#0C1426]">
            {NATIVE_LANGUAGE_OPTIONS.map((opt) => {
              const active = nativeLanguage === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeNativeLanguage(opt.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                    active
                      ? "bg-[#0B162C] text-[#F6F3EC] shadow-xs dark:bg-[#14223E] dark:text-[#F4F2EC] dark:ring-1 dark:ring-[#C9A962]/60"
                      : "text-slate-600 hover:text-[#0B1324] dark:text-slate-300 dark:hover:text-[#F4F2EC]"
                  }`}
                >
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>

          <span className="inline-flex items-center gap-1 rounded-full border border-[#DEC994] bg-[#FBF6E8] px-2.5 py-1 text-[11px] font-bold text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#14223E] dark:text-[#E2CB92]">
            <Globe2 className="h-3 w-3" />
            {accent.regionBadge} · {accent.shortLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DEC994] bg-[#FBF6E8] px-3 py-1 text-xs font-bold text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#C9A962]/12 dark:text-[#E2CB92]">
            {hasOfflineDialogue ? (
              <>
                <Volume2 className="h-3.5 w-3.5" />
                Natural Offline Voice
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5" />
                100% Offline
              </>
            )}
          </span>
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

      {/* Header + Dialogue Selector */}
      <section className="glass-card space-y-4 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
              Shadowing{" "}
              <span className="text-[#8C6B23] dark:text-[#D8BE82]">Studio</span>
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
              Self-practice mode (no AI score) — listen to natural native
              rhythm, echo each line, and compare your voice side-by-side.
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] p-0.5 dark:border-[#1E2B45] dark:bg-[#080F1E]">
            {(["normal", "slow"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  if (mode !== speechSpeed) {
                    stopAudio();
                    setSpeechSpeed(mode);
                  }
                }}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                  speechSpeed === mode
                    ? "bg-white text-[#0B1324] shadow-xs dark:bg-[#162544] dark:text-[#F4F2EC]"
                    : "text-slate-500 hover:text-[#0B1324] dark:text-slate-400"
                }`}
              >
                {mode === "normal" ? "Normal" : "Slow (0.8x)"}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {SHADOWING_DIALOGUES.map((d, idx) => {
            const active = idx === dialogueIndex;
            const done = completedIds.includes(d.id);
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  stopAudio();
                  stopRecording();
                  setDialogueIndex(idx);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                  active
                    ? "border-[#0B162C] bg-[#0B162C] text-[#F6F3EC] shadow-xs dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#F4F2EC]"
                    : "border-[#E6E0D3] bg-[#F9F7F2] text-slate-700 hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300 dark:hover:bg-[#121D35]"
                }`}
              >
                {done && (
                  <Check className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                )}
                {d.title}
              </button>
            );
          })}
        </div>
      </section>

      {/* Dialogue Stage */}
      <section className="glass-card space-y-4 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#F2EFE7] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0B162C] dark:bg-[#121D35] dark:text-slate-300">
                {activeDialogue.tag} · {activeDialogue.accentLabel}
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-[#0B1324] dark:text-[#F4F2EC] sm:text-2xl">
              {activeDialogue.title}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
              {activeDialogue.description}
            </p>
          </div>

          <button
            type="button"
            onClick={handlePlayFull}
            className="gold-shimmer inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#0B162C] px-4 py-2.5 text-xs font-extrabold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
          >
            {playingKey === "full" ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop Full Play
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                Play Full Dialogue
              </>
            )}
          </button>
        </div>

        <div className="rounded-2xl border border-[#DEC994] bg-[#FBF6E8] px-4 py-3 text-xs leading-relaxed text-[#6B5016] dark:border-[#C9A962]/25 dark:bg-[#C9A962]/10 dark:text-[#E2CB92] sm:text-sm">
          <strong>{tipLabel}:</strong> {tipText}
        </div>

        {micError && (
          <p className="rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-3 py-2 text-xs font-medium text-[#6B5016] dark:border-[#C9A962]/30 dark:bg-[#C9A962]/10 dark:text-[#E2CB92]">
            {micError}
          </p>
        )}

        <div className="space-y-3">
          {activeDialogue.lines.map((line, idx) => {
            const lineKey = `line-${idx}`;
            const isPlaying = playingKey === lineKey;
            const isRec = recordingLine === idx;
            const recUrl = recordedUrls[`${activeDialogue.id}:${idx}`];
            const isSaved = savedSet.has(line.text.trim().toLowerCase());

            return (
              <div
                key={`${activeDialogue.id}-${idx}`}
                className="space-y-3 rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1A2640] dark:bg-[#080F1E]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-md bg-[#0B162C] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#D8BE82] dark:bg-[#162544]">
                    Line {idx + 1} · {line.speaker}
                  </span>

                  <button
                    type="button"
                    aria-pressed={isSaved}
                    onClick={() => handleToggleSave(line.text, line.focusTip)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                      isSaved
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:border-rose-500/40 dark:hover:bg-rose-950/40 dark:hover:text-rose-200"
                        : "border-[#E2DCD0] bg-white text-slate-700 hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300"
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

                <p className="text-base font-extrabold leading-snug text-[#0B1324] dark:text-[#F4F2EC] sm:text-lg">
                  &ldquo;{line.text}&rdquo;
                </p>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                  <span className="font-bold text-[#8C6B23] dark:text-[#D8BE82]">
                    Stress:
                  </span>
                  {line.stressWords.map((sw) => (
                    <span
                      key={sw}
                      className="rounded-md border border-[#DEC994]/80 bg-[#FBF6E8] px-1.5 py-0.5 font-semibold text-[#6B5016] dark:border-[#C9A962]/25 dark:bg-[#C9A962]/10 dark:text-[#E2CB92]"
                    >
                      {sw}
                    </span>
                  ))}
                  <span className="ml-1">{line.focusTip}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => handlePlayLine(idx)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                      isPlaying
                        ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#E2CB92]"
                        : "border-[#E2DCD0] bg-white text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC]"
                    }`}
                  >
                    {isPlaying ? (
                      <Square className="h-3 w-3 fill-current text-[#8C6B23] dark:text-[#D8BE82]" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-[#8C6B23] dark:text-[#D8BE82]" />
                    )}
                    {isPlaying ? "Stop" : "Listen"}
                  </button>

                  <button
                    type="button"
                    onClick={() => void startEchoRecord(idx)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                      isRec
                        ? "bg-rose-600 text-white hover:bg-rose-700"
                        : "bg-[#0B162C] text-[#F6F3EC] hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
                    }`}
                  >
                    {isRec ? (
                      <>
                        <Square className="h-3 w-3 fill-current" />
                        Stop
                      </>
                    ) : (
                      <>
                        <Mic className="h-3.5 w-3.5" />
                        {recUrl ? "Echo Again" : "Echo & Record"}
                      </>
                    )}
                  </button>

                  {isRec && (
                    <div className="flex items-center gap-2 rounded-full border border-[#E6E0D3] bg-white px-3 py-1 dark:border-[#1E2B45] dark:bg-[#0C1426]">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
                      <div className="h-2 w-16 overflow-hidden rounded-full bg-[#E6E0D3] dark:bg-[#1E2B45]">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-75"
                          style={{ width: `${Math.max(10, micLevel * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {recUrl && (
                  <div className="pt-1">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Compare Your Echo
                    </p>
                    <audio controls src={recUrl} className="w-full" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex justify-end border-t border-[#E6E0D3] pt-4 dark:border-[#1A2640]">
          <button
            type="button"
            onClick={handleMarkDone}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B162C] px-5 py-2.5 text-xs font-bold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
          >
            {isDone ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            {isDone ? "Dialogue Practiced" : "Mark Dialogue Practiced"}
          </button>
        </div>
      </section>
    </div>
  );
}
