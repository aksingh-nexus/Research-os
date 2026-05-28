import { DocumentStatus } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { chunkText } from "@/server/ingestion/chunking";
import { extractTextFromBuffer } from "@/server/ingestion/extractText";
import { embedTexts } from "@/server/ai/openai";
import { upsertChunkEmbedding } from "@/server/retrieval/pgvector";
import { getObjectBuffer, putObject } from "@/server/storage/objectStore";
import { hasOpenAI } from "@/server/config/env";

export async function processDocument(documentId: string) {
  const document = await prisma.document.findUnique({ where: { id: documentId } });
  if (!document) throw new Error("Document not found");

  await prisma.document.update({
    where: { id: documentId },
    data: { status: DocumentStatus.PROCESSING, errorMessage: null },
  });

  try {
    const buffer = await getObjectBuffer(document.objectKey);
    const extracted = await extractTextFromBuffer(
      buffer,
      document.mimeType,
      document.title,
    );

    const extractedKey = `${document.objectKey}.extracted.txt`;
    await putObject(extractedKey, Buffer.from(extracted.text, "utf8"), "text/plain");

    await prisma.documentChunk.deleteMany({ where: { documentId } });

    const chunks = chunkText(extracted.text);
    const createdChunks = [];
    for (const chunk of chunks) {
      const row = await prisma.documentChunk.create({
        data: {
          workspaceId: document.workspaceId,
          documentId: document.id,
          chunkIndex: chunk.chunkIndex,
          text: chunk.text,
          tokenCount: chunk.tokenCount,
          overlapWithPrev: chunk.overlapWithPrev,
          charStart: chunk.charStart,
          charEnd: chunk.charEnd,
          pageStart: chunk.pageStart,
          pageEnd: chunk.pageEnd,
        },
      });
      createdChunks.push(row);
    }

    if (hasOpenAI() && createdChunks.length > 0) {
      const batchSize = 20;
      for (let i = 0; i < createdChunks.length; i += batchSize) {
        const batch = createdChunks.slice(i, i + batchSize);
        const embeddings = await embedTexts(batch.map((b) => b.text));
        await Promise.all(
          batch.map((row, idx) => upsertChunkEmbedding(row.id, embeddings[idx]!)),
        );
      }
    }

    await prisma.document.update({
      where: { id: documentId },
      data: {
        status: DocumentStatus.READY,
        extractedTextObjectKey: extractedKey,
        pageCount: extracted.pageCount ?? null,
      },
    });

    return { chunkCount: createdChunks.length };
  } catch (error) {
    await prisma.document.update({
      where: { id: documentId },
      data: {
        status: DocumentStatus.FAILED,
        errorMessage: error instanceof Error ? error.message : "Processing failed",
      },
    });
    throw error;
  }
}
