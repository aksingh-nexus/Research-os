"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import CenterPanel from "@/components/CenterPanel";
import EvidencePanel from "@/components/EvidencePanel";
import styles from "./workspace.module.css";
import { api } from "@/lib/api";
import type { ClaimInspectionResponse, ResearchCard } from "@/types/domain";

type WorkspaceItem = { id: string; name: string };

export default function WorkspaceClient(props: {
  initialWorkspaceId?: string;
  initialChatId?: string;
  initialCenterView?: "empty" | "conversation" | "documents";
}) {
  const router = useRouter();

  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(props.initialWorkspaceId ?? null);
  const [activeChatId, setActiveChatId] = useState<string | null>(props.initialChatId ?? null);
  const [chats, setChats] = useState<{ id: string; title: string | null }[]>([]);
  const [centerView, setCenterView] = useState<"empty" | "conversation" | "documents">(props.initialCenterView ?? "empty");
  const [rightView, setRightView] = useState<"empty" | "claims" | "trace" | "sources">("empty");
  const [researchCard, setResearchCard] = useState<ResearchCard | null>(null);
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(null);
  const [inspection, setInspection] = useState<ClaimInspectionResponse | null>(null);
  const [embeddingsIndexed, setEmbeddingsIndexed] = useState(0);
  const [documents, setDocuments] = useState<{ id: string; title: string; status: string }[]>([]);
  const [authReady, setAuthReady] = useState(false);

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? null,
    [workspaces, activeWorkspaceId],
  );

  const loadWorkspaceData = useCallback(async (workspaceId: string) => {
    const [stats, docs, chatList] = await Promise.all([
      api.workspaces.stats(workspaceId),
      api.workspaces.documents(workspaceId),
      api.workspaces.chats(workspaceId),
    ]);
    setEmbeddingsIndexed(stats.embeddingsIndexed);
    setDocuments(docs.documents.map((d) => ({ id: d.id, title: d.title, status: d.status })));
    setChats(chatList.chats);
  }, []);

  const bootstrap = useCallback(async () => {
    try {
      const me = await api.auth.me().catch(() => ({ user: null }));
      if (!me.user) {
        window.location.href = "/auth/login";
        return;
      }

      const { workspaces: list } = await api.workspaces.list();
      setWorkspaces(list.map((w) => ({ id: w.id, name: w.name })));

      if (!activeWorkspaceId && list[0]) {
        setActiveWorkspaceId(list[0].id);
        router.replace(`/workspace/${list[0].id}`);
      }
      setAuthReady(true);
    } catch {
      window.location.href = "/auth/login";
    }
  }, [activeWorkspaceId, router]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (activeWorkspaceId) void loadWorkspaceData(activeWorkspaceId);
  }, [activeWorkspaceId, loadWorkspaceData]);

  const handleSelectWorkspace = async (workspaceId: string) => {
    setActiveWorkspaceId(workspaceId);
    setActiveChatId(null);
    setCenterView("empty");
    setRightView("empty");
    setResearchCard(null);
    setInspection(null);
    router.push(`/workspace/${workspaceId}`);
    await loadWorkspaceData(workspaceId);
  };

  const handleNewConversation = async () => {
    if (!activeWorkspaceId) return;
    const { chat } = await api.workspaces.createChat(activeWorkspaceId, "New conversation");
    setActiveChatId(chat.id);
    setCenterView("conversation");
    setRightView("empty");
    setResearchCard(null);
    setInspection(null);
    router.push(`/workspace/${activeWorkspaceId}/chat/${chat.id}`);
    const { chats: updated } = await api.workspaces.chats(activeWorkspaceId);
    setChats(updated);
  };

  const handleSendMessage = async (content: string) => {
    if (!activeWorkspaceId || !activeChatId) return;
    const result = await api.workspaces.sendMessage(activeWorkspaceId, activeChatId, content);
    if (result.researchCard) {
      setResearchCard(result.researchCard);
      if (result.researchCard.claims[0]) {
        setSelectedClaimId(result.researchCard.claims[0].id);
      }
    }
  };

  const handleInspectClaim = async (
    claimId: string,
    mode: "claims" | "trace" | "sources" = "claims",
  ) => {
    setSelectedClaimId(claimId);
    setRightView(mode);
    const payload = await api.claims.inspection(claimId);
    setInspection(payload);
  };

  const handleUploadDocument = async (file: File) => {
    if (!activeWorkspaceId) return;
    await api.workspaces.uploadDocument(activeWorkspaceId, file);
    await loadWorkspaceData(activeWorkspaceId);
  };

  if (!authReady) {
    return <div className={styles.workspaceContainer}>Loading workspace…</div>;
  }

  return (
    <div className={styles.workspaceContainer}>
      <Sidebar
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        activeWorkspaceName={activeWorkspace?.name ?? null}
        chats={chats}
        embeddingsIndexed={embeddingsIndexed}
        onSelectWorkspace={handleSelectWorkspace}
        onBack={() => {
          setActiveWorkspaceId(null);
          setActiveChatId(null);
          setCenterView("empty");
          setRightView("empty");
          router.push("/workspace");
        }}
        onNewConversation={handleNewConversation}
        onViewDocuments={() => {
          setCenterView("documents");
          if (activeWorkspaceId) router.push(`/workspace/${activeWorkspaceId}/documents`);
        }}
        onSelectChat={(chatId) => {
          setActiveChatId(chatId);
          setCenterView("conversation");
          if (activeWorkspaceId) router.push(`/workspace/${activeWorkspaceId}/chat/${chatId}`);
        }}
      />
      <CenterPanel
        activeProject={activeWorkspace?.name ?? null}
        view={centerView}
        researchCard={researchCard}
        documents={documents}
        onAction={(action) => {
          if (action === "claims" && selectedClaimId)
            void handleInspectClaim(selectedClaimId, "claims");
          if (action === "trace" && selectedClaimId)
            void handleInspectClaim(selectedClaimId, "trace");
          if (action === "sources" && selectedClaimId)
            void handleInspectClaim(selectedClaimId, "sources");
        }}
        onSendMessage={handleSendMessage}
        onInspectClaim={(claimId) => void handleInspectClaim(claimId, "claims")}
        onUploadDocument={(file) => void handleUploadDocument(file)}
      />
      <EvidencePanel
        view={rightView}
        inspection={inspection}
        onClose={() => {
          setRightView("empty");
          setInspection(null);
        }}
        onSubmitReview={async (status, note) => {
          if (!selectedClaimId) return;
          await api.claims.updateStatus(selectedClaimId, status, note);
          const payload = await api.claims.inspection(selectedClaimId);
          setInspection(payload);
        }}
      />
    </div>
  );
}

