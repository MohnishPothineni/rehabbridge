import { FALLBACK_CASES, FALLBACK_CASE_SUMMARIES } from "./fallback-cases";
import type {
  ClinicianSpecialtyFilter,
  ComposioActionRequest,
  ComposioActionResponse,
  ComposioAuthorizeRequest,
  ComposioAuthorizeResponse,
  DeleteSessionResponse,
  LanguageCode,
  NearbyCliniciansResponse,
  ProtocolId,
  RedFlagIntake,
  ReferenceCaseSummary,
  SessionDetail,
  UploadUrlRequest,
  UploadUrlResponse,
  VoiceCapabilitiesResponse,
  VoiceCommandRequest,
  VoiceCommandResponse,
  VoiceSttResponse,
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

export async function sendVoiceCommand(
  req: VoiceCommandRequest,
): Promise<VoiceCommandResponse> {
  const res = await fetch(`${API_BASE}/api/voice/command`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    let message = `Voice command failed (${res.status}).`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      // Keep default status message.
    }
    throw new Error(message);
  }
  return (await res.json()) as VoiceCommandResponse;
}

export async function fetchVoiceCapabilities(): Promise<VoiceCapabilitiesResponse> {
  try {
    const res = await fetch(`${API_BASE}/api/voice/capabilities`, {
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as VoiceCapabilitiesResponse;
  } catch {
    return {
      speech_backend: "browser_fallback",
      stt_model: "browser_web_speech",
      tts_model: "browser_speech_synthesis",
      llm_model: "local_voice_fallback",
      gpu_speech_configured: false,
    };
  }
}

export async function transcribeVoiceAudio(
  blob: Blob,
  language: LanguageCode,
): Promise<VoiceSttResponse> {
  const res = await fetch(
    `${API_BASE}/api/voice/stt?language=${encodeURIComponent(language)}`,
    {
      method: "POST",
      headers: { "Content-Type": blob.type || "audio/webm" },
      body: blob,
    },
  );
  if (!res.ok) {
    let message = `Speech transcription failed (${res.status}).`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      // Keep default status message.
    }
    throw new Error(message);
  }
  return (await res.json()) as VoiceSttResponse;
}

export async function synthesizeVoiceAudio(
  text: string,
  language: LanguageCode,
): Promise<Blob> {
  const res = await fetch(`${API_BASE}/api/voice/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language }),
  });
  if (!res.ok) {
    throw new Error(`Speech synthesis failed (${res.status}).`);
  }
  return await res.blob();
}

export async function fetchNearbyClinicians(params: {
  query?: string;
  lat?: number;
  lon?: number;
  protocolId: ProtocolId;
  urgentOnly: boolean;
  specialty: ClinicianSpecialtyFilter;
  radiusKm?: number;
  limit?: number;
}): Promise<NearbyCliniciansResponse> {
  const qs = new URLSearchParams({
    protocol_id: params.protocolId,
    urgent_only: String(params.urgentOnly),
    specialty: params.specialty,
    radius_km: String(params.radiusKm ?? 15),
    limit: String(params.limit ?? 8),
  });
  if (params.query?.trim()) {
    qs.set("query", params.query.trim());
  }
  if (params.lat !== undefined && params.lon !== undefined) {
    qs.set("lat", String(params.lat));
    qs.set("lon", String(params.lon));
  }
  const res = await fetch(`${API_BASE}/api/clinicians/nearby?${qs.toString()}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    let message = `Clinic search failed (${res.status}).`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body.detail) message = body.detail;
    } catch {
      // Keep default status message.
    }
    throw new Error(message);
  }
  return (await res.json()) as NearbyCliniciansResponse;
}
