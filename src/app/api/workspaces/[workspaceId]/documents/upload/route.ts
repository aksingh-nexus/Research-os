import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/server/db/prisma";
import { requireSessionUser } from "@/server/auth/session";
import { requireWorkspaceMember } from "@/server/auth/rbac";
import { jsonCreated, jsonError, requireBody } from "@/server/http";
import { buildObjectKey, getUploadSignedUrl } from "@/server/storage/objectStore";
import { enqueueDocumentProcessing } from "@/server/queue/queues";
import { isDemoMode } from "@/server/demo/mode";
import { AppError } from "@/server/errors";

const uploadInitSchema = z.object({
  filename: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(120),
  sizeBytes: z.number().int().positive().max(50 * 1024 * 1024),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    if (isDemoMode()) {
      throw new AppError("DEMO_DISABLED", "Uploads are disabled in Demo Mode.", 400);
    }
    const user = await requireSessionUser();
    const { workspaceId } = await params;
    await requireWorkspaceMember(user.id, workspaceId, "EDITOR");

    const body = requireBody(uploadInitSchema, await req.json());
    const document = await prisma.document.create({
      data: {
        workspaceId,
        uploadedById: user.id,
        title: body.filename,
        mimeType: body.mimeType,
        sizeBytes: BigInt(body.sizeBytes),
        objectKey: "pending",
        sourceType: body.mimeType,
      },
    });

    const objectKey = buildObjectKey(workspaceId, document.id, body.filename);
    await prisma.document.update({ where: { id: document.id }, data: { objectKey } });

    const { getEnv } = await import("@/server/config/env");
    const useS3 = Boolean(
      getEnv().S3_BUCKET && getEnv().S3_ACCESS_KEY_ID && getEnv().S3_SECRET_ACCESS_KEY,
    );
    const uploadUrl = useS3
      ? await getUploadSignedUrl(objectKey, body.mimeType)
      : `/api/workspaces/${workspaceId}/documents/upload?documentId=${document.id}`;

    return jsonCreated({
      documentId: document.id,
      uploadUrl,
      objectKey,
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    if (isDemoMode()) {
      throw new AppError("DEMO_DISABLED", "Uploads are disabled in Demo Mode.", 400);
    }
    const user = await requireSessionUser();
    const { workspaceId } = await params;
    await requireWorkspaceMember(user.id, workspaceId, "EDITOR");

    const { searchParams } = new URL(req.url);
    const documentId = searchParams.get("documentId");
    if (!documentId) throw new Error("documentId required");

    const document = await prisma.document.findFirst({
      where: { id: documentId, workspaceId },
    });
    if (!document) throw new Error("Document not found");

    const buffer = Buffer.from(await req.arrayBuffer());
    const { putObject } = await import("@/server/storage/objectStore");
    await putObject(document.objectKey, buffer, document.mimeType);

    try {
      await enqueueDocumentProcessing(document.id);
    } catch {
      const { processDocument } = await import("@/server/services/documentService");
      await processDocument(document.id);
    }

    return jsonCreated({ documentId: document.id, status: "PROCESSING" });
  } catch (error) {
    return jsonError(error);
  }
}
