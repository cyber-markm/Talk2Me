import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { getAccentById } from "@/lib/accents";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { sanitizeText, validateAccentId } from "@/lib/validation";

interface CachedPhraseAudio {
  bytes: Uint8Array;
  mimeType: string;
}

const MAX_CACHE_ENTRIES = 150;
const phraseAudioCache = new Map<string, CachedPhraseAudio>();

function isValidApiKey(key: string | undefined): key is string {
  const trimmed = key?.trim() ?? "";
  return trimmed.length > 0 && trimmed !== "your_gemini_api_key_here";
}

function saveToCache(key: string, value: CachedPhraseAudio) {
  if (phraseAudioCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = phraseAudioCache.keys().next().value;
    if (oldestKey) phraseAudioCache.delete(oldestKey);
  }
  phraseAudioCache.set(key, value);
}

export async function POST(request: Request) {
  let body: { phrase?: unknown; accentId?: unknown };
  try {
    body = (await request.json()) as { phrase?: unknown; accentId?: unknown };
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }

  const phrase = sanitizeText(body?.phrase, 220);
  if (!phrase) {
    return NextResponse.json(
      { error: "Please provide a phrase to listen to." },
      { status: 400 }
    );
  }

  const accentId = validateAccentId(body?.accentId);
  const cacheKey = `${accentId}:${phrase.toLowerCase()}`;
  const cached = phraseAudioCache.get(cacheKey);
  if (cached) {
    return new NextResponse(Buffer.from(cached.bytes), {
      status: 200,
      headers: {
        "Content-Type": cached.mimeType,
        "Cache-Control": "private, max-age=86400",
        "X-Phrase-Audio-Cache": "HIT",
      },
    });
  }

  const rl = await checkRateLimit(request, {
    bucket: "phrasebook-audio",
    burstLimit: 20,
    burstWindowMs: 5 * 60 * 1000,
    dailyLimit: 60,
  });
  if (!rl.allowed) {
    return rateLimitResponse(rl);
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!isValidApiKey(apiKey)) {
    return NextResponse.json(
      { error: "Audio unavailable" },
      { status: 503 }
    );
  }

  const accent = getAccentById(accentId);
  const style = `${accent.previewStyle}; clear, natural, friendly pronunciation for an English learner`;

  const ttsModels = ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"] as const;
  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1beta" },
    });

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
                    text: phrase,
                    annotations: [
                      {
                        type: "speech_metadata",
                        style,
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
                  voice: accent.fallbackVoice,
                  language: accent.languageCode,
                },
              ],
            },
            api_version: "v1beta",
          },
          { maxRetries: 0, timeout_ms: 4500 }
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

    saveToCache(cacheKey, { bytes, mimeType });

    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Cache-Control": "private, max-age=86400",
        "X-Phrase-Audio-Cache": "MISS",
      },
    });
  } catch (err) {
    console.warn(
      `[Talk2Me] Phrasebook audio failed for ${accentId}:`,
      err instanceof Error ? err.message : err
    );
    return NextResponse.json(
      { error: "Audio unavailable" },
      { status: 503 }
    );
  }
}
