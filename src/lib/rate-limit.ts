import crypto from "crypto";
import { NextResponse } from "next/server";

interface RateLimitOptions {
  bucket: string;
  burstLimit: number;
  burstWindowMs: number;
  dailyLimit: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remainingDaily: number;
  dailyLimit: number;
  retryAfterSeconds: number;
  reason: "burst" | "daily" | null;
}

function parseEnvInt(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return parsed;
}

export const DAILY_LIMITS = {
  liveSession: parseEnvInt("DAILY_LIVE_CALL_LIMIT", 5),
  globalLiveSession: parseEnvInt("GLOBAL_DAILY_LIVE_CALL_LIMIT", 18),
  feedback: parseEnvInt("DAILY_FEEDBACK_LIMIT", 15),
  tpGenerate: parseEnvInt("DAILY_SCRIPT_LIMIT", 15),
  tpScore: parseEnvInt("DAILY_TELEPROMPTER_SCORE_LIMIT", 10),
};

const UPSTASH_URL =
  process.env.UPSTASH_REDIS_REST_URL?.trim() ||
  process.env.KV_REST_API_URL?.trim() ||
  "";
const UPSTASH_TOKEN =
  process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ||
  process.env.KV_REST_API_TOKEN?.trim() ||
  "";
const HAS_UPSTASH = Boolean(UPSTASH_URL && UPSTASH_TOKEN);

// In-memory fallback stores for local development / single-server deploys
const MAX_KEYS = 5000;
const burstHits = new Map<string, number[]>();
const dailyCounts = new Map<string, number>();
const globalDailyCounts = new Map<string, number>();

function getClientHash(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const rawIp = forwarded
    ? forwarded.split(",")[0]?.trim() || "local"
    : request.headers.get("x-real-ip")?.trim() || "local";
  return crypto.createHash("sha256").update(rawIp).digest("hex").slice(0, 16);
}

function utcDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getNextUtcResetIso(now = new Date()): string {
  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + 1,
      0,
      0,
      0,
      0
    )
  ).toISOString();
}

function secondsUntilNextUtcDay(): number {
  const now = new Date();
  const next = Date.parse(getNextUtcResetIso(now));
  return Math.max(60, Math.ceil((next - now.getTime()) / 1000));
}

function pruneMemory(now: number, maxWindowMs: number, today: string) {
  if (burstHits.size > MAX_KEYS) {
    for (const [key, timestamps] of burstHits.entries()) {
      const recent = timestamps.filter((ts) => now - ts < maxWindowMs);
      if (recent.length === 0) burstHits.delete(key);
      else burstHits.set(key, recent);
    }
  }
  if (dailyCounts.size > MAX_KEYS) {
    for (const key of dailyCounts.keys()) {
      if (!key.endsWith(`:${today}`)) {
        dailyCounts.delete(key);
      }
    }
  }
}

async function upstashCommand(
  args: Array<string | number>
): Promise<unknown | null> {
  try {
    const res = await fetch(UPSTASH_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${UPSTASH_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: unknown };
    return data.result ?? null;
  } catch {
    return null;
  }
}

async function checkUpstashLimit(
  clientHash: string,
  opts: RateLimitOptions
): Promise<RateLimitResult | null> {
  const day = utcDayKey();
  const burstKey = `t2m:b:${opts.bucket}:${clientHash}`;
  const dailyKey = `t2m:d:${opts.bucket}:${clientHash}:${day}`;

  // Burst increment + TTL
  const burstCountRaw = await upstashCommand(["INCR", burstKey]);
  if (typeof burstCountRaw !== "number") return null;
  if (burstCountRaw === 1) {
    await upstashCommand([
      "EXPIRE",
      burstKey,
      Math.max(10, Math.ceil(opts.burstWindowMs / 1000)),
    ]);
  }
  if (burstCountRaw > opts.burstLimit) {
    const ttlRaw = await upstashCommand(["TTL", burstKey]);
    const retryAfterSeconds =
      typeof ttlRaw === "number" && ttlRaw > 0
        ? ttlRaw
        : Math.ceil(opts.burstWindowMs / 1000);
    return {
      allowed: false,
      remainingDaily: 0,
      dailyLimit: opts.dailyLimit,
      retryAfterSeconds,
      reason: "burst",
    };
  }

  // Daily increment + TTL
  const dailyCountRaw = await upstashCommand(["INCR", dailyKey]);
  if (typeof dailyCountRaw !== "number") return null;
  if (dailyCountRaw === 1) {
    await upstashCommand(["EXPIRE", dailyKey, secondsUntilNextUtcDay() + 60]);
  }
  if (dailyCountRaw > opts.dailyLimit) {
    return {
      allowed: false,
      remainingDaily: 0,
      dailyLimit: opts.dailyLimit,
      retryAfterSeconds: secondsUntilNextUtcDay(),
      reason: "daily",
    };
  }

  return {
    allowed: true,
    remainingDaily: Math.max(0, opts.dailyLimit - dailyCountRaw),
    dailyLimit: opts.dailyLimit,
    retryAfterSeconds: 0,
    reason: null,
  };
}

export function isPersistentRateLimitEnabled(): boolean {
  return HAS_UPSTASH;
}

export async function checkRateLimit(
  request: Request,
  opts: RateLimitOptions
): Promise<RateLimitResult> {
  const clientHash = getClientHash(request);

  if (HAS_UPSTASH) {
    const redisResult = await checkUpstashLimit(clientHash, opts);
    if (redisResult) return redisResult;
  }

  // Local / fallback in-memory check
  const now = Date.now();
  const today = utcDayKey();
  const burstKey = `${opts.bucket}:${clientHash}`;
  const dailyKey = `${opts.bucket}:${clientHash}:${today}`;

  const existing = burstHits.get(burstKey) ?? [];
  const recent = existing.filter((ts) => now - ts < opts.burstWindowMs);
  if (recent.length >= opts.burstLimit) {
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + opts.burstWindowMs - now) / 1000)
    );
    burstHits.set(burstKey, recent);
    const usedToday = dailyCounts.get(dailyKey) ?? 0;
    return {
      allowed: false,
      remainingDaily: Math.max(0, opts.dailyLimit - usedToday),
      dailyLimit: opts.dailyLimit,
      retryAfterSeconds,
      reason: "burst",
    };
  }

  const usedToday = dailyCounts.get(dailyKey) ?? 0;
  if (usedToday >= opts.dailyLimit) {
    return {
      allowed: false,
      remainingDaily: 0,
      dailyLimit: opts.dailyLimit,
      retryAfterSeconds: secondsUntilNextUtcDay(),
      reason: "daily",
    };
  }

  recent.push(now);
  burstHits.set(burstKey, recent);
  dailyCounts.set(dailyKey, usedToday + 1);
  pruneMemory(now, opts.burstWindowMs, today);

  return {
    allowed: true,
    remainingDaily: Math.max(0, opts.dailyLimit - (usedToday + 1)),
    dailyLimit: opts.dailyLimit,
    retryAfterSeconds: 0,
    reason: null,
  };
}

export async function peekDailyLimit(
  request: Request,
  bucket: string,
  dailyLimit: number
): Promise<{ used: number; remaining: number; limit: number }> {
  const clientHash = getClientHash(request);
  const today = utcDayKey();
  const dailyKey = `${bucket}:${clientHash}:${today}`;

  let used = dailyCounts.get(dailyKey) ?? 0;
  if (HAS_UPSTASH) {
    const raw = await upstashCommand(["GET", `t2m:d:${bucket}:${clientHash}:${today}`]);
    if (typeof raw === "string") {
      const parsed = Number.parseInt(raw, 10);
      if (Number.isFinite(parsed) && parsed >= 0) used = parsed;
    } else if (raw === null) {
      used = 0;
    }
  }

  return {
    used,
    remaining: Math.max(0, dailyLimit - used),
    limit: dailyLimit,
  };
}

export async function peekGlobalDailyLimit(
  bucket: string,
  globalLimit: number
): Promise<{ used: number; remaining: number; limit: number }> {
  const today = utcDayKey();
  const memKey = `global:${bucket}:${today}`;
  let used = globalDailyCounts.get(memKey) ?? 0;

  if (HAS_UPSTASH) {
    const raw = await upstashCommand(["GET", `t2m:g:${bucket}:${today}`]);
    if (typeof raw === "string") {
      const parsed = Number.parseInt(raw, 10);
      if (Number.isFinite(parsed) && parsed >= 0) used = parsed;
    } else if (raw === null) {
      used = 0;
    }
  }

  return {
    used,
    remaining: Math.max(0, globalLimit - used),
    limit: globalLimit,
  };
}

export async function checkGlobalDailyLimit(
  bucket: string,
  globalLimit: number
): Promise<{
  allowed: boolean;
  used: number;
  remaining: number;
  limit: number;
  retryAfterSeconds: number;
}> {
  const today = utcDayKey();
  const retryAfterSeconds = secondsUntilNextUtcDay();

  if (HAS_UPSTASH) {
    const redisKey = `t2m:g:${bucket}:${today}`;
    const countRaw = await upstashCommand(["INCR", redisKey]);
    if (typeof countRaw === "number") {
      if (countRaw === 1) {
        await upstashCommand(["EXPIRE", redisKey, retryAfterSeconds + 60]);
      }
      return {
        allowed: countRaw <= globalLimit,
        used: countRaw,
        remaining: Math.max(0, globalLimit - countRaw),
        limit: globalLimit,
        retryAfterSeconds,
      };
    }
  }

  const memKey = `global:${bucket}:${today}`;
  const current = globalDailyCounts.get(memKey) ?? 0;
  if (current >= globalLimit) {
    return {
      allowed: false,
      used: current,
      remaining: 0,
      limit: globalLimit,
      retryAfterSeconds,
    };
  }
  const next = current + 1;
  globalDailyCounts.set(memKey, next);
  return {
    allowed: true,
    used: next,
    remaining: Math.max(0, globalLimit - next),
    limit: globalLimit,
    retryAfterSeconds,
  };
}

export function globalRateLimitResponse(
  resetAtIso = getNextUtcResetIso(),
  retryAfterSeconds = secondsUntilNextUtcDay()
) {
  return NextResponse.json(
    {
      error:
        "Today's free community live-call pool is full. You can still use 2-Min Warm-Up, Native Upgrades, Sound Drills, Teleprompter & Phrasebook anytime — free AI calls refresh tomorrow!",
      code: "GLOBAL_DAILY_LIMIT_REACHED",
      retryAfterSeconds,
      resetAt: resetAtIso,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
      },
    }
  );
}

export function rateLimitResponse(result: RateLimitResult) {
  const isDaily = result.reason === "daily";
  return NextResponse.json(
    {
      error: isDaily
        ? "You've reached today's free AI limit. You can still use Teleprompter, Phrasebook, and Offline Interviews anytime — or come back tomorrow!"
        : "Too many requests right now. Please wait a moment and try again.",
      code: isDaily ? "DAILY_LIMIT_REACHED" : "RATE_LIMITED",
      remainingDaily: result.remainingDaily,
      dailyLimit: result.dailyLimit,
      retryAfterSeconds: result.retryAfterSeconds,
      resetAt: getNextUtcResetIso(),
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
      },
    }
  );
}
