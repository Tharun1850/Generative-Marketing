import type { FastifyPluginAsync } from "fastify";

export const validationRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    "/rules",
    { schema: { tags: ["validation"], summary: "List validation rules" } },
    async () => ({
      items: [],
      nextOffset: null
    })
  );

  app.post(
    "/generated-content/:generatedContentId",
    { schema: { tags: ["validation"], summary: "Queue validation for generated content" } },
    async (request) => {
      const { generatedContentId } = request.params as { generatedContentId: string };

      return {
        generatedContentId,
        status: "queued",
        message: "TODO: enqueue validation and return the queued job."
      };
    }
  );
};
