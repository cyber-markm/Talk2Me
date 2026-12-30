import { NextResponse } from "next/server";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/validation";

const VALID_CATEGORIES = new Set(["feature", "voice", "bug", "general"]);

const CATEGORY_LABELS: Record<string, string> = {
  feature: "Feature Idea",
  voice: "Voice & Accents",
  bug: "Bug Report",
  general: "General",
};

function getSafeWebhookUrl(): string | null {
  const raw = process.env.FEEDBACK_WEBHOOK_URL?.trim() ?? "";
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const rl = await checkRateLimit(request, {
    bucket: "user-feedback",
    burstLimit: 3,
    burstWindowMs: 10 * 60 * 1000,
    dailyLimit: 10,
  });
  if (!rl.allowed) {
    return rateLimitResponse(rl);
  }

  let body: {
    rating?: unknown;
    category?: unknown;
    message?: unknown;
    senderName?: unknown;
    isMobilePwa?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }

  const ratingRaw = Number(body.rating);
  if (!Number.isInteger(ratingRaw) || ratingRaw < 1 || ratingRaw > 5) {
    return NextResponse.json(
      { error: "Please choose a rating between 1 and 5 stars." },
      { status: 400 }
    );
  }

  const categoryRaw =
    typeof body.category === "string" ? body.category.trim().toLowerCase() : "";
  const category = VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : "general";

  const message = sanitizeText(body.message, 800);
  if (message.length < 5) {
    return NextResponse.json(
      { error: "Please write at least a short note (5+ characters)." },
      { status: 400 }
    );
  }

  const senderName = sanitizeText(body.senderName, 80) || "Anonymous";
  const isMobilePwa = Boolean(body.isMobilePwa);

  const entry = {
    rating: ratingRaw,
    category,
    senderName,
    message,
    isMobilePwa,
    submittedAt: new Date().toISOString(),
  };

  // Structured server log so feedback is always captured even without a DB/webhook
  console.info("[Talk2Me User Feedback]", JSON.stringify(entry));

  let deliveredViaWebhook = false;
  const webhookUrl = getSafeWebhookUrl();
  if (webhookUrl) {
    try {
      const stars = "★".repeat(ratingRaw) + "☆".repeat(5 - ratingRaw);
      const label = CATEGORY_LABELS[category] ?? "General";
      const content = [
        `**New Talk2Me Feedback** ${stars} (${ratingRaw}/5)`,
        `**Type:** ${label} | **From:** ${senderName}${isMobilePwa ? " (Mobile App)" : ""}`,
        `> ${message}`,
      ].join("\n");

      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, feedback: entry }),
        signal: AbortSignal.timeout(6000),
      });
      deliveredViaWebhook = res.ok;
    } catch (err) {
      console.warn(
        "[Talk2Me] Feedback webhook delivery failed:",
        err instanceof Error ? err.message : err
      );
    }
  }

  return NextResponse.json({
    ok: true,
    deliveredViaWebhook,
  });
}
