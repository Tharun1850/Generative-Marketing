import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { idSchema } from "@genmarketing/shared";
import { db } from "../lib/database";

const accountListQuerySchema = z.object({
  organizationId: idSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0)
});

const accountParamsSchema = z.object({
  accountId: idSchema
});

const accountEnrichSchema = z.object({
  summary: z.string().min(1).optional().nullable(),
  source: z.string().min(1).optional().nullable(),
  metadata: z.record(z.unknown()).optional()
});

export const accountRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    "/",
    {
      schema: {
        tags: ["accounts"],
        summary: "List accounts",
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
      const query = accountListQuerySchema.parse(request.query ?? {});

      return db.listAccounts(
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

  app.get(
    "/:accountId",
    {
      schema: {
        tags: ["accounts"],
        summary: "Get account",
        params: {
          type: "object",
          required: ["accountId"],
          properties: {
            accountId: { type: "string", format: "uuid" }
          }
        }
      }
    },
    async (request, reply) => {
      const { accountId } = accountParamsSchema.parse(request.params);
      const account = db.getAccount(accountId);

      if (!account) {
        return reply.code(404).send({
          message: "Account not found",
          accountId
        });
      }

      return account;
    }
  );

  app.post(
    "/:accountId/enrich",
    {
      schema: {
        tags: ["accounts"],
        summary: "Enrich an account",
        params: {
          type: "object",
          required: ["accountId"],
          properties: {
            accountId: { type: "string", format: "uuid" }
          }
        },
        body: {
          type: "object",
          properties: {
            summary: { type: ["string", "null"], minLength: 1 },
            source: { type: ["string", "null"], minLength: 1 },
            metadata: { type: "object" }
          }
        }
      }
    },
    async (request, reply) => {
      const { accountId } = accountParamsSchema.parse(request.params);
      const input = accountEnrichSchema.parse(request.body ?? {});
      const account = db.enrichAccount(accountId, input);

      if (!account) {
        return reply.code(404).send({
          message: "Account not found",
          accountId
        });
      }

      return {
        status: "succeeded",
        message: "Account enrichment completed.",
        account
      };
    }
  );
};
