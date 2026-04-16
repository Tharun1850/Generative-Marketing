import { index, timestamp, uuid } from "drizzle-orm/pg-core";

export const idColumn = uuid("id").defaultRandom().primaryKey();

export const auditColumns = {
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "string" })
    .notNull()
    .defaultNow()
};

export const softDeleteColumn = timestamp("deleted_at", {
  withTimezone: true,
  mode: "string"
});

export const indexed = index;
