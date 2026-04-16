import type { FastifyPluginAsync } from "fastify";
import { nowIso } from "../lib/time";

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    "/",
    {
      schema: {
        tags: ["system"],
        summary: "Health check",
        response: {
          200: {
            type: "object",
            properties: {
              ok: { type: "boolean" },
              service: { type: "string" },
              timestamp: { type: "string" }
            },
            required: ["ok", "service", "timestamp"]
          }
        }
      }
    },
    async () => ({
      ok: true,
      service: "genmarketing-api",
      timestamp: nowIso()
    })
  );
};
