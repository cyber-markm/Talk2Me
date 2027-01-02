import type { CallStats, TranscriptEntry } from "./types";

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  const matches = cleaned.match(/[A-Za-z0-9'’-]+/g);
  return matches ? matches.length : 0;
}

const NON_FILLER_LIKE_RE =
  /\b(?:i|we|they|you|would|don't|didn't|really|also|looks?|feels?|sounds?|seems?|is|are|was|were|be|just|more|much)\s+like\b/gi;

const FILLER_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "um", regex: /\bum+\b/gi },
  { label: "uh", regex: /\buh+\b/gi },
  { label: "er", regex: /\ber+\b/gi },
  { label: "you know", regex: /\byou know\b/gi },
  { label: "i mean", regex: /\bi mean\b/gi },
  { label: "actually", regex: /\bactually\b/gi },
  { label: "basically", regex: /\bbasically\b/gi },
];

export function computeCallStats(
  transcript: TranscriptEntry[],
  durationSeconds: number
): CallStats {
  let userWords = 0;
  let partnerWords = 0;
  const userTexts: string[] = [];

  for (const entry of transcript) {
    const words = countWords(entry.text);
    if (entry.source === "user") {
      userWords += words;
      if (entry.text.trim()) userTexts.push(entry.text);
    } else {
      partnerWords += words;
    }
  }

  const totalWords = userWords + partnerWords;
  const talkRatioPct =
    totalWords > 0 ? Math.round((userWords / totalWords) * 100) : 0;

  let estimatedWpm: number | null = null;
  if (userWords >= 8 && durationSeconds >= 10) {
    const estMinutes = Math.max(
      0.15,
      (durationSeconds * Math.max(0.2, talkRatioPct / 100)) / 60
    );
    estimatedWpm = Math.max(45, Math.min(240, Math.round(userWords / estMinutes)));
  }

  const fillerCounts = new Map<string, number>();
  let fillerCount = 0;

  if (userTexts.length > 0) {
    const combined = userTexts.join(" ");

    for (const { label, regex } of FILLER_PATTERNS) {
      const hits = combined.match(regex);
      if (hits && hits.length > 0) {
        fillerCounts.set(label, hits.length);
        fillerCount += hits.length;
      }
    }

    const strippedForLike = combined.replace(NON_FILLER_LIKE_RE, " ");
    const likeHits = strippedForLike.match(/\blike\b/gi);
    if (likeHits && likeHits.length > 0) {
      fillerCounts.set("like", likeHits.length);
      fillerCount += likeHits.length;
    }
  }

  const topFillers = Array.from(fillerCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([word, count]) => ({ word, count }));

  return {
    userWords,
    partnerWords,
    talkRatioPct,
    estimatedWpm,
    fillerCount,
    topFillers,
  };
}
