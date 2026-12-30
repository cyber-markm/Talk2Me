export const DEFAULT_CREATOR_URL = "https://markm-portfolio.vercel.app/";
export const DEFAULT_APK_URL =
  "https://github.com/cyber-markm/Talk2Me/releases/latest/download/Talk2Me.apk";

function readSafeHttpsUrl(
  raw: string | undefined,
  fallback: string
): string {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return fallback;
    return parsed.toString();
  } catch {
    return fallback;
  }
}

export const SUPPORT_CONFIG = {
  creatorPortfolioUrl: readSafeHttpsUrl(
    process.env.NEXT_PUBLIC_CREATOR_URL,
    DEFAULT_CREATOR_URL
  ),
  androidApkUrl: readSafeHttpsUrl(
    process.env.NEXT_PUBLIC_APK_URL,
    DEFAULT_APK_URL
  ),
  creatorName:
    process.env.NEXT_PUBLIC_CREATOR_NAME?.trim() || "Mark Marvin Noynay",
  gcashName: process.env.NEXT_PUBLIC_GCASH_NAME?.trim() || null,
  gcashNumber: process.env.NEXT_PUBLIC_GCASH_NUMBER?.trim() || null,
};
