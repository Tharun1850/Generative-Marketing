import { randomUUID } from "node:crypto";
import {
  accountSchema,
  assetSchema,
  campaignActivitySchema,
  campaignSchema,
  leadSchema
} from "@genmarketing/shared";
import type {
  Account,
  Asset,
  Campaign,
  CampaignActivity,
  CampaignCreateInput,
  Lead
} from "@genmarketing/shared";
import { nowIso } from "./time";

type Pagination = {
  limit: number;
  offset: number;
};

type Page<T> = {
  items: T[];
  nextOffset: number | null;
};

type CampaignActivityInput = {
  campaignId: string;
  actorUserId?: string | null;
  activityType: string;
  message: string;
  payload?: Record<string, unknown>;
};

type LeadCreateInput = {
  organizationId: string;
  accountId?: string | null;
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  title?: string | null;
  source?: string | null;
  status?: Lead["status"];
  metadata?: Record<string, unknown>;
};

type AssetCreateInput = {
  organizationId: string;
  campaignId?: string | null;
  assetType: Asset["assetType"];
  outputMedia?: Asset["outputMedia"];
  title: string;
  tags?: string[];
  sourceUrl?: string | null;
  storageKey?: string | null;
  mimeType?: string | null;
  checksum?: string | null;
  metadata?: Record<string, unknown>;
};

type AccountEnrichmentInput = {
  summary?: string | null;
  source?: string | null;
  metadata?: Record<string, unknown>;
};

type LeadUpdateInput = Partial<
  Pick<Lead, "accountId" | "email" | "firstName" | "lastName" | "title" | "status" | "source">
> & {
  metadata?: Record<string, unknown>;
};

type CampaignFilters = {
  organizationId?: string;
};

type EntityFilters = {
  organizationId?: string;
};

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function timestamp(minutesAgo: number) {
  return new Date(Date.now() - minutesAgo * 60_000).toISOString();
}

function paginate<T>(items: T[], pagination: Pagination): Page<T> {
  const sliced = items.slice(pagination.offset, pagination.offset + pagination.limit);
  const nextOffset =
    pagination.offset + pagination.limit < items.length ? pagination.offset + pagination.limit : null;

  return {
    items: sliced.map(clone),
    nextOffset
  };
}

function sortByTimestampDesc<T extends { id: string }>(items: T[], getTimestamp: (item: T) => string) {
  return [...items].sort((left, right) => {
    const updatedAt = getTimestamp(right).localeCompare(getTimestamp(left));

    if (updatedAt !== 0) {
      return updatedAt;
    }

    return right.id.localeCompare(left.id);
  });
}

class InMemoryMarketingDatabase {
  private readonly campaigns = new Map<string, Campaign>();
  private readonly campaignActivities = new Map<string, CampaignActivity[]>();
  private readonly leads = new Map<string, Lead>();
  private readonly assets = new Map<string, Asset>();
  private readonly accounts = new Map<string, Account>();

  constructor() {
    this.seed();
  }

  reset() {
    this.campaigns.clear();
    this.campaignActivities.clear();
    this.leads.clear();
    this.assets.clear();
    this.accounts.clear();
    this.seed();
  }

  private seed() {
    const organizationId = "11111111-1111-1111-1111-111111111111";
    const ownerUserId = "22222222-2222-2222-2222-222222222222";

    const accountOne = accountSchema.parse({
      id: "33333333-3333-3333-3333-333333333333",
      organizationId,
      name: "Northstar Retail",
      domain: "northstarretail.example",
      source: "seed",
      enrichmentStatus: "succeeded",
      summary: "Retail operator with a multi-channel growth motion and strong e-commerce focus.",
      metadata: {
        industry: "Retail",
        employees: "500-1000"
      },
      createdAt: timestamp(120),
      updatedAt: timestamp(30)
    });

    const accountTwo = accountSchema.parse({
      id: "44444444-4444-4444-4444-444444444444",
      organizationId,
      name: "Summit Logistics",
      domain: "summitlogistics.example",
      source: "seed",
      enrichmentStatus: "not_started",
      summary: null,
      metadata: {
        industry: "Logistics"
      },
      createdAt: timestamp(110),
      updatedAt: timestamp(110)
    });

    const leadOne = leadSchema.parse({
      id: "55555555-5555-5555-5555-555555555555",
      organizationId,
      accountId: accountOne.id,
      email: "jane.doe@example.com",
      firstName: "Jane",
      lastName: "Doe",
      title: "VP Marketing",
      status: "qualified",
      source: "seed",
      metadata: {
        segment: "mid-market"
      },
      createdAt: timestamp(100),
      updatedAt: timestamp(20)
    });

    const leadTwo = leadSchema.parse({
      id: "66666666-6666-6666-6666-666666666666",
      organizationId,
      accountId: accountTwo.id,
      email: "omar.khan@example.com",
      firstName: "Omar",
      lastName: "Khan",
      title: "Demand Gen Lead",
      status: "new",
      source: "seed",
      metadata: {
        segment: "enterprise"
      },
      createdAt: timestamp(90),
      updatedAt: timestamp(90)
    });

    const assetOne = assetSchema.parse({
      id: "77777777-7777-7777-7777-777777777777",
      organizationId,
      campaignId: null,
      assetType: "document",
      outputMedia: "email",
      title: "Product positioning brief",
      tags: ["positioning", "brief"],
      sourceUrl: "https://northstarretail.example/brief",
      storageKey: "seed/product-positioning-brief.md",
      mimeType: "text/markdown",
      checksum: "seed-checksum-001",
      metadata: {
        useCase: "Outbound personalization"
      },
      createdAt: timestamp(85),
      updatedAt: timestamp(85)
    });

    const campaignOne = campaignSchema.parse({
      id: "88888888-8888-8888-8888-888888888888",
      organizationId,
      ownerUserId,
      name: "Spring launch personalization",
      objective: "Generate tailored outbound content for retail prospects.",
      status: "active",
      targetMedia: ["email", "webpage"],
      metadata: {
        channel: "outbound"
      },
      createdAt: timestamp(80),
      updatedAt: timestamp(10)
    });

    this.accounts.set(accountOne.id, accountOne);
    this.accounts.set(accountTwo.id, accountTwo);
    this.leads.set(leadOne.id, leadOne);
    this.leads.set(leadTwo.id, leadTwo);
    this.assets.set(assetOne.id, assetOne);
    this.campaigns.set(campaignOne.id, campaignOne);
    this.campaignActivities.set(campaignOne.id, [
      campaignActivitySchema.parse({
        id: "99999999-9999-9999-9999-999999999999",
        campaignId: campaignOne.id,
        actorUserId: ownerUserId,
        activityType: "created",
        message: "Campaign seeded for interactive MVP development.",
        payload: {
          targetMedia: campaignOne.targetMedia
        },
        createdAt: timestamp(79)
      })
    ]);
  }

  listCampaigns(filters: CampaignFilters, pagination: Pagination): Page<Campaign> {
    const items = sortByTimestampDesc(
      [...this.campaigns.values()].filter((campaign) =>
        filters.organizationId ? campaign.organizationId === filters.organizationId : true
      ),
      (campaign) => campaign.updatedAt
    );

    return paginate(items, pagination);
  }

  getCampaign(campaignId: string): Campaign | null {
    return this.campaigns.has(campaignId) ? clone(this.campaigns.get(campaignId)!) : null;
  }

  createCampaign(input: CampaignCreateInput) {
    const timestampValue = nowIso();
    const campaign = campaignSchema.parse({
      id: randomUUID(),
      organizationId: input.organizationId,
      ownerUserId: input.ownerUserId ?? null,
      name: input.name,
      objective: input.objective ?? null,
      status: "draft",
      targetMedia: input.targetMedia ?? [],
      metadata: input.metadata ?? {},
      createdAt: timestampValue,
      updatedAt: timestampValue
    });

    this.campaigns.set(campaign.id, campaign);
    this.appendCampaignActivity({
      campaignId: campaign.id,
      actorUserId: campaign.ownerUserId,
      activityType: "created",
      message: `Campaign "${campaign.name}" was created.`,
      payload: {
        status: campaign.status,
        targetMedia: campaign.targetMedia
      }
    });

    return clone(campaign);
  }

  updateCampaign(campaignId: string, patch: Partial<Campaign>): Campaign | null {
    const existing = this.campaigns.get(campaignId);

    if (!existing) {
      return null;
    }

    const updated = campaignSchema.parse({
      ...existing,
      ...patch,
      metadata: patch.metadata ?? existing.metadata,
      targetMedia: patch.targetMedia ?? existing.targetMedia,
      updatedAt: nowIso()
    });

    this.campaigns.set(campaignId, updated);
    this.appendCampaignActivity({
      campaignId,
      actorUserId: updated.ownerUserId,
      activityType: "updated",
      message: `Campaign "${updated.name}" was updated.`,
      payload: {
        status: updated.status,
        targetMedia: updated.targetMedia
      }
    });

    return clone(updated);
  }

  listCampaignActivities(campaignId: string, pagination: Pagination): Page<CampaignActivity> {
    const activities = this.campaignActivities.get(campaignId) ?? [];

    return paginate(sortByTimestampDesc(activities, (activity) => activity.createdAt), pagination);
  }

  private appendCampaignActivity(input: CampaignActivityInput) {
    const activity = campaignActivitySchema.parse({
      id: randomUUID(),
      campaignId: input.campaignId,
      actorUserId: input.actorUserId ?? null,
      activityType: input.activityType,
      message: input.message,
      payload: input.payload ?? {},
      createdAt: nowIso()
    });

    const existing = this.campaignActivities.get(input.campaignId) ?? [];
    this.campaignActivities.set(input.campaignId, [activity, ...existing]);
    return clone(activity);
  }

  listLeads(filters: EntityFilters, pagination: Pagination): Page<Lead> {
    const items = sortByTimestampDesc(
      [...this.leads.values()].filter((lead) =>
        filters.organizationId ? lead.organizationId === filters.organizationId : true
      ),
      (lead) => lead.updatedAt
    );

    return paginate(items, pagination);
  }

  getLead(leadId: string): Lead | null {
    return this.leads.has(leadId) ? clone(this.leads.get(leadId)!) : null;
  }

  createLead(input: LeadCreateInput): Lead {
    const timestampValue = nowIso();
    const lead = leadSchema.parse({
      id: randomUUID(),
      organizationId: input.organizationId,
      accountId: input.accountId ?? null,
      email: input.email ?? null,
      firstName: input.firstName ?? null,
      lastName: input.lastName ?? null,
      title: input.title ?? null,
      status: input.status ?? "new",
      source: input.source ?? "manual",
      metadata: input.metadata ?? {},
      createdAt: timestampValue,
      updatedAt: timestampValue
    });

    this.leads.set(lead.id, lead);
    return clone(lead);
  }

  updateLead(leadId: string, patch: LeadUpdateInput): Lead | null {
    const existing = this.leads.get(leadId);

    if (!existing) {
      return null;
    }

    const lead = leadSchema.parse({
      ...existing,
      ...patch,
      metadata: patch.metadata ?? existing.metadata,
      updatedAt: nowIso()
    });

    this.leads.set(leadId, lead);
    return clone(lead);
  }

  listAssets(filters: EntityFilters, pagination: Pagination): Page<Asset> {
    const items = sortByTimestampDesc(
      [...this.assets.values()].filter((asset) =>
        filters.organizationId ? asset.organizationId === filters.organizationId : true
      ),
      (asset) => asset.updatedAt
    );

    return paginate(items, pagination);
  }

  getAsset(assetId: string): Asset | null {
    return this.assets.has(assetId) ? clone(this.assets.get(assetId)!) : null;
  }

  createAsset(input: AssetCreateInput): Asset {
    const timestampValue = nowIso();
    const asset = assetSchema.parse({
      id: randomUUID(),
      organizationId: input.organizationId,
      campaignId: input.campaignId ?? null,
      assetType: input.assetType,
      outputMedia: input.outputMedia ?? null,
      title: input.title,
      tags: input.tags ?? [],
      sourceUrl: input.sourceUrl ?? null,
      storageKey: input.storageKey ?? null,
      mimeType: input.mimeType ?? null,
      checksum: input.checksum ?? null,
      metadata: input.metadata ?? {},
      createdAt: timestampValue,
      updatedAt: timestampValue
    });

    this.assets.set(asset.id, asset);
    return clone(asset);
  }

  attachAssetTags(assetId: string, tags: string[]): Asset | null {
    const existing = this.assets.get(assetId);

    if (!existing) {
      return null;
    }

    const asset = assetSchema.parse({
      ...existing,
      tags: Array.from(new Set([...existing.tags, ...tags])),
      updatedAt: nowIso()
    });

    this.assets.set(assetId, asset);
    return clone(asset);
  }

  listAccounts(filters: EntityFilters, pagination: Pagination): Page<Account> {
    const items = sortByTimestampDesc(
      [...this.accounts.values()].filter((account) =>
        filters.organizationId ? account.organizationId === filters.organizationId : true
      ),
      (account) => account.updatedAt
    );

    return paginate(items, pagination);
  }

  getAccount(accountId: string): Account | null {
    return this.accounts.has(accountId) ? clone(this.accounts.get(accountId)!) : null;
  }

  enrichAccount(accountId: string, input: AccountEnrichmentInput): Account | null {
    const existing = this.accounts.get(accountId);

    if (!existing) {
      return null;
    }

    const timestampValue = nowIso();
    const summary =
      input.summary ??
      `${existing.name} at ${existing.domain ?? "an undisclosed domain"} is ready for personalized outreach.`;

    const account = accountSchema.parse({
      ...existing,
      enrichmentStatus: "succeeded",
      summary,
      metadata: {
        ...existing.metadata,
        ...input.metadata,
        enrichment: {
          source: input.source ?? "manual",
          enrichedAt: timestampValue
        }
      },
      updatedAt: timestampValue
    });

    this.accounts.set(accountId, account);
    return clone(account);
  }

}

export const db = new InMemoryMarketingDatabase();

export type { Pagination, Page };
