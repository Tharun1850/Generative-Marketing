import { campaignSummaries, kbItems, leadRows, reviewQueue, statCards } from "./demo-data";

export type DashboardCard = {
  label: string;
  value: string;
  detail: string;
};

export type CampaignRecord = {
  id: string;
  organizationId: string;
  ownerUserId: string | null;
  name: string;
  objective: string | null;
  status: string;
  targetMedia: string[];
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  audience?: string;
  output?: string;
  approvals?: string;
};

export type LeadRecord = {
  id: string;
  organizationId: string;
  accountId: string | null;
  email: string;
  firstName: string;
  lastName: string;
  title: string | null;
  status: string;
  source: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  company?: string;
  region?: string;
  enrichment?: string;
};

export type AssetRecord = {
  id: string;
  organizationId: string;
  campaignId: string | null;
  assetType: string;
  outputMedia: string;
  title: string;
  sourceUrl: string | null;
  storageKey: string | null;
  mimeType: string | null;
  checksum: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  tags?: string[];
  typeLabel?: string;
  summary?: string;
};

export type JobRecord = {
  id: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  jobType?: string;
  campaignId?: string | null;
  leadId?: string | null;
  message?: string;
};

export type ReviewRecord = {
  id: string;
  lead: string;
  campaign: string;
  medium: string;
  score: number;
  status: string;
};

export type PromptSnapshot = {
  activityId: string;
  promptTemplateId: string;
  currentVersionId: string | null;
  message: string;
  previewStatus: string;
  previewText: string;
};

export type ValidationRule = {
  id: string;
  name: string;
  description: string;
  severity: "low" | "medium" | "high";
};

export const fallbackDashboardCards: DashboardCard[] = statCards;

export const fallbackCampaigns: CampaignRecord[] = campaignSummaries.map((campaign, index) => ({
  id: campaign.id,
  organizationId: "demo-org",
  ownerUserId: null,
  name: campaign.name,
  objective: campaign.audience,
  status: campaign.status,
  targetMedia: campaign.output.split(" + ").map((item) => item.trim()),
  metadata: {
    approvals: campaign.approvals,
    audience: campaign.audience
  },
  createdAt: new Date(Date.UTC(2026, 0, index + 1)).toISOString(),
  updatedAt: new Date(Date.UTC(2026, 0, index + 1, 2)).toISOString(),
  audience: campaign.audience,
  output: campaign.output,
  approvals: campaign.approvals
}));

export const fallbackLeads: LeadRecord[] = leadRows.map((row, index) => {
  const [name, company, role, region, status, enrichment] = row;
  const [firstName, ...rest] = name.split(" ");

  return {
    id: `lead-${index + 1}`,
    organizationId: "demo-org",
    accountId: `account-${index + 1}`,
    email: `${firstName.toLowerCase()}@${company.toLowerCase().replace(/[^a-z0-9]+/g, "")}.example`,
    firstName,
    lastName: rest.join(" "),
    title: role,
    status: status.toLowerCase(),
    source: "csv",
    metadata: {
      company,
      region,
      enrichment
    },
    createdAt: new Date(Date.UTC(2026, 1, index + 1)).toISOString(),
    updatedAt: new Date(Date.UTC(2026, 1, index + 1, 3)).toISOString(),
    company,
    region,
    enrichment
  };
});

export const fallbackAssets: AssetRecord[] = kbItems.map((item, index) => ({
  id: `asset-${index + 1}`,
  organizationId: "demo-org",
  campaignId: null,
  assetType: item.type.toLowerCase(),
  outputMedia: item.type === "Image" ? "webpage" : "email",
  title: item.name,
  sourceUrl: null,
  storageKey: null,
  mimeType: item.type === "Image" ? "image/png" : "application/pdf",
  checksum: null,
  metadata: {
    tags: item.tags
  },
  createdAt: new Date(Date.UTC(2026, 2, index + 1)).toISOString(),
  updatedAt: new Date(Date.UTC(2026, 2, index + 1, 4)).toISOString(),
  tags: item.tags.split(", ").map((tag) => tag.trim()),
  typeLabel: item.type,
  summary: item.tags
}));

export const fallbackJobs: JobRecord[] = [
  {
    id: "job-queue-preview",
    status: "queued",
    jobType: "preview",
    campaignId: "camp-summit-2026",
    leadId: "lead-1",
    createdAt: new Date(Date.UTC(2026, 3, 1)).toISOString(),
    updatedAt: new Date(Date.UTC(2026, 3, 1, 1)).toISOString(),
    message: "Preview queued."
  },
  {
    id: "job-queue-generate",
    status: "running",
    jobType: "generate",
    campaignId: "camp-finops-guide",
    leadId: null,
    createdAt: new Date(Date.UTC(2026, 3, 2)).toISOString(),
    updatedAt: new Date(Date.UTC(2026, 3, 2, 1)).toISOString(),
    message: "Bulk generation is in progress."
  }
];

export const fallbackReviews: ReviewRecord[] = reviewQueue.map((item, index) => ({
  id: `review-${index + 1}`,
  lead: item.lead,
  campaign: item.campaign,
  medium: item.medium,
  score: Number(item.score),
  status: item.status
}));

export const fallbackValidationRules: ValidationRule[] = [
  {
    id: "rule-placeholder",
    name: "No placeholder copy",
    description: "Generated content should not leak template placeholders or unresolved tokens.",
    severity: "high"
  },
  {
    id: "rule-cta",
    name: "Clear CTA",
    description: "The call to action should be explicit and actionable.",
    severity: "medium"
  },
  {
    id: "rule-citation",
    name: "Grounded claims",
    description: "Claims should be supported by retrieved or uploaded knowledge base assets.",
    severity: "high"
  }
];

export function createFallbackCampaign(campaignId: string): CampaignRecord {
  return fallbackCampaigns.find((campaign) => campaign.id === campaignId) ?? {
    id: campaignId,
    organizationId: "demo-org",
    ownerUserId: null,
    name: "Untitled campaign",
    objective: "Use this workspace to shape a campaign brief.",
    status: "draft",
    targetMedia: ["email"],
    metadata: {},
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

export function createFallbackPromptSnapshot(activityId: string, promptTemplateId: string): PromptSnapshot {
  return {
    activityId,
    promptTemplateId,
    currentVersionId: `${promptTemplateId}-v1`,
    message: "Prompt template ready.",
    previewStatus: "ready",
    previewText:
      "Subject: A faster way to ship personalized outbound.\n\nUse the campaign brief, lead context, and approved assets to shape the draft."
  };
}

export function mergeById<T extends { id: string }>(primary: T[], secondary: T[]) {
  const seen = new Set<string>();
  const merged: T[] = [];

  for (const item of primary) {
    if (seen.has(item.id)) {
      continue;
    }

    seen.add(item.id);
    merged.push(item);
  }

  for (const item of secondary) {
    if (seen.has(item.id)) {
      continue;
    }

    seen.add(item.id);
    merged.push(item);
  }

  return merged;
}
