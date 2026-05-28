import { requireSessionUser } from "@/server/auth/session";
import { requireClaimAccess } from "@/server/auth/rbac";
import { getClaimInspection } from "@/server/services/inspectionService";
import { jsonError, jsonOk } from "@/server/http";
import { isDemoMode } from "@/server/demo/mode";
import { demo } from "@/server/demo/store";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ claimId: string }> },
) {
  try {
    if (isDemoMode()) {
      const { claimId } = await params;
      return jsonOk(demo.getInspection(claimId));
    }
    const user = await requireSessionUser();
    const { claimId } = await params;
    await requireClaimAccess(user.id, claimId);

    const inspection = await getClaimInspection(claimId);
    return jsonOk(inspection);
  } catch (error) {
    return jsonError(error);
  }
}
