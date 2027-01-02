import type { AccentId } from "./types";

export interface AccentOption {
  id: AccentId;
  label: string;
  shortLabel: string;
  regionBadge: string;
  languageCode: string;
  regionCode: string;
  accentFilter: string;
  fallbackVoice: string;
  feel: string;
  personaCues: string;
  previewLine: string;
  previewStyle: string;
}

export const ACCENTS: AccentOption[] = [
  {
    id: "us",
    label: "American English",
    shortLabel: "American",
    regionBadge: "US",
    languageCode: "en-US",
    regionCode: "US",
    accentFilter: "American",
    fallbackVoice: "Sulafat",
    feel: "Natural US English — common in global companies",
    personaCues:
      "Sound like a real, warm, emotionally present American friend or colleague on a genuine phone call—never an announcer, newsreader, or script. Speak with expressive pitch variation, a gentle smile in your voice, natural micro-pauses, everyday contractions (I'm, you're, didn't, gonna, wanna when casual), and real reactions. Never flat or monotonous.",
    previewLine:
      "Hey! Ready to practice some real American English? Just relax and chat with me like a friend.",
    previewStyle:
      "genuinely warm, upbeat, smiling, emotionally expressive American friend chatting naturally with dynamic pitch and rhythm — never flat, monotone, or robotic",
  },
  {
    id: "uk",
    label: "British English",
    shortLabel: "British",
    regionBadge: "UK",
    languageCode: "en-GB",
    regionCode: "GB",
    accentFilter: "British",
    fallbackVoice: "Aoede",
    feel: "Clear British English with natural UK phrasing",
    personaCues:
      "Sound like a real, warm, expressive British speaker in everyday conversation—natural Southern/London-leaning intonation with lively rise-and-fall, genuine warmth, natural contractions, and light British phrasing ('lovely', 'sorted', 'cheers', 'fair enough', 'straight away'). Never theatrical, stiff, flat, or monotonous.",
    previewLine:
      "Hello there! Fancy a quick chat in natural British English? Take your time, no pressure at all.",
    previewStyle:
      "warm, friendly, lively, emotionally expressive Southern British speaker chatting directly to a friend with natural rise-and-fall intonation — never stiff, flat, or robotic",
  },
  {
    id: "au",
    label: "Australian English",
    shortLabel: "Australian",
    regionBadge: "AU",
    languageCode: "en-AU",
    regionCode: "AU",
    accentFilter: "Australian",
    fallbackVoice: "Achird",
    feel: "Friendly Australian English — warm and relaxed",
    personaCues:
      "Sound like a genuine, laid-back, emotionally engaged Australian chatting on the phone—easy warmth, smiling energy, authentic Aussie rhythm and pitch variation, natural contractions, and light phrasing ('no worries', 'keen', 'reckon', 'how are you going?', 'spot on'). Never cartoonish, flat, or monotonous.",
    previewLine:
      "Hey, how are you going? Let's have a relaxed Aussie chat — no worries if you make mistakes.",
    previewStyle:
      "genuinely friendly, relaxed, smiling, emotionally expressive Australian speaker chatting naturally with warm everyday inflection — never cartoonish, flat, or robotic",
  },
  {
    id: "ca",
    label: "Canadian English",
    shortLabel: "Canadian",
    regionBadge: "CA",
    languageCode: "en-CA",
    regionCode: "CA",
    accentFilter: "Canadian",
    fallbackVoice: "Callirrhoe",
    feel: "Clear, polite Canadian English",
    personaCues:
      "Sound like a real, genuinely kind and expressive Canadian speaker—warm, polite, conversational North American melody with natural pauses, heartfelt reactions, and easygoing touches ('sounds good', 'for sure', 'fair enough', 'no problem at all'). Never scripted, flat, or monotonous.",
    previewLine:
      "Hi there! Sounds great to practice together — let's keep things friendly, clear, and easygoing.",
    previewStyle:
      "genuinely warm, reassuring, smiling, emotionally expressive Canadian friend speaking naturally with lively cadence — never stiff, flat, or robotic",
  },
  {
    id: "neutral",
    label: "International Business English",
    shortLabel: "International",
    regionBadge: "GL",
    languageCode: "en-US",
    regionCode: "US",
    accentFilter: "American",
    fallbackVoice: "Fola",
    feel: "Clear, neutral English — easy to understand anywhere",
    personaCues:
      "Sound like a warm, encouraging, emotionally present global colleague—clean, relaxed articulation, natural melodic tone, genuine human feeling, and zero stiff textbook phrasing, flat delivery, or robotic monotone.",
    previewLine:
      "Hello! Let's practice clear, natural English you can use comfortably with anyone around the world.",
    previewStyle:
      "warm, encouraging, clear, emotionally expressive neutral international English speaker talking directly to a colleague — never robotic, flat, or monotone",
  },
];

export function getAccentById(id: AccentId): AccentOption {
  return ACCENTS.find((accent) => accent.id === id) ?? ACCENTS[0];
}
