"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { AppShell } from "../../components/app-shell";
import { SectionCard } from "../../components/section-card";
import { getJsonOrFallback, postJson } from "../../lib/api";
import { useMergedResource } from "../../lib/use-merged-resource";
import { fallbackJobs, fallbackReviews, fallbackValidationRules, JobRecord, ReviewRecord, ValidationRule, mergeById } from "../../lib/web-data";

type ListResponse<T> = {
  items: T[];
  nextOffset: string | null;
};

type ReviewState = {
  jobs: JobRecord[];
  rules: ValidationRule[];
  origin: "live" | "mixed" | "fallback";
};

async function loadReviewState(): Promise<ReviewState> {
  const [jobsRes, rulesRes] = await Promise.all([
    getJsonOrFallback<ListResponse<JobRecord>>(
      "/jobs",
      { items: fallbackJobs, nextOffset: null },
      {
        shouldUseFallback: (value) => value.items.length === 0
      }
    ),
    getJsonOrFallback<ListResponse<ValidationRule>>(
      "/validation/rules",
      { items: fallbackValidationRules, nextOffset: null },
      {
        shouldUseFallback: (value) => value.items.length === 0
      }
    )
  ]);

  const liveSources = [jobsRes, rulesRes].filter((item) => item.source === "api").length;
  const origin = liveSources === 2 ? "live" : liveSources === 0 ? "fallback" : "mixed";

  return {
    jobs: jobsRes.data.items.length > 0 ? jobsRes.data.items : fallbackJobs,
    rules: rulesRes.data.items.length > 0 ? rulesRes.data.items : fallbackValidationRules,
    origin
  };
}

export default function ReviewPage() {
  const { data, error, refresh, source, status } = useMergedResource(loadReviewState, {
    jobs: fallbackJobs,
    rules: fallbackValidationRules,
    origin: "fallback"
  });
  const [localJobs, setLocalJobs] = useState<JobRecord[]>([]);
  const [selectedReviewId, setSelectedReviewId] = useState<string>(fallbackReviews[0]?.id ?? "");
  const [generatedContentId, setGeneratedContentId] = useState("generated-content-001");
  const [notice, setNotice] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);
  const reviewQueue = fallbackReviews;

  const jobs = useMemo(() => mergeById(localJobs, data.jobs), [data.jobs, localJobs]);
  const selectedReview = useMemo(
    () => reviewQueue.find((item) => item.id === selectedReviewId) ?? reviewQueue[0] ?? null,
    [reviewQueue, selectedReviewId]
  );

  useEffect(() => {
    if (!selectedReview || selectedReview.id === selectedReviewId) {
      return;
    }

    setSelectedReviewId(selectedReview.id);
  }, [selectedReview, selectedReviewId]);

  async function handleValidate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidating(true);
    setNotice(null);

    try {
      const response = await postJson<{ generatedContentId: string; status: string }>(
        `/validation/generated-content/${generatedContentId}`,
        {}
      );
      setNotice(`Validation queued for ${response.generatedContentId}.`);
    } catch (validateError) {
      setNotice(validateError instanceof Error ? validateError.message : "Validation queued locally.");
    } finally {
      setValidating(false);
    }
  }

  async function handleRetry(job: JobRecord) {
    setNotice(null);

    try {
      const response = await postJson<{ jobId: string; status: string }>(`/jobs/${job.id}/retry`);
      setLocalJobs((current) => [
        {
          id: response.jobId,
          status: response.status,
          jobType: job.jobType ?? "retry",
          campaignId: job.campaignId ?? null,
          leadId: job.leadId ?? null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          message: "Retry queued from the review queue."
        },
        ...current
      ]);
      setNotice(`Retry queued for ${job.id}.`);
    } catch (retryError) {
      setNotice(retryError instanceof Error ? retryError.message : "Retry failed.");
    }
  }

  return (
    <AppShell
      eyebrow="Review"
      title="Review and validate output"
      description="A focused approval surface for queued drafts, validation signals, and retries."
    >
      <div className="header-actions" style={{ marginBottom: "1rem" }}>
        <button type="button" className="action-button secondary" onClick={() => void refresh()}>
          Refresh
        </button>
      </div>

      {error ? (
        <div className="inline-banner inline-banner-warn">
          <strong>Review fetch warning.</strong>
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? <div className="inline-banner inline-banner-info">{notice}</div> : null}

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <SectionCard title="Queue validation" subtitle="Run validation on a draft before approving it.">
          <form className="form-stack" onSubmit={handleValidate}>
            <label className="field">
              <span>Generated content ID</span>
              <input value={generatedContentId} onChange={(event) => setGeneratedContentId(event.target.value)} />
            </label>
            <button type="submit" className="action-button" disabled={validating}>
              {validating ? "Queuing..." : "Queue validation"}
            </button>
          </form>
        </SectionCard>

        <SectionCard title="Validation rules" subtitle="Use these checks to keep content safe and reviewable.">
          <div className="bullet-list">
            {data.rules.map((rule) => (
              <div key={rule.id} className="bullet-item">
                <div className="item-row">
                  <strong>{rule.name}</strong>
                  <span className="badge">{rule.severity}</span>
                </div>
                <span>{rule.description}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <SectionCard title="Review queue" subtitle="Open the drafts that need action first.">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Lead</th>
                  <th>Campaign</th>
                  <th>Medium</th>
                  <th>Validation score</th>
                  <th>Next action</th>
                </tr>
              </thead>
              <tbody>
                {reviewQueue.map((item) => (
                  <tr key={item.id} onClick={() => setSelectedReviewId(item.id)} style={{ cursor: "pointer" }}>
                    <td>{item.lead}</td>
                    <td>{item.campaign}</td>
                    <td>{item.medium}</td>
                    <td className={item.score >= 0.8 ? "status-good" : "status-warn"}>{item.score.toFixed(2)}</td>
                    <td>{item.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Selected row" subtitle="This panel helps reviewers understand why a draft needs attention.">
          {selectedReview ? (
            <div className="stack">
              <div className="status-strip status-strip-inline">
                <div>
                  <p className="micro-label">Review item</p>
                  <strong>{selectedReview.lead}</strong>
                  <p>{selectedReview.campaign}</p>
                </div>
                <div className="header-actions">
                  <span className={selectedReview.score >= 0.8 ? "badge" : "badge badge-warn"}>{selectedReview.score.toFixed(2)}</span>
                </div>
              </div>

              <div className="mini-list">
                <div className="mini-item">
                  <strong>Medium</strong>
                  <span>{selectedReview.medium}</span>
                </div>
                <div className="mini-item">
                  <strong>Status</strong>
                  <span>{selectedReview.status}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="empty-state">
              <strong>No review row selected.</strong>
              <p>Pick a review item to see the details that drive approval.</p>
            </div>
          )}
        </SectionCard>
      </div>

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <SectionCard title="Jobs" subtitle="Retry failed work without leaving the review surface.">
          <div className="mini-list">
            {jobs.map((job) => (
              <div key={job.id} className="mini-item">
                <div className="item-row">
                  <strong>{job.jobType ?? "job"}</strong>
                  <span className={job.status === "failed" ? "status-warn" : "status-good"}>{job.status}</span>
                </div>
                <span>{job.message ?? "No extra job message."}</span>
                <button type="button" className="badge" onClick={() => void handleRetry(job)}>
                  Retry
                </button>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Approval lens" subtitle="The review step is where generation becomes shippable.">
          <div className="bullet-list">
            <div className="bullet-item">
              <strong>Approve or export</strong>
              <span>Reviewers need a quick read on whether the content can ship as-is.</span>
            </div>
            <div className="bullet-item">
              <strong>Validation findings</strong>
              <span>CTA clarity, placeholders, tone, and citations should be visible at a glance.</span>
            </div>
            <div className="bullet-item">
              <strong>Retry path</strong>
              <span>When the job is off, the UI should let the reviewer kick off a new attempt immediately.</span>
            </div>
          </div>
        </SectionCard>
      </div>
    </AppShell>
  );
}
