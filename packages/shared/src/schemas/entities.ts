import { z } from "zod";
import { ASSET_TYPES, GENERATION_JOB_TYPES, JOB_STATUSES, VALIDATION_STATUSES } from "../constants";
import { idSchema, isoDateTimeSchema, metadataSchema } from "./common";
import { outputMediaSchema } from "./campaign";

export const accountEnrichmentStatusSchema = z.enum([
  "not_started",
  "queued",
  "running",
  "succeeded",
  "failed"
]);

export const jobStatusSchema = z.enum(JOB_STATUSES);
export const validationStatusSchema = z.enum(VALIDATION_STATUSES);
export const generationJobTypeSchema = z.enum(GENERATION_JOB_TYPES);
export const assetTypeSchema = z.enum(ASSET_TYPES);

export const organizationSchema = z.object({
  id: idSchema,
  name: z.string().min(1),
  slug: z.string().min(1),
  metadata: metadataSchema,
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema
});

export const userSchema = z.object({
  id: idSchema,
  organizationId: idSchema,
  email: z.string().email(),
  displayName: z.string().min(1),
  role: z.enum(["owner", "admin", "member"]).default("member"),
  metadata: metadataSchema,
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema
});

export const accountSchema = z.object({
  id: idSchema,
  organizationId: idSchema,
  name: z.string().min(1),
  domain: z.string().optional().nullable(),
  source: z.string().optional().nullable(),
  enrichmentStatus: accountEnrichmentStatusSchema.default("not_started"),
  summary: z.string().optional().nullable().default(null),
  metadata: metadataSchema,
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema
});

export const leadSchema = z.object({
  id: idSchema,
  organizationId: idSchema,
  accountId: idSchema.optional().nullable(),
  email: z.string().email().optional().nullable(),
  firstName: z.string().optional().nullable(),
  lastName: z.string().optional().nullable(),
  title: z.string().optional().nullable(),
  status: z.enum(["new", "qualified", "nurtured", "engaged", "converted", "disqualified"]),
  source: z.string().optional().nullable(),
  metadata: metadataSchema,
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema
});

export const leadCampaignSchema = z.object({
  id: idSchema,
  leadId: idSchema,
  campaignId: idSchema,
  status: z.string().min(1),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema
});

export const assetSchema = z.object({
  id: idSchema,
  organizationId: idSchema,
  campaignId: idSchema.optional().nullable(),
  assetType: assetTypeSchema,
  outputMedia: outputMediaSchema.optional().nullable(),
  title: z.string().min(1),
  tags: z.array(z.string().min(1)).default([]),
  sourceUrl: z.string().url().optional().nullable(),
  storageKey: z.string().optional().nullable(),
  mimeType: z.string().optional().nullable(),
  checksum: z.string().optional().nullable(),
  metadata: metadataSchema,
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema
});

export const promptTemplateSchema = z.object({
  id: idSchema,
  organizationId: idSchema,
  name: z.string().min(1),
  scope: z.enum(["global", "campaign", "lead", "asset"]),
  description: z.string().optional().nullable(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema
});

export const promptVersionSchema = z.object({
  id: idSchema,
  promptTemplateId: idSchema,
  version: z.number().int().nonnegative(),
  promptText: z.string().min(1),
  variables: z.array(z.string()).default([]),
  metadata: metadataSchema,
  createdAt: isoDateTimeSchema
});

export const generatedContentSchema = z.object({
  id: idSchema,
  organizationId: idSchema,
  campaignId: idSchema.optional().nullable(),
  leadId: idSchema.optional().nullable(),
  assetId: idSchema.optional().nullable(),
  promptVersionId: idSchema.optional().nullable(),
  outputMedia: outputMediaSchema,
  title: z.string().min(1),
  bodyText: z.string().optional().nullable(),
  artifactKey: z.string().optional().nullable(),
  status: z.string().min(1).default("pending"),
  metadata: metadataSchema,
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema
});

export const generationJobSchema = z.object({
  id: idSchema,
  organizationId: idSchema,
  campaignId: idSchema.optional().nullable(),
  leadId: idSchema.optional().nullable(),
  assetId: idSchema.optional().nullable(),
  promptVersionId: idSchema.optional().nullable(),
  jobType: generationJobTypeSchema,
  status: jobStatusSchema,
  provider: z.string().optional().nullable(),
  model: z.string().optional().nullable(),
  input: metadataSchema,
  output: metadataSchema,
  error: z.string().optional().nullable(),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema
});

export const validationRuleSchema = z.object({
  id: idSchema,
  organizationId: idSchema,
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  outputMedia: outputMediaSchema.optional().nullable(),
  severity: z.enum(["info", "warn", "error"]).default("warn"),
  expression: z.string().min(1),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema
});

export const validationResultSchema = z.object({
  id: idSchema,
  generatedContentId: idSchema,
  validationRuleId: idSchema.optional().nullable(),
  status: validationStatusSchema,
  message: z.string().min(1),
  details: metadataSchema,
  createdAt: isoDateTimeSchema
});

export const analyticsEventSchema = z.object({
  id: idSchema,
  organizationId: idSchema,
  campaignId: idSchema.optional().nullable(),
  leadId: idSchema.optional().nullable(),
  assetId: idSchema.optional().nullable(),
  eventName: z.string().min(1),
  eventType: z.string().min(1),
  occurredAt: isoDateTimeSchema,
  properties: metadataSchema
});

export const webSourceSchema = z.object({
  id: idSchema,
  organizationId: idSchema,
  campaignId: idSchema.optional().nullable(),
  leadId: idSchema.optional().nullable(),
  sourceUrl: z.string().url(),
  sourceType: z.string().min(1),
  title: z.string().optional().nullable(),
  contentHash: z.string().optional().nullable(),
  fetchedAt: isoDateTimeSchema.optional().nullable(),
  metadata: metadataSchema,
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema
});

export const documentChunkSchema = z.object({
  id: idSchema,
  organizationId: idSchema,
  webSourceId: idSchema.optional().nullable(),
  assetId: idSchema.optional().nullable(),
  chunkIndex: z.number().int().nonnegative(),
  content: z.string().min(1),
  tokenCount: z.number().int().nonnegative().optional().nullable(),
  embedding: z.array(z.number()).optional().nullable(),
  metadata: metadataSchema,
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema
});

export type Organization = z.infer<typeof organizationSchema>;
export type User = z.infer<typeof userSchema>;
export type Account = z.infer<typeof accountSchema>;
export type Lead = z.infer<typeof leadSchema>;
export type LeadCampaign = z.infer<typeof leadCampaignSchema>;
export type Asset = z.infer<typeof assetSchema>;
export type PromptTemplate = z.infer<typeof promptTemplateSchema>;
export type PromptVersion = z.infer<typeof promptVersionSchema>;
export type GeneratedContent = z.infer<typeof generatedContentSchema>;
export type GenerationJob = z.infer<typeof generationJobSchema>;
export type ValidationRule = z.infer<typeof validationRuleSchema>;
export type ValidationResult = z.infer<typeof validationResultSchema>;
export type AnalyticsEvent = z.infer<typeof analyticsEventSchema>;
export type WebSource = z.infer<typeof webSourceSchema>;
export type DocumentChunk = z.infer<typeof documentChunkSchema>;
