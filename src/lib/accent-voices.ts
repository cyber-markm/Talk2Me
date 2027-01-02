import type { GoogleGenAI } from "@google/genai";
import type { AccentOption } from "./accents";
import type { AccentId } from "./types";

const voicePoolCache = new Map<AccentId, string[]>();
const NEUTRAL_VOICE_POOL = ["Fola", "Sulafat", "Callirrhoe", "Aoede"];

function dedupeVoices(voices: Array<string | undefined>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of voices) {
    const trimmed = v?.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

export async function resolveAccentVoicePool(
  ai: GoogleGenAI,
  accent: AccentOption
): Promise<string[]> {
  const cached = voicePoolCache.get(accent.id);
  if (cached && cached.length > 0) return cached;

  if (accent.id === "neutral") {
    const pool = dedupeVoices([accent.fallbackVoice, ...NEUTRAL_VOICE_POOL]);
    voicePoolCache.set(accent.id, pool);
    return pool;
  }

  try {
    const response = await ai.voices.list({
      language_code: [accent.languageCode],
      type: ["prebuilt"],
      contexts: ["Conversational"],
      page_size: 12,
    });

    const voices = response.voices ?? [];
    if (voices.length > 0) {
      const filterLower = accent.accentFilter.toLowerCase();
      const matched = voices.filter((v) =>
        (v.accent ?? "").toLowerCase().includes(filterLower)
      );
      const ranked = matched.length > 0 ? [...matched, ...voices] : voices;
      const pool = dedupeVoices([
        ...ranked.map((v) => v.id || v.display_name),
        accent.fallbackVoice,
      ]).slice(0, 6);

      if (pool.length < 2) {
        pool.push("Fola");
      }
      voicePoolCache.set(accent.id, pool);
      return pool;
    }
  } catch (err) {
    console.warn(
      `[Talk2Me] Could not list voices for ${accent.languageCode}, using fallback ${accent.fallbackVoice}:`,
      err instanceof Error ? err.message : err
    );
  }

  const fallbackPool = dedupeVoices([accent.fallbackVoice, "Fola"]);
  voicePoolCache.set(accent.id, fallbackPool);
  return fallbackPool;
}

export function pickAccentVoice(
  pool: string[],
  previousVoice?: string
): string {
  if (pool.length === 0) return "Fola";
  if (pool.length === 1) return pool[0];
  const candidates = previousVoice
    ? pool.filter((voice) => voice !== previousVoice)
    : pool;
  const source = candidates.length > 0 ? candidates : pool;
  return source[Math.floor(Math.random() * source.length)];
}

export async function resolvePrimaryAccentVoice(
  ai: GoogleGenAI,
  accent: AccentOption
): Promise<string> {
  try {
    const pool = await resolveAccentVoicePool(ai, accent);
    return pool[0] ?? accent.fallbackVoice;
  } catch {
    return accent.fallbackVoice;
  }
}
