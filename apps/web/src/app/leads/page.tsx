"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { AppShell } from "../../components/app-shell";
import { SectionCard } from "../../components/section-card";
import { getJsonOrFallback, patchJson, postJson } from "../../lib/api";
import { useMergedResource } from "../../lib/use-merged-resource";
import { LeadRecord, fallbackLeads, mergeById } from "../../lib/web-data";

type LeadListResponse = {
  items: LeadRecord[];
  nextOffset: string | null;
};

type ImportDraft = {
  source: string;
  notes: string;
};

const defaultImportDraft: ImportDraft = {
  source: "csv",
  notes: "Lead import queued from the web surface."
};

function metadataText(value: unknown) {
  return typeof value === "string" ? value : "";
}

async function loadLeads(): Promise<LeadRecord[]> {
  const response = await getJsonOrFallback<LeadListResponse>(
    "/leads",
    { items: fallbackLeads, nextOffset: null },
    {
      shouldUseFallback: (value) => value.items.length === 0
    }
  );

  return response.data.items.length > 0 ? response.data.items : fallbackLeads;
}

export default function LeadsPage() {
  const { data: remoteLeads, error, refresh, source, status } = useMergedResource(loadLeads, fallbackLeads);
  const [localLeads, setLocalLeads] = useState<LeadRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>(fallbackLeads[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [notice, setNotice] = useState<string | null>(null);
  const [importDraft, setImportDraft] = useState<ImportDraft>(defaultImportDraft);
  const [importing, setImporting] = useState(false);

  const leads = useMemo(() => mergeById(localLeads, remoteLeads), [localLeads, remoteLeads]);
  const statuses = useMemo(() => Array.from(new Set(leads.map((lead) => lead.status))).sort(), [leads]);
  const filteredLeads = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return leads.filter((lead) => {
      const searchBlob = [
        lead.firstName,
        lead.lastName,
        lead.email,
        lead.company ?? metadataText(lead.metadata.company),
        lead.title,
        lead.region ?? metadataText(lead.metadata.region)
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesQuery = normalizedQuery.length === 0 || searchBlob.includes(normalizedQuery);
      const matchesStatus = statusFilter === "all" || lead.status === statusFilter;

      return matchesQuery && matchesStatus;
    });
  }, [leads, query, statusFilter]);

  const selectedLead = useMemo(() => {
    return leads.find((lead) => lead.id === selectedId) ?? filteredLeads[0] ?? leads[0] ?? null;
  }, [filteredLeads, leads, selectedId]);

  useEffect(() => {
    if (!selectedLead || selectedLead.id === selectedId) {
      return;
    }

    setSelectedId(selectedLead.id);
  }, [selectedId, selectedLead]);

  async function handleImport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setImporting(true);
    setNotice(null);

    try {
      const response = await postJson<{ jobId: string; status: string }>("/leads/import", {
        source: importDraft.source,
        notes: importDraft.notes
      });
      setNotice(`Import queued as job ${response.jobId}.`);
    } catch (importError) {
      setNotice(importError instanceof Error ? importError.message : "Lead import queued locally.");
    } finally {
      setImporting(false);
    }
  }

  async function handlePromoteLead() {
    if (!selectedLead) {
      return;
    }

    setNotice(null);

    try {
      const updated = await patchJson<LeadRecord>(`/leads/${selectedLead.id}`, {
        status: "qualified"
      });
      setLocalLeads((current) => [
        {
          ...selectedLead,
          ...updated,
          company: selectedLead.company ?? metadataText(selectedLead.metadata.company),
          region: selectedLead.region ?? metadataText(selectedLead.metadata.region),
          enrichment: selectedLead.enrichment ?? metadataText(selectedLead.metadata.enrichment)
        },
        ...current.filter((lead) => lead.id !== selectedLead.id)
      ]);
      setSelectedId(selectedLead.id);
      setNotice(`Lead ${selectedLead.firstName} ${selectedLead.lastName} promoted to qualified.`);
    } catch (promoteError) {
      setNotice(promoteError instanceof Error ? promoteError.message : "Lead promotion failed.");
    }
  }

  return (
    <AppShell
      eyebrow="Lead operations"
      title="Import, dedupe, and enrich lead records"
      description="Manage the working lead list, queue imports, and qualify contacts for outreach."
    >
      <div className="header-actions" style={{ marginBottom: "1rem" }}>
        <span className="badge">{leads.length} leads</span>
        <button type="button" className="action-button secondary" onClick={() => void refresh()}>
          Refresh
        </button>
      </div>

      {error ? (
        <div className="inline-banner inline-banner-warn">
          <strong>Lead fetch warning.</strong>
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? <div className="inline-banner inline-banner-info">{notice}</div> : null}

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <SectionCard title="Lead import" subtitle="Queue an import job and keep the list moving.">
          <form className="form-stack" onSubmit={handleImport}>
            <label className="field">
              <span>Source</span>
              <input value={importDraft.source} onChange={(event) => setImportDraft((current) => ({ ...current, source: event.target.value }))} />
            </label>
            <label className="field">
              <span>Notes</span>
              <textarea
                rows={4}
                value={importDraft.notes}
                onChange={(event) => setImportDraft((current) => ({ ...current, notes: event.target.value }))}
              />
            </label>
            <button type="submit" className="action-button" disabled={importing}>
              {importing ? "Queuing..." : "Queue import"}
            </button>
          </form>
        </SectionCard>

        <SectionCard title="Import checklist" subtitle="Use this as the operating checklist for new lead batches.">
          <div className="bullet-list">
            <div className="bullet-item">
              <strong>CSV validation</strong>
              <span>Check required columns, normalize headers, and preview row-level errors before import.</span>
            </div>
            <div className="bullet-item">
              <strong>Lead/account grouping</strong>
              <span>Create or merge accounts by company name and attach each imported lead.</span>
            </div>
            <div className="bullet-item">
              <strong>Async enrichment</strong>
              <span>Queue website crawl and summary generation after import, not inside the request cycle.</span>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <SectionCard title="Lead list" subtitle="Filter the list, then open the lead you want to work on.">
          <div className="toolbar">
            <label className="field">
              <span>Search</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name, company, or email" />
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
            {filteredLeads.map((lead) => {
              const isSelected = lead.id === selectedLead?.id;

              return (
                <button
                  key={lead.id}
                  type="button"
                  className={isSelected ? "route-card route-card-selected" : "route-card route-card-button"}
                  onClick={() => setSelectedId(lead.id)}
                >
                  <div className="item-row">
                    <strong>
                      {lead.firstName} {lead.lastName}
                    </strong>
                    <span className="badge">{lead.status}</span>
                  </div>
                  <p>{(lead.company ?? metadataText(lead.metadata.company)) || "Unknown company"}</p>
                  <p>
                    {lead.title ?? "No title"} · {(lead.region ?? metadataText(lead.metadata.region)) || "No region"}
                  </p>
                </button>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard title="Selected lead" subtitle="Inspect details and move the lead to the next stage.">
          {selectedLead ? (
            <div className="stack">
              <div className="status-strip status-strip-inline">
                <div>
                  <p className="micro-label">Lead details</p>
                  <strong>
                    {selectedLead.firstName} {selectedLead.lastName}
                  </strong>
                  <p>{selectedLead.email}</p>
                </div>
                <div className="header-actions">
                  <span className="badge">{selectedLead.status}</span>
                  <button type="button" className="action-button" onClick={() => void handlePromoteLead()}>
                    Mark qualified
                  </button>
                </div>
              </div>

              <div className="mini-list">
                <div className="mini-item">
                  <strong>Company</strong>
                  <span>{(selectedLead.company ?? metadataText(selectedLead.metadata.company)) || "Unknown company"}</span>
                </div>
                <div className="mini-item">
                  <strong>Role</strong>
                  <span>{selectedLead.title ?? "No role captured yet."}</span>
                </div>
                <div className="mini-item">
                  <strong>Region</strong>
                  <span>{(selectedLead.region ?? metadataText(selectedLead.metadata.region)) || "No region captured yet."}</span>
                </div>
                <div className="mini-item">
                  <strong>Enrichment</strong>
                  <span>{(selectedLead.enrichment ?? metadataText(selectedLead.metadata.enrichment)) || "No enrichment summary yet."}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="empty-state">
              <strong>No lead selected.</strong>
              <p>Pick a lead from the list to see enrichment details.</p>
            </div>
          )}
        </SectionCard>
      </div>
    </AppShell>
  );
}
