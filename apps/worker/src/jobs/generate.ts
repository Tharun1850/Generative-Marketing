import type { LlmCompletionResponse } from "../lib/llm-client";
import { createLlmClient } from "../lib/llm-client";
import {
  generateContentId,
  getGenerationJob,
  saveGeneratedContent,
  updateGenerationJob
} from "../lib/generation-store";

type GenerationOutputMedia = "email" | "webpage" | "pdf";

function buildSystemPrompt(outputMedia: string) {
  return [
    "You write marketing drafts that are specific, grounded, and ready for review.",
    `The requested output media is ${outputMedia}.`,
    "Do not invent facts that are not present in the supplied context."
  ].join(" ");
}

function buildGenerateUserPrompt(input: Record<string, unknown>) {
  return String(
    input.userPrompt ??
      input.promptText ??
      "Write a concise personalized marketing draft using the supplied context."
  );
}

function buildTitle(input: Record<string, unknown>, outputMedia: string) {
  if (typeof input.title === "string" && input.title.trim()) {
    return input.title.trim();
  }

  const lead = input.lead as { firstName?: string; lastName?: string; email?: string } | undefined;
  const campaign = input.campaign as { name?: string } | undefined;
  const leadName = [lead?.firstName, lead?.lastName].filter(Boolean).join(" ").trim();
  const subject = leadName || lead?.email || campaign?.name || "campaign";

  return `${outputMedia.toUpperCase()} draft for ${subject}`;
}

function resolveOutputMedia(value: unknown): GenerationOutputMedia {
  if (value === "webpage" || value === "pdf") {
    return value;
  }

  return "email";
}

async function finalizePreviewJob(
  jobId: string,
  job: Awaited<ReturnType<typeof getGenerationJob>>,
  previewText: string
) {
  if (!job) {
    return {
      status: "not_found" as const,
      message: "Generation job not found."
    };
  }

  const outputMedia = resolveOutputMedia(job.input.outputMedia);
  const contentId = generateContentId();
  const title = buildTitle(job.input, outputMedia);
  const bodyText = previewText.trim();
  const content = await saveGeneratedContent({
    id: contentId,
    organizationId: job.organizationId,
    campaignId: job.campaignId ?? null,
    leadId: job.leadId ?? null,
    assetId: job.assetId ?? null,
    promptVersionId: job.promptVersionId ?? null,
    outputMedia,
    title,
    bodyText,
    artifactKey: null,
    status: "ready",
    metadata: {
      jobId,
      jobType: job.jobType,
      preview: true,
      previewSource: job.output.previewProvider ?? "fallback"
    }
  });

  await updateGenerationJob(jobId, {
    status: "succeeded",
    output: {
      ...job.output,
      generatedContentId: content.id,
      bodyText,
      title,
      artifactKey: content.artifactKey,
      finalizedAt: content.updatedAt
    }
  });

  return {
    status: "succeeded" as const,
    message: "Preview finalized into generated content.",
    generatedContentId: content.id
  };
}

async function processGenerateJobWithClient(
  jobId: string,
  job: Awaited<ReturnType<typeof getGenerationJob>>,
  llmClient: ReturnType<typeof createLlmClient>
) {
  if (!job) {
    return {
      status: "not_found" as const,
      message: "Generation job not found."
    };
  }

  const outputMedia = resolveOutputMedia(job.input.outputMedia);
  const completion: LlmCompletionResponse = await llmClient.complete({
    systemPrompt: buildSystemPrompt(outputMedia),
    userPrompt: buildGenerateUserPrompt(job.input),
    model: job.model ?? undefined,
    temperature: 0.2
  });
  const contentId = generateContentId();
  const title = buildTitle(job.input, outputMedia);
  const content = await saveGeneratedContent({
    id: contentId,
    organizationId: job.organizationId,
    campaignId: job.campaignId ?? null,
    leadId: job.leadId ?? null,
    assetId: job.assetId ?? null,
    promptVersionId: job.promptVersionId ?? null,
    outputMedia,
    title,
    bodyText: completion.text,
    artifactKey: null,
    status: "ready",
    metadata: {
      jobId,
      jobType: job.jobType,
      provider: completion.provider,
      model: completion.model,
      generatedAt: completion.createdAt
    }
  });

  await updateGenerationJob(jobId, {
    status: "succeeded",
    provider: completion.provider,
    model: completion.model,
    output: {
      ...job.output,
      generatedContentId: content.id,
      bodyText: completion.text,
      title,
      artifactKey: content.artifactKey,
      generatedAt: completion.createdAt,
      provider: completion.provider,
      model: completion.model
    }
  });

  return {
    status: "succeeded" as const,
    message: "Generation completed.",
    generatedContentId: content.id
  };
}

export async function processGenerateJob(
  jobId: string,
  llmClient: ReturnType<typeof createLlmClient>
) {
  const job = await getGenerationJob(jobId);

  if (!job) {
    return {
      status: "not_found" as const,
      message: "Generation job not found."
    };
  }

  if (job.jobType === "preview") {
    const previewText = String(job.output.previewText ?? job.input.promptText ?? "");
    const outputMedia = resolveOutputMedia(job.input.outputMedia);

    if (previewText.trim()) {
      return finalizePreviewJob(jobId, job, previewText);
    }

    const completion = await llmClient.complete({
      systemPrompt: buildSystemPrompt(outputMedia),
      userPrompt: buildGenerateUserPrompt(job.input),
      model: job.model ?? undefined,
      temperature: 0.2
    });

    return finalizePreviewJob(jobId, job, completion.text);
  }

  return processGenerateJobWithClient(jobId, job, llmClient);
}
