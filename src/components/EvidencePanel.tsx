"use client";

import { useState } from "react";
import styles from "./EvidencePanel.module.css";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import type { ClaimInspectionResponse } from "@/types/domain";

interface EvidencePanelProps {
  view: "empty" | "claims" | "trace" | "sources";
  inspection: ClaimInspectionResponse | null;
  onClose: () => void;
  onSubmitReview: (status: string, note?: string) => Promise<void>;
}

export default function EvidencePanel({ view, inspection, onClose, onSubmitReview }: EvidencePanelProps) {
  const [status, setStatus] = useState("VERIFIED");
  const [note, setNote] = useState("");

  if (view === "empty") {
    return <aside className={styles.evidencePanelEmpty} />;
  }

  const breakdown = inspection?.evidence.confidenceBreakdown;
  const claim = inspection?.claim;

  return (
    <aside className={styles.evidencePanel}>
      <header className={styles.header}>
        <h2 className={styles.title}>
          {view === "claims" && "Evidence & Analysis"}
          {view === "trace" && "Retrieval Trace"}
          {view === "sources" && "Source Documents"}
        </h2>
        <button className={styles.closeBtn} type="button" onClick={onClose}>
          ×
        </button>
      </header>

      <div className={styles.scrollContent}>
        {view === "claims" && inspection && (
          <>
            <section className={styles.section}>
              <div className={styles.claimOverview}>
                <span className={styles.statusBadgeHigh}>
                  {(claim?.confidence ?? 0) >= 0.8 ? "High" : (claim?.confidence ?? 0) >= 0.55 ? "Medium" : "Low"}{" "}
                  Confidence ({(claim?.confidence ?? 0).toFixed(2)})
                </span>
                <p className={styles.claimText}>&quot;{claim?.text}&quot;</p>
              </div>
            </section>

            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>Retrieved Chunks</h3>
              {inspection.evidence.retrievedChunks.map((chunk) => (
                <div key={chunk.id} className={styles.chunk}>
                  <p className={styles.chunkText}>{chunk.chunk.text.slice(0, 500)}</p>
                  <div className={styles.chunkMeta}>
                    Source {chunk.documentId.slice(0, 6)} · Relevance:{" "}
                    {chunk.similarity ? (chunk.similarity * 100).toFixed(0) : "—"}%
                  </div>
                </div>
              ))}
            </section>

            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>Confidence Breakdown</h3>
              <div className={styles.confidenceChart}>
                {[
                  ["Semantic Match", breakdown?.semanticMatch],
                  ["Source Authority", breakdown?.sourceAuthority],
                  ["Contextual Fit", breakdown?.contextualFit],
                  ["Cross-source Agreement", breakdown?.crossSourceAgreement],
                ].map(([label, value]) => {
                  const pct = Math.round((Number(value) || 0) * 100);
                  return (
                    <div key={label as string} className={styles.chartBar}>
                      <div className={styles.barLabel}>{label}</div>
                      <div className={styles.barTrackWrapper}>
                        <div className={styles.barTrack}>
                          <div className={styles.barFill} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                      <div className={styles.barValue}>{pct}%</div>
                    </div>
                  );
                })}
              </div>
            </section>

            {inspection.evidence.contradiction?.exists && (
              <section className={styles.sectionAlert}>
                <div className={styles.alertHeader}>
                  <h3 className={styles.alertTitle}>Contradiction Found</h3>
                </div>
                <p className={styles.alertText}>{inspection.evidence.contradiction.explanation}</p>
              </section>
            )}

            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>Team Review</h3>
              <div className={styles.reviewBox}>
                {inspection.reviews.comments.map((comment) => (
                  <div key={comment.id} className={styles.reviewComment}>
                    <strong>{comment.authorName ?? comment.authorId}:</strong> {comment.body}
                  </div>
                ))}
                <div className={styles.statusSelector}>
                  <select
                    className={styles.select}
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="VERIFIED">Approve Claim</option>
                    <option value="WEAK_EVIDENCE">Weak Evidence</option>
                    <option value="CONTRADICTED">Reject Claim</option>
                    <option value="UNREVIEWED">Unreviewed</option>
                  </select>
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => void onSubmitReview(status, note || undefined)}
                  >
                    <Check className="w-4 h-4 mr-2" /> Submit
                  </Button>
                </div>
                <input
                  className={styles.select}
                  placeholder="Optional review note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </section>
          </>
        )}

        {view === "sources" && inspection && (
          <>
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>Source Documents</h3>
              {inspection.evidence.sourceDocuments.map((doc) => (
                <div key={doc.id} className={styles.sourceDoc}>
                  <div className={styles.docInfo}>
                    <span className={styles.docName}>{doc.title}</span>
                    <span className={styles.docPage}>{doc.pageCount ? `${doc.pageCount} pages` : "—"}</span>
                  </div>
                  <span className={styles.score}>
                    Score: {(doc.authorityScore ?? 0).toFixed(2)}
                  </span>
                </div>
              ))}
            </section>

            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>Why Selected</h3>
              <p className={styles.explanation}>{inspection.evidence.whySelected}</p>
            </section>
          </>
        )}

        {view === "trace" && inspection && (
          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>Retrieval Path</h3>
            {inspection.retrievalTrace.rewrittenQuery && (
              <p className={styles.explanation}>
                <strong>Rewritten query:</strong> {inspection.retrievalTrace.rewrittenQuery}
              </p>
            )}
            <div className={styles.pipeline}>
              {inspection.retrievalTrace.pipeline.map((step, idx) => (
                <div key={step.id} style={{ display: "contents" }}>
                  {idx > 0 && <div className={styles.pipelineArrow}>→</div>}
                  <div className={styles.pipelineStep}>{step.type.replaceAll("_", " ")}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {!inspection && <p className={styles.explanation}>Select a claim to load inspection evidence.</p>}
      </div>
    </aside>
  );
}
