"use client";

import { useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { playTapChime } from "@/lib/sound-fx";

type CompanionMood = "ready" | "cheering" | "limit" | "offline";

interface Talk2MeCompanionProps {
  mood: CompanionMood;
  streakDays: number;
  level: number;
  rankTitle: string;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
}

const MESSAGES: Record<CompanionMood, string[]> = {
  ready: [
    "3 minutes out loud beats 3 hours of reading!",
    "Pick a quick quest below to earn XP today.",
    "Small daily practice builds real confidence.",
    "No pressure — every word out loud counts!",
    "Try Native Upgrades or Shadowing offline anytime.",
    "Ready to level up your voice today?",
  ],
  cheering: [
    "Your daily streak is glowing — keep it rolling!",
    "You're sounding stronger every single day!",
    "Another quest checked off — awesome work!",
    "Way to show up for yourself today!",
    "Confidence grows every time you hit speak.",
    "You're crushing your daily practice!",
  ],
  limit: [
    "Today's live calls are full — earn XP offline!",
    "Tap any offline drill for instant +30 XP!",
    "No live calls needed to keep your streak alive.",
    "Sound Drills & Shadowing are unlimited today!",
    "Warm up offline now and come back at reset.",
    "Your voice grows even off the clock!",
  ],
  offline: [
    "Offline mode? No problem — 90 clips are ready!",
    "Try 2-Min Warm-Up or Shadowing Studio offline.",
    "Keep your streak alive with zero internet!",
    "Native Upgrades & Sound Drills are ready to go.",
    "Record yourself and hear your progress anywhere.",
    "Tap a quest below to keep earning XP offline!",
  ],
};

export function Talk2MeCompanion({
  mood,
  streakDays,
  level,
  rankTitle,
  sfxEnabled,
  onToggleSfx,
}: Talk2MeCompanionProps) {
  const [msgIndex, setMsgIndex] = useState(0);
  const [popping, setPopping] = useState(false);

  const lines = MESSAGES[mood];
  const currentLine =
    msgIndex === 0 && mood === "cheering" && streakDays > 0
      ? `${streakDays}-day streak! Keep that momentum going!`
      : lines[msgIndex % lines.length];

  const handleTap = () => {
    playTapChime();
    setMsgIndex((prev) => (prev + 1) % lines.length);
    setPopping(false);
    requestAnimationFrame(() => setPopping(true));
    window.setTimeout(() => setPopping(false), 340);
  };

  return (
    <div className="flex items-center gap-3 sm:gap-4">
      <button
        type="button"
        onClick={handleTap}
        aria-label="Tap your Talk2Me voice companion for a quick tip"
        title="Tap me for a quick tip!"
        className={`relative shrink-0 cursor-pointer rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A962] ${
          popping ? "animate-companion-pop" : "animate-companion-float"
        }`}
      >
        <svg
          width="66"
          height="66"
          viewBox="0 0 66 66"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="drop-shadow-md"
        >
          {/* Side sound-wave bars */}
          <rect x="3" y="25" width="5" height="16" rx="2.5" fill="#C9A962" opacity="0.9" />
          <rect x="58" y="25" width="5" height="16" rx="2.5" fill="#C9A962" opacity="0.9" />
          {/* Main Midnight Navy squircle badge */}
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
          {/* Subtle top sheen */}
          <rect
            x="16"
            y="12"
            width="34"
            height="6"
            rx="3"
            fill="#F6F3EC"
            opacity="0.12"
          />
          {/* Eyes */}
          {mood === "cheering" ? (
            <>
              <path
                d="M21 31C22.5 27.5 27.5 27.5 29 31"
                stroke="#F6F3EC"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M37 31C38.5 27.5 43.5 27.5 45 31"
                stroke="#F6F3EC"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </>
          ) : (
            <>
              <circle cx="25" cy="30" r="3.6" fill="#F6F3EC" />
              <circle cx="41" cy="30" r="3.6" fill="#F6F3EC" />
              <circle cx="26.2" cy="28.8" r="1.2" fill="#D8BE82" />
              <circle cx="42.2" cy="28.8" r="1.2" fill="#D8BE82" />
            </>
          )}
          {/* Warm smile */}
          <path
            d={
              mood === "limit"
                ? "M27 42C30.5 43.5 35.5 43.5 39 42"
                : "M24 40.5C27.5 45.5 38.5 45.5 42 40.5"
            }
            stroke="#D8BE82"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {/* Tiny golden mic crown dot */}
          <rect x="30" y="2" width="6" height="8" rx="3" fill="#D8BE82" />
        </svg>
      </button>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#0B162C] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#D8BE82] dark:bg-[#162544] dark:ring-1 dark:ring-[#C9A962]/35">
            Lv. {level} · {rankTitle}
          </span>
          <button
            type="button"
            onClick={onToggleSfx}
            aria-label={sfxEnabled ? "Mute sound effects" : "Enable sound effects"}
            title={sfxEnabled ? "Sound effects: On" : "Sound effects: Off"}
            className="inline-flex items-center gap-1 rounded-full border border-[#E2DCD0] bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#080F1E] dark:text-slate-300"
          >
            {sfxEnabled ? (
              <Volume2 className="h-3 w-3 text-[#8C6B23] dark:text-[#D8BE82]" />
            ) : (
              <VolumeX className="h-3 w-3 text-slate-400" />
            )}
            {sfxEnabled ? "SFX On" : "Muted"}
          </button>
        </div>

        <button
          type="button"
          onClick={handleTap}
          className="relative block max-w-md rounded-2xl rounded-tl-sm border border-[#E2DCD0] bg-[#FCFBF8] px-3.5 py-2 text-left text-xs font-bold leading-snug text-[#0B1324] shadow-xs transition hover:border-[#C29F52] dark:border-[#1E2B45] dark:bg-[#0E172B] dark:text-[#F4F2EC] dark:hover:border-[#C9A962]/55 sm:text-sm"
        >
          {currentLine}
        </button>
      </div>
    </div>
  );
}
