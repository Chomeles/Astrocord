import { z } from "zod";

const envSchema = z.object({
  // Database & Cache
  DB_URL: z.string().default("file:data/local.db"),
  REDIS_URL: z.string().url().default("redis://localhost:6379"),
  
  // Auth
  SITE_PASS: z.string().min(1).default("1234-"),
  
  // LiveKit (Voice)
  LIVEKIT_API_KEY: z.string().optional(),
  LIVEKIT_API_SECRET: z.string().optional(),
  LIVEKIT_URL: z.string().url().optional(),
  
  // Server
  PORT: z.string().transform((v) => parseInt(v, 10)).default(4321),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
});

export const env = envSchema.parse(process.env);

// Type inference
export type Env = z.infer<typeof envSchema>;
