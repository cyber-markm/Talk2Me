"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Heart,
  Loader2,
  MessageSquareQuote,
  RotateCcw,
  Share2,
  Square,
  Target,
  Volume2,
} from "lucide-react";
import { getAccentById } from "@/lib/accents";
import { computeCallStats } from "@/lib/call-stats";
import { findOfflineClipsForPhrase } from "@/lib/offline-audio-lookup";
import {
  playElementUrl,
  resolveCachedAudioUrl,
} from "@/lib/offline-audio-player";
import { getScenarioByConfig } from "@/lib/scenarios";
import { shareOrDownloadScorecard } from "@/lib/share-card";
import type {
  FeedbackReport,
  SessionConfig,
  TeleprompterFeedback,
  TranscriptEntry,
} from "@/lib/types";

const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==";

interface FeedbackCardProps {
  config: SessionConfig;
  durationSeconds: number;
  transcript: TranscriptEntry[];
  feedback: FeedbackReport | null;
  teleprompterMeta?: {
    roleTitle: string;
    targetWpm: number;
    scriptExcerpt: string;
    feedback: TeleprompterFeedback;
  };
  loading: boolean;
  error: string | null;
  isSample?: boolean;
  streakDays?: number;
  userAudioUrl?: string | null;
  speechSpeed?: "normal" | "slow";
  isOnline?: boolean;
  apiConfigured?: boolean | null;
  savedPhrases?: string[];
  onTogglePhrasebookItem?: (item: {
    kind: "upgrade" | "word";
    original?: string;
    phrase: string;
    note: string;
    sourceTitle: string;
  }) => boolean;
  onOpenSupport?: () => void;
  onPracticeAgain: () => void;
  onBackToSetup: () => void;
}

function scoreColor(score: number): string {
  if (score >= 85) return "text-emerald-700 dark:text-emerald-300";
  if (score >= 70) return "text-[#8C6B23] dark:text-[#D8BE82]";
  if (score >= 50) return "text-slate-700 dark:text-slate-300";
  return "text-slate-600 dark:text-slate-400";
}

function barColor(score: number): string {
  if (score >= 85) return "bg-emerald-600 dark:bg-emerald-400";
  if (score >= 70) return "bg-[#0B162C] dark:bg-[#D8BE82]";
  if (score >= 50) return "bg-slate-500 dark:bg-slate-400";
  return "bg-slate-400 dark:bg-slate-500";
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}m ${secs}s`;
}

export function FeedbackCard({
  config,
  durationSeconds,
  transcript,
  feedback,
  teleprompterMeta,
  loading,
  error,
  isSample = false,
  streakDays,
  userAudioUrl = null,
  speechSpeed = "normal",
  isOnline = true,
  apiConfigured = null,
  savedPhrases = [],
  onTogglePhrasebookItem,
  onOpenSupport,
  onPracticeAgain,
  onBackToSetup,
}: FeedbackCardProps) {
  const [showTranscript, setShowTranscript] = useState(false);
  const [shareState, setShareState] = useState<"idle" | "saving" | "done">(
    "idle"
  );
  const [loadingUpgradeIdx, setLoadingUpgradeIdx] = useState<number | null>(null);
  const [playingUpgradeIdx, setPlayingUpgradeIdx] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobCacheRef = useRef<Map<string, string>>(new Map());
  const playbackSeqRef = useRef(0);

  const savedSet = new Set(savedPhrases.map((p) => p.trim().toLowerCase()));
  const accent = getAccentById(config.accentId);
  const scenario = getScenarioByConfig(config);
  const callStats =
    !teleprompterMeta && transcript.length > 0
      ? computeCallStats(transcript, durationSeconds)
      : null;
  const playbackRate = speechSpeed === "slow" ? 0.8 : 1.0;

  const stopUpgradeAudio = () => {
    playbackSeqRef.current += 1;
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
    setLoadingUpgradeIdx(null);
    setPlayingUpgradeIdx(null);
  };

  useEffect(() => {
    const cache = blobCacheRef.current;
    return () => {
      playbackSeqRef.current += 1;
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
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, []);

  const playUpgradeFallback = (idx: number, phrase: string, seq: number) => {
    if (seq !== playbackSeqRef.current) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setLoadingUpgradeIdx(null);
      setPlayingUpgradeIdx(null);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(phrase);
      utterance.lang = accent.languageCode;
      utterance.rate = speechSpeed === "slow" ? 0.78 : 0.94;
      const voices = window.speechSynthesis.getVoices();
      const match =
        voices.find(
          (v) => v.lang.toLowerCase() === accent.languageCode.toLowerCase()
        ) ?? voices.find((v) => v.lang.toLowerCase().startsWith("en-"));
      if (match) utterance.voice = match;
      utterance.onend = () => {
        if (seq === playbackSeqRef.current) setPlayingUpgradeIdx(null);
      };
      utterance.onerror = () => {
        if (seq === playbackSeqRef.current) setPlayingUpgradeIdx(null);
      };
      setLoadingUpgradeIdx(null);
      setPlayingUpgradeIdx(idx);
      window.speechSynthesis.speak(utterance);
    } catch {
      if (seq === playbackSeqRef.current) {
        setLoadingUpgradeIdx(null);
        setPlayingUpgradeIdx(null);
      }
    }
  };

  const handleListenUpgrade = async (idx: number, phrase: string) => {
    if (playingUpgradeIdx === idx || loadingUpgradeIdx === idx) {
      stopUpgradeAudio();
      return;
    }
    stopUpgradeAudio();
    const seq = playbackSeqRef.current;

    if (!audioRef.current) {
      const created = new Audio();
      created.preload = "auto";
      created.setAttribute("playsinline", "");
      audioRef.current = created;
    }
    const el = audioRef.current;

    const playUrl = (url: string) => {
      if (seq !== playbackSeqRef.current) return;
      el.onended = () => {
        if (seq === playbackSeqRef.current) setPlayingUpgradeIdx(null);
      };
      el.onerror = () => {
        if (seq === playbackSeqRef.current) {
          playUpgradeFallback(idx, phrase, seq);
        }
      };
      setLoadingUpgradeIdx(null);
      setPlayingUpgradeIdx(idx);
      void playElementUrl(el, url, playbackRate).catch(() => {
        if (seq === playbackSeqRef.current) {
          playUpgradeFallback(idx, phrase, seq);
        }
      });
    };

    const offlineUrls = findOfflineClipsForPhrase(config.accentId, phrase);
    if (offlineUrls.length === 1) {
      setPlayingUpgradeIdx(idx);
      const resolved = await resolveCachedAudioUrl(offlineUrls[0], 4000);
      if (seq !== playbackSeqRef.current) return;
      if (resolved) {
        playUrl(resolved);
        return;
      }
    }

    if (!isOnline || apiConfigured === false) {
      playUpgradeFallback(idx, phrase, seq);
      return;
    }

    const cacheKey = `${config.accentId}:${phrase.trim().toLowerCase()}`;
    const cachedUrl = blobCacheRef.current.get(cacheKey);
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
        if (seq === playbackSeqRef.current && el.src === SILENT_WAV_DATA_URI) {
          el.pause();
          el.currentTime = 0;
        }
      })
      .catch(() => {});

    setLoadingUpgradeIdx(idx);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch("/api/phrasebook-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phrase, accentId: config.accentId }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error("Audio unavailable");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      blobCacheRef.current.set(cacheKey, url);
      playUrl(url);
    } catch {
      playUpgradeFallback(idx, phrase, seq);
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const handleShareCard = async () => {
    if (shareState === "saving") return;
    setShareState("saving");
    try {
      if (teleprompterMeta) {
        const tp = teleprompterMeta.feedback;
        await shareOrDownloadScorecard({
          modeLabel: "TELEPROMPTER STUDIO",
          title: teleprompterMeta.roleTitle,
          subtitle: `~${tp.estimatedWpm} words/min · ${formatDuration(durationSeconds)}`,
          overallScore: tp.overallScore,
          metrics: [
            { label: "Clear Speech", score: tp.metrics.enunciation.score },
            { label: "Speed & Rhythm", score: tp.metrics.pacingAndBreath.score },
            {
              label: "Confidence & Tone",
              score: tp.metrics.broadcastEnergy.score,
            },
            {
              label: "Following the Script",
              score: tp.metrics.scriptAccuracy.score,
            },
          ],
          highlightText: tp.whatShined[0] || tp.summary,
          streakDays,
        });
      } else if (feedback) {
        await shareOrDownloadScorecard({
          modeLabel:
            config.mode === "interview" ? "JOB INTERVIEW" : "LIVE CONVERSATION",
          title: scenario.title,
          subtitle: `${accent.shortLabel} English · ${formatDuration(durationSeconds)}`,
          overallScore: feedback.overallScore,
          metrics: [
            { label: "Clarity", score: feedback.metrics.clarity.score },
            {
              label: "Confidence & Pacing",
              score: feedback.metrics.confidenceAndPacing.score,
            },
            { label: "Naturalness", score: feedback.metrics.naturalness.score },
            {
              label:
                config.mode === "interview"
                  ? "Interview Readiness"
                  : "How You Handled It",
              score: feedback.metrics.roleReadiness.score,
            },
          ],
          highlightText: feedback.strengths[0] || feedback.summary,
          streakDays,
        });
      }
      setShareState("done");
      setTimeout(() => setShareState("idle"), 2400);
    } catch {
      setShareState("idle");
    }
  };

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-2xl flex-col items-center justify-center gap-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FBF6E8] text-[#8C6B23] ring-1 ring-[#DEC994] dark:bg-[#121D35] dark:text-[#D8BE82] dark:ring-[#C9A962]/30">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
        <h2 className="text-xl font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
          Preparing your Speaking Scorecard...
        </h2>
        <p className="max-w-sm text-sm text-slate-600 dark:text-slate-400">
          Reviewing your clarity, pacing, naturalness, and phrasing upgrades.
        </p>
      </div>
    );
  }

  // Saved teleprompter take view
  if (teleprompterMeta) {
    const tp = teleprompterMeta.feedback;
    return (
      <div className="mx-auto w-full max-w-3xl space-y-6 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToSetup}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-[#0B1324] dark:text-slate-300 dark:hover:text-[#F4F2EC]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </button>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Teleprompter · {teleprompterMeta.roleTitle} ·{" "}
            {formatDuration(durationSeconds)}
          </span>
        </div>

        <div className="glass-card flex flex-col items-center gap-5 rounded-3xl p-6 sm:flex-row">
          <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full border-4 border-[#C29F52] bg-[#FBF6E8]/60 dark:border-[#C9A962] dark:bg-[#101B33]">
            <span className={`text-3xl font-extrabold ${scoreColor(tp.overallScore)}`}>
              {tp.overallScore}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              / 100
            </span>
          </div>
          <div className="space-y-1.5 text-center sm:text-left">
            <span className="inline-block rounded-full border border-[#DEC994] bg-[#FBF6E8] px-2.5 py-0.5 text-xs font-semibold text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#C9A962]/12 dark:text-[#E2CB92]">
              ~{tp.estimatedWpm} words/min
            </span>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {tp.summary}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            { label: "Clear Speech", data: tp.metrics.enunciation },
            { label: "Speed & Rhythm", data: tp.metrics.pacingAndBreath },
            { label: "Confidence & Tone", data: tp.metrics.broadcastEnergy },
            { label: "Following the Script", data: tp.metrics.scriptAccuracy },
          ].map(({ label, data }) => (
            <div
              key={label}
              className="glass-card space-y-2 rounded-2xl p-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#0B1324] dark:text-[#F4F2EC]">
                  {label}
                </span>
                <span className={`text-sm font-bold ${scoreColor(data.score)}`}>
                  {data.score}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAE5D9] dark:bg-[#16233E]">
                <div
                  className={`h-full rounded-full ${barColor(data.score)}`}
                  style={{ width: `${Math.max(4, Math.min(100, data.score))}%` }}
                />
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {data.note}
              </p>
            </div>
          ))}
        </div>

        {tp.wordSpotlights.length > 0 && (
          <div className="glass-card space-y-2.5 rounded-2xl p-5">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
              <Volume2 className="h-4 w-4 text-[#8C6B23] dark:text-[#D8BE82]" />
              Words to Practice
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {tp.wordSpotlights.map((spot, idx) => {
                const isSaved = savedSet.has(
                  spot.wordOrPhrase.trim().toLowerCase()
                );
                return (
                  <div
                    key={idx}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-[#E6E0D3] bg-[#F9F7F2] p-3 dark:border-[#1A2640] dark:bg-[#080F1E]"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#0B1324] dark:text-[#F4F2EC]">
                        &ldquo;{spot.wordOrPhrase}&rdquo;
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {spot.tip}
                      </p>
                    </div>
                    {onTogglePhrasebookItem && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          aria-pressed={isSaved}
                          title={
                            isSaved
                              ? "Tap to unsave from Phrasebook"
                              : "Save to Phrasebook"
                          }
                          onClick={() =>
                            onTogglePhrasebookItem({
                              kind: "word",
                              phrase: spot.wordOrPhrase,
                              note: spot.tip,
                              sourceTitle: "Teleprompter",
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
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
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={shareState === "saving"}
            onClick={() => void handleShareCard()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-5 py-3 text-sm font-bold text-[#7A5B1A] transition hover:bg-[#F5EBD0] disabled:opacity-60 dark:border-[#C9A962]/45 dark:bg-[#101B33] dark:text-[#E2CB92] dark:hover:bg-[#162544]"
          >
            {shareState === "saving" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : shareState === "done" ? (
              <Check className="h-4 w-4" />
            ) : (
              <Share2 className="h-4 w-4" />
            )}
            {shareState === "done" ? "Card Ready!" : "Save / Share Card"}
          </button>
          <button
            type="button"
            onClick={onPracticeAgain}
            className="gold-shimmer inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B162C] px-6 py-3 text-sm font-extrabold text-[#F6F3EC] transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
          >
            <RotateCcw className="h-4 w-4" />
            Open Teleprompter Studio
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToSetup}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-[#0B1324] dark:text-slate-300 dark:hover:text-[#F4F2EC]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </button>
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          {isSample && (
            <span className="rounded-full border border-[#DEC994] bg-[#FBF6E8] px-2.5 py-0.5 font-semibold text-[#7A5B1A] dark:border-[#C9A962]/30 dark:bg-[#C9A962]/12 dark:text-[#E2CB92]">
              Sample Preview
            </span>
          )}
          <span>{accent.shortLabel}</span>
          <span>·</span>
          <span>{scenario.title}</span>
          <span>·</span>
          <span>{formatDuration(durationSeconds)}</span>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-100">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-300" />
          <p>{error}</p>
        </div>
      )}

      {feedback && (
        <>
          {/* Score Hero */}
          <div className="glass-card flex flex-col items-center gap-5 rounded-3xl p-6 sm:flex-row sm:p-7">
            <div className="flex h-28 w-28 shrink-0 flex-col items-center justify-center rounded-full border-4 border-[#C29F52] bg-[#FBF6E8]/60 dark:border-[#C9A962] dark:bg-[#101B33]">
              <span
                className={`text-3xl font-extrabold tabular-nums ${scoreColor(feedback.overallScore)}`}
              >
                {feedback.overallScore}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                / 100
              </span>
            </div>
            <div className="space-y-2 text-center sm:text-left">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8C6B23] dark:text-[#D8BE82]">
                <Award className="h-3.5 w-3.5" />
                {config.mode === "interview"
                  ? "Interview Scorecard"
                  : "Speaking Confidence Report"}
              </div>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200 sm:text-base">
                {feedback.summary}
              </p>
            </div>
          </div>

          {/* Speaking Stats Strip (computed locally on device) */}
          {callStats && callStats.userWords > 0 && (
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="glass-card rounded-2xl p-3.5 text-center sm:p-4">
                <p className="text-xl font-extrabold tabular-nums text-[#0B1324] dark:text-[#F4F2EC] sm:text-2xl">
                  {callStats.talkRatioPct}%
                </p>
                <p className="mt-0.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Talk Share
                </p>
                <p className="mt-0.5 truncate text-[10px] tabular-nums text-slate-400 dark:text-slate-500">
                  {callStats.userWords}{" "}
                  {callStats.userWords === 1 ? "word" : "words"}
                </p>
              </div>
              <div className="glass-card rounded-2xl p-3.5 text-center sm:p-4">
                <p className="text-xl font-extrabold tabular-nums text-[#8C6B23] dark:text-[#D8BE82] sm:text-2xl">
                  {callStats.estimatedWpm ? `~${callStats.estimatedWpm}` : "—"}
                </p>
                <p className="mt-0.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Est. Pace
                </p>
                <p className="mt-0.5 truncate text-[10px] text-slate-400 dark:text-slate-500">
                  {callStats.estimatedWpm ? "words/min" : "short chat"}
                </p>
              </div>
              <div className="glass-card rounded-2xl p-3.5 text-center sm:p-4">
                <p className="text-xl font-extrabold tabular-nums text-[#0B1324] dark:text-[#F4F2EC] sm:text-2xl">
                  {callStats.fillerCount}
                </p>
                <p className="mt-0.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {callStats.fillerCount === 1 ? "Filler Word" : "Filler Words"}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-slate-400 dark:text-slate-500">
                  {callStats.topFillers.length > 0
                    ? callStats.topFillers
                        .map((f) => `${f.word} ×${f.count}`)
                        .join(", ")
                    : "clean flow"}
                </p>
              </div>
            </div>
          )}

          {/* Local Voice Replay (private on device, never uploaded) */}
          {userAudioUrl && !isSample && (
            <div className="glass-card space-y-2 rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                  Hear Your Own Voice
                </h3>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Private on this device · never uploaded
                </span>
              </div>
              <audio controls src={userAudioUrl} className="w-full" />
            </div>
          )}

          {/* 4 Metrics */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              { label: "Clarity", data: feedback.metrics.clarity },
              {
                label: "Confidence & Pacing",
                data: feedback.metrics.confidenceAndPacing,
              },
              { label: "Naturalness", data: feedback.metrics.naturalness },
              {
                label:
                  config.mode === "interview"
                    ? "Interview Readiness"
                    : "How You Handled It",
                data: feedback.metrics.roleReadiness,
              },
            ].map(({ label, data }) => (
              <div
                key={label}
                className="glass-card space-y-2 rounded-2xl p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#0B1324] dark:text-[#F4F2EC]">
                    {label}
                  </span>
                  <span className={`text-sm font-bold tabular-nums ${scoreColor(data.score)}`}>
                    {data.score}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAE5D9] dark:bg-[#16233E]">
                  <div
                    className={`h-full w-full origin-left rounded-full transition-transform duration-300 ease-out ${barColor(data.score)}`}
                    style={{
                      transform: `scaleX(${Math.max(0.04, Math.min(1, data.score / 100))})`,
                    }}
                  />
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {data.note}
                </p>
              </div>
            ))}
          </div>

          {/* Strengths */}
          {feedback.strengths.length > 0 && (
            <div className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 dark:border-emerald-500/30 dark:bg-emerald-950/25">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                What You Did Well
              </h3>
              <ul className="space-y-2">
                {feedback.strengths.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm text-emerald-950 dark:text-emerald-100"
                  >
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                    <span className="[overflow-wrap:anywhere]">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Natural Upgrades */}
          {feedback.naturalUpgrades.length > 0 && (
            <div className="glass-card space-y-3 rounded-2xl p-5">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                <MessageSquareQuote className="h-4 w-4 text-[#8C6B23] dark:text-[#D8BE82]" />
                Sound More Native (Upgrades from Your Call)
              </h3>
              <div className="space-y-3">
                {feedback.naturalUpgrades.map((upgrade, idx) => {
                  const isSaved = savedSet.has(
                    upgrade.nativeAlternative.trim().toLowerCase()
                  );
                  return (
                    <div
                      key={idx}
                      className="space-y-2 rounded-xl border border-[#E6E0D3] bg-[#F9F7F2] p-4 dark:border-[#1A2640] dark:bg-[#080F1E]"
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <div className="min-w-0 flex-1 rounded-lg border border-[#E6E0D3] bg-white px-3 py-2 text-xs text-slate-600 [overflow-wrap:anywhere] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-slate-300">
                          <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                            You said
                          </span>
                          &ldquo;{upgrade.youSaid}&rdquo;
                        </div>
                        <ArrowRight className="hidden h-4 w-4 shrink-0 text-[#8C6B23] dark:text-[#D8BE82] sm:block" />
                        <div className="min-w-0 flex-1 rounded-lg border border-[#DEC994] bg-[#FBF6E8] px-3 py-2 text-xs font-medium text-[#0B1324] [overflow-wrap:anywhere] dark:border-[#C9A962]/35 dark:bg-[#101B33] dark:text-[#F4F2EC]">
                          <span className="block text-[10px] font-bold uppercase tracking-wide text-[#8C6B23] dark:text-[#D8BE82]">
                            Try saying
                          </span>
                          &ldquo;{upgrade.nativeAlternative}&rdquo;
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="min-w-0 flex-1 text-xs leading-relaxed text-slate-600 [overflow-wrap:anywhere] dark:text-slate-400">
                          {upgrade.why}
                        </p>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void handleListenUpgrade(
                                idx,
                                upgrade.nativeAlternative
                              )
                            }
                            className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                              playingUpgradeIdx === idx ||
                              loadingUpgradeIdx === idx
                                ? "border-[#C29F52] bg-[#FBF6E8] text-[#7A5B1A] dark:border-[#C9A962] dark:bg-[#14223E] dark:text-[#E2CB92]"
                                : "border-[#E2DCD0] bg-white text-[#0B1324] hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/60"
                            }`}
                          >
                            {loadingUpgradeIdx === idx ? (
                              <Loader2 className="h-3 w-3 animate-spin text-[#8C6B23] dark:text-[#D8BE82]" />
                            ) : playingUpgradeIdx === idx ? (
                              <Square className="h-2.5 w-2.5 fill-current text-[#8C6B23] dark:text-[#D8BE82]" />
                            ) : (
                              <Volume2 className="h-3 w-3 text-[#8C6B23] dark:text-[#D8BE82]" />
                            )}
                            {loadingUpgradeIdx === idx
                              ? "..."
                              : playingUpgradeIdx === idx
                                ? "Stop"
                                : "Listen"}
                          </button>
                          {onTogglePhrasebookItem && (
                            <button
                              type="button"
                              aria-pressed={isSaved}
                              title={
                                isSaved
                                  ? "Tap to unsave from Phrasebook"
                                  : "Save to Phrasebook"
                              }
                              onClick={() =>
                                onTogglePhrasebookItem({
                                  kind: "upgrade",
                                  original: upgrade.youSaid,
                                  phrase: upgrade.nativeAlternative,
                                  note: upgrade.why,
                                  sourceTitle: scenario.title,
                                })
                              }
                              className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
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
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pronunciation & Habit Tips */}
          {feedback.pronunciationAndHabitTips.length > 0 && (
            <div className="glass-card space-y-3 rounded-2xl p-5">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                <Volume2 className="h-4 w-4 text-[#8C6B23] dark:text-[#D8BE82]" />
                Accent Clarity & Speaking Habit Tips
              </h3>
              <ul className="space-y-2">
                {feedback.pronunciationAndHabitTips.map((tip, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300"
                  >
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C29F52] dark:bg-[#C9A962]" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Next Retry Challenge */}
          <div className="space-y-2 rounded-2xl border border-[#DEC994] bg-[#FBF6E8]/80 p-5 dark:border-[#C9A962]/30 dark:bg-[#101B33]">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#8C6B23] dark:text-[#D8BE82]">
              <Target className="h-4 w-4 text-[#8C6B23] dark:text-[#D8BE82]" />
              Next Challenge to Try
            </h3>
            <p className="text-sm font-bold text-[#0B1324] dark:text-[#F4F2EC]">
              &ldquo;{feedback.retryChallenge.question}&rdquo;
            </p>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Tip: {feedback.retryChallenge.tip}
            </p>
          </div>
        </>
      )}

      {/* Collapsible Transcript */}
      {transcript.length > 0 && (
        <div className="glass-card rounded-2xl">
          <button
            type="button"
            onClick={() => setShowTranscript((prev) => !prev)}
            className="flex w-full items-center justify-between px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-[#0B1324] dark:text-[#F4F2EC]"
          >
            <span>
              Call Transcript ({transcript.length}{" "}
              {transcript.length === 1 ? "line" : "lines"})
            </span>
            {showTranscript ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
          {showTranscript && (
            <div className="space-y-2.5 border-t border-[#E6E0D3] px-5 py-4 dark:border-[#1A2640]">
              {transcript.map((entry) => (
                <div key={entry.id} className="text-sm">
                  <span
                    className={`mr-2 text-xs font-bold uppercase ${
                      entry.source === "user"
                        ? "text-[#0B162C] dark:text-[#D8BE82]"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {entry.source === "user" ? "You" : accent.shortLabel}:
                  </span>
                  <span className="text-slate-700 [overflow-wrap:anywhere] dark:text-slate-300">
                    {entry.text}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Optional Support Bar */}
      {onOpenSupport && (
        <div className="glass-card flex flex-col gap-3 rounded-2xl !border-[#DEC994] !bg-[#FBF6E8]/85 p-4 dark:!border-[#C9A962]/30 dark:!bg-[#101B33] sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs font-medium text-[#0B1324] dark:text-[#F4F2EC] sm:text-sm">
            Enjoying Talk2Me? Meet the creator, explore more projects, or get
            in touch.
          </p>
          <button
            type="button"
            onClick={onOpenSupport}
            className="gold-shimmer inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0B162C] px-4 py-2 text-xs font-extrabold text-[#F6F3EC] shadow-xs transition hover:bg-[#132242] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
          >
            <Heart className="h-3.5 w-3.5" />
            Support the Creator
          </button>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onBackToSetup}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E2DCD0] bg-white px-5 py-3 text-sm font-semibold text-[#0B1324] transition hover:border-[#C29F52]/60 hover:bg-[#FCFBF8] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC] dark:hover:bg-[#121D35]"
        >
          Pick Another Topic
        </button>
        {feedback && (
          <button
            type="button"
            disabled={shareState === "saving"}
            onClick={() => void handleShareCard()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DEC994] bg-[#FBF6E8] px-5 py-3 text-sm font-bold text-[#7A5B1A] transition hover:bg-[#F5EBD0] disabled:opacity-60 dark:border-[#C9A962]/45 dark:bg-[#101B33] dark:text-[#E2CB92] dark:hover:bg-[#162544]"
          >
            {shareState === "saving" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : shareState === "done" ? (
              <Check className="h-4 w-4" />
            ) : (
              <Share2 className="h-4 w-4" />
            )}
            {shareState === "done" ? "Card Ready!" : "Save / Share Card"}
          </button>
        )}
        <button
          type="button"
          onClick={onPracticeAgain}
          className="gold-shimmer inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B162C] px-6 py-3 text-sm font-extrabold text-[#F6F3EC] shadow-xs transition hover:bg-[#132242] active:scale-[0.98] dark:bg-[#D8BE82] dark:text-[#060B17] dark:hover:bg-[#E5D09B]"
        >
          <RotateCcw className="h-4 w-4" />
          Practice Again
        </button>
      </div>
    </div>
  );
}
