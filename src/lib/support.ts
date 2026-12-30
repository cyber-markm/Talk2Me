export const DEFAULT_CREATOR_URL = "https://markm-portfolio.vercel.app/";

function readSafeHttpsUrl(raw: string | undefined): string {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return DEFAULT_CREATOR_URL;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return DEFAULT_CREATOR_URL;
    return parsed.toString();
  } catch {
    return DEFAULT_CREATOR_URL;
  }
}

export const SUPPORT_CONFIG = {
  creatorPortfolioUrl: readSafeHttpsUrl(process.env.NEXT_PUBLIC_CREATOR_URL),
  creatorName:
    process.env.NEXT_PUBLIC_CREATOR_NAME?.trim() || "Mark Marvin Noynay",
  gcashName: process.env.NEXT_PUBLIC_GCASH_NAME?.trim() || null,
  gcashNumber: process.env.NEXT_PUBLIC_GCASH_NUMBER?.trim() || null,
};
