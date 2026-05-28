import { prisma } from "@/server/db/prisma";
import { requireSessionUser } from "@/server/auth/session";
import { requireWorkspaceMember } from "@/server/auth/rbac";
import { jsonError, jsonOk } from "@/server/http";
import { isDemoMode } from "@/server/demo/mode";
import { demo } from "@/server/demo/store";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ citationId: string }> },
) {
  try {
    if (isDemoMode()) {
      const { citationId } = await params;
      const ws = demo.listWorkspaces()[0]!;
      await Promise.resolve(ws);
      return jsonOk({
        citation: {
          id: citationId,
          label: "[demo]",
          quote: "Demo citation quote",
          charStart: null,
          charEnd: null,
          pageNumber: null,
        },
        chunk: {
          id: "demo_chunk",
          workspaceId: ws.id,
          documentId: "demo_doc_1",
          pageStart: 1,
          pageEnd: 1,
          charStart: 0,
          charEnd: 400,
          sectionTitle: "Demo Section",
          tokenCount: 120,
          chunkIndex: 0,
          overlapWithPrev: 0,
          text: "This is demo chunk text used for citation inspection.",
          embedding: null,
          language: "en",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        document: {
          id: "demo_doc_1",
          title: "Architecture_Design_v2.pdf",
          mimeType: "application/pdf",
          pageCount: 18,
        },
        claimId: null,
        retrievedChunk: null,
      });
    }
    const user = await requireSessionUser();
    const { citationId } = await params;

    const citation = await prisma.citation.findUnique({
      where: { id: citationId },
      include: {
        chunk: true,
        document: true,
        retrievedChunk: true,
        claim: true,
      },
    });

    if (!citation) throw new Error("Citation not found");
    await requireWorkspaceMember(user.id, citation.workspaceId);

    return jsonOk({
      citation: {
        id: citation.id,
        label: citation.label,
        quote: citation.quote,
        charStart: citation.charStart,
        charEnd: citation.charEnd,
        pageNumber: citation.pageNumber,
      },
      chunk: citation.chunk,
      document: {
        id: citation.document.id,
        title: citation.document.title,
        mimeType: citation.document.mimeType,
        pageCount: citation.document.pageCount,
      },
      claimId: citation.claimId,
      retrievedChunk: citation.retrievedChunk,
    });
  } catch (error) {
    return jsonError(error);
  }
}
