"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertOctagon,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  Copy,
  ExternalLink,
  FileText,
  Layers,
  Mail,
  MapPin,
  Pause,
  Play,
  Printer,
  ShieldAlert,
  Trash2,
  Upload,
  Video,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useAccessibility } from "./AccessibilityProvider";
import { AngleTraceChart } from "./AngleTraceChart";
import { BoardHeader } from "./BoardHeader";
import { CameraRecorderModal } from "./CameraRecorderModal";
import { ClinicianLocator } from "./ClinicianLocator";
import { GoniometerCanvas } from "./GoniometerCanvas";
import { PipelineTraceDrawer } from "./PipelineTraceDrawer";
import { ProtocolGuideCard } from "./ProtocolGuideCard";
import { useVoiceAssistant, useVoicePageTools } from "./VoiceAssistantProvider";
import {
  getLocalizedDrillGuide,
  getLocalizedProtocolGuide,
} from "@/lib/exercise-guides";
import { getUiStrings } from "@/lib/i18n";
import {
  authorizeComposioToolkit,
  deleteSession,
  executeComposioActions,
  fetchSessionDetail,
  getSessionEventsUrl,
  requestUploadUrl,
  startSessionAnalysis,
  uploadClipToPresignedUrl,
} from "@/lib/api";
import { getAdjacentEventTime, interpolatePoseFrame } from "@/lib/pose-interpolation";
import type {
  CareActionType,
  ClinicianResult,
  ComposioToolkit,
  DeleteSessionResponse,
  PipelineTrace,
  SessionDetail,
  VoicePageContext,
  VoiceToolCall,
} from "@/lib/types";

const MAX_UPLOAD_BYTES = 30 * 1024 * 1024;
const ACTIVE_ANALYSIS_STATUSES = new Set([
  "queued",
  "gpu_provisioning",
  "gpu_running",
  "tavily_retrieval",
  "nemotron_reasoning",
]);
const PRE_ANALYSIS_STAGES = new Set([
  "safety_gate",
  "upload_url_issued",
  "uploaded",
]);

function resolveVideoMime(file: File): string | null {
  const raw = file.type.split(";", 1)[0].trim().toLowerCase();
  if (raw === "video/mp4" || raw === "video/quicktime" || raw === "video/webm") return raw;
  if (raw === "") {
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".mp4")) return "video/mp4";
    if (lower.endsWith(".mov")) return "video/quicktime";
    if (lower.endsWith(".webm")) return "video/webm";
  }
  return null;
}

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(bytes < 1024 * 1024 ? 2 : 1)} MB`;
}

function formatMetricValue(label: string, value: number): string {
  const lower = label.toLowerCase();
  if (lower.includes("(s)") || lower.includes("(s ")) return `${value.toFixed(1)}s`;
  if (lower.includes("(%")) return `${value.toFixed(1)}%`;
  return `${value.toFixed(1)}°`;
}

interface SessionStudioProps {
  session: SessionDetail;
  dataSource: "api" | "bundled_fallback";
}

type DossierTab = "summary" | "evidence" | "care";

interface StageEventItem {
  stage: string;
  status: string;
  detail?: string;
  nebius_job_id?: string;
  ts?: string;
}

export function SessionStudio({ session: initialSession, dataSource }: SessionStudioProps) {
  const { language } = useAccessibility();
  const { speak, stopSpeaking, speaking } = useVoiceAssistant();
  const t = getUiStrings(language);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [session, setSession] = useState<SessionDetail>(initialSession);
  const [traceOpen, setTraceOpen] = useState(false);
  const [traceState, setTraceState] = useState<PipelineTrace>(initialSession.trace);
  const [tab, setTab] = useState<DossierTab>("summary");
  const [expandedDrills, setExpandedDrills] = useState<Record<string, boolean>>({});
  const [clinicianModalOpen, setClinicianModalOpen] = useState(false);
  const openClinicianBtnRef = useRef<HTMLButtonElement | null>(null);
  const closeClinicianModal = useCallback(() => {
    setClinicianModalOpen(false);
    requestAnimationFrame(() => openClinicianBtnRef.current?.focus());
  }, []);
  const [recorderOpen, setRecorderOpen] = useState(false);
  const openRecorderBtnRef = useRef<HTMLButtonElement | null>(null);
  const closeRecorder = useCallback(() => {
    setRecorderOpen(false);
    requestAnimationFrame(() => openRecorderBtnRef.current?.focus());
  }, []);
  const [copiedLink, setCopiedLink] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [printing, setPrinting] = useState(false);
  const toggleDrill = (title: string) => {
    setExpandedDrills((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  useEffect(() => {
    const onBefore = () => setPrinting(true);
    const onAfter = () => setPrinting(false);
    window.addEventListener("beforeprint", onBefore);
    window.addEventListener("afterprint", onAfter);
    return () => {
      window.removeEventListener("beforeprint", onBefore);
      window.removeEventListener("afterprint", onAfter);
    };
  }, []);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard?.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(false);
    }
  };

  const handlePrint = () => {
    setPrinting(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  };
  const [careMode, setCareMode] = useState<"demo_workspace" | "user_oauth">("demo_workspace");
  const [skeletonOnly, setSkeletonOnly] = useState(true);
  const careOptionsRef = useRef({ careMode, skeletonOnly, recipientEmail });
  careOptionsRef.current = { careMode, skeletonOnly, recipientEmail };
  const [careBusy, setCareBusy] = useState(false);
  const [careError, setCareError] = useState<string | null>(null);
  const [careReceipts, setCareReceipts] = useState<PipelineTrace["composio"]>([]);
  const [oauthLink, setOauthLink] = useState<{
    toolkit: ComposioToolkit;
    redirectUrl: string;
    isDemoPreview: boolean;
  } | null>(null);

  const handleRunCareActions = async (actions: CareActionType[]) => {
    if (careBusy || actions.length === 0) return;
    const opts = careOptionsRef.current;
    setCareError(null);
    setCareBusy(true);
    try {
      const res = await executeComposioActions(session.id, {
        actions,
        mode: opts.careMode,
        skeleton_only: opts.skeletonOnly,
        recipient_email: opts.recipientEmail.trim() || undefined,
      });
      setCareReceipts((prev) => [...prev, ...res.receipts]);
      setTraceState((prev) => ({
        ...prev,
        composio: [...prev.composio, ...res.receipts],
      }));
    } catch (err) {
      setCareError(err instanceof Error ? err.message : "Care action failed.");
    } finally {
      setCareBusy(false);
    }
  };

  const handleScheduleClinicVisit = async (clinic: ClinicianResult) => {
    const opts = careOptionsRef.current;
    setCareError(null);
    setCareBusy(true);
    try {
      const action: CareActionType = session.assessment.red_flag_override
        ? "clinician_booking"
        : "calendar_schedule";
      const res = await executeComposioActions(session.id, {
        actions: [action],
        mode: opts.careMode,
        skeleton_only: true,
        recipient_email: opts.recipientEmail.trim() || undefined,
        clinic_name: clinic.name,
        clinic_address: clinic.address,
        clinic_phone: clinic.phone ?? undefined,
      });
      setCareReceipts((prev) => [...prev, ...res.receipts]);
      setTraceState((prev) => ({
        ...prev,
        composio: [...prev.composio, ...res.receipts],
      }));
    } catch (err) {
      setCareError(err instanceof Error ? err.message : "Care action failed.");
      throw err;
    } finally {
      setCareBusy(false);
    }
  };

  const handleAuthorizeToolkit = async (toolkit: ComposioToolkit) => {
    setCareError(null);
    try {
      const res = await authorizeComposioToolkit(session.id, { toolkit });
      setOauthLink({
        toolkit: res.toolkit,
        redirectUrl: res.redirect_url,
        isDemoPreview: res.is_demo_preview,
      });
    } catch (err) {
      setCareError(err instanceof Error ? err.message : "OAuth linking failed.");
    }
  };

  // Direct presigned upload state (hydrated from persisted session on reload)
  const initialStageEvents = initialSession.stage_events ?? [];
  const initialLifecycle = initialSession.lifecycle_status ?? "complete";
  const initialUploadEvent = [...initialStageEvents]
    .reverse()
    .find((ev) => ev.stage === "uploaded" || ev.stage === "upload_url_issued");
  const initialHasClip =
    !initialSession.is_reference_case &&
    Boolean(initialSession.has_uploaded_clip) &&
    initialSession.telemetry.frames.length === 0 &&
    !initialSession.assessment.red_flag_override;
  const initialRawKey = initialSession.trace.storage.raw_key || "";
  const initialJobId =
    [...initialStageEvents].reverse().find((ev) => ev.nebius_job_id)?.nebius_job_id ?? null;
  const initialErrorEvent =
    initialLifecycle === "error"
      ? [...initialStageEvents].reverse().find((ev) => ev.stage === "error")
      : undefined;

  const [retakeMode, setRetakeMode] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedMime, setSelectedMime] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedClip, setUploadedClip] = useState<{
    name: string;
    sizeBytes: number;
    rawKey: string;
    expiresAt: string;
    bucket: string;
  } | null>(
    initialHasClip && initialRawKey
      ? {
          name: initialRawKey.split("/").pop() || "input.mp4",
          sizeBytes: initialUploadEvent?.size_bytes ?? 0,
          rawKey: initialRawKey,
          expiresAt: initialSession.trace.storage.expires_at,
          bucket: initialSession.trace.storage.bucket,
        }
      : null,
  );

  // Live SSE analysis state
  const [analyzing, setAnalyzing] = useState(
    ACTIVE_ANALYSIS_STATUSES.has(initialLifecycle),
  );
  const [analysisError, setAnalysisError] = useState<string | null>(
    initialErrorEvent?.detail ?? null,
  );
  const [analysisEvents, setAnalysisEvents] = useState<StageEventItem[]>(
    initialStageEvents.filter((ev) => !PRE_ANALYSIS_STAGES.has(ev.stage)),
  );
  const [analysisJobId, setAnalysisJobId] = useState<string | null>(initialJobId);
  const eventSourceRef = useRef<EventSource | null>(null);
  const seenEventKeysRef = useRef<Set<string>>(
    new Set(
      initialStageEvents
        .filter((ev) => !PRE_ANALYSIS_STAGES.has(ev.stage))
        .map((ev) => `|${ev.stage}|${ev.status}|${ev.ts ?? ""}`),
    ),
  );

  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
    };
  }, []);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedFile]);

  // One-click privacy purge state
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletedResult, setDeletedResult] = useState<DeleteSessionResponse | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    setUploadedClip(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      setSelectedMime(null);
      return;
    }
    const mime = resolveVideoMime(file);
    if (!mime) {
      setSelectedFile(null);
      setSelectedMime(null);
      setUploadError(
        `Unsupported file "${file.name}". Only MP4 or MOV (or recorded WebM) video clips are accepted.`,
      );
      return;
    }
    if (file.size <= 0) {
      setSelectedFile(null);
      setSelectedMime(null);
      setUploadError("Selected file is empty (0 bytes). Choose a valid MP4 or MOV clip.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setSelectedFile(null);
      setSelectedMime(null);
      setUploadError(
        `File is ${formatMb(file.size)}, which exceeds the 30 MB limit. Trim or compress your clip.`,
      );
      return;
    }
    setSelectedFile(file);
    setSelectedMime(mime);
  };

  const handleRecordedClip = (file: File, mime: string) => {
    setUploadError(null);
    setUploadedClip(null);
    setSelectedFile(file);
    setSelectedMime(mime);
    closeRecorder();
  };

  const handleUpload = async () => {
    if (!selectedFile || !selectedMime) return;
    setUploadError(null);
    setUploadProgress(0);
    setUploading(true);
    try {
      const presigned = await requestUploadUrl(session.id, {
        content_type: selectedMime,
        size_bytes: selectedFile.size,
        filename: selectedFile.name,
      });
      await uploadClipToPresignedUrl(presigned, selectedFile, (pct) => {
        setUploadProgress(pct);
      });
      setTraceState((prev) => ({
        ...prev,
        storage: {
          bucket: presigned.bucket,
          raw_key: presigned.raw_key,
          expires_at: presigned.object_expires_at,
        },
      }));
      setUploadedClip({
        name: selectedFile.name,
        sizeBytes: selectedFile.size,
        rawKey: presigned.raw_key,
        expiresAt: presigned.object_expires_at,
        bucket: presigned.bucket,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleBeginRetake = () => {
    eventSourceRef.current?.close();
    eventSourceRef.current = null;
    seenEventKeysRef.current.clear();
    setRetakeMode(true);
    setSelectedFile(null);
    setSelectedMime(null);
    setUploadedClip(null);
    setUploadProgress(0);
    setUploadError(null);
    setAnalysisError(null);
    setAnalysisEvents([]);
    setAnalysisJobId(null);
    setAnalyzing(false);
  };

  const connectToAnalysisStream = useCallback((sessionId: string) => {
    eventSourceRef.current?.close();
    const es = new EventSource(getSessionEventsUrl(sessionId));
    eventSourceRef.current = es;

    es.addEventListener("stage", async (evt: MessageEvent) => {
      try {
        const parsed = JSON.parse(evt.data) as StageEventItem;
        if (PRE_ANALYSIS_STAGES.has(parsed.stage)) return;
        const eventKey = `${evt.lastEventId ?? ""}|${parsed.stage}|${parsed.status}|${parsed.ts ?? ""}`;
        const fallbackKey = `|${parsed.stage}|${parsed.status}|${parsed.ts ?? ""}`;
        if (parsed.nebius_job_id) {
          setAnalysisJobId(parsed.nebius_job_id);
        }
        if (
          !seenEventKeysRef.current.has(eventKey) &&
          !seenEventKeysRef.current.has(fallbackKey)
        ) {
          seenEventKeysRef.current.add(eventKey);
          seenEventKeysRef.current.add(fallbackKey);
          setAnalysisEvents((prev) => [...prev, parsed]);
        }

        if (parsed.stage === "complete") {
          es.close();
          eventSourceRef.current = null;
          const fetched = await fetchSessionDetail(sessionId);
          if (fetched.session) {
            setSession(fetched.session);
            setTraceState(fetched.session.trace);
            const nextTime =
              fetched.session.telemetry.metrics.rep_peaks_sec[1] ??
              fetched.session.telemetry.metrics.rep_peaks_sec[0] ??
              fetched.session.telemetry.flagged_events[0]?.timestamp_sec ??
              0;
            currentTimeRef.current = nextTime;
            setCurrentTime(nextTime);
          }
          setRetakeMode(false);
          setAnalyzing(false);
        } else if (parsed.stage === "error") {
          es.close();
          eventSourceRef.current = null;
          setAnalysisError(parsed.detail || "Pose analysis failed.");
          setAnalyzing(false);
        }
      } catch {
        // Ignore malformed keepalive frames.
      }
    });

    es.onerror = () => {
      // EventSource auto-reconnects on transient hiccups using Last-Event-ID.
    };
  }, []);

  useEffect(() => {
    if (ACTIVE_ANALYSIS_STATUSES.has(initialLifecycle)) {
      connectToAnalysisStream(initialSession.id);
    }
  }, [connectToAnalysisStream, initialLifecycle, initialSession.id]);

  const handleStartAnalysis = async () => {
    if (analyzing) return;
    setAnalysisError(null);
    setAnalysisEvents([]);
    setAnalysisJobId(null);
    seenEventKeysRef.current.clear();
    setAnalyzing(true);
    eventSourceRef.current?.close();

    try {
      await startSessionAnalysis(session.id);
      connectToAnalysisStream(session.id);
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : "Unable to start 3D pose analysis.",
      );
      setAnalyzing(false);
    }
  };

  const handleDelete = async () => {
    if (session.is_reference_case || deleting) return;
    eventSourceRef.current?.close();
    eventSourceRef.current = null;
    setDeleteError(null);
    setDeleting(true);
    try {
      const res = await deleteSession(session.id);
      setDeletedResult(res);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Unable to delete session data.");
    } finally {
      setDeleting(false);
    }
  };

  const frames = session.telemetry.frames;
  const duration = session.telemetry.duration_sec;
  const videoUrl = session.telemetry.video_url ?? null;
  const skeletonVideoUrl = session.telemetry.skeleton_video_url ?? null;
  const [videoViewMode, setVideoViewMode] = useState<"original" | "skeleton">("original");
  const [stageViewMode, setStageViewMode] = useState<"2d" | "3d">("2d");
  const activeVideoUrl =
    videoViewMode === "skeleton" && skeletonVideoUrl ? skeletonVideoUrl : videoUrl;
  const isStop = session.assessment.red_flag_override;
  const lifecycle = session.lifecycle_status ?? "complete";
  const isRetakeUploadState =
    lifecycle === "upload_url_issued" ||
    lifecycle === "uploaded" ||
    ACTIVE_ANALYSIS_STATUSES.has(lifecycle);
  const isLowConfidence =
    !isStop &&
    !retakeMode &&
    !isRetakeUploadState &&
    !session.telemetry.quality.framing_ok &&
    frames.length === 0 &&
    session.telemetry.backend !== "awaiting_upload";
  const isAwaitingUpload = !isStop && !isLowConfidence && frames.length === 0;

  const initialTime =
    session.telemetry.metrics.rep_peaks_sec[1] ??
    session.telemetry.metrics.rep_peaks_sec[0] ??
    session.telemetry.flagged_events[0]?.timestamp_sec ??
    0;
  const [currentTime, setCurrentTime] = useState(initialTime);
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const traceButtonRef = useRef<HTMLButtonElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [showGoniometer, setShowGoniometer] = useState(true);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [showRefBand, setShowRefBand] = useState(true);

  const seekTo = useCallback(
    (nextTime: number, pausePlayback = false) => {
      const clamped = Math.max(0, Math.min(duration, Math.round(nextTime * 100) / 100));
      if (pausePlayback) {
        setPlaying(false);
        if (videoRef.current) videoRef.current.pause();
      }
      if (videoRef.current && duration > 0) {
        videoRef.current.currentTime = clamped;
      }
      currentTimeRef.current = clamped;
      setCurrentTime(clamped);
    },
    [duration],
  );

  const closeTrace = useCallback(() => {
    setTraceOpen(false);
    requestAnimationFrame(() => traceButtonRef.current?.focus());
  }, []);

  useEffect(() => {
    if (!playing || duration <= 0) {
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
      return;
    }

    let rafId = 0;
    const videoEl = stageViewMode === "2d" && activeVideoUrl ? videoRef.current : null;
    if (videoEl) {
      void videoEl.play().catch(() => {
        setPlaying(false);
      });
      const tickVideo = () => {
        if (!videoEl.paused) {
          currentTimeRef.current = videoEl.currentTime;
          setCurrentTime(videoEl.currentTime);
        }
        rafId = requestAnimationFrame(tickVideo);
      };
      rafId = requestAnimationFrame(tickVideo);
      return () => {
        cancelAnimationFrame(rafId);
        videoEl.pause();
      };
    }

    let lastTs = performance.now();
    const tickSynthetic = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.1);
      lastTs = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        const wrapped = next >= duration ? 0 : next;
        currentTimeRef.current = wrapped;
        return wrapped;
      });
      rafId = requestAnimationFrame(tickSynthetic);
    };
    rafId = requestAnimationFrame(tickSynthetic);
    return () => cancelAnimationFrame(rafId);
  }, [playing, duration, activeVideoUrl, stageViewMode]);

  useEffect(() => {
    if (isStop || duration <= 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (traceOpen || clinicianModalOpen || recorderOpen) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        seekTo(currentTimeRef.current + 0.25);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        seekTo(currentTimeRef.current - 0.25);
      } else if (e.key.toLowerCase() === "j") {
        const hit = getAdjacentEventTime(
          session.telemetry.flagged_events,
          currentTimeRef.current,
          "next",
        );
        if (hit !== null) seekTo(hit, true);
      } else if (e.key.toLowerCase() === "k") {
        const hit = getAdjacentEventTime(
          session.telemetry.flagged_events,
          currentTimeRef.current,
          "prev",
        );
        if (hit !== null) seekTo(hit, true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [clinicianModalOpen, duration, isStop, recorderOpen, seekTo, session.telemetry.flagged_events, traceOpen]);

  const currentFrame = interpolatePoseFrame(frames, currentTime);

  const localizedSummary =
    session.assessment.translations[language] || session.assessment.plain_language_summary;

  const buildSpokenText = (scope: string, drillIndex?: number): string => {
    const pGuide = getLocalizedProtocolGuide(session.telemetry.protocol_id, language);
    if (scope === "protocol_guide") {
      return `${session.protocol_name}. ${pGuide.plainLabel}. ${pGuide.repsAndPace}. ${pGuide.steps.join(" ")} ${pGuide.cameraSetup} ${pGuide.stopIf}`;
    }
    if (scope === "red_flags") {
      const flags = session.assessment.triggered_flags.join(", ");
      return `${t.studio.stopPanelTitle}. ${flags ? `Triggered flags: ${flags}. ` : ""}${t.studio.emergencyNowHeading} ${t.studio.emergencySigns.join(". ")}`;
    }
    if (scope === "metrics") {
      if (frames.length === 0) return t.studio.awaitingSubcopy;
      const m = session.telemetry.metrics;
      return `${m.left_label}: ${formatMetricValue(m.left_label, m.left_peak_rom_deg)}. ${m.right_label}: ${formatMetricValue(m.right_label, m.right_peak_rom_deg)}. Difference ${m.asymmetry_delta_deg.toFixed(1)} degrees, optical band plus or minus ${session.telemetry.quality.estimated_error_deg.toFixed(0)} degrees, confidence ${session.telemetry.quality.mean_confidence.toFixed(2)}.`;
    }
    if (scope === "clinician_questions") {
      if (session.assessment.clinician_questions.length === 0) {
        return "No clinician questions are listed yet.";
      }
      return session.assessment.clinician_questions.join(" ");
    }
    if (scope === "drills") {
      const list = session.assessment.drills;
      if (list.length === 0) {
        return isStop
          ? t.studio.referralActionsDesc
          : "No exercise drills are recommended on this screen yet.";
      }
      const chosen =
        typeof drillIndex === "number" && list[drillIndex] ? [list[drillIndex]] : list;
      return chosen
        .map((d) => {
          const g = getLocalizedDrillGuide(d.title, session.telemetry.protocol_id, language);
          return `${d.title}. ${d.dosage}. ${d.cue} ${g.steps.join(" ")} ${t.studio.easierVersionLabel} ${g.easierOption}`;
        })
        .join(" ");
    }
    if (isStop) {
      return `${t.studio.stopPanelTitle}. ${session.assessment.headline}. ${localizedSummary} ${t.studio.emergencyNowHeading} ${t.studio.emergencySigns.join(". ")}`;
    }
    if (isLowConfidence) {
      return `Unable to measure joint angles reliably. ${session.telemetry.quality.warnings[0] ?? ""}`;
    }
    if (isAwaitingUpload) {
      return `${t.studio.awaitingHeading}. ${pGuide.plainLabel}. ${pGuide.steps.join(" ")}`;
    }
    return `${session.assessment.headline}. ${localizedSummary}`;
  };

  const voiceContext = useMemo<VoicePageContext>(
    () => ({
      route: "session",
      session_id: session.id,
      protocol_id: session.telemetry.protocol_id,
      safety_status: session.assessment.safety_status,
      red_flag_override: isStop,
      active_tab: tab,
      has_uploaded_clip: Boolean(uploadedClip),
      has_analysis: frames.length > 0,
      has_skeleton_video: Boolean(skeletonVideoUrl),
      is_reference_case: session.is_reference_case,
      language,
    }),
    [
      frames.length,
      isStop,
      language,
      session.assessment.safety_status,
      session.id,
      session.is_reference_case,
      session.telemetry.protocol_id,
      skeletonVideoUrl,
      tab,
      uploadedClip,
    ],
  );

  useVoicePageTools(voiceContext, async (tool: VoiceToolCall) => {
    const args = tool.arguments;
    if (tool.name === "switch_tab") {
      const nextTab = String(args.tab ?? "");
      if (nextTab === "summary" || nextTab === "evidence" || nextTab === "care") {
        setTab(nextTab);
      }
    } else if (tool.name === "control_playback") {
      const action = String(args.action ?? "");
      if (action === "play") setPlaying(true);
      else if (action === "pause") setPlaying(false);
      else if (action === "seek" && typeof args.time_sec === "number") {
        seekTo(args.time_sec, true);
      } else if (action === "step_forward") {
        seekTo(currentTimeRef.current + 0.25, true);
      } else if (action === "step_back") {
        seekTo(currentTimeRef.current - 0.25, true);
      } else if (action === "next_flag") {
        const hit = getAdjacentEventTime(
          session.telemetry.flagged_events,
          currentTimeRef.current,
          "next",
        );
        if (hit !== null) seekTo(hit, true);
      } else if (action === "prev_flag") {
        const hit = getAdjacentEventTime(
          session.telemetry.flagged_events,
          currentTimeRef.current,
          "prev",
        );
        if (hit !== null) seekTo(hit, true);
      }
    } else if (tool.name === "toggle_overlay_layer") {
      const layer = String(args.layer ?? "");
      const hasExplicit = typeof args.enabled === "boolean";
      if (layer === "goniometer") {
        setShowGoniometer((prev) => (hasExplicit ? Boolean(args.enabled) : !prev));
      } else if (layer === "landmarks") {
        setShowLandmarks((prev) => (hasExplicit ? Boolean(args.enabled) : !prev));
      } else if (layer === "ref_band") {
        setShowRefBand((prev) => (hasExplicit ? Boolean(args.enabled) : !prev));
      }
    } else if (tool.name === "set_video_view") {
      const mode = String(args.mode ?? "");
      if (mode === "skeleton" && skeletonVideoUrl) {
        setPlaying(false);
        setVideoViewMode("skeleton");
      } else if (mode === "original") {
        setPlaying(false);
        setVideoViewMode("original");
      }
    } else if (tool.name === "toggle_pipeline_trace") {
      setTraceOpen(Boolean(args.open));
    } else if (tool.name === "upload_or_analyze") {
      const action = String(args.action ?? "");
      if (action === "focus_file_picker") fileInputRef.current?.click();
      else if (action === "upload_clip") await handleUpload();
      else if (action === "run_analysis") await handleStartAnalysis();
      else if (action === "start_retake") handleBeginRetake();
    } else if (tool.name === "care_and_export") {
      const action = String(args.action ?? "");
      if (action === "set_mode") {
        const mode = String(args.mode ?? "");
        if (mode === "demo_workspace" || mode === "user_oauth") {
          careOptionsRef.current.careMode = mode;
          setCareMode(mode);
          setTab("care");
        }
      } else if (action === "set_skeleton_only") {
        const val = Boolean(args.skeleton_only);
        careOptionsRef.current.skeletonOnly = val;
        setSkeletonOnly(val);
        setTab("care");
      } else if (action === "set_email") {
        const addr = String(args.email ?? "");
        careOptionsRef.current.recipientEmail = addr;
        setRecipientEmail(addr);
        if (!isStop) setTab("care");
      } else if (action === "run_actions") {
        const list = Array.isArray(args.actions)
          ? (args.actions.map(String) as CareActionType[])
          : [];
        if (!isStop) setTab("care");
        await handleRunCareActions(list);
      } else if (action === "copy_link") {
        await handleCopyLink();
      } else if (action === "print_pdf") {
        handlePrint();
      }
    } else if (tool.name === "delete_session_data") {
      if (args.confirmed === true && !session.is_reference_case) {
        await handleDelete();
      }
    } else if (tool.name === "read_aloud") {
      const scope = String(args.scope ?? "page_summary");
      const idx = typeof args.drill_index === "number" ? args.drill_index : undefined;
      return buildSpokenText(scope, idx);
    }
  });

  if (deletedResult) {
    const objectWord = deletedResult.deleted_objects === 1 ? "object" : "objects";
    return (
      <div className="min-h-screen bg-[var(--board-bg)] text-[var(--ink-primary)]">
        <BoardHeader activeStation={1} />
        <main className="mx-auto max-w-[1400px] px-4 pb-16 pt-10 sm:px-6 lg:px-8">
          <div
            data-testid="session-deleted-panel"
            role="status"
            className="max-w-[640px] rounded-[4px] border-[1.5px] bg-[var(--plate-bg)] p-8"
            style={{ borderColor: "var(--rule-strong)" }}
          >
            <p className="font-mono-tabular inline-block rounded-[2px] border border-[var(--status-safe)] bg-[var(--status-safe-tint)] px-2.5 py-0.5 text-[0.75rem] font-semibold text-[var(--status-safe)]">
              PURGE COMPLETE
            </p>
            <h1 className="font-display mt-4 text-[1.75rem] font-bold leading-tight text-[var(--ink-primary)]">
              Your video and session data were deleted
            </h1>
            <p className="mt-2.5 text-[0.95rem] leading-relaxed text-[var(--ink-muted)]">
              Removed{" "}
              <span className="font-mono-tabular font-semibold text-[var(--ink-primary)]">
                {deletedResult.deleted_objects} stored {objectWord}
              </span>{" "}
              and permanently deleted session{" "}
              <span className="font-mono-tabular text-[var(--ink-primary)]">
                {deletedResult.session_id}
              </span>
              . Reloading this URL will return HTTP 404.
            </p>
            <p className="mt-2 text-[0.86rem] text-[var(--ink-muted)]">
              {t.studio.purgeExternalNote}
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex min-h-[48px] items-center justify-center rounded-[3px] bg-[var(--status-active)] px-5 text-[0.92rem] font-bold text-white no-underline hover:bg-[var(--status-active-hover)]"
            >
              Return to triage board
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--board-bg)] text-[var(--ink-primary)]">
      <BoardHeader
        activeStation={isStop ? 1 : analyzing ? 3 : isAwaitingUpload ? 2 : 4}
        stopTriggered={isStop}
        onOpenTrace={() => setTraceOpen(true)}
        traceOpen={traceOpen}
        traceButtonRef={traceButtonRef}
      />

      <main className="mx-auto max-w-[1400px] px-4 pb-16 pt-6 sm:px-6 lg:px-8">
        {printing && (
          <section
            data-testid="print-handout"
            className="hidden print:block space-y-5 text-[11pt] leading-relaxed text-[#101418]"
          >
            <div className="border-b-2 border-[#101418] pb-3">
              <h1 className="font-display text-[18pt] font-bold">{t.studio.printHandoutTitle}</h1>
              <p className="font-mono-tabular text-[9.5pt] text-[#4B5563]">
                {session.case_code} · {session.protocol_name} · Session {session.id}
              </p>
              <p className="mt-1 text-[9.5pt] text-[#4B5563]">{session.assessment.disclaimer}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-[10pt]">
              <div>
                <strong>Status:</strong>{" "}
                {isStop
                  ? t.studio.statusStop
                  : session.assessment.safety_status.toUpperCase()}
              </div>
              <div>
                <strong>Age band:</strong> {session.intake.age_band}
              </div>
              <div>
                <strong>Pain score:</strong> {session.intake.pain_score} / 10
              </div>
              <div>
                <strong>Language:</strong> {session.intake.language.toUpperCase()}
              </div>
            </div>

            {isStop ? (
              <div className="border border-[#C91D1D] p-3">
                <h2 className="font-bold text-[#991B1B]">{session.assessment.headline}</h2>
                <p className="mt-1">{localizedSummary}</p>
                <ul className="mt-2 list-disc pl-5">
                  {session.assessment.triggered_flags.map((flag) => (
                    <li key={flag} className="font-bold">
                      {flag}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 font-bold text-[#991B1B]">{t.studio.emergencyNowHeading}</p>
                <ul className="mt-1 list-disc pl-5">
                  {t.studio.emergencySigns.map((sign) => (
                    <li key={sign}>{sign}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <>
                <div>
                  <h2 className="font-bold">{session.assessment.headline}</h2>
                  <p className="mt-1">{localizedSummary}</p>
                  {frames.length > 0 && (
                    <p className="font-mono-tabular mt-2 text-[10pt]">
                      {session.telemetry.metrics.left_label}:{" "}
                      {formatMetricValue(
                        session.telemetry.metrics.left_label,
                        session.telemetry.metrics.left_peak_rom_deg,
                      )}{" "}
                      · {session.telemetry.metrics.right_label}:{" "}
                      {formatMetricValue(
                        session.telemetry.metrics.right_label,
                        session.telemetry.metrics.right_peak_rom_deg,
                      )}{" "}
                      ·{" "}
                      {session.telemetry.protocol_id === "balance_hold"
                        ? `Tilt ${session.telemetry.metrics.asymmetry_delta_deg.toFixed(1)}°`
                        : `Δ ${session.telemetry.metrics.asymmetry_delta_deg.toFixed(1)}°`}{" "}
                      (±{session.telemetry.quality.estimated_error_deg.toFixed(1)}°)
                    </p>
                  )}
                </div>
                {session.assessment.environment_hazards.length > 0 && (
                  <div>
                    <h2 className="font-bold">Room &amp; fall-risk cues</h2>
                    <ul className="mt-1 list-disc pl-5">
                      {session.assessment.environment_hazards.map((hz) => (
                        <li key={hz.keyframe_id}>
                          <strong>{hz.hazard}</strong> — {hz.recommendation}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {session.assessment.drills.length > 0 && (
                  <div>
                    <h2 className="font-bold">{t.studio.drillsHeading}</h2>
                    <ul className="mt-2 space-y-2">
                      {session.assessment.drills.map((drill) => {
                        const dGuide = getLocalizedDrillGuide(
                          drill.title,
                          session.telemetry.protocol_id,
                          language,
                        );
                        return (
                          <li key={drill.title} className="border-t pt-2">
                            <p className="font-bold">
                              {drill.title} — {drill.dosage}
                            </p>
                            <ol className="mt-1 list-decimal pl-5">
                              {dGuide.steps.map((step) => (
                                <li key={step}>{step}</li>
                              ))}
                            </ol>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </>
            )}

            {session.assessment.clinician_questions.length > 0 && (
              <div>
                <h2 className="font-bold">Questions for your clinician</h2>
                <ul className="mt-1 list-disc pl-5">
                  {session.assessment.clinician_questions.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            )}

            {session.assessment.citations.length > 0 && (
              <div>
                <h2 className="font-bold">Public-health references</h2>
                <ul className="mt-1 list-disc pl-5 text-[9.5pt]">
                  {session.assessment.citations.map((cit) => (
                    <li key={cit.id}>
                      [{cit.id}] {cit.title} ({cit.domain}) — {cit.url}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        <div className={printing ? "print:hidden" : ""}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style={{ borderColor: "var(--rule-hairline)" }}>
          <div>
            <Link
              href="/"
              className="no-print inline-flex min-h-[44px] items-center gap-1 text-[0.86rem] font-bold text-[var(--status-active)] no-underline hover:underline"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={2} />
              {t.studio.backToBoard}
            </Link>
            <h1 className="font-display mt-1 text-[clamp(1.6rem,2.6vw,2.2rem)] font-bold tracking-[-0.025em] text-[var(--ink-primary)]">
              {session.case_code} — {session.title}
            </h1>
            <p className="font-mono-tabular mt-0.5 text-[0.78rem] text-[var(--ink-muted)]">
              {session.protocol_name} ·{" "}
              {session.is_synthetic_demo ? "Synthetic demo fixture" : "Live screening session"}
              {isStop
                ? " · Video upload halted"
                : isAwaitingUpload
                  ? " · Awaiting video clip"
                  : ` · Error band ±${session.telemetry.quality.estimated_error_deg.toFixed(0)}°`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              ref={openClinicianBtnRef}
              type="button"
              data-testid="open-clinician-modal-btn"
              onClick={() => setClinicianModalOpen(true)}
              className="no-print inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[3px] border-[1.5px] bg-[var(--plate-bg)] px-3 text-[0.8rem] font-bold transition-colors duration-150 hover:bg-[var(--tray-bg)]"
              style={{
                borderColor: isStop ? "var(--status-stop)" : "var(--status-active)",
                color: isStop ? "var(--status-stop-ink)" : "var(--status-active)",
              }}
            >
              <MapPin className="h-3.5 w-3.5" strokeWidth={2} />
              <span>{t.clinicianFinder.heading}</span>
            </button>
            <button
              type="button"
              data-testid="studio-read-aloud-btn"
              onClick={() =>
                speaking ? stopSpeaking() : speak(buildSpokenText("page_summary"), language)
              }
              className="no-print inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[3px] border bg-[var(--plate-bg)] px-3 text-[0.8rem] font-bold text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--tray-bg)]"
              style={{ borderColor: speaking ? "var(--status-active)" : "var(--rule-hairline)" }}
            >
              {speaking ? (
                <VolumeX className="h-3.5 w-3.5 text-[var(--status-active)]" strokeWidth={1.75} />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-[var(--status-active)]" strokeWidth={1.75} />
              )}
              <span>{speaking ? t.voice.stopReadingBtn : t.voice.readAloudBtn}</span>
            </button>
            <button
              type="button"
              data-testid="copy-session-link-btn"
              onClick={handleCopyLink}
              className="no-print inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[3px] border bg-[var(--plate-bg)] px-3 text-[0.8rem] font-bold text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--tray-bg)]"
              style={{ borderColor: "var(--rule-hairline)" }}
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 text-[var(--status-safe)]" strokeWidth={2} />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[var(--ink-muted)]" strokeWidth={1.75} />
              )}
              <span>{copiedLink ? t.studio.copiedLink : t.studio.copyLink}</span>
            </button>
            <button
              type="button"
              data-testid="print-session-btn"
              onClick={handlePrint}
              className="no-print inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[3px] border bg-[var(--plate-bg)] px-3 text-[0.8rem] font-bold text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--tray-bg)]"
              style={{ borderColor: "var(--rule-hairline)" }}
            >
              <Printer className="h-3.5 w-3.5 text-[var(--ink-muted)]" strokeWidth={1.75} />
              <span>{t.studio.printPdf}</span>
            </button>
            <span
              className="font-mono-tabular rounded-[2px] border px-3 py-1.5 text-[0.78rem] font-semibold"
              style={{
                backgroundColor: isStop
                  ? "var(--status-stop-tint)"
                  : session.assessment.safety_status === "caution"
                    ? "var(--status-drift-tint)"
                    : "var(--status-safe-tint)",
                borderColor: isStop
                  ? "var(--status-stop)"
                  : session.assessment.safety_status === "caution"
                    ? "var(--status-drift)"
                    : "var(--status-safe)",
                color: isStop
                  ? "var(--status-stop-ink)"
                  : session.assessment.safety_status === "caution"
                    ? "var(--status-drift-ink)"
                    : "var(--status-safe)",
              }}
            >
              {isStop
                ? t.studio.statusStop
                : session.assessment.safety_status === "caution"
                  ? t.studio.statusCaution
                  : t.studio.statusCleared}
            </span>
          </div>
        </div>

        {!session.is_reference_case && (
          <p
            data-testid="save-session-link-banner"
            className="no-print mt-4 rounded-[3px] border bg-[var(--tray-bg)] px-3.5 py-2.5 text-[0.84rem] text-[var(--ink-tray-muted)]"
            style={{ borderColor: "var(--rule-hairline)" }}
          >
            {t.studio.saveLinkBanner}
          </p>
        )}

        <div className="mt-5 grid gap-7 lg:grid-cols-12">
          {/* LEFT STAGE (60%): Digital Goniometer + timeline + synced chart */}
          <section className="space-y-4 lg:col-span-7">
            {isStop ? (
              <>
              <div
                className="rounded-[4px] border-[1.5px] p-8"
                style={{
                  borderColor: "var(--status-stop)",
                  backgroundColor: "var(--status-stop-tint)",
                  color: "var(--status-stop-ink)",
                }}
              >
                <AlertOctagon className="h-9 w-9" strokeWidth={1.75} />
                <h2 className="font-display mt-4 text-[1.8rem] font-bold leading-tight">
                  {t.studio.stopPanelTitle}
                </h2>
                <p className="mt-3 max-w-[54ch] text-[1rem] leading-relaxed [text-wrap:pretty]">
                  {t.studio.stopPanelBody}
                </p>
                <ul className="mt-5 list-disc space-y-2 border-t pl-5 pt-4 text-[0.92rem]" style={{ borderColor: "rgba(201,29,29,0.28)" }}>
                  {session.assessment.triggered_flags.map((flag) => (
                    <li key={flag} className="font-bold">
                      {flag}
                    </li>
                  ))}
                </ul>
                <div
                  data-testid="emergency-vs-clinic-card"
                  className="mt-5 space-y-2.5 border-t pt-4 text-[0.88rem] text-[var(--status-stop-ink)]"
                  style={{ borderColor: "rgba(201,29,29,0.28)" }}
                >
                  <p className="font-bold text-[var(--status-stop-ink)]">
                    {t.studio.emergencyNowHeading}
                  </p>
                  <ul className="list-disc space-y-1 pl-5 leading-relaxed">
                    {t.studio.emergencySigns.map((sign) => (
                      <li key={sign}>{sign}</li>
                    ))}
                  </ul>
                  <p className="pt-1 text-[0.84rem] text-[var(--status-stop-ink)]">
                    <span className="font-bold">
                      {t.studio.clinicExamLead}
                    </span>{" "}
                    {t.studio.clinicExamBody}
                  </p>
                </div>
                <div className="mt-6">
                  <button
                    type="button"
                    data-testid="stop-find-care-btn"
                    onClick={() => setClinicianModalOpen(true)}
                    className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-[3px] bg-[var(--status-stop)] px-5 text-[0.92rem] font-bold text-white transition-colors duration-150 hover:opacity-90"
                  >
                    <MapPin className="h-4 w-4" strokeWidth={2} />
                    <span>{t.clinicianFinder.stopHeading}</span>
                  </button>
                </div>
              </div>
            </>
            ) : isLowConfidence ? (
              <div
                data-testid="low-confidence-card"
                role="alert"
                className="rounded-[4px] border-[1.5px] p-8"
                style={{
                  borderColor: "var(--status-drift)",
                  backgroundColor: "var(--status-drift-tint)",
                  color: "var(--status-drift-ink)",
                }}
              >
                <p className="font-mono-tabular inline-block rounded-[2px] border border-[var(--status-drift)] bg-[var(--plate-bg)] px-2.5 py-0.5 text-[0.75rem] font-semibold">
                  RETAKE REQUIRED · CONF {session.telemetry.quality.mean_confidence.toFixed(2)}
                </p>
                <h2 className="font-display mt-4 text-[1.65rem] font-bold leading-tight text-[var(--ink-primary)]">
                  Unable to measure joint angles reliably
                </h2>
                <p className="mt-2.5 max-w-[56ch] text-[0.95rem] leading-relaxed text-[var(--ink-primary)]">
                  {session.telemetry.quality.warnings[0] ??
                    "Mean keypoint confidence fell below 0.65. Retake in bright lighting with your full body visible rather than relying on noisy angles."}
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    data-testid="retake-same-session-btn"
                    onClick={handleBeginRetake}
                    className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-[3px] bg-[var(--status-active)] px-5 text-[0.92rem] font-bold text-white transition-colors duration-150 hover:bg-[var(--status-active-hover)]"
                  >
                    {t.studio.uploadRetakeClip}
                  </button>
                  <Link
                    href="/"
                    className="inline-flex min-h-[48px] items-center justify-center rounded-[3px] border-[1.5px] bg-[var(--plate-bg)] px-4 text-[0.9rem] font-bold text-[var(--ink-primary)] no-underline hover:bg-[var(--tray-bg)]"
                    style={{ borderColor: "var(--rule-strong)" }}
                  >
                    {t.studio.startFreshIntake}
                  </Link>
                </div>
              </div>
            ) : isAwaitingUpload ? (
              <div
                className="rounded-[4px] border-[1.5px] bg-[var(--plate-bg)] p-8"
                style={{ borderColor: "var(--status-safe)" }}
              >
                <p className="font-mono-tabular inline-block rounded-[2px] border border-[var(--status-safe)] bg-[var(--status-safe-tint)] px-2.5 py-0.5 text-[0.75rem] font-semibold text-[var(--status-safe)]">
                  02 VIDEO · READY
                </p>
                <h2 className="font-display mt-4 text-[1.65rem] font-bold leading-tight text-[var(--ink-primary)]">
                  {t.studio.awaitingHeading}
                </h2>
                <p className="mt-2.5 max-w-[56ch] text-[0.95rem] leading-relaxed text-[var(--ink-muted)]">
                  {t.studio.awaitingSubcopy}
                </p>

                <ProtocolGuideCard
                  protocolId={session.telemetry.protocol_id}
                  protocolName={session.protocol_name}
                />

                <div className="mt-6 space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      ref={fileInputRef}
                      id="video-upload-input"
                      type="file"
                      accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                    <label
                      htmlFor="video-upload-input"
                      className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-[3px] border-[1.5px] bg-[var(--plate-bg)] px-4 text-[0.9rem] font-bold text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--tray-bg)]"
                      style={{ borderColor: "var(--rule-strong)" }}
                    >
                      <Upload className="h-4 w-4 text-[var(--status-active)]" strokeWidth={2} />
                      <span>{uploadedClip ? t.studio.replaceClip : t.studio.chooseClip}</span>
                    </label>
                    <button
                      ref={openRecorderBtnRef}
                      type="button"
                      data-testid="open-camera-recorder-btn"
                      onClick={() => setRecorderOpen(true)}
                      className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-[3px] border-[1.5px] bg-[var(--plate-bg)] px-4 text-[0.9rem] font-bold text-[var(--status-active)] transition-colors duration-150 hover:bg-[var(--status-active-tint)]"
                      style={{ borderColor: "var(--status-active)" }}
                    >
                      <Video className="h-4 w-4" strokeWidth={2} />
                      <span>{t.recorder.openBtn}</span>
                    </button>
                    {selectedFile && (
                      <span className="font-mono-tabular text-[0.82rem] text-[var(--ink-muted)]">
                        {selectedFile.name} · {formatMb(selectedFile.size)}
                      </span>
                    )}
                  </div>

                  {previewUrl && !uploadedClip && (
                    <div
                      data-testid="preupload-video-preview"
                      className="overflow-hidden rounded-[4px] border bg-[#101418]"
                      style={{ borderColor: "var(--rule-strong)" }}
                    >
                      <div
                        className="border-b bg-[var(--tray-bg)] px-3 py-1.5 text-[0.78rem] font-semibold text-[var(--ink-tray-muted)]"
                        style={{ borderColor: "var(--rule-hairline)" }}
                      >
                        {t.studio.previewClipLabel}
                      </div>
                      <video
                        src={previewUrl}
                        controls
                        playsInline
                        muted
                        className="block max-h-[260px] w-full bg-[#101418] object-contain"
                      />
                    </div>
                  )}

                  {uploading && (
                    <div
                      data-testid="upload-progress-bar"
                      role="progressbar"
                      aria-label={t.studio.uploadingPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={uploadProgress}
                      className="space-y-1.5 rounded-[3px] border bg-[var(--tray-bg)] p-3"
                      style={{ borderColor: "var(--rule-hairline)" }}
                    >
                      <div className="flex items-center justify-between text-[0.8rem] font-semibold text-[var(--ink-primary)]">
                        <span>{t.studio.uploadingPercent}</span>
                        <span className="font-mono-tabular">{uploadProgress}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[var(--rule-hairline)]">
                        <div
                          className="h-full bg-[var(--status-active)] transition-[width] duration-150"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {uploadError && (
                    <div
                      role="alert"
                      className="rounded-[3px] border-[1.5px] p-3.5 text-[0.88rem] font-bold"
                      style={{
                        borderColor: "var(--status-stop)",
                        backgroundColor: "var(--status-stop-tint)",
                        color: "var(--status-stop-ink)",
                      }}
                    >
                      {uploadError}
                    </div>
                  )}

                  {uploadedClip && (
                    <div
                      data-testid="upload-confirmed"
                      role="status"
                      className="rounded-[3px] border-[1.5px] p-4 text-[0.88rem]"
                      style={{
                        borderColor: "var(--status-safe)",
                        backgroundColor: "var(--status-safe-tint)",
                        color: "var(--status-safe)",
                      }}
                    >
                      <p className="font-bold">
                        Clip uploaded — 3D pose processing queued
                      </p>
                      <dl className="font-mono-tabular mt-2 space-y-1 text-[0.78rem] text-[var(--ink-primary)]">
                        <div className="flex flex-wrap justify-between gap-2">
                          <dt className="text-[var(--ink-muted)]">file</dt>
                          <dd>
                            {uploadedClip.name}
                            {uploadedClip.sizeBytes > 0
                              ? ` · ${formatMb(uploadedClip.sizeBytes)}`
                              : ""}
                          </dd>
                        </div>
                        <div className="flex flex-wrap justify-between gap-2">
                          <dt className="text-[var(--ink-muted)]">raw_key</dt>
                          <dd className="break-all">{uploadedClip.rawKey}</dd>
                        </div>
                        <div className="flex flex-wrap justify-between gap-2">
                          <dt className="text-[var(--ink-muted)]">auto_delete</dt>
                          <dd>{uploadedClip.expiresAt}</dd>
                        </div>
                      </dl>
                    </div>
                  )}

                  {(analyzing || analysisEvents.length > 0) && (
                    <div
                      data-testid="analysis-progress"
                      role="status"
                      className="rounded-[3px] border-[1.5px] bg-[var(--board-bg)] p-4"
                      style={{ borderColor: "var(--status-active)" }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-tabular text-[0.75rem] font-semibold uppercase tracking-[0.04em] text-[var(--status-active)]">
                          03 3D Pose · Live Progress
                        </span>
                        {analysisJobId && (
                          <span className="font-mono-tabular text-[0.75rem] text-[var(--ink-muted)]">
                            {analysisJobId}
                          </span>
                        )}
                      </div>
                      <ol className="font-mono-tabular mt-2.5 space-y-1.5 text-[0.78rem] text-[var(--ink-primary)]">
                        {analysisEvents.map((ev, idx) => (
                          <li key={`${ev.stage}-${ev.status}-${idx}`} className="flex flex-wrap items-baseline gap-2">
                            <span className="font-semibold text-[var(--status-active)]">
                              {ev.status.toUpperCase()}
                            </span>
                            <span className="text-[var(--ink-muted)]">
                              {ev.detail || ev.stage}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {analysisError && (
                    <div
                      role="alert"
                      className="rounded-[3px] border-[1.5px] p-3.5 text-[0.88rem] font-bold"
                      style={{
                        borderColor: "var(--status-stop)",
                        backgroundColor: "var(--status-stop-tint)",
                        color: "var(--status-stop-ink)",
                      }}
                    >
                      {analysisError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {!uploadedClip ? (
                      <button
                        type="button"
                        disabled={!selectedFile || uploading}
                        onClick={handleUpload}
                        className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-[3px] bg-[var(--status-active)] px-5 text-[0.92rem] font-bold text-white transition-colors duration-150 hover:bg-[var(--status-active-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {uploading ? t.studio.uploadingClip : t.studio.uploadClip}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={analyzing}
                        onClick={handleStartAnalysis}
                        className="inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-[3px] bg-[var(--status-active)] px-5 text-[0.92rem] font-bold text-white transition-colors duration-150 hover:bg-[var(--status-active-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {analyzing ? t.studio.analyzingPose : t.studio.runAnalysis}
                      </button>
                    )}
                    <Link
                      href="/session/case-a-knee-valgus"
                      className="inline-flex min-h-[48px] items-center justify-center rounded-[3px] border bg-[var(--plate-bg)] px-4 text-[0.9rem] font-bold text-[var(--ink-primary)] no-underline hover:bg-[var(--tray-bg)]"
                      style={{ borderColor: "var(--rule-strong)" }}
                    >
                      {t.studio.inspectCaseASample}
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <GoniometerCanvas
                  protocolId={session.telemetry.protocol_id}
                  frame={currentFrame}
                  metrics={session.telemetry.metrics}
                  estimatedErrorDeg={session.telemetry.quality.estimated_error_deg}
                  showGoniometer={showGoniometer}
                  showLandmarks={showLandmarks}
                  showRefBand={showRefBand}
                  videoUrl={activeVideoUrl}
                  videoRef={videoRef}
                  isSyntheticDemo={session.is_synthetic_demo}
                  isSkeletonPreview={videoViewMode === "skeleton" && Boolean(skeletonVideoUrl)}
                  skeletonBadgeLabel={t.studio.skeletonBadge}
                  stageViewMode={stageViewMode}
                  mannequinBadgeLabel={t.studio.mannequinBadge}
                  mannequinFooterLabel={t.studio.mannequinFooter}
                  viewLabels={{
                    front: t.guide.viewFront,
                    threeQuarter: t.guide.viewThreeQuarter,
                    side: t.guide.viewSide,
                    dragHint: t.guide.dragToOrbit,
                    phoneTag: t.guide.phonePositionTag,
                  }}
                  onVideoTimeUpdate={(t) => {
                    currentTimeRef.current = t;
                    setCurrentTime(t);
                  }}
                  onVideoEnded={() => setPlaying(false)}
                />

                {/* Playback & layer controls */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    className="inline-flex min-h-[48px] min-w-[96px] cursor-pointer items-center justify-center gap-1.5 rounded-[3px] bg-[var(--status-active)] px-3.5 text-[0.88rem] font-bold text-white transition-colors duration-150 hover:bg-[var(--status-active-hover)]"
                  >
                    {playing ? <Pause className="h-4 w-4" strokeWidth={2} /> : <Play className="h-4 w-4" strokeWidth={2} />}
                    <span>{playing ? "Pause" : "Play"}</span>
                  </button>
                  <span
                    data-testid="playback-time"
                    className="font-mono-tabular text-[0.86rem] font-semibold text-[var(--ink-primary)]"
                  >
                    {currentTime.toFixed(1)}s / {duration.toFixed(1)}s
                  </span>
                  <div className="relative flex flex-1 items-center">
                    {session.telemetry.flagged_events.map((ev) => {
                      const pct =
                        duration > 0
                          ? Math.max(0, Math.min(100, (ev.timestamp_sec / duration) * 100))
                          : 0;
                      return (
                        <span
                          key={ev.code}
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 h-3 w-[2px] -translate-x-1/2 -translate-y-1/2"
                          style={{
                            left: `${pct}%`,
                            backgroundColor:
                              ev.severity === "stop"
                                ? "var(--status-stop)"
                                : "var(--status-drift)",
                          }}
                        />
                      );
                    })}
                    <input
                      aria-label="Playback timeline"
                      type="range"
                      min={0}
                      max={duration}
                      step={0.05}
                      value={currentTime}
                      onChange={(e) => seekTo(Number(e.target.value), true)}
                      className="board-range relative z-10 flex-1"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="mr-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[0.78rem] font-semibold text-[var(--ink-muted)]">
                      {t.studio.stageViewLabel}
                    </span>
                    <button
                      type="button"
                      data-testid="stage-mode-2d"
                      aria-pressed={stageViewMode === "2d"}
                      onClick={() => {
                        setPlaying(false);
                        const savedTime = currentTimeRef.current;
                        setStageViewMode("2d");
                        requestAnimationFrame(() => {
                          if (videoRef.current) videoRef.current.currentTime = savedTime;
                        });
                      }}
                      className="min-h-[44px] cursor-pointer rounded-[3px] border px-3 text-[0.82rem] font-bold transition-colors duration-150"
                      style={{
                        borderColor:
                          stageViewMode === "2d"
                            ? "var(--status-active)"
                            : "var(--rule-hairline)",
                        backgroundColor:
                          stageViewMode === "2d"
                            ? "var(--status-active-tint)"
                            : "var(--plate-bg)",
                        color:
                          stageViewMode === "2d"
                            ? "var(--status-active)"
                            : "var(--ink-muted)",
                      }}
                    >
                      {t.studio.stageMode2d}
                    </button>
                    <button
                      type="button"
                      data-testid="stage-mode-3d"
                      aria-pressed={stageViewMode === "3d"}
                      onClick={() => {
                        setPlaying(false);
                        setStageViewMode("3d");
                      }}
                      className="min-h-[44px] cursor-pointer rounded-[3px] border px-3 text-[0.82rem] font-bold transition-colors duration-150"
                      style={{
                        borderColor:
                          stageViewMode === "3d"
                            ? "var(--status-active)"
                            : "var(--rule-hairline)",
                        backgroundColor:
                          stageViewMode === "3d"
                            ? "var(--status-active-tint)"
                            : "var(--plate-bg)",
                        color:
                          stageViewMode === "3d"
                            ? "var(--status-active)"
                            : "var(--ink-muted)",
                      }}
                    >
                      {t.studio.stageMode3d}
                    </button>
                  </div>
                  {videoUrl && skeletonVideoUrl && (
                    <div className="mr-2 flex flex-wrap items-center gap-1.5">
                      <span className="text-[0.78rem] font-semibold text-[var(--ink-muted)]">
                        {t.studio.videoViewLabel}
                      </span>
                      <button
                        type="button"
                        data-testid="video-mode-original"
                        aria-pressed={stageViewMode === "2d" && videoViewMode === "original"}
                        onClick={() => {
                          setPlaying(false);
                          const savedTime = currentTimeRef.current;
                          setStageViewMode("2d");
                          setVideoViewMode("original");
                          requestAnimationFrame(() => {
                            if (videoRef.current) videoRef.current.currentTime = savedTime;
                          });
                        }}
                        className="min-h-[44px] cursor-pointer rounded-[3px] border px-3 text-[0.82rem] font-bold transition-colors duration-150"
                        style={{
                          borderColor:
                            stageViewMode === "2d" && videoViewMode === "original"
                              ? "var(--status-active)"
                              : "var(--rule-hairline)",
                          backgroundColor:
                            stageViewMode === "2d" && videoViewMode === "original"
                              ? "var(--status-active-tint)"
                              : "var(--plate-bg)",
                          color:
                            stageViewMode === "2d" && videoViewMode === "original"
                              ? "var(--status-active)"
                              : "var(--ink-muted)",
                        }}
                      >
                        {t.studio.videoOriginal}
                      </button>
                      <button
                        type="button"
                        data-testid="video-mode-skeleton"
                        aria-pressed={stageViewMode === "2d" && videoViewMode === "skeleton"}
                        onClick={() => {
                          setPlaying(false);
                          const savedTime = currentTimeRef.current;
                          setStageViewMode("2d");
                          setVideoViewMode("skeleton");
                          requestAnimationFrame(() => {
                            if (videoRef.current) videoRef.current.currentTime = savedTime;
                          });
                        }}
                        className="min-h-[44px] cursor-pointer rounded-[3px] border px-3 text-[0.82rem] font-bold transition-colors duration-150"
                        style={{
                          borderColor:
                            stageViewMode === "2d" && videoViewMode === "skeleton"
                              ? "var(--status-active)"
                              : "var(--rule-hairline)",
                          backgroundColor:
                            stageViewMode === "2d" && videoViewMode === "skeleton"
                              ? "var(--status-active-tint)"
                              : "var(--plate-bg)",
                          color:
                            stageViewMode === "2d" && videoViewMode === "skeleton"
                              ? "var(--status-active)"
                              : "var(--ink-muted)",
                        }}
                      >
                        {t.studio.videoSkeleton}
                      </button>
                    </div>
                  )}
                  <span className="mr-1 inline-flex items-center gap-1 text-[0.78rem] font-semibold text-[var(--ink-muted)]">
                    <Layers className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Layers:
                  </span>
                  {[
                    { label: "Goniometer", active: showGoniometer, toggle: () => setShowGoniometer((v) => !v) },
                    { label: "Landmarks", active: showLandmarks, toggle: () => setShowLandmarks((v) => !v) },
                    { label: "Ref Band", active: showRefBand, toggle: () => setShowRefBand((v) => !v) },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      aria-pressed={item.active}
                      onClick={item.toggle}
                      className="min-h-[44px] cursor-pointer rounded-[3px] border px-3 text-[0.82rem] font-bold transition-colors duration-150"
                      style={{
                        borderColor: item.active ? "var(--status-active)" : "var(--rule-hairline)",
                        backgroundColor: item.active ? "var(--status-active-tint)" : "var(--plate-bg)",
                        color: item.active ? "var(--status-active)" : "var(--ink-muted)",
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                  <span className="font-mono-tabular ml-auto hidden text-[0.75rem] text-[var(--ink-muted)] sm:inline">
                    Keys: Space · ←/→ · J/K
                  </span>
                </div>

                {/* Clickable deviation timeline markers */}
                {session.telemetry.flagged_events.length > 0 && (
                  <div className="border-t pt-3" style={{ borderColor: "var(--rule-hairline)" }}>
                    <div className="mb-2 text-[0.78rem] font-semibold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                      Flagged moments (click to jump)
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {session.telemetry.flagged_events.map((ev) => {
                        const isNear = Math.abs(ev.timestamp_sec - currentTime) <= 0.35;
                        return (
                          <button
                            key={ev.code}
                            type="button"
                            aria-current={isNear ? "true" : undefined}
                            onClick={() => seekTo(ev.timestamp_sec, true)}
                            className={`inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-[3px] px-3 text-[0.84rem] font-bold ${
                              isNear ? "border-[1.5px]" : "border"
                            }`}
                            style={{
                              borderColor: isNear ? "var(--status-drift-ink)" : "var(--status-drift)",
                              backgroundColor: "var(--status-drift-tint)",
                              color: "var(--status-drift-ink)",
                            }}
                          >
                            <span className="font-mono-tabular">{ev.timestamp_sec.toFixed(1)}s</span>
                            <span>{ev.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <AngleTraceChart
                  protocolId={session.telemetry.protocol_id}
                  frames={frames}
                  metrics={session.telemetry.metrics}
                  durationSec={duration}
                  currentTime={currentTime}
                  flaggedEvents={session.telemetry.flagged_events}
                  onSeek={(t) => seekTo(t, true)}
                />
              </>
            )}

            {/* Privacy purge bar */}
            <div
              className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-[0.84rem] text-[var(--ink-muted)]"
              style={{ borderColor: "var(--rule-hairline)" }}
            >
              <span>
                {session.is_reference_case
                  ? t.studio.purgeNoticeProtected
                  : t.studio.purgeNoticeLive}
              </span>
              <button
                type="button"
                onClick={handleDelete}
                disabled={session.is_reference_case || deleting}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[3px] border px-3 text-[0.82rem] font-bold transition-colors duration-150 hover:bg-[var(--status-stop-tint)] disabled:cursor-not-allowed disabled:opacity-50"
                style={{
                  borderColor: "var(--status-stop)",
                  color: "var(--status-stop-ink)",
                  backgroundColor: "var(--plate-bg)",
                }}
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                {deleting ? t.studio.deletingBtn : t.studio.deleteBtn}
              </button>
            </div>
            {deleteError && (
              <div
                role="alert"
                className="rounded-[3px] border-[1.5px] p-3 text-[0.86rem] font-bold"
                style={{
                  borderColor: "var(--status-stop)",
                  backgroundColor: "var(--status-stop-tint)",
                  color: "var(--status-stop-ink)",
                }}
              >
                {deleteError}
              </div>
            )}
          </section>

          {/* RIGHT DOSSIER (40%): Clinical assessment sheet or stop card */}
          <aside className="lg:col-span-5">
            {isStop ? (
              <div
                className="rounded-[4px] border-[1.5px] p-6"
                style={{
                  borderColor: "var(--status-stop)",
                  backgroundColor: "var(--plate-bg)",
                }}
              >
                <div className="flex items-center gap-2 text-[var(--status-stop-ink)]">
                  <ShieldAlert className="h-5 w-5" strokeWidth={2} />
                  <h2 className="font-display text-[1.25rem] font-bold">
                    {session.assessment.headline}
                  </h2>
                </div>
                <p
                  dir={language === "ar" ? "rtl" : "ltr"}
                  className="mt-3 text-[0.96rem] leading-[1.6] text-[var(--ink-primary)]"
                >
                  {localizedSummary}
                </p>

                <div className="mt-5 border-t pt-4" style={{ borderColor: "var(--rule-hairline)" }}>
                  <h3 className="text-[0.82rem] font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                    Verified urgent guidance
                  </h3>
                  <ul className="mt-2.5 space-y-3">
                    {session.assessment.citations.map((cit) => (
                      <li key={cit.id} className="text-[0.88rem]">
                        <a
                          href={cit.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-bold text-[var(--status-active)] hover:underline"
                        >
                          <span>{cit.title}</span>
                          <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </a>
                        <p className="mt-0.5 text-[var(--ink-muted)]">
                          [{cit.domain}] {cit.extracted_snippet}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 border-t pt-4" style={{ borderColor: "var(--rule-hairline)" }}>
                  <h3 className="text-[0.82rem] font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                    {t.studio.referralActionsOnly}
                  </h3>
                  <p className="mt-1.5 text-[0.84rem] text-[var(--ink-muted)]">
                    {t.studio.referralActionsDesc}
                  </p>
                  <div className="mt-3">
                    <label
                      htmlFor="clinician-email-input"
                      className="block text-[0.8rem] font-bold text-[var(--ink-primary)]"
                    >
                      {t.studio.clinicianEmailLabel}
                    </label>
                    <input
                      id="clinician-email-input"
                      type="email"
                      value={recipientEmail}
                      onChange={(e) => setRecipientEmail(e.target.value)}
                      placeholder={t.studio.clinicianEmailPlaceholder}
                      className="mt-1 min-h-[44px] w-full rounded-[3px] border bg-[var(--board-bg)] px-3 py-2 text-[0.86rem] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                      style={{ borderColor: "var(--rule-hairline)" }}
                    />
                  </div>
                  <div className="mt-2.5 space-y-2">
                    {[
                      {
                        action: "clinician_booking" as const,
                        icon: Calendar,
                        label: t.studio.bookEvaluation,
                      },
                      {
                        action: "clinician_referral_email" as const,
                        icon: Mail,
                        label: t.studio.emailReferralSummary,
                      },
                    ].map((item) => (
                      <button
                        key={item.action}
                        type="button"
                        disabled={careBusy}
                        onClick={() => handleRunCareActions([item.action])}
                        className="flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-3 rounded-[3px] border bg-[var(--board-bg)] px-3 py-2 text-left text-[0.86rem] transition-colors duration-150 hover:bg-[var(--tray-bg)] disabled:cursor-not-allowed disabled:opacity-50"
                        style={{ borderColor: "var(--rule-hairline)" }}
                      >
                        <span className="inline-flex items-center gap-2 font-bold text-[var(--ink-primary)]">
                          <item.icon className="h-4 w-4 text-[var(--status-stop-ink)]" strokeWidth={1.75} />
                          {item.label}
                        </span>
                        <span className="font-mono-tabular whitespace-nowrap text-[0.75rem] font-semibold text-[var(--status-active)]">
                          Run
                        </span>
                      </button>
                    ))}
                  </div>
                  {careError && (
                    <div
                      role="alert"
                      className="mt-2.5 rounded-[3px] border-[1.5px] p-3 text-[0.84rem] font-bold"
                      style={{
                        borderColor: "var(--status-stop)",
                        backgroundColor: "var(--status-stop-tint)",
                        color: "var(--status-stop-ink)",
                      }}
                    >
                      {careError}
                    </div>
                  )}
                  {careReceipts.length > 0 && (
                    <ul
                      data-testid="referral-receipts"
                      className="font-mono-tabular mt-3 space-y-2 text-[0.76rem]"
                    >
                      {careReceipts.map((r, idx) => (
                        <li
                          key={`${r.tool}-${idx}`}
                          className="rounded-[3px] border bg-[var(--status-safe-tint)] p-2.5 text-[var(--ink-primary)]"
                          style={{ borderColor: "var(--status-safe)" }}
                        >
                          <div className="flex flex-wrap justify-between gap-2 font-semibold text-[var(--status-safe)]">
                            <span>{r.tool}</span>
                            <span>{r.status}</span>
                          </div>
                          {r.detail && <div className="mt-0.5 text-[var(--ink-muted)]">{r.detail}</div>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-5 border-t pt-4" style={{ borderColor: "var(--rule-hairline)" }}>
                  <h3 className="text-[0.82rem] font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                    Questions to bring to your clinician
                  </h3>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[0.9rem]">
                    {session.assessment.clinician_questions.map((q) => (
                      <li key={q}>{q}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : isLowConfidence ? (
              <div
                data-testid="retake-checklist-card"
                className="rounded-[4px] border bg-[var(--plate-bg)] p-6"
                style={{ borderColor: "var(--rule-hairline)" }}
              >
                <h2 className="font-display text-[1.25rem] font-bold text-[var(--ink-primary)]">
                  {t.studio.retakeChecklistHeading}
                </h2>
                <ul className="mt-3 list-disc space-y-2 pl-5 text-[0.9rem] leading-relaxed text-[var(--ink-primary)]">
                  {t.studio.retakeChecklistItems.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <dl
                  className="mt-5 border-t-[1.5px] text-[0.88rem]"
                  style={{ borderColor: "var(--rule-strong)" }}
                >
                  {[
                    ["Protocol", session.protocol_name],
                    ["Age band", session.intake.age_band],
                    ["Pain score", `${session.intake.pain_score} / 10`],
                    ["Language", session.intake.language.toUpperCase()],
                    ["24h consent", session.intake.consent_24h_delete ? "Confirmed" : "Missing"],
                  ].map(([k, v]) => (
                    <div
                      key={k}
                      className="flex items-center justify-between border-b py-2"
                      style={{ borderColor: "var(--rule-hairline)" }}
                    >
                      <dt className="text-[var(--ink-muted)]">{k}</dt>
                      <dd className="font-mono-tabular font-semibold text-[var(--ink-primary)]">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : isAwaitingUpload ? (
              <div
                className="rounded-[4px] border bg-[var(--plate-bg)] p-6"
                style={{ borderColor: "var(--rule-hairline)" }}
              >
                <h2 className="font-display text-[1.25rem] font-bold text-[var(--ink-primary)]">
                  Cleared intake summary
                </h2>
                <p
                  dir={language === "ar" ? "rtl" : "ltr"}
                  className="mt-2 text-[0.94rem] leading-[1.6] text-[var(--ink-muted)]"
                >
                  {localizedSummary}
                </p>
                <dl className="mt-4 border-t-[1.5px] text-[0.88rem]" style={{ borderColor: "var(--rule-strong)" }}>
                  {[
                    ["Session ID", session.id],
                    ["Protocol", session.protocol_name],
                    ["Age band", session.intake.age_band],
                    ["Pain score", `${session.intake.pain_score} / 10`],
                    ["Language", session.intake.language.toUpperCase()],
                    ["24h consent", session.intake.consent_24h_delete ? "Confirmed" : "Missing"],
                  ].map(([k, v]) => (
                    <div
                      key={k}
                      className="flex items-center justify-between border-b py-2"
                      style={{ borderColor: "var(--rule-hairline)" }}
                    >
                      <dt className="text-[var(--ink-muted)]">{k}</dt>
                      <dd className="font-mono-tabular font-semibold text-[var(--ink-primary)]">{v}</dd>
                    </div>
                  ))}
                </dl>
                {session.intake.patient_note && (
                  <p className="mt-4 rounded-[3px] border bg-[var(--board-bg)] p-3 text-[0.88rem] text-[var(--ink-primary)]" style={{ borderColor: "var(--rule-hairline)" }}>
                    “{session.intake.patient_note}”
                  </p>
                )}
              </div>
            ) : (
              <div>
                <div
                  role="tablist"
                  aria-label="Clinical assessment sections"
                  className="grid grid-cols-3 border-b-[1.5px]"
                  style={{ borderColor: "var(--rule-strong)" }}
                >
                  {[
                    { id: "summary" as const, label: t.studio.tabSummary },
                    { id: "evidence" as const, label: t.studio.tabEvidence },
                    { id: "care" as const, label: t.studio.tabCare },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={tab === item.id}
                      onClick={() => setTab(item.id)}
                      className="min-h-[48px] cursor-pointer border-b-2 text-[0.9rem] font-bold transition-colors duration-150"
                      style={{
                        borderColor: tab === item.id ? "var(--status-active)" : "transparent",
                        color: tab === item.id ? "var(--status-active)" : "var(--ink-muted)",
                        backgroundColor: tab === item.id ? "var(--plate-bg)" : "transparent",
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="mt-4 space-y-4">
                  {tab === "summary" && (
                    <>
                      <div>
                        <h2 className="font-display text-[1.32rem] font-bold leading-snug text-[var(--ink-primary)]">
                          {session.assessment.headline}
                        </h2>
                        <p
                          dir={language === "ar" ? "rtl" : "ltr"}
                          className="mt-2 text-[0.95rem] leading-[1.56] text-[var(--ink-muted)] [text-wrap:pretty]"
                        >
                          {localizedSummary}
                        </p>
                      </div>

                      <dl className="border-t-[1.5px] text-[0.88rem]" style={{ borderColor: "var(--rule-strong)" }}>
                        {(session.telemetry.protocol_id === "balance_hold"
                          ? [
                              [
                                session.telemetry.metrics.left_label,
                                formatMetricValue(
                                  session.telemetry.metrics.left_label,
                                  session.telemetry.metrics.left_peak_rom_deg,
                                ),
                              ],
                              [
                                session.telemetry.metrics.right_label,
                                formatMetricValue(
                                  session.telemetry.metrics.right_label,
                                  session.telemetry.metrics.right_peak_rom_deg,
                                ),
                              ],
                              [
                                "Target pelvic tilt",
                                `≤ ${session.telemetry.metrics.target_band_max_deg.toFixed(1)}°`,
                              ],
                              [
                                "Est. optical error",
                                `±${session.telemetry.quality.estimated_error_deg.toFixed(1)}°`,
                              ],
                              [
                                "Mean keypoint confidence",
                                `${session.telemetry.quality.mean_confidence.toFixed(2)}`,
                              ],
                              [
                                session.telemetry.metrics.max_deviation_label,
                                formatMetricValue(
                                  session.telemetry.metrics.max_deviation_label,
                                  session.telemetry.metrics.max_deviation_value,
                                ),
                              ],
                            ]
                          : [
                              [
                                session.telemetry.metrics.left_label,
                                formatMetricValue(
                                  session.telemetry.metrics.left_label,
                                  session.telemetry.metrics.left_peak_rom_deg,
                                ),
                              ],
                              [
                                session.telemetry.metrics.right_label,
                                formatMetricValue(
                                  session.telemetry.metrics.right_label,
                                  session.telemetry.metrics.right_peak_rom_deg,
                                ),
                              ],
                              [
                                "L/R asymmetry delta",
                                `Δ ${session.telemetry.metrics.asymmetry_delta_deg.toFixed(1)}°`,
                              ],
                              [
                                "Est. optical error",
                                `±${session.telemetry.quality.estimated_error_deg.toFixed(1)}°`,
                              ],
                              [
                                "Mean keypoint confidence",
                                `${session.telemetry.quality.mean_confidence.toFixed(2)}`,
                              ],
                              [
                                session.telemetry.metrics.max_deviation_label,
                                formatMetricValue(
                                  session.telemetry.metrics.max_deviation_label,
                                  session.telemetry.metrics.max_deviation_value,
                                ),
                              ],
                            ]
                        ).map(([k, v]) => (
                          <div
                            key={k}
                            className="flex items-center justify-between border-b py-2"
                            style={{ borderColor: "var(--rule-hairline)" }}
                          >
                            <dt className="text-[var(--ink-muted)]">{k}</dt>
                            <dd className="font-mono-tabular font-semibold text-[var(--ink-primary)]">{v}</dd>
                          </div>
                        ))}
                      </dl>

                      <div
                        data-testid="metric-explainer"
                        className="space-y-1.5 rounded-[3px] border bg-[var(--tray-bg)] p-3.5 text-[0.82rem] leading-relaxed text-[var(--ink-tray-muted)]"
                        style={{ borderColor: "var(--rule-hairline)" }}
                      >
                        <p className="font-bold text-[var(--ink-primary)]">
                          {t.studio.metricsExplainHeading}
                        </p>
                        <p>{t.studio.metricDeltaNote}</p>
                        <p>{t.studio.metricErrorNote}</p>
                        <p>{t.studio.metricConfidenceNote}</p>
                      </div>

                      {session.assessment.environment_hazards.length > 0 && (
                        <div>
                          <h3 className="text-[0.8rem] font-bold uppercase tracking-[0.04em] text-[var(--status-drift-ink)]">
                            Room & fall-risk cues (visual review)
                          </h3>
                          <ul className="mt-2.5 space-y-2.5">
                            {session.assessment.environment_hazards.map((hz) => (
                              <li
                                key={hz.keyframe_id}
                                className="rounded-[3px] border p-3 text-[0.88rem]"
                                style={{
                                  borderColor: "var(--status-drift)",
                                  backgroundColor: "var(--status-drift-tint)",
                                }}
                              >
                                <p className="font-bold text-[var(--ink-primary)]">{hz.hazard}</p>
                                <p className="mt-0.5 text-[var(--status-drift-ink)]">{hz.recommendation}</p>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="border-t pt-3" style={{ borderColor: "var(--rule-hairline)" }}>
                        <button
                          type="button"
                          data-testid="summary-find-care-btn"
                          onClick={() => setClinicianModalOpen(true)}
                          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 text-[0.88rem] font-bold text-[var(--status-active)] hover:underline"
                        >
                          <MapPin className="h-4 w-4" strokeWidth={1.75} />
                          <span>{t.clinicianFinder.summaryJumpBtn}</span>
                        </button>
                      </div>
                    </>
                  )}

                  {tab === "evidence" && (
                    <div className="space-y-6">
                      {session.assessment.observations.length > 0 && (
                        <div>
                          <h2 className="font-display text-[1.2rem] font-bold">
                            Timestamped 3D & visual findings
                          </h2>
                          <ul
                            data-testid="evidence-observations"
                            className="mt-3 divide-y border-y"
                            style={{ borderColor: "var(--rule-hairline)" }}
                          >
                            {session.assessment.observations.map((obs, idx) => (
                              <li key={`${obs.timestamp_sec}-${idx}`} className="py-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => seekTo(obs.timestamp_sec, true)}
                                    className="font-mono-tabular inline-flex min-h-[36px] cursor-pointer items-center rounded-[2px] border px-2 text-[0.75rem] font-semibold"
                                    style={{
                                      borderColor: "var(--status-drift)",
                                      backgroundColor: "var(--status-drift-tint)",
                                      color: "var(--status-drift-ink)",
                                    }}
                                  >
                                    {obs.timestamp_sec.toFixed(1)}s
                                  </button>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {obs.citation_ids.map((cid) => (
                                      <span
                                        key={cid}
                                        className="font-mono-tabular text-[0.75rem] font-semibold text-[var(--status-active)]"
                                      >
                                        [{cid}]
                                      </span>
                                    ))}
                                  </div>
                                </div>
                                <p className="mt-1.5 text-[0.88rem] text-[var(--ink-primary)]">
                                  {obs.finding}
                                </p>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div>
                        <h2 className="font-display text-[1.2rem] font-bold">
                          {t.studio.drillsHeading}
                        </h2>
                        <p className="mt-1 text-[0.84rem] text-[var(--ink-muted)]">
                          {t.studio.drillsHint}
                        </p>
                        <ul className="mt-3 divide-y border-y" style={{ borderColor: "var(--rule-hairline)" }}>
                          {session.assessment.drills.map((drill) => {
                            const isExpanded = Boolean(expandedDrills[drill.title]);
                            const guide = getLocalizedDrillGuide(
                              drill.title,
                              session.telemetry.protocol_id,
                              language,
                            );
                            const linkedCitation = session.assessment.citations.find(
                              (c) => c.id === drill.citation_id,
                            );
                            return (
                              <li key={drill.title} className="py-3.5">
                                <div className="flex items-baseline justify-between gap-2">
                                  <h3 className="font-bold text-[var(--ink-primary)]">{drill.title}</h3>
                                  <span className="font-mono-tabular text-[0.75rem] font-semibold text-[var(--status-active)]">
                                    [{drill.citation_id}]
                                  </span>
                                </div>
                                <p className="font-mono-tabular mt-0.5 text-[0.8rem] text-[var(--status-safe)]">
                                  {drill.dosage}
                                </p>
                                <p className="mt-1 text-[0.88rem] text-[var(--ink-muted)]">{drill.cue}</p>
                                <button
                                  type="button"
                                  aria-expanded={isExpanded}
                                  onClick={() => toggleDrill(drill.title)}
                                  className="mt-2 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 text-[0.84rem] font-bold text-[var(--status-active)] hover:underline"
                                >
                                  <span>{t.studio.howToDoThis}</span>
                                  <ChevronDown
                                    className={`h-4 w-4 transition-transform duration-150 ${
                                      isExpanded ? "rotate-180" : ""
                                    }`}
                                    strokeWidth={2}
                                  />
                                </button>
                                {isExpanded && (
                                  <div
                                    data-testid="drill-guide-panel"
                                    className="mt-2 space-y-3 rounded-[3px] border bg-[var(--board-bg)] p-3.5 text-[0.86rem]"
                                    style={{ borderColor: "var(--rule-hairline)" }}
                                  >
                                    <ol className="list-decimal space-y-1.5 pl-5 leading-relaxed text-[var(--ink-primary)]">
                                      {guide.steps.map((step) => (
                                        <li key={step}>{step}</li>
                                      ))}
                                    </ol>
                                    <div
                                      className="rounded-[3px] border bg-[var(--tray-bg)] p-2.5 text-[0.82rem] leading-relaxed text-[var(--ink-tray-muted)]"
                                      style={{ borderColor: "var(--rule-hairline)" }}
                                    >
                                      <span className="font-bold text-[var(--ink-primary)]">
                                        {t.studio.easierVersionLabel}{" "}
                                      </span>
                                      {guide.easierOption}
                                    </div>
                                    <p className="text-[0.82rem] font-semibold text-[var(--status-drift-ink)]">
                                      {t.studio.skipAskClinicianLabel} {guide.avoidIf}
                                    </p>
                                    {linkedCitation && (
                                      <a
                                        href={linkedCitation.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex min-h-[44px] items-center gap-1.5 font-bold text-[var(--status-active)] hover:underline"
                                      >
                                        <span>
                                          {t.studio.readIllustratedPrefix} {linkedCitation.domain}
                                        </span>
                                        <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                                      </a>
                                    )}
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                        <div
                          data-testid="pain-monitoring-rule"
                          className="mt-4 space-y-1.5 rounded-[3px] border bg-[var(--tray-bg)] p-3.5 text-[0.84rem] leading-relaxed text-[var(--ink-tray-muted)]"
                          style={{ borderColor: "var(--rule-hairline)" }}
                        >
                          <h3 className="font-bold text-[var(--ink-primary)]">
                            {t.studio.painRuleHeading}
                          </h3>
                          <p>
                            <span className="font-semibold text-[var(--ink-primary)]">
                              {t.studio.painDuringLabel}{" "}
                            </span>
                            {t.studio.painDuring}
                          </p>
                          <p>
                            <span className="font-semibold text-[var(--ink-primary)]">
                              {t.studio.painNextDayLabel}{" "}
                            </span>
                            {t.studio.painNextDay}
                          </p>
                          <p className="font-semibold text-[var(--status-drift-ink)]">
                            {t.studio.painScaleBack}
                          </p>
                        </div>
                      </div>

                      <div>
                        <h2 className="font-display text-[1.2rem] font-bold">
                          Public-health sources (Tavily domain-locked)
                        </h2>
                        <ul className="mt-3 space-y-3">
                          {session.assessment.citations.map((cit) => (
                            <li
                              key={cit.id}
                              className="rounded-[3px] border bg-[var(--plate-bg)] p-3.5 text-[0.88rem]"
                              style={{ borderColor: "var(--rule-hairline)" }}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono-tabular text-[0.75rem] font-semibold text-[var(--ink-muted)]">
                                  {cit.id} · {cit.domain}
                                </span>
                                <a
                                  href={cit.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 font-bold text-[var(--status-active)] hover:underline"
                                >
                                  Open <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                                </a>
                              </div>
                              <p className="mt-1 font-bold text-[var(--ink-primary)]">{cit.title}</p>
                              <p className="mt-1 italic text-[var(--ink-muted)]">“{cit.extracted_snippet}”</p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  {tab === "care" && (
                    <div className="space-y-5">
                      <div>
                        <h2 className="font-display text-[1.2rem] font-bold">
                          Export care plan via Composio v3
                        </h2>
                        <p className="mt-1 text-[0.88rem] text-[var(--ink-muted)]">
                          Use Demo Workspace for instant runtime receipts without personal OAuth,
                          or connect your own accounts. Clinician emails default to skeleton-only
                          metrics without raw home background video.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 rounded-[3px] border bg-[var(--tray-bg)] p-1" style={{ borderColor: "var(--rule-hairline)" }}>
                        {[
                          { id: "demo_workspace" as const, label: "Demo Workspace" },
                          { id: "user_oauth" as const, label: "My OAuth" },
                        ].map((mode) => (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={() => setCareMode(mode.id)}
                            className="min-h-[44px] cursor-pointer rounded-[2px] text-[0.84rem] font-bold"
                            style={{
                              backgroundColor: careMode === mode.id ? "var(--plate-bg)" : "transparent",
                              color: careMode === mode.id ? "var(--ink-primary)" : "var(--ink-muted)",
                            }}
                          >
                            {mode.label}
                          </button>
                        ))}
                      </div>

                      {careMode === "user_oauth" && (
                        <div
                          className="rounded-[3px] border bg-[var(--board-bg)] p-3.5"
                          style={{ borderColor: "var(--rule-hairline)" }}
                        >
                          <p className="text-[0.82rem] font-bold text-[var(--ink-primary)]">
                            Link your accounts (user-scoped OAuth)
                          </p>
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            {(
                              [
                                { toolkit: "googlecalendar" as const, label: "Connect Google Calendar" },
                                { toolkit: "notion" as const, label: "Connect Notion" },
                                { toolkit: "gmail" as const, label: "Connect Gmail" },
                              ] as const
                            ).map((item) => (
                              <button
                                key={item.toolkit}
                                type="button"
                                onClick={() => handleAuthorizeToolkit(item.toolkit)}
                                className="min-h-[44px] cursor-pointer rounded-[3px] border bg-[var(--plate-bg)] px-3 text-[0.8rem] font-bold text-[var(--status-active)] hover:bg-[var(--status-active-tint)]"
                                style={{ borderColor: "var(--status-active)" }}
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                          {oauthLink && (
                            <div
                              data-testid="oauth-redirect-card"
                              role="status"
                              className="font-mono-tabular mt-3 rounded-[3px] border bg-[var(--plate-bg)] p-2.5 text-[0.75rem]"
                              style={{ borderColor: "var(--status-active)" }}
                            >
                              <p className="font-semibold text-[var(--ink-primary)]">
                                {oauthLink.toolkit} link ready
                                {oauthLink.isDemoPreview ? " (demo preview)" : ""}
                              </p>
                              <a
                                href={oauthLink.redirectUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-0.5 block break-all text-[var(--status-active)] underline"
                              >
                                {oauthLink.redirectUrl}
                              </a>
                            </div>
                          )}
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="clinician-email-input"
                          className="block text-[0.82rem] font-bold text-[var(--ink-primary)]"
                        >
                          {t.studio.clinicianEmailLabel}
                        </label>
                        <input
                          id="clinician-email-input"
                          type="email"
                          value={recipientEmail}
                          onChange={(e) => setRecipientEmail(e.target.value)}
                          placeholder={t.studio.clinicianEmailPlaceholder}
                          className="mt-1 min-h-[44px] w-full rounded-[3px] border bg-[var(--plate-bg)] px-3 py-2 text-[0.86rem] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                          style={{ borderColor: "var(--rule-hairline)" }}
                        />
                      </div>

                      <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 text-[0.84rem] text-[var(--ink-primary)]">
                        <input
                          id="skeleton-only-toggle"
                          type="checkbox"
                          checked={skeletonOnly}
                          onChange={(e) => setSkeletonOnly(e.target.checked)}
                          className="mt-0.5 h-5 w-5 accent-[#116149]"
                        />
                        <span>{t.studio.skeletonOnlyLabel}</span>
                      </label>

                      <button
                        type="button"
                        disabled={careBusy}
                        onClick={() =>
                          handleRunCareActions([
                            "calendar_schedule",
                            "notion_log",
                            "gmail_report",
                          ])
                        }
                        className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-[3px] bg-[var(--status-active)] px-4 text-[0.9rem] font-bold text-white transition-colors duration-150 hover:bg-[var(--status-active-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {careBusy ? t.studio.dispatchingCare : t.studio.runAll3Care}
                      </button>

                      <div className="space-y-2.5">
                        {[
                          {
                            action: "calendar_schedule" as const,
                            icon: Calendar,
                            label: t.studio.scheduleCalendar,
                          },
                          {
                            action: "notion_log" as const,
                            icon: FileText,
                            label: t.studio.logNotion,
                          },
                          {
                            action: "gmail_report" as const,
                            icon: Mail,
                            label: t.studio.emailGmailReport,
                          },
                        ].map((item) => (
                          <button
                            key={item.action}
                            type="button"
                            disabled={careBusy}
                            onClick={() => handleRunCareActions([item.action])}
                            className="flex min-h-[48px] w-full cursor-pointer items-center justify-between gap-3 rounded-[3px] border bg-[var(--plate-bg)] px-3.5 py-2.5 text-left text-[0.86rem] transition-colors duration-150 hover:bg-[var(--tray-bg)] disabled:cursor-not-allowed disabled:opacity-50"
                            style={{ borderColor: "var(--rule-hairline)" }}
                          >
                            <span className="inline-flex items-center gap-2 font-bold text-[var(--ink-primary)]">
                              <item.icon className="h-4 w-4 text-[var(--status-active)]" strokeWidth={1.75} />
                              {item.label}
                            </span>
                            <span className="font-mono-tabular whitespace-nowrap text-[0.75rem] font-semibold text-[var(--status-active)]">
                              Run
                            </span>
                          </button>
                        ))}
                      </div>

                      {careError && (
                        <div
                          role="alert"
                          className="rounded-[3px] border-[1.5px] p-3 text-[0.84rem] font-bold"
                          style={{
                            borderColor: "var(--status-stop)",
                            backgroundColor: "var(--status-stop-tint)",
                            color: "var(--status-stop-ink)",
                          }}
                        >
                          {careError}
                        </div>
                      )}

                      {careReceipts.length > 0 && (
                        <ul
                          data-testid="care-receipts"
                          className="font-mono-tabular space-y-2 text-[0.76rem]"
                        >
                          {careReceipts.map((r, idx) => (
                            <li
                              key={`${r.tool}-${idx}`}
                              className="rounded-[3px] border bg-[var(--status-safe-tint)] p-3 text-[var(--ink-primary)]"
                              style={{ borderColor: "var(--status-safe)" }}
                            >
                              <div className="flex flex-wrap justify-between gap-2 font-semibold text-[var(--status-safe)]">
                                <span>{r.tool}</span>
                                <span>{r.status}</span>
                              </div>
                              <div className="mt-0.5 text-[var(--ink-muted)]">
                                {r.mode}
                                {r.privacy_mode ? ` · ${r.privacy_mode}` : ""}
                              </div>
                              {r.detail && (
                                <div className="mt-0.5 break-words text-[var(--ink-primary)]">
                                  {r.detail}
                                </div>
                              )}
                              {r.external_url && (
                                <a
                                  href={r.external_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-1 inline-flex items-center gap-1 font-semibold text-[var(--status-active)] underline"
                                >
                                  Open receipt <ExternalLink className="h-3 w-3" strokeWidth={1.75} />
                                </a>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="border-t pt-4" style={{ borderColor: "var(--rule-hairline)" }}>
                        <button
                          type="button"
                          data-testid="care-find-care-btn"
                          onClick={() => setClinicianModalOpen(true)}
                          className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-[3px] border-[1.5px] bg-[var(--plate-bg)] px-4 text-[0.9rem] font-bold text-[var(--status-active)] transition-colors duration-150 hover:bg-[var(--status-active-tint)]"
                          style={{ borderColor: "var(--status-active)" }}
                        >
                          <MapPin className="h-4 w-4" strokeWidth={2} />
                          <span>{t.clinicianFinder.heading}</span>
                        </button>
                      </div>

                      <div className="border-t pt-4" style={{ borderColor: "var(--rule-hairline)" }}>
                        <h3 className="text-[0.82rem] font-bold uppercase tracking-[0.04em] text-[var(--ink-muted)]">
                          Questions for your physical therapist
                        </h3>
                        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[0.9rem] text-[var(--ink-primary)]">
                          {session.assessment.clinician_questions.map((q) => (
                            <li key={q}>{q}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  <p className="border-t pt-4 text-[0.78rem] text-[var(--ink-muted)]" style={{ borderColor: "var(--rule-hairline)" }}>
                    {session.assessment.disclaimer}
                  </p>
                </div>
              </div>
            )}
          </aside>
        </div>
        </div>
      </main>

      <PipelineTraceDrawer
        open={traceOpen}
        onClose={closeTrace}
        trace={traceState}
        dataSource={dataSource}
      />

      <ClinicianLocator
        open={clinicianModalOpen}
        onClose={closeClinicianModal}
        protocolId={session.telemetry.protocol_id}
        isStop={isStop}
        onScheduleClinic={handleScheduleClinicVisit}
        calendarBusy={careBusy}
      />

      <CameraRecorderModal
        open={recorderOpen}
        onClose={closeRecorder}
        protocolId={session.telemetry.protocol_id}
        protocolName={session.protocol_name}
        onClipReady={handleRecordedClip}
      />
    </div>
  );
}
