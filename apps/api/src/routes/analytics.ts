import type { FastifyPluginAsync } from "fastify";

export const analyticsRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    "/dashboard",
    { schema: { tags: ["analytics"], summary: "Get dashboard analytics summary" } },
    async () => ({
      activeCampaigns: 0,
      leadsInFlight: 0,
      generatedAssets: 0,
      approvalRate: 0
    })
  );

  app.get(
    "/campaigns/:campaignId/funnel",
    { schema: { tags: ["analytics"], summary: "Get funnel metrics for a campaign" } },
    async (request) => {
      const { campaignId } = request.params as { campaignId: string };

      return {
        campaignId,
        stages: [],
        message: "TODO: aggregate analytics events into a simple funnel."
      };
    }
  );
};
