"use client";

import Link from "next/link";
import { use, useCallback, useMemo, useState } from "react";
import { AppShell } from "../../../components/app-shell";
import { SectionCard } from "../../../components/section-card";
import { getJsonOrFallback, postJson } from "../../../lib/api";
import { useMergedResource } from "../../../lib/use-merged-resource";
import { CampaignRecord, JobRecord, createFallbackCampaign, fallbackJobs } from "../../../lib/web-data";

type CampaignActivity = {
  id: string;
  name: string;
  medium: string;
  status: string;
  summary: string;
};

type ListResponse<T> = {
  items: T[];
  nextOffset: string | null;
};

type CampaignDetailState = {
  campaign: CampaignRecord;
  activities: CampaignActivity[];
  jobs: JobRecord[];
  origin: "live" | "mixed" | "fallback";
};

function createFallbackActivities(campaign: CampaignRecord): CampaignActivity[] {
  return [
    {
      id: `${campaign.id}-email`,
      name: "Email activity",
      medium: "email",
      status: "draft",
      summary: "Owns the prompt version, lead variables, and personalized copy for the outreach email."
    },
    {
      id: `${campaign.id}-landing`,
      name: "Landing page activity",
      medium: "webpage",
      status: "optional",
      summary: "Shares the same grounding but formats it for a conversion-focused landing page."
    },
    {
      id: `${campaign.id}-pdf`,
      name: "PDF activity",
      medium: "pdf",
      status: "optional",
      summary: "Builds an exportable asset for a longer-form deliverable."
    }
  ];
}

async function loadCampaignDetail(campaignId: string): Promise<CampaignDetailState> {
  const [campaignRes, activitiesRes, jobsRes] = await Promise.all([
    getJsonOrFallback<CampaignRecord>(`/campaigns/${campaignId}`, createFallbackCampaign(campaignId), {
      shouldUseFallback: (value) => value.name === "Placeholder campaign"
    }),
    getJsonOrFallback<ListResponse<CampaignActivity>>(
      `/campaigns/${campaignId}/activities`,
      { items: createFallbackActivities(createFallbackCampaign(campaignId)), nextOffset: null },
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

  const liveSources = [campaignRes, activitiesRes, jobsRes].filter((item) => item.source === "api").length;
  const origin = liveSources === 3 ? "live" : liveSources === 0 ? "fallback" : "mixed";
  const campaign = campaignRes.data;
  const activities = activitiesRes.data.items.length > 0 ? activitiesRes.data.items : createFallbackActivities(campaign);
  const jobs = jobsRes.data.items.length > 0 ? jobsRes.data.items : fallbackJobs;

  return {
    campaign,
    activities,
    jobs: jobs.slice(0, 4),
    origin
  };
}

export default function CampaignDetailPage({ params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = use(params);
  const fallbackDetail = useMemo(
    () => ({
      campaign: createFallbackCampaign(campaignId),
      activities: createFallbackActivities(createFallbackCampaign(campaignId)),
      jobs: fallbackJobs.slice(0, 4),
      origin: "fallback" as const
    }),
    [campaignId]
  );
  const { data, error, refresh, source, status } = useMergedResource(useCallback(() => loadCampaignDetail(campaignId), [campaignId]), fallbackDetail, [campaignId]);
  const [localJobs, setLocalJobs] = useState<JobRecord[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const jobs = useMemo(() => [...localJobs, ...data.jobs], [data.jobs, localJobs]);

  async function handleRetry(job: JobRecord) {
    setNotice(null);

    try {
      const response = await postJson<{ jobId: string; status: string }>(`/jobs/${job.id}/retry`);
      setLocalJobs((current) => [
        {
          id: response.jobId,
          status: response.status,
          jobType: job.jobType ?? "retry",
          campaignId: job.campaignId ?? campaignId,
          leadId: job.leadId ?? null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          message: "Retry queued from the campaign detail view."
        },
        ...current
      ]);
      setNotice(`Queued retry for ${job.id}.`);
    } catch (retryError) {
      setNotice(retryError instanceof Error ? retryError.message : "Retry failed.");
    }
  }

  return (
    <AppShell
      eyebrow="Campaign detail"
      title="Campaign workspace"
      description={`Review activity, prompt work, and jobs for campaign ${campaignId}.`}
    >
      <div className="header-actions" style={{ marginBottom: "1rem" }}>
        <button type="button" className="action-button secondary" onClick={() => void refresh()}>
          Refresh
        </button>
        <Link href={`/campaigns/${campaignId}/prompt`} className="badge">
          Open prompt
        </Link>
      </div>

      {error ? (
        <div className="inline-banner inline-banner-warn">
          <strong>Campaign detail warning.</strong>
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? <div className="inline-banner inline-banner-info">{notice}</div> : null}

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <SectionCard title="Campaign overview" subtitle="Core brief and delivery channels for this campaign.">
          <div className="mini-list">
            <div className="mini-item">
              <strong>{data.campaign.name}</strong>
              <span>{data.campaign.objective ?? "No objective captured yet."}</span>
            </div>
            <div className="mini-item">
              <strong>Status</strong>
              <span>{data.campaign.status}</span>
            </div>
            <div className="mini-item">
              <strong>Target media</strong>
              <span>{data.campaign.targetMedia.length > 0 ? data.campaign.targetMedia.join(" · ") : "No media selected."}</span>
            </div>
            <div className="mini-item">
              <strong>Metadata</strong>
              <span>{JSON.stringify(data.campaign.metadata, null, 2)}</span>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Quick actions" subtitle="Move directly into authoring or review.">
          <div className="route-stack">
            <div className="route-card">
              <span className="route-path">/campaigns/{campaignId}/prompt</span>
              <h3>Prompt editor</h3>
              <p>Draft messaging, shape the prompt, and queue a preview.</p>
              <Link href={`/campaigns/${campaignId}/prompt`} className="badge">
                Open prompt editor
              </Link>
            </div>
            <div className="route-card">
              <span className="route-path">/review</span>
              <h3>Review queue</h3>
              <p>Check validation results, retries, and approval status.</p>
              <Link href="/review" className="badge">
                Open review
              </Link>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <SectionCard title="Activity rail" subtitle="Each activity maps to an output medium and a prompt version.">
          <div className="bullet-list">
            {data.activities.map((activity) => (
              <div key={activity.id} className="bullet-item">
                <div className="item-row">
                  <strong>{activity.name}</strong>
                  <span className="badge">{activity.medium}</span>
                </div>
                <span>{activity.summary}</span>
                <span>{activity.status}</span>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Jobs" subtitle="Track generation work and retry jobs when needed.">
          <div className="mini-list">
            {jobs.map((job) => (
              <div key={job.id} className="mini-item">
                <div className="item-row">
                  <strong>{job.jobType ?? "job"}</strong>
                  <span className={job.status === "failed" ? "status-warn" : "status-good"}>{job.status}</span>
                </div>
                <span>{job.message ?? "No extra job message."}</span>
                <div className="item-row">
                  <span>{job.campaignId ?? campaignId}</span>
                  <button type="button" className="badge" onClick={() => void handleRetry(job)}>
                    Retry
                  </button>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    </AppShell>
  );
}
