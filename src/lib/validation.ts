import { ACCENTS } from "./accents";
import { NATIVE_LANGUAGE_OPTIONS } from "./languages";
import { CONVERSATION_SCENARIOS, INTERVIEW_TRACKS } from "./scenarios";
import { TELEPROMPTER_SCRIPTS } from "./teleprompter-scripts";
import type {
  AccentId,
  InterviewerStyle,
  LiveCallStyle,
  NativeLanguageId,
  SpeakingPace,
  TeleprompterRoleId,
  TranscriptEntry,
} from "./types";

const VALID_ACCENTS = new Set<string>(ACCENTS.map((a) => a.id));
const VALID_PACES = new Set<string>(["steady", "natural", "fast"]);
const VALID_STYLES = new Set<string>(["friendly", "professional", "tough"]);
const VALID_LANGUAGES = new Set<string>(NATIVE_LANGUAGE_OPTIONS.map((l) => l.id));
const VALID_CONVERSATION_IDS = new Set<string>(
  CONVERSATION_SCENARIOS.map((s) => s.id)
);
const VALID_INTERVIEW_IDS = new Set<string>(INTERVIEW_TRACKS.map((s) => s.id));
const VALID_TP_ROLES = new Set<string>(TELEPROMPTER_SCRIPTS.map((s) => s.id));

export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  // Remove non-printable ASCII control chars except newline (\n) and tab (\t)
  const cleaned = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  return cleaned.trim().slice(0, maxLength);
}

export function validateAccentId(value: unknown): AccentId {
  if (typeof value === "string" && VALID_ACCENTS.has(value)) {
    return value as AccentId;
  }
  return "us";
}

export function validatePace(value: unknown): SpeakingPace {
  if (typeof value === "string" && VALID_PACES.has(value)) {
    return value as SpeakingPace;
  }
  return "natural";
}

export function validateInterviewerStyle(value: unknown): InterviewerStyle {
  if (typeof value === "string" && VALID_STYLES.has(value)) {
    return value as InterviewerStyle;
  }
  return "professional";
}

export function validateNativeLanguage(
  value: unknown
): NativeLanguageId | undefined {
  if (typeof value === "string" && VALID_LANGUAGES.has(value)) {
    return value as NativeLanguageId;
  }
  return undefined;
}

export function validateScenarioId(
  mode: "conversation" | "interview",
  value: unknown
): string {
  if (mode === "interview") {
    if (typeof value === "string" && VALID_INTERVIEW_IDS.has(value)) {
      return value;
    }
    return INTERVIEW_TRACKS[0].id;
  }
  if (typeof value === "string" && VALID_CONVERSATION_IDS.has(value)) {
    return value;
  }
  return CONVERSATION_SCENARIOS[0].id;
}

export function validateTeleprompterRoleId(value: unknown): TeleprompterRoleId {
  if (typeof value === "string" && VALID_TP_ROLES.has(value)) {
    return value as TeleprompterRoleId;
  }
  return TELEPROMPTER_SCRIPTS[0].id;
}

export function sanitizeTranscript(raw: unknown): TranscriptEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: TranscriptEntry[] = [];
  let totalChars = 0;
  const maxEntries = 150;
  const maxTotalChars = 20_000;

  for (const item of raw) {
    if (out.length >= maxEntries || totalChars >= maxTotalChars) break;
    if (!item || typeof item !== "object") continue;
    const entry = item as Partial<TranscriptEntry>;
    const text = sanitizeText(entry.text, 1000);
    if (!text) continue;
    const source = entry.source === "user" ? "user" : "model";
    totalChars += text.length;
    out.push({
      id: sanitizeText(entry.id, 80) || `${source}-${out.length}`,
      source,
      text,
      isFinal: Boolean(entry.isFinal),
      timestamp:
        typeof entry.timestamp === "number" && Number.isFinite(entry.timestamp)
          ? entry.timestamp
          : Date.now(),
    });
  }
  return out;
}

export function validateCallStyle(value: unknown): LiveCallStyle {
  return value === "duplex" ? "duplex" : "standard";
}

export function sanitizePracticePhrases(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (out.length >= 3) break;
    const cleaned = sanitizeText(item, 120);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

export function isValidBase64Audio(value: string): boolean {
  if (!value || value.length > 8_000_000) return false;
  // Fast sanity check without catastrophic backtracking
  return /^[A-Za-z0-9+/=\r\n]+$/.test(value);
}
