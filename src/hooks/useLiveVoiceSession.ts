"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GoogleGenAI, InteractionWebRTCTransport } from "@google/genai";
import { formatResetTimeInfo } from "@/lib/reset-time";
import type {
  LiveSessionResponse,
  SessionConfig,
  TranscriptEntry,
} from "@/lib/types";

export type CallStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "ending"
  | "error";

interface LiveWireEvent {
  event_type?: string;
  transcript_id?: string;
  source?: "user" | "model";
  transcription_type?: "interim" | "final";
  text?: string;
  status?: string;
  error?: {
    code?: string;
    message?: string;
  };
}

interface LiveSessionHandle {
  receive: () => AsyncIterable<unknown>;
  send: (input: unknown) => Promise<void>;
  complete: () => Promise<void>;
  detach: () => void;
  transport?: {
    setAudioEnabled?: (enabled: boolean) => void;
  };
}

export interface EndCallResult {
  transcript: TranscriptEntry[];
  durationSeconds: number;
}

function formatLiveError(raw: unknown): string {
  const message =
    raw instanceof Error
      ? raw.message
      : typeof raw === "string"
        ? raw
        : "Unable to connect to the live voice session.";

  const lower = message.toLowerCase();
  if (
    lower.includes("permission") ||
    lower.includes("notallowederror") ||
    lower.includes("denied")
  ) {
    return "Microphone access was blocked. Please allow microphone permissions in your browser settings and try again.";
  }
  if (lower.includes("notfounderror") || lower.includes("no device")) {
    return "No microphone was found on this device. Connect a headset or mic and try again.";
  }
  if (lower.includes("rate_limit") || lower.includes("too_many_requests")) {
    return "Lots of activity right now — please wait a few seconds and try again.";
  }
  if (lower.includes("quota_exceeded")) {
    return "Daily voice practice limit reached for now. Please try again later.";
  }
  return message;
}

export function useLiveVoiceSession() {
  const [status, setStatus] = useState<CallStatus>("idle");
  const [isMuted, setIsMuted] = useState(false);
  const [isModelSpeaking, setIsModelSpeaking] = useState(false);
  const [userVolume, setUserVolume] = useState(0);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resolvedVoice, setResolvedVoice] = useState<string | null>(null);

  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionRef = useRef<LiveSessionHandle | null>(null);
  const transportRef = useRef<InteractionWebRTCTransport | null>(null);
  const transcriptRef = useRef<TranscriptEntry[]>([]);
  const elapsedRef = useRef(0);
  const activeRef = useRef(false);
  const manualStopRef = useRef(false);

  const updateTranscript = useCallback(
    (updater: (prev: TranscriptEntry[]) => TranscriptEntry[]) => {
      setTranscript((prev) => {
        const next = updater(prev);
        transcriptRef.current = next;
        return next;
      });
    },
    []
  );

  const cleanupMediaAndTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioElementRef.current) {
      audioElementRef.current.srcObject = null;
    }
    setUserVolume(0);
    setIsModelSpeaking(false);
  }, []);

  const setupVolumeMeter = useCallback((stream: MediaStream) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.7;
      source.connect(analyser);
      audioContextRef.current = ctx;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!activeRef.current) return;
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length;
        const normalized = Math.min(1, avg / 70);
        setUserVolume(normalized);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // Visual meter is non-critical
    }
  }, []);

  const upsertTranscriptEvent = useCallback(
    (event: LiveWireEvent) => {
      const id = event.transcript_id;
      const source = event.source === "user" ? "user" : "model";
      const textChunk = typeof event.text === "string" ? event.text : "";
      if (!id) return;

      updateTranscript((prev) => {
        const existingIndex = prev.findIndex(
          (item) => item.id === `${source}-${id}`
        );
        const isFinal =
          event.event_type === "output.transcript.stop" ||
          event.transcription_type === "final";

        if (existingIndex === -1) {
          if (!textChunk.trim() && event.event_type === "output.transcript.start") {
            return prev;
          }
          return [
            ...prev,
            {
              id: `${source}-${id}`,
              source,
              text: textChunk,
              isFinal,
              timestamp: Date.now(),
            },
          ];
        }

        const updated = [...prev];
        const current = updated[existingIndex];
        let nextText = current.text;

        if (event.event_type === "output.transcript.stop") {
          nextText = textChunk ? textChunk : current.text;
        } else if (event.transcription_type === "interim") {
          // Interim events may carry either cumulative text or delta chunks
          nextText =
            textChunk.length >= current.text.length &&
            textChunk.startsWith(current.text.slice(0, 8))
              ? textChunk
              : `${current.text}${textChunk}`;
        } else if (textChunk) {
          nextText =
            event.transcription_type === "final" &&
            current.text &&
            !textChunk.startsWith(current.text.slice(0, 6))
              ? `${current.text}${textChunk}`
              : textChunk || current.text;
        }

        updated[existingIndex] = {
          ...current,
          text: nextText,
          isFinal: isFinal || current.isFinal,
        };
        return updated;
      });
    },
    [updateTranscript]
  );

  const runEventLoop = useCallback(
    async (
      interactionId: string,
      authToken: string,
      openingCue: string | null,
      reconnectAttempt = 0
    ) => {
      const mediaStream = mediaStreamRef.current;
      const audioElement = audioElementRef.current;
      if (!mediaStream || !audioElement) {
        throw new Error("Audio pipeline is not ready.");
      }

      const clientAi = new GoogleGenAI({
        apiKey: authToken,
        apiVersion: "v1beta",
      });

      const transport = new InteractionWebRTCTransport({
        mediaStream,
        audioElement,
      });
      transportRef.current = transport;

      const session = (await clientAi.interactions.connect(
        interactionId,
        { transport, api_version: "v1beta" },
        { timeout_ms: 30_000 }
      )) as unknown as LiveSessionHandle;

      sessionRef.current = session;
      setStatus("connected");
      setErrorMessage(null);

      // Kick off the AI partner naturally in character on initial connect
      if (openingCue) {
        await session.send(openingCue).catch((err) => {
          console.warn("[Talk2Me] Opening cue send failed:", err);
        });
      }

      for await (const rawEvent of session.receive()) {
        if (manualStopRef.current || !activeRef.current) break;

        const event = rawEvent as LiveWireEvent;
        const type = event?.event_type;

        if (
          type === "output.transcript.start" ||
          type === "output.transcript.delta" ||
          type === "output.transcript.stop"
        ) {
          upsertTranscriptEvent(event);
        } else if (type === "output.audio.start") {
          setIsModelSpeaking(true);
        } else if (type === "output.audio.stop") {
          setIsModelSpeaking(false);
        } else if (type === "output.interrupted") {
          setIsModelSpeaking(false);
        } else if (type === "interaction.status_update") {
          if (event.status === "idle") {
            setIsModelSpeaking(false);
          }
        } else if (type === "interaction.requires_reconnection") {
          if (reconnectAttempt < 2 && activeRef.current && !manualStopRef.current) {
            setStatus("reconnecting");
            session.detach();
            await runEventLoop(
              interactionId,
              authToken,
              null,
              reconnectAttempt + 1
            );
            return;
          }
          throw new Error("Connection dropped. Please start a new call.");
        } else if (type === "error") {
          const msg = event.error?.message || event.error?.code || "Live session error.";
          throw new Error(msg);
        }
      }
    },
    [upsertTranscriptEvent]
  );

  const startSession = useCallback(
    async (config: SessionConfig) => {
      manualStopRef.current = false;
      activeRef.current = true;
      setStatus("connecting");
      setErrorMessage(null);
      setIsMuted(false);
      setElapsedSeconds(0);
      elapsedRef.current = 0;
      setResolvedVoice(null);
      updateTranscript(() => []);

      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            "Microphone isn't available here. Try opening Talk2Me in Chrome or Safari."
          );
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        mediaStreamRef.current = stream;
        setupVolumeMeter(stream);

        const res = await fetch("/api/live/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(config),
        });

        const payload = (await res.json()) as Partial<LiveSessionResponse> & {
          error?: string;
          code?: string;
          resetAt?: string;
        };

        if (!res.ok || !payload.interactionId || !payload.authToken) {
          if (payload.code === "GLOBAL_DAILY_LIMIT_REACHED") {
            const resetInfo = formatResetTimeInfo(payload.resetAt);
            if (resetInfo) {
              throw new Error(
                `Today's free community live-call pool is full. Come back at ${resetInfo.fullText} — meanwhile, 2-Min Warm-Up, Native Upgrades, Sound Drills & Teleprompter are always free!`
              );
            }
          }
          if (payload.code === "DAILY_LIMIT_REACHED") {
            const resetInfo = formatResetTimeInfo(payload.resetAt);
            if (resetInfo) {
              throw new Error(
                `You've reached today's free AI call limit. Come back at ${resetInfo.fullText} — meanwhile, Teleprompter, Sound Drills, Phrasebook & Offline Interviews are always available!`
              );
            }
          }
          throw new Error(
            payload.error || "Could not create a live voice session."
          );
        }

        setResolvedVoice(payload.resolvedVoice ?? null);

        timerRef.current = setInterval(() => {
          elapsedRef.current += 1;
          setElapsedSeconds(elapsedRef.current);
        }, 1000);

        await runEventLoop(
          payload.interactionId,
          payload.authToken,
          payload.openingCue ?? null
        );
      } catch (err) {
        if (!manualStopRef.current) {
          console.error("[Talk2Me] Live voice session error:", err);
          setErrorMessage(formatLiveError(err));
          setStatus("error");
          activeRef.current = false;
          cleanupMediaAndTimers();
        }
      }
    },
    [cleanupMediaAndTimers, runEventLoop, setupVolumeMeter, updateTranscript]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const nextMuted = !prev;
      const nextEnabled = !nextMuted;
      if (transportRef.current?.setAudioEnabled) {
        transportRef.current.setAudioEnabled(nextEnabled);
      } else if (mediaStreamRef.current) {
        mediaStreamRef.current
          .getAudioTracks()
          .forEach((track) => (track.enabled = nextEnabled));
      }
      return nextMuted;
    });
  }, []);

  const sendQuickPrompt = useCallback(async (text: string) => {
    const session = sessionRef.current;
    if (!session || !activeRef.current) return;

    try {
      await session.send({
        event_type: "input",
        content: [{ type: "text", text }],
        mode: "immediate",
      });
    } catch (err) {
      console.warn("[Talk2Me] Quick prompt failed:", err);
    }
  }, []);

  const endSession = useCallback(async (): Promise<EndCallResult> => {
    manualStopRef.current = true;
    activeRef.current = false;
    setStatus("ending");

    const session = sessionRef.current;
    sessionRef.current = null;
    transportRef.current = null;

    if (session) {
      try {
        await session.complete();
      } catch {
        try {
          session.detach();
        } catch {
          // ignore detach failure
        }
      }
    }

    cleanupMediaAndTimers();
    const finalTranscript = [...transcriptRef.current];
    const durationSeconds = elapsedRef.current;
    setStatus("idle");

    return {
      transcript: finalTranscript,
      durationSeconds,
    };
  }, [cleanupMediaAndTimers]);

  const resetError = useCallback(() => {
    setErrorMessage(null);
    setStatus("idle");
  }, []);

  useEffect(() => {
    return () => {
      manualStopRef.current = true;
      activeRef.current = false;
      if (sessionRef.current) {
        try {
          sessionRef.current.detach();
        } catch {
          // ignore
        }
      }
      cleanupMediaAndTimers();
    };
  }, [cleanupMediaAndTimers]);

  return {
    audioElementRef,
    status,
    isMuted,
    isModelSpeaking,
    userVolume,
    transcript,
    elapsedSeconds,
    errorMessage,
    resolvedVoice,
    startSession,
    toggleMute,
    sendQuickPrompt,
    endSession,
    resetError,
  };
}
