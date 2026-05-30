import { QueryResponse, RetrievedChunk } from "../api/client";

interface Props {
  response: QueryResponse | null;
  loading: boolean;
  onChunkClick: (chunk: RetrievedChunk) => void;
}

export default function PipelineStatus({ response, loading, onChunkClick }: Props) {
  const events = response?.events ?? [];
  const verification = response?.verification;

  // Helper to determine the state of each flowchart node based on events
  const hasStep = (stepName: string) => events.some((e) => e.step === stepName);
  const getLatestEvent = () => (events.length > 0 ? events[events.length - 1] : null);
  const latestEvent = getLatestEvent();

  // Nodes visual states
  const isQueryActive = loading && (!latestEvent || latestEvent.step === "query_received");
  const isQueryDone = hasStep("query_received");

  const isRewriterActive = loading && latestEvent?.step === "query_rewritten";
  const isRewriterDone = hasStep("query_rewritten");

  const isRetrieverActive = loading && latestEvent?.step === "retrieving";
  const isRetrieverDone = hasStep("context_retrieved");

  const isContextDone = hasStep("context_retrieved");

  const isGeneratorActive = loading && latestEvent?.step === "generating";
  const isGeneratorDone = hasStep("draft_ready");

  const isVerifyActive = loading && latestEvent?.step === "verifying";
  const isVerifyPassed = response?.passed_verification === true;
  const isVerifyFailed = response && response.passed_verification === false;

  const isCorrectionActive = hasStep("correction") || (isVerifyFailed && !loading);

  return (
    <div className="pipeline-list">
      <div className="pipeline-header">
        <h3 style={{ margin: 0, fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--muted)" }}>
          Execution Pipeline
        </h3>
        {response && (
          <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>
            Iterations: <strong>{response.iterations}</strong>
          </span>
        )}
      </div>

      {/* --- WORKFLOW FLOWCHART DIAGRAM --- */}
      <div className="flowchart-container">
        {/* Node 1: User Query */}
        <div className={`flowchart-node ${isQueryActive ? "active" : isQueryDone ? "success-node" : ""}`}>
          💬 1. User Query
        </div>
        <div className={`flowchart-arrow ${isQueryDone ? "active" : ""}`}>↓</div>

        {/* Node 2: Query Rewriter */}
        <div className={`flowchart-node ${isRewriterActive ? "active" : isRewriterDone ? "success-node" : ""}`}>
          ⚙️ 2. Query Rewriting
        </div>
        <div className={`flowchart-arrow ${isRewriterDone ? "active" : ""}`}>↓</div>

        {/* Node 3: Retriever */}
        <div className={`flowchart-node ${isRetrieverActive ? "active" : isRetrieverDone ? "success-node" : ""}`}>
          🔍 3. Context Retriever
        </div>
        <div className={`flowchart-arrow ${isRetrieverDone ? "active" : ""}`}>↓</div>

        {/* Node 4: Retrieved Context */}
        <div className={`flowchart-node ${isContextDone ? "success-node" : ""}`}>
          📂 4. Retrieved Context
        </div>
        <div className={`flowchart-arrow ${isContextDone ? "active" : ""}`}>↓</div>

        {/* Node 5: Generator */}
        <div className={`flowchart-node ${isGeneratorActive ? "active" : isGeneratorDone ? "success-node" : ""}`}>
          🧠 5. LLM Generator
        </div>
        <div className={`flowchart-arrow ${isGeneratorDone ? "active" : ""}`}>↓</div>

        {/* Node 6: Critic Layer */}
        <div className={`flowchart-node ${
          isVerifyActive ? "active" : 
          isVerifyPassed ? "success-node" : 
          isVerifyFailed ? "fail-node" : ""
        }`}>
          🛡️ 6. Verification / Critic
        </div>
        <div className={`flowchart-arrow ${(isVerifyPassed || isVerifyFailed) ? "active" : ""}`}>↓</div>

        {/* Node 7: Split Branch Decisions */}
        <div className="flowchart-split">
          <div className={`flowchart-node ${isVerifyPassed ? "success-node" : ""}`}>
            🏆 PASS: Answer
          </div>
          <div className={`flowchart-node ${isCorrectionActive ? "warn-node" : ""}`}>
            🔄 FAIL: Correct & Loop
          </div>
        </div>
      </div>

      {/* --- RUNNING STATE INDICATOR --- */}
      {!response && !loading && (
        <p style={{ color: "var(--muted)", fontSize: "0.85rem", margin: "1rem 0", textAlign: "center" }}>
          Pipeline details will render dynamically during execution.
        </p>
      )}

      {/* --- DETAILED PIPELINE EVENTS TRACKING --- */}
      {events.map((event, i) => {
        const isLast = i === events.length - 1;
        const isCorrection = event.step === "correction";
        const isFinal = event.step === "final_answer";
        const isVerify = event.step === "verifying" && !!event.data?.checks;

        let stateClass = "done";
        if (isLast && loading) stateClass = "active";
        if (isCorrection && !response?.passed_verification) stateClass = "fail";

        return (
          <div key={i} className={`pipeline-step ${stateClass}`}>
            <div className="step-dot" />
            <div className="step-content">
              <strong>
                {event.step === "query_received" && "1. User Query Received"}
                {event.step === "query_rewritten" && "2. Query Understood & Analyzed"}
                {event.step === "retrieving" && "3. Querying Vector Knowledge Base"}
                {event.step === "context_retrieved" && "4. Context Chunks Retrieved"}
                {event.step === "generating" && "5. Processing Draft with LLM"}
                {event.step === "draft_ready" && "6. Draft Answer Generated"}
                {event.step === "verifying" && "7. Verification Critic Layer"}
                {event.step === "correction" && "8. Correction Action Triggered"}
                {event.step === "final_answer" && "9. Final Answer Pipeline Out"}
                {![
                  "query_received",
                  "query_rewritten",
                  "retrieving",
                  "context_retrieved",
                  "generating",
                  "draft_ready",
                  "verifying",
                  "correction",
                  "final_answer",
                ].includes(event.step) && event.step}
              </strong>
              <span>{event.message}</span>

              {/* Show rewritten query */}
              {event.step === "query_rewritten" && !!event.data?.rewritten_query && (
                <div className="chunk-card" style={{ marginTop: "0.5rem", cursor: "default" }}>
                  <span className="chunk-badge">Search:</span>
                  {String(event.data.rewritten_query)}
                </div>
              )}

              {/* Show retrieved chunks */}
              {event.step === "context_retrieved" && response?.retrieved_chunks && (
                <div className="chunks-container">
                  {response.retrieved_chunks.map((chunk, j) => (
                    <div
                      key={j}
                      className="chunk-card"
                      onClick={() => onChunkClick(chunk)}
                      title="Click to view full chunk"
                    >
                      <span className="chunk-badge">[{chunk.score.toFixed(2)}]</span>
                      {chunk.source}: {chunk.content}
                    </div>
                  ))}
                </div>
              )}

              {/* Show details for verifying step */}
              {isVerify && verification && (
                <div className="critic-grid">
                  {verification.checks.map((check) => (
                    <div
                      key={check.name}
                      className={`critic-card ${check.passed ? "pass" : "fail"}`}
                    >
                      <div className={`critic-card-header ${check.passed ? "pass" : "fail"}`}>
                        <strong>{check.name}</strong>
                        <span>{(check.score * 100).toFixed(0)}%</span>
                      </div>
                      <div className="critic-card-reason">
                        {check.reason}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Show final warning info */}
              {isFinal && (
                <div
                  style={{
                    marginTop: "0.5rem",
                    fontSize: "0.8rem",
                    fontWeight: 600,
                    color: response?.passed_verification ? "var(--success)" : "var(--warning)",
                  }}
                >
                  {response?.passed_verification
                    ? "✓ SECURE PASS — delivered to user"
                    : "⚠ WARNING — returned best available draft (verification failed)"}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
