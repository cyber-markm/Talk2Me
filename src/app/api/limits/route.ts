import { NextResponse } from "next/server";
import {
  DAILY_LIMITS,
  getNextUtcResetIso,
  isPersistentRateLimitEnabled,
  peekDailyLimit,
} from "@/lib/rate-limit";

export async function GET(request: Request) {
  const [live, tpScore] = await Promise.all([
    peekDailyLimit(request, "live-session", DAILY_LIMITS.liveSession),
    peekDailyLimit(request, "tp-score", DAILY_LIMITS.tpScore),
  ]);

  return NextResponse.json({
    liveCallsRemaining: live.remaining,
    liveCallsLimit: live.limit,
    teleprompterScoresRemaining: tpScore.remaining,
    teleprompterScoresLimit: tpScore.limit,
    resetAt: getNextUtcResetIso(),
    persistent: isPersistentRateLimitEnabled(),
  });
}
