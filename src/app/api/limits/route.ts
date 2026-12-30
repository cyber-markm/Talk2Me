import { NextResponse } from "next/server";
import {
  DAILY_LIMITS,
  getNextUtcResetIso,
  isPersistentRateLimitEnabled,
  peekDailyLimit,
  peekGlobalDailyLimit,
} from "@/lib/rate-limit";

export async function GET(request: Request) {
  const [live, globalLive, tpScore] = await Promise.all([
    peekDailyLimit(request, "live-session", DAILY_LIMITS.liveSession),
    peekGlobalDailyLimit("live-session", DAILY_LIMITS.globalLiveSession),
    peekDailyLimit(request, "tp-score", DAILY_LIMITS.tpScore),
  ]);

  return NextResponse.json({
    liveCallsRemaining: Math.min(live.remaining, globalLive.remaining),
    liveCallsLimit: live.limit,
    globalLiveCallsRemaining: globalLive.remaining,
    globalLiveCallsLimit: globalLive.limit,
    globalLimitReached: globalLive.remaining === 0,
    teleprompterScoresRemaining: tpScore.remaining,
    teleprompterScoresLimit: tpScore.limit,
    resetAt: getNextUtcResetIso(),
    persistent: isPersistentRateLimitEnabled(),
  });
}
