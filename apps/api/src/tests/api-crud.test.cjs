const assert = require("node:assert/strict");
const { afterEach, before, test } = require("node:test");
const { buildApp } = require("../app.ts");
const { db } = require("../lib/database.ts");

before(() => {
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/genmarketing";
  process.env.REDIS_URL = "redis://localhost:6379";
});

afterEach(() => {
  db.reset();
});

async function withApp(fn) {
  db.reset();
  const app = buildApp();
  await app.ready();

  try {
    return await fn(app);
  } finally {
    await app.close();
  }
}

async function injectJson(app, options) {
  const response = await app.inject(options);
  const payload = response.body ? JSON.parse(response.body) : null;

  return { response, payload };
}

test("campaign routes support list, create, get, update, and activity reads", async () => {
  await withApp(async (app) => {
    const organizationId = "11111111-1111-1111-1111-111111111111";

    const listResult = await injectJson(app, {
      method: "GET",
      url: `/api/v1/campaigns?organizationId=${organizationId}`
    });

    assert.equal(listResult.response.statusCode, 200);
    assert.equal(listResult.payload.items.length, 1);
    assert.equal(listResult.payload.items[0].name, "Spring launch personalization");

    const createResult = await injectJson(app, {
      method: "POST",
      url: "/api/v1/campaigns",
      payload: {
        organizationId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
        ownerUserId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
        name: "QA campaign",
        objective: "Exercise the CRUD flow",
        targetMedia: ["email", "pdf"],
        metadata: { source: "qa" }
      }
    });

    assert.equal(createResult.response.statusCode, 201);
    assert.equal(createResult.payload.name, "QA campaign");
    assert.equal(createResult.payload.status, "draft");

    const createdCampaignId = createResult.payload.id;

    const getResult = await injectJson(app, {
      method: "GET",
      url: `/api/v1/campaigns/${createdCampaignId}`
    });

    assert.equal(getResult.response.statusCode, 200);
    assert.equal(getResult.payload.id, createdCampaignId);

    const updateResult = await injectJson(app, {
      method: "PATCH",
      url: `/api/v1/campaigns/${createdCampaignId}`,
      payload: {
        status: "active",
        objective: "Updated objective"
      }
    });

    assert.equal(updateResult.response.statusCode, 200);
    assert.equal(updateResult.payload.status, "active");
    assert.equal(updateResult.payload.objective, "Updated objective");

    const activityResult = await injectJson(app, {
      method: "GET",
      url: `/api/v1/campaigns/${createdCampaignId}/activities`
    });

    assert.equal(activityResult.response.statusCode, 200);
    assert.equal(activityResult.payload.items[0].activityType, "updated");
    assert.equal(activityResult.payload.items[1].activityType, "created");

    const missingResult = await injectJson(app, {
      method: "GET",
      url: "/api/v1/campaigns/00000000-0000-0000-0000-000000000000"
    });

    assert.equal(missingResult.response.statusCode, 404);
    assert.equal(missingResult.payload.message, "Campaign not found");
  });
});

test("lead routes support import, get, update, and validation failures", async () => {
  await withApp(async (app) => {
    const organizationId = "aaaaaaaa-1111-4444-8888-cccccccccccc";

    const importResult = await injectJson(app, {
      method: "POST",
      url: "/api/v1/leads/import",
      payload: {
        organizationId,
        leads: [
          {
            email: "first.qa@example.com",
            firstName: "First",
            lastName: "Lead",
            title: "VP Marketing",
            source: "csv",
            status: "qualified",
            metadata: { segment: "mid-market" }
          },
          {
            email: "second.qa@example.com",
            firstName: "Second",
            lastName: "Lead",
            title: "Demand Gen",
            source: "csv",
            status: "new",
            metadata: { segment: "enterprise" }
          }
        ]
      }
    });

    assert.equal(importResult.response.statusCode, 200);
    assert.equal(importResult.payload.importedCount, 2);
    assert.equal(importResult.payload.items.length, 2);

    const listResult = await injectJson(app, {
      method: "GET",
      url: `/api/v1/leads?organizationId=${organizationId}`
    });

    assert.equal(listResult.response.statusCode, 200);
    assert.equal(listResult.payload.items.length, 2);
    assert.equal(listResult.payload.items[0].email, "second.qa@example.com");

    const leadId = importResult.payload.leadIds[0];

    const getResult = await injectJson(app, {
      method: "GET",
      url: `/api/v1/leads/${leadId}`
    });

    assert.equal(getResult.response.statusCode, 200);
    assert.equal(getResult.payload.id, leadId);

    const updateResult = await injectJson(app, {
      method: "PATCH",
      url: `/api/v1/leads/${leadId}`,
      payload: {
        status: "engaged",
        title: "Senior VP Marketing"
      }
    });

    assert.equal(updateResult.response.statusCode, 200);
    assert.equal(updateResult.payload.status, "engaged");
    assert.equal(updateResult.payload.title, "Senior VP Marketing");

    const validationResult = await injectJson(app, {
      method: "POST",
      url: "/api/v1/leads/import",
      payload: {
        organizationId,
        leads: [
          {
            email: "not-an-email"
          }
        ]
      }
    });

    assert.equal(validationResult.response.statusCode, 400);

    const missingResult = await injectJson(app, {
      method: "GET",
      url: "/api/v1/leads/00000000-0000-0000-0000-000000000000"
    });

    assert.equal(missingResult.response.statusCode, 404);
    assert.equal(missingResult.payload.message, "Lead not found");
  });
});

test("asset routes support create, get, tag attachment, and not found", async () => {
  await withApp(async (app) => {
    const organizationId = "dddddddd-dddd-dddd-dddd-dddddddddddd";

    const createResult = await injectJson(app, {
      method: "POST",
      url: "/api/v1/assets",
      payload: {
        organizationId,
        assetType: "document",
        outputMedia: "email",
        title: "QA Brief",
        tags: ["brief"],
        sourceUrl: "https://example.com/qa-brief",
        storageKey: "qa/brief.md",
        mimeType: "text/markdown",
        checksum: "checksum-qa",
        metadata: { source: "qa" }
      }
    });

    assert.equal(createResult.response.statusCode, 201);
    assert.equal(createResult.payload.title, "QA Brief");
    assert.deepEqual(createResult.payload.tags, ["brief"]);

    const assetId = createResult.payload.id;

    const getResult = await injectJson(app, {
      method: "GET",
      url: `/api/v1/assets/${assetId}`
    });

    assert.equal(getResult.response.statusCode, 200);
    assert.equal(getResult.payload.id, assetId);

    const tagResult = await injectJson(app, {
      method: "POST",
      url: `/api/v1/assets/${assetId}/tags`,
      payload: {
        tags: ["brief", "generated", "qa"]
      }
    });

    assert.equal(tagResult.response.statusCode, 200);
    assert.deepEqual(tagResult.payload.tags, ["brief", "generated", "qa"]);

    const listResult = await injectJson(app, {
      method: "GET",
      url: `/api/v1/assets?organizationId=${organizationId}`
    });

    assert.equal(listResult.response.statusCode, 200);
    assert.equal(listResult.payload.items.length, 1);

    const missingResult = await injectJson(app, {
      method: "GET",
      url: "/api/v1/assets/00000000-0000-0000-0000-000000000000"
    });

    assert.equal(missingResult.response.statusCode, 404);
    assert.equal(missingResult.payload.message, "Asset not found");
  });
});

test("account routes support list, get, and enrich", async () => {
  await withApp(async (app) => {
    const organizationId = "11111111-1111-1111-1111-111111111111";

    const listResult = await injectJson(app, {
      method: "GET",
      url: `/api/v1/accounts?organizationId=${organizationId}`
    });

    assert.equal(listResult.response.statusCode, 200);
    assert.equal(listResult.payload.items.length, 2);

    const accountId = listResult.payload.items[0].id;

    const getResult = await injectJson(app, {
      method: "GET",
      url: `/api/v1/accounts/${accountId}`
    });

    assert.equal(getResult.response.statusCode, 200);
    assert.equal(getResult.payload.id, accountId);

    const enrichResult = await injectJson(app, {
      method: "POST",
      url: `/api/v1/accounts/${accountId}/enrich`,
      payload: {
        summary: "Expanded company summary",
        source: "qa",
        metadata: {
          territory: "west"
        }
      }
    });

    assert.equal(enrichResult.response.statusCode, 200);
    assert.equal(enrichResult.payload.status, "succeeded");
    assert.equal(enrichResult.payload.account.summary, "Expanded company summary");
    assert.equal(enrichResult.payload.account.enrichmentStatus, "succeeded");
    assert.equal(enrichResult.payload.account.metadata.territory, "west");

    const missingResult = await injectJson(app, {
      method: "GET",
      url: "/api/v1/accounts/00000000-0000-0000-0000-000000000000"
    });

    assert.equal(missingResult.response.statusCode, 404);
    assert.equal(missingResult.payload.message, "Account not found");
  });
});
