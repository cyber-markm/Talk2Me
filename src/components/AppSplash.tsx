"use client";

import { useEffect, useState } from "react";
import { AudioLines } from "lucide-react";

const SPLASH_KEY = "talk2me_splash_seen";

export function AppSplash() {
  const [phase, setPhase] = useState<"visible" | "fading" | "hidden">("visible");

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SPLASH_KEY) === "1") {
        setPhase("hidden");
        return;
      }
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      // ignore sessionStorage restrictions
    }

    const fadeTimer = window.setTimeout(() => {
      setPhase("fading");
    }, 650);

    const hideTimer = window.setTimeout(() => {
      setPhase("hidden");
    }, 950);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (phase === "hidden") return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#F6F3EC] px-6 text-[#0B1324] transition-opacity duration-300 dark:bg-[#050914] dark:text-[#F4F2EC] ${
        phase === "fading" ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="animate-gentle-pulse flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0B162C] text-[#D8BE82] shadow-lg ring-2 ring-[#C9A962]/45 dark:bg-[#121F3B]">
          <AudioLines className="h-8 w-8" />
        </div>

        <div>
          <div className="text-2xl font-extrabold tracking-tight text-[#0B1324] dark:text-[#F4F2EC]">
            Talk2Me
          </div>
          <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
            English Speaking Practice
          </p>
        </div>

        <div className="mt-1 h-1 w-40 overflow-hidden rounded-full bg-[#E6E0D3] dark:bg-[#1A2640]">
          <div className="animate-splash-progress h-full w-full rounded-full bg-[#C29F52] dark:bg-[#D8BE82]" />
        </div>

        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Preparing your speaking studio...
        </p>
      </div>
    </div>
  );
}
