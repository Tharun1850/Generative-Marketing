import dotenv from "dotenv";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  REDIS_URL: z.string().min(1),
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(2),
  LLM_PROVIDER: z.string().default("openai"),
  LLM_BASE_URL: z.string().default(""),
  LLM_API_KEY: z.string().default(""),
  LLM_MODEL: z.string().default(""),
  GENERATION_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(1500)
});

export type WorkerEnv = z.infer<typeof envSchema>;

export function loadWorkerEnv(env = process.env): WorkerEnv {
  dotenv.config();
  return envSchema.parse(env);
}
