export default async function WorkspaceSettingsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  return (
    <div style={{ padding: 24 }}>
      <h1 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Workspace settings</h1>
      <p style={{ opacity: 0.7 }}>Workspace: {workspaceId}</p>
      <p style={{ marginTop: 12, opacity: 0.8 }}>
        This page is intentionally lightweight. Most inspection happens in the right-side panel.
      </p>
      <a href={`/workspace/${workspaceId}`} style={{ display: "inline-block", marginTop: 16, textDecoration: "underline" }}>
        Back to workspace
      </a>
    </div>
  );
}

