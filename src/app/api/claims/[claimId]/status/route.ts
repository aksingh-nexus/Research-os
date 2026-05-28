import { NextRequest } from "next/server";
import { prisma } from "@/server/db/prisma";
import { requireSessionUser } from "@/server/auth/session";
import { requireClaimAccess } from "@/server/auth/rbac";
import { refreshClaimInspectionCache } from "@/server/services/inspectionService";
import { jsonError, jsonOk, requireBody } from "@/server/http";
import { updateClaimStatusSchema } from "@/server/validation/claims";
import { isDemoMode } from "@/server/demo/mode";
import { demo } from "@/server/demo/store";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ claimId: string }> },
) {
  try {
    if (isDemoMode()) {
      const { claimId } = await params;
      const body = requireBody(updateClaimStatusSchema, await req.json());
      demo.updateClaimStatus(claimId, body.status, body.note);
      return jsonOk({ inspection: demo.getInspection(claimId) });
    }
    const user = await requireSessionUser();
    const { claimId } = await params;
    const { claim, member } = await requireClaimAccess(user.id, claimId);
    if (member.role === "VIEWER") {
      const { AppError } = await import("@/server/errors");
      throw new AppError("FORBIDDEN", "Viewers cannot update claim status.", 403);
    }
    const body = requireBody(updateClaimStatusSchema, await req.json());

    const updated = await prisma.$transaction(async (tx) => {
      const current = await tx.claim.findUnique({ where: { id: claimId } });
      if (!current) throw new Error("Claim not found");

      const next = await tx.claim.update({
        where: { id: claimId },
        data: { status: body.status },
      });

      await tx.claimStatusEvent.create({
        data: {
          workspaceId: claim.workspaceId,
          claimId,
          actorId: user.id,
          fromStatus: current.status,
          toStatus: body.status,
          note: body.note,
        },
      });

      return next;
    });

    const inspection = await refreshClaimInspectionCache(claimId);
    return jsonOk({ claim: updated, inspection });
  } catch (error) {
    return jsonError(error);
  }
}
