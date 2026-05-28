import styles from "./Sidebar.module.css";

interface SidebarProps {
  workspaces: { id: string; name: string }[];
  activeWorkspaceId: string | null;
  activeWorkspaceName: string | null;
  chats: { id: string; title: string | null }[];
  embeddingsIndexed: number;
  onSelectWorkspace: (workspaceId: string) => void;
  onBack: () => void;
  onNewConversation: () => void;
  onViewDocuments: () => void;
  onSelectChat: (chatId: string) => void;
}

export default function Sidebar({
  workspaces,
  activeWorkspaceId,
  activeWorkspaceName,
  chats,
  embeddingsIndexed,
  onSelectWorkspace,
  onBack,
  onNewConversation,
  onViewDocuments,
  onSelectChat,
}: SidebarProps) {
  return (
    <aside className={styles.sidebar}>
      {!activeWorkspaceId ? (
        <div className={styles.projectsSection}>
          <div className={styles.projectsHeader}>
            <span className={styles.projectsTitle}>Workspaces</span>
          </div>

          <ul className={styles.projectList}>
            {workspaces.map((workspace) => (
              <li
                key={workspace.id}
                className={styles.projectItem}
                onClick={() => onSelectWorkspace(workspace.id)}
              >
                <span className={styles.folderIcon}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                  </svg>
                </span>
                {workspace.name}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className={styles.projectView}>
          <div className={styles.projectTop}>
            <button className={styles.backBtn} onClick={onBack} type="button">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
            </button>
            <h2 className={styles.projectHeaderName}>{activeWorkspaceName}</h2>
          </div>

          <div className={styles.projectMenu}>
            <div className={styles.menuItem} onClick={onNewConversation}>
              <span className={styles.icon}>💬</span>
              New Conversation
            </div>
            <div className={styles.menuItem} onClick={onViewDocuments}>
              <span className={styles.icon}>📄</span>
              Documents
            </div>
          </div>

          <div className={styles.conversationsList}>
            <h3 className={styles.sectionTitle}>Conversations</h3>
            {chats.map((chat) => (
              <div
                key={chat.id}
                className={styles.convoItem}
                onClick={() => onSelectChat(chat.id)}
              >
                {chat.title ?? "Untitled conversation"}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className={styles.footerSection}>
        <div className={styles.statusIndicator}>
          <div className={styles.orangeDot} />
          <span>{embeddingsIndexed.toLocaleString()} embeddings indexed</span>
        </div>
      </div>
    </aside>
  );
}
