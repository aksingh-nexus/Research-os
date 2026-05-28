export type ConfidenceLevel = "HIGH" | "MEDIUM" | "LOW";

export type ClaimStatus =
  | "UNREVIEWED"
  | "VERIFIED"
  | "WEAK_EVIDENCE"
  | "CONTRADICTED";

export type CitationReference = {
  citationId: string;
  label?: string | null;
};

export type Citation = {
  id: string;
  documentId: string;
  chunkId: string;
  quote?: string | null;
  charStart?: number | null;
  charEnd?: number | null;
  pageNumber?: number | null;
  label?: string | null;
};

export type Claim = {
  id: string;
  text: string;
  confidence: number;
  status: ClaimStatus;
  citations: CitationReference[];
  contradiction?: string;
};

export type ResearchCard = {
  id: string;
  answer: string;
  confidence: { level: ConfidenceLevel; score: number };
  claimsCount: number;
  contradictionCount: number;
  sourceCount: number;
  citations: Citation[];
  claims: Claim[];
  retrievalRunId: string;
  createdAt: string;
};

export type TraceStep = {
  id: string;
  type:
    | "QUERY_REWRITE"
    | "VECTOR_SEARCH"
    | "RERANKING"
    | "EVIDENCE_SELECTION"
    | "ANSWER_GENERATION";
  stepIndex: number;
  input?: unknown;
  output?: unknown;
  metrics?: unknown;
  startedAt: string;
  finishedAt?: string | null;
};

export type RetrievedChunkView = {
  id: string;
  documentId: string;
  chunkId: string;
  vectorRank?: number | null;
  rerankRank?: number | null;
  similarity?: number | null;
  rerankScore?: number | null;
  selectedAsEvidence: boolean;
  highlight?: unknown;
  chunk: {
    text: string;
    pageStart?: number | null;
    pageEnd?: number | null;
    charStart?: number | null;
    charEnd?: number | null;
    sectionTitle?: string | null;
  };
};

export type SourceDocument = {
  id: string;
  title: string;
  mimeType: string;
  pageCount?: number | null;
  authorityScore?: number | null;
};

export type ClaimComment = {
  id: string;
  authorId: string;
  authorName?: string | null;
  body: string;
  createdAt: string;
};

export type ClaimStatusEvent = {
  id: string;
  actorId: string;
  actorName?: string | null;
  fromStatus?: ClaimStatus | null;
  toStatus: ClaimStatus;
  note?: string | null;
  createdAt: string;
};

export type ClaimInspectionResponse = {
  claim: Claim;
  evidence: {
    retrievedChunks: RetrievedChunkView[];
    sourceDocuments: SourceDocument[];
    confidenceBreakdown: {
      semanticMatch: number;
      sourceAuthority: number;
      contextualFit: number;
      crossSourceAgreement: number;
      overall: number;
    };
    whySelected: string;
    contradiction?: { exists: boolean; explanation?: string };
  };
  retrievalTrace: {
    rewrittenQuery?: string;
    pipeline: TraceStep[];
    reranked: boolean;
  };
  reviews: {
    comments: ClaimComment[];
    statusHistory: ClaimStatusEvent[];
  };
};

export type SessionUser = {
  id: string;
  email: string;
  name: string | null;
};
