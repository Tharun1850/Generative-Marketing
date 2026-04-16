import dotenv from "dotenv";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_HOST: z.string().default("0.0.0.0"),
  API_PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  LLM_PROVIDER: z.string().default("openai"),
  LLM_BASE_URL: z.string().default(""),
  LLM_API_KEY: z.string().default(""),
  LLM_MODEL: z.string().default(""),
  EMBEDDING_MODEL: z.string().default("text-embedding-3-small"),
  STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
  LOCAL_STORAGE_PATH: z.string().default("./data/storage"),
  S3_BUCKET: z.string().default("genmarketing-dev"),
  S3_REGION: z.string().default("us-east-1")
});

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(env = process.env): AppEnv {
  dotenv.config();
  return envSchema.parse(env);
}
