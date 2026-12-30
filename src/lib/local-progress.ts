import type {
  AccentId,
  DailyQuestId,
  DailyQuestProgress,
  NativeLanguageId,
  PhrasebookItem,
  SavedTeleprompterScript,
  StreakData,
  UserPreferences,
  XpData,
} from "./types";

const STREAK_KEY = "talk2me_streak_v1";
const PHRASEBOOK_KEY = "talk2me_phrasebook_v1";
const CUSTOM_SCRIPTS_KEY = "talk2me_custom_scripts_v1";
const WARMUP_KEY = "talk2me_warmup_v1";
const XP_KEY = "talk2me_xp_v1";
const QUESTS_KEY = "talk2me_quests_v1";
const SFX_KEY = "talk2me_sfx_v1";
const PROGRAM_30DAY_KEY = "talk2me_30day_v1";
const ONBOARDING_KEY = "talk2me_onboarding_v1";
const PREFS_KEY = "talk2me_prefs_v1";
const MAX_PHRASES = 150;
const MAX_CUSTOM_SCRIPTS = 20;

export const LEVEL_THRESHOLDS = [0, 100, 250, 500, 900, 1500] as const;
const LEVEL_RANKS = [
  "Starter",
  "Clear Speaker",
  "Confident Talker",
  "Global Communicator",
  "Fluency Pro",
  "Master Speaker",
] as const;

export function computeLevelInfo(totalXp: number): {
  level: number;
  rankTitle: string;
  levelStartXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.round(Number(totalXp) || 0));
  let idx = 0;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (safeXp >= LEVEL_THRESHOLDS[i]) idx = i;
  }
  const level = idx + 1;
  const rankTitle = LEVEL_RANKS[idx] ?? LEVEL_RANKS[LEVEL_RANKS.length - 1];
  const levelStartXp = LEVEL_THRESHOLDS[idx];
  const isMax = idx >= LEVEL_THRESHOLDS.length - 1;
  const nextLevelXp = isMax ? levelStartXp + 500 : LEVEL_THRESHOLDS[idx + 1];
  const span = Math.max(1, nextLevelXp - levelStartXp);
  const progressPct = Math.max(
    4,
    Math.min(100, Math.round(((safeXp - levelStartXp) / span) * 100))
  );
  return { level, rankTitle, levelStartXp, nextLevelXp, progressPct };
}

export const EMPTY_XP: XpData = {
  totalXp: 0,
  level: 1,
  rankTitle: LEVEL_RANKS[0],
  levelStartXp: 0,
  nextLevelXp: LEVEL_THRESHOLDS[1],
  sfxEnabled: true,
};

export function loadSfxEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return localStorage.getItem(SFX_KEY) !== "0";
  } catch {
    return true;
  }
}

export function saveSfxEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SFX_KEY, enabled ? "1" : "0");
  } catch {
    // ignore storage errors
  }
}

export function loadXpData(): XpData {
  if (typeof window === "undefined") return EMPTY_XP;
  try {
    const raw = localStorage.getItem(XP_KEY);
    const parsed = raw ? (JSON.parse(raw) as { totalXp?: number }) : {};
    const totalXp = Math.max(0, Math.round(Number(parsed.totalXp) || 0));
    const info = computeLevelInfo(totalXp);
    return {
      totalXp,
      level: info.level,
      rankTitle: info.rankTitle,
      levelStartXp: info.levelStartXp,
      nextLevelXp: info.nextLevelXp,
      sfxEnabled: loadSfxEnabled(),
    };
  } catch {
    return { ...EMPTY_XP, sfxEnabled: loadSfxEnabled() };
  }
}

export function addXp(amount: number): { xp: XpData; leveledUp: boolean } {
  const prev = loadXpData();
  const gain = Math.max(0, Math.round(amount));
  const nextTotal = prev.totalXp + gain;
  const info = computeLevelInfo(nextTotal);
  const xp: XpData = {
    totalXp: nextTotal,
    level: info.level,
    rankTitle: info.rankTitle,
    levelStartXp: info.levelStartXp,
    nextLevelXp: info.nextLevelXp,
    sfxEnabled: loadSfxEnabled(),
  };
  try {
    localStorage.setItem(XP_KEY, JSON.stringify({ totalXp: nextTotal }));
  } catch {
    // ignore storage errors
  }
  return { xp, leveledUp: info.level > prev.level };
}

export function emptyDailyQuests(): DailyQuestProgress {
  return {
    date: todayKey(),
    warmup: false,
    drill: false,
    speak: false,
    xpEarnedToday: 0,
  };
}

export function loadDailyQuests(): DailyQuestProgress {
  if (typeof window === "undefined") return emptyDailyQuests();
  const today = todayKey();
  try {
    const raw = localStorage.getItem(QUESTS_KEY);
    if (!raw) return emptyDailyQuests();
    const parsed = JSON.parse(raw) as Partial<DailyQuestProgress>;
    if (parsed.date !== today) return emptyDailyQuests();
    return {
      date: today,
      warmup: Boolean(parsed.warmup),
      drill: Boolean(parsed.drill),
      speak: Boolean(parsed.speak),
      xpEarnedToday: Math.max(0, Number(parsed.xpEarnedToday) || 0),
    };
  } catch {
    return emptyDailyQuests();
  }
}

export function completeDailyQuest(
  questId: DailyQuestId,
  xpReward: number
): {
  quests: DailyQuestProgress;
  xp: XpData;
  newlyCompleted: boolean;
  leveledUp: boolean;
} {
  const current = loadDailyQuests();
  const alreadyDone = current[questId];
  if (alreadyDone) {
    return {
      quests: current,
      xp: loadXpData(),
      newlyCompleted: false,
      leveledUp: false,
    };
  }
  const nextQuests: DailyQuestProgress = {
    ...current,
    [questId]: true,
    xpEarnedToday: current.xpEarnedToday + Math.max(0, Math.round(xpReward)),
  };
  try {
    localStorage.setItem(QUESTS_KEY, JSON.stringify(nextQuests));
  } catch {
    // ignore storage errors
  }
  const { xp, leveledUp } = addXp(xpReward);
  return { quests: nextQuests, xp, newlyCompleted: true, leveledUp };
}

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

function sanitizeProgramDays(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const valid = new Set<number>();
  for (const item of raw) {
    const n = Number(item);
    if (Number.isInteger(n) && n >= 1 && n <= 30) {
      valid.add(n);
    }
  }
  return Array.from(valid).sort((a, b) => a - b);
}

export function loadCompletedProgramDays(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PROGRAM_30DAY_KEY);
    if (!raw) return [];
    return sanitizeProgramDays(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function toggleProgramDay(day: number): {
  days: number[];
  completedNow: boolean;
} {
  const n = Math.round(day);
  if (!Number.isInteger(n) || n < 1 || n > 30) {
    return { days: loadCompletedProgramDays(), completedNow: false };
  }
  const current = new Set(loadCompletedProgramDays());
  let completedNow = false;
  if (current.has(n)) {
    current.delete(n);
    completedNow = false;
  } else {
    current.add(n);
    completedNow = true;
  }
  const days = Array.from(current).sort((a, b) => a - b);
  try {
    localStorage.setItem(PROGRAM_30DAY_KEY, JSON.stringify(days));
  } catch {
    // ignore storage errors
  }
  return { days, completedNow };
}

export function hasCompletedOnboarding(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return localStorage.getItem(ONBOARDING_KEY) === "done_v1";
  } catch {
    return true;
  }
}

export function markOnboardingDone(): void {
  try {
    localStorage.setItem(ONBOARDING_KEY, "done_v1");
  } catch {
    // ignore storage errors
  }
}

const VALID_GOALS = new Set(["interview", "work", "everyday"]);
const VALID_LANGS = new Set(["bisaya", "tagalog"]);
const VALID_ACCENTS = new Set(["us", "uk", "au", "ca", "neutral"]);

function sanitizeUserPreferences(raw: unknown): UserPreferences | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.goal !== "string" ||
    !VALID_GOALS.has(obj.goal) ||
    typeof obj.nativeLanguage !== "string" ||
    !VALID_LANGS.has(obj.nativeLanguage) ||
    typeof obj.accentId !== "string" ||
    !VALID_ACCENTS.has(obj.accentId)
  ) {
    return null;
  }
  return {
    goal: obj.goal as UserPreferences["goal"],
    nativeLanguage: obj.nativeLanguage as NativeLanguageId,
    accentId: obj.accentId as AccentId,
    speed: obj.speed === "slow" ? "slow" : "normal",
  };
}

export function loadUserPreferences(): UserPreferences | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return null;
    return sanitizeUserPreferences(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveUserPreferences(prefs: UserPreferences): void {
  const clean = sanitizeUserPreferences(prefs);
  if (!clean) return;
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
}

export function patchUserPreferences(
  partial: Partial<UserPreferences>
): UserPreferences {
  const current = loadUserPreferences() ?? {
    goal: "everyday" as const,
    nativeLanguage: "bisaya" as const,
    accentId: "us" as const,
    speed: "normal" as const,
  };
  const next: UserPreferences = {
    goal: partial.goal ?? current.goal,
    nativeLanguage: partial.nativeLanguage ?? current.nativeLanguage,
    accentId: partial.accentId ?? current.accentId,
    speed: partial.speed ?? current.speed ?? "normal",
  };
  saveUserPreferences(next);
  return next;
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
        xp: { totalXp: loadXpData().totalXp },
        quests: loadDailyQuests(),
        programDays: loadCompletedProgramDays(),
        prefs: loadUserPreferences(),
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

    if (data.xp && typeof data.xp === "object") {
      const xpObj = data.xp as { totalXp?: unknown };
      const totalXp = Math.max(0, Math.round(Number(xpObj.totalXp) || 0));
      localStorage.setItem(XP_KEY, JSON.stringify({ totalXp }));
    }

    if (data.quests && typeof data.quests === "object") {
      const q = data.quests as Partial<DailyQuestProgress>;
      if (typeof q.date === "string") {
        localStorage.setItem(
          QUESTS_KEY,
          JSON.stringify({
            date: q.date,
            warmup: Boolean(q.warmup),
            drill: Boolean(q.drill),
            speak: Boolean(q.speak),
            xpEarnedToday: Math.max(0, Number(q.xpEarnedToday) || 0),
          })
        );
      }
    }

    if (Array.isArray(data.programDays)) {
      const cleanDays = sanitizeProgramDays(data.programDays);
      localStorage.setItem(PROGRAM_30DAY_KEY, JSON.stringify(cleanDays));
    }

    if (data.prefs && typeof data.prefs === "object") {
      const cleanPrefs = sanitizeUserPreferences(data.prefs);
      if (cleanPrefs) {
        localStorage.setItem(PREFS_KEY, JSON.stringify(cleanPrefs));
      }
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
