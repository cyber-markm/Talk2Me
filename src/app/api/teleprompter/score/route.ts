import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { resolveNativeLanguage } from "@/lib/languages";
import {
  DAILY_LIMITS,
  checkRateLimit,
  rateLimitResponse,
} from "@/lib/rate-limit";
import {
  isValidBase64Audio,
  sanitizeText,
  validateNativeLanguage,
} from "@/lib/validation";
import type { NativeLanguageId, TeleprompterFeedback } from "@/lib/types";

function isValidApiKey(key: string | undefined): key is string {
  const trimmed = key?.trim() ?? "";
  return trimmed.length > 0 && trimmed !== "your_gemini_api_key_here";
}

function normalizeAudioMimeType(rawMime: string | undefined): string {
  const base = (rawMime ?? "audio/webm").split(";")[0].trim().toLowerCase();
  if (base === "audio/mp4" || base === "audio/x-m4a" || base === "audio/m4a") {
    return "audio/m4a";
  }
  if (base === "audio/ogg") return "audio/ogg";
  if (base === "audio/wav" || base === "audio/x-wav") return "audio/wav";
  if (base === "audio/mp3" || base === "audio/mpeg") return "audio/mp3";
  return "audio/webm";
}

const TELEPROMPTER_FEEDBACK_SCHEMA = {
  type: "object",
  properties: {
    overallScore: {
      type: "integer",
      description: "Overall broadcast delivery score from 0 to 100.",
    },
    estimatedWpm: {
      type: "integer",
      description: "Estimated spoken words per minute heard in the recording.",
    },
    summary: {
      type: "string",
      description:
        "Warm, motivating 2-sentence review of how they sounded as a broadcaster.",
    },
    metrics: {
      type: "object",
      properties: {
        enunciation: {
          type: "object",
          properties: {
            score: { type: "integer" },
            note: { type: "string" },
          },
          required: ["score", "note"],
        },
        pacingAndBreath: {
          type: "object",
          properties: {
            score: { type: "integer" },
            note: { type: "string" },
          },
          required: ["score", "note"],
        },
        broadcastEnergy: {
          type: "object",
          properties: {
            score: { type: "integer" },
            note: { type: "string" },
          },
          required: ["score", "note"],
        },
        scriptAccuracy: {
          type: "object",
          properties: {
            score: { type: "integer" },
            note: { type: "string" },
          },
          required: ["score", "note"],
        },
      },
      required: [
        "enunciation",
        "pacingAndBreath",
        "broadcastEnergy",
        "scriptAccuracy",
      ],
    },
    whatShined: {
      type: "array",
      items: { type: "string" },
      description: "2 to 3 concrete things that sounded strong.",
    },
    wordSpotlights: {
      type: "array",
      items: {
        type: "object",
        properties: {
          wordOrPhrase: { type: "string" },
          tip: { type: "string" },
        },
        required: ["wordOrPhrase", "tip"],
      },
      description:
        "1 to 4 specific words or short phrases from the script worth sharpening based on the audio.",
    },
    nextDrillTip: {
      type: "string",
      description: "One short, actionable tip for the very next take.",
    },
  },
  required: [
    "overallScore",
    "estimatedWpm",
    "summary",
    "metrics",
    "whatShined",
    "wordSpotlights",
    "nextDrillTip",
  ],
} as const;

export async function POST(request: Request) {
  const rl = await checkRateLimit(request, {
    bucket: "tp-score",
    burstLimit: 6,
    burstWindowMs: 5 * 60 * 1000,
    dailyLimit: DAILY_LIMITS.tpScore,
  });
  if (!rl.allowed) {
    return rateLimitResponse(rl);
  }

  let body: {
    audioBase64?: string;
    mimeType?: string;
    scriptText?: string;
    roleTitle?: string;
    targetWpm?: number;
    durationSeconds?: number;
    cebuanoCoaching?: boolean;
    nativeLanguage?: NativeLanguageId;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const audioBase64 =
    typeof body.audioBase64 === "string" ? body.audioBase64.trim() : "";
  const scriptText = sanitizeText(body.scriptText, 3000);

  if (!audioBase64) {
    return NextResponse.json(
      { error: "No audio recording was provided for scoring." },
      { status: 400 }
    );
  }

  if (audioBase64.length > 8_000_000) {
    return NextResponse.json(
      {
        error:
          "Audio recording is too large to score. Try a shorter read (under ~90 seconds).",
      },
      { status: 413 }
    );
  }

  if (!isValidBase64Audio(audioBase64)) {
    return NextResponse.json(
      { error: "Invalid audio recording format." },
      { status: 400 }
    );
  }

  if (!scriptText) {
    return NextResponse.json(
      { error: "Target script text is required for delivery scoring." },
      { status: 400 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!isValidApiKey(apiKey)) {
    return NextResponse.json(
      {
        error: "Voice scoring service is not configured yet.",
        code: "MISSING_API_KEY",
      },
      { status: 503 }
    );
  }

  const normalizedMime = normalizeAudioMimeType(body.mimeType);
  const roleTitle = sanitizeText(body.roleTitle, 120) || "Broadcast Speaker";
  const targetWpm =
    typeof body.targetWpm === "number" && Number.isFinite(body.targetWpm)
      ? Math.max(80, Math.min(260, Math.round(body.targetWpm)))
      : 150;
  const durationSeconds =
    typeof body.durationSeconds === "number" &&
    Number.isFinite(body.durationSeconds)
      ? Math.max(0, Math.min(600, Math.round(body.durationSeconds)))
      : 0;

  const nativeLang = resolveNativeLanguage({
    nativeLanguage: validateNativeLanguage(body.nativeLanguage),
    cebuanoCoaching: body.cebuanoCoaching,
  });
  const languageNote =
    nativeLang === "tagalog"
      ? "The speaker speaks Tagalog. Only point out p/f, b/v, th, word endings, or vowel length differences if you genuinely hear them in the recording."
      : "The speaker speaks Bisaya. Only point out p/f, b/v, th, word endings, or vowel length differences if you genuinely hear them in the recording.";

  const systemInstruction = `You are a friendly, sharp broadcast voice coach reviewing a real audio recording of a learner reading a teleprompter script out loud.
Listen closely to the actual audio:
- Score Enunciation (crisp consonants, endings, vowel clarity), Pacing & Breath (control, rhythm, natural pauses vs rushing), Broadcast Energy (vocal confidence, warmth, authority matching the role), and Script Accuracy (how faithfully and smoothly they read the script).
- Only highlight words/phrases in 'wordSpotlights' that actually appear in the script and genuinely sounded slightly rushed, skipped, or unclear in the audio.
- Be encouraging and concrete—never harsh or robotic.
- ${languageNote}`;

  const prompt = `Broadcast Role: ${roleTitle}
Target Scroll Speed: ${targetWpm} WPM
Recording Duration: ${durationSeconds} seconds

TARGET SCRIPT:
${scriptText}

Listen to the attached audio take and return your structured coaching scorecard.`;

  const ai = new GoogleGenAI({ apiKey });
  const models = ["gemini-helium", "gemini-3.5-flash-lite"] as const;
  let lastErr: unknown = null;

  for (const model of models) {
    try {
      const interaction = await ai.interactions.create(
        {
          model,
          store: false,
          system_instruction: systemInstruction,
          input: [
            { type: "text", text: prompt },
            {
              type: "audio",
              data: audioBase64,
              mime_type: normalizedMime,
            },
          ],
          generation_config: { thinking_level: "minimal" },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: TELEPROMPTER_FEEDBACK_SCHEMA,
          },
        },
        { maxRetries: 0, timeout_ms: 20000 }
      );

      const rawText = interaction.output_text;
      if (!rawText) {
        throw new Error(`Empty delivery scorecard response from ${model}.`);
      }

      const parsed = JSON.parse(rawText) as TeleprompterFeedback;
      return NextResponse.json({ feedback: parsed });
    } catch (err) {
      lastErr = err;
      console.warn(
        `[Talk2Me] Teleprompter audio scoring failed on ${model}:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  console.error("[Talk2Me] Teleprompter audio scoring failed on all models:", lastErr);
  return NextResponse.json(
    {
      error: "Could not check this recording right now. Please try again.",
    },
    { status: 500 }
  );
}
