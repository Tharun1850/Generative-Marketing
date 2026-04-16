import type { IngestJobData } from "../queues";

export async function processIngestJob(data: IngestJobData) {
  void data;

  return {
    status: "succeeded" as const,
    message: "TODO: ingest source and persist normalized records."
  };
}
