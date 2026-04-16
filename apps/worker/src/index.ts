import { Worker } from "bullmq";
import pino from "pino";
import { loadWorkerEnv } from "./env";
import { QUEUE_NAMES } from "./queues";
import { processEnrichJob, processIngestJob } from "./jobs";
import { processGenerateJob } from "./jobs/generate";
import { processValidateJob } from "./jobs/validate";
import { createLlmClient } from "./lib/llm-client";
import { claimNextQueuedJob, updateGenerationJob } from "./lib/generation-store";
import { createRedisConnection } from "./lib/redis";

const logger = pino({ level: process.env.LOG_LEVEL ?? "info" });
let generationDrainInFlight = false;

async function main() {
  const env = loadWorkerEnv();
  const connection = createRedisConnection(env.REDIS_URL);
  const llmClient = createLlmClient(env.LLM_PROVIDER, env.LLM_BASE_URL, env.LLM_API_KEY);

  new Worker(
    QUEUE_NAMES.ingest,
    async (job) => processIngestJob(job.data),
    {
      connection,
      concurrency: env.WORKER_CONCURRENCY
    }
  );

  new Worker(
    QUEUE_NAMES.enrich,
    async (job) => processEnrichJob(job.data),
    {
      connection,
      concurrency: env.WORKER_CONCURRENCY
    }
  );

  const drainGenerationJobs = async () => {
    if (generationDrainInFlight) {
      return;
    }

    generationDrainInFlight = true;

    while (true) {
      const job = await claimNextQueuedJob();

      if (!job) {
        generationDrainInFlight = false;
        return;
      }

      try {
        if (job.jobType === "validate") {
          await processValidateJob(job.id);
        } else {
          await processGenerateJob(job.id, llmClient);
        }
      } catch (error) {
        await updateGenerationJob(job.id, {
          status: "failed",
          error: error instanceof Error ? error.message : "Generation job failed",
          output: {
            ...job.output,
            failureReason: error instanceof Error ? error.message : "Generation job failed"
          }
        });
        logger.error({ error, jobId: job.id, jobType: job.jobType }, "generation job failed");
      }
    }
  };

  const scheduleGenerationDrain = () => {
    void drainGenerationJobs().catch((error) => {
      generationDrainInFlight = false;
      logger.error({ error }, "generation poller failed");
    });
  };

  scheduleGenerationDrain();
  setInterval(scheduleGenerationDrain, env.GENERATION_POLL_INTERVAL_MS).unref();

  logger.info({ worker: "genmarketing", concurrency: env.WORKER_CONCURRENCY }, "worker started");
}

void main().catch((error) => {
  logger.error(error, "worker failed to start");
  process.exitCode = 1;
});
