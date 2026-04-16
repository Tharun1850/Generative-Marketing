import { z } from "zod";
import { CAMPAIGN_STATUSES, OUTPUT_MEDIA } from "../constants";
import { idSchema, isoDateTimeSchema, metadataSchema } from "./common";

export const campaignStatusSchema = z.enum(CAMPAIGN_STATUSES);
export const outputMediaSchema = z.enum(OUTPUT_MEDIA);

export const campaignSchema = z.object({
  id: idSchema,
  organizationId: idSchema,
  ownerUserId: idSchema.nullable(),
  name: z.string().min(1),
  objective: z.string().min(1).optional().nullable(),
  status: campaignStatusSchema,
  targetMedia: outputMediaSchema.array().default([]),
  metadata: metadataSchema,
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema
});

export const campaignCreateSchema = z.object({
  organizationId: idSchema,
  ownerUserId: idSchema.optional().nullable(),
  name: z.string().min(1),
  objective: z.string().min(1).optional().nullable(),
  targetMedia: outputMediaSchema.array().default([]),
  metadata: metadataSchema.optional()
});

export const campaignUpdateSchema = campaignCreateSchema.partial().extend({
  status: campaignStatusSchema.optional()
});

export const campaignActivitySchema = z.object({
  id: idSchema,
  campaignId: idSchema,
  actorUserId: idSchema.optional().nullable(),
  activityType: z.string().min(1),
  message: z.string().min(1),
  payload: metadataSchema,
  createdAt: isoDateTimeSchema
});

export type Campaign = z.infer<typeof campaignSchema>;
export type CampaignCreateInput = z.infer<typeof campaignCreateSchema>;
export type CampaignUpdateInput = z.infer<typeof campaignUpdateSchema>;
export type CampaignActivity = z.infer<typeof campaignActivitySchema>;
