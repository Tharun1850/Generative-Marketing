"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { AppShell } from "../../components/app-shell";
import { SectionCard } from "../../components/section-card";
import { getJsonOrFallback, postJson } from "../../lib/api";
import { useMergedResource } from "../../lib/use-merged-resource";
import { AssetRecord, fallbackAssets, mergeById } from "../../lib/web-data";

type AssetListResponse = {
  items: AssetRecord[];
  nextOffset: string | null;
};

type AssetDraft = {
  title: string;
  assetType: string;
  outputMedia: string;
  sourceUrl: string;
};

const defaultAssetDraft: AssetDraft = {
  title: "",
  assetType: "document",
  outputMedia: "email",
  sourceUrl: ""
};

async function loadAssets(): Promise<AssetRecord[]> {
  const response = await getJsonOrFallback<AssetListResponse>(
    "/assets",
    { items: fallbackAssets, nextOffset: null },
    {
      shouldUseFallback: (value) => value.items.length === 0
    }
  );

  return response.data.items.length > 0 ? response.data.items : fallbackAssets;
}

function hydrateAsset(record: AssetRecord, draft: AssetDraft): AssetRecord {
  const tags = (record.tags ?? []).length > 0 ? record.tags ?? [] : draft.title ? [draft.title.split(" ")[0].toLowerCase()] : [];

  return {
    ...record,
    title: record.title || draft.title,
    assetType: record.assetType || draft.assetType,
    outputMedia: record.outputMedia || draft.outputMedia,
    sourceUrl: record.sourceUrl || (draft.sourceUrl.trim() ? draft.sourceUrl.trim() : null),
    typeLabel: record.typeLabel ?? draft.assetType,
    tags,
    summary: record.summary ?? tags.join(", "),
    metadata: {
      ...record.metadata,
      tags,
      sourceUrl: draft.sourceUrl
    }
  };
}

export default function KnowledgeBasePage() {
  const { data: remoteAssets, error, refresh, source, status } = useMergedResource(loadAssets, fallbackAssets);
  const [localAssets, setLocalAssets] = useState<AssetRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>(fallbackAssets[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [tagDraft, setTagDraft] = useState("");
  const [assetDraft, setAssetDraft] = useState<AssetDraft>(defaultAssetDraft);

  const assets = useMemo(() => mergeById(localAssets, remoteAssets), [localAssets, remoteAssets]);
  const filteredAssets = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return assets.filter((asset) => {
      const tags = asset.tags ?? asset.metadata.tags ?? [];
      const tagText = Array.isArray(tags) ? tags.join(" ") : String(tags);
      const searchable = [asset.title, asset.assetType, asset.outputMedia, asset.typeLabel, tagText]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return normalizedQuery.length === 0 || searchable.includes(normalizedQuery);
    });
  }, [assets, query]);

  const selectedAsset = useMemo(() => {
    return assets.find((asset) => asset.id === selectedId) ?? filteredAssets[0] ?? assets[0] ?? null;
  }, [assets, filteredAssets, selectedId]);

  useEffect(() => {
    if (!selectedAsset || selectedAsset.id === selectedId) {
      return;
    }

    setSelectedId(selectedAsset.id);
  }, [selectedAsset, selectedId]);

  async function handleCreateAsset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setNotice(null);

    const payload = {
      organizationId: "demo-org",
      campaignId: null,
      assetType: assetDraft.assetType,
      outputMedia: assetDraft.outputMedia,
      title: assetDraft.title,
      sourceUrl: assetDraft.sourceUrl.trim() || null,
      storageKey: null,
      mimeType: null,
      checksum: null,
      metadata: {
        source: "web",
        title: assetDraft.title
      }
    };

    try {
      const created = await postJson<AssetRecord>("/assets", payload);
      const hydrated = hydrateAsset(created, assetDraft);
      setLocalAssets((current) => [hydrated, ...current]);
      setSelectedId(hydrated.id);
      setAssetDraft(defaultAssetDraft);
      setNotice(`Created ${hydrated.title}.`);
    } catch (createError) {
      const fallbackAsset: AssetRecord = {
        id: globalThis.crypto?.randomUUID?.() ?? `asset-${Date.now()}`,
        organizationId: payload.organizationId,
        campaignId: null,
        assetType: payload.assetType,
        outputMedia: payload.outputMedia,
        title: payload.title,
        sourceUrl: payload.sourceUrl,
        storageKey: null,
        mimeType: null,
        checksum: null,
        metadata: payload.metadata,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tags: [],
        typeLabel: payload.assetType,
        summary: "Created locally because the asset endpoint was unavailable."
      };

      setLocalAssets((current) => [fallbackAsset, ...current]);
      setSelectedId(fallbackAsset.id);
      setNotice(createError instanceof Error ? createError.message : "Asset created locally.");
    } finally {
      setCreating(false);
    }
  }

  async function handleAttachTags() {
    if (!selectedAsset) {
      return;
    }

    const tags = tagDraft
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    if (tags.length === 0) {
      setNotice("Add at least one tag before attaching.");
      return;
    }

    setNotice(null);

    try {
      await postJson<{ attached: boolean }>(`/assets/${selectedAsset.id}/tags`, { tags });
      setLocalAssets((current) =>
        current.map((asset) =>
          asset.id === selectedAsset.id
            ? {
                ...asset,
                tags,
                summary: tags.join(", "),
                metadata: {
                  ...asset.metadata,
                  tags
                }
              }
            : asset
        )
      );
      setTagDraft("");
      setNotice(`Attached ${tags.join(", ")} to ${selectedAsset.title}.`);
    } catch (tagError) {
      setNotice(tagError instanceof Error ? tagError.message : "Tag attachment failed.");
    }
  }

  return (
    <AppShell
      eyebrow="Grounding layer"
      title="Knowledge base and asset retrieval"
      description="Organize source material, tag reusable assets, and keep the knowledge base ready for generation."
    >
      <div className="header-actions" style={{ marginBottom: "1rem" }}>
        <span className="badge">{assets.length} assets</span>
        <button type="button" className="action-button secondary" onClick={() => void refresh()}>
          Refresh
        </button>
      </div>

      {error ? (
        <div className="inline-banner inline-banner-warn">
          <strong>Asset fetch warning.</strong>
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? <div className="inline-banner inline-banner-info">{notice}</div> : null}

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <SectionCard title="Create asset" subtitle="Add a new source asset to the knowledge base.">
          <form className="form-stack" onSubmit={handleCreateAsset}>
            <label className="field">
              <span>Title</span>
              <input value={assetDraft.title} onChange={(event) => setAssetDraft((current) => ({ ...current, title: event.target.value }))} placeholder="2026 platform overview.pdf" />
            </label>
            <div className="grid-2">
              <label className="field">
                <span>Asset type</span>
                <select value={assetDraft.assetType} onChange={(event) => setAssetDraft((current) => ({ ...current, assetType: event.target.value }))}>
                  <option value="document">Document</option>
                  <option value="snippet">Snippet</option>
                  <option value="image">Image</option>
                </select>
              </label>
              <label className="field">
                <span>Output media</span>
                <select value={assetDraft.outputMedia} onChange={(event) => setAssetDraft((current) => ({ ...current, outputMedia: event.target.value }))}>
                  <option value="email">Email</option>
                  <option value="webpage">Webpage</option>
                  <option value="pdf">PDF</option>
                </select>
              </label>
            </div>
            <label className="field">
              <span>Source URL</span>
              <input value={assetDraft.sourceUrl} onChange={(event) => setAssetDraft((current) => ({ ...current, sourceUrl: event.target.value }))} placeholder="https://example.com/brand-guide" />
            </label>
            <button type="submit" className="action-button" disabled={creating}>
              {creating ? "Creating..." : "Create asset"}
            </button>
          </form>
        </SectionCard>

        <SectionCard title="Asset types" subtitle="Keep a balanced library across documents, snippets, and images.">
          <div className="bullet-list">
            <div className="bullet-item">
              <strong>Files</strong>
              <span>PDFs and docs get extracted, chunked, embedded, and cited.</span>
            </div>
            <div className="bullet-item">
              <strong>Snippets</strong>
              <span>Fast path for brand messaging, proof points, and persona notes.</span>
            </div>
            <div className="bullet-item">
              <strong>Images</strong>
              <span>Optional output-template slots for email and landing-page layouts.</span>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <SectionCard title="Asset inventory" subtitle="Search across titles, tags, and output media, then choose the record to tag.">
          <label className="field">
            <span>Search</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search assets or tags" />
          </label>

          <div className="route-stack" style={{ marginTop: "1rem" }}>
            {filteredAssets.map((asset) => {
              const isSelected = asset.id === selectedAsset?.id;
              const tags = asset.tags ?? asset.metadata.tags ?? [];

              return (
                <button
                  key={asset.id}
                  type="button"
                  className={isSelected ? "route-card route-card-selected" : "route-card route-card-button"}
                  onClick={() => setSelectedId(asset.id)}
                >
                  <div className="item-row">
                    <strong>{asset.title}</strong>
                    <span className="badge">{asset.typeLabel ?? asset.assetType}</span>
                  </div>
                  <p>{asset.summary ?? "No summary available yet."}</p>
                  <p>{Array.isArray(tags) ? tags.join(" · ") : String(tags)}</p>
                </button>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard title="Selected asset" subtitle="Attach tags so the prompt editor can use them for grounding.">
          {selectedAsset ? (
            <div className="stack">
              <div className="status-strip status-strip-inline">
                <div>
                  <p className="micro-label">Asset details</p>
                  <strong>{selectedAsset.title}</strong>
                  <p>{selectedAsset.sourceUrl ?? "No source URL on record."}</p>
                </div>
                <div className="header-actions">
                  <span className="badge">{selectedAsset.outputMedia}</span>
                </div>
              </div>

              <div className="mini-list">
                <div className="mini-item">
                  <strong>Tags</strong>
                  <span>{(selectedAsset.tags ?? []).join(", ") || "No tags attached."}</span>
                </div>
                <div className="mini-item">
                  <strong>Metadata</strong>
                  <span>{JSON.stringify(selectedAsset.metadata, null, 2)}</span>
                </div>
              </div>

              <div className="form-stack">
                <label className="field">
                  <span>Tags to attach</span>
                  <input value={tagDraft} onChange={(event) => setTagDraft(event.target.value)} placeholder="brand, proof, trust" />
                </label>
                <button type="button" className="action-button" onClick={() => void handleAttachTags()}>
                  Attach tags
                </button>
              </div>
            </div>
          ) : (
            <div className="empty-state">
              <strong>No asset selected.</strong>
              <p>Choose an asset from the inventory to add tags and metadata.</p>
            </div>
          )}
        </SectionCard>
      </div>
    </AppShell>
  );
}
