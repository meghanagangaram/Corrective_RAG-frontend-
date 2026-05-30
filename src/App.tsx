import { useCallback, useEffect, useState, useRef } from "react";
import {
  fetchHealth,
  QueryResponse,
  sendQuery,
  seedSampleData,
  uploadDocument,
  RetrievedChunk,
} from "./api/client";
import PipelineStatus from "./components/PipelineStatus";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  response?: QueryResponse;
}

export default function App() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [lastResponse, setLastResponse] = useState<QueryResponse | null>(null);
  const [docsIndexed, setDocsIndexed] = useState(0);
  const [llmConfigured, setLlmConfigured] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Modal state for viewing chunks
  const [activeChunk, setActiveChunk] = useState<RetrievedChunk | null>(null);

  // Chat scroll anchor
  const chatEndRef = useRef<HTMLDivElement>(null);

  const refreshHealth = useCallback(async () => {
    try {
      const health = await fetchHealth();
      setDocsIndexed(health.documents_indexed);
      setLlmConfigured(health.llm_configured);
    } catch {
      setDocsIndexed(0);
      setLlmConfigured(false);
    }
  }, []);

  useEffect(() => {
    refreshHealth();
  }, [refreshHealth]);

  // Scroll to bottom on new messages
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSubmit = async () => {
    const trimmed = query.trim();
    if (!trimmed || loading) return;

    setError(null);
    setLoading(true);
    setQuery("");
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);

    try {
      const response = await sendQuery(trimmed);
      setLastResponse(response);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: response.answer, response },
      ]);
      await refreshHealth();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleUpload = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const res = await uploadDocument(file);
      await refreshHealth();
      // Add system message
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `📂 File uploaded successfully: ${res.message}` },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSeed = async () => {
    setUploading(true);
    setError(null);
    try {
      const res = await seedSampleData();
      await refreshHealth();
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `🌱 Knowledge base seeded: ${res.message}` },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Seed failed");
    } finally {
      setUploading(false);
    }
  };

  const handleChunkClick = (chunk: RetrievedChunk) => {
    setActiveChunk(chunk);
  };

  return (
    <div className="app">
      {/* Header */}
      <header className="header">
        <h1>
          Corrective <span>RAG</span>
        </h1>
        <div className="status-badges">
          <span className={`badge ${docsIndexed > 0 ? "ok" : "warn"}`}>
            {docsIndexed} chunks indexed
          </span>
          <span className={`badge ${llmConfigured ? "ok" : "warn"}`}>
            {llmConfigured ? "OpenAI connected" : "LLM local fallback"}
          </span>
        </div>
      </header>

      {/* Main Chat Area */}
      <main className="main">
        <div className="chat-area">
          {messages.length === 0 && (
            <div className="empty-state">
              <div className="empty-state-icon">🛡️</div>
              <h2>Corrective RAG Pipeline</h2>
              <p>
                Ask a question from your indexed documents. The engine will retrieve context,
                verify it with the 4-check critic layer (Relevance, Grounding, Hallucination, Consistency),
                and loop automatically to correct and refine the query/answer until optimal.
              </p>
              <div style={{ marginTop: "1.5rem" }} className="upload-row">
                <button className="btn-secondary" onClick={handleSeed} disabled={uploading}>
                  🌱 Load Sample Knowledge
                </button>
              </div>
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} className={`message ${msg.role}`}>
              {msg.role === "assistant" && msg.response && (
                <div
                  className={`meta ${msg.response.passed_verification ? "pass" : "fail"}`}
                >
                  {msg.response.passed_verification
                    ? "✓ Verified Answer"
                    : `⚠ Best Effort (${msg.response.iterations} iteration${
                        msg.response.iterations > 1 ? "s" : ""
                      })`}
                </div>
              )}
              <div style={{ whiteSpace: "pre-wrap" }}>{msg.content}</div>
            </div>
          ))}
          {loading && (
            <div className="message assistant">
              <span className="loading-dots">Running corrective RAG pipeline</span>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {error && (
          <div className="error-toast">
            <span>⚠ Error:</span> {error}
          </div>
        )}

        {/* Input Bar */}
        <div className="input-bar">
          <textarea
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your query... (Press Enter to send)"
            rows={2}
            disabled={loading}
          />
          <button onClick={handleSubmit} disabled={loading || !query.trim()}>
            Submit
          </button>
        </div>
      </main>

      {/* Sidebar Panel */}
      <aside className="sidebar">
        <div className="sidebar-section">
          <h3><span></span>Knowledge Management</h3>
          <div className="upload-row">
            <label className="btn-secondary" style={{ cursor: "pointer" }}>
              📁 {uploading ? "Uploading…" : "Upload File"}
              <input
                type="file"
                accept=".txt,.pdf,.md"
                hidden
                disabled={uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleUpload(file);
                  e.target.value = "";
                }}
              />
            </label>
            <button
              className="btn-secondary"
              onClick={handleSeed}
              disabled={uploading}
            >
              🌱 Seed Data
            </button>
          </div>
        </div>

        {/* Real-time Flowchart and Step logger */}
        <PipelineStatus
          response={lastResponse}
          loading={loading}
          onChunkClick={handleChunkClick}
        />
      </aside>

      {/* Beautiful Modal for viewing chunks */}
      {activeChunk && (
        <div className="modal-overlay" onClick={() => setActiveChunk(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h4 className="modal-title">
                📄 Context Source: <strong>{activeChunk.source}</strong>
              </h4>
              <button className="modal-close" onClick={() => setActiveChunk(null)}>
                ✕
              </button>
            </div>
            <div style={{ marginBottom: "1rem", fontSize: "0.8rem", color: "var(--accent)" }}>
              Similarity Score: <strong>{(activeChunk.score * 100).toFixed(1)}%</strong>
            </div>
            <div className="modal-body">{activeChunk.content}</div>
          </div>
        </div>
      )}
    </div>
  );
}
