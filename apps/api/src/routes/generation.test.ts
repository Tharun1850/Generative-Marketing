import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import fastify from "fastify";

const runtimeDir = mkdtempSync(path.join(tmpdir(), "genmarketing-routes-"));
process.env.TMPDIR = runtimeDir;
process.env.TEMP = runtimeDir;
process.env.TMP = runtimeDir;

let generationRoutes: typeof import("./generation").generationRoutes;
let jobRoutes: typeof import("./jobs").jobRoutes;
let getGenerationJob: typeof import("../lib/generation-store").getGenerationJob;
let saveGeneratedContent: typeof import("../lib/generation-store").saveGeneratedContent;
let updateGenerationJob: typeof import("../lib/generation-store").updateGenerationJob;

before(async () => {
  ({ generationRoutes } = await import("./generation"));
  ({ jobRoutes } = await import("./jobs"));
  ({ getGenerationJob } = await import("../lib/generation-store"));
  ({ saveGeneratedContent, updateGenerationJob } = await import("../lib/generation-store"));
});

after(() => {
  rmSync(runtimeDir, { recursive: true, force: true });
});

test("preview generation, job lookup, and retry all work against the seeded demo context", async () => {
  const app = fastify({ logger: false });
  app.decorate("env", {
    LLM_PROVIDER: "gemini",
    LLM_BASE_URL: "",
    LLM_API_KEY: "replace-me",
    LLM_MODEL: "gemini-2.0-flash"
  } as any);

  app.register(generationRoutes, { prefix: "/generation" });
  app.register(jobRoutes, { prefix: "/jobs" });

  await app.ready();

  try {
    const previewResponse = await app.inject({
      method: "POST",
      url: "/generation/preview",
      payload: {
        title: "Route preview",
        promptText: "Write a concise follow-up."
      }
    });

    assert.equal(previewResponse.statusCode, 201);

    const previewBody = previewResponse.json() as {
      job: { id: string; status: string; campaignId: string | null };
      preview: { provider: string; text: string };
      snapshot: { campaign: { id: string } | null };
    };

    assert.equal(previewBody.job.status, "queued");
    assert.equal(previewBody.job.campaignId, "88888888-8888-8888-8888-888888888888");
    assert.equal(previewBody.snapshot.campaign?.id, "88888888-8888-8888-8888-888888888888");
    assert.equal(previewBody.preview.provider, "gemini-fallback");
    assert.match(previewBody.preview.text, /Local preview generated without an external LLM\./);

    const queuedJob = await getGenerationJob(previewBody.job.id);
    assert.equal(queuedJob?.status, "queued");
    assert.equal(queuedJob?.output.previewText, previewBody.preview.text);

    const content = await saveGeneratedContent({
      id: "99999999-9999-9999-9999-999999999997",
      organizationId: queuedJob?.organizationId ?? "11111111-1111-1111-1111-111111111111",
      campaignId: queuedJob?.campaignId ?? null,
      leadId: queuedJob?.leadId ?? null,
      assetId: queuedJob?.assetId ?? null,
      promptVersionId: queuedJob?.promptVersionId ?? null,
      outputMedia: "email",
      title: "Route preview",
      bodyText: previewBody.preview.text,
      artifactKey: null,
      status: "ready",
      metadata: {
        jobId: previewBody.job.id,
        jobType: "preview",
        preview: true,
        previewSource: previewBody.preview.provider
      }
    });

    await updateGenerationJob(previewBody.job.id, {
      status: "succeeded",
      output: {
        ...queuedJob?.output,
        generatedContentId: content.id,
        bodyText: previewBody.preview.text,
        title: "Route preview",
        artifactKey: content.artifactKey
      }
    });

    const jobResponse = await app.inject({
      method: "GET",
      url: `/jobs/${previewBody.job.id}`
    });

    assert.equal(jobResponse.statusCode, 200);

    const jobBody = jobResponse.json() as {
      id: string;
      status: string;
      output: { generatedContentId?: string };
      generatedContent: { bodyText: string; metadata: { preview: boolean } } | null;
    };

    assert.equal(jobBody.status, "succeeded");
    assert.equal(typeof jobBody.output.generatedContentId, "string");
    assert.equal(jobBody.generatedContent?.metadata.preview, true);
    assert.match(jobBody.generatedContent?.bodyText ?? "", /Local preview generated without an external LLM\./);

    const retryResponse = await app.inject({
      method: "POST",
      url: `/jobs/${previewBody.job.id}/retry`
    });

    assert.equal(retryResponse.statusCode, 200);

    const retryBody = retryResponse.json() as {
      job: { status: string; error: string | null };
      status: string;
    };

    assert.equal(retryBody.status, "queued");
    assert.equal(retryBody.job.status, "queued");
    assert.equal(retryBody.job.error, null);

    const reloaded = await getGenerationJob(previewBody.job.id);
    assert.equal(reloaded?.status, "queued");
    assert.equal(reloaded?.error, null);
  } finally {
    await app.close();
  }
});
