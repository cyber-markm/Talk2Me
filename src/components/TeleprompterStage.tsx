"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  Edit3,
  Lightbulb,
  Loader2,
  Mic,
  MicOff,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Square,
  Sun,
  Target,
  Trash2,
  Video,
  VideoOff,
  Volume2,
  Wand2,
  WifiOff,
} from "lucide-react";
import { NATIVE_LANGUAGE_OPTIONS } from "@/lib/languages";
import {
  deleteCustomScript,
  loadCustomScripts,
  saveCustomScript,
} from "@/lib/local-progress";
import { useWakeLock } from "@/hooks/useWakeLock";
import { shareOrDownloadScorecard } from "@/lib/share-card";
import {
  TELEPROMPTER_SCRIPTS,
  countWords,
  getTeleprompterScriptById,
} from "@/lib/teleprompter-scripts";
import type {
  NativeLanguageId,
  SavedTeleprompterScript,
  TeleprompterFeedback,
  TeleprompterRoleId,
} from "@/lib/types";

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0?: { transcript?: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const FILLER_REGEX = /\b(um+|uh+|er+|ah+|like|actually|basically|you know)\b/gi;

function countFillers(text: string): {
  total: number;
  breakdown: Record<string, number>;
  words: number;
} {
  const breakdown: Record<string, number> = {};
  let total = 0;
  const matches = text.match(FILLER_REGEX) ?? [];
  for (const raw of matches) {
    const key = raw.toLowerCase();
    const norm =
      key.startsWith("um")
        ? "um"
        : key.startsWith("uh")
          ? "uh"
          : key.startsWith("er")
            ? "er"
            : key.startsWith("ah")
              ? "ah"
              : key;
    breakdown[norm] = (breakdown[norm] ?? 0) + 1;
    total += 1;
  }
  const words = countWords(text);
  return { total, breakdown, words };
}

type PrompterPhase = "idle" | "countdown" | "rolling" | "paused" | "review";
type TextSizeKey = "sm" | "md" | "lg";

interface TeleprompterStageProps {
  nativeLanguage: NativeLanguageId;
  onChangeNativeLanguage: (lang: NativeLanguageId) => void;
  apiConfigured: boolean | null;
  isOnline: boolean;
  streakDays?: number;
  onBack: () => void;
  onPracticeComplete: () => void;
  onSaveTake: (take: {
    roleTitle: string;
    targetWpm: number;
    durationSeconds: number;
    scriptText: string;
    feedback: TeleprompterFeedback;
  }) => void;
}

const FONT_CLASSES: Record<TextSizeKey, string> = {
  sm: "text-xl leading-[1.65] sm:text-2xl sm:leading-[1.65]",
  md: "text-2xl leading-[1.6] sm:text-3xl sm:leading-[1.6]",
  lg: "text-3xl leading-[1.55] sm:text-4xl sm:leading-[1.55]",
};

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Could not encode recorded audio."));
        return;
      }
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read recorded audio."));
    reader.readAsDataURL(blob);
  });
}

function scoreBadgeTone(score: number): string {
  if (score >= 85) return "text-emerald-700 dark:text-emerald-300";
  if (score >= 70) return "text-[#8C6B23] dark:text-[#D8BE82]";
  if (score >= 50) return "text-slate-700 dark:text-slate-300";
  return "text-slate-600 dark:text-slate-400";
}

function barFillTone(score: number): string {
  if (score >= 85) return "bg-emerald-600 dark:bg-emerald-400";
  if (score >= 70) return "bg-[#0B162C] dark:bg-[#D8BE82]";
  if (score >= 50) return "bg-slate-500 dark:bg-slate-400";
  return "bg-slate-400 dark:bg-slate-500";
}

function speedLabel(wpm: number): string {
  if (wpm < 120) return "Slow";
  if (wpm < 140) return "Steady";
  if (wpm < 168) return "Normal";
  if (wpm < 195) return "Fast";
  return "Very Fast";
}

export function TeleprompterStage({
  nativeLanguage,
  onChangeNativeLanguage,
  apiConfigured,
  isOnline,
  streakDays,
  onBack,
  onPracticeComplete,
  onSaveTake,
}: TeleprompterStageProps) {
  const initialRole = TELEPROMPTER_SCRIPTS[0];

  const [roleId, setRoleId] = useState<TeleprompterRoleId>(initialRole.id);
  const [title, setTitle] = useState(initialRole.title);
  const [scriptText, setScriptText] = useState(initialRole.script);
  const [deliveryCue, setDeliveryCue] = useState(initialRole.deliveryCue);
  const [wpm, setWpm] = useState(initialRole.defaultWpm);
  const [textSize, setTextSize] = useState<TextSizeKey>("md");
  const [darkPrompter, setDarkPrompter] = useState(true);
  const [recordAudio, setRecordAudio] = useState(true);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isEditingScript, setIsEditingScript] = useState(false);
  const [customScripts, setCustomScripts] = useState<SavedTeleprompterScript[]>(
    []
  );
  const [customScriptTitle, setCustomScriptTitle] = useState("");
  const [scriptSavedNotice, setScriptSavedNotice] = useState(false);
  const [speechRecSupported, setSpeechRecSupported] = useState(false);
  const [fillerCheckEnabled, setFillerCheckEnabled] = useState(true);
  const [fillerCounts, setFillerCounts] = useState<Record<string, number>>({});
  const [spokenWords, setSpokenWords] = useState(0);
  const [shareState, setShareState] = useState<"idle" | "saving" | "done">(
    "idle"
  );

  // Script generator
  const [customTopic, setCustomTopic] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  // Teleprompter runtime
  const [phase, setPhase] = useState<PrompterPhase>("idle");
  const [countdown, setCountdown] = useState(3);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [micWarning, setMicWarning] = useState<string | null>(null);

  // Take review & AI scoring
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [scoringLoading, setScoringLoading] = useState(false);
  const [scoringError, setScoringError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<TeleprompterFeedback | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);
  const scrollPosRef = useRef(0);
  const maxScrollRef = useRef(0);
  const wpmRef = useRef(wpm);
  const phaseRef = useRef<PrompterPhase>(phase);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef(0);

  // Audio recording refs
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number | null>(null);
  const recordedMimeRef = useRef("audio/webm");
  const recordedUrlRef = useRef<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoStreamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalTranscriptRef = useRef("");

  useEffect(() => {
    setCustomScripts(loadCustomScripts());
    if (typeof window !== "undefined") {
      const w = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      setSpeechRecSupported(
        Boolean(w.SpeechRecognition || w.webkitSpeechRecognition)
      );
    }
  }, []);

  const stopFillerRecognition = useCallback(() => {
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
  }, []);

  const startFillerRecognition = useCallback(() => {
    if (!fillerCheckEnabled || !recordAudio || typeof window === "undefined") {
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    stopFillerRecognition();
    try {
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";
      rec.onresult = (ev) => {
        let interim = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const res = ev.results[i];
          const text = res?.[0]?.transcript ?? "";
          if (res?.isFinal) {
            finalTranscriptRef.current += ` ${text}`;
          } else {
            interim += ` ${text}`;
          }
        }
        const combined = `${finalTranscriptRef.current} ${interim}`.trim();
        const stats = countFillers(combined);
        setFillerCounts(stats.breakdown);
        setSpokenWords(stats.words);
      };
      rec.onerror = () => {
        // silently degrade if dual mic capture is unsupported on device
      };
      rec.onend = () => {
        if (phaseRef.current === "rolling" && recognitionRef.current === rec) {
          try {
            rec.start();
          } catch {
            // ignore restart error
          }
        }
      };
      recognitionRef.current = rec;
      rec.start();
    } catch {
      recognitionRef.current = null;
    }
  }, [fillerCheckEnabled, recordAudio, stopFillerRecognition]);

  useEffect(() => {
    wpmRef.current = wpm;
  }, [wpm]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const activeRole = useMemo(() => getTeleprompterScriptById(roleId), [roleId]);
  const wordCount = useMemo(() => countWords(scriptText), [scriptText]);

  const cleanupTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (countdownTimerRef.current !== null) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    lastFrameRef.current = null;
  }, []);

  const cleanupAudioHardware = useCallback(() => {
    if (meterRafRef.current !== null) {
      cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const clearRecordedUrl = useCallback(() => {
    if (recordedUrlRef.current) {
      URL.revokeObjectURL(recordedUrlRef.current);
      recordedUrlRef.current = null;
    }
    setRecordedUrl(null);
  }, []);

  const resetScrollPosition = useCallback(() => {
    scrollPosRef.current = 0;
    setScrollProgress(0);
    if (viewportRef.current) {
      viewportRef.current.scrollTop = 0;
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (videoStreamRef.current) {
      videoStreamRef.current.getTracks().forEach((t) => t.stop());
      videoStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraEnabled(false);
  }, []);

  const toggleCamera = useCallback(async () => {
    setCameraError(null);
    if (cameraEnabled) {
      stopCamera();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera preview isn't available in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      videoStreamRef.current = stream;
      setCameraEnabled(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        "Camera permission was blocked. You can still read without camera preview."
      );
      setCameraEnabled(false);
    }
  }, [cameraEnabled, stopCamera]);

  useEffect(() => {
    if (cameraEnabled && videoRef.current && videoStreamRef.current) {
      videoRef.current.srcObject = videoStreamRef.current;
    }
  }, [cameraEnabled]);

  useEffect(() => {
    return () => {
      cleanupTimers();
      cleanupAudioHardware();
      stopFillerRecognition();
      if (videoStreamRef.current) {
        videoStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
      }
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, [cleanupAudioHardware, cleanupTimers]);

  const selectRole = (newRoleId: TeleprompterRoleId) => {
    cleanupTimers();
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
    }
    cleanupAudioHardware();
    clearRecordedUrl();

    const preset = getTeleprompterScriptById(newRoleId);
    setRoleId(preset.id);
    setTitle(preset.title);
    setScriptText(preset.script);
    setDeliveryCue(preset.deliveryCue);
    setWpm(preset.defaultWpm);
    setPhase("idle");
    setElapsedSeconds(0);
    elapsedRef.current = 0;
    setFeedback(null);
    setScoringError(null);
    setGenError(null);
    setMicWarning(null);
    resetScrollPosition();
  };

  const handleGenerateScript = async () => {
    setGenError(null);
    setIsGenerating(true);
    try {
      const res = await fetch("/api/teleprompter/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roleId,
          customTopic,
          nativeLanguage,
          cebuanoCoaching: true,
        }),
      });
      const data = (await res.json()) as {
        title?: string;
        script?: string;
        deliveryCue?: string;
        suggestedWpm?: number;
        error?: string;
      };
      if (!res.ok || !data.script) {
        throw new Error(data.error || "Could not generate script.");
      }

      setTitle(data.title || `${activeRole.roleLabel} Script`);
      setScriptText(data.script);
      if (data.deliveryCue) setDeliveryCue(data.deliveryCue);
      if (typeof data.suggestedWpm === "number") setWpm(data.suggestedWpm);
      setIsEditingScript(false);
      setFeedback(null);
      setScoringError(null);
      clearRecordedUrl();
      resetScrollPosition();
      setPhase("idle");
    } catch (err) {
      setGenError(
        err instanceof Error ? err.message : "Failed to generate script."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const scoreRecording = useCallback(
    async (blob: Blob, durationSeconds: number) => {
      if (!isOnline) {
        setScoringError(null);
        setScoringLoading(false);
        return;
      }

      setScoringLoading(true);
      setScoringError(null);
      setFeedback(null);

      try {
        const audioBase64 = await blobToBase64(blob);
        const res = await fetch("/api/teleprompter/score", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audioBase64,
            mimeType: blob.type || recordedMimeRef.current,
            scriptText,
            roleTitle: `${activeRole.roleLabel} — ${title}`,
            targetWpm: wpmRef.current,
            durationSeconds,
            nativeLanguage,
            cebuanoCoaching: true,
          }),
        });

        const data = (await res.json()) as {
          feedback?: TeleprompterFeedback;
          error?: string;
        };

        if (!res.ok || !data.feedback) {
          throw new Error(data.error || "Could not score this take.");
        }

        setFeedback(data.feedback);
        onSaveTake({
          roleTitle: `${activeRole.roleLabel} — ${title}`,
          targetWpm: wpmRef.current,
          durationSeconds,
          scriptText,
          feedback: data.feedback,
        });
      } catch (err) {
        setScoringError(
          err instanceof Error
            ? err.message
            : "Could not score your audio take right now."
        );
      } finally {
        setScoringLoading(false);
      }
    },
    [activeRole.roleLabel, isOnline, nativeLanguage, onSaveTake, scriptText, title]
  );

  const finishTake = useCallback(() => {
    cleanupTimers();
    stopFillerRecognition();
    const duration = elapsedRef.current;
    setPhase("review");
    onPracticeComplete();

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recordedMimeRef.current,
        });
        chunksRef.current = [];
        cleanupAudioHardware();
        if (blob.size > 1500) {
          const url = URL.createObjectURL(blob);
          recordedUrlRef.current = url;
          setRecordedUrl(url);
          void scoreRecording(blob, Math.max(1, duration));
        } else {
          setScoringError(
            "Recording was very short—try reading a few sentences to get your AI delivery scorecard."
          );
        }
      };
      try {
        recorder.stop();
      } catch {
        cleanupAudioHardware();
      }
    } else {
      cleanupAudioHardware();
    }
  }, [cleanupAudioHardware, cleanupTimers, onPracticeComplete, scoreRecording]);

  const startScrollLoop = useCallback(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport || !content) return;

    const recomputeBounds = () => {
      maxScrollRef.current = Math.max(
        1,
        content.scrollHeight - viewport.clientHeight
      );
    };
    recomputeBounds();
    lastFrameRef.current = performance.now();

    const step = (now: number) => {
      if (phaseRef.current !== "rolling") return;
      recomputeBounds();
      const dt = Math.min(0.1, (now - (lastFrameRef.current ?? now)) / 1000);
      lastFrameRef.current = now;

      const words = Math.max(1, countWords(scriptText));
      const totalSecondsAtWpm = Math.max(8, (words / wpmRef.current) * 60);
      const pxPerSec = maxScrollRef.current / totalSecondsAtWpm;

      scrollPosRef.current += pxPerSec * dt;
      viewport.scrollTop = scrollPosRef.current;

      const pct = Math.min(100, (scrollPosRef.current / maxScrollRef.current) * 100);
      setScrollProgress(pct);

      if (scrollPosRef.current >= maxScrollRef.current) {
        finishTake();
        return;
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }, [finishTake, scriptText]);

  const startTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      elapsedRef.current += 1;
      setElapsedSeconds(elapsedRef.current);
    }, 1000);
  }, []);

  const setupMicrophone = useCallback(async () => {
    if (!recordAudio) return true;
    setMicWarning(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicWarning(
        "Microphone is unavailable in this browser—scrolling without recording."
      );
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      // Pick best supported MediaRecorder MIME type
      let mimeType = "audio/webm";
      if (typeof MediaRecorder !== "undefined") {
        if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
          mimeType = "audio/webm;codecs=opus";
        } else if (MediaRecorder.isTypeSupported("audio/webm")) {
          mimeType = "audio/webm";
        } else if (MediaRecorder.isTypeSupported("audio/mp4")) {
          mimeType = "audio/mp4";
        } else if (MediaRecorder.isTypeSupported("audio/ogg;codecs=opus")) {
          mimeType = "audio/ogg;codecs=opus";
        }
      }
      recordedMimeRef.current = mimeType.split(";")[0];
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream, { mimeType });
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };
      mediaRecorderRef.current = recorder;

      // Mic volume bar
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        source.connect(analyser);
        audioCtxRef.current = ctx;

        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          if (!mediaStreamRef.current) return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          setMicLevel(Math.min(1, sum / data.length / 75));
          meterRafRef.current = requestAnimationFrame(tick);
        };
        meterRafRef.current = requestAnimationFrame(tick);
      }

      return true;
    } catch {
      setMicWarning(
        "Microphone permission denied—you can still read along with the teleprompter."
      );
      return false;
    }
  }, [recordAudio]);

  const handleStartCountdown = async (overrideWpm?: number) => {
    if (typeof overrideWpm === "number") {
      setWpm(overrideWpm);
      wpmRef.current = overrideWpm;
    }
    setIsEditingScript(false);
    cleanupTimers();
    clearRecordedUrl();
    setFeedback(null);
    setScoringError(null);
    setElapsedSeconds(0);
    elapsedRef.current = 0;
    finalTranscriptRef.current = "";
    setFillerCounts({});
    setSpokenWords(0);
    resetScrollPosition();

    const micReady = await setupMicrophone();

    setPhase("countdown");
    setCountdown(3);
    let current = 3;

    countdownTimerRef.current = setInterval(() => {
      current -= 1;
      if (current > 0) {
        setCountdown(current);
      } else {
        if (countdownTimerRef.current) {
          clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
        setPhase("rolling");
        phaseRef.current = "rolling";
        if (
          micReady &&
          mediaRecorderRef.current &&
          mediaRecorderRef.current.state === "inactive"
        ) {
          try {
            mediaRecorderRef.current.start(250);
          } catch {
            // continue scrolling even if recorder fails
          }
        }
        startTimer();
        startScrollLoop();
        startFillerRecognition();
      }
    }, 850);
  };

  const handlePauseResume = () => {
    if (phase === "rolling") {
      cleanupTimers();
      stopFillerRecognition();
      setPhase("paused");
      phaseRef.current = "paused";
      if (mediaRecorderRef.current?.state === "recording") {
        try {
          mediaRecorderRef.current.pause();
        } catch {
          // ignore
        }
      }
    } else if (phase === "paused") {
      setPhase("rolling");
      phaseRef.current = "rolling";
      if (mediaRecorderRef.current?.state === "paused") {
        try {
          mediaRecorderRef.current.resume();
        } catch {
          // ignore
        }
      }
      startTimer();
      startScrollLoop();
      startFillerRecognition();
    }
  };

  const handleRestart = () => {
    cleanupTimers();
    stopFillerRecognition();
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
    }
    cleanupAudioHardware();
    clearRecordedUrl();
    setPhase("idle");
    setElapsedSeconds(0);
    elapsedRef.current = 0;
    finalTranscriptRef.current = "";
    setFillerCounts({});
    setSpokenWords(0);
    setFeedback(null);
    setScoringError(null);
    resetScrollPosition();
  };

  const paragraphs = useMemo(
    () =>
      scriptText
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean),
    [scriptText]
  );

  const badgeLabel =
    phase === "rolling"
      ? "Live"
      : phase === "countdown"
        ? `Starting in ${countdown}`
        : phase === "paused"
          ? "Paused"
          : phase === "review"
            ? "Done"
            : "Ready";

  const isScrollingOrPaused = phase === "rolling" || phase === "paused";
  useWakeLock(phase === "countdown" || phase === "rolling");

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 pb-12">
      {/* Header / Back */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            handleRestart();
            stopCamera();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold text-slate-600 transition hover:bg-[#EAE5D9] hover:text-[#0B1324] dark:text-slate-300 dark:hover:bg-[#121D35] dark:hover:text-[#F4F2EC]"
        >
          <ArrowLeft className="h-4 w-4" />
          All Modes
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Language Helper:
          </span>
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
        </div>
      </div>

      {/* Role Picker */}
      <section className="glass-card rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
              Teleprompter{" "}
              <span className="text-[#8C6B23] dark:text-[#D8BE82]">
                Studio
              </span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Read scrolling scripts out loud like a TV reporter, airline
              speaker, or live show host.
            </p>
          </div>
          <span className="rounded-full border border-[#DEC994] bg-[#FBF6E8] px-3 py-1 text-xs font-semibold text-[#6B5016] dark:border-[#C9A962]/25 dark:bg-[#C9A962]/10 dark:text-[#E2CB92]">
            Talk Fast & Clear
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {TELEPROMPTER_SCRIPTS.map((item) => {
            const active = item.id === roleId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectRole(item.id)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? "border-[#0B162C] bg-[#0B162C] text-[#F6F3EC] shadow-xs dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#F4F2EC]"
                    : "border-[#E6E0D3] bg-[#F9F7F2] text-slate-700 hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300 dark:hover:bg-[#121D35]"
                }`}
              >
                {item.roleLabel}
              </button>
            );
          })}
        </div>

        {/* My Saved Scripts */}
        {customScripts.length > 0 && (
          <div className="mt-3 space-y-2 border-t border-[#E6E0D3] pt-3 dark:border-[#1A2640]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
              My Saved Scripts ({customScripts.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {customScripts.map((saved) => (
                <div
                  key={saved.id}
                  className="inline-flex items-center overflow-hidden rounded-xl border border-[#DEC994] bg-[#FBF6E8] dark:border-[#C9A962]/30 dark:bg-[#101B33]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      handleRestart();
                      setTitle(saved.title);
                      setScriptText(saved.script);
                      setWpm(saved.wpm);
                      setDeliveryCue("Your saved custom script — practice offline anytime.");
                      setIsEditingScript(false);
                    }}
                    className="px-3 py-1.5 text-xs font-bold text-[#0B1324] transition hover:bg-[#F5EBD0] dark:text-[#F4F2EC] dark:hover:bg-[#162544]"
                  >
                    {saved.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomScripts(deleteCustomScript(saved.id))}
                    aria-label={`Delete ${saved.title}`}
                    className="border-l border-[#DEC994]/70 px-2 py-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:border-[#C9A962]/20 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* AI Script Generator Row */}
        <div className="mt-4 flex flex-col gap-2.5 border-t border-[#E6E0D3] pt-4 dark:border-[#1A2640] sm:flex-row">
          <input
            type="text"
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            placeholder="Optional topic (e.g., Cebu weather report, Flight to London, product launch)..."
            className="flex-1 rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] px-3.5 py-2.5 text-sm text-[#0B1324] placeholder-slate-400 outline-none transition focus:border-[#C29F52] focus:bg-white focus:ring-2 focus:ring-[#C29F52]/20 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC] dark:placeholder-slate-500 dark:focus:border-[#C9A962] dark:focus:ring-[#C9A962]/15"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isGenerating || apiConfigured === false || !isOnline}
              title={!isOnline ? "Connect to the internet to generate a new script" : undefined}
              onClick={handleGenerateScript}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0B162C] px-4 py-2.5 text-xs font-semibold text-[#F6F3EC] transition hover:bg-[#132242] disabled:opacity-50 dark:border dark:border-[#243658] dark:bg-[#162544] dark:text-[#F4F2EC] dark:hover:bg-[#1C2F54] sm:flex-none sm:text-sm"
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Wand2 className="h-4 w-4" />
              )}
              New Script
            </button>
            <button
              type="button"
              onClick={() => {
                if (phase === "rolling") handlePauseResume();
                setIsEditingScript((prev) => !prev);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition sm:text-sm ${
                isEditingScript
                  ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#E2CB92]"
                  : "border-[#E2DCD0] bg-white text-[#0B1324] hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-200 dark:hover:bg-[#121D35]"
              }`}
            >
              <Edit3 className="h-4 w-4" />
              Edit
            </button>
          </div>
        </div>

        {genError && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
            <AlertTriangle className="h-3.5 w-3.5" />
            {genError}
          </p>
        )}

        {/* Delivery cue */}
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-3.5 py-2.5 text-xs text-[#6B5016] dark:border-[#C9A962]/25 dark:bg-[#C9A962]/10 dark:text-[#E2CB92] sm:text-sm">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
          <div>
            <span className="font-semibold">{title}:</span> {deliveryCue}
          </div>
        </div>
      </section>

      {/* Edit Script Drawer */}
      {isEditingScript && (
        <section className="glass-card space-y-3 rounded-2xl p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Paste or edit your own script ({wordCount} {wordCount === 1 ? "word" : "words"})
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={60}
                value={customScriptTitle}
                onChange={(e) => setCustomScriptTitle(e.target.value)}
                placeholder="Script title (to save offline)..."
                className="flex-1 rounded-lg border border-[#E2DCD0] bg-white px-2.5 py-1.5 text-xs text-[#0B1324] placeholder-slate-400 outline-none focus:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC] dark:placeholder-slate-500 sm:w-48"
              />
              <button
                type="button"
                disabled={!scriptText.trim()}
                onClick={() => {
                  const chosenTitle =
                    customScriptTitle.trim() ||
                    title.trim() ||
                    "My Custom Script";
                  const next = saveCustomScript({
                    title: chosenTitle,
                    script: scriptText,
                    wpm,
                  });
                  setCustomScripts(next);
                  setTitle(chosenTitle);
                  setCustomScriptTitle("");
                  setScriptSavedNotice(true);
                  window.setTimeout(() => setScriptSavedNotice(false), 2200);
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#0B162C] px-3 py-1.5 text-xs font-bold text-[#F6F3EC] transition hover:bg-[#132242] disabled:opacity-50 dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
              >
                {scriptSavedNotice ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Saved!
                  </>
                ) : (
                  <>
                    <Bookmark className="h-3.5 w-3.5" />
                    Save Script
                  </>
                )}
              </button>
            </div>
          </div>
          <textarea
            rows={6}
            value={scriptText}
            onChange={(e) => {
              setScriptText(e.target.value);
              resetScrollPosition();
            }}
            className="w-full resize-y rounded-xl border border-[#E2DCD0] bg-[#F9F7F2] p-3 text-sm leading-relaxed text-[#0B1324] outline-none focus:border-[#C29F52] focus:bg-white focus:ring-2 focus:ring-[#C29F52]/20 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC] dark:focus:border-[#C9A962] dark:focus:ring-[#C9A962]/15"
          />
        </section>
      )}

      {/* Broadcast Teleprompter Frame */}
      <section className="overflow-hidden rounded-3xl border border-[#DDD6C7] shadow-sm dark:border-[#1E2B45]">
        {/* Studio top status bar */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 ${
            darkPrompter
              ? "border-[#1A2640] bg-[#0B1324] text-slate-200"
              : "border-[#E6E0D3] bg-[#F4F1EA] text-slate-700"
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold tracking-wider ${
                phase === "rolling"
                  ? "bg-rose-600 text-white"
                  : phase === "countdown"
                    ? "bg-[#D8BE82] text-[#060B17]"
                    : phase === "paused"
                      ? "bg-[#C29F52] text-white"
                      : phase === "review"
                        ? "bg-emerald-600 text-white"
                        : darkPrompter
                          ? "bg-[#16233E] text-slate-300"
                          : "border border-[#DDD6C7] bg-white text-slate-600"
              }`}
            >
              {phase === "rolling" && (
                <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
              )}
              {badgeLabel}
            </span>

            <span className="font-mono text-xs font-semibold tabular-nums">
              {formatTime(elapsedSeconds)}
            </span>
            <span className="hidden text-xs opacity-75 sm:inline">
              {wordCount} {wordCount === 1 ? "word" : "words"} · {speedLabel(wpm)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Live mic level meter */}
            {recordAudio && phase === "rolling" && (
              <div className="flex items-center gap-1.5 rounded-full bg-black/20 px-2.5 py-1">
                <Mic className="h-3.5 w-3.5 text-emerald-400" />
                <div className="h-2 w-14 overflow-hidden rounded-full bg-slate-700">
                  <div
                    className="h-full w-full origin-left rounded-full bg-emerald-400 transition-transform duration-75 ease-out"
                    style={{
                      transform: `scaleX(${Math.max(0.08, Math.min(1, micLevel))})`,
                    }}
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setDarkPrompter((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                darkPrompter
                  ? "border-[#1E2B45] bg-[#121D35] text-slate-200 hover:bg-[#192847]"
                  : "border-[#DDD6C7] bg-white text-slate-700 hover:bg-[#F9F7F2]"
              }`}
              aria-label="Toggle prompter contrast"
            >
              {darkPrompter ? (
                <>
                  <Sun className="h-3.5 w-3.5" /> Light
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" /> Dark
                </>
              )}
            </button>
          </div>
        </div>

        {/* Scroll Progress Bar */}
        <div
          className={`h-1 w-full ${
            darkPrompter ? "bg-[#16233E]" : "bg-[#E6E0D3]"
          }`}
        >
          <div
            className="h-full bg-[#C9A962] transition-[width] duration-100"
            style={{ width: `${scrollProgress}%` }}
          />
        </div>

        {/* Scrolling viewport */}
        <div
          className={`relative h-[340px] sm:h-[400px] ${
            cameraEnabled
              ? "bg-[#050914] text-white"
              : darkPrompter
                ? "bg-[#070C1A] text-[#F4F2EC]"
                : "bg-white text-[#0B1324]"
          }`}
        >
          {/* Optional local-only Camera Mirror background */}
          {cameraEnabled && (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="pointer-events-none absolute inset-0 h-full w-full -scale-x-100 object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[#050914]/55"
              />
              <span className="pointer-events-none absolute bottom-2.5 right-3 z-20 rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-semibold text-white/90 backdrop-blur-sm">
                Camera stays on your device
              </span>
            </>
          )}

          {/* Eye-line focus band (~32% from top) */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 top-[28%] z-10 flex h-[78px] items-center justify-between border-y px-2 sm:h-[88px] sm:px-3 ${
              cameraEnabled || darkPrompter
                ? "border-[#C9A962]/55 bg-[#C9A962]/10"
                : "border-[#C29F52]/50 bg-[#FBF6E8]/75"
            }`}
          >
            <span className="text-xs font-bold text-[#C9A962]">▶</span>
            <span className="text-xs font-bold text-[#C9A962]">◀</span>
          </div>

          {/* Subtle top/bottom fade masks for smooth reading glide */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-16"
            style={{
              background: cameraEnabled
                ? "linear-gradient(to bottom, rgba(5,9,20,0.75) 0%, rgba(5,9,20,0))"
                : darkPrompter
                  ? "linear-gradient(to bottom, #070C1A 10%, rgba(7,12,26,0))"
                  : "linear-gradient(to bottom, #ffffff 10%, rgba(255,255,255,0))",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-20"
            style={{
              background: cameraEnabled
                ? "linear-gradient(to top, rgba(5,9,20,0.8) 0%, rgba(5,9,20,0))"
                : darkPrompter
                  ? "linear-gradient(to top, #070C1A 10%, rgba(7,12,26,0))"
                  : "linear-gradient(to top, #ffffff 10%, rgba(255,255,255,0))",
            }}
          />

          {/* Countdown overlay */}
          {phase === "countdown" && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#050914]/75 text-white backdrop-blur-[2px]">
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#D8BE82]">
                Get ready — eyes on the focus line
              </span>
              <span className="mt-2 text-7xl font-extrabold">{countdown}</span>
            </div>
          )}

          {/* Scrolling text container */}
          <div
            ref={viewportRef}
            className="h-full overflow-hidden px-7 sm:px-14"
          >
            <div ref={contentRef} className="mx-auto max-w-2xl">
              {/* Top spacer puts first line inside the eye-line focus band */}
              <div className="h-[110px] sm:h-[125px]" />

              <div className={`space-y-6 font-semibold tracking-[-0.01em] ${FONT_CLASSES[textSize]}`}>
                {paragraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>

              {/* Bottom spacer lets final line pass cleanly through focus band */}
              <div className="h-[240px] sm:h-[280px]" />
            </div>
          </div>
        </div>

        {/* Live Controls Bar */}
        <div className="glass-card space-y-4 rounded-b-3xl border-x-0 border-b-0 border-t border-[#E6E0D3] p-4 dark:border-[#1A2640] sm:p-5">
          {micWarning && (
            <p className="flex items-center gap-2 rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-3 py-2 text-xs font-medium text-[#6B5016] dark:border-[#C9A962]/30 dark:bg-[#C9A962]/10 dark:text-[#E2CB92]">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
              {micWarning}
            </p>
          )}
          {cameraError && (
            <p className="flex items-center gap-2 rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-3 py-2 text-xs font-medium text-[#6B5016] dark:border-[#C9A962]/30 dark:bg-[#C9A962]/10 dark:text-[#E2CB92]">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
              {cameraError}
            </p>
          )}

          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            {/* Speed slider + presets */}
            <div className="flex-1 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[#0B1324] dark:text-[#F4F2EC]">
                <span>
                  Reading Speed: {speedLabel(wpm)}{" "}
                  <span className="font-normal text-slate-500 dark:text-slate-400">
                    ({wpm} words/min)
                  </span>
                </span>
                <div className="flex gap-1.5">
                  {[
                    { label: "Slow", value: 115 },
                    { label: "Normal", value: 150 },
                    { label: "Fast", value: 185 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setWpm(preset.value)}
                      className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold transition ${
                        Math.abs(wpm - preset.value) <= 6
                          ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#E2CB92]"
                          : "border-[#E6E0D3] bg-[#F9F7F2] text-slate-600 hover:bg-[#F1ECE0] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300 dark:hover:bg-[#121D35]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="range"
                min={90}
                max={230}
                step={5}
                value={wpm}
                onChange={(e) => setWpm(Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#E6E0D3] accent-[#0B162C] dark:bg-[#1E2B45] dark:accent-[#D8BE82]"
              />
            </div>

            {/* Text size & Mic toggle */}
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl border border-[#E6E0D3] bg-[#F9F7F2] p-1 dark:border-[#1E2B45] dark:bg-[#080F1E]">
                {(["sm", "md", "lg"] as TextSizeKey[]).map((key, idx) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTextSize(key)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      textSize === key
                        ? "bg-white text-[#0B1324] shadow-xs dark:bg-[#162544] dark:text-[#F4F2EC]"
                        : "text-slate-500 hover:text-[#0B1324] dark:text-slate-400 dark:hover:text-[#F4F2EC]"
                    }`}
                  >
                    {idx === 0 ? "A" : idx === 1 ? "A+" : "A++"}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={toggleCamera}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  cameraEnabled
                    ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962]/60 dark:bg-[#14223E] dark:text-[#E2CB92]"
                    : "border-[#E2DCD0] bg-white text-slate-600 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300"
                }`}
                title="Practice looking straight at your camera (stays on your device)"
              >
                {cameraEnabled ? (
                  <Video className="h-3.5 w-3.5" />
                ) : (
                  <VideoOff className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {cameraEnabled ? "Camera ON" : "Camera"}
                </span>
              </button>

              <button
                type="button"
                disabled={isScrollingOrPaused || phase === "countdown"}
                onClick={() => setRecordAudio((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                  recordAudio
                    ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962]/60 dark:bg-[#14223E] dark:text-[#E2CB92]"
                    : "border-[#E2DCD0] bg-white text-slate-600 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300"
                }`}
              >
                {recordAudio ? (
                  <Mic className="h-3.5 w-3.5" />
                ) : (
                  <MicOff className="h-3.5 w-3.5" />
                )}
                {recordAudio ? "Record Voice" : "Read Only"}
              </button>

              {speechRecSupported && recordAudio && (
                <button
                  type="button"
                  disabled={isScrollingOrPaused || phase === "countdown"}
                  onClick={() => setFillerCheckEnabled((prev) => !prev)}
                  className={`hidden items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 sm:inline-flex ${
                    fillerCheckEnabled
                      ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962]/60 dark:bg-[#14223E] dark:text-[#E2CB92]"
                      : "border-[#E2DCD0] bg-white text-slate-600 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300"
                  }`}
                  title="Free on-device filler word counter (um, uh, like, actually)"
                >
                  Filler Check: {fillerCheckEnabled ? "On" : "Off"}
                </button>
              )}
            </div>
          </div>

          {/* Live / Post-take on-device filler-word & pacing summary */}
          {speechRecSupported &&
            fillerCheckEnabled &&
            recordAudio &&
            (phase === "rolling" || phase === "paused" || phase === "review") &&
            spokenWords > 0 && (() => {
              const entries = Object.entries(fillerCounts).sort(
                (a, b) => b[1] - a[1]
              );
              const totalFillers = entries.reduce((s, [, c]) => s + c, 0);
              const estWpm =
                elapsedSeconds >= 5
                  ? Math.round((spokenWords / elapsedSeconds) * 60)
                  : null;
              return (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-bold ${
                      totalFillers === 0
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200"
                        : "border-[#DEC994] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#C9A962]/12 dark:text-[#E2CB92]"
                    }`}
                  >
                    {totalFillers === 0
                      ? "0 filler words"
                      : `${totalFillers} filler${totalFillers === 1 ? "" : "s"} caught: ${entries
                          .slice(0, 3)
                          .map(([w, c]) => `${w} (${c})`)
                          .join(", ")}`}
                  </span>
                  {estWpm !== null && (
                    <span className="rounded-full border border-[#E6E0D3] bg-[#F9F7F2] px-3 py-1 font-semibold text-slate-600 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300">
                      ~{estWpm} WPM on-device
                    </span>
                  )}
                </div>
              );
            })()}

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {phase === "idle" || phase === "review" ? (
              <button
                type="button"
                onClick={() => handleStartCountdown()}
                className="gold-shimmer inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0B162C] px-6 py-3 text-sm font-extrabold text-[#F6F3EC] shadow-xs transition hover:bg-[#132242] active:scale-[0.99] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B] sm:flex-none"
              >
                <Play className="h-4 w-4 fill-current" />
                {phase === "review" ? "Read Again" : "Start Reading"}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={phase === "countdown"}
                  onClick={handlePauseResume}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B162C] px-5 py-3 text-sm font-semibold text-[#F6F3EC] transition hover:bg-[#132242] disabled:opacity-50 dark:bg-[#162544] dark:text-[#F4F2EC] dark:hover:bg-[#1C2F54]"
                >
                  {phase === "paused" ? (
                    <>
                      <Play className="h-4 w-4 fill-current" /> Resume
                    </>
                  ) : (
                    <>
                      <Pause className="h-4 w-4" /> Pause
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2DCD0] bg-white px-4 py-3 text-sm font-semibold text-[#0B1324] transition hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-200 dark:hover:bg-[#121D35]"
                >
                  <RotateCcw className="h-4 w-4" /> Restart
                </button>
                <button
                  type="button"
                  disabled={phase === "countdown"}
                  onClick={finishTake}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-50 sm:flex-none"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Finish & Check Voice
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Post-Take Audio Replay & AI Delivery Scorecard */}
      {phase === "review" && (
        <section className="glass-card space-y-4 rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                Your Reading Feedback
              </h2>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {formatTime(elapsedSeconds)} · {speedLabel(wpm)}
              </span>
            </div>
            {feedback && (
              <button
                type="button"
                disabled={shareState === "saving"}
                onClick={async () => {
                  if (shareState === "saving") return;
                  setShareState("saving");
                  try {
                    await shareOrDownloadScorecard({
                      modeLabel: "TELEPROMPTER STUDIO",
                      title,
                      subtitle: `~${feedback.estimatedWpm} words/min · ${formatTime(elapsedSeconds)}`,
                      overallScore: feedback.overallScore,
                      metrics: [
                        {
                          label: "Clear Speech",
                          score: feedback.metrics.enunciation.score,
                        },
                        {
                          label: "Speed & Rhythm",
                          score: feedback.metrics.pacingAndBreath.score,
                        },
                        {
                          label: "Confidence & Tone",
                          score: feedback.metrics.broadcastEnergy.score,
                        },
                        {
                          label: "Following the Script",
                          score: feedback.metrics.scriptAccuracy.score,
                        },
                      ],
                      highlightText: feedback.whatShined[0] || feedback.summary,
                      streakDays,
                    });
                    setShareState("done");
                    setTimeout(() => setShareState("idle"), 2400);
                  } catch {
                    setShareState("idle");
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-3.5 py-2 text-xs font-bold text-[#7A5B1A] transition hover:bg-[#F5EBD0] disabled:opacity-60 dark:border-[#C9A962]/45 dark:bg-[#101B33] dark:text-[#E2CB92] dark:hover:bg-[#162544]"
              >
                {shareState === "saving" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : shareState === "done" ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" />
                )}
                {shareState === "done" ? "Card Ready!" : "Save / Share Card"}
              </button>
            )}
          </div>

          {recordedUrl ? (
            <div className="rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1A2640] dark:bg-[#080F1E]">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Replay Your Voice
              </p>
              <audio controls src={recordedUrl} className="w-full" />
            </div>
          ) : (
            <p className="rounded-xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 text-sm text-slate-600 dark:border-[#1A2640] dark:bg-[#080F1E] dark:text-slate-300">
              Nice read! Turn on <strong>Record Voice</strong> next time to hear
              yourself back and get speaking feedback.
            </p>
          )}

          {!isOnline && recordedUrl && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#DEC994] bg-[#FBF6E8] p-4 text-sm text-[#6B5016] dark:border-[#C9A962]/30 dark:bg-[#C9A962]/10 dark:text-[#E2CB92]">
              <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
              <span>
                You&apos;re offline — listen back to your recording above!
                Connect to the internet next time to get AI voice feedback.
              </span>
            </div>
          )}

          {scoringLoading && (
            <div className="flex items-center gap-3 rounded-2xl border border-[#DEC994] bg-[#FBF6E8] p-4 text-sm font-medium text-[#0B1324] dark:border-[#C9A962]/30 dark:bg-[#101B33] dark:text-[#F4F2EC]">
              <Loader2 className="h-5 w-5 animate-spin text-[#8C6B23] dark:text-[#D8BE82]" />
              Listening to your voice for clarity, speed, and confidence...
            </div>
          )}

          {scoringError && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/35 dark:text-rose-100">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-300" />
              <span>{scoringError}</span>
            </div>
          )}

          {feedback && (
            <div className="space-y-5">
              <div className="flex flex-col items-center gap-4 rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-5 dark:border-[#1A2640] dark:bg-[#080F1E] sm:flex-row">
                <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full border-4 border-[#C29F52] bg-white dark:border-[#C9A962] dark:bg-[#0C1426]">
                  <span
                    className={`text-3xl font-extrabold ${scoreBadgeTone(feedback.overallScore)}`}
                  >
                    {feedback.overallScore}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    / 100
                  </span>
                </div>
                <div className="space-y-1.5 text-center sm:text-left">
                  <div className="inline-flex flex-wrap items-center justify-center gap-2 text-xs font-semibold sm:justify-start">
                    <span className="rounded-full border border-[#DEC994] bg-[#FBF6E8] px-2.5 py-0.5 text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#C9A962]/12 dark:text-[#E2CB92]">
                      Your Speed: ~{feedback.estimatedWpm} words/min
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {feedback.summary}
                  </p>
                </div>
              </div>

              {/* 4 metrics */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  { label: "Clear Speech", data: feedback.metrics.enunciation },
                  { label: "Speed & Rhythm", data: feedback.metrics.pacingAndBreath },
                  { label: "Confidence & Tone", data: feedback.metrics.broadcastEnergy },
                  { label: "Following the Script", data: feedback.metrics.scriptAccuracy },
                ].map(({ label, data }) => (
                  <div
                    key={label}
                    className="space-y-2 rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1A2640] dark:bg-[#080F1E]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#0B1324] dark:text-[#F4F2EC]">
                        {label}
                      </span>
                      <span
                        className={`text-sm font-bold ${scoreBadgeTone(data.score)}`}
                      >
                        {data.score}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAE5D9] dark:bg-[#16233E]">
                      <div
                        className={`h-full rounded-full ${barFillTone(data.score)}`}
                        style={{
                          width: `${Math.max(4, Math.min(100, data.score))}%`,
                        }}
                      />
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {data.note}
                    </p>
                  </div>
                ))}
              </div>

              {/* What shined */}
              {feedback.whatShined.length > 0 && (
                <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-500/30 dark:bg-emerald-950/25">
                  <h3 className="flex items-center gap-2 text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    What Shined
                  </h3>
                  <ul className="space-y-1.5 text-sm text-emerald-950 dark:text-emerald-100">
                    {feedback.whatShined.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Word spotlights */}
              {feedback.wordSpotlights.length > 0 && (
                <div className="space-y-2.5 rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1A2640] dark:bg-[#080F1E]">
                  <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                    <Volume2 className="h-4 w-4 text-[#8C6B23] dark:text-[#D8BE82]" />
                    Words to Practice
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {feedback.wordSpotlights.map((spot, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[#E6E0D3] bg-white p-3 dark:border-[#1E2B45] dark:bg-[#0C1426]"
                      >
                        <p className="text-sm font-bold text-[#0B1324] dark:text-[#F4F2EC]">
                          &ldquo;{spot.wordOrPhrase}&rdquo;
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {spot.tip}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Next Drill Tip */}
              <div className="flex flex-col gap-3 rounded-2xl border border-[#DEC994] bg-[#FBF6E8]/80 p-4 dark:border-[#C9A962]/30 dark:bg-[#101B33] sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#8C6B23] dark:text-[#D8BE82]">
                    <Target className="h-4 w-4 text-[#8C6B23] dark:text-[#D8BE82]" />
                    Tip for Your Next Try
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 sm:text-sm">
                    {feedback.nextDrillTip}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleStartCountdown(Math.min(230, wpm + 15))}
                  className="gold-shimmer shrink-0 rounded-xl bg-[#0B162C] px-4 py-2.5 text-xs font-bold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
                >
                  Try a Little Faster
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
