import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { idSchema } from "@genmarketing/shared";
import {
  getGeneratedContent,
  getGenerationJob,
  listGenerationJobs,
  retryGenerationJob
} from "../lib/generation-store";

const jobQuerySchema = z.object({
  organizationId: idSchema.optional(),
  status: z.enum(["queued", "running", "succeeded", "failed", "canceled"]).optional(),
  jobType: z.enum(["preview", "generate", "validate", "ingest", "enrich", "export"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0)
});

export const jobRoutes: FastifyPluginAsync = async (app) => {
  app.get("/", { schema: { tags: ["jobs"], summary: "List jobs" } }, async (request) => {
    const query = jobQuerySchema.parse(request.query ?? {});
    return listGenerationJobs(query);
  });

  app.get("/:jobId", { schema: { tags: ["jobs"], summary: "Get job" } }, async (request, reply) => {
    const { jobId } = request.params as { jobId: string };
    const job = await getGenerationJob(jobId);

    if (!job) {
      return reply.code(404).send({
        message: "Job not found",
        jobId
      });
    }

    const generatedContentId =
      typeof job.output.generatedContentId === "string" ? job.output.generatedContentId : null;
    const generatedContent = generatedContentId ? await getGeneratedContent(generatedContentId) : null;

    return {
      ...job,
      generatedContent
    };
  });

  app.post(
    "/:jobId/retry",
    { schema: { tags: ["jobs"], summary: "Retry a job" } },
    async (request, reply) => {
      const { jobId } = request.params as { jobId: string };
      const job = await retryGenerationJob(jobId);

      if (!job) {
        return reply.code(404).send({
          message: "Job not found",
          jobId
        });
      }

      return {
        job,
        status: job.status
      };
    }
  );
};
