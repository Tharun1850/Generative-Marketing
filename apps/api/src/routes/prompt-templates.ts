import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { idSchema, outputMediaSchema } from "@genmarketing/shared";
import { createLlmClient } from "../lib/llm-client";
import {
  DEMO_ORGANIZATION_ID,
  createPreviewJob,
  getPromptTemplateByActivity,
  getPromptTemplateById,
  listPromptTemplates,
  upsertPromptTemplate
} from "../lib/generation-store";
import { resolveGenerationSnapshot } from "../lib/generation-helpers";
import { nowIso } from "../lib/time";

const activityParamsSchema = z.object({
  activityId: z.string().min(1)
});

const promptTemplateBodySchema = z.object({
  organizationId: idSchema.optional(),
  name: z.string().min(1).optional(),
  scope: z.enum(["global", "campaign", "lead", "asset"]).optional(),
  description: z.string().min(1).optional().nullable(),
  promptText: z.string().min(1).optional(),
  variables: z.array(z.string().min(1)).default([]),
  metadata: z.record(z.unknown()).default({}),
  outputMedia: outputMediaSchema.optional()
});

const promptPreviewBodySchema = z.object({
  organizationId: idSchema.optional(),
  campaignId: idSchema.optional().nullable(),
  leadId: idSchema.optional().nullable(),
  assetId: idSchema.optional().nullable(),
  promptVersionId: idSchema.optional().nullable(),
  outputMedia: outputMediaSchema.default("email"),
  promptText: z.string().min(1).optional(),
  title: z.string().min(1).optional(),
  variables: z.record(z.unknown()).default({})
});

async function queuePromptPreview(app: Parameters<FastifyPluginAsync>[0], input: z.infer<typeof promptPreviewBodySchema>, promptTemplateId: string) {
  const snapshot = await resolveGenerationSnapshot({
    organizationId: input.organizationId,
    campaignId: input.campaignId,
    leadId: input.leadId,
    assetId: input.assetId,
    promptTemplateId,
    promptVersionId: input.promptVersionId,
    outputMedia: input.outputMedia,
    promptText: input.promptText,
    variables: input.variables,
    title: input.title
  });

  const llmClient = createLlmClient(app.env.LLM_PROVIDER, app.env.LLM_BASE_URL, app.env.LLM_API_KEY);
  const completion = await llmClient.complete({
    systemPrompt:
      "You are a marketing copywriter who writes concise, grounded previews for lead-specific outbound content.",
    userPrompt: snapshot.userPrompt,
    model: app.env.LLM_MODEL,
    temperature: 0.2
  });

  const job = await createPreviewJob({
    organizationId: snapshot.organizationId,
    jobType: "preview",
    outputMedia: snapshot.outputMedia,
    promptTemplateId,
    promptVersionId: snapshot.promptVersion?.id ?? input.promptVersionId ?? null,
    campaignId: snapshot.campaign?.id ?? input.campaignId ?? null,
    leadId: snapshot.lead?.id ?? input.leadId ?? null,
    assetId: snapshot.asset?.id ?? input.assetId ?? null,
    provider: completion.provider,
    model: completion.model,
    input: {
      organizationId: snapshot.organizationId,
      promptTemplateId,
      title: snapshot.title,
      outputMedia: snapshot.outputMedia,
      promptText: snapshot.promptText,
      promptSummary: snapshot.promptSummary,
      userPrompt: snapshot.userPrompt,
      variables: snapshot.variables,
      campaign: snapshot.campaign,
      lead: snapshot.lead,
      asset: snapshot.asset,
      previewQueuedAt: nowIso()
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
    }
  };
}

export const promptTemplateRoutes: FastifyPluginAsync = async (app) => {
  app.get(
    "/activities/:activityId",
    { schema: { tags: ["prompt-templates"], summary: "Get prompt template for an activity" } },
    async (request) => {
      const { activityId } = activityParamsSchema.parse(request.params);
      const organizationId = (request.query as { organizationId?: string } | undefined)?.organizationId;
      const template = await getPromptTemplateByActivity(organizationId ?? DEMO_ORGANIZATION_ID, activityId);

      return {
        activityId,
        template,
        currentVersionId: template?.currentVersionId ?? null,
        currentVersion: template?.currentVersion ?? null,
        message: template
          ? "Prompt template found."
          : "No prompt template exists yet for this activity. Create one to start versioning previews.",
        recommendedPromptText:
          template?.currentVersion?.promptText ??
          `Write a personalized ${activityId} draft using the campaign context, lead context, and any available assets.`
      };
    }
  );

  app.post(
    "/activities/:activityId",
    { schema: { tags: ["prompt-templates"], summary: "Create prompt template for an activity" } },
    async (request, reply) => {
      const { activityId } = activityParamsSchema.parse(request.params);
      const body = promptTemplateBodySchema.parse(request.body ?? {});
      const template = await upsertPromptTemplate({
        organizationId: body.organizationId ?? DEMO_ORGANIZATION_ID,
        activityId,
        name: body.name ?? `Activity ${activityId}`,
        scope: body.scope ?? "campaign",
        description: body.description ?? null,
        promptText: body.promptText,
        variables: body.variables,
        metadata: {
          ...body.metadata,
          activityId,
          outputMedia: body.outputMedia ?? "email",
          createdFrom: "prompt-template-route"
        },
        outputMedia: body.outputMedia ?? "email"
      });

      return reply.code(201).send({
        template,
        currentVersionId: template.currentVersionId,
        currentVersion: template.currentVersion,
        message:
          template.versionCount > 1
            ? "Prompt template version updated."
            : "Prompt template created."
      });
    }
  );

  app.post(
    "/:promptTemplateId/preview",
    { schema: { tags: ["prompt-templates"], summary: "Preview generated content for one lead" } },
    async (request, reply) => {
      const { promptTemplateId } = request.params as { promptTemplateId: string };
      const body = promptPreviewBodySchema.parse(request.body ?? {});
      const template = await getPromptTemplateById(promptTemplateId);

      if (!template) {
        return reply.code(404).send({
          message: "Prompt template not found",
          promptTemplateId
        });
      }

      const result = await queuePromptPreview(app, body, promptTemplateId);

      return reply.code(201).send({
        promptTemplateId,
        template,
        ...result
      });
    }
  );

  app.get(
    "/",
    { schema: { tags: ["prompt-templates"], summary: "List prompt templates" } },
    async (request) => {
      const organizationId = (request.query as { organizationId?: string } | undefined)?.organizationId;
      return {
        items: await listPromptTemplates(organizationId),
        nextOffset: null
      };
    }
  );
};
