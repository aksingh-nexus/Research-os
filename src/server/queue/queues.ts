import { Queue } from "bullmq";
import { getRedisConnection } from "@/server/queue/connection";

export const QUEUE_NAMES = {
  DOCUMENT_PROCESSING: "document-processing",
  INSPECTION_CACHE: "inspection-cache-refresh",
} as const;

let documentQueue: Queue | null = null;
let inspectionQueue: Queue | null = null;

export function getDocumentQueue() {
  if (!documentQueue) {
    documentQueue = new Queue(QUEUE_NAMES.DOCUMENT_PROCESSING, {
      connection: getRedisConnection(),
    });
  }
  return documentQueue;
}

export function getInspectionQueue() {
  if (!inspectionQueue) {
    inspectionQueue = new Queue(QUEUE_NAMES.INSPECTION_CACHE, {
      connection: getRedisConnection(),
    });
  }
  return inspectionQueue;
}

export async function enqueueDocumentProcessing(documentId: string) {
  await getDocumentQueue().add(
    "process",
    { documentId },
    { jobId: `document:${documentId}:process`, removeOnComplete: 100, removeOnFail: 200 },
  );
}

export async function enqueueInspectionRefresh(claimId: string) {
  await getInspectionQueue().add(
    "refresh",
    { claimId },
    { jobId: `claim:${claimId}:inspection`, removeOnComplete: 100, removeOnFail: 200 },
  );
}
