import { prisma } from "@/server/db/prisma";
import { requireSessionUser } from "@/server/auth/session";
import { requireWorkspaceMember } from "@/server/auth/rbac";
import { enqueueDocumentProcessing } from "@/server/queue/queues";
import { jsonError, jsonOk } from "@/server/http";
import { isDemoMode } from "@/server/demo/mode";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ documentId: string }> },
) {
  try {
    if (isDemoMode()) {
      const { documentId } = await params;
      return jsonOk({ documentId, status: "READY" });
    }
    const user = await requireSessionUser();
    const { documentId } = await params;

    const document = await prisma.document.findUnique({ where: { id: documentId } });
    if (!document) throw new Error("Document not found");

    await requireWorkspaceMember(user.id, document.workspaceId, "EDITOR");
    await enqueueDocumentProcessing(documentId);

    return jsonOk({ documentId, status: "PROCESSING" });
  } catch (error) {
    return jsonError(error);
  }
}
