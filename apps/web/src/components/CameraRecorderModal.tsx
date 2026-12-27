"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  RefreshCw,
  RotateCcw,
  Square,
  Video,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { getLocalizedProtocolGuide } from "@/lib/exercise-guides";
import { getUiStrings } from "@/lib/i18n";
import type { ProtocolId } from "@/lib/types";
import { useAccessibility } from "./AccessibilityProvider";
import { useVoiceAssistant } from "./VoiceAssistantProvider";

interface CameraRecorderModalProps {
  open: boolean;
  onClose: () => void;
  protocolId: ProtocolId;
  protocolName: string;
  onClipReady: (file: File, mime: string) => void;
}

const MAX_RECORD_SECONDS = 30;
const COUNTDOWN_SECONDS = 5;
const MIME_CANDIDATES = [
  "video/mp4;codecs=avc1",
  "video/mp4",
  "video/webm;codecs=vp9",
  "video/webm;codecs=vp8",
  "video/webm",
];

function selectSupportedMime(): string {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return "video/webm";
  }
  for (const cand of MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(cand)) return cand;
  }
  return "video/webm";
}

function normalizeMime(raw: string): { mime: string; ext: "mp4" | "webm" } {
  const clean = raw.split(";", 1)[0].trim().toLowerCase();
  if (clean === "video/mp4") return { mime: "video/mp4", ext: "mp4" };
  return { mime: "video/webm", ext: "webm" };
}

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.min(MAX_RECORD_SECONDS, Math.floor(sec)));
  return `00:${String(s).padStart(2, "0")}`;
}

export function CameraRecorderModal({
  open,
  onClose,
  protocolId,
  protocolName,
  onClipReady,
}: CameraRecorderModalProps) {
  const { language } = useAccessibility();
  const { speak, stopSpeaking } = useVoiceAssistant();
  const t = getUiStrings(language).recorder;
  const guide = getLocalizedProtocolGuide(protocolId, language);

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const countdownTimerRef = useRef<number | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const selectedMimeRef = useRef<string>("video/webm");

  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [useCountdown, setUseCountdown] = useState(true);
  const [showFraming, setShowFraming] = useState(true);
  const [voiceCues, setVoiceCues] = useState(true);
  const [phase, setPhase] = useState<"idle" | "countdown" | "recording" | "review">("idle");
  const [countdownVal, setCountdownVal] = useState(COUNTDOWN_SECONDS);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [cameraReady, setCameraReady] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedMime, setRecordedMime] = useState<string>("video/webm");
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);

  const clearTimers = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
  }, []);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const stopRecorderOnly = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") {
      try {
        rec.stop();
      } catch {
        // Ignore already-stopped recorder.
      }
    }
  }, []);

  const handleClose = useCallback(() => {
    clearTimers();
    stopSpeaking();
    const rec = recorderRef.current;
    if (rec) {
      rec.ondataavailable = null;
      rec.onstop = null;
      if (rec.state !== "inactive") {
        try {
          rec.stop();
        } catch {
          // Ignore teardown errors.
        }
      }
      recorderRef.current = null;
    }
    stopStream();
    setPhase("idle");
    setElapsedSec(0);
    setCountdownVal(COUNTDOWN_SECONDS);
    setErrorMsg(null);
    setRecordedBlob(null);
    onClose();
  }, [clearTimers, onClose, stopSpeaking, stopStream]);

  // Create & revoke review video object URL
  useEffect(() => {
    if (!recordedBlob) {
      setRecordedUrl(null);
      return;
    }
    const url = URL.createObjectURL(recordedBlob);
    setRecordedUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [recordedBlob]);

  // Open/close modal keyboard + scroll lock + focus top-left X
  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [handleClose, open]);

  // Start camera stream whenever modal opens in idle state or facingMode changes
  useEffect(() => {
    if (!open || phase === "review") return;
    let cancelled = false;

    const startCamera = async () => {
      setErrorMsg(null);
      stopStream();
      if (
        typeof navigator === "undefined" ||
        typeof navigator.mediaDevices?.getUserMedia !== "function" ||
        typeof MediaRecorder === "undefined"
      ) {
        setErrorMsg(t.unsupportedError);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        });
        if (cancelled) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        streamRef.current = stream;
        if (liveVideoRef.current) {
          liveVideoRef.current.srcObject = stream;
          void liveVideoRef.current.play().catch(() => {
            // Autoplay may wait on user gesture in headless tests.
          });
        }
        setCameraReady(true);
      } catch {
        if (!cancelled) {
          setErrorMsg(t.permissionError);
        }
      }
    };

    void startCamera();
    return () => {
      cancelled = true;
      clearTimers();
      stopStream();
    };
    // Only re-open camera on modal open, facingMode switch, or returning from review.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, facingMode, phase === "review"]);

  const beginMediaRecording = useCallback(() => {
    const stream = streamRef.current;
    if (!stream) {
      setErrorMsg(t.permissionError);
      setPhase("idle");
      return;
    }

    const chosenMime = selectSupportedMime();
    selectedMimeRef.current = chosenMime;
    chunksRef.current = [];
    setElapsedSec(0);

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, {
        mimeType: chosenMime,
        videoBitsPerSecond: 2_500_000,
      });
    } catch {
      try {
        recorder = new MediaRecorder(stream);
      } catch {
        setErrorMsg(t.unsupportedError);
        setPhase("idle");
        return;
      }
    }

    recorderRef.current = recorder;
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunksRef.current.push(ev.data);
      }
    };
    recorder.onstop = () => {
      clearTimers();
      const rawType = recorder.mimeType || selectedMimeRef.current || "video/webm";
      const { mime } = normalizeMime(rawType);
      const blob = new Blob(chunksRef.current, { type: mime });
      stopStream();
      setRecordedMime(mime);
      setRecordedBlob(blob);
      setPhase("review");
    };

    try {
      recorder.start(250);
    } catch {
      setErrorMsg(t.unsupportedError);
      setPhase("idle");
      return;
    }

    setPhase("recording");
    if (voiceCues) {
      speak("Begin.", language);
    }
    const startTs = performance.now();
    recordTimerRef.current = window.setInterval(() => {
      const elapsed = (performance.now() - startTs) / 1000;
      setElapsedSec(elapsed);
      if (elapsed >= MAX_RECORD_SECONDS) {
        stopRecorderOnly();
      }
    }, 100);
  }, [clearTimers, language, speak, stopRecorderOnly, stopStream, t.permissionError, t.unsupportedError, voiceCues]);

  const handleStartClick = () => {
    setErrorMsg(null);
    if (!useCountdown) {
      beginMediaRecording();
      return;
    }
    setCountdownVal(COUNTDOWN_SECONDS);
    setPhase("countdown");
    if (voiceCues) {
      speak("Step back into the frame. Starting in 5 seconds.", language);
    }
    let remaining = COUNTDOWN_SECONDS;
    countdownTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearTimers();
        setCountdownVal(0);
        beginMediaRecording();
      } else {
        setCountdownVal(remaining);
      }
    }, 1000);
  };

  const handleStopClick = () => {
    if (phase === "countdown") {
      clearTimers();
      stopSpeaking();
      setPhase("idle");
      setCountdownVal(COUNTDOWN_SECONDS);
      return;
    }
    stopRecorderOnly();
  };

  const handleRetake = () => {
    setRecordedBlob(null);
    setElapsedSec(0);
    setCountdownVal(COUNTDOWN_SECONDS);
    setErrorMsg(null);
    setPhase("idle");
  };

  const handleUseClip = () => {
    if (!recordedBlob) return;
    const { mime, ext } = normalizeMime(recordedMime);
    const file = new File([recordedBlob], `recorded-${protocolId}.${ext}`, {
      type: mime,
    });
    clearTimers();
    stopStream();
    setRecordedBlob(null);
    setPhase("idle");
    onClipReady(file, mime);
  };

  if (!open) return null;

  const progressPct = Math.min(100, (elapsedSec / MAX_RECORD_SECONDS) * 100);
  const clipMb = recordedBlob ? (recordedBlob.size / (1024 * 1024)).toFixed(2) : "0.00";

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-modal-title"
      data-testid="camera-recorder-modal"
    >
      <button
        type="button"
        aria-label="Close camera recorder backdrop"
        onClick={handleClose}
        className="fixed inset-0 cursor-default bg-[rgba(16,20,24,0.42)]"
      />

      <div
        className="relative z-10 flex max-h-[92vh] w-full max-w-[920px] flex-col overflow-hidden rounded-[4px] border-[1.5px] bg-[var(--plate-bg)]"
        style={{ borderColor: "var(--rule-strong)" }}
      >
        {/* Top bar with explicit top-left X close button */}
        <div
          className="flex shrink-0 items-center gap-3 border-b-[1.5px] bg-[var(--board-bg)] px-4 py-3 sm:px-5"
          style={{ borderColor: "var(--rule-strong)" }}
        >
          <button
            ref={closeBtnRef}
            type="button"
            data-testid="camera-modal-close"
            onClick={handleClose}
            aria-label="Close camera recorder"
            className="flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[3px] border-[1.5px] bg-[var(--plate-bg)] text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--tray-bg)]"
            style={{ borderColor: "var(--rule-strong)" }}
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
          <div className="min-w-0">
            <h2
              id="camera-modal-title"
              data-testid="camera-modal-title"
              className="font-display text-[1.22rem] font-bold leading-snug text-[var(--ink-primary)]"
            >
              {t.modalTitle}
            </h2>
            <p className="font-mono-tabular mt-0.5 text-[0.75rem] text-[var(--ink-muted)]">
              {protocolName} · {t.maxDurationNote}
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {errorMsg && (
            <div
              data-testid="camera-error-alert"
              role="alert"
              className="mb-4 rounded-[3px] border-[1.5px] p-3.5 text-[0.88rem] font-bold"
              style={{
                borderColor: "var(--status-stop)",
                backgroundColor: "var(--status-stop-tint)",
                color: "var(--status-stop-ink)",
              }}
            >
              {errorMsg}
            </div>
          )}

          {/* Camera stage OR recorded review video */}
          <div
            className="relative aspect-[16/10] w-full overflow-hidden rounded-[4px] border-[1.5px] bg-[#101418]"
            style={{ borderColor: "var(--rule-strong)" }}
          >
            {phase === "review" && recordedUrl ? (
              <video
                data-testid="camera-review-video"
                src={recordedUrl}
                controls
                playsInline
                muted
                className="block h-full w-full bg-[#101418] object-contain"
              />
            ) : (
              <>
                <video
                  ref={liveVideoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`block h-full w-full object-cover ${
                    facingMode === "user" ? "-scale-x-100" : ""
                  }`}
                />

                {!cameraReady && !errorMsg && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#101418] text-white">
                    <Camera className="h-8 w-8 text-[#9AA5B4]" strokeWidth={1.75} />
                    <span className="font-mono-tabular text-[0.82rem] text-[#E5E9F0]">
                      Starting camera ({facingMode === "environment" ? t.rearCamera : t.frontCamera})…
                    </span>
                  </div>
                )}

                {/* Real-time architectural head-to-ankle SVG framing guide */}
                {showFraming && (
                  <svg
                    data-testid="camera-framing-overlay"
                    viewBox="0 0 640 400"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  >
                    {/* Subtle head-to-ankle box */}
                    <rect
                      x="210"
                      y="44"
                      width="220"
                      height="308"
                      fill="none"
                      stroke="rgba(255,255,255,0.72)"
                      strokeWidth="1.5"
                      strokeDasharray="6 5"
                    />
                    {/* Crisp corner brackets */}
                    <path
                      d="M210 72 V44 H238 M402 44 H430 V72 M210 324 V352 H238 M402 352 H430 V324"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="3"
                    />
                    {/* Vertical centerline */}
                    <line
                      x1="320"
                      y1="44"
                      x2="320"
                      y2="352"
                      stroke="rgba(234,240,249,0.5)"
                      strokeWidth="1"
                      strokeDasharray="4 6"
                    />
                    {/* Floor plane line */}
                    <line
                      x1="72"
                      y1="352"
                      x2="568"
                      y2="352"
                      stroke="#1E5099"
                      strokeWidth="2.5"
                    />
                    <text
                      x="320"
                      y="32"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="12"
                      fontWeight="700"
                      fontFamily="var(--font-mono)"
                    >
                      HEAD LINE
                    </text>
                    <text
                      x="320"
                      y="374"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="12"
                      fontWeight="700"
                      fontFamily="var(--font-mono)"
                    >
                      FLOOR · FEET VISIBLE
                    </text>
                  </svg>
                )}

                {/* Top-left protocol camera tag & top-right REC status */}
                <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                  <span className="font-mono-tabular rounded-[2px] border border-white/40 bg-[#101418]/80 px-2.5 py-1 text-[0.75rem] font-semibold text-white">
                    {guide.cameraTag}
                  </span>
                  {phase === "recording" && (
                    <span
                      data-testid="camera-rec-badge"
                      className="font-mono-tabular inline-flex items-center gap-1.5 rounded-[2px] border border-white/40 bg-[var(--status-stop)] px-2.5 py-1 text-[0.75rem] font-bold text-white"
                    >
                      <span className="inline-block h-2 w-2 rounded-full bg-white" />
                      REC {formatTimer(elapsedSec)} / 00:{MAX_RECORD_SECONDS}
                    </span>
                  )}
                </div>

                {/* Big tabular countdown overlay */}
                {phase === "countdown" && (
                  <div
                    data-testid="camera-countdown-overlay"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#101418]/40"
                  >
                    <span className="font-mono-tabular rounded-[4px] border-2 border-white bg-[#101418]/85 px-8 py-4 text-[4rem] font-bold leading-none text-white">
                      {countdownVal}
                    </span>
                  </div>
                )}

                {/* Recording progress bar */}
                {phase === "recording" && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5 bg-black/50">
                    <div
                      className="h-full bg-[var(--status-stop)] transition-[width] duration-100"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                )}
              </>
            )}
          </div>

          <p className="mt-2.5 text-[0.86rem] text-[var(--ink-muted)]">
            {phase === "review"
              ? `${protocolName} · ${clipMb} MB · ${formatTimer(elapsedSec)}`
              : t.framingCue}
          </p>

          {/* Controls row */}
          {phase === "review" ? (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-testid="camera-use-clip-btn"
                onClick={handleUseClip}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-[3px] bg-[var(--status-active)] px-5 text-[0.92rem] font-bold text-white transition-colors duration-150 hover:bg-[var(--status-active-hover)]"
              >
                <Check className="h-4 w-4" strokeWidth={2.2} />
                <span>{t.useClipBtn}</span>
              </button>
              <button
                type="button"
                data-testid="camera-retake-btn"
                onClick={handleRetake}
                className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-[3px] border-[1.5px] bg-[var(--plate-bg)] px-4 text-[0.9rem] font-bold text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--tray-bg)]"
                style={{ borderColor: "var(--rule-strong)" }}
              >
                <RotateCcw className="h-4 w-4" strokeWidth={2} />
                <span>{t.retakeBtn}</span>
              </button>
            </div>
          ) : (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {phase === "idle" ? (
                  <button
                    type="button"
                    data-testid="camera-start-btn"
                    disabled={!cameraReady || Boolean(errorMsg)}
                    onClick={handleStartClick}
                    className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-[3px] bg-[var(--status-active)] px-5 text-[0.92rem] font-bold text-white transition-colors duration-150 hover:bg-[var(--status-active-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Video className="h-4 w-4" strokeWidth={2} />
                    <span>{t.startBtn}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="camera-stop-btn"
                    onClick={handleStopClick}
                    className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-[3px] bg-[var(--status-stop)] px-5 text-[0.92rem] font-bold text-white transition-colors duration-150 hover:opacity-90"
                  >
                    <Square className="h-4 w-4 fill-white" strokeWidth={2} />
                    <span>{t.stopBtn}</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="camera-countdown-toggle"
                  disabled={phase !== "idle"}
                  aria-pressed={useCountdown}
                  onClick={() => setUseCountdown((v) => !v)}
                  className="min-h-[44px] cursor-pointer rounded-[3px] border px-3 text-[0.8rem] font-bold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45"
                  style={{
                    borderColor: useCountdown ? "var(--status-active)" : "var(--rule-hairline)",
                    backgroundColor: useCountdown ? "var(--status-active-tint)" : "var(--plate-bg)",
                    color: useCountdown ? "var(--status-active)" : "var(--ink-muted)",
                  }}
                >
                  {useCountdown ? t.countdownLabel : t.instantLabel}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={showFraming}
                  onClick={() => setShowFraming((v) => !v)}
                  className="min-h-[44px] cursor-pointer rounded-[3px] border px-3 text-[0.8rem] font-bold transition-colors duration-150"
                  style={{
                    borderColor: showFraming ? "var(--status-active)" : "var(--rule-hairline)",
                    backgroundColor: showFraming ? "var(--status-active-tint)" : "var(--plate-bg)",
                    color: showFraming ? "var(--status-active)" : "var(--ink-muted)",
                  }}
                >
                  {t.framingToggle}
                </button>

                <button
                  type="button"
                  aria-pressed={voiceCues}
                  onClick={() => setVoiceCues((v) => !v)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-[3px] border px-3 text-[0.8rem] font-bold transition-colors duration-150"
                  style={{
                    borderColor: voiceCues ? "var(--status-active)" : "var(--rule-hairline)",
                    backgroundColor: voiceCues ? "var(--status-active-tint)" : "var(--plate-bg)",
                    color: voiceCues ? "var(--status-active)" : "var(--ink-muted)",
                  }}
                >
                  {voiceCues ? (
                    <Volume2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )}
                  <span>{t.voiceCueToggle}</span>
                </button>

                <button
                  type="button"
                  disabled={phase !== "idle"}
                  onClick={() =>
                    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"))
                  }
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[3px] border bg-[var(--plate-bg)] px-3 text-[0.8rem] font-bold text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--tray-bg)] disabled:cursor-not-allowed disabled:opacity-45"
                  style={{ borderColor: "var(--rule-hairline)" }}
                >
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>{t.flipCameraBtn}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
