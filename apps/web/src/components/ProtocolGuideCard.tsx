"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { useAccessibility } from "./AccessibilityProvider";
import { getLocalizedProtocolGuide } from "@/lib/exercise-guides";
import { getUiStrings } from "@/lib/i18n";
import type { ProtocolId } from "@/lib/types";

interface ProtocolGuideCardProps {
  protocolId: ProtocolId;
  protocolName: string;
}

function ProtocolSchematicSvg({
  protocolId,
  phase,
}: {
  protocolId: ProtocolId;
  phase: number;
}) {
  const p = Math.max(0, Math.min(1, phase));

  return (
    <svg
      viewBox="0 0 220 170"
      role="img"
      aria-label={`Animated demonstration figure for ${protocolId.replace(/_/g, " ")}`}
      className="block w-full bg-[#F9FAFC]"
    >
      <defs>
        <pattern id="guide-grid" width="22" height="22" patternUnits="userSpaceOnUse">
          <path d="M 22 0 L 0 0 0 22" fill="none" stroke="#E5E9F0" strokeWidth="1" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="220" height="170" fill="#F9FAFC" />
      <rect x="0" y="0" width="220" height="146" fill="url(#guide-grid)" />
      <line x1="12" y1="146" x2="208" y2="146" stroke="#9AA5B4" strokeWidth="1.5" />

      {protocolId === "knee_mini_squat" && (() => {
        const drop = p * 20;
        const headY = 40 + drop * 0.9;
        const shY = 56 + drop * 0.9;
        const hipY = 88 + drop;
        const kneeL: [number, number] = [88 - p * 6, 116 + p * 6];
        const kneeR: [number, number] = [124 + p * 6, 116 + p * 6];
        return (
          <g>
            {/* Fixed counter / wall support */}
            <line x1="170" y1="88" x2="170" y2="146" stroke="#9AA5B4" strokeWidth="2.5" />
            <line x1="154" y1="88" x2="176" y2="88" stroke="#101418" strokeWidth="2.5" />
            <text x="166" y="80" textAnchor="middle" fill="#4B5563" fontSize="9" fontFamily="var(--font-mono)">
              COUNTER
            </text>

            {/* Motion guide arrow */}
            <line x1="56" y1="74" x2="56" y2="108" stroke="#1E5099" strokeWidth="1.5" strokeDasharray="3 3" />
            <path d="M 52 103 L 56 110 L 60 103" fill="none" stroke="#1E5099" strokeWidth="1.5" />

            {/* Stick figure */}
            <circle cx="106" cy={headY} r="9" fill="#FFFFFF" stroke="#101418" strokeWidth="2" />
            <line x1="106" y1={shY - 6} x2="106" y2={hipY} stroke="#101418" strokeWidth="2.2" />
            <line x1="90" y1={shY} x2="122" y2={shY} stroke="#101418" strokeWidth="2" />
            <line x1="94" y1={hipY} x2="118" y2={hipY} stroke="#101418" strokeWidth="2" />
            {/* Left arm balances slightly forward, right arm touches counter */}
            <line x1="90" y1={shY} x2={72 - p * 4} y2={shY + 20} stroke="#101418" strokeWidth="2" />
            <line x1="122" y1={shY} x2="158" y2="87" stroke="#1E5099" strokeWidth="2" />
            {/* Legs */}
            <polyline points={`94,${hipY} ${kneeL[0]},${kneeL[1]} 94,145`} fill="none" stroke="#101418" strokeWidth="2.2" strokeLinejoin="round" />
            <polyline points={`118,${hipY} ${kneeR[0]},${kneeR[1]} 118,145`} fill="none" stroke="#1E5099" strokeWidth="2.4" strokeLinejoin="round" />
            <circle cx={kneeR[0]} cy={kneeR[1]} r="3" fill="#1E5099" />
          </g>
        );
      })()}

      {protocolId === "shoulder_abduction" && (() => {
        const deg = 12 + p * 145;
        const rad = (deg * Math.PI) / 180;
        const lSh: [number, number] = [92, 60];
        const rSh: [number, number] = [128, 60];
        const armLen = 42;
        const lHand: [number, number] = [
          lSh[0] - Math.sin(rad) * armLen,
          lSh[1] + Math.cos(rad) * armLen,
        ];
        const rHand: [number, number] = [
          rSh[0] + Math.sin(rad) * armLen,
          rSh[1] + Math.cos(rad) * armLen,
        ];
        return (
          <g>
            {/* Horizontal shoulder guide */}
            <line x1="36" y1="60" x2="184" y2="60" stroke="#D5DBE3" strokeWidth="1" strokeDasharray="3 3" />
            {/* Sweep arcs */}
            <path d="M 92 88 A 28 28 0 0 1 70 42" fill="none" stroke="#1E5099" strokeWidth="1.25" strokeDasharray="3 3" opacity="0.7" />
            <path d="M 128 88 A 28 28 0 0 0 150 42" fill="none" stroke="#1E5099" strokeWidth="1.25" strokeDasharray="3 3" opacity="0.7" />

            {/* Stick figure */}
            <circle cx="110" cy="40" r="9" fill="#FFFFFF" stroke="#101418" strokeWidth="2" />
            <line x1="110" y1="49" x2="110" y2="96" stroke="#101418" strokeWidth="2.2" />
            <line x1={lSh[0]} y1={lSh[1]} x2={rSh[0]} y2={rSh[1]} stroke="#101418" strokeWidth="2" />
            <line x1="98" y1="96" x2="122" y2="96" stroke="#101418" strokeWidth="2" />
            <line x1="98" y1="96" x2="96" y2="145" stroke="#101418" strokeWidth="2.2" />
            <line x1="122" y1="96" x2="124" y2="145" stroke="#101418" strokeWidth="2.2" />
            {/* Moving arms */}
            <line x1={lSh[0]} y1={lSh[1]} x2={lHand[0]} y2={lHand[1]} stroke="#1E5099" strokeWidth="2.4" strokeLinecap="round" />
            <line x1={rSh[0]} y1={rSh[1]} x2={rHand[0]} y2={rHand[1]} stroke="#1E5099" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx={lHand[0]} cy={lHand[1]} r="2.8" fill="#1E5099" />
            <circle cx={rHand[0]} cy={rHand[1]} r="2.8" fill="#1E5099" />
            <text x="110" y="159" textAnchor="middle" fill="#4B5563" fontSize="9" fontFamily="var(--font-mono)">
              FRONT VIEW · NO TORSO LEAN
            </text>
          </g>
        );
      })()}

      {protocolId === "sit_to_stand_5x" && (() => {
        const lean = Math.sin(p * Math.PI) * 14;
        const hipX = 82 + p * 34;
        const hipY = 102 - p * 18;
        const kneeX = 122 - p * 4;
        const kneeY = 108 - p * 4;
        const shX = 80 + p * 36 + lean;
        const shY = 66 - p * 24;
        return (
          <g>
            {/* Wall + sturdy chair */}
            <line x1="48" y1="24" x2="48" y2="146" stroke="#D5DBE3" strokeWidth="2" />
            <line x1="56" y1="68" x2="56" y2="145" stroke="#9AA5B4" strokeWidth="2.5" />
            <line x1="56" y1="106" x2="96" y2="106" stroke="#101418" strokeWidth="2.5" />
            <line x1="94" y1="106" x2="94" y2="145" stroke="#9AA5B4" strokeWidth="2.5" />

            {/* Rising path indicator */}
            <path d="M 152 104 Q 158 72 146 44" fill="none" stroke="#1E5099" strokeWidth="1.5" strokeDasharray="3 3" />
            <path d="M 142 50 L 146 42 L 151 48" fill="none" stroke="#1E5099" strokeWidth="1.5" />

            {/* Side-view stick figure */}
            <circle cx={shX + 2} cy={shY - 12} r="9" fill="#FFFFFF" stroke="#101418" strokeWidth="2" />
            <line x1={shX} y1={shY - 3} x2={hipX} y2={hipY} stroke="#101418" strokeWidth="2.2" />
            {/* Folded arms cue */}
            <polyline points={`${shX},${shY + 6} ${shX + 12},${shY + 14} ${shX + 4},${shY + 16}`} fill="none" stroke="#1E5099" strokeWidth="2.2" strokeLinejoin="round" />
            <polyline points={`${hipX},${hipY} ${kneeX},${kneeY} 126,145`} fill="none" stroke="#101418" strokeWidth="2.4" strokeLinejoin="round" />
            <circle cx={hipX} cy={hipY} r="3" fill="#1E5099" />
            <text x="110" y="159" textAnchor="middle" fill="#4B5563" fontSize="9" fontFamily="var(--font-mono)">
              SIDE VIEW · ARMS FOLDED
            </text>
          </g>
        );
      })()}

      {protocolId === "balance_hold" && (() => {
        const lift = p;
        const sway = (p - 0.5) * 3.5;
        return (
          <g>
            {/* Fixed counter */}
            <line x1="172" y1="88" x2="172" y2="146" stroke="#9AA5B4" strokeWidth="2.5" />
            <line x1="154" y1="88" x2="178" y2="88" stroke="#101418" strokeWidth="2.5" />
            <text x="166" y="80" textAnchor="middle" fill="#4B5563" fontSize="9" fontFamily="var(--font-mono)">
              COUNTER
            </text>

            {/* Plumb line */}
            <line x1="104" y1="22" x2="104" y2="146" stroke="#1E5099" strokeWidth="1" strokeDasharray="3 3" opacity="0.55" />

            {/* Stick figure */}
            <circle cx={104 + sway} cy="38" r="9" fill="#FFFFFF" stroke="#101418" strokeWidth="2" />
            <line x1={104 + sway} y1="47" x2={104 + sway} y2="92" stroke="#101418" strokeWidth="2.2" />
            <line x1={88 + sway} y1="56" x2={120 + sway} y2="56" stroke="#101418" strokeWidth="2" />
            <line x1={94 + sway} y1="92" x2={114 + sway} y2="92" stroke="#101418" strokeWidth="2" />
            {/* Left arm relaxed, right arm hovers above counter */}
            <line x1={88 + sway} y1="56" x2={76 + sway} y2="82" stroke="#101418" strokeWidth="2" />
            <line x1={120 + sway} y1="56" x2="158" y2="85" stroke="#1E5099" strokeWidth="2" />
            {/* Planted leg */}
            <line x1={94 + sway} y1="92" x2="96" y2="145" stroke="#101418" strokeWidth="2.2" />
            {/* Slightly lifted leg */}
            <polyline
              points={`${114 + sway},92 ${121 + sway},${114 - lift * 6} ${118 + sway},${136 - lift * 12}`}
              fill="none"
              stroke="#1E5099"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <circle cx={118 + sway} cy={136 - lift * 12} r="2.8" fill="#1E5099" />
            <text x="104" y="159" textAnchor="middle" fill="#4B5563" fontSize="9" fontFamily="var(--font-mono)">
              EYES FORWARD · HOLD STEADY
            </text>
          </g>
        );
      })()}
    </svg>
  );
}

export function ProtocolGuideCard({
  protocolId,
  protocolName,
}: ProtocolGuideCardProps) {
  const { language } = useAccessibility();
  const t = getUiStrings(language);
  const guide = getLocalizedProtocolGuide(protocolId, language);
  const [animPlaying, setAnimPlaying] = useState(true);
  const [phase, setPhase] = useState(0.55);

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
        {/* Left: animated movement schematic */}
        <div className="overflow-hidden rounded-[3px] border bg-[#F9FAFC] md:col-span-5" style={{ borderColor: "var(--rule-strong)" }}>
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
          <ProtocolSchematicSvg protocolId={protocolId} phase={phase} />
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
