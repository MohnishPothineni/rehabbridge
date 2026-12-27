"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { useAccessibility } from "./AccessibilityProvider";
import { Mannequin3DViewport } from "./Mannequin3DViewport";
import { getLocalizedProtocolGuide } from "@/lib/exercise-guides";
import { getUiStrings } from "@/lib/i18n";
import type { ProtocolId } from "@/lib/types";

interface ProtocolGuideCardProps {
  protocolId: ProtocolId;
  protocolName: string;
}

export function ProtocolGuideCard({
  protocolId,
  protocolName,
}: ProtocolGuideCardProps) {
  const { language } = useAccessibility();
  const t = getUiStrings(language);
  const guide = getLocalizedProtocolGuide(protocolId, language);
  const [animPlaying, setAnimPlaying] = useState(true);
  const [phase, setPhase] = useState(0.65);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      setAnimPlaying(false);
    }
  }, []);

  useEffect(() => {
    if (!animPlaying) return;
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsedSec = (now - start) / 1000;
      const next = (1 - Math.cos((elapsedSec / 1.6) * Math.PI)) / 2;
      setPhase(next);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [animPlaying]);

  return (
    <div
      data-testid="protocol-guide-card"
      className="mt-5 rounded-[3px] border bg-[var(--board-bg)] p-4 sm:p-5"
      style={{ borderColor: "var(--rule-hairline)" }}
    >
      <div className="grid gap-5 md:grid-cols-12 md:items-start">
        {/* Left: interactive 3D clinical mannequin */}
        <div
          className="overflow-hidden rounded-[3px] border bg-[#F9FAFC] md:col-span-5"
          style={{ borderColor: "var(--rule-strong)" }}
        >
          <div
            className="flex items-center justify-between gap-2 border-b bg-[var(--plate-bg)] px-2.5 py-1.5"
            style={{ borderColor: "var(--rule-hairline)" }}
          >
            <span className="font-mono-tabular text-[0.75rem] font-semibold text-[var(--ink-primary)]">
              {guide.cameraTag}
            </span>
            <button
              type="button"
              aria-pressed={!animPlaying}
              onClick={() => setAnimPlaying((prev) => !prev)}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-[2px] border border-[var(--rule-hairline)] bg-[var(--tray-bg)] px-2.5 text-[0.75rem] font-bold text-[var(--ink-primary)] transition-colors duration-150 hover:bg-[var(--status-active-tint)]"
            >
              {animPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" strokeWidth={2} />
                  <span>{t.guide.pauseDemo}</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" strokeWidth={2} />
                  <span>{t.guide.playDemo}</span>
                </>
              )}
            </button>
          </div>
          <Mannequin3DViewport
            mode="guide"
            protocolId={protocolId}
            phase={phase}
            ariaLabel={`Animated demonstration figure for ${protocolId.replace(/_/g, " ")}`}
            viewLabels={{
              front: t.guide.viewFront,
              threeQuarter: t.guide.viewThreeQuarter,
              side: t.guide.viewSide,
              dragHint: t.guide.dragToOrbit,
              phoneTag: t.guide.phonePositionTag,
            }}
          />
        </div>

        {/* Right: plain-English steps + setup + fallback */}
        <div className="space-y-3.5 md:col-span-7">
          <div>
            <h3 className="font-display text-[1.1rem] font-bold text-[var(--ink-primary)]">
              {t.guide.heading}
            </h3>
            <p className="font-mono-tabular mt-0.5 text-[0.75rem] font-semibold text-[var(--status-active)]">
              {protocolName} · {guide.repsAndPace}
            </p>
          </div>

          <ol className="list-decimal space-y-1.5 pl-5 text-[0.9rem] leading-relaxed text-[var(--ink-primary)]">
            {guide.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>

          <div
            className="rounded-[3px] border bg-[var(--plate-bg)] p-3 text-[0.84rem] leading-relaxed"
            style={{ borderColor: "var(--rule-hairline)" }}
          >
            <p className="font-bold text-[var(--ink-primary)]">{t.guide.cameraFloorHeading}</p>
            <p className="mt-1 text-[var(--ink-muted)]">{guide.cameraSetup}</p>
            <p className="mt-1 text-[var(--ink-muted)]">{guide.safetyProp}</p>
          </div>

          <div
            data-testid="recording-tips-box"
            className="rounded-[3px] border bg-[var(--plate-bg)] p-3 text-[0.84rem] leading-relaxed"
            style={{ borderColor: "var(--rule-hairline)" }}
          >
            <p className="font-bold text-[var(--ink-primary)]">{t.guide.recordingTipsHeading}</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-[var(--ink-muted)]">
              {t.guide.recordingTips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </div>

          <div
            className="rounded-[3px] border bg-[var(--tray-bg)] p-3 text-[0.84rem] leading-relaxed"
            style={{ borderColor: "var(--rule-hairline)" }}
          >
            <p className="font-bold text-[var(--ink-primary)]">{t.guide.unsureHeading}</p>
            <p className="mt-1 text-[var(--ink-tray-muted)]">{guide.skipOrModify}</p>
            <p className="mt-1.5 font-semibold text-[var(--status-drift-ink)]">
              {guide.stopIf}
            </p>
            <p className="mt-1 text-[0.82rem] text-[var(--ink-tray-muted)]">
              {t.guide.check24h}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
