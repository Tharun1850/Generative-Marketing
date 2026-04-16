import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const runtimeDir = mkdtempSync(path.join(tmpdir(), "genmarketing-store-"));
process.env.TMPDIR = runtimeDir;
process.env.TEMP = runtimeDir;
process.env.TMP = runtimeDir;

let DEMO_ORGANIZATION_ID: string;
let createPreviewJob: typeof import("./generation-store").createPreviewJob;
let getGenerationJob: typeof import("./generation-store").getGenerationJob;
let getPromptTemplateByActivity: typeof import("./generation-store").getPromptTemplateByActivity;
let getPromptVersionById: typeof import("./generation-store").getPromptVersionById;
let listGenerationJobs: typeof import("./generation-store").listGenerationJobs;
let listPromptTemplates: typeof import("./generation-store").listPromptTemplates;
let retryGenerationJob: typeof import("./generation-store").retryGenerationJob;
let upsertPromptTemplate: typeof import("./generation-store").upsertPromptTemplate;
let updateGenerationJob: typeof import("./generation-store").updateGenerationJob;

before(async () => {
  ({
    DEMO_ORGANIZATION_ID,
    createPreviewJob,
    getGenerationJob,
    getPromptTemplateByActivity,
    getPromptVersionById,
    listGenerationJobs,
    listPromptTemplates,
    retryGenerationJob,
    upsertPromptTemplate,
    updateGenerationJob
  } = await import("./generation-store"));
});

after(() => {
  rmSync(runtimeDir, { recursive: true, force: true });
});

test("versions prompt templates without overwriting the current version", async () => {
  const created = await upsertPromptTemplate({
    organizationId: DEMO_ORGANIZATION_ID,
    activityId: "activity-one",
    name: "Activity One",
    promptText: "Write a short email for the first pass.",
    variables: ["company"],
    outputMedia: "email"
  });

  assert.equal(created.versionCount, 1);
  assert.equal(created.currentVersion?.version, 1);
  assert.equal(created.currentVersion?.isCurrent, true);

  const updated = await upsertPromptTemplate({
    organizationId: DEMO_ORGANIZATION_ID,
    activityId: "activity-one",
    name: "Activity One",
    promptText: "Write a more detailed email for the next pass.",
    variables: ["company", "role"],
    outputMedia: "email"
  });

  assert.equal(updated.versionCount, 2);
  assert.equal(updated.currentVersion?.version, 2);
  assert.equal(updated.currentVersion?.isCurrent, true);

  const previousVersion = await getPromptVersionById(created.currentVersionId as string);
  assert.equal(previousVersion?.isCurrent, false);
  assert.match(String(previousVersion?.metadata.supersededAt ?? ""), /T/);

  const templateByActivity = await getPromptTemplateByActivity(DEMO_ORGANIZATION_ID, "activity-one");
  assert.equal(templateByActivity?.currentVersionId, updated.currentVersionId);

  const templates = await listPromptTemplates(DEMO_ORGANIZATION_ID);
  assert.equal(templates.length, 1);
});

test("creates, lists, and retries generation jobs", async () => {
  const job = await createPreviewJob({
    organizationId: DEMO_ORGANIZATION_ID,
    jobType: "preview",
    outputMedia: "email",
    campaignId: null,
    leadId: null,
    assetId: null,
    input: {
      title: "Preview draft",
      promptText: "Write a concise follow-up."
    },
    output: {
      previewText: "Draft copy that is ready to review."
    }
  });

  const listed = await listGenerationJobs({
    organizationId: DEMO_ORGANIZATION_ID,
    jobType: "preview",
    limit: 10,
    offset: 0
  });

  assert.equal(listed.items[0]?.id, job.id);
  assert.equal(listed.nextOffset, null);

  await updateGenerationJob(job.id, {
    status: "failed",
    error: "boom"
  });

  const retried = await retryGenerationJob(job.id);
  assert.equal(retried?.status, "queued");
  assert.equal(retried?.error, null);

  const fetched = await getGenerationJob(job.id);
  assert.equal(fetched?.status, "queued");
  assert.equal(fetched?.error, null);
});
