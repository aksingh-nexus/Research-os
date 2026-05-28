import pdfParse from "pdf-parse";

export async function extractTextFromBuffer(
  buffer: Buffer,
  mimeType: string,
  filename: string,
): Promise<{ text: string; pageCount?: number }> {
  const lower = filename.toLowerCase();

  if (mimeType.startsWith("text/") || lower.endsWith(".txt") || lower.endsWith(".md")) {
    return { text: buffer.toString("utf8") };
  }

  if (mimeType === "application/pdf" || lower.endsWith(".pdf")) {
    const parsed = await pdfParse(buffer);
    return { text: parsed.text, pageCount: parsed.numpages };
  }

  throw new Error(`Unsupported file type: ${mimeType}`);
}
