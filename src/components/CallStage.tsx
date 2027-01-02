"use client";

import { useEffect, useRef, useState } from "react";
import {
  Captions,
  CaptionsOff,
  HelpCircle,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Rewind,
} from "lucide-react";
import { getAccentById } from "@/lib/accents";
import { getScenarioByConfig } from "@/lib/scenarios";
import { useWakeLock } from "@/hooks/useWakeLock";
import type { CallStatus } from "@/hooks/useLiveVoiceSession";
import type { SessionConfig, TranscriptEntry } from "@/lib/types";

interface CallStageProps {
  config: SessionConfig;
  status: CallStatus;
  isMuted: boolean;
  isModelSpeaking: boolean;
  userVolume: number;
  transcript: TranscriptEntry[];
  elapsedSeconds: number;
  resolvedVoice: string | null;
  resolvedModel: "gemini-live-1" | "gemini-live-duplex-1";
  duplexFallback?: boolean;
  onSetMuted: (muted: boolean) => void;
  onToggleMute: () => void;
  onSendQuickPrompt: (prompt: string) => void;
  onEndCall: () => void;
}

const MAX_CALL_SECONDS = 600; // 10 min max per live call
const WRAP_UP_NOTICE_SECONDS = 480; // gentle 2-min notice at 8:00

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function CallStage({
  config,
  status,
  isMuted,
  isModelSpeaking,
  userVolume,
  transcript,
  elapsedSeconds,
  resolvedVoice,
  resolvedModel,
  duplexFallback = false,
  onSetMuted,
  onToggleMute,
  onSendQuickPrompt,
  onEndCall,
}: CallStageProps) {
  const [showCaptions, setShowCaptions] = useState(false);
  const [talkMode, setTalkMode] = useState<"hands-free" | "ptt">("hands-free");
  const [isHoldingPtt, setIsHoldingPtt] = useState(false);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const autoEndedRef = useRef(false);

  const accent = getAccentById(config.accentId);
  const scenario = getScenarioByConfig(config);
  const isDuplex = resolvedModel === "gemini-live-duplex-1";

  useWakeLock(
    status === "connected" ||
      status === "connecting" ||
      status === "reconnecting"
  );

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  useEffect(() => {
    if (elapsedSeconds < MAX_CALL_SECONDS) {
      autoEndedRef.current = false;
      return;
    }
    if (status === "connected" && !autoEndedRef.current) {
      autoEndedRef.current = true;
      onEndCall();
    }
  }, [elapsedSeconds, onEndCall, status]);

  // Desktop Spacebar Push-to-Talk support
  useEffect(() => {
    if (talkMode !== "ptt" || status !== "connected") return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "button") return;
      e.preventDefault();
      setIsHoldingPtt(true);
      onSetMuted(false);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      setIsHoldingPtt(false);
      onSetMuted(true);
    };

    const handleBlur = () => {
      setIsHoldingPtt(false);
      onSetMuted(true);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, [onSetMuted, status, talkMode]);

  const handleSelectTalkMode = (nextMode: "hands-free" | "ptt") => {
    if (nextMode === talkMode) return;
    setTalkMode(nextMode);
    setIsHoldingPtt(false);
    onSetMuted(nextMode === "ptt");
  };

  const remainingSeconds = Math.max(0, MAX_CALL_SECONDS - elapsedSeconds);
  const remainingMinutes = Math.max(1, Math.ceil(remainingSeconds / 60));
  const showWrapUpNotice =
    status === "connected" && elapsedSeconds >= WRAP_UP_NOTICE_SECONDS;

  const isConnecting = status === "connecting" || status === "reconnecting";
  const isUserSpeaking = !isMuted && !isModelSpeaking && userVolume > 0.14;
  const isInterview = config.mode === "interview";

  const orbScale = isModelSpeaking
    ? 1.06
    : isUserSpeaking
      ? 1 + Math.min(0.22, userVolume * 0.28)
      : 1;

  const statusText =
    status === "connecting"
      ? "Connecting to your voice partner..."
      : status === "reconnecting"
        ? "Reconnecting..."
        : status === "ending"
          ? "Wrapping up & preparing scorecard..."
          : isModelSpeaking
            ? `${accent.shortLabel} partner is speaking`
            : talkMode === "ptt" && !isHoldingPtt
              ? "Hold to speak whenever you're ready"
              : isMuted
                ? "Microphone muted"
                : isUserSpeaking
                  ? "Hearing you clearly"
                  : "Your turn — go ahead and speak";

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-5.5rem)] w-full max-w-3xl flex-col justify-between gap-4 pb-6">
      {/* Top call bar */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[#0B162C] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#D8BE82] dark:bg-[#162544] dark:text-[#D8BE82] dark:ring-1 dark:ring-[#C9A962]/30">
              {isInterview ? "Interview" : "Conversation"}
            </span>
            <span className="rounded-md bg-[#F2EFE7] px-2 py-0.5 text-[10px] font-semibold text-[#0B1324] dark:bg-[#121D35] dark:text-slate-300">
              {accent.regionBadge} · {accent.shortLabel}
              {resolvedVoice ? ` · ${resolvedVoice}` : ""}
            </span>
            {isDuplex && (
              <span className="rounded-md border border-[#DEC994] bg-[#FBF6E8] px-2 py-0.5 text-[10px] font-bold text-[#7A5B1A] dark:border-[#C9A962]/40 dark:bg-[#C9A962]/15 dark:text-[#E2CB92]">
                Natural Flow
              </span>
            )}
          </div>
          <p className="mt-1 truncate text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
            {scenario.title}
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E6E0D3] bg-[#F9F7F2] px-3 py-1 font-mono text-xs font-bold tabular-nums text-[#0B1324] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-[#F4F2EC]">
          <span
            className={`h-2 w-2 rounded-full ${
              status === "connected"
                ? "animate-pulse bg-emerald-500"
                : "bg-[#C9A962]"
            }`}
          />
          {formatDuration(elapsedSeconds)}
          <span className="text-slate-400 dark:text-slate-500">
            / {formatDuration(MAX_CALL_SECONDS)}
          </span>
        </span>
      </div>

      {duplexFallback && (
        <div className="rounded-2xl border border-[#DEC994] bg-[#FBF6E8] px-4 py-2 text-center text-xs font-semibold text-[#7A5B1A] dark:border-[#C9A962]/35 dark:bg-[#101B33] dark:text-[#E2CB92]">
          Natural Flow slot is busy right now — connected smoothly on Standard
          Live.
        </div>
      )}

      {showWrapUpNotice && (
        <div className="rounded-2xl border border-[#DEC994] bg-[#FBF6E8] px-4 py-2.5 text-center text-xs font-semibold text-[#7A5B1A] dark:border-[#C9A962]/35 dark:bg-[#101B33] dark:text-[#E2CB92]">
          Wrapping up soon — about {remainingMinutes} min left in this session.
          Tap <strong>End &amp; See Feedback</strong> anytime.
        </div>
      )}

      {/* Main voice studio card */}
      <div className="glass-card flex flex-1 flex-col items-center justify-center gap-5 rounded-3xl px-4 py-8 sm:px-8">
        <div className="relative flex h-44 w-44 items-center justify-center rounded-full ring-8 ring-[#C9A962]/10 dark:ring-[#C9A962]/12 sm:h-48 sm:w-48">
          {(isModelSpeaking || isUserSpeaking) && (
            <div
              className={`animate-ring-expand absolute inset-2 rounded-full border-4 ${
                isModelSpeaking
                  ? "border-[#C9A962]/70"
                  : "border-emerald-500/55"
              }`}
            />
          )}

          <div
            style={{ transform: `scale(${orbScale})` }}
            className={`relative flex h-28 w-28 items-center justify-center rounded-full shadow-md transition-transform duration-150 sm:h-32 sm:w-32 ${
              isConnecting
                ? "bg-[#F2EFE7] text-slate-600 dark:bg-[#121D35] dark:text-slate-300"
                : isMuted
                  ? "border-2 border-rose-300 bg-rose-100 text-rose-700 dark:border-rose-500/50 dark:bg-rose-500/20 dark:text-rose-200"
                  : isModelSpeaking
                    ? "animate-gentle-pulse bg-[#0B162C] text-[#D8BE82] ring-2 ring-[#C9A962] dark:bg-[#D8BE82] dark:text-[#060B17] dark:ring-[#E5D09B]"
                    : isUserSpeaking
                      ? "bg-emerald-600 text-white"
                      : "border-2 border-[#C29F52]/50 bg-[#FBF6E8] text-[#8C6B23] dark:border-[#C9A962]/40 dark:bg-[#121D35] dark:text-[#D8BE82]"
            }`}
          >
            {isConnecting || status === "ending" ? (
              <Loader2 className="h-9 w-9 animate-spin" />
            ) : isMuted ? (
              <MicOff className="h-9 w-9" />
            ) : (
              <Mic className="h-9 w-9" />
            )}
          </div>
        </div>

        {/* Subtle animated champagne equalizer bars when live */}
        {(isModelSpeaking || isUserSpeaking) && (
          <div className="flex h-5 items-center gap-1" aria-hidden="true">
            {[0, 120, 240, 140, 40].map((delay, i) => (
              <span
                key={i}
                style={{ animationDelay: `${delay}ms` }}
                className={`voice-bar h-full w-1 rounded-full ${
                  isModelSpeaking
                    ? "bg-[#C29F52] dark:bg-[#D8BE82]"
                    : "bg-emerald-600 dark:bg-emerald-400"
                }`}
              />
            ))}
          </div>
        )}

        <div className="space-y-1 text-center">
          <p className="text-lg font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
            {statusText}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Speak for 2–5 min, then tap End &amp; See Feedback for your 0–100
            score (10 min max).
          </p>
          {!showCaptions && (
            <p className="pt-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DEC994]/80 bg-[#FBF6E8] px-3 py-1 text-[11px] font-semibold text-[#7A5B1A] dark:border-[#C9A962]/25 dark:bg-[#C9A962]/10 dark:text-[#E2CB92]">
                <CaptionsOff className="h-3.5 w-3.5" />
                Listening-only mode — tap Captions below anytime if you need
                text.
              </span>
            </p>
          )}
        </div>

        {/* Live Captions */}
        {showCaptions && (
          <div className="w-full max-w-2xl rounded-2xl border border-[#E6E0D3] bg-[#F9F7F2] p-3.5 dark:border-[#1A2640] dark:bg-[#080F1E] sm:p-4">
            <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span>Live Captions</span>
              <span className="font-medium normal-case text-slate-400 dark:text-slate-500">
                Tap Captions below to hide text
              </span>
            </div>
            <div className="max-h-52 space-y-2.5 overflow-y-auto overscroll-contain pr-1 sm:max-h-60">
              {transcript.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  {isConnecting
                    ? "Getting your partner on the line..."
                    : "Captions will appear here as you talk."}
                </p>
              ) : (
                transcript.map((entry) => (
                  <div
                    key={entry.id}
                    className={`flex flex-col ${
                      entry.source === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    <span className="mb-0.5 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {entry.source === "user" ? "You" : accent.shortLabel}
                    </span>
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed [overflow-wrap:anywhere] ${
                        entry.source === "user"
                          ? "bg-[#0B162C] text-[#F6F3EC] dark:border dark:border-[#C9A962]/45 dark:bg-[#14223E] dark:text-[#F4F2EC]"
                          : "border border-[#E6E0D3] bg-white text-[#0B1324] dark:border-[#1E2B45] dark:bg-[#0E172B] dark:text-[#F4F2EC]"
                      } ${entry.isFinal ? "" : "opacity-85"}`}
                    >
                      {entry.text}
                    </div>
                  </div>
                ))
              )}
              <div ref={transcriptEndRef} />
            </div>
          </div>
        )}
      </div>

      {/* Helper Chips + Mic Mode + Control Dock */}
      <div className="space-y-3">
        {isDuplex ? (
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DEC994] bg-[#FBF6E8] px-3.5 py-1.5 text-center text-xs font-semibold text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#101B33] dark:text-[#E2CB92]">
              Natural Flow active — say &ldquo;Hi!&rdquo; or jump in naturally
              anytime.
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={status !== "connected"}
              onClick={() =>
                onSendQuickPrompt(
                  "Sorry, could you please repeat what you just said a little more slowly?"
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E2DCD0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B1324] transition hover:border-[#C29F52] disabled:opacity-40 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
            >
              <Rewind className="h-3.5 w-3.5 text-[#8C6B23] dark:text-[#D8BE82]" />
              Repeat slower
            </button>
            <button
              type="button"
              disabled={status !== "connected"}
              onClick={() =>
                onSendQuickPrompt(
                  "Give me a quick 1-sentence hint or sample way to answer that, then let me try."
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E2DCD0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B1324] transition hover:border-[#C29F52] disabled:opacity-40 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
            >
              <HelpCircle className="h-3.5 w-3.5 text-[#8C6B23] dark:text-[#D8BE82]" />
              Give me a hint
            </button>
            <button
              type="button"
              disabled={status !== "connected"}
              onClick={() =>
                onSendQuickPrompt(
                  "Please rephrase that in simpler everyday English."
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E2DCD0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B1324] transition hover:border-[#C29F52] disabled:opacity-40 dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[#8C6B23] dark:text-[#D8BE82]" />
              Simpler words
            </button>
          </div>
        )}

        {/* Hands-Free vs Hold to Talk (noisy room protection) */}
        <div className="flex justify-center">
          <div className="inline-flex rounded-xl border border-[#E2DCD0] bg-[#F2EFE7] p-0.5 dark:border-[#1E2B45] dark:bg-[#080F1E]">
            {(
              [
                { id: "hands-free" as const, label: "Hands-Free" },
                { id: "ptt" as const, label: "Hold to Talk" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={isConnecting || status === "ending"}
                onClick={() => handleSelectTalkMode(opt.id)}
                className={`rounded-lg px-3 py-1 text-[11px] font-bold transition disabled:opacity-50 ${
                  talkMode === opt.id
                    ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#162544]"
                    : "text-slate-600 hover:text-[#0B1324] dark:text-slate-400"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="glass-bar safe-pb flex items-center justify-center gap-2 rounded-2xl border border-[#E2DCD0] p-3 dark:border-[#1E2B45] sm:gap-4">
          {talkMode === "ptt" ? (
            <button
              type="button"
              disabled={isConnecting || status === "ending"}
              onPointerDown={(e) => {
                if (isConnecting || status === "ending") return;
                e.currentTarget.setPointerCapture?.(e.pointerId);
                setIsHoldingPtt(true);
                onSetMuted(false);
              }}
              onPointerUp={() => {
                setIsHoldingPtt(false);
                onSetMuted(true);
              }}
              onPointerCancel={() => {
                setIsHoldingPtt(false);
                onSetMuted(true);
              }}
              onLostPointerCapture={() => {
                setIsHoldingPtt(false);
                onSetMuted(true);
              }}
              className={`flex h-14 shrink-0 touch-none select-none flex-col items-center justify-center rounded-xl border px-3 text-[10px] font-extrabold transition disabled:opacity-50 sm:w-28 ${
                isHoldingPtt
                  ? "border-emerald-500 bg-emerald-600 text-white shadow-sm"
                  : "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#E2CB92]"
              }`}
              aria-label="Hold to speak"
            >
              <Mic className="h-5 w-5" />
              <span className="mt-0.5 whitespace-nowrap">
                {isHoldingPtt ? "Speaking..." : "Hold to Speak"}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleMute}
              disabled={isConnecting || status === "ending"}
              className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border text-[10px] font-bold transition sm:w-16 ${
                isMuted
                  ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/50 dark:bg-rose-500/20 dark:text-rose-200"
                  : "border-[#E6E0D3] bg-[#F9F7F2] text-[#0B1324] hover:bg-[#F1ECE0] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:bg-[#121D35]"
              }`}
              aria-label={isMuted ? "Unmute microphone" : "Mute microphone"}
            >
              {isMuted ? (
                <MicOff className="h-5 w-5" />
              ) : (
                <Mic className="h-5 w-5" />
              )}
              <span className="mt-0.5">{isMuted ? "Muted" : "Mute"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowCaptions((prev) => !prev)}
            className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border text-[10px] font-bold transition sm:w-16 ${
              showCaptions
                ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962]/60 dark:bg-[#14223E] dark:text-[#E2CB92]"
                : "border-[#E6E0D3] bg-[#F9F7F2] text-slate-600 hover:bg-[#F1ECE0] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300 dark:hover:bg-[#121D35]"
            }`}
            aria-label={showCaptions ? "Hide captions" : "Show captions"}
          >
            {showCaptions ? (
              <Captions className="h-5 w-5" />
            ) : (
              <CaptionsOff className="h-5 w-5" />
            )}
            <span className="mt-0.5">Captions</span>
          </button>

          <button
            type="button"
            onClick={onEndCall}
            disabled={status === "ending"}
            className="inline-flex h-14 min-w-0 max-w-xs flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-rose-600 px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700 active:scale-[0.98] disabled:opacity-60 sm:gap-2 sm:px-5 sm:text-sm"
          >
            <PhoneOff className="h-4 w-4 shrink-0" />
            <span className="truncate">End & See Feedback</span>
          </button>
        </div>
      </div>
    </div>
  );
}
