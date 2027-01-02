import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { resolvePrimaryAccentVoice } from "@/lib/accent-voices";
import { getAccentById } from "@/lib/accents";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { validateAccentId } from "@/lib/validation";
import type { AccentId } from "@/lib/types";

interface CachedPreview {
  bytes: Uint8Array;
  mimeType: string;
}

const previewCache = new Map<AccentId, CachedPreview>();

function isValidApiKey(key: string | undefined): key is string {
  const trimmed = key?.trim() ?? "";
  return trimmed.length > 0 && trimmed !== "your_gemini_api_key_here";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const accentId = validateAccentId(searchParams.get("accent"));
  const cached = previewCache.get(accentId);

  if (cached) {
    return new NextResponse(Buffer.from(cached.bytes), {
      status: 200,
      headers: {
        "Content-Type": cached.mimeType,
        "Cache-Control":
          "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
        "X-Preview-Cache": "HIT",
      },
    });
  }

  const rl = await checkRateLimit(request, {
    bucket: "accent-preview",
    burstLimit: 15,
    burstWindowMs: 5 * 60 * 1000,
    dailyLimit: 60,
  });
  if (!rl.allowed) {
    return rateLimitResponse(rl);
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!isValidApiKey(apiKey)) {
    return NextResponse.json(
      { error: "Preview unavailable" },
      { status: 503 }
    );
  }

  const accent = getAccentById(accentId);

  const ttsModels = [
    "gemini-3.8-flash-tts",
    "gemini-3.8-flash-lite-tts",
  ] as const;

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1beta" },
    });
    const voice = await resolvePrimaryAccentVoice(ai, accent);

    let audioData: string | undefined;
    let mimeType = "audio/wav";
    let lastErr: unknown = null;

    for (const model of ttsModels) {
      try {
        const interaction = await ai.interactions.create(
          {
            model,
            store: false,
            input: [
              {
                type: "user_input",
                content: [
                  {
                    type: "text",
                    text: accent.previewLine,
                    annotations: [
                      {
                        type: "speech_metadata",
                        style: accent.previewStyle,
                      },
                    ],
                  },
                ],
              },
            ],
            response_format: { type: "audio" },
            generation_config: {
              speech_config: [
                {
                  voice,
                  language: accent.languageCode,
                },
              ],
            },
            api_version: "v1beta",
          },
          { maxRetries: 0, timeout_ms: 7500 }
        );

        if (interaction.output_audio?.data) {
          audioData = interaction.output_audio.data;
          mimeType = interaction.output_audio.mime_type || "audio/wav";
          break;
        }
      } catch (err) {
        lastErr = err;
      }
    }

    if (!audioData) {
      throw lastErr instanceof Error
        ? lastErr
        : new Error("TTS returned no audio data");
    }

    const bytes = new Uint8Array(Buffer.from(audioData, "base64"));

    previewCache.set(accentId, { bytes, mimeType });

    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Cache-Control":
          "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
        "X-Preview-Cache": "MISS",
      },
    });
  } catch (err) {
    console.warn(
      `[Talk2Me] Accent preview failed for ${accentId}:`,
      err instanceof Error ? err.message : err
    );
    return NextResponse.json(
      { error: "Preview unavailable" },
      { status: 503 }
    );
  }
}
