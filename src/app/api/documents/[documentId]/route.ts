import { prisma } from "@/server/db/prisma";
import { requireSessionUser } from "@/server/auth/session";
import { requireWorkspaceMember } from "@/server/auth/rbac";
import { deleteObject } from "@/server/storage/objectStore";
import { jsonError, jsonOk } from "@/server/http";
import { isDemoMode } from "@/server/demo/mode";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ documentId: string }> },
) {
  try {
    if (isDemoMode()) {
      return jsonOk({ ok: true });
    }
    const user = await requireSessionUser();
    const { documentId } = await params;

    const document = await prisma.document.findUnique({ where: { id: documentId } });
    if (!document) return jsonOk({ ok: true });

    await requireWorkspaceMember(user.id, document.workspaceId, "EDITOR");

    await deleteObject(document.objectKey);
    if (document.extractedTextObjectKey) {
      await deleteObject(document.extractedTextObjectKey);
    }

    await prisma.document.update({
      where: { id: documentId },
      data: { status: "DELETED" },
    });

    return jsonOk({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
