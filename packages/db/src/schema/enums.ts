import { pgEnum } from "drizzle-orm/pg-core";
import {
  ASSET_TYPES,
  CAMPAIGN_STATUSES,
  GENERATION_JOB_TYPES,
  JOB_STATUSES,
  OUTPUT_MEDIA,
  VALIDATION_STATUSES
} from "@genmarketing/shared";

export const organizationRoleEnum = pgEnum("organization_role", ["owner", "admin", "member"]);
export const campaignStatusEnum = pgEnum("campaign_status", [...CAMPAIGN_STATUSES]);
export const assetTypeEnum = pgEnum("asset_type", [...ASSET_TYPES]);
export const outputMediaEnum = pgEnum("output_media", [...OUTPUT_MEDIA]);
export const generationJobTypeEnum = pgEnum("generation_job_type", [...GENERATION_JOB_TYPES]);
export const jobStatusEnum = pgEnum("job_status", [...JOB_STATUSES]);
export const validationStatusEnum = pgEnum("validation_status", [...VALIDATION_STATUSES]);
