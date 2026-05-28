import { NextRequest } from "next/server";
import { prisma } from "@/server/db/prisma";
import { requireSessionUser } from "@/server/auth/session";
import { requireClaimAccess } from "@/server/auth/rbac";
import { refreshClaimInspectionCache } from "@/server/services/inspectionService";
import { jsonCreated, jsonError, jsonOk, requireBody } from "@/server/http";
import { createClaimCommentSchema } from "@/server/validation/claims";
import { isDemoMode } from "@/server/demo/mode";
import { demo } from "@/server/demo/store";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ claimId: string }> },
) {
  try {
    if (isDemoMode()) {
      const { claimId } = await params;
      const inspection = demo.getInspection(claimId);
      return jsonOk({ comments: inspection.reviews.comments });
    }
    const user = await requireSessionUser();
    const { claimId } = await params;
    await requireClaimAccess(user.id, claimId);

    const comments = await prisma.claimComment.findMany({
      where: { claimId },
      orderBy: { createdAt: "asc" },
      include: { author: { select: { id: true, name: true, email: true } } },
    });

    return jsonOk({ comments });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ claimId: string }> },
) {
  try {
    if (isDemoMode()) {
      const { claimId } = await params;
      const body = requireBody(createClaimCommentSchema, await req.json());
      demo.addComment(claimId, body.body);
      return jsonCreated({ inspection: demo.getInspection(claimId) });
    }
    const user = await requireSessionUser();
    const { claimId } = await params;
    const { claim } = await requireClaimAccess(user.id, claimId);
    const body = requireBody(createClaimCommentSchema, await req.json());

    const comment = await prisma.claimComment.create({
      data: {
        workspaceId: claim.workspaceId,
        claimId,
        authorId: user.id,
        body: body.body,
      },
      include: { author: { select: { id: true, name: true, email: true } } },
    });

    const inspection = await refreshClaimInspectionCache(claimId);
    return jsonCreated({ comment, inspection });
  } catch (error) {
    return jsonError(error);
  }
}
