import type { FastifyInstance } from "fastify";
import { healthRoutes } from "./health";
import { accountRoutes } from "./accounts";
import { analyticsRoutes } from "./analytics";
import { campaignRoutes } from "./campaigns";
import { leadRoutes } from "./leads";
import { assetRoutes } from "./assets";
import { generationRoutes } from "./generation";
import { jobRoutes } from "./jobs";
import { promptTemplateRoutes } from "./prompt-templates";
import { validationRoutes } from "./validation";

export function registerRoutes(app: FastifyInstance) {
  app.register(healthRoutes, { prefix: "/health" });
  app.register(accountRoutes, { prefix: "/accounts" });
  app.register(analyticsRoutes, { prefix: "/analytics" });
  app.register(campaignRoutes, { prefix: "/campaigns" });
  app.register(leadRoutes, { prefix: "/leads" });
  app.register(assetRoutes, { prefix: "/assets" });
  app.register(generationRoutes, { prefix: "/generation" });
  app.register(jobRoutes, { prefix: "/jobs" });
  app.register(promptTemplateRoutes, { prefix: "/prompt-templates" });
  app.register(validationRoutes, { prefix: "/validation" });
}
