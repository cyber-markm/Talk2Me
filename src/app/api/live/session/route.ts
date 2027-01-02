import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { getAccentById, type AccentOption } from "@/lib/accents";
import {
  DAILY_LIMITS,
  checkGlobalDailyLimit,
  checkRateLimit,
  getNextUtcResetIso,
  globalRateLimitResponse,
  peekGlobalDailyLimit,
  rateLimitResponse,
} from "@/lib/rate-limit";
import { buildLiveSystemInstruction, buildOpeningCue } from "@/lib/scenarios";
import {
  sanitizePracticePhrases,
  sanitizeText,
  validateAccentId,
  validateCallStyle,
  validateInterviewerStyle,
  validateNativeLanguage,
  validatePace,
  validateScenarioId,
} from "@/lib/validation";
import type { AccentId, SessionConfig } from "@/lib/types";

const voicePoolCache = new Map<AccentId, string[]>();
const NEUTRAL_VOICE_POOL = ["Fola", "Sulafat", "Callirrhoe", "Aoede"];

function isValidApiKey(key: string | undefined): key is string {
  const trimmed = key?.trim() ?? "";
  return trimmed.length > 0 && trimmed !== "your_gemini_api_key_here";
}

function dedupeVoices(voices: Array<string | undefined>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of voices) {
    const trimmed = v?.trim();
    if (!trimmed) continue;
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

async function resolveAccentVoicePool(
  ai: GoogleGenAI,
  accent: AccentOption
): Promise<string[]> {
  const cached = voicePoolCache.get(accent.id);
  if (cached && cached.length > 0) return cached;

  // Neutral business uses curated pool for crisp international delivery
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

function pickRotatingVoice(pool: string[], previousVoice?: string): string {
  if (pool.length === 0) return "Fola";
  if (pool.length === 1) return pool[0];
  const candidates = previousVoice
    ? pool.filter((voice) => voice !== previousVoice)
    : pool;
  const source = candidates.length > 0 ? candidates : pool;
  return source[Math.floor(Math.random() * source.length)];
}

export async function POST(request: Request) {
  const globalPeek = await peekGlobalDailyLimit(
    "live-session",
    DAILY_LIMITS.globalLiveSession
  );
  if (globalPeek.remaining <= 0) {
    return globalRateLimitResponse(getNextUtcResetIso());
  }

  const rl = await checkRateLimit(request, {
    bucket: "live-session",
    burstLimit: 4,
    burstWindowMs: 5 * 60 * 1000,
    dailyLimit: DAILY_LIMITS.liveSession,
  });
  if (!rl.allowed) {
    return rateLimitResponse(rl);
  }

  const globalCheck = await checkGlobalDailyLimit(
    "live-session",
    DAILY_LIMITS.globalLiveSession
  );
  if (!globalCheck.allowed) {
    return globalRateLimitResponse(
      getNextUtcResetIso(),
      globalCheck.retryAfterSeconds
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!isValidApiKey(apiKey)) {
    return NextResponse.json(
      {
        error:
          "Voice service is not configured yet. Please check your local setup.",
        code: "MISSING_API_KEY",
      },
      { status: 503 }
    );
  }

  let body: Partial<SessionConfig>;
  try {
    body = (await request.json()) as Partial<SessionConfig>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const mode = body.mode === "interview" ? "interview" : "conversation";
  const callStyle = validateCallStyle(body.callStyle);
  const previousVoice = sanitizeText(body.previousVoice, 60) || undefined;
  const practicePhrases = sanitizePracticePhrases(body.practicePhrases);
  const config: SessionConfig = {
    mode,
    accentId: validateAccentId(body.accentId),
    pace: validatePace(body.pace),
    scenarioId: validateScenarioId(mode, body.scenarioId),
    callStyle,
    cebuanoCoaching: Boolean(body.cebuanoCoaching),
    nativeLanguage: validateNativeLanguage(body.nativeLanguage),
    interviewerStyle: validateInterviewerStyle(body.interviewerStyle),
    targetRole: sanitizeText(body.targetRole, 120) || undefined,
    jobDescription: sanitizeText(body.jobDescription, 1800) || undefined,
    customScenario: sanitizeText(body.customScenario, 300) || undefined,
    candidateBackground: sanitizeText(body.candidateBackground, 1200) || undefined,
    practicePhrases: practicePhrases.length > 0 ? practicePhrases : undefined,
  };

  try {
    const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
    const accent = getAccentById(config.accentId);
    const voicePool = await resolveAccentVoicePool(ai, accent);
    const resolvedVoice = pickRotatingVoice(voicePool, previousVoice);
    const openingCue = buildOpeningCue(config);

    let resolvedModel: "gemini-live-1" | "gemini-live-duplex-1" =
      "gemini-live-1";
    let duplexFallback = false;
    let interaction: { id: string };

    if (callStyle === "duplex") {
      try {
        interaction = await ai.interactions.create({
          model: "gemini-live-duplex-1",
          store: false,
          system_instruction: buildLiveSystemInstruction(config, {
            isDuplex: true,
          }),
          generation_config: {
            // Duplex 1 rejects "minimal" — always use "low" (or higher)
            thinking_level: "low",
            speech_config: [
              {
                voice: resolvedVoice,
                language: accent.languageCode,
              },
            ],
          },
          api_version: "v1beta",
        });
        resolvedModel = "gemini-live-duplex-1";
      } catch (duplexErr) {
        duplexFallback = true;
        console.warn(
          "[Talk2Me] Duplex 1 unavailable, falling back to gemini-live-1:",
          duplexErr instanceof Error ? duplexErr.message : duplexErr
        );
        interaction = await ai.interactions.create({
          model: "gemini-live-1",
          store: false,
          system_instruction: buildLiveSystemInstruction(config, {
            isDuplex: false,
          }),
          generation_config: {
            thinking_level: config.mode === "interview" ? "low" : "minimal",
            speech_config: [
              {
                voice: resolvedVoice,
                language: accent.languageCode,
              },
            ],
          },
          api_version: "v1beta",
        });
      }
    } else {
      interaction = await ai.interactions.create({
        model: "gemini-live-1",
        store: false,
        system_instruction: buildLiveSystemInstruction(config, {
          isDuplex: false,
        }),
        generation_config: {
          thinking_level: config.mode === "interview" ? "low" : "minimal",
          speech_config: [
            {
              voice: resolvedVoice,
              language: accent.languageCode,
            },
          ],
        },
        api_version: "v1beta",
      });
    }

    const token = await ai.interactions.authTokens.create(interaction.id, {
      api_version: "v1beta",
    });

    return NextResponse.json({
      interactionId: interaction.id,
      authToken: token.auth_token,
      resolvedVoice,
      resolvedModel,
      duplexFallback,
      accentLabel: accent.label,
      openingCue,
    });
  } catch (err) {
    console.error("[Talk2Me] Failed to create live session:", err);
    return NextResponse.json(
      {
        error:
          "Unable to start the live voice call right now. Please try again in a moment.",
        code: "SESSION_CREATE_FAILED",
      },
      { status: 500 }
    );
  }
}
