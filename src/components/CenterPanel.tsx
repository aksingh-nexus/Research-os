"use client";

import * as React from "react";
import styles from "./CenterPanel.module.css";
import { AdvancedChatInput, type FileAttachment } from "@/components/ui/advanced-ai-chat-input";
import { Button } from "@/components/ui/button";
import { FileText, Link, Mic } from "lucide-react";
import type { ResearchCard } from "@/types/domain";

interface CenterPanelProps {
  activeProject: string | null;
  view: "empty" | "conversation" | "documents";
  researchCard: ResearchCard | null;
  documents: { id: string; title: string; status: string }[];
  onAction: (action: "claims" | "trace" | "sources") => void;
  onSendMessage: (content: string) => Promise<void>;
  onInspectClaim: (claimId: string) => void;
  onUploadDocument: (file: File) => Promise<void>;
}

export default function CenterPanel({
  activeProject,
  view,
  researchCard,
  documents,
  onAction,
  onSendMessage,
  onInspectClaim,
  onUploadDocument,
}: CenterPanelProps) {
  const [inputValue, setInputValue] = React.useState("");
  const [files, setFiles] = React.useState<FileAttachment[]>([]);
  const [sending, setSending] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleAddFile = () => fileInputRef.current?.click();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onUploadDocument(file);
    e.target.value = "";
  };

  const handleRemoveFile = (id: string | number) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleSend = async () => {
    if (!inputValue.trim() || sending) return;
    setSending(true);
    try {
      await onSendMessage(inputValue.trim());
      setInputValue("");
      setFiles([]);
    } finally {
      setSending(false);
    }
  };

  const actionIcons = [
    <Button key="link" variant="ghost" size="icon" aria-label="Upload document" onClick={handleAddFile}>
      <Link className="h-4 w-4 text-muted-foreground" />
    </Button>,
    <Button key="mic" variant="ghost" size="icon" aria-label="Use microphone">
      <Mic className="h-4 w-4 text-muted-foreground" />
    </Button>,
  ];

  if (!activeProject || view === "empty") {
    return <main className={styles.centerPanelEmpty} />;
  }

  if (view === "documents") {
    return (
      <main className={styles.centerPanel}>
        <header className={styles.header}>
          <div className={styles.logo}>ProofLayer AI</div>
        </header>
        <div className={styles.content}>
          <h1 className={styles.mainTitle}>Project Documents</h1>
          <p className={styles.introText}>Documents uploaded to {activeProject}</p>
          <input ref={fileInputRef} type="file" hidden onChange={handleFileChange} />
          <ul className={styles.docList}>
            {documents.map((doc) => (
              <li key={doc.id} className={styles.docItem}>
                📄 {doc.title} <span style={{ opacity: 0.6 }}>({doc.status})</span>
              </li>
            ))}
          </ul>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.centerPanel}>
      <header className={styles.header}>
        <div className={styles.logo}>ProofLayer AI</div>
        <div className={styles.headerActions}>
          <span className={styles.syncStatus}>{sending ? "Generating…" : "synced"}</span>
        </div>
      </header>

      <div className={styles.scrollWrapper}>
        <div className={styles.content}>
          {researchCard ? (
            <div className={styles.aiCard}>
              <div className={styles.cardMain}>
                <p className={styles.aiText}>{researchCard.answer}</p>

                <div className={styles.metricsRow}>
                  <span className={styles.metric}>
                    <strong>Confidence:</strong> {researchCard.confidence.level} (
                    {researchCard.confidence.score.toFixed(2)})
                  </span>
                  <span className={styles.metric}>
                    <strong>Sources:</strong> {researchCard.sourceCount}
                  </span>
                  <span className={styles.metric}>
                    <strong>Claims:</strong> {researchCard.claimsCount}
                  </span>
                  <span className={styles.metricAlert}>
                    <strong>Contradictions:</strong> {researchCard.contradictionCount}
                  </span>
                </div>

                <div className={styles.actionRow}>
                  <button className={styles.cardBtn} type="button" onClick={() => onAction("claims")}>
                    Inspect All Claims
                  </button>
                  <button className={styles.cardBtn} type="button" onClick={() => onAction("trace")}>
                    View Trace
                  </button>
                  <button className={styles.cardBtn} type="button" onClick={() => onAction("sources")}>
                    Open Sources
                  </button>
                </div>
              </div>

              <div className={styles.claimsListHeader}>Claims</div>
              <div className={styles.claimsList}>
                {researchCard.claims.map((claim) => (
                  <div key={claim.id} className={styles.claimItemRow}>
                    <p className={styles.claimTextRow}>{claim.text}</p>
                    <button
                      className={styles.inspectLink}
                      type="button"
                      onClick={() => onInspectClaim(claim.id)}
                    >
                      Inspect
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className={styles.introText}>Ask a question to generate a research card from workspace documents.</p>
          )}
        </div>
      </div>

      <div className="w-full px-4 pt-4 flex flex-col items-center shrink-0 bg-white" style={{ paddingBottom: "48px" }}>
        <input ref={fileInputRef} type="file" hidden onChange={handleFileChange} />
        <div className="w-full max-w-[800px]">
          <AdvancedChatInput
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Ask a follow-up question or attach documents..."
            files={files}
            onFileRemove={handleRemoveFile}
            onSend={handleSend}
            actionIcons={actionIcons}
            textareaProps={{
              onKeyDown: (e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              },
            }}
          />
        </div>
      </div>
    </main>
  );
}
