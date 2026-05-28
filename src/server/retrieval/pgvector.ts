import { prisma } from "@/server/db/prisma";
import { getEnv } from "@/server/config/env";

export type VectorHit = {
  chunkId: string;
  documentId: string;
  similarity: number;
  text: string;
  pageStart: number | null;
  pageEnd: number | null;
  charStart: number | null;
  charEnd: number | null;
  sectionTitle: string | null;
};

export async function vectorSearch(
  workspaceId: string,
  embedding: number[],
  topK: number,
): Promise<VectorHit[]> {
  const dims = getEnv().EMBEDDING_DIMENSIONS;
  const vectorLiteral = `[${embedding.join(",")}]`;

  const rows = await prisma.$queryRawUnsafe<VectorHit[]>(
    `
    SELECT
      dc.id AS "chunkId",
      dc."documentId" AS "documentId",
      1 - (dc.embedding <=> $1::vector) AS similarity,
      dc.text AS text,
      dc."pageStart" AS "pageStart",
      dc."pageEnd" AS "pageEnd",
      dc."charStart" AS "charStart",
      dc."charEnd" AS "charEnd",
      dc."sectionTitle" AS "sectionTitle"
    FROM "DocumentChunk" dc
    WHERE dc."workspaceId" = $2
      AND dc.embedding IS NOT NULL
    ORDER BY dc.embedding <=> $1::vector
    LIMIT $3
    `,
    vectorLiteral,
    workspaceId,
    topK,
  );

  void dims;
  return rows;
}

export async function upsertChunkEmbedding(chunkId: string, embedding: number[]) {
  const vectorLiteral = `[${embedding.join(",")}]`;
  await prisma.$executeRawUnsafe(
    `UPDATE "DocumentChunk" SET embedding = $1::vector, "updatedAt" = NOW() WHERE id = $2`,
    vectorLiteral,
    chunkId,
  );
}
