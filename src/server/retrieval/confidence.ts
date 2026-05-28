import type { ConfidenceLevel } from "@/types/domain";

export type ConfidenceBreakdown = {
  semanticMatch: number;
  sourceAuthority: number;
  contextualFit: number;
  crossSourceAgreement: number;
  overall: number;
};

export function levelFromScore(score: number): ConfidenceLevel {
  if (score >= 0.8) return "HIGH";
  if (score >= 0.55) return "MEDIUM";
  return "LOW";
}

export function computeConfidence(input: {
  similarities: number[];
  authorityScores: number[];
  claimText: string;
  evidenceTexts: string[];
  contradictionExists: boolean;
}): ConfidenceBreakdown {
  const semanticMatch =
    input.similarities.length > 0
      ? input.similarities.reduce((a, b) => a + b, 0) / input.similarities.length
      : 0.4;

  const sourceAuthority =
    input.authorityScores.length > 0
      ? input.authorityScores.reduce((a, b) => a + b, 0) / input.authorityScores.length
      : 0.6;

  const claimTokens = new Set(input.claimText.toLowerCase().split(/\W+/).filter(Boolean));
  const contextualFit =
    input.evidenceTexts.length === 0
      ? 0.3
      : input.evidenceTexts
          .map((text) => {
            const evidenceTokens = new Set(text.toLowerCase().split(/\W+/).filter(Boolean));
            const overlap = [...claimTokens].filter((t) => evidenceTokens.has(t)).length;
            return Math.min(1, overlap / Math.max(claimTokens.size, 1));
          })
          .reduce((a, b) => a + b, 0) / input.evidenceTexts.length;

  const uniqueDocs = new Set(input.evidenceTexts).size;
  const crossSourceAgreement = Math.min(1, uniqueDocs / Math.max(input.evidenceTexts.length, 1));

  let overall =
    semanticMatch * 0.35 +
    sourceAuthority * 0.25 +
    contextualFit * 0.25 +
    crossSourceAgreement * 0.15;

  if (input.contradictionExists) overall *= 0.75;

  return {
    semanticMatch: round(semanticMatch),
    sourceAuthority: round(sourceAuthority),
    contextualFit: round(contextualFit),
    crossSourceAgreement: round(crossSourceAgreement),
    overall: round(overall),
  };
}

function round(n: number) {
  return Math.round(n * 1000) / 1000;
}
