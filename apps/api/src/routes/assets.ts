import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { assetSchema, idSchema } from "@genmarketing/shared";
import { db } from "../lib/database";

const assetListQuerySchema = z.object({
  organizationId: idSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0)
});

const assetParamsSchema = z.object({
  assetId: idSchema
});

const assetCreateSchema = z.object({
  organizationId: idSchema,
  campaignId: idSchema.optional().nullable(),
  assetType: assetSchema.shape.assetType,
  outputMedia: assetSchema.shape.outputMedia.optional().nullable(),
  title: z.string().min(1),
  tags: z.array(z.string().min(1)).default([]),
  sourceUrl: z.string().url().optional().nullable(),
  storageKey: z.string().optional().nullable(),
  mimeType: z.string().optional().nullable(),
  checksum: z.string().optional().nullable(),
  metadata: z.record(z.unknown()).optional()
});

const assetTagsSchema = z.object({
  tags: z.array(z.string().min(1)).min(1)
});

export const assetRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    "/",
    {
      schema: {
        tags: ["assets"],
        summary: "List assets",
        querystring: {
          type: "object",
          properties: {
            organizationId: { type: "string", format: "uuid" },
            limit: { type: "integer", minimum: 1, maximum: 100, default: 25 },
            offset: { type: "integer", minimum: 0, default: 0 }
          }
        }
      }
    },
    async (request) => {
      const query = assetListQuerySchema.parse(request.query ?? {});

      return db.listAssets(
        {
          organizationId: query.organizationId
        },
        {
          limit: query.limit,
          offset: query.offset
        }
      );
    }
  );

  app.post(
    "/",
    {
      schema: {
        tags: ["assets"],
        summary: "Create asset",
        body: {
          type: "object",
          required: ["organizationId", "assetType", "title"],
          properties: {
            organizationId: { type: "string", format: "uuid" },
            campaignId: { type: ["string", "null"], format: "uuid" },
            assetType: {
              type: "string",
              enum: ["image", "document", "text", "html", "other"]
            },
            outputMedia: {
              type: ["string", "null"],
              enum: ["email", "webpage", "pdf"]
            },
            title: { type: "string", minLength: 1 },
            tags: { type: "array", items: { type: "string", minLength: 1 } },
            sourceUrl: { type: ["string", "null"], format: "uri" },
            storageKey: { type: ["string", "null"] },
            mimeType: { type: ["string", "null"] },
            checksum: { type: ["string", "null"] },
            metadata: { type: "object" }
          }
        }
      }
    },
    async (request, reply) => {
      const input = assetCreateSchema.parse(request.body);
      const asset = db.createAsset(input);

      return reply.code(201).send(asset);
    }
  );

  app.get(
    "/:assetId",
    {
      schema: {
        tags: ["assets"],
        summary: "Get asset",
        params: {
          type: "object",
          required: ["assetId"],
          properties: {
            assetId: { type: "string", format: "uuid" }
          }
        }
      }
    },
    async (request, reply) => {
      const { assetId } = assetParamsSchema.parse(request.params);
      const asset = db.getAsset(assetId);

      if (!asset) {
        return reply.code(404).send({
          message: "Asset not found",
          assetId
        });
      }

      return asset;
    }
  );

  app.post(
    "/:assetId/tags",
    {
      schema: {
        tags: ["assets"],
        summary: "Attach tags to an asset",
        params: {
          type: "object",
          required: ["assetId"],
          properties: {
            assetId: { type: "string", format: "uuid" }
          }
        },
        body: {
          type: "object",
          required: ["tags"],
          properties: {
            tags: { type: "array", minItems: 1, items: { type: "string", minLength: 1 } }
          }
        }
      }
    },
    async (request, reply) => {
      const { assetId } = assetParamsSchema.parse(request.params);
      const { tags } = assetTagsSchema.parse(request.body);
      const asset = db.attachAssetTags(assetId, tags);

      if (!asset) {
        return reply.code(404).send({
          message: "Asset not found",
          assetId
        });
      }

      return asset;
    }
  );
};
