import { FALLBACK_CASES, FALLBACK_CASE_SUMMARIES } from "./fallback-cases";
import type {
  ComposioActionRequest,
  ComposioActionResponse,
  ComposioAuthorizeRequest,
  ComposioAuthorizeResponse,
  DeleteSessionResponse,
  RedFlagIntake,
  ReferenceCaseSummary,
  SessionDetail,
  UploadUrlRequest,
  UploadUrlResponse,
} from "./types";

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

export async function createSession(intake: RedFlagIntake): Promise<SessionDetail> {
  const res = await fetch(`${API_BASE}/api/sessions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(intake),
  });
  if (!res.ok) {
    let message = `Request failed (${res.status}).`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      // Keep default status message.
    }
    throw new Error(message);
  }
  return (await res.json()) as SessionDetail;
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

export async function requestUploadUrl(
  sessionId: string,
  req: UploadUrlRequest,
): Promise<UploadUrlResponse> {
  const res = await fetch(`${API_BASE}/api/sessions/${encodeURIComponent(sessionId)}/upload-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    let message = `Upload authorization failed (${res.status}).`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      // Keep default status message.
    }
    throw new Error(message);
  }
  return (await res.json()) as UploadUrlResponse;
}

export async function uploadClipToPresignedUrl(
  upload: UploadUrlResponse,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<void> {
  if (typeof XMLHttpRequest !== "undefined") {
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(upload.method, upload.upload_url, true);
      for (const [key, value] of Object.entries(upload.required_headers)) {
        xhr.setRequestHeader(key, value);
      }
      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable && evt.total > 0) {
          onProgress?.(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(100);
          resolve();
          return;
        }
        let message = `Video upload failed (${xhr.status}).`;
        try {
          const body = JSON.parse(xhr.responseText) as { detail?: string };
          if (body.detail) message = body.detail;
        } catch {
          // Ignore non-JSON error responses from S3.
        }
        reject(new Error(message));
      };
      xhr.onerror = () => reject(new Error("Network error during video upload. Please try again."));
      xhr.onabort = () => reject(new Error("Video upload canceled."));
      xhr.send(file);
    });
    return;
  }

  const res = await fetch(upload.upload_url, {
    method: upload.method,
    headers: upload.required_headers,
    body: file,
  });
  if (!res.ok) {
    let message = `Video upload failed (${res.status}).`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      // Ignore non-JSON error responses from S3.
    }
    throw new Error(message);
  }
  onProgress?.(100);
}

export async function deleteSession(sessionId: string): Promise<DeleteSessionResponse> {
  const res = await fetch(`${API_BASE}/api/sessions/${encodeURIComponent(sessionId)}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    let message = `Delete failed (${res.status}).`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      // Keep default status message.
    }
    throw new Error(message);
  }
  return (await res.json()) as DeleteSessionResponse;
}

export async function startSessionAnalysis(
  sessionId: string,
): Promise<{ session_id: string; status: string }> {
  const res = await fetch(`${API_BASE}/api/sessions/${encodeURIComponent(sessionId)}/analyze`, {
    method: "POST",
  });
  if (!res.ok) {
    let message = `Analysis failed to start (${res.status}).`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      // Keep default status message.
    }
    throw new Error(message);
  }
  return (await res.json()) as { session_id: string; status: string };
}

export function getSessionEventsUrl(sessionId: string): string {
  return `${API_BASE}/api/sessions/${encodeURIComponent(sessionId)}/events`;
}

export async function executeComposioActions(
  sessionId: string,
  req: ComposioActionRequest,
): Promise<ComposioActionResponse> {
  const res = await fetch(
    `${API_BASE}/api/sessions/${encodeURIComponent(sessionId)}/actions/composio`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    },
  );
  if (!res.ok) {
    let message = `Care action failed (${res.status}).`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      // Keep default status message.
    }
    throw new Error(message);
  }
  return (await res.json()) as ComposioActionResponse;
}

export async function authorizeComposioToolkit(
  sessionId: string,
  req: ComposioAuthorizeRequest,
): Promise<ComposioAuthorizeResponse> {
  const res = await fetch(
    `${API_BASE}/api/sessions/${encodeURIComponent(sessionId)}/actions/composio/authorize`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    },
  );
  if (!res.ok) {
    let message = `OAuth linking failed (${res.status}).`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      // Keep default status message.
    }
    throw new Error(message);
  }
  return (await res.json()) as ComposioAuthorizeResponse;
}
