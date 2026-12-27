"use client";

import type { PoseFrame, PoseMetrics, ProtocolId } from "@/lib/types";
import { Mannequin3DViewport } from "./Mannequin3DViewport";

interface GoniometerCanvasProps {
  protocolId: ProtocolId;
  frame: PoseFrame | null;
  metrics: PoseMetrics;
  estimatedErrorDeg: number;
  showGoniometer: boolean;
  showLandmarks: boolean;
  showRefBand: boolean;
  compact?: boolean;
  videoUrl?: string | null;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  isSyntheticDemo?: boolean;
  isSkeletonPreview?: boolean;
  skeletonBadgeLabel?: string;
  stageViewMode?: "2d" | "3d";
  mannequinBadgeLabel?: string;
  mannequinFooterLabel?: string;
  viewLabels?: {
    front: string;
    threeQuarter: string;
    side: string;
    dragHint: string;
    phoneTag: string;
  };
  onVideoTimeUpdate?: (timeSec: number) => void;
  onVideoEnded?: () => void;
}

const W = 520;
const H = 330;

function pt(coord: [number, number] | undefined): [number, number] | null {
  if (!coord) return null;
  return [coord[0] * W, coord[1] * H];
}

function degOf(from: [number, number], to: [number, number]): number {
  return (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
}

function normalizeDelta(startDeg: number, endDeg: number): number {
  let d = endDeg - startDeg;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

function arcSectorPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  sweepDeg: number,
): string {
  const endDeg = startDeg + sweepDeg;
  const s = (startDeg * Math.PI) / 180;
  const e = (endDeg * Math.PI) / 180;
  const x1 = cx + r * Math.cos(s);
  const y1 = cy + r * Math.sin(s);
  const x2 = cx + r * Math.cos(e);
  const y2 = cy + r * Math.sin(e);
  const sweep = sweepDeg >= 0 ? 1 : 0;
  const large = Math.abs(sweepDeg) > 180 ? 1 : 0;
  return `M ${cx.toFixed(1)} ${cy.toFixed(1)} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} ${sweep} ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
}

function arcLinePath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const s = (startDeg * Math.PI) / 180;
  const e = (endDeg * Math.PI) / 180;
  const x1 = cx + r * Math.cos(s);
  const y1 = cy + r * Math.sin(s);
  const x2 = cx + r * Math.cos(e);
  const y2 = cy + r * Math.sin(e);
  const sweep = endDeg >= startDeg ? 1 : 0;
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} ${sweep} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function GoniometerCanvas({
  protocolId,
  frame,
  metrics,
  estimatedErrorDeg,
  showGoniometer,
  showLandmarks,
  showRefBand,
  compact = false,
  videoUrl = null,
  videoRef,
  isSyntheticDemo = true,
  isSkeletonPreview = false,
  skeletonBadgeLabel,
  stageViewMode = "2d",
  mannequinBadgeLabel,
  mannequinFooterLabel,
  viewLabels,
  onVideoTimeUpdate,
  onVideoEnded,
}: GoniometerCanvasProps) {
  const isShoulder = protocolId === "shoulder_abduction";
  const isBalance = protocolId === "balance_hold";
  const lm = frame?.landmarks_2d ?? {};
  const conf = frame?.conf ?? 0.85;
  const strokeWidth = Math.max(1.5, Math.min(3.2, 1.1 + conf * 2.1));

  const primaryLeft = isBalance
    ? frame?.angles_deg.pelvic_drop ?? 0
    : isShoulder
      ? frame?.angles_deg.left_shoulder ?? 0
      : frame?.angles_deg.left_knee ?? 0;
  const primaryRight = isBalance
    ? 0
    : isShoulder
      ? frame?.angles_deg.right_shoulder ?? 0
      : frame?.angles_deg.right_knee ?? 0;

  const activeSideAngle = isBalance ? primaryLeft : isShoulder ? primaryLeft : primaryRight;
  const delta = isBalance ? primaryLeft : Math.abs(primaryLeft - primaryRight);
  const isDrift = isBalance ? delta > 5 : delta > (isShoulder ? 12 : 10);
  const activeColor = isDrift ? "#B45309" : "#116149";
  const activeInk = isDrift ? "#92400E" : "#116149";
  const activeFill = isDrift ? "rgba(180, 83, 9, 0.14)" : "rgba(17, 97, 73, 0.14)";

  const head = pt(lm.head);
  const lSh = pt(lm.left_shoulder);
  const rSh = pt(lm.right_shoulder);
  const midSh = pt(lm.mid_shoulder);
  const midHip = pt(lm.mid_hip);
  const lHip = pt(lm.left_hip);
  const rHip = pt(lm.right_hip);
  const lKnee = pt(lm.left_knee);
  const rKnee = pt(lm.right_knee);
  const lAnkle = pt(lm.left_ankle);
  const rAnkle = pt(lm.right_ankle);
  const lElbow = pt(lm.left_elbow);
  const rElbow = pt(lm.right_elbow);
  const lWrist = pt(lm.left_wrist);
  const rWrist = pt(lm.right_wrist);

  const jointVertex = isBalance ? midHip : isShoulder ? lSh : rKnee;

  // Derive protractor sweep directly from drawn limb vectors
  let activeStartDeg = 0;
  let activeSweepDeg = 0;
  let refStartDeg = 0;
  let refEndDeg = 0;
  let calloutMidRad = 0;

  if (isBalance && lHip && rHip) {
    const hipLine = degOf(lHip, rHip);
    activeStartDeg = 0;
    activeSweepDeg = Math.abs(hipLine) < 0.5 ? 2 : hipLine;
    refStartDeg = -5;
    refEndDeg = 5;
    calloutMidRad = 0;
  } else if (isShoulder && lSh && lElbow && midHip && midSh) {
    const downTorso = degOf(midSh, midHip);
    const armVec = degOf(lSh, lElbow);
    activeStartDeg = downTorso;
    activeSweepDeg = normalizeDelta(downTorso, armVec);
    refStartDeg = downTorso + metrics.target_band_min_deg * 0.65;
    refEndDeg = downTorso + metrics.target_band_max_deg * 0.65;
    calloutMidRad = ((downTorso + activeSweepDeg * 0.5) * Math.PI) / 180;
  } else if (rKnee && rHip && rAnkle) {
    const thighVec = degOf(rKnee, rHip);
    const shinVec = degOf(rKnee, rAnkle);
    activeStartDeg = thighVec;
    activeSweepDeg = normalizeDelta(thighVec, shinVec);
    // Keep sector on the outer (right) side of the joint for clean readability
    if (activeSweepDeg < 0) {
      activeStartDeg = shinVec;
      activeSweepDeg = Math.abs(activeSweepDeg);
    }
    const vertDown = 90;
    refStartDeg = vertDown - 55;
    refEndDeg = vertDown - 15;
    calloutMidRad = ((activeStartDeg + activeSweepDeg * 0.5) * Math.PI) / 180;
  }

  // Place callout outside r=70 dashed band with a short leader line
  const leaderStart = jointVertex
    ? ([jointVertex[0] + Math.cos(calloutMidRad) * 56, jointVertex[1] + Math.sin(calloutMidRad) * 56] as const)
    : null;
  const calloutAnchorX = jointVertex
    ? isShoulder
      ? Math.max(16, jointVertex[0] - 190)
      : Math.min(W - 144, Math.max(336, jointVertex[0] + 78))
    : 340;
  const calloutAnchorY = jointVertex
    ? Math.max(24, Math.min(H - 60, jointVertex[1] - 18))
    : 120;
  const leaderEndX = isShoulder ? calloutAnchorX + 124 : calloutAnchorX;
  const leaderEndY = calloutAnchorY + 15;

  const bones: Array<{ a: [number, number] | null; b: [number, number] | null; highlight?: boolean }> =
    isShoulder
      ? [
          { a: lSh, b: rSh },
          { a: midSh, b: midHip },
          { a: lHip, b: rHip },
          { a: lSh, b: lElbow, highlight: true },
          { a: lElbow, b: lWrist, highlight: true },
          { a: rSh, b: rElbow },
          { a: rElbow, b: rWrist },
        ]
      : [
          { a: lSh, b: rSh },
          { a: midSh, b: midHip },
          { a: lHip, b: rHip },
          { a: lHip, b: lKnee },
          { a: lKnee, b: lAnkle },
          { a: rHip, b: rKnee, highlight: true },
          { a: rKnee, b: rAnkle, highlight: true },
        ];

  const landmarkList: Array<{ key: string; pos: [number, number] | null }> = isShoulder
    ? [
        { key: "l_sh", pos: lSh },
        { key: "r_sh", pos: rSh },
        { key: "l_el", pos: lElbow },
        { key: "r_el", pos: rElbow },
        { key: "l_wr", pos: lWrist },
        { key: "r_wr", pos: rWrist },
        { key: "l_hip", pos: lHip },
        { key: "r_hip", pos: rHip },
      ]
    : [
        { key: "l_sh", pos: lSh },
        { key: "r_sh", pos: rSh },
        { key: "l_hip", pos: lHip },
        { key: "r_hip", pos: rHip },
        { key: "l_kn", pos: lKnee },
        { key: "r_kn", pos: rKnee },
        { key: "l_an", pos: lAnkle },
        { key: "r_an", pos: rAnkle },
      ];

  const verticalRefTop = rHip && rAnkle ? rHip[0] : null;

  const vbY = isShoulder ? -52 : 0;
  const vbH = isShoulder ? 382 : H;

  return (
    <div
      className="overflow-hidden rounded-[4px] border bg-[#F9FAFC]"
      style={{ borderColor: "var(--rule-strong)" }}
    >
      {/* Crisp HTML top status bar (never shrinks on 390px mobile) */}
      <div
        className="flex items-center justify-between gap-2 border-b bg-[var(--plate-bg)] px-3 py-2"
        style={{ borderColor: "var(--rule-hairline)" }}
      >
        <span className="font-mono-tabular rounded-[2px] border border-[var(--rule-hairline)] bg-[var(--tray-bg)] px-2 py-0.5 text-[0.75rem] font-semibold text-[var(--ink-primary)]">
          {stageViewMode === "3d"
            ? mannequinBadgeLabel ?? "Angle-driven 3D mannequin"
            : isSkeletonPreview && videoUrl
              ? skeletonBadgeLabel ?? "Skeleton-only preview · no home background"
              : videoUrl && !isSyntheticDemo
                ? "Live video · 3D overlay"
                : "Synthetic demo"}
        </span>
        <span
          data-testid="goniometer-delta-pill"
          className="font-mono-tabular rounded-[2px] border px-2 py-0.5 text-[0.75rem] font-semibold"
          style={{
            backgroundColor: isDrift ? "var(--status-drift-tint)" : "var(--status-safe-tint)",
            borderColor: isDrift ? "var(--status-drift)" : "var(--status-safe)",
            color: activeInk,
          }}
        >
          {isBalance
            ? `Tilt ${delta.toFixed(1)}° ${isDrift ? "TILT" : "STEADY"}`
            : `Δ ${delta.toFixed(1)}° ${isDrift ? "DRIFT" : "ALIGNED"}`}
        </span>
      </div>

      {/* 3D mannequin stage OR video backdrop + pure geometric SVG measurement overlay */}
      {stageViewMode === "3d" ? (
        <div className="w-full bg-[#F9FAFC]">
          <Mannequin3DViewport
            mode="studio"
            protocolId={protocolId}
            frame={frame}
            metrics={metrics}
            estimatedErrorDeg={estimatedErrorDeg}
            showGoniometer={showGoniometer}
            showLandmarks={showLandmarks}
            showRefBand={showRefBand}
            isDrift={isDrift}
            activeAngleDeg={activeSideAngle}
            ariaLabel={`Interactive 3D mannequin showing ${metrics.primary_metric_label}: left ${primaryLeft.toFixed(1)} degrees, right ${primaryRight.toFixed(1)} degrees`}
            viewLabels={viewLabels}
          />
        </div>
      ) : (
      <div
        className={`relative w-full aspect-[520/330] ${compact ? "" : "max-h-[340px]"} ${
          videoUrl ? "bg-[#101418]" : "bg-[#F9FAFC]"
        }`}
      >
        {videoUrl && (
          <video
            ref={videoRef}
            src={videoUrl}
            playsInline
            muted
            preload="metadata"
            onTimeUpdate={(e) => onVideoTimeUpdate?.(e.currentTarget.currentTime)}
            onEnded={onVideoEnded}
            className="absolute inset-0 h-full w-full bg-[#101418] object-contain"
          />
        )}

        {!(isSkeletonPreview && videoUrl) && (
        <svg
          viewBox={`0 ${vbY} ${W} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={`Digital goniometer showing ${metrics.primary_metric_label}: left ${primaryLeft.toFixed(1)} degrees, right ${primaryRight.toFixed(1)} degrees`}
          className={
            videoUrl
              ? "pointer-events-none relative z-10 block h-full w-full"
              : "block h-full w-full bg-[#F9FAFC]"
          }
        >
          {!videoUrl && (
            <>
              <defs>
                <pattern id="goni-grid" width="28" height="28" patternUnits="userSpaceOnUse">
                  <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#E5E9F0" strokeWidth="1" />
                </pattern>
              </defs>
              <rect x="0" y={vbY} width={W} height={vbH} fill="#F9FAFC" />
              <rect x="0" y={vbY} width={W} height={vbH} fill="url(#goni-grid)" />
            </>
          )}

          <line x1="28" y1="288" x2={W - 28} y2="288" stroke="#9AA5B4" strokeWidth="1.25" />

          {showRefBand && (
            <g data-testid="goniometer-ref-band">
              {isBalance && lHip && rHip && midHip && (
                <>
                  <line
                    x1={lHip[0] - 28}
                    y1={lHip[1]}
                    x2={rHip[0] + 28}
                    y2={lHip[1]}
                    stroke="#116149"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                    opacity="0.78"
                  />
                  <line
                    x1={midHip[0]}
                    y1={midHip[1]}
                    x2={midHip[0]}
                    y2={288}
                    stroke="#1E5099"
                    strokeWidth="1.25"
                    strokeDasharray="4 4"
                    opacity="0.72"
                  />
                </>
              )}
              {!isBalance && !isShoulder && verticalRefTop !== null && rHip && rAnkle && (
                <line
                  x1={verticalRefTop}
                  y1={rHip[1]}
                  x2={verticalRefTop}
                  y2={rAnkle[1]}
                  stroke="#1E5099"
                  strokeWidth="1.25"
                  strokeDasharray="4 4"
                  opacity="0.7"
                />
              )}
              {!isBalance && jointVertex && (
                <path
                  d={arcLinePath(jointVertex[0], jointVertex[1], 66, refStartDeg, refEndDeg)}
                  fill="none"
                  stroke="#116149"
                  strokeWidth="2.5"
                  strokeDasharray="5 4"
                  opacity="0.72"
                />
              )}
            </g>
          )}

          {showGoniometer && jointVertex && (
            <g data-testid="goniometer-arc">
              <path
                d={arcSectorPath(jointVertex[0], jointVertex[1], 48, activeStartDeg, activeSweepDeg)}
                fill={activeFill}
                stroke={activeColor}
                strokeWidth="1.5"
              />
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const tickDeg = activeStartDeg + activeSweepDeg * frac;
                const rad = (tickDeg * Math.PI) / 180;
                return (
                  <line
                    key={frac}
                    x1={jointVertex[0] + 42 * Math.cos(rad)}
                    y1={jointVertex[1] + 42 * Math.sin(rad)}
                    x2={jointVertex[0] + 52 * Math.cos(rad)}
                    y2={jointVertex[1] + 52 * Math.sin(rad)}
                    stroke={activeColor}
                    strokeWidth="1.2"
                    opacity="0.85"
                  />
                );
              })}
            </g>
          )}

          {head && (
            <circle
              cx={head[0]}
              cy={head[1]}
              r="13"
              fill="#FFFFFF"
              stroke="#101418"
              strokeWidth={Math.max(1.5, strokeWidth * 0.75)}
            />
          )}

          {bones.map((bone, idx) => {
            if (!bone.a || !bone.b) return null;
            return (
              <line
                key={idx}
                x1={bone.a[0]}
                y1={bone.a[1]}
                x2={bone.b[0]}
                y2={bone.b[1]}
                stroke={bone.highlight ? activeColor : "#101418"}
                strokeWidth={bone.highlight ? strokeWidth + 0.6 : strokeWidth}
                strokeLinecap="round"
              />
            );
          })}

          {showLandmarks && (
            <g data-testid="goniometer-landmarks">
              {landmarkList.map(
                (lmItem) =>
                  lmItem.pos && (
                    <circle
                      key={lmItem.key}
                      cx={lmItem.pos[0]}
                      cy={lmItem.pos[1]}
                      r="4.5"
                      fill="#FFFFFF"
                      stroke={
                        lmItem.key === (isShoulder ? "l_sh" : "r_kn") ? activeColor : "#101418"
                      }
                      strokeWidth="2"
                    />
                  ),
              )}
            </g>
          )}

          {showGoniometer && jointVertex && leaderStart && (
            <g>
              <line
                x1={leaderStart[0]}
                y1={leaderStart[1]}
                x2={leaderEndX}
                y2={leaderEndY}
                stroke={activeColor}
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              <g transform={`translate(${calloutAnchorX}, ${calloutAnchorY})`}>
                <rect
                  x="0"
                  y="0"
                  width="124"
                  height="30"
                  rx="3"
                  fill="#FFFFFF"
                  stroke={activeColor}
                  strokeWidth="1.25"
                />
                <text
                  data-testid="goniometer-angle-callout"
                  x="62"
                  y="19.5"
                  textAnchor="middle"
                  fill={activeInk}
                  fontSize="13"
                  fontWeight="600"
                  fontFamily="var(--font-mono)"
                >
                  {activeSideAngle.toFixed(1)}° ±{estimatedErrorDeg.toFixed(0)}°
                </text>
              </g>
            </g>
          )}
        </svg>
        )}
      </div>
      )}

      {/* Crisp HTML bottom calibration bar */}
      <div
        className="font-mono-tabular flex flex-wrap items-center justify-between gap-2 border-t bg-[var(--plate-bg)] px-3 py-1.5 text-[0.75rem] text-[var(--ink-tray-muted)]"
        style={{ borderColor: "var(--rule-hairline)" }}
      >
        <span>
          {stageViewMode === "3d"
            ? mannequinFooterLabel ?? "Drag to orbit · Angle-driven 3D model"
            : "Floor plane · 3D projection"}
        </span>
        <span>
          Conf {conf.toFixed(2)} · ±{estimatedErrorDeg.toFixed(0)}°
        </span>
      </div>
    </div>
  );
}
