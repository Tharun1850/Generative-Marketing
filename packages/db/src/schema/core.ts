import { jsonb, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { auditColumns, idColumn } from "./common";
import { organizationRoleEnum } from "./enums";

export const organizations = pgTable(
  "organizations",
  {
    id: idColumn,
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ...auditColumns
  },
  (table) => ({
    slugIdx: uniqueIndex("organizations_slug_idx").on(table.slug)
  })
);

export const users = pgTable(
  "users",
  {
    id: idColumn,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    displayName: text("display_name").notNull(),
    role: organizationRoleEnum("role").notNull().default("member"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ...auditColumns
  },
  (table) => ({
    orgIdx: uniqueIndex("users_org_email_idx").on(table.organizationId, table.email)
  })
);

export const accounts = pgTable(
  "accounts",
  {
    id: idColumn,
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    domain: text("domain"),
    source: text("source"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ...auditColumns
  },
  (table) => ({
    accountOrgIdx: uniqueIndex("accounts_org_name_idx").on(table.organizationId, table.name)
  })
);
