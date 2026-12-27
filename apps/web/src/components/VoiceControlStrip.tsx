"use client";

import { useState } from "react";
import { Mic, MicOff, Volume2, VolumeX, X } from "lucide-react";
import { useAccessibility } from "./AccessibilityProvider";
import { useVoiceAssistant } from "./VoiceAssistantProvider";
import { getUiStrings } from "@/lib/i18n";

export function VoiceControlStrip() {
  const { language } = useAccessibility();
  const t = getUiStrings(language);
  const {
    voiceOpen,
    setVoiceOpen,
    listening,
    micSupported,
    interimTranscript,
    startListening,
    stopListening,
    speaking,
    autoRead,
    setAutoRead,
    stopSpeaking,
    busy,
    lastReply,
    lastTools,
    capabilities,
    submitCommand,
  } = useVoiceAssistant();
  const [commandText, setCommandText] = useState("");

  if (!voiceOpen) return null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = commandText.trim();
    if (!text) return;
    setCommandText("");
    await submitCommand(text);
  };

  return (
    <section
      data-testid="voice-control-strip"
      aria-label={t.voice.stripLabel}
      className="no-print border-b-[1.5px] bg-[var(--tray-bg)]"
      style={{ borderColor: "var(--rule-strong)" }}
    >
      <div className="mx-auto max-w-[1400px] space-y-2.5 px-3 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="voice-mic-btn"
            aria-pressed={listening}
            disabled={!micSupported && !listening}
            onClick={() => (listening ? stopListening() : startListening())}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[3px] border px-3 text-[0.84rem] font-bold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50"
            style={{
              borderColor: listening ? "var(--status-active)" : "var(--rule-strong)",
              backgroundColor: listening ? "var(--status-active)" : "var(--plate-bg)",
              color: listening ? "#FFFFFF" : "var(--ink-primary)",
            }}
          >
            {listening ? (
              <MicOff className="h-4 w-4" strokeWidth={2} />
            ) : (
              <Mic className="h-4 w-4 text-[var(--status-active)]" strokeWidth={2} />
            )}
            <span>{listening ? t.voice.stopListening : t.voice.startListening}</span>
          </button>

          <button
            type="button"
            data-testid="voice-read-page-btn"
            disabled={busy}
            onClick={() => void submitCommand("read page summary")}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[3px] border bg-[var(--plate-bg)] px-3 text-[0.84rem] font-bold text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--board-bg)] disabled:opacity-50"
            style={{ borderColor: "var(--rule-hairline)" }}
          >
            <Volume2 className="h-4 w-4 text-[var(--status-active)]" strokeWidth={1.75} />
            <span>{t.voice.readPage}</span>
          </button>

          <button
            type="button"
            data-testid="voice-stop-audio-btn"
            onClick={stopSpeaking}
            disabled={!speaking}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[3px] border bg-[var(--plate-bg)] px-3 text-[0.84rem] font-bold text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--board-bg)] disabled:cursor-not-allowed disabled:opacity-45"
            style={{ borderColor: "var(--rule-hairline)" }}
          >
            <VolumeX className="h-4 w-4 text-[var(--ink-muted)]" strokeWidth={1.75} />
            <span>{t.voice.stopAudio}</span>
          </button>

          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[3px] border bg-[var(--plate-bg)] px-3 text-[0.82rem] font-bold text-[var(--ink-primary)]" style={{ borderColor: "var(--rule-hairline)" }}>
            <input
              type="checkbox"
              checked={autoRead}
              onChange={(e) => setAutoRead(e.target.checked)}
              className="h-4 w-4 accent-[#1E5099]"
            />
            <span>{t.voice.autoRead}</span>
          </label>

          <span
            data-testid="voice-backend-badge"
            className="font-mono-tabular inline-flex min-h-[32px] items-center rounded-[2px] border px-2 py-0.5 text-[0.75rem] font-semibold"
            style={{
              borderColor:
                capabilities.speech_backend === "nebius_nvidia_gpu"
                  ? "var(--status-safe)"
                  : "var(--rule-hairline)",
              backgroundColor:
                capabilities.speech_backend === "nebius_nvidia_gpu"
                  ? "var(--status-safe-tint)"
                  : "var(--plate-bg)",
              color:
                capabilities.speech_backend === "nebius_nvidia_gpu"
                  ? "var(--status-safe)"
                  : "var(--ink-tray-muted)",
            }}
          >
            {capabilities.speech_backend === "nebius_nvidia_gpu"
              ? "NVIDIA GPU SPEECH · Parakeet + Magpie"
              : "BROWSER SPEECH · Tool Agent"}
          </span>

          <button
            type="button"
            aria-label="Close voice control"
            onClick={() => setVoiceOpen(false)}
            className="ml-auto flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[3px] border bg-[var(--plate-bg)] text-[var(--ink-primary)] hover:bg-[var(--board-bg)]"
            style={{ borderColor: "var(--rule-hairline)" }}
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
          <label htmlFor="voice-command-input" className="sr-only">
            {t.voice.stripLabel}
          </label>
          <input
            id="voice-command-input"
            data-testid="voice-command-input"
            type="text"
            value={commandText}
            onChange={(e) => setCommandText(e.target.value)}
            placeholder={t.voice.inputPlaceholder}
            className="min-h-[44px] flex-1 basis-[220px] rounded-[3px] border bg-[var(--plate-bg)] px-3 py-2 text-[0.88rem] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
            style={{ borderColor: "var(--rule-hairline)" }}
          />
          <button
            type="submit"
            data-testid="voice-command-submit"
            disabled={busy || !commandText.trim()}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[3px] bg-[var(--status-active)] px-4 text-[0.86rem] font-bold text-white transition-colors duration-150 hover:bg-[var(--status-active-hover)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {busy ? "..." : t.voice.runCommand}
          </button>
        </form>

        {!micSupported && (
          <p className="text-[0.78rem] text-[var(--ink-tray-muted)]">
            {t.voice.unsupportedMicHint}
          </p>
        )}

        {(listening || interimTranscript || lastReply || lastTools.length > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2" style={{ borderColor: "var(--rule-hairline)" }}>
            <p
              data-testid="voice-reply"
              role="status"
              aria-live="polite"
              className="text-[0.84rem] text-[var(--ink-primary)]"
            >
              {listening && !interimTranscript
                ? t.voice.listeningStatus
                : interimTranscript
                  ? `“${interimTranscript}”`
                  : lastReply}
            </p>
            {lastTools.length > 0 && (
              <div
                data-testid="voice-tool-badges"
                className="font-mono-tabular flex flex-wrap items-center gap-1.5"
              >
                {lastTools.map((tool, idx) => (
                  <span
                    key={`${tool.name}-${idx}`}
                    className="rounded-[2px] border border-[var(--status-active)] bg-[var(--status-active-tint)] px-2 py-0.5 text-[0.75rem] font-semibold text-[var(--status-active)]"
                  >
                    {tool.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
