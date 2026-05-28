import { prisma } from "@/server/db/prisma";
import type { ClaimInspectionResponse } from "@/types/domain";

export async function buildClaimInspection(claimId: string): Promise<ClaimInspectionResponse> {
  const claim = await prisma.claim.findUnique({
    where: { id: claimId },
    include: {
      citations: true,
      comments: { include: { author: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: "asc" } },
      statusEvents: {
        include: { actor: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: "asc" },
      },
      retrievalRun: {
        include: {
          steps: { orderBy: { stepIndex: "asc" } },
          retrieved: {
            where: { selectedAsEvidence: true },
            include: {
              chunk: true,
              document: true,
            },
            orderBy: { rerankRank: "asc" },
          },
        },
      },
    },
  });

  if (!claim) throw new Error("Claim not found");

  const claimCitationIds = new Set(claim.citations.map((c) => c.chunkId));
  const retrievedChunks = claim.retrievalRun.retrieved
    .filter((r) => claimCitationIds.size === 0 || claimCitationIds.has(r.chunkId))
    .map((r) => ({
      id: r.id,
      documentId: r.documentId,
      chunkId: r.chunkId,
      vectorRank: r.vectorRank,
      rerankRank: r.rerankRank,
      similarity: r.similarity,
      rerankScore: r.rerankScore,
      selectedAsEvidence: r.selectedAsEvidence,
      highlight: r.highlight ?? undefined,
      chunk: {
        text: r.chunk.text,
        pageStart: r.chunk.pageStart,
        pageEnd: r.chunk.pageEnd,
        charStart: r.chunk.charStart,
        charEnd: r.chunk.charEnd,
        sectionTitle: r.chunk.sectionTitle,
      },
    }));

  const docIds = [...new Set(retrievedChunks.map((r) => r.documentId))];
  const authorities = await prisma.sourceAuthority.findMany({
    where: { workspaceId: claim.workspaceId },
  });

  const sourceDocuments = await prisma.document.findMany({
    where: { id: { in: docIds } },
    select: { id: true, title: true, mimeType: true, pageCount: true },
  });

  const authorityByDoc = new Map<string, number>();
  for (const doc of sourceDocuments) {
    const match = authorities.find((a) => doc.title.toLowerCase().includes((a.pattern ?? a.name).toLowerCase()));
    authorityByDoc.set(doc.id, match?.score ?? 0.75);
  }

  const semanticMatch =
    retrievedChunks.length > 0
      ? retrievedChunks.reduce((a, c) => a + (c.similarity ?? 0), 0) / retrievedChunks.length
      : claim.confidence;

  const sourceAuthority =
    docIds.length > 0
      ? docIds.reduce((a, id) => a + (authorityByDoc.get(id) ?? 0.75), 0) / docIds.length
      : 0.75;

  const payload: ClaimInspectionResponse = {
    claim: {
      id: claim.id,
      text: claim.text,
      confidence: claim.confidence,
      status: claim.status,
      citations: claim.citations.map((c) => ({ citationId: c.id, label: c.label })),
      contradiction: claim.contradictionExplanation ?? undefined,
    },
    evidence: {
      retrievedChunks,
      sourceDocuments: sourceDocuments.map((d) => ({
        id: d.id,
        title: d.title,
        mimeType: d.mimeType,
        pageCount: d.pageCount,
        authorityScore: authorityByDoc.get(d.id) ?? 0.75,
      })),
      confidenceBreakdown: {
        semanticMatch: round(semanticMatch),
        sourceAuthority: round(sourceAuthority),
        contextualFit: round(claim.confidence),
        crossSourceAgreement: round(Math.min(1, docIds.length / 3)),
        overall: round(claim.confidence),
      },
      whySelected:
        claim.whySelected ??
        "Evidence was selected because it directly supports this claim in retrieved workspace documents.",
      contradiction: {
        exists: claim.contradictionExists,
        explanation: claim.contradictionExplanation ?? undefined,
      },
    },
    retrievalTrace: {
      rewrittenQuery: claim.retrievalRun.rewrittenQuery ?? undefined,
      reranked: claim.retrievalRun.reranked,
      pipeline: claim.retrievalRun.steps.map((s) => ({
        id: s.id,
        type: s.type,
        stepIndex: s.stepIndex,
        input: s.input ?? undefined,
        output: s.output ?? undefined,
        metrics: s.metrics ?? undefined,
        startedAt: s.startedAt.toISOString(),
        finishedAt: s.finishedAt?.toISOString() ?? null,
      })),
    },
    reviews: {
      comments: claim.comments.map((c) => ({
        id: c.id,
        authorId: c.authorId,
        authorName: c.author.name ?? c.author.email,
        body: c.body,
        createdAt: c.createdAt.toISOString(),
      })),
      statusHistory: claim.statusEvents.map((e) => ({
        id: e.id,
        actorId: e.actorId,
        actorName: e.actor.name ?? e.actor.email,
        fromStatus: e.fromStatus,
        toStatus: e.toStatus,
        note: e.note,
        createdAt: e.createdAt.toISOString(),
      })),
    },
  };

  return payload;
}

export async function refreshClaimInspectionCache(claimId: string) {
  const payload = await buildClaimInspection(claimId);
  await prisma.claimInspectionCache.upsert({
    where: { claimId },
    create: { claimId, payload: payload as object },
    update: { payload: payload as object },
  });
  return payload;
}

export async function getClaimInspection(claimId: string): Promise<ClaimInspectionResponse> {
  const cached = await prisma.claimInspectionCache.findUnique({ where: { claimId } });
  if (cached?.payload) return cached.payload as ClaimInspectionResponse;
  return refreshClaimInspectionCache(claimId);
}

function round(n: number) {
  return Math.round(n * 1000) / 1000;
}
