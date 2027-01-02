import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { resolvePrimaryAccentVoice } from "@/lib/accent-voices";
import { getAccentById } from "@/lib/accents";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import {
  getSoundDrillDeckById,
  type SoundDrillDeck,
} from "@/lib/sound-drills";
import { validateAccentId } from "@/lib/validation";

interface CachedDrillAudio {
  bytes: Uint8Array;
  mimeType: string;
}

const MAX_CACHE_ENTRIES = 250;
const drillAudioCache = new Map<string, CachedDrillAudio>();

function isValidApiKey(key: string | undefined): key is string {
  const trimmed = key?.trim() ?? "";
  return trimmed.length > 0 && trimmed !== "your_gemini_api_key_here";
}

function resolveDrillText(
  deck: SoundDrillDeck,
  item: string,
  speed: "normal" | "slow"
): string | null {
  if (item === "sentence") {
    return deck.practiceSentence;
  }

  const pairMatch = /^pair:(\d+)$/.exec(item);
  if (pairMatch) {
    const idx = Number.parseInt(pairMatch[1], 10);
    const pair = deck.pairs[idx];
    if (!pair) return null;
    return speed === "slow"
      ? `${pair.left}. ... ... ${pair.right}.`
      : `${pair.left}. ... ${pair.right}.`;
  }

  const wordMatch = /^word:(\d+):(left|right)$/.exec(item);
  if (wordMatch) {
    const idx = Number.parseInt(wordMatch[1], 10);
    const side = wordMatch[2] as "left" | "right";
    const pair = deck.pairs[idx];
    if (!pair) return null;
    return `${pair[side]}.`;
  }

  return null;
}

function saveToCache(key: string, value: CachedDrillAudio) {
  if (drillAudioCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = drillAudioCache.keys().next().value;
    if (oldestKey) drillAudioCache.delete(oldestKey);
  }
  drillAudioCache.set(key, value);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const deckId = searchParams.get("deck")?.trim() ?? "";
  const item = searchParams.get("item")?.trim() ?? "";
  const speed = searchParams.get("speed") === "slow" ? "slow" : "normal";
  const accentId = validateAccentId(searchParams.get("accent"));

  const deck = getSoundDrillDeckById(deckId);
  if (!deck) {
    return NextResponse.json(
      { error: "Invalid sound drill deck." },
      { status: 400 }
    );
  }

  const spokenText = resolveDrillText(deck, item, speed);
  if (!spokenText) {
    return NextResponse.json(
      { error: "Invalid sound drill item." },
      { status: 400 }
    );
  }

  const cacheKey = `${accentId}:${deck.id}:${item}:${speed}`;
  const cached = drillAudioCache.get(cacheKey);
  if (cached) {
    return new NextResponse(Buffer.from(cached.bytes), {
      status: 200,
      headers: {
        "Content-Type": cached.mimeType,
        "Cache-Control":
          "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
        "X-Drill-Audio-Cache": "HIT",
      },
    });
  }

  const rl = await checkRateLimit(request, {
    bucket: "sound-drill-audio",
    burstLimit: 30,
    burstWindowMs: 5 * 60 * 1000,
    dailyLimit: 120,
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
  const style =
    speed === "slow"
      ? `${accent.previewStyle}; ${deck.ttsStyleCue}; speaking slowly, warmly, and encouragingly like a real human coach sitting across from you, with natural inflection and a clean pause — never robotic, flat, or monotone`
      : `${accent.previewStyle}; ${deck.ttsStyleCue}; warm, encouraging, emotionally alive human coaching delivery with natural melody — never flat or robotic`;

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
                    text: spokenText,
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

    saveToCache(cacheKey, { bytes, mimeType });

    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Cache-Control":
          "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
        "X-Drill-Audio-Cache": "MISS",
      },
    });
  } catch (err) {
    console.warn(
      `[Talk2Me] Sound drill audio failed for ${cacheKey}:`,
      err instanceof Error ? err.message : err
    );
    return NextResponse.json(
      { error: "Audio unavailable" },
      { status: 503 }
    );
  }
}
