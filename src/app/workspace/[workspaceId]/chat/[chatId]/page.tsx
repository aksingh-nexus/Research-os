import WorkspaceClient from "@/app/workspace/WorkspaceClient";

export default async function WorkspaceChatPage({
  params,
}: {
  params: Promise<{ workspaceId: string; chatId: string }>;
}) {
  const { workspaceId, chatId } = await params;
  return <WorkspaceClient initialWorkspaceId={workspaceId} initialChatId={chatId} />;
}

