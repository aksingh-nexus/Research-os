import { prisma } from "@/server/db/prisma";
import { requireSessionUser } from "@/server/auth/session";
import { requireWorkspaceMember } from "@/server/auth/rbac";
import { jsonError, jsonOk } from "@/server/http";
import { isDemoMode } from "@/server/demo/mode";
import { demo } from "@/server/demo/store";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    if (isDemoMode()) {
      const { workspaceId } = await params;
      return jsonOk(demo.getStats(workspaceId));
    }
    const user = await requireSessionUser();
    const { workspaceId } = await params;
    await requireWorkspaceMember(user.id, workspaceId);

    const embeddingsIndexed = await prisma.documentChunk.count({
      where: { workspaceId },
    });

    return jsonOk({ embeddingsIndexed });
  } catch (error) {
    return jsonError(error);
  }
}
