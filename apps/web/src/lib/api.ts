import { FALLBACK_CASES, FALLBACK_CASE_SUMMARIES } from "./fallback-cases";
import type { ReferenceCaseSummary, SessionDetail } from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

export async function fetchReferenceCases(): Promise<{
  cases: ReferenceCaseSummary[];
  source: "api" | "bundled_fallback";
}> {
  try {
    const res = await fetch(`${API_BASE}/api/cases`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as ReferenceCaseSummary[];
    return { cases: data, source: "api" };
  } catch {
    return { cases: FALLBACK_CASE_SUMMARIES, source: "bundled_fallback" };
  }
}

export async function fetchSessionDetail(id: string): Promise<{
  session: SessionDetail | null;
  source: "api" | "bundled_fallback";
}> {
  try {
    const res = await fetch(`${API_BASE}/api/sessions/${encodeURIComponent(id)}`, {
      cache: "no-store",
    });
    if (res.status === 404) return { session: null, source: "api" };
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as SessionDetail;
    return { session: data, source: "api" };
  } catch {
    return {
      session: FALLBACK_CASES[id] ?? null,
      source: "bundled_fallback",
    };
  }
}
