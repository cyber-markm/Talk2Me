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
      "Sound like a real, warm American friend or colleague on a casual call—not an announcer or script. Use natural contractions (I'm, you're, didn't, gonna, wanna when casual), relaxed sentence rhythm, and everyday US phrasing.",
    previewLine:
      "Hey! Ready to practice some real American English? Just relax and chat with me like a friend.",
    previewStyle: "warm, relaxed, natural American conversational tone",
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
      "Sound like a real, friendly British speaker in everyday conversation—warm Southern/London-leaning cadence, natural contractions, and light British turns of phrase ('lovely', 'sorted', 'cheers', 'fair enough', 'straight away'). Never theatrical or stiff.",
    previewLine:
      "Hello there! Fancy a quick chat in natural British English? Take your time, no pressure at all.",
    previewStyle: "warm, friendly, natural Southern British conversational tone",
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
      "Sound like a genuine, laid-back Australian chatting on the phone—easy warmth, natural contractions, and light Aussie phrasing ('no worries', 'keen', 'reckon', 'how are you going?', 'spot on'). Never cartoonish or overdone.",
    previewLine:
      "Hey, how are you going? Let's have a relaxed Aussie chat — no worries if you make mistakes.",
    previewStyle: "friendly, laid-back, genuine Australian conversational tone",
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
      "Sound like a real, approachable Canadian speaker—polite, warm, conversational North American rhythm with natural touches ('sounds good', 'for sure', 'fair enough', 'no problem at all'). Never scripted.",
    previewLine:
      "Hi there! Sounds great to practice together — let's keep things friendly, clear, and easygoing.",
    previewStyle: "warm, polite, approachable Canadian conversational tone",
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
      "Sound like a warm, confident global colleague—clean, relaxed articulation, natural contractions, and zero stiff textbook phrasing or heavy regional slang.",
    previewLine:
      "Hello! Let's practice clear, natural English you can use comfortably with anyone around the world.",
    previewStyle: "warm, clear, confident neutral international English tone",
  },
];

export function getAccentById(id: AccentId): AccentOption {
  return ACCENTS.find((accent) => accent.id === id) ?? ACCENTS[0];
}
