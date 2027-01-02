"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Headphones,
  MessageCircle,
  Square,
  Volume2,
} from "lucide-react";
import { ACCENTS } from "@/lib/accents";
import { NATIVE_LANGUAGE_OPTIONS } from "@/lib/languages";
import {
  playElementUrl,
  resolveCachedAudioUrl,
} from "@/lib/offline-audio-player";
import offlineAudioManifest from "@/lib/offline-audio-manifest.json";
import { playTapChime } from "@/lib/sound-fx";
import type { AccentId, NativeLanguageId, UserPreferences } from "@/lib/types";

const OFFLINE_ACCENTS: Record<string, string> =
  offlineAudioManifest.accents ?? {};

interface OnboardingModalProps {
  initialAccentId: AccentId;
  initialLanguage: NativeLanguageId;
  onComplete: (prefs: UserPreferences, startProgramDay1: boolean) => void;
  onSkip: () => void;
}

const GOALS: Array<{
  id: UserPreferences["goal"];
  title: string;
  desc: string;
  icon: typeof Briefcase;
}> = [
  {
    id: "everyday",
    title: "Everyday Fluency",
    desc: "Speak naturally in daily chats, travel, and social life",
    icon: MessageCircle,
  },
  {
    id: "work",
    title: "Work & Career",
    desc: "Sound clear and confident in meetings, presentations, and client calls",
    icon: Headphones,
  },
  {
    id: "interview",
    title: "Job Interviews",
    desc: "Practice real interview questions for any career",
    icon: Briefcase,
  },
];

export function OnboardingModal({
  initialAccentId,
  initialLanguage,
  onComplete,
  onSkip,
}: OnboardingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [goal, setGoal] = useState<UserPreferences["goal"]>("everyday");
  const [nativeLanguage, setNativeLanguage] =
    useState<NativeLanguageId>(initialLanguage);
  const [accentId, setAccentId] = useState<AccentId>(initialAccentId);
  const [playingAccent, setPlayingAccent] = useState<AccentId | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const seqRef = useRef(0);

  const stopPreview = () => {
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
    setPlayingAccent(null);
  };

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
    };
  }, []);

  const handlePreviewAccent = (id: AccentId) => {
    if (playingAccent === id) {
      stopPreview();
      return;
    }
    stopPreview();
    const seq = seqRef.current;
    const url = OFFLINE_ACCENTS[id];
    if (!url) return;
    if (!audioRef.current) {
      const el = new Audio();
      el.preload = "auto";
      el.setAttribute("playsinline", "");
      audioRef.current = el;
    }
    const el = audioRef.current;
    el.onended = () => {
      if (seq === seqRef.current) setPlayingAccent(null);
    };
    el.onerror = () => {
      if (seq === seqRef.current) setPlayingAccent(null);
    };
    setPlayingAccent(id);
    void resolveCachedAudioUrl(url, 4000).then((resolved) => {
      if (seq !== seqRef.current) return;
      if (!resolved) {
        setPlayingAccent(null);
        return;
      }
      void playElementUrl(el, resolved, 1).catch(() => {
        if (seq === seqRef.current) setPlayingAccent(null);
      });
    });
  };

  const finish = (startProgramDay1: boolean) => {
    stopPreview();
    onComplete({ goal, nativeLanguage, accentId }, startProgramDay1);
  };

  const companionLine =
    step === 1
      ? "Welcome to Talk2Me! What's your #1 goal right now?"
      : step === 2
        ? "Nice! Which helper language feels most natural?"
        : "Last tap — hear & pick your starter speaker accent!";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#050914]/65 p-4 backdrop-blur-sm dark:bg-black/80"
    >
      <div className="glass-card animate-modal-in max-h-[90dvh] w-full max-w-lg space-y-5 overflow-y-auto overscroll-contain rounded-3xl p-5 sm:p-6">
        {/* Top Row: Step Dots + Skip */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5" aria-label={`Step ${step} of 3`}>
            {[1, 2, 3].map((n) => (
              <span
                key={n}
                className={`h-2 rounded-full transition-[width,background-color] duration-200 ease-out ${
                  n === step
                    ? "w-7 bg-[#C29F52] dark:bg-[#D8BE82]"
                    : n < step
                      ? "w-2.5 bg-emerald-500"
                      : "w-2.5 bg-[#E2DCD0] dark:bg-[#1E2B45]"
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              stopPreview();
              onSkip();
            }}
            className="rounded-lg px-2.5 py-1 text-xs font-bold text-slate-500 transition hover:bg-[#F2EFE7] hover:text-[#0B1324] dark:text-slate-400 dark:hover:bg-[#121D35] dark:hover:text-[#F4F2EC]"
          >
            Skip
          </button>
        </div>

        {/* Companion Greeting */}
        <div className="flex items-center gap-3.5">
          <svg
            width="54"
            height="54"
            viewBox="0 0 66 66"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="animate-companion-float shrink-0 drop-shadow-md"
          >
            <rect x="3" y="25" width="5" height="16" rx="2.5" fill="#C9A962" opacity="0.9" />
            <rect x="58" y="25" width="5" height="16" rx="2.5" fill="#C9A962" opacity="0.9" />
            <rect
              x="10"
              y="8"
              width="46"
              height="50"
              rx="16"
              fill="#0B162C"
              stroke="#D8BE82"
              strokeWidth="2.5"
            />
            <rect x="16" y="12" width="34" height="6" rx="3" fill="#F6F3EC" opacity="0.12" />
            <circle cx="25" cy="30" r="3.6" fill="#F6F3EC" />
            <circle cx="41" cy="30" r="3.6" fill="#F6F3EC" />
            <circle cx="26.2" cy="28.8" r="1.2" fill="#D8BE82" />
            <circle cx="42.2" cy="28.8" r="1.2" fill="#D8BE82" />
            <path
              d="M24 40.5C27.5 45.5 38.5 45.5 42 40.5"
              stroke="#D8BE82"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <rect x="30" y="2" width="6" height="8" rx="3" fill="#D8BE82" />
          </svg>
          <div className="rounded-2xl rounded-tl-sm border border-[#E2DCD0] bg-[#FCFBF8] px-3.5 py-2.5 dark:border-[#1E2B45] dark:bg-[#0E172B]">
            <h2
              id="onboarding-title"
              className="text-sm font-extrabold leading-snug text-[#0B1324] dark:text-[#F4F2EC] sm:text-base"
            >
              {companionLine}
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              No account needed · 100% free &amp; saved on your device
            </p>
          </div>
        </div>

        {/* Step Content */}
        {step === 1 && (
          <div className="space-y-2.5">
            {GOALS.map((g) => {
              const Icon = g.icon;
              const active = goal === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    playTapChime();
                    setGoal(g.id);
                  }}
                  className={`btn-3d-surface flex w-full items-center gap-3.5 rounded-2xl border-2 p-3.5 text-left transition ${
                    active
                      ? "border-[#C29F52] bg-[#FBF6E8] dark:border-[#D8BE82] dark:bg-[#101B33]"
                      : "border-[#E6E0D3] bg-white hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#0C1426]"
                  }`}
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      active
                        ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#D8BE82] dark:text-[#060B17]"
                        : "bg-[#F2EFE7] text-[#0B1324] dark:bg-[#121D35] dark:text-slate-300"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                      {g.title}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {g.desc}
                    </p>
                  </div>
                  {active && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-2.5">
            {NATIVE_LANGUAGE_OPTIONS.map((opt) => {
              const active = nativeLanguage === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    playTapChime();
                    setNativeLanguage(opt.id);
                  }}
                  className={`btn-3d-surface flex w-full items-start justify-between gap-3 rounded-2xl border-2 p-4 text-left transition ${
                    active
                      ? "border-[#C29F52] bg-[#FBF6E8] dark:border-[#D8BE82] dark:bg-[#101B33]"
                      : "border-[#E6E0D3] bg-white hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#0C1426]"
                  }`}
                >
                  <div className="space-y-1">
                    <p className="text-base font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                      {opt.label}
                    </p>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {opt.description}
                    </p>
                  </div>
                  {active && (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#8C6B23] dark:text-[#D8BE82]" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {step === 3 && (
          <div className="max-h-64 space-y-2 overflow-y-auto overscroll-contain pr-0.5">
            {ACCENTS.map((accent) => {
              const active = accentId === accent.id;
              const isPlaying = playingAccent === accent.id;
              return (
                <div
                  key={accent.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    playTapChime();
                    setAccentId(accent.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setAccentId(accent.id);
                    }
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-2xl border-2 px-3.5 py-2.5 transition ${
                    active
                      ? "border-[#C29F52] bg-[#FBF6E8] dark:border-[#D8BE82] dark:bg-[#101B33]"
                      : "border-[#E6E0D3] bg-white hover:border-[#C29F52]/60 dark:border-[#1E2B45] dark:bg-[#0C1426]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                        active
                          ? "bg-[#0B162C] text-[#D8BE82] dark:bg-[#D8BE82] dark:text-[#060B17]"
                          : "bg-[#F2EFE7] text-[#0B1324] dark:bg-[#121D35] dark:text-slate-300"
                      }`}
                    >
                      {accent.regionBadge}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-[#0B1324] dark:text-[#F4F2EC]">
                        {accent.shortLabel}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {accent.feel}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePreviewAccent(accent.id);
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#E2DCD0] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0B1324] transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#121D35] dark:text-[#D8BE82]"
                    aria-label={`Preview ${accent.shortLabel} accent`}
                  >
                    {isPlaying ? (
                      <Square className="h-3 w-3 fill-current" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-[#8C6B23] dark:text-[#D8BE82]" />
                    )}
                    {isPlaying ? "Stop" : "Hear"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom Actions */}
        {step < 3 ? (
          <div className="flex items-center gap-2.5 pt-1">
            {step > 1 && (
              <button
                type="button"
                onClick={() => {
                  playTapChime();
                  setStep((s) => (s === 2 ? 1 : 2));
                }}
                className="btn-3d-surface inline-flex items-center justify-center gap-1 rounded-2xl border border-[#E2DCD0] bg-white px-4 py-3 text-sm font-bold text-[#0B1324] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                playTapChime();
                setStep((s) => (s === 1 ? 2 : 3));
              }}
              className="btn-3d-gold inline-flex flex-1 items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-extrabold"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => finish(true)}
              className="btn-3d-gold inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-extrabold"
            >
              Start Day 1 of 30-Day Plan
              <ArrowRight className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  stopPreview();
                  playTapChime();
                  setStep(2);
                }}
                className="btn-3d-surface inline-flex items-center justify-center gap-1 rounded-2xl border border-[#E2DCD0] bg-white px-4 py-2.5 text-xs font-bold text-[#0B1324] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={() => finish(false)}
                className="btn-3d-surface flex-1 rounded-2xl border border-[#E2DCD0] bg-white px-4 py-2.5 text-xs font-extrabold text-[#0B1324] dark:border-[#1E2B45] dark:bg-[#0C1426] dark:text-[#F4F2EC]"
              >
                Go to Home Studio
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
