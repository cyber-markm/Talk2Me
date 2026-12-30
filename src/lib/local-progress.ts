import type { PhrasebookItem, StreakData } from "./types";

const STREAK_KEY = "talk2me_streak_v1";
const PHRASEBOOK_KEY = "talk2me_phrasebook_v1";
const MAX_PHRASES = 150;

function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function yesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return todayKey(d);
}

export const EMPTY_STREAK: StreakData = {
  currentStreak: 0,
  bestStreak: 0,
  lastPracticeDate: null,
  totalSessions: 0,
};

export function loadStreak(): StreakData {
  if (typeof window === "undefined") return EMPTY_STREAK;
  try {
    const raw = localStorage.getItem(STREAK_KEY);
    if (!raw) return EMPTY_STREAK;
    const parsed = JSON.parse(raw) as Partial<StreakData>;
    const today = todayKey();
    const yesterday = yesterdayKey();
    const last =
      typeof parsed.lastPracticeDate === "string"
        ? parsed.lastPracticeDate
        : null;
    const alive = last === today || last === yesterday;
    return {
      currentStreak: alive ? Math.max(0, Number(parsed.currentStreak) || 0) : 0,
      bestStreak: Math.max(0, Number(parsed.bestStreak) || 0),
      lastPracticeDate: last,
      totalSessions: Math.max(0, Number(parsed.totalSessions) || 0),
    };
  } catch {
    return EMPTY_STREAK;
  }
}

export function recordPracticeToday(): StreakData {
  const current = loadStreak();
  const today = todayKey();
  const yesterday = yesterdayKey();

  let nextStreak = current.currentStreak;
  if (current.lastPracticeDate === today) {
    nextStreak = Math.max(1, current.currentStreak);
  } else if (current.lastPracticeDate === yesterday) {
    nextStreak = current.currentStreak + 1;
  } else {
    nextStreak = 1;
  }

  const next: StreakData = {
    currentStreak: nextStreak,
    bestStreak: Math.max(current.bestStreak, nextStreak),
    lastPracticeDate: today,
    totalSessions: current.totalSessions + 1,
  };

  try {
    localStorage.setItem(STREAK_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export const STARTER_PHRASES: PhrasebookItem[] = [
  {
    id: "starter-1",
    kind: "upgrade",
    original: "I will revert back to you.",
    phrase: "I'll follow up with you as soon as I have an update.",
    note: "Sounds much warmer and more natural to global clients and recruiters.",
    sourceTitle: "Starter Tip",
    createdAt: 1,
    mastered: false,
  },
  {
    id: "starter-2",
    kind: "upgrade",
    original: "For a while, please.",
    phrase: "Just a moment, please — I'll check that for you.",
    note: "Native speakers use 'just a moment' instead of 'for a while' on calls.",
    sourceTitle: "Starter Tip",
    createdAt: 2,
    mastered: false,
  },
  {
    id: "starter-3",
    kind: "upgrade",
    original: "Can you repeat again?",
    phrase: "Could you say that one more time, a bit more slowly?",
    note: "Clean, polite, and avoids repeating 'repeat' + 'again'.",
    sourceTitle: "Starter Tip",
    createdAt: 3,
    mastered: false,
  },
  {
    id: "starter-4",
    kind: "upgrade",
    original: "I'll handle this already.",
    phrase: "I'll take care of that right away.",
    note: "Shows ownership clearly in customer calls and work check-ins.",
    sourceTitle: "Starter Tip",
    createdAt: 4,
    mastered: false,
  },
  {
    id: "starter-5",
    kind: "word",
    phrase: "What I learned from that experience was...",
    note: "A confident sentence starter for finishing interview stories strongly.",
    sourceTitle: "Starter Tip",
    createdAt: 5,
    mastered: false,
  },
];

export function loadPhrasebook(): PhrasebookItem[] {
  if (typeof window === "undefined") return STARTER_PHRASES;
  try {
    const raw = localStorage.getItem(PHRASEBOOK_KEY);
    if (!raw) {
      localStorage.setItem(PHRASEBOOK_KEY, JSON.stringify(STARTER_PHRASES));
      return STARTER_PHRASES;
    }
    const parsed = JSON.parse(raw) as PhrasebookItem[];
    return Array.isArray(parsed) ? parsed : STARTER_PHRASES;
  } catch {
    return STARTER_PHRASES;
  }
}

export function savePhrasebook(items: PhrasebookItem[]): void {
  try {
    localStorage.setItem(
      PHRASEBOOK_KEY,
      JSON.stringify(items.slice(0, MAX_PHRASES))
    );
  } catch {
    // ignore storage errors
  }
}

export function addItemsToPhrasebook(
  newItems: Array<Omit<PhrasebookItem, "id" | "createdAt" | "mastered">>
): PhrasebookItem[] {
  const existing = loadPhrasebook();
  const seen = new Set(existing.map((i) => i.phrase.trim().toLowerCase()));
  const toAdd: PhrasebookItem[] = [];
  const now = Date.now();

  newItems.forEach((item, idx) => {
    const cleaned = item.phrase.trim();
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    toAdd.push({
      ...item,
      phrase: cleaned,
      id: `pb-${now}-${idx}`,
      createdAt: now + idx,
      mastered: false,
    });
  });

  if (toAdd.length === 0) return existing;
  const next = [...toAdd, ...existing].slice(0, MAX_PHRASES);
  savePhrasebook(next);
  return next;
}
