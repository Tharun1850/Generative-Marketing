"use client";

import Link from "next/link";
import { FormEvent, use, useEffect, useMemo, useState } from "react";
import { AppShell } from "../../../../components/app-shell";
import { SectionCard } from "../../../../components/section-card";
import { getJsonOrFallback, postJson } from "../../../../lib/api";
import { useMergedResource } from "../../../../lib/use-merged-resource";
import { createFallbackCampaign, createFallbackPromptSnapshot, PromptSnapshot } from "../../../../lib/web-data";

type PromptTemplateResponse = {
  activityId: string;
  currentVersionId: string | null;
  message: string;
};

type PreviewResponse = {
  promptTemplateId: string;
  status: string;
  message: string;
};

type PromptDraft = {
  audience: string;
  subject: string;
  tone: string;
  cta: string;
  grounding: string;
  promptBody: string;
  leadFirstName: string;
  leadCompany: string;
};

function buildPreviewCopy(draft: PromptDraft) {
  return [
    `Subject: ${draft.subject || "A faster way to personalize outbound"}`,
    "",
    `Audience: ${draft.audience || "Decision makers who need a clear reason to act."}`,
    `Tone: ${draft.tone || "clear, confident, and practical"}`,
    `Lead: ${draft.leadFirstName || "Ava"} at ${draft.leadCompany || "Northstar Cloud"}`,
    "",
    draft.promptBody || "The prompt body will appear here once the editor is populated.",
    "",
    `CTA: ${draft.cta || "Book a conversation"}`,
    `Grounding: ${draft.grounding || "Cite the strongest product proof points and brand assets."}`
  ].join("\n");
}

async function loadPromptSnapshot(activityId: string): Promise<PromptSnapshot> {
  const fallback = createFallbackPromptSnapshot(activityId, `prompt-${activityId}`);
  const response = await getJsonOrFallback<PromptTemplateResponse>(`/prompt-templates/activities/${activityId}`, {
    activityId,
    currentVersionId: fallback.currentVersionId,
    message: fallback.message
  }, {
    shouldUseFallback: (value) => !value.currentVersionId || value.message.toLowerCase().includes("todo")
  });

  if (response.source === "api") {
    return {
      activityId: response.data.activityId,
      promptTemplateId: `prompt-${activityId}`,
      currentVersionId: response.data.currentVersionId,
      message: response.data.message,
      previewStatus: "ready",
      previewText: fallback.previewText
    };
  }

  return fallback;
}

export default function PromptEditorPage({ params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = use(params);
  const fallbackSnapshot = useMemo(() => createFallbackPromptSnapshot(campaignId, `prompt-${campaignId}`), [campaignId]);
  const { data: snapshot, error, refresh, source, status } = useMergedResource(
    useMemo(() => () => loadPromptSnapshot(campaignId), [campaignId]),
    fallbackSnapshot,
    [campaignId]
  );
  const [promptTemplateId, setPromptTemplateId] = useState(snapshot.promptTemplateId);
  const [previewState, setPreviewState] = useState<{ status: string; message: string }>({
    status: snapshot.previewStatus,
    message: snapshot.message
  });
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [draft, setDraft] = useState<PromptDraft>({
    audience: createFallbackCampaign(campaignId).audience ?? createFallbackCampaign(campaignId).objective ?? "",
    subject: "A better way to turn campaign briefs into personalized outreach",
    tone: "clear, confident, and helpful",
    cta: "Book a 15-minute demo",
    grounding: "Use brand assets, proof points, and campaign objectives to justify every claim.",
    promptBody:
      "You are writing a concise outbound email. Personalize the intro, keep the message grounded in the campaign brief, and end with one clear call to action.",
    leadFirstName: "Ava",
    leadCompany: "Northstar Cloud"
  });

  useEffect(() => {
    setPromptTemplateId(snapshot.promptTemplateId);
    setPreviewState({
      status: snapshot.previewStatus,
      message: snapshot.message
    });
  }, [snapshot.message, snapshot.previewStatus, snapshot.promptTemplateId]);

  async function handleCreateTemplate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setNotice(null);

    try {
      const response = await postJson<{ id: string; activityId: string; message: string }>(`/prompt-templates/activities/${campaignId}`, {
        activityId: campaignId
      });
      setPromptTemplateId(response.id);
      setNotice(`Prompt template root created for ${response.activityId}.`);
    } catch (createError) {
      setPromptTemplateId(`prompt-${campaignId}`);
      setNotice(createError instanceof Error ? createError.message : "Prompt template created locally.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPreviewing(true);
    setNotice(null);

    try {
      const response = await postJson<PreviewResponse>(`/prompt-templates/${promptTemplateId}/preview`, {
        campaignId,
        previewLead: `${draft.leadFirstName} ${draft.leadCompany}`
      });
      setPreviewState({
        status: response.status,
        message: response.message
      });
      setNotice(`Preview queued for template ${response.promptTemplateId}.`);
    } catch (previewError) {
      setPreviewState({
        status: "queued locally",
        message: "The backend preview endpoint was unavailable, so the editor kept the draft locally."
      });
      setNotice(previewError instanceof Error ? previewError.message : "Preview queued locally.");
    } finally {
      setPreviewing(false);
    }
  }

  const previewCopy = useMemo(() => buildPreviewCopy(draft), [draft]);

  return (
    <AppShell
      eyebrow="Prompt"
      title="Edit prompt and preview"
      description={`Draft the message frame for campaign ${campaignId} and queue a preview when ready.`}
    >
      <div className="header-actions" style={{ marginBottom: "1rem" }}>
        <span className="badge">{promptTemplateId}</span>
        <button type="button" className="action-button secondary" onClick={() => void refresh()}>
          Refresh
        </button>
        <Link href={`/campaigns/${campaignId}`} className="badge">
          Back to campaign
        </Link>
      </div>

      {error ? (
        <div className="inline-banner inline-banner-warn">
          <strong>Template fetch warning.</strong>
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? <div className="inline-banner inline-banner-info">{notice}</div> : null}

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <SectionCard title="Editor controls" subtitle="Shape the message, tone, and grounding before previewing output.">
          <form className="form-stack" onSubmit={handleCreateTemplate}>
            <label className="field">
              <span>Audience</span>
              <input value={draft.audience} onChange={(event) => setDraft((current) => ({ ...current, audience: event.target.value }))} />
            </label>
            <label className="field">
              <span>Subject</span>
              <input value={draft.subject} onChange={(event) => setDraft((current) => ({ ...current, subject: event.target.value }))} />
            </label>
            <label className="field">
              <span>Tone</span>
              <input value={draft.tone} onChange={(event) => setDraft((current) => ({ ...current, tone: event.target.value }))} />
            </label>
            <label className="field">
              <span>CTA</span>
              <input value={draft.cta} onChange={(event) => setDraft((current) => ({ ...current, cta: event.target.value }))} />
            </label>
            <label className="field">
              <span>Grounding notes</span>
              <textarea rows={4} value={draft.grounding} onChange={(event) => setDraft((current) => ({ ...current, grounding: event.target.value }))} />
            </label>
            <label className="field">
              <span>Prompt body</span>
              <textarea
                rows={6}
                value={draft.promptBody}
                onChange={(event) => setDraft((current) => ({ ...current, promptBody: event.target.value }))}
              />
            </label>
            <div className="grid-2">
              <label className="field">
                <span>Lead first name</span>
                <input value={draft.leadFirstName} onChange={(event) => setDraft((current) => ({ ...current, leadFirstName: event.target.value }))} />
              </label>
              <label className="field">
                <span>Lead company</span>
                <input value={draft.leadCompany} onChange={(event) => setDraft((current) => ({ ...current, leadCompany: event.target.value }))} />
              </label>
            </div>
            <div className="button-row">
              <button type="submit" className="action-button" disabled={saving}>
                {saving ? "Creating..." : "Create template root"}
              </button>
              <button type="button" className="action-button secondary" onClick={() => void setDraft((current) => ({ ...current }))}>
                Keep draft local
              </button>
            </div>
          </form>
        </SectionCard>

        <SectionCard title="Snapshot" subtitle="Current template record and version reference.">
          <div className="mini-list">
            <div className="mini-item">
              <strong>Activity ID</strong>
              <span>{snapshot.activityId}</span>
            </div>
            <div className="mini-item">
              <strong>Template ID</strong>
              <span>{promptTemplateId}</span>
            </div>
            <div className="mini-item">
              <strong>Current version</strong>
              <span>{snapshot.currentVersionId ?? "Not versioned yet"}</span>
            </div>
            <div className="mini-item">
              <strong>Backend message</strong>
              <span>{snapshot.message}</span>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <SectionCard title="Preview request" subtitle="Queue a preview with the current template ID and the local draft context.">
          <form className="form-stack" onSubmit={handlePreview}>
            <label className="field">
              <span>Prompt template ID</span>
              <input value={promptTemplateId} onChange={(event) => setPromptTemplateId(event.target.value)} />
            </label>
            <div className="button-row">
              <button type="submit" className="action-button" disabled={previewing}>
                {previewing ? "Queuing..." : "Queue preview"}
              </button>
              <Link href="/review" className="badge">
                Open review queue
              </Link>
            </div>
          </form>
          <div className="mini-list" style={{ marginTop: "1rem" }}>
            <div className="mini-item">
              <strong>Preview status</strong>
              <span>{previewState.status}</span>
            </div>
            <div className="mini-item">
              <strong>Preview message</strong>
              <span>{previewState.message}</span>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Rendered preview" subtitle="The draft renders locally so the editor feels alive even before the worker finishes.">
          <pre className="preview-panel">{previewCopy}</pre>
        </SectionCard>
      </div>
    </AppShell>
  );
}
