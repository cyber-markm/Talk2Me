import offlineAudioManifest from "./offline-audio-manifest.json";
import { PHRASE_UPGRADES } from "./phrase-upgrades";
import { SHADOWING_DIALOGUES } from "./shadowing";
import { SOUND_DRILL_DECKS } from "./sound-drills";
import type { AccentId } from "./types";

interface DrillManifestEntry {
  sentence?: string;
  words?: Record<string, string>;
}

interface AccentPackManifest {
  drills?: Record<string, DrillManifestEntry>;
  upgrades?: Record<string, string>;
  shadowing?: Record<string, Record<string, string>>;
}

interface OfflineAudioManifestShape {
  accents?: Record<string, string>;
  drills?: Record<string, DrillManifestEntry>;
  upgrades?: Record<string, string>;
  shadowing?: Record<string, Record<string, string>>;
  byAccent?: Partial<Record<AccentId, AccentPackManifest>>;
}

const MANIFEST = offlineAudioManifest as OfflineAudioManifestShape;

export function getOfflineAccentPreviewUrl(accentId: AccentId): string | undefined {
  return MANIFEST.accents?.[accentId];
}

export function getOfflineDrillWordUrl(
  accentId: AccentId,
  deckId: string,
  word: string
): { url?: string; exact: boolean } {
  const key = word.trim().toLowerCase();
  const byAccentUrl = MANIFEST.byAccent?.[accentId]?.drills?.[deckId]?.words?.[key];
  if (byAccentUrl) {
    return { url: byAccentUrl, exact: true };
  }
  const defaultUrl = MANIFEST.drills?.[deckId]?.words?.[key];
  if (defaultUrl) {
    return { url: defaultUrl, exact: accentId === "us" };
  }
  return { url: undefined, exact: false };
}

export function getOfflineDrillSentenceUrl(
  accentId: AccentId,
  deckId: string
): { url?: string; exact: boolean } {
  const byAccentUrl = MANIFEST.byAccent?.[accentId]?.drills?.[deckId]?.sentence;
  if (byAccentUrl) {
    return { url: byAccentUrl, exact: true };
  }
  const defaultUrl = MANIFEST.drills?.[deckId]?.sentence;
  if (defaultUrl) {
    return { url: defaultUrl, exact: accentId === "us" };
  }
  return { url: undefined, exact: false };
}

export function getOfflineDrillDeckCoverage(
  accentId: AccentId,
  deckId: string
): { hasAnyExact: boolean; sentence?: string; words: Record<string, string> } {
  const exactDeck = MANIFEST.byAccent?.[accentId]?.drills?.[deckId];
  const defaultDeck = MANIFEST.drills?.[deckId];
  const sentence = exactDeck?.sentence ?? defaultDeck?.sentence;
  const words: Record<string, string> = {
    ...(defaultDeck?.words ?? {}),
    ...(exactDeck?.words ?? {}),
  };
  const hasAnyExact =
    accentId === "us"
      ? Boolean(defaultDeck?.sentence || Object.keys(defaultDeck?.words ?? {}).length > 0)
      : Boolean(exactDeck?.sentence || Object.keys(exactDeck?.words ?? {}).length > 0);
  return { hasAnyExact, sentence, words };
}

export function getOfflineUpgradeAudio(
  accentId: AccentId,
  upgradeId: string
): { url?: string; exact: boolean } {
  const byAccentUrl = MANIFEST.byAccent?.[accentId]?.upgrades?.[upgradeId];
  if (byAccentUrl) {
    return { url: byAccentUrl, exact: true };
  }
  const defaultUrl = MANIFEST.upgrades?.[upgradeId];
  if (defaultUrl) {
    return { url: defaultUrl, exact: accentId === "us" };
  }
  return { url: undefined, exact: false };
}

function isRootShadowingExactForAccent(
  accentId: AccentId,
  dialogueId: string
): boolean {
  if (dialogueId === "csr-escalation") return accentId === "uk";
  return accentId === "us";
}

export function getOfflineShadowingLineAudio(
  accentId: AccentId,
  dialogueId: string,
  lineIdx: number
): { url?: string; exact: boolean } {
  const key = String(lineIdx);
  const byAccentUrl =
    MANIFEST.byAccent?.[accentId]?.shadowing?.[dialogueId]?.[key];
  if (byAccentUrl) {
    return { url: byAccentUrl, exact: true };
  }
  const defaultUrl = MANIFEST.shadowing?.[dialogueId]?.[key];
  if (defaultUrl) {
    return {
      url: defaultUrl,
      exact: isRootShadowingExactForAccent(accentId, dialogueId),
    };
  }
  return { url: undefined, exact: false };
}

export function findOfflineClipsForPhrase(
  accentId: AccentId,
  phrase: string
): string[] {
  const key = phrase.trim().toLowerCase();
  if (!key) return [];

  for (const card of PHRASE_UPGRADES) {
    if (card.sayThis.trim().toLowerCase() === key) {
      const url = getOfflineUpgradeAudio(accentId, card.id).url;
      return url ? [url] : [];
    }
  }

  for (const deck of SOUND_DRILL_DECKS) {
    if (deck.practiceSentence.trim().toLowerCase() === key) {
      const url = getOfflineDrillSentenceUrl(accentId, deck.id).url;
      return url ? [url] : [];
    }
    for (const pair of deck.pairs) {
      const left = pair.left.trim().toLowerCase();
      const right = pair.right.trim().toLowerCase();
      if (key === left) {
        const url = getOfflineDrillWordUrl(accentId, deck.id, left).url;
        return url ? [url] : [];
      }
      if (key === right) {
        const url = getOfflineDrillWordUrl(accentId, deck.id, right).url;
        return url ? [url] : [];
      }
      if (key === `${left} / ${right}` || key === `${left}/${right}`) {
        const leftUrl = getOfflineDrillWordUrl(accentId, deck.id, left).url;
        const rightUrl = getOfflineDrillWordUrl(accentId, deck.id, right).url;
        if (leftUrl && rightUrl) return [leftUrl, rightUrl];
      }
    }
  }

  for (const dialogue of SHADOWING_DIALOGUES) {
    for (let idx = 0; idx < dialogue.lines.length; idx++) {
      if (dialogue.lines[idx].text.trim().toLowerCase() === key) {
        const url = getOfflineShadowingLineAudio(accentId, dialogue.id, idx).url;
        return url ? [url] : [];
      }
    }
  }

  return [];
}
