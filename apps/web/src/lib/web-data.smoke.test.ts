import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  createFallbackCampaign,
  createFallbackPromptSnapshot,
  fallbackAssets,
  fallbackCampaigns,
  fallbackLeads,
  fallbackReviews,
  mergeById
} from "./web-data";

test("fallback campaign data keeps the campaign workspace usable", () => {
  assert.equal(fallbackCampaigns.length, 3);
  assert.deepEqual(fallbackCampaigns[0].targetMedia, ["Email", "landing page"]);
  assert.equal(fallbackCampaigns[0].status, "Ready for review");
  assert.ok(Number.isNaN(Date.parse(fallbackCampaigns[0].createdAt)) === false);
});

test("fallback lead and asset data preserve the fields the UI depends on", () => {
  assert.equal(fallbackLeads[0].email, "ava@northstarcloud.example");
  assert.equal(fallbackLeads[0].status, "mql");
  assert.equal(fallbackLeads[0].metadata.company, "Northstar Cloud");

  assert.deepEqual(fallbackAssets[0].tags, ["platform", "product", "enterprise"]);
  assert.equal(fallbackAssets[2].mimeType, "image/png");
  assert.equal(fallbackAssets[2].outputMedia, "webpage");
});

test("fallback helpers provide predictable campaign and prompt snapshots", () => {
  const existingCampaign = createFallbackCampaign("camp-summit-2026");
  const newCampaign = createFallbackCampaign("camp-new-slice");
  const promptSnapshot = createFallbackPromptSnapshot("activity-1", "prompt-template-1");

  assert.equal(existingCampaign.name, "Cloud Security Summit 2026");
  assert.equal(newCampaign.status, "draft");
  assert.deepEqual(newCampaign.targetMedia, ["email"]);
  assert.equal(promptSnapshot.activityId, "activity-1");
  assert.equal(promptSnapshot.currentVersionId, "prompt-template-1-v1");
  assert.equal(promptSnapshot.previewStatus, "ready");
});

test("mergeById keeps primary records first and skips duplicate ids", () => {
  const merged = mergeById(
    [
      { id: "one", label: "primary-1" },
      { id: "two", label: "primary-2" }
    ],
    [
      { id: "two", label: "secondary-duplicate" },
      { id: "three", label: "secondary-3" }
    ]
  );

  assert.deepEqual(merged, [
    { id: "one", label: "primary-1" },
    { id: "two", label: "primary-2" },
    { id: "three", label: "secondary-3" }
  ]);
  assert.equal(fallbackReviews.length, 3);
});
