"use client";

import Link from "next/link";
import { Activity, Globe, Mic } from "lucide-react";
import { useAccessibility } from "./AccessibilityProvider";
import { useVoiceAssistant } from "./VoiceAssistantProvider";
import { VoiceControlStrip } from "./VoiceControlStrip";
import { getUiStrings } from "@/lib/i18n";
import type { LanguageCode } from "@/lib/types";

const STATION_IDS = [
  { id: 1, code: "01" },
  { id: 2, code: "02" },
  { id: 3, code: "03" },
  { id: 4, code: "04" },
  { id: 5, code: "05" },
] as const;

const LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: "en", label: "EN" },
  { code: "es", label: "ES" },
  { code: "fr", label: "FR" },
  { code: "hi", label: "HI" },
  { code: "ar", label: "AR" },
];

interface BoardHeaderProps {
  activeStation: 1 | 2 | 3 | 4 | 5;
  stopTriggered?: boolean;
  onOpenTrace?: () => void;
  traceOpen?: boolean;
  traceButtonRef?: React.RefObject<HTMLButtonElement | null>;
}

export function BoardHeader({
  activeStation,
  stopTriggered = false,
  onOpenTrace,
  traceOpen = false,
  traceButtonRef,
}: BoardHeaderProps) {
  const { largeText, toggleLargeText, language, setLanguage } = useAccessibility();
  const { voiceOpen, listening, toggleVoiceOpen } = useVoiceAssistant();
  const t = getUiStrings(language);
  const STATIONS = STATION_IDS.map((s, idx) => ({ ...s, label: t.stations[idx] }));

  return (
    <div className="no-print sticky top-0 z-30">
    <header
      className="border-b-[1.5px] bg-[var(--board-bg)]"
      style={{ borderColor: "var(--rule-strong)" }}
    >
      <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-1 px-2 sm:gap-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex min-h-[44px] items-center gap-1.5 whitespace-nowrap text-[var(--ink-primary)] no-underline sm:gap-2"
        >
          <span
            className="flex h-6 w-6 items-center justify-center rounded-[3px] border-[1.5px] sm:h-7 sm:w-7"
            style={{
              borderColor: "var(--rule-strong)",
              backgroundColor: "var(--plate-bg)",
            }}
            aria-hidden="true"
          >
            <Activity className="h-3.5 w-3.5 text-[var(--status-active)] sm:h-4 sm:w-4" strokeWidth={2} />
          </span>
          <span className="font-display text-[1rem] font-bold tracking-[-0.02em] sm:text-[1.15rem]">
            RehabBridge
          </span>
        </Link>

        <nav
          aria-label="Screening steps"
          className="hidden items-center lg:flex"
        >
          <ol className="flex items-center gap-0">
            {STATIONS.map((station, idx) => {
              const isPast = station.id < activeStation && !stopTriggered;
              const isActive = station.id === activeStation;
              const isStopped = stopTriggered && station.id === 1;
              return (
                <li key={station.code} className="flex items-center">
                  {idx > 0 && (
                    <span
                      aria-hidden="true"
                      className="h-[1.5px] w-5 transition-colors duration-150"
                      style={{
                        backgroundColor:
                          isPast || (isActive && !stopTriggered)
                            ? "var(--status-active)"
                            : "var(--rule-hairline)",
                      }}
                    />
                  )}
                  <span
                    className="flex items-center gap-1.5 whitespace-nowrap rounded-[3px] px-2 py-1 text-[0.78rem]"
                    style={{
                      backgroundColor: isStopped
                        ? "var(--status-stop-tint)"
                        : isActive
                          ? "var(--status-active-tint)"
                          : "transparent",
                      color: isStopped
                        ? "var(--status-stop-ink)"
                        : isActive
                          ? "var(--status-active)"
                          : isPast
                            ? "var(--status-safe)"
                            : "var(--ink-muted)",
                      fontWeight: isActive || isStopped ? 700 : 400,
                    }}
                  >
                    <span className="font-mono-tabular text-[0.75rem]">{station.code}</span>
                    <span>{station.label}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </nav>

        <span
          className="font-mono-tabular inline-flex shrink-0 items-center whitespace-nowrap rounded-[3px] px-1.5 py-1 text-[0.75rem] font-semibold lg:hidden"
          style={{
            backgroundColor: stopTriggered
              ? "var(--status-stop-tint)"
              : "var(--status-active-tint)",
            color: stopTriggered ? "var(--status-stop-ink)" : "var(--status-active)",
          }}
        >
          <span>{STATIONS[activeStation - 1].code}/05</span>
          <span className="ml-1 hidden sm:inline">{STATIONS[activeStation - 1].label}</span>
        </span>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {onOpenTrace && (
            <button
              ref={traceButtonRef}
              type="button"
              onClick={onOpenTrace}
              aria-expanded={traceOpen}
              className="font-mono-tabular min-h-[44px] cursor-pointer whitespace-nowrap rounded-[3px] border px-2 text-[0.75rem] font-medium transition-colors duration-150 sm:px-3 sm:text-[0.78rem]"
              style={{
                borderColor: traceOpen ? "var(--status-active)" : "var(--rule-strong)",
                backgroundColor: traceOpen ? "var(--status-active)" : "var(--plate-bg)",
                color: traceOpen ? "#FFFFFF" : "var(--ink-primary)",
              }}
            >
              <span className="sm:hidden">Trace</span>
              <span className="hidden sm:inline">Pipeline Trace</span>
            </button>
          )}

          <button
            type="button"
            data-testid="voice-toggle-btn"
            aria-expanded={voiceOpen}
            aria-label={t.voice.toggleLabel}
            onClick={toggleVoiceOpen}
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[3px] border px-2 text-[0.78rem] font-bold transition-colors duration-150 sm:px-2.5 sm:text-[0.8rem]"
            style={{
              borderColor: voiceOpen || listening ? "var(--status-active)" : "var(--rule-hairline)",
              backgroundColor: listening
                ? "var(--status-active)"
                : voiceOpen
                  ? "var(--status-active-tint)"
                  : "var(--plate-bg)",
              color: listening
                ? "#FFFFFF"
                : voiceOpen
                  ? "var(--status-active)"
                  : "var(--ink-primary)",
            }}
            title={t.voice.stripLabel}
          >
            <Mic className="h-4 w-4 shrink-0" strokeWidth={1.85} />
            <span className="hidden sm:inline">{t.voice.toggleLabel}</span>
          </button>

          <button
            type="button"
            onClick={toggleLargeText}
            aria-pressed={largeText}
            className="min-h-[44px] cursor-pointer whitespace-nowrap rounded-[3px] border px-1.5 text-[0.75rem] font-bold transition-colors duration-150 sm:px-2.5 sm:text-[0.8rem]"
            style={{
              borderColor: largeText ? "var(--status-active)" : "var(--rule-hairline)",
              backgroundColor: largeText ? "var(--status-active-tint)" : "var(--plate-bg)",
              color: largeText ? "var(--status-active)" : "var(--ink-primary)",
            }}
            title="Toggle larger text size"
          >
            <span className="sm:hidden">A+</span>
            <span className="hidden sm:inline">A+ Text</span>
          </button>

          <label className="relative flex min-h-[44px] items-center rounded-[3px] border border-[var(--rule-hairline)] bg-[var(--plate-bg)] px-1.5 sm:px-2">
            <Globe className="mr-1 hidden h-3.5 w-3.5 text-[var(--ink-muted)] sm:inline" strokeWidth={1.75} />
            <span className="sr-only">Language</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="font-mono-tabular cursor-pointer bg-transparent text-[0.78rem] font-medium text-[var(--ink-primary)] focus:outline-none"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </header>
    <VoiceControlStrip />
    </div>
  );
}
