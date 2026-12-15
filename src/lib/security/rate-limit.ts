import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

const limiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(15, "1 m"), // 15 requests per minute per identifier
      analytics: true,
      prefix: "uyota:rl",
    })
  : null;

export async function enforceRateLimit(
  identifier: string
): Promise<{ allowed: boolean }> {
  if (!limiter) {
    // Allow locally when Upstash Redis env vars are not configured yet
    return { allowed: true };
  }

  const { success } = await limiter.limit(identifier);
  return { allowed: success };
}
