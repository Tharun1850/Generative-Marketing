import { jsonb, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { auditColumns, idColumn } from "./common";
import { generationJobTypeEnum, jobStatusEnum, outputMediaEnum, validationStatusEnum } from "./enums";
import { generatedContents, promptVersions } from "./content";
import { campaigns, leads } from "./campaigns";
import { assets } from "./content";
import { organizations } from "./core";

export const generationJobs = pgTable("generation_jobs", {
  id: idColumn,
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  campaignId: uuid("campaign_id").references(() => campaigns.id, { onDelete: "set null" }),
  leadId: uuid("lead_id").references(() => leads.id, { onDelete: "set null" }),
  assetId: uuid("asset_id").references(() => assets.id, { onDelete: "set null" }),
  promptVersionId: uuid("prompt_version_id").references(() => promptVersions.id, {
    onDelete: "set null"
  }),
  jobType: generationJobTypeEnum("job_type").notNull(),
  status: jobStatusEnum("status").notNull().default("queued"),
  provider: text("provider"),
  model: text("model"),
  input: jsonb("input").$type<Record<string, unknown>>().notNull().default({}),
  output: jsonb("output").$type<Record<string, unknown>>().notNull().default({}),
  error: text("error"),
  ...auditColumns
});

export const validationRules = pgTable("validation_rules", {
  id: idColumn,
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  outputMedia: outputMediaEnum("output_media"),
  severity: text("severity").notNull().default("warn"),
  expression: text("expression").notNull(),
  ...auditColumns
});

export const validationResults = pgTable("validation_results", {
  id: idColumn,
  generatedContentId: uuid("generated_content_id")
    .notNull()
    .references(() => generatedContents.id, { onDelete: "cascade" }),
  validationRuleId: uuid("validation_rule_id").references(() => validationRules.id, {
    onDelete: "set null"
  }),
  status: validationStatusEnum("status").notNull().default("pending"),
  message: text("message").notNull(),
  details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
  ...auditColumns
});
