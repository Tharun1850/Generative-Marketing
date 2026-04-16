import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { idSchema, leadSchema } from "@genmarketing/shared";
import { db } from "../lib/database";

const leadListQuerySchema = z.object({
  organizationId: idSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0)
});

const leadParamsSchema = z.object({
  leadId: idSchema
});

const leadImportItemSchema = z.object({
  accountId: idSchema.optional().nullable(),
  email: z.string().email().optional().nullable(),
  firstName: z.string().min(1).optional().nullable(),
  lastName: z.string().min(1).optional().nullable(),
  title: z.string().min(1).optional().nullable(),
  source: z.string().min(1).optional().nullable(),
  status: leadSchema.shape.status.optional(),
  metadata: z.record(z.unknown()).optional()
});

const leadImportRequestSchema = z.object({
  organizationId: idSchema,
  leads: z.array(leadImportItemSchema).min(1)
});

const leadUpdateSchema = z.object({
  accountId: idSchema.optional().nullable(),
  email: z.string().email().optional().nullable(),
  firstName: z.string().min(1).optional().nullable(),
  lastName: z.string().min(1).optional().nullable(),
  title: z.string().min(1).optional().nullable(),
  status: leadSchema.shape.status.optional(),
  source: z.string().min(1).optional().nullable(),
  metadata: z.record(z.unknown()).optional()
});

export const leadRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    "/",
    {
      schema: {
        tags: ["leads"],
        summary: "List leads",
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
      const query = leadListQuerySchema.parse(request.query ?? {});

      return db.listLeads(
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
    "/import",
    {
      schema: {
        tags: ["leads"],
        summary: "Import leads from structured input",
        body: {
          type: "object",
          required: ["organizationId", "leads"],
          properties: {
            organizationId: { type: "string", format: "uuid" },
            leads: {
              type: "array",
              minItems: 1,
              items: {
                type: "object",
                properties: {
                  accountId: { type: ["string", "null"], format: "uuid" },
                  email: { type: ["string", "null"], format: "email" },
                  firstName: { type: ["string", "null"] },
                  lastName: { type: ["string", "null"] },
                  title: { type: ["string", "null"] },
                  source: { type: ["string", "null"] },
                  status: {
                    type: "string",
                    enum: ["new", "qualified", "nurtured", "engaged", "converted", "disqualified"]
                  },
                  metadata: { type: "object" }
                }
              }
            }
          }
        }
      }
    },
    async (request) => {
      const input = leadImportRequestSchema.parse(request.body);
      const items = input.leads.map((lead) =>
        db.createLead({
          organizationId: input.organizationId,
          accountId: lead.accountId ?? null,
          email: lead.email ?? null,
          firstName: lead.firstName ?? null,
          lastName: lead.lastName ?? null,
          title: lead.title ?? null,
          source: lead.source ?? "import",
          status: lead.status,
          metadata: lead.metadata ?? {}
        })
      );

      return {
        status: "succeeded",
        importedCount: items.length,
        leadIds: items.map((item) => item.id),
        items
      };
    }
  );

  app.get(
    "/:leadId",
    {
      schema: {
        tags: ["leads"],
        summary: "Get lead",
        params: {
          type: "object",
          required: ["leadId"],
          properties: {
            leadId: { type: "string", format: "uuid" }
          }
        }
      }
    },
    async (request, reply) => {
      const { leadId } = leadParamsSchema.parse(request.params);
      const lead = db.getLead(leadId);

      if (!lead) {
        return reply.code(404).send({
          message: "Lead not found",
          leadId
        });
      }

      return lead;
    }
  );

  app.patch(
    "/:leadId",
    {
      schema: {
        tags: ["leads"],
        summary: "Update lead",
        params: {
          type: "object",
          required: ["leadId"],
          properties: {
            leadId: { type: "string", format: "uuid" }
          }
        }
      }
    },
    async (request, reply) => {
      const { leadId } = leadParamsSchema.parse(request.params);
      const patch = leadUpdateSchema.parse(request.body ?? {});
      const lead = db.updateLead(leadId, patch);

      if (!lead) {
        return reply.code(404).send({
          message: "Lead not found",
          leadId
        });
      }

      return lead;
    }
  );
};
