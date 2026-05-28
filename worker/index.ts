import { Worker } from "bullmq";
import { getRedisConnection } from "../src/server/queue/connection";
import { QUEUE_NAMES } from "../src/server/queue/queues";
import { processDocument } from "../src/server/services/documentService";
import { refreshClaimInspectionCache } from "../src/server/services/inspectionService";

const connection = getRedisConnection();

new Worker(
  QUEUE_NAMES.DOCUMENT_PROCESSING,
  async (job) => {
    const { documentId } = job.data as { documentId: string };
    await processDocument(documentId);
  },
  { connection },
);

new Worker(
  QUEUE_NAMES.INSPECTION_CACHE,
  async (job) => {
    const { claimId } = job.data as { claimId: string };
    await refreshClaimInspectionCache(claimId);
  },
  { connection },
);

console.log("ProofLayer workers started");
