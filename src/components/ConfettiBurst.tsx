"use client";

import { useEffect, useState } from "react";

interface ConfettiPiece {
  id: number;
  left: string;
  delay: string;
  duration: string;
  color: string;
  size: number;
  rounded: boolean;
}

const COLORS = ["#D8BE82", "#C29F52", "#10B981", "#F6F3EC", "#E87A3E"];

function buildPieces(): ConfettiPiece[] {
  return Array.from({ length: 24 }, (_, i) => ({
    id: i,
    left: `${(i * 4.1 + (i % 3) * 1.4).toFixed(1)}%`,
    delay: `${((i % 6) * 0.06).toFixed(2)}s`,
    duration: `${(1.15 + (i % 4) * 0.14).toFixed(2)}s`,
    color: COLORS[i % COLORS.length],
    size: 7 + (i % 3) * 3,
    rounded: i % 2 === 0,
  }));
}

export function ConfettiBurst({ triggerKey }: { triggerKey: number }) {
  const [active, setActive] = useState(false);
  const [pieces] = useState<ConfettiPiece[]>(() => buildPieces());

  useEffect(() => {
    if (triggerKey <= 0) return;
    setActive(true);
    const id = window.setTimeout(() => setActive(false), 1600);
    return () => window.clearTimeout(id);
  }, [triggerKey]);

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[90] overflow-hidden"
    >
      {pieces.map((p) => (
        <span
          key={`${triggerKey}-${p.id}`}
          className="animate-confetti-fall fixed top-0"
          style={{
            left: p.left,
            width: p.size,
            height: p.rounded ? p.size : p.size * 0.55,
            backgroundColor: p.color,
            borderRadius: p.rounded ? "9999px" : "2px",
            animationDelay: p.delay,
            animationDuration: p.duration,
          }}
        />
      ))}
    </div>
  );
}
