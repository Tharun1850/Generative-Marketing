import { randomUUID } from "node:crypto";
import { open, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type {
  Asset,
  Campaign,
  GeneratedContent,
  GenerationJob,
  Lead
} from "@genmarketing/shared";
import {
  generatedContentSchema,
  generationJobSchema,
  outputMediaSchema
} from "@genmarketing/shared";
import { nowIso } from "./time";

export const DEMO_ORGANIZATION_ID = "11111111-1111-1111-1111-111111111111";

export type PromptTemplateRecord = {
  id: string;
  organizationId: string;
  activityId: string;
  name: string;
  scope: "global" | "campaign" | "lead" | "asset";
  description: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type PromptVersionRecord = {
  id: string;
  promptTemplateId: string;
  version: number;
  promptText: string;
  variables: string[];
  metadata: Record<string, unknown>;
  isCurrent: boolean;
  createdAt: string;
  updatedAt: string;
};

export type StoredGeneratedContent = GeneratedContent;
export type StoredGenerationJob = GenerationJob;

type GenerationStoreState = {
  promptTemplates: PromptTemplateRecord[];
  promptVersions: PromptVersionRecord[];
  generationJobs: StoredGenerationJob[];
  generatedContents: StoredGeneratedContent[];
};

export type PromptTemplateView = PromptTemplateRecord & {
  currentVersionId: string | null;
  currentVersion: PromptVersionRecord | null;
  versionCount: number;
};

const storePath = path.join(tmpdir(), "genmarketing-oss-generation-store.json");
const lockPath = `${storePath}.lock`;
const tempPath = `${storePath}.tmp`;

function createEmptyState(): GenerationStoreState {
  return {
    promptTemplates: [],
    promptVersions: [],
    generationJobs: [],
    generatedContents: []
  };
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function parseStore(raw: string | null): GenerationStoreState {
  if (!raw) {
    return createEmptyState();
  }

  try {
    const parsed = JSON.parse(raw) as Partial<GenerationStoreState>;

    return {
      promptTemplates: Array.isArray(parsed.promptTemplates) ? parsed.promptTemplates : [],
      promptVersions: Array.isArray(parsed.promptVersions) ? parsed.promptVersions : [],
      generationJobs: Array.isArray(parsed.generationJobs) ? parsed.generationJobs : [],
      generatedContents: Array.isArray(parsed.generatedContents) ? parsed.generatedContents : []
    };
  } catch {
    return createEmptyState();
  }
}

async function readStore(): Promise<GenerationStoreState> {
  try {
    const raw = await readFile(storePath, "utf8");
    return parseStore(raw);
  } catch (error) {
    const err = error as NodeJS.ErrnoException;

    if (err.code === "ENOENT") {
      return createEmptyState();
    }

    throw error;
  }
}

async function writeStore(state: GenerationStoreState) {
  await writeFile(tempPath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  await rename(tempPath, storePath);
}

async function acquireStoreLock() {
  while (true) {
    try {
      const handle = await open(lockPath, "wx");
      await handle.writeFile(
        JSON.stringify(
          {
            pid: process.pid,
            acquiredAt: nowIso()
          },
          null,
          2
        )
      );
      await handle.close();
      return;
    } catch (error) {
      const err = error as NodeJS.ErrnoException;

      if (err.code !== "EEXIST") {
        throw error;
      }

      const lockStat = await stat(lockPath).catch(() => null);

      if (lockStat && Date.now() - lockStat.mtimeMs > 30_000) {
        await unlink(lockPath).catch(() => {});
        continue;
      }

      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }
}

async function releaseStoreLock() {
  await unlink(lockPath).catch(() => {});
}

async function withStoreMutation<T>(mutate: (state: GenerationStoreState) => Promise<T> | T) {
  await acquireStoreLock();

  try {
    const state = await readStore();
    const result = await mutate(state);
    await writeStore(state);
    return result;
  } finally {
    await releaseStoreLock();
  }
}

function sortDescending<T extends { updatedAt: string; createdAt: string; id: string }>(items: T[]) {
  return [...items].sort((left, right) => {
    const updatedAtDelta = right.updatedAt.localeCompare(left.updatedAt);

    if (updatedAtDelta !== 0) {
      return updatedAtDelta;
    }

    const createdAtDelta = right.createdAt.localeCompare(left.createdAt);

    if (createdAtDelta !== 0) {
      return createdAtDelta;
    }

    return right.id.localeCompare(left.id);
  });
}

function buildPromptTemplateView(
  template: PromptTemplateRecord,
  versions: PromptVersionRecord[]
): PromptTemplateView {
  const templateVersions = versions.filter((version) => version.promptTemplateId === template.id);
  const currentVersion =
    templateVersions.find((version) => version.isCurrent) ?? templateVersions.at(-1) ?? null;

  return {
    ...template,
    currentVersionId: currentVersion?.id ?? null,
    currentVersion: currentVersion ? clone(currentVersion) : null,
    versionCount: templateVersions.length
  };
}

function defaultPromptText(input: {
  activityId: string;
  name: string;
  outputMedia: string;
  description?: string | null;
}) {
  return [
    `Activity: ${input.activityId}`,
    `Name: ${input.name}`,
    `Output media: ${input.outputMedia}`,
    input.description ? `Description: ${input.description}` : null,
    "",
    "Write a clear, personalized marketing draft that references the campaign context, lead context, and any available assets.",
    "Keep the copy concise, specific, and ready for review."
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}

export async function listPromptTemplates(organizationId?: string): Promise<PromptTemplateView[]> {
  const state = await readStore();
  const templates = state.promptTemplates.filter((template) =>
    organizationId ? template.organizationId === organizationId : true
  );

  return sortDescending(templates).map((template) => buildPromptTemplateView(template, state.promptVersions));
}

export async function getPromptTemplateById(promptTemplateId: string): Promise<PromptTemplateView | null> {
  const state = await readStore();
  const template = state.promptTemplates.find((item) => item.id === promptTemplateId);

  if (!template) {
    return null;
  }

  return buildPromptTemplateView(template, state.promptVersions);
}

export async function getPromptVersionById(promptVersionId: string): Promise<PromptVersionRecord | null> {
  const state = await readStore();
  const version = state.promptVersions.find((item) => item.id === promptVersionId);

  return version ? clone(version) : null;
}

export async function getPromptTemplateByActivity(
  organizationId: string,
  activityId: string
): Promise<PromptTemplateView | null> {
  const state = await readStore();
  const template = state.promptTemplates.find(
    (item) => item.organizationId === organizationId && item.activityId === activityId
  );

  if (!template) {
    return null;
  }

  return buildPromptTemplateView(template, state.promptVersions);
}

export async function upsertPromptTemplate(input: {
  organizationId: string;
  activityId: string;
  name?: string;
  scope?: PromptTemplateRecord["scope"];
  description?: string | null;
  promptText?: string;
  variables?: string[];
  metadata?: Record<string, unknown>;
  outputMedia?: string;
}): Promise<PromptTemplateView> {
  return withStoreMutation((state) => {
    const existingTemplateIndex = state.promptTemplates.findIndex(
      (template) => template.organizationId === input.organizationId && template.activityId === input.activityId
    );
    const now = nowIso();

    let template: PromptTemplateRecord;

    if (existingTemplateIndex >= 0) {
      template = {
        ...state.promptTemplates[existingTemplateIndex],
        name: input.name ?? state.promptTemplates[existingTemplateIndex].name,
        scope: input.scope ?? state.promptTemplates[existingTemplateIndex].scope,
        description:
          input.description === undefined
            ? state.promptTemplates[existingTemplateIndex].description
            : input.description,
        metadata: {
          ...state.promptTemplates[existingTemplateIndex].metadata,
          ...input.metadata,
          activityId: input.activityId,
          outputMedia: input.outputMedia ?? state.promptTemplates[existingTemplateIndex].metadata.outputMedia
        },
        updatedAt: now
      };

      state.promptTemplates[existingTemplateIndex] = template;
    } else {
      template = {
        id: randomUUID(),
        organizationId: input.organizationId,
        activityId: input.activityId,
        name: input.name ?? `Activity ${input.activityId}`,
        scope: input.scope ?? "campaign",
        description: input.description ?? null,
        metadata: {
          activityId: input.activityId,
          outputMedia: input.outputMedia ?? "email",
          ...input.metadata
        },
        createdAt: now,
        updatedAt: now
      };

      state.promptTemplates.push(template);
    }

    const shouldCreateVersion = input.promptText !== undefined || existingTemplateIndex < 0;

    if (shouldCreateVersion) {
      const templateVersions = state.promptVersions.filter((version) => version.promptTemplateId === template.id);
      const nextVersion = templateVersions.length + 1;

      for (const version of templateVersions) {
        version.isCurrent = false;
        version.metadata = {
          ...version.metadata,
          supersededAt: now
        };
        version.updatedAt = now;
      }

      state.promptVersions.push({
        id: randomUUID(),
        promptTemplateId: template.id,
        version: nextVersion,
        promptText: input.promptText ?? defaultPromptText({
          activityId: input.activityId,
          name: template.name,
          outputMedia: String(input.outputMedia ?? template.metadata.outputMedia ?? "email"),
          description: template.description
        }),
        variables: input.variables ?? [],
        metadata: {
          ...input.metadata,
          activityId: input.activityId,
          outputMedia: input.outputMedia ?? template.metadata.outputMedia ?? "email"
        },
        isCurrent: true,
        createdAt: now,
        updatedAt: now
      });
    }

    return buildPromptTemplateView(template, state.promptVersions);
  });
}

export async function createPreviewJob(input: {
  organizationId: string;
  jobType: "preview" | "generate" | "validate";
  outputMedia: string;
  promptTemplateId?: string | null;
  promptVersionId?: string | null;
  campaignId?: string | null;
  leadId?: string | null;
  assetId?: string | null;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  provider?: string | null;
  model?: string | null;
}): Promise<StoredGenerationJob> {
  return withStoreMutation((state) => {
    const now = nowIso();

    const job = generationJobSchema.parse({
      id: randomUUID(),
      organizationId: input.organizationId,
      campaignId: input.campaignId ?? null,
      leadId: input.leadId ?? null,
      assetId: input.assetId ?? null,
      promptVersionId: input.promptVersionId ?? null,
      jobType: input.jobType,
      status: "queued",
      provider: input.provider ?? null,
      model: input.model ?? null,
      input: {
        ...input.input,
        outputMedia: input.outputMedia
      },
      output: input.output ?? {},
      error: null,
      createdAt: now,
      updatedAt: now
    });

    state.generationJobs.push(job);
    return clone(job);
  });
}

export async function listGenerationJobs(filters: {
  organizationId?: string;
  status?: GenerationJob["status"];
  jobType?: GenerationJob["jobType"];
  limit?: number;
  offset?: number;
}) {
  const state = await readStore();
  const items = sortDescending(
    state.generationJobs.filter((job) => {
      if (filters.organizationId && job.organizationId !== filters.organizationId) {
        return false;
      }

      if (filters.status && job.status !== filters.status) {
        return false;
      }

      if (filters.jobType && job.jobType !== filters.jobType) {
        return false;
      }

      return true;
    })
  );

  const offset = filters.offset ?? 0;
  const limit = filters.limit ?? items.length;
  const sliced = items.slice(offset, offset + limit);
  const nextOffset = offset + limit < items.length ? offset + limit : null;

  return {
    items: sliced.map(clone),
    nextOffset
  };
}

export async function getGenerationJob(jobId: string): Promise<StoredGenerationJob | null> {
  const state = await readStore();
  const job = state.generationJobs.find((item) => item.id === jobId);

  return job ? clone(job) : null;
}

export async function retryGenerationJob(jobId: string): Promise<StoredGenerationJob | null> {
  return withStoreMutation((state) => {
    const index = state.generationJobs.findIndex((job) => job.id === jobId);

    if (index < 0) {
      return null;
    }

    const now = nowIso();
    const updated = generationJobSchema.parse({
      ...state.generationJobs[index],
      status: "queued",
      error: null,
      updatedAt: now
    });

    state.generationJobs[index] = updated;
    return clone(updated);
  });
}

export async function updateGenerationJob(
  jobId: string,
  patch: Partial<StoredGenerationJob>
): Promise<StoredGenerationJob | null> {
  return withStoreMutation((state) => {
    const index = state.generationJobs.findIndex((job) => job.id === jobId);

    if (index < 0) {
      return null;
    }

    const updated = generationJobSchema.parse({
      ...state.generationJobs[index],
      ...patch,
      input: patch.input ?? state.generationJobs[index].input,
      output: patch.output ?? state.generationJobs[index].output,
      error: patch.error ?? state.generationJobs[index].error,
      updatedAt: nowIso()
    });

    state.generationJobs[index] = updated;
    return clone(updated);
  });
}

export async function saveGeneratedContent(
  content: Omit<GeneratedContent, "createdAt" | "updatedAt"> & { createdAt?: string; updatedAt?: string }
) {
  return withStoreMutation((state) => {
    const now = nowIso();
    const normalized = generatedContentSchema.parse({
      ...content,
      createdAt: content.createdAt ?? now,
      updatedAt: content.updatedAt ?? now
    });

    const index = state.generatedContents.findIndex((item) => item.id === normalized.id);

    if (index >= 0) {
      state.generatedContents[index] = normalized;
    } else {
      state.generatedContents.push(normalized);
    }

    return clone(normalized);
  });
}

export async function getGeneratedContent(contentId: string): Promise<StoredGeneratedContent | null> {
  const state = await readStore();
  const content = state.generatedContents.find((item) => item.id === contentId);

  return content ? clone(content) : null;
}

export function createDefaultPromptText(input: {
  activityId: string;
  name: string;
  outputMedia: string;
  description?: string | null;
}) {
  return defaultPromptText(input);
}

export function normalizeOutputMedia(outputMedia: unknown) {
  return outputMediaSchema.parse(outputMedia);
}
