import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

type SeedState = {
  promptTemplates: Array<Record<string, unknown>>;
  promptVersions: Array<Record<string, unknown>>;
  generationJobs: Array<Record<string, unknown>>;
  generatedContents: Array<Record<string, unknown>>;
};

const runtimeDir = mkdtempSync(path.join(tmpdir(), "genmarketing-worker-"));
process.env.TMPDIR = runtimeDir;
process.env.TEMP = runtimeDir;
process.env.TMP = runtimeDir;

const storePath = path.join(runtimeDir, "genmarketing-oss-generation-store.json");
const organizationId = "11111111-1111-1111-1111-111111111111";

let getGeneratedContent: typeof import("../lib/generation-store").getGeneratedContent;
let getGenerationJob: typeof import("../lib/generation-store").getGenerationJob;
let processGenerateJob: typeof import("./generate").processGenerateJob;
let processValidateJob: typeof import("./validate").processValidateJob;

before(async () => {
  ({ getGeneratedContent, getGenerationJob } = await import("../lib/generation-store"));
  ({ processGenerateJob } = await import("./generate"));
  ({ processValidateJob } = await import("./validate"));
});

after(() => {
  rmSync(runtimeDir, { recursive: true, force: true });
});

function seedStore(state: SeedState) {
  writeFileSync(storePath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
}

test("finalizes queued preview jobs without calling the LLM client when preview text already exists", async () => {
  const jobId = "11111111-1111-4111-8111-111111111111";

  seedStore({
    promptTemplates: [],
    promptVersions: [],
    generationJobs: [
      {
        id: jobId,
        organizationId,
        campaignId: null,
        leadId: null,
        assetId: null,
        promptVersionId: null,
        jobType: "preview",
        status: "queued",
        provider: null,
        model: null,
        input: {
          title: "Preview draft",
          promptText: "Write a concise follow-up.",
          outputMedia: "email"
        },
        output: {
          previewText: "Preview copy that is ready to review."
        },
        error: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z"
      }
    ],
    generatedContents: []
  });

  let llmInvoked = false;
  const result = await processGenerateJob(jobId, {
    complete: async () => {
      llmInvoked = true;
      throw new Error("The preview path should not need the LLM client.");
    }
  });

  assert.equal(llmInvoked, false);
  assert.equal(result.status, "succeeded");

  const updatedJob = await getGenerationJob(jobId);
  assert.equal(updatedJob?.status, "succeeded");
  assert.equal(typeof updatedJob?.output.generatedContentId, "string");

  const generatedContent = await getGeneratedContent(String(updatedJob?.output.generatedContentId));
  assert.match(generatedContent?.bodyText ?? "", /Preview copy that is ready to review\./);
  assert.equal(generatedContent?.metadata.preview, true);
});

test("generates new content for queued generate jobs with the supplied LLM client", async () => {
  const jobId = "22222222-2222-4222-8222-222222222222";

  seedStore({
    promptTemplates: [],
    promptVersions: [],
    generationJobs: [
      {
        id: jobId,
        organizationId,
        campaignId: null,
        leadId: null,
        assetId: null,
        promptVersionId: null,
        jobType: "generate",
        status: "queued",
        provider: null,
        model: null,
        input: {
          title: "Generate draft",
          promptText: "Write a personalized follow-up.",
          outputMedia: "email"
        },
        output: {},
        error: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z"
      }
    ],
    generatedContents: []
  });

  const result = await processGenerateJob(jobId, {
    complete: async (request) => ({
      text: `Generated draft based on: ${request.userPrompt}`,
      model: "gemini-2.0-flash",
      createdAt: "2026-01-01T00:00:00.000Z",
      provider: "gemini"
    })
  });

  assert.equal(result.status, "succeeded");

  const updatedJob = await getGenerationJob(jobId);
  assert.equal(updatedJob?.status, "succeeded");
  assert.equal(updatedJob?.provider, "gemini");
  assert.equal(updatedJob?.model, "gemini-2.0-flash");

  const generatedContent = await getGeneratedContent(String(updatedJob?.output.generatedContentId));
  assert.match(generatedContent?.bodyText ?? "", /Generated draft based on:/);
  assert.equal(generatedContent?.metadata.provider, "gemini");
});

test("validates generated content and marks clean copy as passing", async () => {
  const contentId = "33333333-3333-4333-8333-333333333333";
  const jobId = "44444444-4444-4444-8444-444444444444";

  seedStore({
    promptTemplates: [],
    promptVersions: [],
    generationJobs: [
      {
        id: jobId,
        organizationId,
        campaignId: null,
        leadId: null,
        assetId: null,
        promptVersionId: null,
        jobType: "validate",
        status: "queued",
        provider: null,
        model: null,
        input: {
          generatedContentId: contentId
        },
        output: {
          generatedContentId: contentId
        },
        error: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z"
      }
    ],
    generatedContents: [
      {
        id: contentId,
        organizationId,
        campaignId: null,
        leadId: null,
        assetId: null,
        promptVersionId: null,
        outputMedia: "email",
        title: "Validation sample",
        bodyText:
          "This message is concise, personalized, and grounded in the provided context. It ends with a clear next step.",
        artifactKey: null,
        status: "ready",
        metadata: {
          source: "test"
        },
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z"
      }
    ]
  });

  const result = await processValidateJob(jobId);

  assert.equal(result.status, "succeeded");
  assert.equal(result.validationStatus, "pass");

  const updatedJob = await getGenerationJob(jobId);
  assert.equal(updatedJob?.status, "succeeded");
  assert.equal(updatedJob?.output.validationStatus, "pass");
  assert.equal(Array.isArray(updatedJob?.output.findings), true);
});
