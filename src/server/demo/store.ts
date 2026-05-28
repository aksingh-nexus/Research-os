import type {
  ClaimInspectionResponse,
  ClaimStatus,
  ResearchCard,
  SessionUser,
} from "@/types/domain";

type WorkspaceRow = {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
  _count: { documents: number; chats: number };
};

type ChatRow = {
  id: string;
  title: string | null;
  lastActivityAt: string;
  createdAt: string;
};

type DocumentRow = {
  id: string;
  title: string;
  mimeType: string;
  status: string;
  sizeBytes: string;
  pageCount: number | null;
  createdAt: string;
  updatedAt: string;
};

type DemoMessageRow = {
  id: string;
  role: string;
  content: string;
  isStreaming: boolean;
  createdAt: string;
  researchCard: ResearchCard | null;
};

function nowIso() {
  return new Date().toISOString();
}

function cuidLike(prefix: string) {
  // deterministic-enough for demo; not a real cuid
  return `${prefix}_${Math.random().toString(16).slice(2)}${Date.now().toString(16)}`;
}

type DemoState = {
  user: SessionUser;
  workspace: WorkspaceRow;
  chats: ChatRow[];
  documents: DocumentRow[];
  messagesByChatId: Record<string, DemoMessageRow[]>;
  inspectionsByClaimId: Record<string, ClaimInspectionResponse>;
};

const globalState = globalThis as unknown as { __prooflayerDemo?: DemoState };

function init(): DemoState {
  if (globalState.__prooflayerDemo) return globalState.__prooflayerDemo;

  const createdAt = nowIso();
  const workspaceId = "demo_workspace";
  const chatId = "demo_chat";

  const state: DemoState = {
    user: { id: "demo_user", email: "demo@prooflayer.ai", name: "Demo User" },
    workspace: {
      id: workspaceId,
      name: "ProofLayer Demo Workspace",
      slug: "demo",
      createdAt,
      updatedAt: createdAt,
      _count: { documents: 2, chats: 1 },
    },
    chats: [
      {
        id: chatId,
        title: "Websocket architecture inspection",
        lastActivityAt: createdAt,
        createdAt,
      },
    ],
    documents: [
      {
        id: "demo_doc_1",
        title: "Architecture_Design_v2.pdf",
        mimeType: "application/pdf",
        status: "READY",
        sizeBytes: String(1_234_567),
        pageCount: 18,
        createdAt,
        updatedAt: createdAt,
      },
      {
        id: "demo_doc_2",
        title: "Websocket_Specs.pdf",
        mimeType: "application/pdf",
        status: "READY",
        sizeBytes: String(987_654),
        pageCount: 24,
        createdAt,
        updatedAt: createdAt,
      },
    ],
    messagesByChatId: { [chatId]: [] },
    inspectionsByClaimId: {},
  };

  globalState.__prooflayerDemo = state;
  return state;
}

export const demo = {
  getUser(): SessionUser {
    return init().user;
  },

  listWorkspaces(): WorkspaceRow[] {
    const s = init();
    return [s.workspace];
  },

  createWorkspace(name: string): WorkspaceRow {
    const s = init();
    s.workspace = {
      ...s.workspace,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40),
      updatedAt: nowIso(),
    };
    return s.workspace;
  },

  getStats(_workspaceId: string) {
    // pretend we have embeddings indexed for demo
    return { embeddingsIndexed: 124_800 };
  },

  listDocuments(_workspaceId: string): DocumentRow[] {
    return init().documents;
  },

  listChats(_workspaceId: string): ChatRow[] {
    return init().chats;
  },

  createChat(_workspaceId: string, title?: string): ChatRow {
    const s = init();
    const row: ChatRow = {
      id: cuidLike("chat"),
      title: title ?? "New conversation",
      createdAt: nowIso(),
      lastActivityAt: nowIso(),
    };
    s.chats.unshift(row);
    s.workspace = { ...s.workspace, _count: { ...s.workspace._count, chats: s.workspace._count.chats + 1 } };
    s.messagesByChatId[row.id] = [];
    return row;
  },

  listMessages(_workspaceId: string, chatId: string): DemoMessageRow[] {
    const s = init();
    return s.messagesByChatId[chatId] ?? [];
  },

  sendMessage(_workspaceId: string, chatId: string, content: string): { researchCard: ResearchCard } {
    const s = init();
    const createdAt = nowIso();

    const userMsg: DemoMessageRow = {
      id: cuidLike("msg"),
      role: "USER",
      content,
      isStreaming: false,
      createdAt,
      researchCard: null,
    };

    const claim1Id = cuidLike("claim");
    const claim2Id = cuidLike("claim");

    const researchCard: ResearchCard = {
      id: cuidLike("card"),
      answer:
        "Redis reduces cross-node websocket broadcast overhead by centralizing pub/sub fanout and minimizing redundant per-node broadcasts. Kafka can improve durability for event streaming, but may introduce higher end-to-end latency depending on acknowledgment settings.",
      confidence: { level: "HIGH", score: 0.92 },
      claimsCount: 2,
      contradictionCount: 1,
      sourceCount: 2,
      retrievalRunId: cuidLike("run"),
      createdAt,
      citations: [
        { id: cuidLike("cit"), documentId: "demo_doc_1", chunkId: "demo_chunk_a", quote: "Redis-based pub/sub reduces cross-node broadcast overhead…", label: "[1]" },
        { id: cuidLike("cit"), documentId: "demo_doc_2", chunkId: "demo_chunk_b", quote: "Kafka provides durability through replicated logs…", label: "[2]" },
      ],
      claims: [
        {
          id: claim1Id,
          text: "Redis reduces cross-node websocket broadcast overhead.",
          confidence: 0.86,
          status: "UNREVIEWED",
          citations: [{ citationId: "demo_citation_1", label: "[1]" }],
        },
        {
          id: claim2Id,
          text: "Kafka provides better durability for high-throughput event streaming.",
          confidence: 0.71,
          status: "UNREVIEWED",
          citations: [{ citationId: "demo_citation_2", label: "[2]" }],
          contradiction: "Some low-latency requirements may conflict with durability-first configurations.",
        },
      ],
    };

    const assistantMsg: DemoMessageRow = {
      id: cuidLike("msg"),
      role: "ASSISTANT",
      content: researchCard.answer,
      isStreaming: false,
      createdAt,
      researchCard,
    };

    s.messagesByChatId[chatId] = [...(s.messagesByChatId[chatId] ?? []), userMsg, assistantMsg];
    s.chats = s.chats.map((c) => (c.id === chatId ? { ...c, lastActivityAt: createdAt, title: c.title ?? content.slice(0, 80) } : c));

    // Pre-build inspection payloads
    const buildInspection = (claimId: string, claimText: string, contradiction?: string): ClaimInspectionResponse => ({
      claim: {
        id: claimId,
        text: claimText,
        confidence: contradiction ? 0.71 : 0.86,
        status: "UNREVIEWED",
        citations: [{ citationId: "demo_citation_1", label: "[1]" }],
        contradiction,
      },
      evidence: {
        retrievedChunks: [
          {
            id: cuidLike("rch"),
            documentId: "demo_doc_1",
            chunkId: "demo_chunk_a",
            vectorRank: 3,
            rerankRank: 1,
            similarity: 0.82,
            rerankScore: 0.91,
            selectedAsEvidence: true,
            highlight: { quoteSpans: [{ start: 0, end: 180 }] },
            chunk: {
              text:
                "By offloading the pub/sub event distribution to Redis, cross-node websocket broadcast overhead can be reduced by eliminating redundant per-node fanout.",
              pageStart: 4,
              pageEnd: 4,
              charStart: 0,
              charEnd: 900,
              sectionTitle: "Distribution Layer",
            },
          },
        ],
        sourceDocuments: [
          { id: "demo_doc_1", title: "Architecture_Design_v2.pdf", mimeType: "application/pdf", pageCount: 18, authorityScore: 0.94 },
          { id: "demo_doc_2", title: "Websocket_Specs.pdf", mimeType: "application/pdf", pageCount: 24, authorityScore: 0.88 },
        ],
        confidenceBreakdown: {
          semanticMatch: contradiction ? 0.78 : 0.92,
          sourceAuthority: 0.91,
          contextualFit: contradiction ? 0.62 : 0.86,
          crossSourceAgreement: contradiction ? 0.55 : 0.72,
          overall: contradiction ? 0.71 : 0.86,
        },
        whySelected:
          "Selected because the evidence directly references the claim’s key terms and contains an explicit architecture statement supporting it.",
        contradiction: contradiction
          ? { exists: true, explanation: contradiction }
          : { exists: false },
      },
      retrievalTrace: {
        rewrittenQuery: content,
        reranked: true,
        pipeline: [
          { id: cuidLike("step"), type: "QUERY_REWRITE", stepIndex: 0, input: { originalQuery: content }, output: { rewrittenQuery: content }, metrics: { latencyMs: 60 }, startedAt: createdAt, finishedAt: createdAt },
          { id: cuidLike("step"), type: "VECTOR_SEARCH", stepIndex: 1, input: { topK: 40 }, output: { hitCount: 12 }, metrics: { latencyMs: 40 }, startedAt: createdAt, finishedAt: createdAt },
          { id: cuidLike("step"), type: "RERANKING", stepIndex: 2, input: { method: "demo" }, output: { reranked: true }, metrics: { latencyMs: 30 }, startedAt: createdAt, finishedAt: createdAt },
          { id: cuidLike("step"), type: "EVIDENCE_SELECTION", stepIndex: 3, input: { selected: 12 }, output: { selected: 1 }, metrics: { latencyMs: 20 }, startedAt: createdAt, finishedAt: createdAt },
          { id: cuidLike("step"), type: "ANSWER_GENERATION", stepIndex: 4, input: { model: "demo" }, output: { tokens: 220 }, metrics: { latencyMs: 200 }, startedAt: createdAt, finishedAt: createdAt },
        ],
      },
      reviews: { comments: [], statusHistory: [] },
    });

    s.inspectionsByClaimId[claim1Id] = buildInspection(claim1Id, "Redis reduces cross-node websocket broadcast overhead.");
    s.inspectionsByClaimId[claim2Id] = buildInspection(
      claim2Id,
      "Kafka provides better durability for high-throughput event streaming.",
      "Another source suggests that durability-first configurations may conflict with low-latency requirements in some websocket broadcast architectures.",
    );

    return { researchCard };
  },

  getInspection(claimId: string): ClaimInspectionResponse {
    const s = init();
    const payload = s.inspectionsByClaimId[claimId];
    if (payload) return payload;

    // fallback minimal payload
    return {
      claim: {
        id: claimId,
        text: "Unknown demo claim",
        confidence: 0.5,
        status: "UNREVIEWED",
        citations: [],
      },
      evidence: {
        retrievedChunks: [],
        sourceDocuments: [],
        confidenceBreakdown: {
          semanticMatch: 0.5,
          sourceAuthority: 0.5,
          contextualFit: 0.5,
          crossSourceAgreement: 0.5,
          overall: 0.5,
        },
        whySelected: "Demo evidence is not available for this claim.",
        contradiction: { exists: false },
      },
      retrievalTrace: { reranked: false, pipeline: [] },
      reviews: { comments: [], statusHistory: [] },
    };
  },

  updateClaimStatus(claimId: string, status: ClaimStatus, note?: string) {
    const s = init();
    const existing = s.inspectionsByClaimId[claimId];
    if (!existing) return;
    existing.claim.status = status;
    existing.reviews.statusHistory.push({
      id: cuidLike("evt"),
      actorId: s.user.id,
      actorName: s.user.name,
      fromStatus: existing.reviews.statusHistory.at(-1)?.toStatus ?? "UNREVIEWED",
      toStatus: status,
      note,
      createdAt: nowIso(),
    });
  },

  addComment(claimId: string, body: string) {
    const s = init();
    const existing = s.inspectionsByClaimId[claimId];
    if (!existing) return;
    existing.reviews.comments.push({
      id: cuidLike("cmt"),
      authorId: s.user.id,
      authorName: s.user.name,
      body,
      createdAt: nowIso(),
    });
  },
};

