import type {
  PhrasebookItem,
  SavedTeleprompterScript,
  StreakData,
} from "./types";

const STREAK_KEY = "talk2me_streak_v1";
const PHRASEBOOK_KEY = "talk2me_phrasebook_v1";
const CUSTOM_SCRIPTS_KEY = "talk2me_custom_scripts_v1";
const WARMUP_KEY = "talk2me_warmup_v1";
const MAX_PHRASES = 150;
const MAX_CUSTOM_SCRIPTS = 20;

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
  activeDates: [],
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
    const rawDates = Array.isArray(parsed.activeDates)
      ? parsed.activeDates.filter((d): d is string => typeof d === "string")
      : [];
    const activeDates =
      rawDates.length > 0 ? rawDates.slice(-30) : last ? [last] : [];
    return {
      currentStreak: alive ? Math.max(0, Number(parsed.currentStreak) || 0) : 0,
      bestStreak: Math.max(0, Number(parsed.bestStreak) || 0),
      lastPracticeDate: last,
      totalSessions: Math.max(0, Number(parsed.totalSessions) || 0),
      activeDates,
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

  const dateSet = new Set(current.activeDates ?? []);
  dateSet.add(today);
  const activeDates = Array.from(dateSet).sort().slice(-30);

  const next: StreakData = {
    currentStreak: nextStreak,
    bestStreak: Math.max(current.bestStreak, nextStreak),
    lastPracticeDate: today,
    totalSessions: current.totalSessions + 1,
    activeDates,
  };

  try {
    localStorage.setItem(STREAK_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function loadPhrasebook(): PhrasebookItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PHRASEBOOK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const cleaned = parsed.filter(
      (item): item is PhrasebookItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as PhrasebookItem).id === "string" &&
        !(item as PhrasebookItem).id.startsWith("starter-")
    );
    if (cleaned.length !== parsed.length) {
      savePhrasebook(cleaned);
    }
    return cleaned;
  } catch {
    return [];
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

export function removePhraseFromPhrasebook(phrase: string): PhrasebookItem[] {
  const target = phrase.trim().toLowerCase();
  const existing = loadPhrasebook();
  if (!target) return existing;
  const next = existing.filter(
    (item) => item.phrase.trim().toLowerCase() !== target
  );
  if (next.length !== existing.length) {
    savePhrasebook(next);
  }
  return next;
}

export function togglePhrasebookItem(
  item: Omit<PhrasebookItem, "id" | "createdAt" | "mastered">
): { items: PhrasebookItem[]; saved: boolean } {
  const key = item.phrase.trim().toLowerCase();
  if (!key) {
    return { items: loadPhrasebook(), saved: false };
  }
  const existing = loadPhrasebook();
  const exists = existing.some((p) => p.phrase.trim().toLowerCase() === key);
  if (exists) {
    const next = existing.filter((p) => p.phrase.trim().toLowerCase() !== key);
    savePhrasebook(next);
    return { items: next, saved: false };
  }
  const next = addItemsToPhrasebook([item]);
  return { items: next, saved: true };
}

export function loadCustomScripts(): SavedTeleprompterScript[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CUSTOM_SCRIPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedTeleprompterScript =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as SavedTeleprompterScript).id === "string" &&
        typeof (item as SavedTeleprompterScript).title === "string" &&
        typeof (item as SavedTeleprompterScript).script === "string"
    );
  } catch {
    return [];
  }
}

export function saveCustomScript(input: {
  title: string;
  script: string;
  wpm: number;
}): SavedTeleprompterScript[] {
  const cleanedTitle = input.title.trim().slice(0, 80);
  const cleanedScript = input.script.trim().slice(0, 6000);
  if (!cleanedTitle || !cleanedScript) return loadCustomScripts();

  const existing = loadCustomScripts();
  const nextItem: SavedTeleprompterScript = {
    id: `cs-${Date.now()}`,
    title: cleanedTitle,
    script: cleanedScript,
    wpm: Math.max(100, Math.min(220, Math.round(input.wpm) || 150)),
    createdAt: Date.now(),
  };
  const next = [nextItem, ...existing].slice(0, MAX_CUSTOM_SCRIPTS);
  try {
    localStorage.setItem(CUSTOM_SCRIPTS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function deleteCustomScript(id: string): SavedTeleprompterScript[] {
  const next = loadCustomScripts().filter((item) => item.id !== id);
  try {
    localStorage.setItem(CUSTOM_SCRIPTS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function isWarmupDoneToday(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(WARMUP_KEY) === todayKey();
  } catch {
    return false;
  }
}

export function markWarmupDoneToday(): void {
  try {
    localStorage.setItem(WARMUP_KEY, todayKey());
  } catch {
    // ignore storage errors
  }
}

const SESSIONS_KEY = "talk2me_sessions_v1";

export function exportUserBackup(): string {
  let sessions: unknown[] = [];
  let warmupDate: string | null = null;
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(SESSIONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) sessions = parsed;
      }
      warmupDate = localStorage.getItem(WARMUP_KEY);
    } catch {
      // ignore
    }
  }

  return JSON.stringify(
    {
      app: "Talk2Me",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        streak: loadStreak(),
        phrasebook: loadPhrasebook(),
        sessions,
        customScripts: loadCustomScripts(),
        warmupDate,
      },
    },
    null,
    2
  );
}

export function importUserBackup(rawJson: string): {
  ok: boolean;
  error?: string;
  summary?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: "That file isn't valid JSON." };
  }

  if (!parsed || typeof parsed !== "object") {
    return { ok: false, error: "Invalid backup file format." };
  }

  const obj = parsed as {
    app?: unknown;
    version?: unknown;
    data?: Record<string, unknown>;
  };

  if (obj.app !== "Talk2Me" || obj.version !== 1 || !obj.data || typeof obj.data !== "object") {
    return {
      ok: false,
      error: "Please select a Talk2Me backup (.json) file.",
    };
  }

  const data = obj.data;
  let restoredSessions = 0;
  let restoredPhrases = 0;
  let restoredStreak = 0;

  try {
    if (data.streak && typeof data.streak === "object") {
      const s = data.streak as Partial<StreakData>;
      const cleanStreak: StreakData = {
        currentStreak: Math.max(0, Number(s.currentStreak) || 0),
        bestStreak: Math.max(0, Number(s.bestStreak) || 0),
        lastPracticeDate:
          typeof s.lastPracticeDate === "string" ? s.lastPracticeDate : null,
        totalSessions: Math.max(0, Number(s.totalSessions) || 0),
        activeDates: Array.isArray(s.activeDates)
          ? s.activeDates
              .filter((d): d is string => typeof d === "string")
              .slice(-30)
          : [],
      };
      localStorage.setItem(STREAK_KEY, JSON.stringify(cleanStreak));
      restoredStreak = cleanStreak.currentStreak;
    }

    if (Array.isArray(data.phrasebook)) {
      const cleanPb = data.phrasebook
        .filter(
          (item): item is PhrasebookItem =>
            Boolean(item) &&
            typeof item === "object" &&
            typeof (item as PhrasebookItem).id === "string" &&
            !(item as PhrasebookItem).id.startsWith("starter-") &&
            typeof (item as PhrasebookItem).phrase === "string"
        )
        .slice(0, MAX_PHRASES);
      localStorage.setItem(PHRASEBOOK_KEY, JSON.stringify(cleanPb));
      restoredPhrases = cleanPb.length;
    }

    if (Array.isArray(data.sessions)) {
      const cleanSessions = data.sessions.slice(0, 30);
      localStorage.setItem(SESSIONS_KEY, JSON.stringify(cleanSessions));
      restoredSessions = cleanSessions.length;
    }

    if (Array.isArray(data.customScripts)) {
      const cleanScripts = data.customScripts
        .filter(
          (item): item is SavedTeleprompterScript =>
            Boolean(item) &&
            typeof item === "object" &&
            typeof (item as SavedTeleprompterScript).id === "string" &&
            typeof (item as SavedTeleprompterScript).title === "string" &&
            typeof (item as SavedTeleprompterScript).script === "string"
        )
        .slice(0, MAX_CUSTOM_SCRIPTS);
      localStorage.setItem(CUSTOM_SCRIPTS_KEY, JSON.stringify(cleanScripts));
    }

    if (typeof data.warmupDate === "string") {
      localStorage.setItem(WARMUP_KEY, data.warmupDate);
    }
  } catch {
    return {
      ok: false,
      error: "Could not save backup data on this device.",
    };
  }

  return {
    ok: true,
    summary: `Restored ${restoredSessions} session${restoredSessions === 1 ? "" : "s"}, ${restoredPhrases} phrase${restoredPhrases === 1 ? "" : "s"}, and a ${restoredStreak}-day streak.`,
  };
}
