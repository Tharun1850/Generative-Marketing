import { z } from "zod";

export const idSchema = z.string().uuid();
export const isoDateTimeSchema = z.string().datetime();

export const paginationSchema = z.object({
  limit: z.number().int().min(1).max(100).default(25),
  offset: z.number().int().min(0).default(0)
});

export const metadataSchema = z.record(z.unknown()).default({});

export const sortDirectionSchema = z.enum(["asc", "desc"]).default("desc");
