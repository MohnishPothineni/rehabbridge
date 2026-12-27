"use client";

import { useRef, useState } from "react";
import type { FlaggedEvent, PoseFrame, PoseMetrics, ProtocolId } from "@/lib/types";

interface AngleTraceChartProps {
  protocolId: ProtocolId;
  frames: PoseFrame[];
  metrics: PoseMetrics;
  durationSec: number;
  currentTime: number;
  flaggedEvents: FlaggedEvent[];
  onSeek: (timeSec: number) => void;
}

const W = 680;
const H = 190;
const PAD_L = 44;
const PAD_R = 16;
const PAD_T = 18;
const PAD_B = 30;

export function AngleTraceChart({
  protocolId,
  frames,
  metrics,
  durationSec,
  currentTime,
  flaggedEvents,
  onSeek,
}: AngleTraceChartProps) {
  const isShoulder = protocolId === "shoulder_abduction";
  const isBalance = protocolId === "balance_hold";
  const maxY = isBalance ? 25 : isShoulder ? 185 : 130;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;
  const dur = Math.max(durationSec, 1);

  const xOf = (t: number) => PAD_L + (Math.max(0, Math.min(dur, t)) / dur) * plotW;
  const yOf = (deg: number) => PAD_T + plotH - (Math.max(0, Math.min(maxY, deg)) / maxY) * plotH;

  const leftKey = isBalance ? "pelvic_drop" : isShoulder ? "left_shoulder" : "left_knee";
  const rightKey = isBalance ? "lateral_sway" : isShoulder ? "right_shoulder" : "right_knee";

  const leftPath = frames
    .map((f, i) => `${i === 0 ? "M" : "L"} ${xOf(f.t).toFixed(1)} ${yOf(f.angles_deg[leftKey] ?? 0).toFixed(1)}`)
    .join(" ");

  const rightPath = frames
    .map((f, i) => `${i === 0 ? "M" : "L"} ${xOf(f.t).toFixed(1)} ${yOf(f.angles_deg[rightKey] ?? 0).toFixed(1)}`)
    .join(" ");

  const isDraggingRef = useRef(false);
  const [dragging, setDragging] = useState(false);

  const seekFromClientX = (svgEl: SVGSVGElement, clientX: number) => {
    const rect = svgEl.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * W;
    const clamped = Math.max(0, Math.min(1, (relX - PAD_L) / plotW));
    onSeek(Math.round(clamped * dur * 100) / 100);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    isDraggingRef.current = true;
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    seekFromClientX(e.currentTarget, e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDraggingRef.current) return;
    seekFromClientX(e.currentTarget, e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const yBandTop = yOf(metrics.target_band_max_deg);
  const yBandBot = yOf(metrics.target_band_min_deg);

  const ticksY = isBalance ? [0, 5, 15, 25] : isShoulder ? [0, 60, 120, 180] : [0, 40, 80, 120];
  const cursorX = xOf(currentTime);

  return (
    <div className="border-t pt-4" style={{ borderColor: "var(--rule-hairline)" }}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[0.78rem]">
        <span className="font-mono-tabular font-semibold uppercase tracking-[0.04em] text-[var(--ink-primary)]">
          Joint Angle Trace ({metrics.primary_metric_label})
        </span>
        <div className="flex items-center gap-4 text-[var(--ink-muted)]">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-[2px] w-4 bg-[var(--status-active)]" />
            {isBalance ? "Pelvic tilt (°)" : "Left"}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-[2px] w-4 bg-[var(--status-drift)]" />
            {isBalance ? "Lateral sway (%)" : "Right"}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-3 bg-[var(--status-safe-tint)] border border-[var(--status-safe)]" />
            Target band
          </span>
        </div>
      </div>

      <svg
        data-testid="angle-trace-svg"
        viewBox={`0 0 ${W} ${H}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="img"
        aria-label="Interactive joint angle chart over time. Click or drag anywhere to seek."
        className={`block h-[170px] w-full touch-none select-none rounded-[3px] border bg-[var(--plate-bg)] ${
          dragging ? "cursor-grabbing" : "cursor-ew-resize"
        }`}
        style={{ borderColor: "var(--rule-hairline)" }}
      >
        <rect
          x={PAD_L}
          y={yBandTop}
          width={plotW}
          height={Math.max(0, yBandBot - yBandTop)}
          fill="#E6F4EF"
          opacity="0.7"
        />

        {isBalance && (
          <text
            x={PAD_L - 8}
            y={PAD_T - 6}
            textAnchor="end"
            fill="#4B5563"
            fontSize="9.5"
            fontFamily="var(--font-mono)"
          >
            ° / %
          </text>
        )}

        {ticksY.map((deg) => (
          <g key={deg}>
            <line
              x1={PAD_L}
              y1={yOf(deg)}
              x2={W - PAD_R}
              y2={yOf(deg)}
              stroke="#E5E9F0"
              strokeWidth="1"
            />
            <text
              x={PAD_L - 8}
              y={yOf(deg) + 4}
              textAnchor="end"
              fill="#4B5563"
              fontSize="10.5"
              fontFamily="var(--font-mono)"
            >
              {isBalance ? deg : `${deg}°`}
            </text>
          </g>
        ))}

        {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
          const tVal = Math.round(dur * pct);
          return (
            <text
              key={pct}
              x={xOf(tVal)}
              y={H - 10}
              textAnchor="middle"
              fill="#4B5563"
              fontSize="10.5"
              fontFamily="var(--font-mono)"
            >
              {tVal}s
            </text>
          );
        })}

        {flaggedEvents.map((ev) => {
          const stroke = ev.severity === "stop" ? "#C91D1D" : "#B45309";
          const isNear = Math.abs(ev.timestamp_sec - currentTime) <= 0.35;
          return (
            <g key={ev.code}>
              <line
                x1={xOf(ev.timestamp_sec)}
                y1={PAD_T}
                x2={xOf(ev.timestamp_sec)}
                y2={PAD_T + plotH}
                stroke={stroke}
                strokeWidth="1.25"
                strokeDasharray="3 3"
              />
              <circle
                cx={xOf(ev.timestamp_sec)}
                cy={PAD_T}
                r={isNear ? 4.5 : 3}
                fill={isNear ? stroke : "#FFFFFF"}
                stroke={stroke}
                strokeWidth="1.5"
              />
            </g>
          );
        })}

        <path d={leftPath} fill="none" stroke="#1E5099" strokeWidth="2" />
        <path d={rightPath} fill="none" stroke="#B45309" strokeWidth="2" />

        <line
          data-testid="angle-trace-cursor"
          data-time={currentTime.toFixed(2)}
          x1={cursorX}
          y1={PAD_T - 4}
          x2={cursorX}
          y2={PAD_T + plotH}
          stroke="#101418"
          strokeWidth="1.75"
        />
        <circle cx={cursorX} cy={PAD_T - 4} r="3.5" fill="#101418" />
      </svg>
    </div>
  );
}
