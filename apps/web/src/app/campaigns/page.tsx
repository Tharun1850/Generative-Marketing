"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { AppShell } from "../../components/app-shell";
import { SectionCard } from "../../components/section-card";
import { postJson, getJsonOrFallback } from "../../lib/api";
import { useMergedResource } from "../../lib/use-merged-resource";
import { CampaignRecord, fallbackCampaigns, mergeById } from "../../lib/web-data";

type CampaignListResponse = {
  items: CampaignRecord[];
  nextOffset: string | null;
};

type CampaignDraft = {
  organizationId: string;
  name: string;
  objective: string;
  targetMedia: string;
};

const defaultDraft: CampaignDraft = {
  organizationId: "demo-org",
  name: "",
  objective: "",
  targetMedia: "email, webpage"
};

async function loadCampaigns(): Promise<CampaignRecord[]> {
  const response = await getJsonOrFallback<CampaignListResponse>(
    "/campaigns",
    { items: fallbackCampaigns, nextOffset: null },
    {
      shouldUseFallback: (value) => value.items.length === 0
    }
  );

  return response.data.items.length > 0 ? response.data.items : fallbackCampaigns;
}

function normalizeCampaign(record: CampaignRecord, draft: CampaignDraft): CampaignRecord {
  const targetMedia = draft.targetMedia
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  return {
    ...record,
    organizationId: record.organizationId || draft.organizationId,
    name: record.name || draft.name,
    objective: record.objective ?? (draft.objective.trim() || null),
    targetMedia: record.targetMedia.length > 0 ? record.targetMedia : targetMedia,
    metadata: {
      ...record.metadata,
      source: "web",
      objective: draft.objective,
      targetMedia
    }
  };
}

export default function CampaignsPage() {
  const { data: remoteCampaigns, error, refresh, source, status } = useMergedResource(loadCampaigns, fallbackCampaigns);
  const [localCampaigns, setLocalCampaigns] = useState<CampaignRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>(fallbackCampaigns[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [notice, setNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<CampaignDraft>(defaultDraft);

  const campaigns = useMemo(() => mergeById(localCampaigns, remoteCampaigns), [localCampaigns, remoteCampaigns]);
  const statuses = useMemo(() => Array.from(new Set(campaigns.map((campaign) => campaign.status))).sort(), [campaigns]);
  const filteredCampaigns = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return campaigns.filter((campaign) => {
      const matchesQuery =
        normalizedQuery.length === 0 ||
        [campaign.name, campaign.objective, campaign.audience, campaign.output, campaign.approvals]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery);
      const matchesStatus = statusFilter === "all" || campaign.status === statusFilter;

      return matchesQuery && matchesStatus;
    });
  }, [campaigns, query, statusFilter]);

  const selectedCampaign = useMemo(() => {
    return campaigns.find((campaign) => campaign.id === selectedId) ?? filteredCampaigns[0] ?? campaigns[0] ?? null;
  }, [campaigns, filteredCampaigns, selectedId]);

  useEffect(() => {
    if (!selectedCampaign || selectedCampaign.id === selectedId) {
      return;
    }

    setSelectedId(selectedCampaign.id);
  }, [selectedCampaign, selectedId]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setNotice(null);

    const payload = {
      organizationId: draft.organizationId.trim() || "demo-org",
      ownerUserId: null,
      name: draft.name.trim(),
      objective: draft.objective.trim() || null,
      targetMedia: draft.targetMedia
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      metadata: {
        source: "web"
      }
    };

    try {
      const created = await postJson<CampaignRecord>("/campaigns", payload);
      const hydrated = normalizeCampaign(created, draft);
      setLocalCampaigns((current) => [hydrated, ...current]);
      setSelectedId(hydrated.id);
      setDraft(defaultDraft);
      setNotice(`Created ${hydrated.name}. The new campaign is now selected.`);
    } catch (createError) {
      const fallbackCampaign: CampaignRecord = {
        id: globalThis.crypto?.randomUUID?.() ?? `campaign-${Date.now()}`,
        organizationId: payload.organizationId,
        ownerUserId: null,
        name: payload.name,
        objective: payload.objective,
        status: "draft",
        targetMedia: payload.targetMedia,
        metadata: payload.metadata,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      setLocalCampaigns((current) => [fallbackCampaign, ...current]);
      setSelectedId(fallbackCampaign.id);
      setNotice(createError instanceof Error ? createError.message : "Campaign created locally because the API call failed.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <AppShell
      eyebrow="Campaigns"
      title="Create and manage campaigns"
      description="Set up campaigns, pick a working brief, and move into content creation."
    >
      <div className="header-actions" style={{ marginBottom: "1rem" }}>
        <span className="badge">{campaigns.length} campaigns</span>
        <button type="button" className="action-button secondary" onClick={() => void refresh()}>
          Refresh
        </button>
      </div>

      {error ? (
        <div className="inline-banner inline-banner-warn">
          <strong>Campaign fetch warning.</strong>
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? <div className="inline-banner inline-banner-info">{notice}</div> : null}

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <SectionCard title="Campaign list" subtitle="Search, filter, and select a working campaign.">
          <div className="toolbar">
            <label className="field">
              <span>Search</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name, objective, or media" />
            </label>
            <label className="field">
              <span>Status</span>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="all">All statuses</option>
                {statuses.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="route-stack" style={{ marginTop: "1rem" }}>
            {filteredCampaigns.map((campaign) => {
              const isSelected = campaign.id === selectedCampaign?.id;

              return (
                <button
                  key={campaign.id}
                  type="button"
                  className={isSelected ? "route-card route-card-selected" : "route-card route-card-button"}
                  onClick={() => setSelectedId(campaign.id)}
                >
                  <div className="item-row">
                    <strong>{campaign.name}</strong>
                    <span className="badge">{campaign.status}</span>
                  </div>
                  <p>{campaign.objective ?? campaign.audience ?? "No objective yet."}</p>
                  <p>{campaign.targetMedia.length > 0 ? campaign.targetMedia.join(" · ") : "No media selected."}</p>
                </button>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard title="Create campaign" subtitle="Add a campaign without leaving the list view.">
          <form className="form-stack" onSubmit={handleCreate}>
            <label className="field">
              <span>Organization ID</span>
              <input value={draft.organizationId} onChange={(event) => setDraft((current) => ({ ...current, organizationId: event.target.value }))} />
            </label>
            <label className="field">
              <span>Name</span>
              <input value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} placeholder="Cloud Security Summit 2026" required />
            </label>
            <label className="field">
              <span>Objective</span>
              <textarea
                rows={4}
                value={draft.objective}
                onChange={(event) => setDraft((current) => ({ ...current, objective: event.target.value }))}
                placeholder="Drive signups from CISOs in upper-mid-market SaaS."
              />
            </label>
            <label className="field">
              <span>Target media</span>
              <input
                value={draft.targetMedia}
                onChange={(event) => setDraft((current) => ({ ...current, targetMedia: event.target.value }))}
                placeholder="email, webpage, pdf"
              />
            </label>
            <button type="submit" className="action-button" disabled={creating}>
              {creating ? "Creating..." : "Create campaign"}
            </button>
          </form>
        </SectionCard>
      </div>

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <SectionCard title="Working campaign" subtitle="The selected record is what the prompt editor and review flow will hang off.">
          {selectedCampaign ? (
            <div className="stack">
              <div className="status-strip status-strip-inline">
                <div>
                  <p className="micro-label">Selected</p>
                  <strong>{selectedCampaign.name}</strong>
                  <p>{selectedCampaign.objective ?? selectedCampaign.audience ?? "No objective captured yet."}</p>
                </div>
                <div className="header-actions">
                  <span className="badge">{selectedCampaign.status}</span>
                  <Link href={`/campaigns/${selectedCampaign.id}/prompt`} className="badge">
                    Prompt editor
                  </Link>
                </div>
              </div>

              <div className="mini-list">
                <div className="mini-item">
                  <strong>Target media</strong>
                  <span>{selectedCampaign.targetMedia.length > 0 ? selectedCampaign.targetMedia.join(" · ") : "Not set yet."}</span>
                </div>
                <div className="mini-item">
                  <strong>Metadata</strong>
                  <span>{JSON.stringify(selectedCampaign.metadata, null, 2)}</span>
                </div>
                <div className="mini-item">
                  <strong>Next step</strong>
                  <span>Open the detail page, then move into prompt versioning and preview generation.</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="empty-state">
              <strong>No campaign selected.</strong>
              <p>Pick a campaign from the list or create a new one.</p>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Detail route" subtitle="The detail page stays in the loop with the active campaign ID.">
          {selectedCampaign ? (
            <div className="route-stack">
              <div className="route-card">
                <span className="route-path">/campaigns/{selectedCampaign.id}</span>
                <h3>Open campaign detail</h3>
                <p>Use the detail route for activity rails, jobs, and campaign-level context.</p>
                <Link href={`/campaigns/${selectedCampaign.id}`} className="badge">
                  View detail
                </Link>
              </div>
              <div className="route-card">
                <span className="route-path">/campaigns/{selectedCampaign.id}/prompt</span>
                <h3>Open prompt editor</h3>
                <p>Go straight to versioned prompt authoring for the selected campaign.</p>
                <Link href={`/campaigns/${selectedCampaign.id}/prompt`} className="badge">
                  Edit prompt
                </Link>
              </div>
            </div>
          ) : (
            <div className="empty-state">
              <strong>No route selected.</strong>
              <p>Create or select a campaign to unlock the detail routes.</p>
            </div>
          )}
        </SectionCard>
      </div>
    </AppShell>
  );
}
