"use client";

export const TALK2ME_URL = "https://talk2me-self.vercel.app";

const DEFAULT_SHARE_TEXT =
  "Practice English speaking out loud for free — 5 accents, real-life topics, and 100% offline drills! No account needed.";

export async function shareTalk2MeApp(
  customText?: string
): Promise<"shared" | "copied" | "cancelled"> {
  const text = customText?.trim() || DEFAULT_SHARE_TEXT;

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: "Talk2Me — Free English Speaking Practice",
        text,
        url: TALK2ME_URL,
      });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "cancelled";
      }
      // fall back to clipboard copy
    }
  }

  try {
    await navigator.clipboard.writeText(`${text} ${TALK2ME_URL}`);
    return "copied";
  } catch {
    return "cancelled";
  }
}
