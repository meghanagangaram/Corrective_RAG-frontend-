export type PipelineStep =
  | "query_received"
  | "query_rewritten"
  | "retrieving"
  | "context_retrieved"
  | "generating"
  | "draft_ready"
  | "verifying"
  | "correction"
  | "final_answer"
  | "error";

export interface CheckResult {
  name: string;
  passed: boolean;
  score: number;
  reason: string;
}

export interface VerificationResult {
  passed: boolean;
  checks: CheckResult[];
  overall_score: number;
  action: string;
}

export interface RetrievedChunk {
  content: string;
  source: string;
  score: number;
}

export interface PipelineEvent {
  step: PipelineStep;
  message: string;
  data: Record<string, unknown>;
}

export interface QueryResponse {
  query: string;
  rewritten_query: string;
  answer: string;
  passed_verification: boolean;
  iterations: number;
  events: PipelineEvent[];
  retrieved_chunks: RetrievedChunk[];
  verification: VerificationResult | null;
}

export interface HealthResponse {
  status: string;
  documents_indexed: number;
  llm_configured: boolean;
}

const API_BASE = "/api";

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error("Backend unavailable");
  return res.json();
}

export async function sendQuery(query: string): Promise<QueryResponse> {
  const res = await fetch(`${API_BASE}/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Query failed");
  }
  return res.json();
}

export async function uploadDocument(file: File): Promise<{ message: string; chunks_added: number }> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${API_BASE}/upload`, { method: "POST", body: form });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Upload failed");
  }
  return res.json();
}

export async function seedSampleData(): Promise<{ message: string; chunks_added: number }> {
  const res = await fetch(`${API_BASE}/seed`, { method: "POST" });
  if (!res.ok) throw new Error("Failed to seed sample data");
  return res.json();
}
