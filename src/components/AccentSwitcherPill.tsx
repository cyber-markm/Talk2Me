"use client";

import { ChevronDown, Globe2 } from "lucide-react";
import { ACCENTS, getAccentById } from "@/lib/accents";
import { playTapChime } from "@/lib/sound-fx";
import type { AccentId } from "@/lib/types";

interface AccentSwitcherPillProps {
  accentId: AccentId;
  onSelectAccent: (accentId: AccentId) => void;
  className?: string;
}

export function AccentSwitcherPill({
  accentId,
  onSelectAccent,
  className = "",
}: AccentSwitcherPillProps) {
  const accent = getAccentById(accentId);

  return (
    <label
      className={`relative inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[#DEC994] bg-[#FBF6E8] py-1 pl-2.5 pr-6 text-[11px] font-bold text-[#7A5B1A] transition focus-within:ring-2 focus-within:ring-[#C9A962]/40 dark:border-[#C9A962]/30 dark:bg-[#14223E] dark:text-[#E2CB92] ${className}`}
      title={`Speaker accent: ${accent.label}`}
    >
      <Globe2 className="h-3 w-3 shrink-0" />
      <select
        aria-label="Choose speaker accent"
        value={accentId}
        onChange={(e) => {
          playTapChime();
          onSelectAccent(e.target.value as AccentId);
        }}
        className="cursor-pointer appearance-none bg-transparent pr-1 text-[11px] font-bold text-[#7A5B1A] outline-none dark:text-[#E2CB92]"
      >
        {ACCENTS.map((item) => (
          <option
            key={item.id}
            value={item.id}
            className="bg-white text-[#0B1324] dark:bg-[#0C1426] dark:text-[#F4F2EC]"
          >
            {item.regionBadge} · {item.shortLabel}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 h-3 w-3 shrink-0 opacity-75" />
    </label>
  );
}
