import { NextRequest } from "next/server";
import { prisma } from "@/server/db/prisma";
import { requireSessionUser } from "@/server/auth/session";
import { requireWorkspaceMember } from "@/server/auth/rbac";
import { jsonCreated, jsonError, jsonOk, requireBody } from "@/server/http";
import { createChatSchema } from "@/server/validation/chat";
import { isDemoMode } from "@/server/demo/mode";
import { demo } from "@/server/demo/store";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    if (isDemoMode()) {
      const { workspaceId } = await params;
      return jsonOk({ chats: demo.listChats(workspaceId) });
    }
    const user = await requireSessionUser();
    const { workspaceId } = await params;
    await requireWorkspaceMember(user.id, workspaceId);

    const chats = await prisma.chat.findMany({
      where: { workspaceId },
      orderBy: { lastActivityAt: "desc" },
      select: { id: true, title: true, lastActivityAt: true, createdAt: true },
    });

    return jsonOk({ chats });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> },
) {
  try {
    if (isDemoMode()) {
      const { workspaceId } = await params;
      const body = requireBody(createChatSchema, await req.json().catch(() => ({})));
      const chat = demo.createChat(workspaceId, body.title);
      return jsonCreated({ chat: { id: chat.id, title: chat.title, createdAt: chat.createdAt } });
    }
    const user = await requireSessionUser();
    const { workspaceId } = await params;
    await requireWorkspaceMember(user.id, workspaceId, "EDITOR");

    const body = requireBody(createChatSchema, await req.json().catch(() => ({})));
    const chat = await prisma.chat.create({
      data: {
        workspaceId,
        createdById: user.id,
        title: body.title ?? "New conversation",
      },
      select: { id: true, title: true, createdAt: true },
    });

    return jsonCreated({ chat });
  } catch (error) {
    return jsonError(error);
  }
}
