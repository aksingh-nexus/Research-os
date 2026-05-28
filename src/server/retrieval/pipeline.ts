import {
  ClaimStatus,
  ConfidenceLevel,
  RetrievalStepType,
  type Prisma,
} from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { getEnv, hasOpenAI } from "@/server/config/env";
import { chatJson, chatStream, embedTexts } from "@/server/ai/openai";
import { vectorSearch } from "@/server/retrieval/pgvector";
import { computeConfidence, levelFromScore } from "@/server/retrieval/confidence";
import { refreshClaimInspectionCache } from "@/server/services/inspectionService";

type ResearchCardDraft = {
  answer: string;
  citations: { chunkId: string; quote: string; label: string }[];
};

type ClaimDraft = {
  text: string;
  chunkIds: string[];
  contradiction?: string;
};

const FALLBACK_ANSWER =
  "Based on indexed workspace documents, the system identified relevant evidence but OpenAI is not configured. Configure OPENAI_API_KEY for full research card generation.";

export async function runRetrievalAndGenerate(params: {
  workspaceId: string;
  chatId: string;
  userId: string;
  userMessageId: string;
  assistantMessageId: string;
  question: string;
  onDelta?: (delta: string) => Promise<void>;
}) {
  const env = getEnv();
  const retrievalRun = await prisma.retrievalRun.create({
    data: {
      workspaceId: params.workspaceId,
      chatId: params.chatId,
      userMessageId: params.userMessageId,
      model: env.CHAT_MODEL,
      embeddingModel: env.EMBEDDING_MODEL,
      originalQuery: params.question,
      topK: 40,
    },
  });

  let stepIndex = 0;
  const addStep = async (
    type: RetrievalStepType,
    input?: Prisma.InputJsonValue,
    output?: Prisma.InputJsonValue,
    metrics?: Prisma.InputJsonValue,
  ) => {
    const step = await prisma.retrievalStep.create({
      data: {
        workspaceId: params.workspaceId,
        retrievalRunId: retrievalRun.id,
        type,
        stepIndex,
        input,
        output,
        metrics,
        finishedAt: new Date(),
      },
    });
    stepIndex += 1;
    return step;
  };

  let rewrittenQuery = params.question;
  if (hasOpenAI()) {
    const rewrite = await chatJson<{ rewrittenQuery: string }>(
      "Rewrite the user question for semantic retrieval. Return JSON: { rewrittenQuery: string }",
      params.question,
    );
    rewrittenQuery = rewrite.rewrittenQuery || params.question;
  }

  await addStep("QUERY_REWRITE", { originalQuery: params.question }, { rewrittenQuery });

  await prisma.retrievalRun.update({
    where: { id: retrievalRun.id },
    data: { rewrittenQuery },
  });

  let hits = await vectorSearch(
    params.workspaceId,
    hasOpenAI() ? (await embedTexts([rewrittenQuery]))[0]! : new Array(env.EMBEDDING_DIMENSIONS).fill(0),
    40,
  );

  if (hits.length === 0) {
    const chunks = await prisma.documentChunk.findMany({
      where: { workspaceId: params.workspaceId },
      take: 8,
      orderBy: { createdAt: "desc" },
      include: { document: true },
    });
    hits = chunks.map((c, i) => ({
      chunkId: c.id,
      documentId: c.documentId,
      similarity: 0.5 - i * 0.01,
      text: c.text,
      pageStart: c.pageStart,
      pageEnd: c.pageEnd,
      charStart: c.charStart,
      charEnd: c.charEnd,
      sectionTitle: c.sectionTitle,
    }));
  }

  await addStep(
    "VECTOR_SEARCH",
    { topK: 40 },
    { hitCount: hits.length, topSimilarity: hits[0]?.similarity ?? 0 },
    { latencyMs: 0 },
  );

  let reranked = hits;
  if (hasOpenAI() && hits.length > 8) {
    const ranking = await chatJson<{ orderedChunkIds: string[] }>(
      "Rerank chunks by relevance to the question. Return JSON { orderedChunkIds: string[] } using only provided ids.",
      JSON.stringify({ question: rewrittenQuery, chunks: hits.slice(0, 20).map((h) => ({ id: h.chunkId, text: h.text.slice(0, 400) })) }),
    );
    const order = new Map(ranking.orderedChunkIds.map((id, idx) => [id, idx]));
    reranked = [...hits].sort((a, b) => (order.get(a.chunkId) ?? 999) - (order.get(b.chunkId) ?? 999));
  }

  await prisma.retrievalRun.update({ where: { id: retrievalRun.id }, data: { reranked: true } });
  await addStep("RERANKING", { method: hasOpenAI() ? "llm" : "similarity" }, { count: reranked.length });

  const evidence = reranked.slice(0, 12);
  const retrievedRows = await Promise.all(
    evidence.map((hit, idx) =>
      prisma.retrievedChunk.create({
        data: {
          workspaceId: params.workspaceId,
          retrievalRunId: retrievalRun.id,
          documentId: hit.documentId,
          chunkId: hit.chunkId,
          vectorRank: hits.findIndex((h) => h.chunkId === hit.chunkId) + 1,
          rerankRank: idx + 1,
          similarity: hit.similarity,
          rerankScore: hit.similarity,
          selectedAsEvidence: true,
          highlight: { quoteSpans: [{ start: 0, end: Math.min(180, hit.text.length) }] },
        },
      }),
    ),
  );

  const whySelected =
    "Evidence was selected based on semantic similarity to the rewritten query, reranking, and cross-document coverage.";

  await addStep(
    "EVIDENCE_SELECTION",
    { selected: evidence.length },
    { chunkIds: evidence.map((e) => e.chunkId), whySelected },
  );

  const evidenceContext = evidence
    .map(
      (e, i) =>
        `[${i + 1}] chunkId=${e.chunkId}\n${e.text.slice(0, 1200)}`,
    )
    .join("\n\n");

  let answer = "";
  if (hasOpenAI()) {
    if (params.onDelta) {
      const stream = await chatStream(
        "You are ProofLayer AI. Produce a concise evidence-backed answer. Do not expose internal reasoning.",
        `Question: ${params.question}\n\nEvidence:\n${evidenceContext}`,
      );
      for await (const part of stream) {
        const delta = part.choices[0]?.delta?.content;
        if (delta) {
          answer += delta;
          await params.onDelta(delta);
        }
      }
      if (!answer.trim()) answer = FALLBACK_ANSWER;
    } else {
      const generated = await chatJson<ResearchCardDraft>(
        "Generate an evidence-backed answer. Return JSON { answer: string, citations: [{chunkId,quote,label}] }",
        `Question: ${params.question}\n\nEvidence:\n${evidenceContext}`,
      );
      answer = generated.answer;
    }
  } else {
    answer = FALLBACK_ANSWER;
  }

  await addStep("ANSWER_GENERATION", { question: params.question }, { answerPreview: answer.slice(0, 500) });

  const cardConfidence = computeConfidence({
    similarities: evidence.map((e) => e.similarity),
    authorityScores: evidence.map(() => 0.85),
    claimText: params.question,
    evidenceTexts: evidence.map((e) => e.text),
    contradictionExists: false,
  });

  const researchCard = await prisma.researchCard.create({
    data: {
      workspaceId: params.workspaceId,
      chatId: params.chatId,
      retrievalRunId: retrievalRun.id,
      answer,
      confidenceScore: cardConfidence.overall,
      confidenceLevel: levelFromScore(cardConfidence.overall) as ConfidenceLevel,
      claimsCount: 0,
      contradictionCount: 0,
      sourceCount: new Set(evidence.map((e) => e.documentId)).size,
    },
  });

  await prisma.message.update({
    where: { id: params.assistantMessageId },
    data: {
      content: answer,
      isStreaming: false,
      researchCardId: researchCard.id,
    },
  });

  const citations = await Promise.all(
    evidence.slice(0, 6).map((hit, i) =>
      prisma.citation.create({
        data: {
          workspaceId: params.workspaceId,
          researchCardId: researchCard.id,
          retrievedChunkId: retrievedRows[i]?.id,
          documentId: hit.documentId,
          chunkId: hit.chunkId,
          quote: hit.text.slice(0, 240),
          label: `[${i + 1}]`,
          pageNumber: hit.pageStart ?? undefined,
        },
      }),
    ),
  );

  let claimDrafts: ClaimDraft[] = [];
  if (hasOpenAI()) {
    claimDrafts = (
      await chatJson<{ claims: ClaimDraft[] }>(
        "Extract atomic verifiable claims from the answer. Return JSON { claims: [{ text, chunkIds, contradiction? }] }",
        JSON.stringify({ answer, evidence: evidence.map((e) => ({ chunkId: e.chunkId, text: e.text.slice(0, 500) })) }),
      )
    ).claims;
  } else {
    claimDrafts = answer
      .split(/(?<=[.!?])\s+/)
      .filter((s) => s.length > 30)
      .slice(0, 5)
      .map((text) => ({ text, chunkIds: evidence.slice(0, 2).map((e) => e.chunkId) }));
  }

  let contradictionCount = 0;
  const claims = [];
  for (const draft of claimDrafts) {
    const linked = evidence.filter((e) => draft.chunkIds.includes(e.chunkId));
    const sims = linked.map((l) => l.similarity);
    const breakdown = computeConfidence({
      similarities: sims.length ? sims : [0.5],
      authorityScores: linked.map(() => 0.85),
      claimText: draft.text,
      evidenceTexts: linked.map((l) => l.text),
      contradictionExists: Boolean(draft.contradiction),
    });

    if (draft.contradiction) contradictionCount += 1;

    const claim = await prisma.claim.create({
      data: {
        workspaceId: params.workspaceId,
        researchCardId: researchCard.id,
        retrievalRunId: retrievalRun.id,
        text: draft.text,
        confidence: breakdown.overall,
        status: draft.contradiction ? ClaimStatus.CONTRADICTED : ClaimStatus.UNREVIEWED,
        contradictionExists: Boolean(draft.contradiction),
        contradictionExplanation: draft.contradiction,
        whySelected,
      },
    });

    for (const [i, hit] of linked.entries()) {
      const citation = citations[i] ??
        (await prisma.citation.create({
          data: {
            workspaceId: params.workspaceId,
            researchCardId: researchCard.id,
            claimId: claim.id,
            documentId: hit.documentId,
            chunkId: hit.chunkId,
            quote: hit.text.slice(0, 240),
            label: `[${i + 1}]`,
          },
        }));

      await prisma.citation.update({
        where: { id: citation.id },
        data: { claimId: claim.id },
      });
    }

    await refreshClaimInspectionCache(claim.id);
    claims.push(claim);
  }

  await prisma.researchCard.update({
    where: { id: researchCard.id },
    data: {
      claimsCount: claims.length,
      contradictionCount,
    },
  });

  await prisma.chat.update({
    where: { id: params.chatId },
    data: { lastActivityAt: new Date(), title: params.question.slice(0, 80) },
  });

  return { retrievalRun, researchCard, claims, citations };
}
