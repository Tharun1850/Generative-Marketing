import { boolean, integer, jsonb, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { auditColumns, idColumn } from "./common";
import { assetTypeEnum, outputMediaEnum } from "./enums";
import { campaigns, leads } from "./campaigns";
import { organizations } from "./core";

export const assets = pgTable(
  "assets",
  {
    id: idColumn,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    campaignId: uuid("campaign_id").references(() => campaigns.id, { onDelete: "set null" }),
    assetType: assetTypeEnum("asset_type").notNull(),
    outputMedia: outputMediaEnum("output_media"),
    title: text("title").notNull(),
    sourceUrl: text("source_url"),
    storageKey: text("storage_key"),
    mimeType: text("mime_type"),
    checksum: text("checksum"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ...auditColumns
  }
);

export const assetTags = pgTable(
  "asset_tags",
  {
    id: idColumn,
    assetId: uuid("asset_id")
      .notNull()
      .references(() => assets.id, { onDelete: "cascade" }),
    tag: text("tag").notNull(),
    ...auditColumns
  },
  (table) => ({
    assetTagIdx: uniqueIndex("asset_tags_asset_tag_idx").on(table.assetId, table.tag)
  })
);

export const promptTemplates = pgTable(
  "prompt_templates",
  {
    id: idColumn,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    scope: text("scope").notNull().default("global"),
    description: text("description"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ...auditColumns
  },
  (table) => ({
    promptTemplateOrgIdx: uniqueIndex("prompt_templates_org_name_idx").on(table.organizationId, table.name)
  })
);

export const promptVersions = pgTable(
  "prompt_versions",
  {
    id: idColumn,
    promptTemplateId: uuid("prompt_template_id")
      .notNull()
      .references(() => promptTemplates.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    promptText: text("prompt_text").notNull(),
    variables: jsonb("variables").$type<string[]>().notNull().default([]),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    isCurrent: boolean("is_current").notNull().default(false),
    ...auditColumns
  },
  (table) => ({
    promptVersionIdx: uniqueIndex("prompt_versions_template_version_idx").on(
      table.promptTemplateId,
      table.version
    )
  })
);

export const generatedContents = pgTable("generated_contents", {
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
  outputMedia: outputMediaEnum("output_media").notNull(),
  title: text("title").notNull(),
  bodyText: text("body_text"),
  artifactKey: text("artifact_key"),
  status: text("status").notNull().default("pending"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  ...auditColumns
});
