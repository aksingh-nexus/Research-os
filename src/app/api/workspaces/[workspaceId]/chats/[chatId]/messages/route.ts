import { NextRequest } from "next/server";
import { prisma } from "@/server/db/prisma";
import { requireSessionUser } from "@/server/auth/session";
import { requireWorkspaceMember } from "@/server/auth/rbac";
import { runRetrievalAndGenerate } from "@/server/retrieval/pipeline";
import { toResearchCardDto } from "@/server/mappers/researchCard";
import { jsonCreated, jsonError, jsonOk, requireBody } from "@/server/http";
import { sendMessageSchema } from "@/server/validation/chat";
import { isDemoMode } from "@/server/demo/mode";
import { demo } from "@/server/demo/store";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string; chatId: string }> },
) {
  try {
    if (isDemoMode()) {
      const { workspaceId, chatId } = await params;
      return jsonOk({ messages: demo.listMessages(workspaceId, chatId) });
    }
    const user = await requireSessionUser();
    const { workspaceId, chatId } = await params;
    await requireWorkspaceMember(user.id, workspaceId);

    const messages = await prisma.message.findMany({
      where: { chatId, workspaceId },
      orderBy: { createdAt: "asc" },
      include: {
        researchCard: {
          include: {
            claims: { include: { citations: true } },
            citations: true,
          },
        },
      },
    });

    return jsonOk({
      messages: messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        isStreaming: m.isStreaming,
        createdAt: m.createdAt,
        researchCard: m.researchCard ? toResearchCardDto(m.researchCard) : null,
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string; chatId: string }> },
) {
  try {
    if (isDemoMode()) {
      const { workspaceId, chatId } = await params;
      const body = requireBody(sendMessageSchema, await req.json());
      const result = demo.sendMessage(workspaceId, chatId, body.content);
      return jsonCreated({ researchCard: result.researchCard });
    }
    const user = await requireSessionUser();
    const { workspaceId, chatId } = await params;
    await requireWorkspaceMember(user.id, workspaceId, "EDITOR");

    const body = requireBody(sendMessageSchema, await req.json());

    const userMessage = await prisma.message.create({
      data: {
        workspaceId,
        chatId,
        role: "USER",
        content: body.content,
      },
    });

    const assistantMessage = await prisma.message.create({
      data: {
        workspaceId,
        chatId,
        role: "ASSISTANT",
        content: "",
        isStreaming: true,
      },
    });

    const result = await runRetrievalAndGenerate({
      workspaceId,
      chatId,
      userId: user.id,
      userMessageId: userMessage.id,
      assistantMessageId: assistantMessage.id,
      question: body.content,
    });

    const card = await prisma.researchCard.findUnique({
      where: { id: result.researchCard.id },
      include: { claims: { include: { citations: true } }, citations: true },
    });

    return jsonCreated({
      userMessage,
      assistantMessage: { id: assistantMessage.id },
      researchCard: card ? toResearchCardDto(card) : null,
    });
  } catch (error) {
    return jsonError(error);
  }
}
