import { z } from "zod";
import {
  accountSchema,
  assetSchema,
  documentChunkSchema,
  generatedContentSchema,
  generationJobSchema,
  leadCampaignSchema,
  leadSchema,
  organizationSchema,
  promptTemplateSchema,
  promptVersionSchema,
  userSchema,
  validationResultSchema,
  validationRuleSchema,
  webSourceSchema
} from "../schemas/entities";
import {
  campaignActivitySchema,
  campaignCreateSchema,
  campaignSchema,
  campaignUpdateSchema
} from "../schemas/campaign";

export const listResponseSchema = <T extends z.ZodTypeAny>(itemSchema: T) =>
  z.object({
    items: z.array(itemSchema),
    nextOffset: z.number().int().nonnegative().nullable()
  });

export const campaignListResponseSchema = listResponseSchema(campaignSchema);
export const campaignDetailResponseSchema = campaignSchema;
export const campaignCreateRequestSchema = campaignCreateSchema;
export const campaignUpdateRequestSchema = campaignUpdateSchema;
export const campaignActivityListResponseSchema = listResponseSchema(campaignActivitySchema);

export const leadListResponseSchema = listResponseSchema(leadSchema);
export const accountListResponseSchema = listResponseSchema(accountSchema);
export const assetListResponseSchema = listResponseSchema(assetSchema);
export const promptTemplateListResponseSchema = listResponseSchema(promptTemplateSchema);
export const promptVersionListResponseSchema = listResponseSchema(promptVersionSchema);
export const generatedContentListResponseSchema = listResponseSchema(generatedContentSchema);
export const generationJobListResponseSchema = listResponseSchema(generationJobSchema);
export const validationRuleListResponseSchema = listResponseSchema(validationRuleSchema);
export const validationResultListResponseSchema = listResponseSchema(validationResultSchema);
export const webSourceListResponseSchema = listResponseSchema(webSourceSchema);
export const documentChunkListResponseSchema = listResponseSchema(documentChunkSchema);

export const entityListSchemas = {
  organizationSchema,
  userSchema,
  leadCampaignSchema
};
