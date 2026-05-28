import WorkspaceClient from "@/app/workspace/WorkspaceClient";

export default async function WorkspaceByIdPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  return <WorkspaceClient initialWorkspaceId={workspaceId} />;
}

