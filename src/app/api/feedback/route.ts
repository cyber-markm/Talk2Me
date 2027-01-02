import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { getAccentById } from "@/lib/accents";
import { computeCallStats } from "@/lib/call-stats";
import { resolveNativeLanguage } from "@/lib/languages";
import {
  DAILY_LIMITS,
  checkRateLimit,
  rateLimitResponse,
} from "@/lib/rate-limit";
import { getScenarioByConfig } from "@/lib/scenarios";
import {
  sanitizeText,
  sanitizeTranscript,
  validateAccentId,
  validateNativeLanguage,
  validatePace,
  validateScenarioId,
} from "@/lib/validation";
import type {
  FeedbackReport,
  SessionConfig,
  TranscriptEntry,
} from "@/lib/types";

function isValidApiKey(key: string | undefined): key is string {
  const trimmed = key?.trim() ?? "";
  return trimmed.length > 0 && trimmed !== "your_gemini_api_key_here";
}

const FEEDBACK_JSON_SCHEMA = {
  type: "object",
  properties: {
    overallScore: {
      type: "integer",
      description: "Overall speaking/interview score from 0 to 100.",
    },
    summary: {
      type: "string",
      description:
        "2-sentence warm, encouraging coaching summary referencing specifics from the call.",
    },
    metrics: {
      type: "object",
      properties: {
        clarity: {
          type: "object",
          properties: {
            score: { type: "integer" },
            note: { type: "string" },
          },
          required: ["score", "note"],
        },
        confidenceAndPacing: {
          type: "object",
          properties: {
            score: { type: "integer" },
            note: { type: "string" },
          },
          required: ["score", "note"],
        },
        naturalness: {
          type: "object",
          properties: {
            score: { type: "integer" },
            note: { type: "string" },
          },
          required: ["score", "note"],
        },
        roleReadiness: {
          type: "object",
          properties: {
            score: { type: "integer" },
            note: { type: "string" },
          },
          required: ["score", "note"],
        },
      },
      required: [
        "clarity",
        "confidenceAndPacing",
        "naturalness",
        "roleReadiness",
      ],
    },
    strengths: {
      type: "array",
      items: { type: "string" },
      description: "2 to 4 concrete strengths noticed in the user's speech.",
    },
    naturalUpgrades: {
      type: "array",
      items: {
        type: "object",
        properties: {
          youSaid: { type: "string" },
          nativeAlternative: { type: "string" },
          why: { type: "string" },
        },
        required: ["youSaid", "nativeAlternative", "why"],
      },
      description:
        "1 to 4 actual phrases from the user's transcript rewritten into more natural native English.",
    },
    pronunciationAndHabitTips: {
      type: "array",
      items: { type: "string" },
      description:
        "2 to 3 actionable speaking, pacing, or accent clarity tips.",
    },
    retryChallenge: {
      type: "object",
      properties: {
        question: { type: "string" },
        tip: { type: "string" },
      },
      required: ["question", "tip"],
    },
  },
  required: [
    "overallScore",
    "summary",
    "metrics",
    "strengths",
    "naturalUpgrades",
    "pronunciationAndHabitTips",
    "retryChallenge",
  ],
} as const;

function buildEmptyCallReport(config: SessionConfig): FeedbackReport {
  const scenario = getScenarioByConfig(config);
  return {
    overallScore: 0,
    summary:
      "The call ended before we captured any spoken lines from you—no worries at all! Whenever you're ready, jump back in and say even a short greeting to get your personalized scorecard.",
    metrics: {
      clarity: { score: 0, note: "No spoken audio captured yet." },
      confidenceAndPacing: { score: 0, note: "Start with one relaxed sentence." },
      naturalness: { score: 0, note: "Complete a quick back-and-forth to score." },
      roleReadiness: {
        score: 0,
        note: `Ready whenever you want to try ${scenario.title}.`,
      },
    },
    strengths: ["Showing up and testing your mic is already step one!"],
    naturalUpgrades: [],
    pronunciationAndHabitTips: [
      "Use headphones if you're in a noisy area so the mic picks up your voice cleanly.",
      "Tap 'Live Captions' if you'd like to read along while you listen.",
    ],
    retryChallenge: {
      question:
        config.mode === "interview"
          ? "Tell me briefly about yourself and what kind of role excites you next."
          : "Hi! How's your week going so far?",
      tip: "Try answering in just 2 short sentences—keep it simple and natural.",
    },
  };
}

export async function POST(request: Request) {
  const rl = await checkRateLimit(request, {
    bucket: "feedback",
    burstLimit: 8,
    burstWindowMs: 5 * 60 * 1000,
    dailyLimit: DAILY_LIMITS.feedback,
  });
  if (!rl.allowed) {
    return rateLimitResponse(rl);
  }

  let body: {
    config?: Partial<SessionConfig>;
    transcript?: TranscriptEntry[];
    durationSeconds?: number;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const mode = body.config?.mode === "interview" ? "interview" : "conversation";
  const config: SessionConfig = {
    mode,
    accentId: validateAccentId(body.config?.accentId),
    pace: validatePace(body.config?.pace),
    scenarioId: validateScenarioId(mode, body.config?.scenarioId),
    cebuanoCoaching: Boolean(body.config?.cebuanoCoaching),
    nativeLanguage: validateNativeLanguage(body.config?.nativeLanguage),
    targetRole: sanitizeText(body.config?.targetRole, 120) || undefined,
  };
  const transcript = sanitizeTranscript(body.transcript);
  const durationSeconds =
    typeof body.durationSeconds === "number" &&
    Number.isFinite(body.durationSeconds)
      ? Math.max(0, Math.min(14400, Math.round(body.durationSeconds)))
      : 0;

  const userLines = transcript.filter(
    (entry) => entry.source === "user" && entry.text.trim().length > 0
  );

  if (userLines.length === 0) {
    return NextResponse.json({ feedback: buildEmptyCallReport(config) });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!isValidApiKey(apiKey)) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is not configured. Add it to .env.local to generate AI scorecards.",
        code: "MISSING_API_KEY",
      },
      { status: 503 }
    );
  }

  const accent = getAccentById(config.accentId);
  const scenario = getScenarioByConfig(config);
  const stats = computeCallStats(transcript, durationSeconds);
  const topFillerSummary =
    stats.topFillers.length > 0
      ? stats.topFillers.map((f) => `${f.word} (${f.count}x)`).join(", ")
      : "none detected";
  const formattedTranscript = transcript
    .filter((entry) => entry.text.trim().length > 0)
    .map(
      (entry) =>
        `${entry.source === "user" ? "LEARNER" : "PARTNER"}: ${entry.text.trim()}`
    )
    .join("\n");

  const nativeLang = resolveNativeLanguage(config);
  const languageGuidance =
    nativeLang === "tagalog"
      ? "Because Tagalog coaching is enabled, gently spot any Tagalog-to-English or Filipino-English phrasing habits (like 'revert back', 'for a while', 'already' overuse) ONLY if they actually appear in the learner's transcript. You may include at most 1 practical Tagalog-to-English clarity tip (e.g., p/f, b/v, th sounds, live/leave vowels) if helpful."
      : "Because Bisaya coaching is enabled, gently spot any Bisaya-to-English or Filipino-English phrasing habits (like 'revert back', 'for a while', 'already' overuse) ONLY if they actually appear in the learner's transcript. You may include at most 1 practical Bisaya-to-English clarity tip (e.g., p/f, b/v, th sounds, live/leave vowels) if helpful.";

  const systemInstruction = `You are a warm, world-class spoken English coach and international hiring recruiter reviewing a real voice practice transcript from Talk2Me.
Your goal is to build the learner's confidence while giving sharp, genuinely useful upgrades.
Rules:
- Ground EVERY quote in 'naturalUpgrades' strictly in words the LEARNER actually said in the transcript. Never invent quotes. If the conversation was short, provide 1–2 great upgrades.
- Score honestly and encouragingly (0–100): reward real communication, clear thinking, and STAR structure in interviews.
- For Conversation mode, treat 'roleReadiness' as how well they handled the social/workplace scenario.
- ${languageGuidance}`;

  const prompt = `Practice Mode: ${config.mode === "interview" ? "Job Interview / Work Mode" : "Native Accent Conversation"}
Accent Practiced: ${accent.label}
Scenario / Track: ${scenario.title}${config.targetRole ? ` (Target Role: ${config.targetRole})` : ""}
Duration: ${durationSeconds} seconds
Talk Share: Learner spoke ~${stats.talkRatioPct}% (${stats.userWords} words vs ${stats.partnerWords} partner words)
Est. Pace: ${stats.estimatedWpm ? `~${stats.estimatedWpm} words/min` : "too short to estimate"}
Filler Words: ${stats.fillerCount} (${topFillerSummary})

TRANSCRIPT:
${formattedTranscript}`;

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
          input: prompt,
          generation_config: {
            thinking_level: model === "gemini-helium" ? "low" : "minimal",
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: FEEDBACK_JSON_SCHEMA,
          },
        },
        { maxRetries: 0, timeout_ms: 15000 }
      );

      const rawText = interaction.output_text;
      if (!rawText) {
        throw new Error(`Empty feedback response from ${model}.`);
      }

      const parsed = JSON.parse(rawText) as FeedbackReport;
      return NextResponse.json({ feedback: parsed });
    } catch (err) {
      lastErr = err;
      console.warn(
        `[Talk2Me] Feedback generation failed on ${model}:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  console.error("[Talk2Me] Feedback generation failed on all models:", lastErr);
  return NextResponse.json(
    {
      error: "Could not generate feedback right now. Please try again soon.",
    },
    { status: 500 }
  );
}
