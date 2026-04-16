export const OUTPUT_MEDIA = ["email", "webpage", "pdf"] as const;

export const CAMPAIGN_STATUSES = [
  "draft",
  "active",
  "paused",
  "completed",
  "archived"
] as const;

export const JOB_STATUSES = [
  "queued",
  "running",
  "succeeded",
  "failed",
  "canceled"
] as const;

export const VALIDATION_STATUSES = ["pending", "pass", "warn", "fail"] as const;

export const GENERATION_JOB_TYPES = ["ingest", "enrich", "preview", "generate", "validate", "export"] as const;

export const ASSET_TYPES = ["image", "document", "text", "html", "other"] as const;
