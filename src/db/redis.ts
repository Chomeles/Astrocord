import Redis from 'ioredis';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

// Single shared instance for general use
export const redis = new Redis(REDIS_URL);
