import { redis } from '../db/redis';

/**
 * Sliding Window Rate Limiter using Redis.
 * 
 * Each user/IP has a sorted set where each element is a timestamp.
 * Old timestamps outside the window are removed.
 */
export async function isRateLimited(
  key: string,
  limit: number,
  windowInSeconds: number
): Promise<boolean> {
  const now = Date.now();
  const windowStart = now - (windowInSeconds * 1000);

  const redisKey = `ratelimit:${key}`;

  const pipeline = redis.pipeline();
  
  // 1. Remove timestamps older than the window
  pipeline.zremrangebyscore(redisKey, 0, windowStart);
  
  // 2. Count current timestamps
  pipeline.zcard(redisKey);
  
  // 3. Add current timestamp
  pipeline.zadd(redisKey, now, now.toString());
  
  // 4. Set expiry for the key to save memory
  pipeline.expire(redisKey, windowInSeconds + 1);

  const results = await pipeline.exec();
  
  if (!results) return false;
  
  // zcard is the result of the second operation in the pipeline
  const count = results[1][1] as number;
  
  return count >= limit;
}
