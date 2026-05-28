import type { Claim, Citation, ResearchCard } from "@prisma/client";
import type { ResearchCard as ResearchCardDto } from "@/types/domain";

type CardWithRelations = ResearchCard & {
  claims: (Claim & { citations: Citation[] })[];
  citations: Citation[];
};

export function toResearchCardDto(card: CardWithRelations): ResearchCardDto {
  return {
    id: card.id,
    answer: card.answer,
    confidence: {
      level: card.confidenceLevel,
      score: card.confidenceScore,
    },
    claimsCount: card.claimsCount,
    contradictionCount: card.contradictionCount,
    sourceCount: card.sourceCount,
    retrievalRunId: card.retrievalRunId,
    createdAt: card.createdAt.toISOString(),
    citations: card.citations.map((c) => ({
      id: c.id,
      documentId: c.documentId,
      chunkId: c.chunkId,
      quote: c.quote,
      charStart: c.charStart,
      charEnd: c.charEnd,
      pageNumber: c.pageNumber,
      label: c.label,
    })),
    claims: card.claims.map((claim) => ({
      id: claim.id,
      text: claim.text,
      confidence: claim.confidence,
      status: claim.status,
      citations: claim.citations.map((c) => ({ citationId: c.id, label: c.label })),
      contradiction: claim.contradictionExplanation ?? undefined,
    })),
  };
}
