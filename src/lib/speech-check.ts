"use client";

export interface SpeechCheckResult {
  heard: string;
  matchPct: number;
  missedWords: string[];
  passed: boolean;
}

interface SpeechRecognitionAltLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0?: SpeechRecognitionAltLike;
}

interface SpeechRecognitionEventLike {
  results?: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechCheckSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

function normalizeWords(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

export function scoreSpokenMatch(
  expected: string,
  heard: string
): SpeechCheckResult {
  const expectedWords = normalizeWords(expected);
  const heardSet = new Set(normalizeWords(heard));

  if (expectedWords.length === 0) {
    return {
      heard: heard.trim(),
      matchPct: 0,
      missedWords: [],
      passed: false,
    };
  }

  let matched = 0;
  const missed: string[] = [];
  const seenMissed = new Set<string>();

  for (const w of expectedWords) {
    if (heardSet.has(w)) {
      matched++;
    } else if (!seenMissed.has(w)) {
      seenMissed.add(w);
      missed.push(w);
    }
  }

  const matchPct = Math.round((matched / expectedWords.length) * 100);
  return {
    heard: heard.trim(),
    matchPct,
    missedWords: missed.slice(0, 3),
    passed: matchPct >= 80,
  };
}

export function createSpeechCheckSession(
  lang: string,
  callbacks: {
    onResult: (transcript: string) => void;
    onError: (message: string) => void;
    onEnd: () => void;
  }
): { stop: () => void } | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;

  const rec = new Ctor();
  let stopped = false;

  rec.lang = lang;
  rec.continuous = false;
  rec.interimResults = false;
  rec.maxAlternatives = 1;

  rec.onresult = (ev) => {
    const transcript = ev.results?.[0]?.[0]?.transcript ?? "";
    if (transcript.trim()) {
      callbacks.onResult(transcript.trim());
    }
  };

  rec.onerror = (ev) => {
    if (stopped) return;
    const err = ev.error ?? "";
    if (err === "not-allowed" || err === "service-not-allowed") {
      callbacks.onError("Microphone permission was denied.");
    } else if (err === "no-speech") {
      callbacks.onError(
        "Didn't catch any speech — tap Check Clarity and speak clearly."
      );
    } else if (err !== "aborted") {
      callbacks.onError("Speech check isn't available right now.");
    }
  };

  rec.onend = () => {
    callbacks.onEnd();
  };

  try {
    rec.start();
  } catch {
    callbacks.onError("Speech check couldn't start — try again.");
    return null;
  }

  return {
    stop: () => {
      stopped = true;
      try {
        rec.abort();
      } catch {
        // ignore abort errors
      }
    },
  };
}
