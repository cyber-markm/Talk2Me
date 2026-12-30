"use client";

import { loadSfxEnabled } from "./local-progress";

function playToneSequence(
  notes: Array<{ freq: number; endFreq?: number; duration: number; delay: number; gain: number }>
) {
  if (typeof window === "undefined" || !loadSfxEnabled()) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(note.freq, now + note.delay);
      if (note.endFreq) {
        osc.frequency.exponentialRampToValueAtTime(
          note.endFreq,
          now + note.delay + note.duration
        );
      }
      gainNode.gain.setValueAtTime(0.0001, now + note.delay);
      gainNode.gain.linearRampToValueAtTime(note.gain, now + note.delay + 0.015);
      gainNode.gain.exponentialRampToValueAtTime(
        0.0001,
        now + note.delay + note.duration
      );
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(now + note.delay);
      osc.stop(now + note.delay + note.duration + 0.02);
    }

    const totalMs =
      Math.max(...notes.map((n) => (n.delay + n.duration) * 1000)) + 120;
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, totalMs);
  } catch {
    // sound effects are purely optional
  }
}

export function playTapChime(): void {
  playToneSequence([
    { freq: 520, endFreq: 660, duration: 0.06, delay: 0, gain: 0.06 },
  ]);
}

export function playSuccessChime(): void {
  playToneSequence([
    { freq: 523.25, duration: 0.14, delay: 0, gain: 0.08 },
    { freq: 659.25, duration: 0.16, delay: 0.08, gain: 0.08 },
    { freq: 783.99, duration: 0.24, delay: 0.16, gain: 0.07 },
  ]);
}

export function playLevelUpChime(): void {
  playToneSequence([
    { freq: 523.25, duration: 0.12, delay: 0, gain: 0.08 },
    { freq: 659.25, duration: 0.12, delay: 0.09, gain: 0.08 },
    { freq: 783.99, duration: 0.14, delay: 0.18, gain: 0.085 },
    { freq: 1046.5, duration: 0.34, delay: 0.28, gain: 0.09 },
  ]);
}
