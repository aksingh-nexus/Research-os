import { NextRequest } from "next/server";
import { prisma } from "@/server/db/prisma";
import { requireSessionUser } from "@/server/auth/session";
import { requireWorkspaceMember } from "@/server/auth/rbac";
import { jsonError, jsonOk, requireBody } from "@/server/http";
import { updateWorkspaceSchema } from "@/server/validation/workspace";
import { isDemoMode } from "@/server/demo/mode";
import { demo } from "@/server/demo/store";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    if (isDemoMode()) {
      await params;
      const body = requireBody(updateWorkspaceSchema, await req.json());
      const workspace = demo.createWorkspace(body.name);
      return jsonOk({ workspace });
    }
    const user = await requireSessionUser();
    const { workspaceId } = await params;
    await requireWorkspaceMember(user.id, workspaceId, "EDITOR");

    const body = requireBody(updateWorkspaceSchema, await req.json());
    const workspace = await prisma.workspace.update({
      where: { id: workspaceId },
      data: { name: body.name },
      select: { id: true, name: true, slug: true, updatedAt: true },
    });

    return jsonOk({ workspace });
  } catch (error) {
    return jsonError(error);
  }
}
