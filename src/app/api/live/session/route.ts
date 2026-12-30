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
  sanitizeText,
  validateAccentId,
  validateInterviewerStyle,
  validateNativeLanguage,
  validatePace,
  validateScenarioId,
} from "@/lib/validation";
import type { AccentId, SessionConfig } from "@/lib/types";

const voiceCache = new Map<AccentId, string>();

function isValidApiKey(key: string | undefined): key is string {
  const trimmed = key?.trim() ?? "";
  return trimmed.length > 0 && trimmed !== "your_gemini_api_key_here";
}

async function resolveAccentVoice(
  ai: GoogleGenAI,
  accent: AccentOption
): Promise<string> {
  const cached = voiceCache.get(accent.id);
  if (cached) return cached;

  // Neutral business uses curated fallback for crisp international delivery
  if (accent.id === "neutral") {
    voiceCache.set(accent.id, accent.fallbackVoice);
    return accent.fallbackVoice;
  }

  try {
    const response = await ai.voices.list({
      language_code: [accent.languageCode],
      type: ["prebuilt"],
      contexts: ["Conversational"],
      page_size: 10,
    });

    const voices = response.voices ?? [];
    if (voices.length > 0) {
      const exactAccentMatch = voices.find((v) =>
        (v.accent ?? "")
          .toLowerCase()
          .includes(accent.accentFilter.toLowerCase())
      );
      const chosen = exactAccentMatch ?? voices[0];
      const chosenVoice = chosen.id || chosen.display_name;
      if (chosenVoice) {
        voiceCache.set(accent.id, chosenVoice);
        return chosenVoice;
      }
    }
  } catch (err) {
    console.warn(
      `[Talk2Me] Could not list voices for ${accent.languageCode}, using fallback ${accent.fallbackVoice}:`,
      err instanceof Error ? err.message : err
    );
  }

  voiceCache.set(accent.id, accent.fallbackVoice);
  return accent.fallbackVoice;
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
  const config: SessionConfig = {
    mode,
    accentId: validateAccentId(body.accentId),
    pace: validatePace(body.pace),
    scenarioId: validateScenarioId(mode, body.scenarioId),
    cebuanoCoaching: Boolean(body.cebuanoCoaching),
    nativeLanguage: validateNativeLanguage(body.nativeLanguage),
    interviewerStyle: validateInterviewerStyle(body.interviewerStyle),
    targetRole: sanitizeText(body.targetRole, 120) || undefined,
    jobDescription: sanitizeText(body.jobDescription, 1800) || undefined,
    customScenario: sanitizeText(body.customScenario, 300) || undefined,
    candidateBackground: sanitizeText(body.candidateBackground, 1200) || undefined,
  };

  try {
    const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
    const accent = getAccentById(config.accentId);
    const resolvedVoice = await resolveAccentVoice(ai, accent);
    const systemInstruction = buildLiveSystemInstruction(config);
    const openingCue = buildOpeningCue(config);

    const interaction = await ai.interactions.create({
      model: "gemini-live-1",
      store: false,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: "minimal",
        speech_config: [
          {
            voice: resolvedVoice,
            language: accent.languageCode,
          },
        ],
      },
      api_version: "v1beta",
    });

    const token = await ai.interactions.authTokens.create(interaction.id, {
      api_version: "v1beta",
    });

    return NextResponse.json({
      interactionId: interaction.id,
      authToken: token.auth_token,
      resolvedVoice,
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
