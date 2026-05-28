import { NextRequest } from "next/server";
import { prisma } from "@/server/db/prisma";
import { requireSessionUser } from "@/server/auth/session";
import { requireWorkspaceMember } from "@/server/auth/rbac";
import { runRetrievalAndGenerate } from "@/server/retrieval/pipeline";
import { toResearchCardDto } from "@/server/mappers/researchCard";
import { jsonError, requireBody } from "@/server/http";
import { sendMessageSchema } from "@/server/validation/chat";
import { isDemoMode } from "@/server/demo/mode";
import { demo } from "@/server/demo/store";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string; chatId: string }> },
) {
  try {
    if (isDemoMode()) {
      const { workspaceId, chatId } = await params;
      const body = requireBody(sendMessageSchema, await req.json());
      const result = demo.sendMessage(workspaceId, chatId, body.content);

      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode(`event: researchCard.final\ndata: ${JSON.stringify({ researchCard: result.researchCard })}\n\n`));
          controller.close();
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }
    const user = await requireSessionUser();
    const { workspaceId, chatId } = await params;
    await requireWorkspaceMember(user.id, workspaceId, "EDITOR");
    const body = requireBody(sendMessageSchema, await req.json());

    const userMessage = await prisma.message.create({
      data: { workspaceId, chatId, role: "USER", content: body.content },
    });

    const assistantMessage = await prisma.message.create({
      data: { workspaceId, chatId, role: "ASSISTANT", content: "", isStreaming: true },
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (event: string, data: unknown) => {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        };

        try {
          send("message.created", { userMessageId: userMessage.id, assistantMessageId: assistantMessage.id });

          let buffer = "";
          const result = await runRetrievalAndGenerate({
            workspaceId,
            chatId,
            userId: user.id,
            userMessageId: userMessage.id,
            assistantMessageId: assistantMessage.id,
            question: body.content,
            onDelta: async (delta) => {
              buffer += delta;
              send("researchCard.delta", { messageId: assistantMessage.id, delta });
              if (buffer.length > 200) {
                await prisma.message.update({
                  where: { id: assistantMessage.id },
                  data: { content: buffer },
                });
                buffer = "";
              }
            },
          });

          const card = await prisma.researchCard.findUnique({
            where: { id: result.researchCard.id },
            include: { claims: { include: { citations: true } }, citations: true },
          });

          send("researchCard.final", {
            researchCard: card ? toResearchCardDto(card) : null,
          });
        } catch (error) {
          send("error", { message: error instanceof Error ? error.message : "Stream failed" });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
