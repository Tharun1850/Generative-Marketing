import { randomUUID } from "node:crypto";
import { open, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { GeneratedContent, GenerationJob } from "@genmarketing/shared";
import { generatedContentSchema, generationJobSchema } from "@genmarketing/shared";
import { nowIso } from "./time";

type GenerationStoreState = {
  promptTemplates: Array<Record<string, unknown>>;
  promptVersions: Array<Record<string, unknown>>;
  generationJobs: GenerationJob[];
  generatedContents: GeneratedContent[];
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

export async function listQueuedJobs() {
  const state = await readStore();
  return sortDescending(state.generationJobs);
}

export async function getGenerationJob(jobId: string) {
  const state = await readStore();
  const job = state.generationJobs.find((item) => item.id === jobId);

  return job ? clone(job) : null;
}

export async function updateGenerationJob(
  jobId: string,
  patch: Partial<GenerationJob>
): Promise<GenerationJob | null> {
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

export async function claimNextQueuedJob(): Promise<GenerationJob | null> {
  return withStoreMutation((state) => {
    const index = state.generationJobs.findIndex(
      (job) =>
        job.status === "queued" &&
        (job.jobType === "preview" || job.jobType === "generate" || job.jobType === "validate")
    );

    if (index < 0) {
      return null;
    }

    const now = nowIso();
    const updated = generationJobSchema.parse({
      ...state.generationJobs[index],
      status: "running",
      updatedAt: now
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

export async function getGeneratedContent(contentId: string) {
  const state = await readStore();
  const content = state.generatedContents.find((item) => item.id === contentId);

  return content ? clone(content) : null;
}

export function generateContentId() {
  return randomUUID();
}
