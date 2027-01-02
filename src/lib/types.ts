export type PracticeMode = "conversation" | "interview" | "teleprompter";

export type TeleprompterRoleId =
  | "tv-reporter"
  | "airline-speaker"
  | "tv-host"
  | "keynote-pitch"
  | "speed-drill"
  | "podcast-host"
  | "flight-attendant"
  | "sports-caster"
  | "bpo-deescalation"
  | "ted-opener";

export interface SavedTeleprompterScript {
  id: string;
  title: string;
  script: string;
  wpm: number;
  createdAt: number;
}

export interface TeleprompterScript {
  id: TeleprompterRoleId;
  title: string;
  roleLabel: string;
  tag: string;
  description: string;
  defaultWpm: number;
  script: string;
  deliveryCue: string;
}

export interface TeleprompterFeedback {
  overallScore: number;
  estimatedWpm: number;
  summary: string;
  metrics: {
    enunciation: MetricScore;
    pacingAndBreath: MetricScore;
    broadcastEnergy: MetricScore;
    scriptAccuracy: MetricScore;
  };
  whatShined: string[];
  wordSpotlights: Array<{
    wordOrPhrase: string;
    tip: string;
  }>;
  nextDrillTip: string;
}

export type AccentId = "us" | "uk" | "au" | "ca" | "neutral";

export type SpeakingPace = "steady" | "natural" | "fast";

export type InterviewerStyle = "friendly" | "professional" | "tough";

export type NativeLanguageId = "bisaya" | "tagalog";

export type LiveCallStyle = "standard" | "duplex";

export interface CallStats {
  userWords: number;
  partnerWords: number;
  talkRatioPct: number;
  estimatedWpm: number | null;
  fillerCount: number;
  topFillers: Array<{ word: string; count: number }>;
}

export interface SessionConfig {
  mode: PracticeMode;
  accentId: AccentId;
  pace: SpeakingPace;
  scenarioId: string;
  callStyle?: LiveCallStyle;
  cebuanoCoaching?: boolean;
  nativeLanguage?: NativeLanguageId;
  interviewerStyle?: InterviewerStyle;
  targetRole?: string;
  jobDescription?: string;
  customScenario?: string;
  candidateBackground?: string;
  practicePhrases?: string[];
  previousVoice?: string;
}

export interface PhrasebookItem {
  id: string;
  kind: "upgrade" | "word";
  original?: string;
  phrase: string;
  note: string;
  sourceTitle: string;
  createdAt: number;
  mastered: boolean;
}

export interface StreakData {
  currentStreak: number;
  bestStreak: number;
  lastPracticeDate: string | null;
  totalSessions: number;
  activeDates?: string[];
}

export interface XpData {
  totalXp: number;
  level: number;
  rankTitle: string;
  levelStartXp: number;
  nextLevelXp: number;
  sfxEnabled: boolean;
}

export type DailyQuestId = "warmup" | "drill" | "speak";

export interface DailyQuestProgress {
  date: string;
  warmup: boolean;
  drill: boolean;
  speak: boolean;
  xpEarnedToday: number;
}

export interface TranscriptEntry {
  id: string;
  source: "user" | "model";
  text: string;
  isFinal: boolean;
  timestamp: number;
}

export interface MetricScore {
  score: number;
  note: string;
}

export interface NaturalUpgrade {
  youSaid: string;
  nativeAlternative: string;
  why: string;
}

export interface FeedbackReport {
  overallScore: number;
  summary: string;
  metrics: {
    clarity: MetricScore;
    confidenceAndPacing: MetricScore;
    naturalness: MetricScore;
    roleReadiness: MetricScore;
  };
  strengths: string[];
  naturalUpgrades: NaturalUpgrade[];
  pronunciationAndHabitTips: string[];
  retryChallenge: {
    question: string;
    tip: string;
  };
}

export interface SavedSession {
  id: string;
  createdAt: number;
  durationSeconds: number;
  config: SessionConfig;
  transcript: TranscriptEntry[];
  feedback?: FeedbackReport;
  teleprompterMeta?: {
    roleTitle: string;
    targetWpm: number;
    scriptExcerpt: string;
    feedback: TeleprompterFeedback;
  };
}

export interface LiveSessionResponse {
  interactionId: string;
  authToken: string;
  resolvedVoice: string;
  resolvedModel: "gemini-live-1" | "gemini-live-duplex-1";
  duplexFallback?: boolean;
  accentLabel: string;
  openingCue: string;
}

export type AppView =
  | "setup"
  | "call"
  | "feedback"
  | "teleprompter"
  | "offline-interview"
  | "sound-drills"
  | "phrase-upgrades"
  | "shadowing"
  | "quiz"
  | "thirty-day"
  | "no-freeze";

export interface UserPreferences {
  goal: "interview" | "work" | "everyday";
  nativeLanguage: NativeLanguageId;
  accentId: AccentId;
  speed?: "normal" | "slow";
}
