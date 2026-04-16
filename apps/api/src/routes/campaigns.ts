import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { campaignCreateSchema, campaignUpdateSchema, idSchema } from "@genmarketing/shared";
import { db } from "../lib/database";

const campaignListQuerySchema = z.object({
  organizationId: idSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0)
});

const campaignParamsSchema = z.object({
  campaignId: idSchema
});

export const campaignRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    "/",
    {
      schema: {
        tags: ["campaigns"],
        summary: "List campaigns",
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
      const query = campaignListQuerySchema.parse(request.query ?? {});

      return db.listCampaigns(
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
        tags: ["campaigns"],
        summary: "Create campaign",
        body: {
          type: "object",
          required: ["organizationId", "name"],
          properties: {
            organizationId: { type: "string", format: "uuid" },
            ownerUserId: { type: ["string", "null"], format: "uuid" },
            name: { type: "string", minLength: 1 },
            objective: { type: ["string", "null"], minLength: 1 },
            targetMedia: {
              type: "array",
              items: {
                type: "string",
                enum: ["email", "webpage", "pdf"]
              }
            },
            metadata: { type: "object" }
          }
        }
      }
    },
    async (request, reply) => {
      const input = campaignCreateSchema.parse(request.body);
      const campaign = db.createCampaign(input);

      return reply.code(201).send(campaign);
    }
  );

  app.get(
    "/:campaignId",
    {
      schema: {
        tags: ["campaigns"],
        summary: "Get campaign",
        params: {
          type: "object",
          required: ["campaignId"],
          properties: {
            campaignId: { type: "string", format: "uuid" }
          }
        }
      }
    },
    async (request, reply) => {
      const { campaignId } = campaignParamsSchema.parse(request.params);
      const campaign = db.getCampaign(campaignId);

      if (!campaign) {
        return reply.code(404).send({
          message: "Campaign not found",
          campaignId
        });
      }

      return campaign;
    }
  );

  app.patch(
    "/:campaignId",
    {
      schema: {
        tags: ["campaigns"],
        summary: "Update campaign",
        params: {
          type: "object",
          required: ["campaignId"],
          properties: {
            campaignId: { type: "string", format: "uuid" }
          }
        }
      }
    },
    async (request, reply) => {
      const { campaignId } = campaignParamsSchema.parse(request.params);
      const input = campaignUpdateSchema.parse(request.body ?? {});
      const campaign = db.updateCampaign(campaignId, input);

      if (!campaign) {
        return reply.code(404).send({
          message: "Campaign not found",
          campaignId
        });
      }

      return campaign;
    }
  );

  app.get(
    "/:campaignId/activities",
    {
      schema: {
        tags: ["campaigns"],
        summary: "List campaign activities",
        params: {
          type: "object",
          required: ["campaignId"],
          properties: {
            campaignId: { type: "string", format: "uuid" }
          }
        },
        querystring: {
          type: "object",
          properties: {
            limit: { type: "integer", minimum: 1, maximum: 100, default: 25 },
            offset: { type: "integer", minimum: 0, default: 0 }
          }
        }
      }
    },
    async (request, reply) => {
      const { campaignId } = campaignParamsSchema.parse(request.params);
      const query = z
        .object({
          limit: z.coerce.number().int().min(1).max(100).default(25),
          offset: z.coerce.number().int().min(0).default(0)
        })
        .parse(request.query ?? {});

      if (!db.getCampaign(campaignId)) {
        return reply.code(404).send({
          message: "Campaign not found",
          campaignId
        });
      }

      return db.listCampaignActivities(campaignId, query);
    }
  );
};
