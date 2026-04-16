import type { EnrichJobData } from "../queues";

export async function processEnrichJob(data: EnrichJobData) {
  void data;

  return {
    status: "succeeded" as const,
    message: "TODO: enrich lead and account data."
  };
}
