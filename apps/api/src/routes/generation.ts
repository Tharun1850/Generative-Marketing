import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { outputMediaSchema, idSchema } from "@genmarketing/shared";
import { createLlmClient } from "../lib/llm-client";
import {
  createPreviewJob,
  listGenerationJobs,
  listPromptTemplates,
  getGeneratedContent,
  getGenerationJob
} from "../lib/generation-store";
import { resolveGenerationSnapshot } from "../lib/generation-helpers";
import { nowIso } from "../lib/time";

const generationRequestSchema = z.object({
  organizationId: idSchema.optional(),
  campaignId: idSchema.optional().nullable(),
  leadId: idSchema.optional().nullable(),
  assetId: idSchema.optional().nullable(),
  promptTemplateId: idSchema.optional().nullable(),
  promptVersionId: idSchema.optional().nullable(),
  outputMedia: outputMediaSchema.default("email"),
  promptText: z.string().min(1).optional(),
  title: z.string().min(1).optional(),
  variables: z.record(z.unknown()).default({})
});

const promptTemplateListQuerySchema = z.object({
  organizationId: idSchema.optional()
});

async function createQueuedGenerationResponse(app: Parameters<FastifyPluginAsync>[0], input: z.infer<typeof generationRequestSchema>, jobType: "preview" | "generate") {
  const snapshot = await resolveGenerationSnapshot(input);
  const llmClient = createLlmClient(
    app.env.LLM_PROVIDER,
    app.env.LLM_BASE_URL,
    jobType === "preview" ? app.env.LLM_API_KEY : ""
  );
  const completion = await llmClient.complete({
    systemPrompt:
      "You write concise, personalized marketing drafts grounded only in the provided campaign and lead context.",
    userPrompt: snapshot.userPrompt,
    model: app.env.LLM_MODEL,
    temperature: 0.2
  });

  const job = await createPreviewJob({
    organizationId: snapshot.organizationId,
    jobType,
    outputMedia: snapshot.outputMedia,
    promptTemplateId: snapshot.promptTemplate?.id ?? input.promptTemplateId ?? null,
    promptVersionId: snapshot.promptVersion?.id ?? input.promptVersionId ?? null,
    campaignId: snapshot.campaign?.id ?? input.campaignId ?? null,
    leadId: snapshot.lead?.id ?? input.leadId ?? null,
    assetId: snapshot.asset?.id ?? input.assetId ?? null,
    provider: completion.provider,
    model: completion.model,
    input: {
      organizationId: snapshot.organizationId,
      title: snapshot.title,
      outputMedia: snapshot.outputMedia,
      promptText: snapshot.promptText,
      promptSummary: snapshot.promptSummary,
      userPrompt: snapshot.userPrompt,
      variables: snapshot.variables,
      campaign: snapshot.campaign,
      lead: snapshot.lead,
      asset: snapshot.asset,
      promptTemplate: snapshot.promptTemplate,
      promptVersion: snapshot.promptVersion,
      requestedAt: nowIso(),
      jobType
    },
    output: {
      previewText: completion.text,
      previewCreatedAt: completion.createdAt,
      previewProvider: completion.provider,
      previewModel: completion.model
    }
  });

  return {
    job,
    preview: {
      previewId: job.id,
      text: completion.text,
      provider: completion.provider,
      model: completion.model,
      createdAt: completion.createdAt
    },
    snapshot
  };
}

export const generationRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    "/prompt-templates",
    { schema: { tags: ["generation"], summary: "List prompt templates" } },
    async (request) => {
      const query = promptTemplateListQuerySchema.parse(request.query ?? {});
      const items = await listPromptTemplates(query.organizationId);

      return {
        items,
        nextOffset: null
      };
    }
  );

  app.post(
    "/preview",
    { schema: { tags: ["generation"], summary: "Preview generated content" } },
    async (request, reply) => {
      const input = generationRequestSchema.parse(request.body ?? {});
      const result = await createQueuedGenerationResponse(app, input, "preview");

      return reply.code(201).send(result);
    }
  );

  app.post(
    "/jobs",
    { schema: { tags: ["generation"], summary: "Create generation job" } },
    async (request, reply) => {
      const input = generationRequestSchema.parse(request.body ?? {});
      const result = await createQueuedGenerationResponse(app, input, "generate");

      return reply.code(201).send(result);
    }
  );

  app.get(
    "/jobs/:jobId",
    { schema: { tags: ["generation"], summary: "Inspect a generation job" } },
    async (request, reply) => {
      const { jobId } = request.params as { jobId: string };
      const job = await getGenerationJob(jobId);

      if (!job) {
        return reply.code(404).send({
          message: "Generation job not found",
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
    }
  );

  app.get(
    "/jobs",
    { schema: { tags: ["generation"], summary: "List generation jobs" } },
    async (request) => {
      const query = z
        .object({
          organizationId: idSchema.optional(),
          status: z.enum(["queued", "running", "succeeded", "failed", "canceled"]).optional(),
          jobType: z.enum(["preview", "generate", "validate", "ingest", "enrich", "export"]).optional(),
          limit: z.coerce.number().int().min(1).max(100).default(25),
          offset: z.coerce.number().int().min(0).default(0)
        })
        .parse(request.query ?? {});

      const jobs = await listGenerationJobs({
        organizationId: query.organizationId,
        status: query.status,
        jobType: query.jobType,
        limit: query.limit,
        offset: query.offset
      });

      return {
        ...jobs
      };
    }
  );
};
