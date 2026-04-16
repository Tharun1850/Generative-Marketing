export const QUEUE_NAMES = {
  ingest: "ingest",
  enrich: "enrich",
  generate: "generate",
  validate: "validate"
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export type IngestJobData = {
  organizationId: string;
  campaignId?: string | null;
  sourceUrl?: string;
};

export type EnrichJobData = {
  organizationId: string;
  leadId?: string | null;
  accountId?: string | null;
};

export type GenerateJobData = {
  organizationId: string;
  campaignId?: string | null;
  promptVersionId?: string | null;
  outputMedia: string;
};

export type ValidateJobData = {
  organizationId: string;
  generatedContentId: string;
};
