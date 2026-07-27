import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// Redis is used ONLY for rate-limit counters (IP hash + timestamps) — never
// for interview content. See the plan's session-state section for why.
const UPSTASH_CONFIGURED = Boolean(
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
);

if (!UPSTASH_CONFIGURED) {
  // Fail OPEN (bypass) rather than crash every route, but as loudly as
  // possible — this is only acceptable for local development. Deploying
  // to production without Upstash configured means a public visitor can
  // run up unbounded API cost with no rate limit in effect.
  console.warn(
    "\n[rate-limit] UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN are not set.\n" +
      "[rate-limit] RATE LIMITING IS DISABLED. This is only safe for local development.\n" +
      "[rate-limit] Set both env vars (see .env.example) before deploying to production.\n",
  );
}

const redis = UPSTASH_CONFIGURED ? Redis.fromEnv() : null;

function makeLimiter(
  limit: number,
  window: Parameters<typeof Ratelimit.slidingWindow>[1],
  prefix: string,
): Ratelimit | null {
  if (!redis) return null;
  return new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(limit, window), prefix });
}

/** Requests / 24h sliding window, per IP. Bounds daily interviews per visitor. */
export const SESSION_START_LIMIT = 5;
/** Requests / 10 min, per IP. Defense-in-depth against scripted hammering. */
export const ANSWER_ENDPOINT_LIMIT = 30;
/** Requests / 1h, per IP. Independent cap on report generation (Sonnet calls). */
export const REPORT_ENDPOINT_LIMIT = 5;
/** Requests / 10 min, per IP. Lightweight per-question call (study view only). */
export const SAMPLE_ANSWER_ENDPOINT_LIMIT = 40;
/** Requests / 5 min, GLOBAL (not per-IP). Blunt circuit breaker against a
 * traffic spike or bot swarm across many IPs at once. */
export const GLOBAL_BURST_LIMIT = 10;

const GLOBAL_BURST_KEY = "global";

export const startLimiter = makeLimiter(SESSION_START_LIMIT, "24 h", "ratelimit:start");
export const answerLimiter = makeLimiter(ANSWER_ENDPOINT_LIMIT, "10 m", "ratelimit:answer");
export const reportLimiter = makeLimiter(REPORT_ENDPOINT_LIMIT, "1 h", "ratelimit:report");
export const sampleAnswerLimiter = makeLimiter(
  SAMPLE_ANSWER_ENDPOINT_LIMIT,
  "10 m",
  "ratelimit:sample-answer",
);
export const globalBurstLimiter = makeLimiter(GLOBAL_BURST_LIMIT, "5 m", "ratelimit:global-burst");

/** Extracts the client IP from the forwarded-for header (Vercel sets this
 * on every request). Falls back to a shared "unknown" bucket so the app
 * never crashes when the header is absent — that bucket gets the tightest
 * effective limit since it's shared across all such requests. */
export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }
  return "unknown";
}

export interface RateLimitCheck {
  ok: boolean;
  retryAfterSeconds: number;
}

export async function checkLimit(
  limiter: Ratelimit | null,
  identifier: string,
): Promise<RateLimitCheck> {
  if (!limiter) {
    // Upstash isn't configured — see the warning logged at module load.
    return { ok: true, retryAfterSeconds: 0 };
  }
  const result = await limiter.limit(identifier);
  if (result.success) {
    return { ok: true, retryAfterSeconds: 0 };
  }
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((result.reset - Date.now()) / 1000),
  );
  return { ok: false, retryAfterSeconds };
}

export function rateLimitResponse(retryAfterSeconds: number): Response {
  return Response.json(
    {
      error: `Rate limit exceeded. Try again in ${retryAfterSeconds} seconds.`,
    },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );
}

export { GLOBAL_BURST_KEY };
