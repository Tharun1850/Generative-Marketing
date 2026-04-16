import { jsonb, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { auditColumns, idColumn } from "./common";
import { campaignStatusEnum } from "./enums";
import { accounts, organizations, users } from "./core";

export const campaigns = pgTable(
  "campaigns",
  {
    id: idColumn,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    ownerUserId: uuid("owner_user_id").references(() => users.id, { onDelete: "set null" }),
    accountId: uuid("account_id").references(() => accounts.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    objective: text("objective"),
    status: campaignStatusEnum("status").notNull().default("draft"),
    targetMedia: jsonb("target_media").$type<string[]>().notNull().default([]),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ...auditColumns
  },
  (table) => ({
    campaignOrgIdx: uniqueIndex("campaigns_org_name_idx").on(table.organizationId, table.name)
  })
);

export const campaignActivities = pgTable("campaign_activities", {
  id: idColumn,
  campaignId: uuid("campaign_id")
    .notNull()
    .references(() => campaigns.id, { onDelete: "cascade" }),
  actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
  activityType: text("activity_type").notNull(),
  message: text("message").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  ...auditColumns
});

export const leads = pgTable(
  "leads",
  {
    id: idColumn,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    accountId: uuid("account_id").references(() => accounts.id, { onDelete: "set null" }),
    email: text("email"),
    firstName: text("first_name"),
    lastName: text("last_name"),
    title: text("title"),
    status: text("status").notNull().default("new"),
    source: text("source"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ...auditColumns
  },
  (table) => ({
    leadEmailIdx: uniqueIndex("leads_org_email_idx").on(table.organizationId, table.email)
  })
);

export const leadCampaigns = pgTable(
  "lead_campaigns",
  {
    id: idColumn,
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("active"),
    ...auditColumns
  },
  (table) => ({
    leadCampaignIdx: uniqueIndex("lead_campaigns_lead_campaign_idx").on(table.leadId, table.campaignId)
  })
);
