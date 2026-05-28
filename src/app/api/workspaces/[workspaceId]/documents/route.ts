import { NextRequest } from "next/server";
import { prisma } from "@/server/db/prisma";
import { requireSessionUser } from "@/server/auth/session";
import { requireWorkspaceMember } from "@/server/auth/rbac";
import { jsonError, jsonOk } from "@/server/http";
import { isDemoMode } from "@/server/demo/mode";
import { demo } from "@/server/demo/store";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    if (isDemoMode()) {
      const { workspaceId } = await params;
      return jsonOk({ documents: demo.listDocuments(workspaceId) });
    }
    const user = await requireSessionUser();
    const { workspaceId } = await params;
    await requireWorkspaceMember(user.id, workspaceId);

    const documents = await prisma.document.findMany({
      where: { workspaceId, status: { not: "DELETED" } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        mimeType: true,
        status: true,
        sizeBytes: true,
        pageCount: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return jsonOk({
      documents: documents.map((d) => ({
        ...d,
        sizeBytes: d.sizeBytes.toString(),
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}
