const TARGET_TOKENS = 900;
const OVERLAP_TOKENS = 175;

function estimateTokens(text: string) {
  return Math.ceil(text.length / 4);
}

export type TextChunk = {
  text: string;
  chunkIndex: number;
  tokenCount: number;
  overlapWithPrev: number | null;
  charStart: number;
  charEnd: number;
  pageStart?: number;
  pageEnd?: number;
};

export function chunkText(fullText: string, pageMarkers?: { page: number; offset: number }[]): TextChunk[] {
  const normalized = fullText.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const paragraphs = normalized.split(/\n{2,}/);
  const chunks: TextChunk[] = [];
  let buffer = "";
  let charCursor = 0;
  let chunkIndex = 0;
  let overlapWithPrev: number | null = null;

  const flush = (overlapFromPrev?: string) => {
    const text = (overlapFromPrev ?? "") + buffer.trim();
    if (!text) return;

    const charStart = charCursor;
    const charEnd = charStart + text.length;
    const tokenCount = estimateTokens(text);

    const pageStart = pageMarkers?.findLast((m) => m.offset <= charStart)?.page;
    const pageEnd = pageMarkers?.findLast((m) => m.offset <= charEnd)?.page;

    chunks.push({
      text,
      chunkIndex,
      tokenCount,
      overlapWithPrev,
      charStart,
      charEnd,
      pageStart,
      pageEnd,
    });

    chunkIndex += 1;
    charCursor = charEnd;
    overlapWithPrev = OVERLAP_TOKENS;

    const words = text.split(/\s+/);
    const overlapWordCount = Math.max(1, Math.floor(OVERLAP_TOKENS * 0.75));
    buffer = words.slice(-overlapWordCount).join(" ") + "\n\n";
  };

  for (const paragraph of paragraphs) {
    const candidate = buffer ? `${buffer}\n\n${paragraph}` : paragraph;
    if (estimateTokens(candidate) > TARGET_TOKENS && buffer) {
      flush();
      buffer = paragraph;
    } else {
      buffer = candidate;
    }
  }

  if (buffer.trim()) flush();

  return chunks;
}
