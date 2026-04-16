import type { Asset, Campaign, Lead } from "@genmarketing/shared";
import { outputMediaSchema } from "@genmarketing/shared";
import { z } from "zod";
import { db } from "./database";
import {
  DEMO_ORGANIZATION_ID,
  type PromptTemplateView,
  type PromptVersionRecord,
  getPromptTemplateById,
  getPromptVersionById
} from "./generation-store";

export const DEMO_CAMPAIGN_ID = "88888888-8888-8888-8888-888888888888";
export const DEMO_LEAD_ID = "55555555-5555-5555-5555-555555555555";
export const DEMO_ASSET_ID = "66666666-6666-6666-6666-666666666666";

export type GenerationSnapshot = {
  organizationId: string;
  campaign: Campaign | null;
  lead: Lead | null;
  asset: Asset | null;
  promptTemplate: PromptTemplateView | null;
  promptVersion: PromptVersionRecord | null;
  outputMedia: z.infer<typeof outputMediaSchema>;
  title: string;
  promptText: string;
  variables: Record<string, unknown>;
  promptSummary: string;
  userPrompt: string;
};

function defaultTitle(outputMedia: z.infer<typeof outputMediaSchema>, campaign: Campaign | null, lead: Lead | null) {
  const leadName = [lead?.firstName, lead?.lastName].filter(Boolean).join(" ").trim();
  const subject = leadName || lead?.email || campaign?.name || "campaign";

  return `${outputMedia.toUpperCase()} preview for ${subject}`;
}

function buildPromptSummary(input: {
  campaign: Campaign | null;
  lead: Lead | null;
  asset: Asset | null;
  promptTemplate: PromptTemplateView | null;
  promptVersion: PromptVersionRecord | null;
  outputMedia: z.infer<typeof outputMediaSchema>;
  promptText: string;
  variables: Record<string, unknown>;
}) {
  const lines = [
    `Output media: ${input.outputMedia}`,
    input.campaign ? `Campaign: ${input.campaign.name}` : null,
    input.campaign?.objective ? `Campaign objective: ${input.campaign.objective}` : null,
    input.lead
      ? `Lead: ${[input.lead.firstName, input.lead.lastName].filter(Boolean).join(" ").trim() || input.lead.email || input.lead.id}`
      : null,
    input.lead?.title ? `Lead title: ${input.lead.title}` : null,
    input.asset ? `Asset: ${input.asset.title}` : null,
    input.promptTemplate ? `Template: ${input.promptTemplate.name}` : null,
    input.promptVersion ? `Template version: ${input.promptVersion.version}` : null,
    input.promptText ? `Prompt: ${input.promptText}` : null,
    Object.keys(input.variables).length ? `Variables: ${JSON.stringify(input.variables)}` : null
  ];

  return lines.filter((line): line is string => line !== null).join("\n");
}

function buildUserPrompt(input: {
  campaign: Campaign | null;
  lead: Lead | null;
  asset: Asset | null;
  outputMedia: z.infer<typeof outputMediaSchema>;
  promptText: string;
  variables: Record<string, unknown>;
  title: string;
}) {
  const leadName = [input.lead?.firstName, input.lead?.lastName].filter(Boolean).join(" ").trim();

  return [
    `Write a ${input.outputMedia} draft for ${leadName || input.lead?.email || "the selected lead"}${input.campaign ? ` in the ${input.campaign.name} campaign` : ""}.`,
    input.campaign?.objective ? `Campaign objective: ${input.campaign.objective}` : null,
    input.asset?.title ? `Reference asset: ${input.asset.title}` : null,
    input.promptText ? `Base prompt: ${input.promptText}` : null,
    input.title ? `Working title: ${input.title}` : null,
    Object.keys(input.variables).length ? `Variables: ${JSON.stringify(input.variables)}` : null,
    "",
    "Follow these rules:",
    "- stay grounded in the provided context",
    "- avoid inventing facts that are not present in the context",
    "- keep the writing clear and review-ready",
    "- finish with a natural call to action"
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

async function resolvePromptTemplate(
  promptTemplateId?: string | null,
  promptVersionId?: string | null
): Promise<{
  promptTemplate: PromptTemplateView | null;
  promptVersion: PromptVersionRecord | null;
}> {
  if (!promptTemplateId) {
    return {
      promptTemplate: null,
      promptVersion: null
    };
  }

  const template = await getPromptTemplateById(promptTemplateId);

  if (!template) {
    return {
      promptTemplate: null,
      promptVersion: null
    };
  }

  if (!promptVersionId) {
    return {
      promptTemplate: template,
      promptVersion: template.currentVersion
    };
  }

  const version = await getPromptVersionById(promptVersionId);

  if (!version || version.promptTemplateId !== template.id) {
    return {
      promptTemplate: template,
      promptVersion: null
    };
  }

  return {
    promptTemplate: template,
    promptVersion: version
  };
}

export async function resolveGenerationSnapshot(input: {
  organizationId?: string | null;
  campaignId?: string | null;
  leadId?: string | null;
  assetId?: string | null;
  promptTemplateId?: string | null;
  promptVersionId?: string | null;
  outputMedia?: string;
  promptText?: string;
  variables?: Record<string, unknown>;
  title?: string;
}) {
  const organizationId = input.organizationId ?? DEMO_ORGANIZATION_ID;
  const campaignId = input.campaignId ?? DEMO_CAMPAIGN_ID;
  const leadId = input.leadId ?? DEMO_LEAD_ID;
  const assetId = input.assetId ?? DEMO_ASSET_ID;

  const campaign = campaignId ? db.getCampaign(campaignId) : null;
  const lead = leadId ? db.getLead(leadId) : null;
  const asset = assetId ? db.getAsset(assetId) : null;

  if (input.campaignId && !campaign) {
    throw new Error(`Campaign ${input.campaignId} was not found.`);
  }

  if (input.leadId && !lead) {
    throw new Error(`Lead ${input.leadId} was not found.`);
  }

  if (input.assetId && !asset) {
    throw new Error(`Asset ${input.assetId} was not found.`);
  }

  const promptTemplateResult = await resolvePromptTemplate(input.promptTemplateId, input.promptVersionId);
  const outputMedia = outputMediaSchema.parse(input.outputMedia ?? "email");
  const promptText =
    input.promptText ??
    promptTemplateResult.promptVersion?.promptText ??
    `Generate a ${outputMedia} draft for the selected lead using the campaign context and any available assets.`;
  const title = input.title ?? defaultTitle(outputMedia, campaign, lead);
  const variables = input.variables ?? {};

  return {
    organizationId,
    campaign,
    lead,
    asset,
    promptTemplate: promptTemplateResult.promptTemplate,
    promptVersion: promptTemplateResult.promptVersion,
    outputMedia,
    title,
    promptText,
    variables,
    promptSummary: buildPromptSummary({
      campaign,
      lead,
      asset,
      promptTemplate: promptTemplateResult.promptTemplate,
      promptVersion: promptTemplateResult.promptVersion,
      outputMedia,
      promptText,
      variables
    }),
    userPrompt: buildUserPrompt({
      campaign,
      lead,
      asset,
      outputMedia,
      promptText,
      variables,
      title
    })
  } satisfies GenerationSnapshot;
}
