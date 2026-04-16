"use client";

import Link from "next/link";
import { AppShell } from "../components/app-shell";
import { SectionCard } from "../components/section-card";
import { getJsonOrFallback } from "../lib/api";
import { useMergedResource } from "../lib/use-merged-resource";
import {
  DashboardCard,
  CampaignRecord,
  LeadRecord,
  AssetRecord,
  JobRecord,
  fallbackCampaigns,
  fallbackDashboardCards,
  fallbackLeads,
  fallbackAssets,
  fallbackJobs
} from "../lib/web-data";

type AnalyticsSummary = {
  activeCampaigns: number;
  leadsInFlight: number;
  generatedAssets: number;
  approvalRate: number;
};

type ListResponse<T> = {
  items: T[];
  nextOffset: string | null;
};

type DashboardState = {
  cards: DashboardCard[];
  campaigns: CampaignRecord[];
  leads: LeadRecord[];
  assets: AssetRecord[];
  jobs: JobRecord[];
  origin: "live" | "mixed" | "fallback";
  syncNote: string;
};

function formatPercent(value: number) {
  return `${Math.round(value)}%`;
}

function textValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function buildCards(summary: AnalyticsSummary): DashboardCard[] {
  return [
    { label: "Active campaigns", value: String(summary.activeCampaigns).padStart(2, "0"), detail: "campaigns currently in motion" },
    { label: "Leads in flight", value: Intl.NumberFormat("en-US").format(summary.leadsInFlight), detail: "records queued for personalization" },
    { label: "Knowledge assets", value: Intl.NumberFormat("en-US").format(summary.generatedAssets), detail: "files, snippets, and images" },
    { label: "Generation pass rate", value: formatPercent(summary.approvalRate), detail: "approved after first validation run" }
  ];
}

async function loadDashboardState(): Promise<DashboardState> {
  const [analyticsRes, campaignsRes, leadsRes, assetsRes, jobsRes] = await Promise.all([
    getJsonOrFallback<AnalyticsSummary>("/analytics/dashboard", {
      activeCampaigns: 0,
      leadsInFlight: 0,
      generatedAssets: 0,
      approvalRate: 0
    }, {
      shouldUseFallback: (value) =>
        value.activeCampaigns === 0 && value.leadsInFlight === 0 && value.generatedAssets === 0 && value.approvalRate === 0
    }),
    getJsonOrFallback<ListResponse<CampaignRecord>>(
      "/campaigns",
      { items: fallbackCampaigns, nextOffset: null },
      {
        shouldUseFallback: (value) => value.items.length === 0
      }
    ),
    getJsonOrFallback<ListResponse<LeadRecord>>(
      "/leads",
      { items: fallbackLeads, nextOffset: null },
      {
        shouldUseFallback: (value) => value.items.length === 0
      }
    ),
    getJsonOrFallback<ListResponse<AssetRecord>>(
      "/assets",
      { items: fallbackAssets, nextOffset: null },
      {
        shouldUseFallback: (value) => value.items.length === 0
      }
    ),
    getJsonOrFallback<ListResponse<JobRecord>>(
      "/jobs",
      { items: fallbackJobs, nextOffset: null },
      {
        shouldUseFallback: (value) => value.items.length === 0
      }
    )
  ]);

  const liveSources = [analyticsRes, campaignsRes, leadsRes, assetsRes, jobsRes].filter((item) => item.source === "api").length;
  const origin = liveSources === 5 ? "live" : liveSources === 0 ? "fallback" : "mixed";
  const cards = analyticsRes.source === "api" ? buildCards(analyticsRes.data) : fallbackDashboardCards;
  const campaigns = campaignsRes.data.items.length > 0 ? campaignsRes.data.items : fallbackCampaigns;
  const leads = leadsRes.data.items.length > 0 ? leadsRes.data.items : fallbackLeads;
  const assets = assetsRes.data.items.length > 0 ? assetsRes.data.items : fallbackAssets;
  const jobs = jobsRes.data.items.length > 0 ? jobsRes.data.items : fallbackJobs;

  return {
    cards,
    campaigns: campaigns.slice(0, 4),
    leads: leads.slice(0, 4),
    assets: assets.slice(0, 4),
    jobs: jobs.slice(0, 4),
    origin,
    syncNote:
      origin === "live"
        ? "All dashboard panels are reading from live API data."
        : origin === "mixed"
          ? "Some panels are live and some are still falling back to local demo data."
          : "The API is still returning stubbed data, so the dashboard is using fallback demo records."
  };
}

const fallbackDashboardState: DashboardState = {
  cards: fallbackDashboardCards,
  campaigns: fallbackCampaigns.slice(0, 4),
  leads: fallbackLeads.slice(0, 4),
  assets: fallbackAssets.slice(0, 4),
  jobs: fallbackJobs.slice(0, 4),
  origin: "fallback",
  syncNote: "Fallback demo data keeps the dashboard useful until the backend endpoints are fully wired."
};

export default function HomePage() {
  const { data, error, refresh, source, status } = useMergedResource(loadDashboardState, fallbackDashboardState);

  return (
    <AppShell
      eyebrow="Overview"
      title="Campaign operations"
      description="Track active campaigns, pending work, and the next step for each stream."
    >
      <div className="header-actions" style={{ marginBottom: "1rem" }}>
        <button type="button" className="action-button secondary" onClick={() => void refresh()}>
          Refresh
        </button>
      </div>

      {error ? (
        <div className="inline-banner inline-banner-warn">
          <strong>Live fetch warning.</strong>
          <span>{error}</span>
        </div>
      ) : null}

      <div className="grid-4" style={{ marginTop: "1rem" }}>
        {data.cards.map((card) => (
          <article key={card.label} className="stat-card">
            <p className="micro-label">{card.label}</p>
            <p className="stat-value">{card.value}</p>
            <p>{card.detail}</p>
          </article>
        ))}
      </div>

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <SectionCard title="Campaign pulse" subtitle="Review the campaigns that need attention first.">
          <div className="mini-list">
            {data.campaigns.map((campaign) => (
              <div key={campaign.id} className="mini-item">
                <div className="item-row">
                  <strong>{campaign.name}</strong>
                  <span className="badge">{campaign.status}</span>
                </div>
                <span>{campaign.objective ?? campaign.audience ?? "No objective captured yet."}</span>
                <span>{campaign.targetMedia.length > 0 ? campaign.targetMedia.join(" · ") : "No media selected yet."}</span>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Fast paths" subtitle="Jump straight into the main product surfaces.">
          <div className="route-stack">
            <div className="route-card">
              <span className="route-path">/campaigns</span>
              <h3>Campaign workspace</h3>
              <p>Open the list, create a campaign, then jump into prompt editing.</p>
              <Link href="/campaigns" className="badge">
                Open campaigns
              </Link>
            </div>
            <div className="route-card">
              <span className="route-path">/knowledge-base</span>
              <h3>Knowledge base</h3>
              <p>Track uploaded assets, tags, and the grounding material used by generation.</p>
              <Link href="/knowledge-base" className="badge">
                Open knowledge base
              </Link>
            </div>
            <div className="route-card">
              <span className="route-path">/review</span>
              <h3>Review queue</h3>
              <p>Inspect validation rules, job retries, and approval status.</p>
              <Link href="/review" className="badge">
                Open review queue
              </Link>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <SectionCard title="Lead pulse" subtitle="Leads stay visible even when the API list route is still empty.">
          <div className="mini-list">
            {data.leads.map((lead) => (
              <div key={lead.id} className="mini-item">
                <div className="item-row">
                  <strong>
                    {lead.firstName} {lead.lastName}
                  </strong>
                  <span className="badge">{lead.status}</span>
                </div>
                <span>{(lead.company ?? textValue(lead.metadata.company)) || "Unknown company"} | {lead.title ?? "No title"}</span>
                <span>{(lead.region ?? textValue(lead.metadata.region)) || lead.email}</span>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Queue pulse" subtitle="Track generation and validation activity from the jobs route.">
          <div className="mini-list">
            {data.jobs.map((job) => (
              <div key={job.id} className="mini-item">
                <div className="item-row">
                  <strong>{job.jobType ?? "job"}</strong>
                  <span className={job.status === "failed" ? "status-warn" : "status-good"}>{job.status}</span>
                </div>
                <span>{job.message ?? `Job ${job.id} is ${job.status}.`}</span>
                <span>
                  {job.campaignId ? `Campaign: ${job.campaignId}` : "No campaign attached"} ·{" "}
                  {job.leadId ? `Lead: ${job.leadId}` : "No lead attached"}
                </span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <SectionCard title="Knowledge assets" subtitle="Keep the most important source material within reach.">
          <div className="mini-list">
            {data.assets.map((asset) => (
              <div key={asset.id} className="mini-item">
                <div className="item-row">
                  <strong>{asset.title}</strong>
                  <span className="badge">{asset.typeLabel ?? asset.assetType}</span>
                </div>
                <span>{(asset.summary ?? textValue(asset.metadata.tags)) || "No summary available."}</span>
                <span>{asset.outputMedia}</span>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Workflow note" subtitle="Why this slice matters.">
          <div className="bullet-list">
            <div className="bullet-item">
              <strong>Live data first</strong>
              <span>Open the workspace, choose a campaign, and move into prompt editing or review.</span>
            </div>
            <div className="bullet-item">
              <strong>Actionable refresh</strong>
              <span>Each route can re-sync without a full page reload, which makes API wiring easier to validate.</span>
            </div>
            <div className="bullet-item">
              <strong>Small surface area</strong>
              <span>The code stays inside the web app only, so the other agents can keep working without overlap.</span>
            </div>
          </div>
        </SectionCard>
      </div>
    </AppShell>
  );
}
