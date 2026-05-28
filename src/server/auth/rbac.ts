import type { WorkspaceRole } from "@prisma/client";
import { prisma } from "@/server/db/prisma";
import { AppError } from "@/server/errors";
import { isDemoMode } from "@/server/demo/mode";
import { demo } from "@/server/demo/store";

const ROLE_RANK: Record<WorkspaceRole, number> = {
  VIEWER: 1,
  EDITOR: 2,
  OWNER: 3,
};

export async function requireWorkspaceMember(
  userId: string,
  workspaceId: string,
  minRole: WorkspaceRole = "VIEWER",
) {
  if (isDemoMode()) {
    return { id: "demo_member", workspaceId, userId, role: "OWNER" as WorkspaceRole, createdAt: new Date(), updatedAt: new Date() };
  }
  const member = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
  });

  if (!member) {
    throw new AppError("FORBIDDEN", "You do not have access to this workspace.", 403);
  }

  if (ROLE_RANK[member.role] < ROLE_RANK[minRole]) {
    throw new AppError("FORBIDDEN", "Insufficient workspace permissions.", 403);
  }

  return member;
}

export async function requireClaimAccess(userId: string, claimId: string) {
  if (isDemoMode()) {
    // validate claim exists in demo store by trying to hydrate
    const inspection = demo.getInspection(claimId);
    if (!inspection?.claim?.id) throw new AppError("NOT_FOUND", "Claim not found.", 404);
    const member = await requireWorkspaceMember(userId, demo.listWorkspaces()[0]!.id);
    return { claim: { id: claimId, workspaceId: demo.listWorkspaces()[0]!.id, researchCardId: "demo_card", retrievalRunId: "demo_run" }, member };
  }
  const claim = await prisma.claim.findUnique({
    where: { id: claimId },
    select: { id: true, workspaceId: true, researchCardId: true, retrievalRunId: true },
  });

  if (!claim) throw new AppError("NOT_FOUND", "Claim not found.", 404);

  const member = await requireWorkspaceMember(userId, claim.workspaceId);
  return { claim, member };
}
