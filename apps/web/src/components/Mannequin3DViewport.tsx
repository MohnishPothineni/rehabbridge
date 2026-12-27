"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Rotate3d } from "lucide-react";
import {
  CAMERA_PRESETS,
  buildGuidePose3D,
  buildMannequinDrawList,
  buildTelemetryPose3D,
  clampPitch,
  getDefaultCamera,
  getPalette3D,
  projectPoint3D,
  wrapYaw,
  type CameraAngles,
  type CameraPresetKey,
  type Vec3,
} from "@/lib/mannequin-3d";
import type { PoseFrame, PoseMetrics, ProtocolId } from "@/lib/types";

interface Mannequin3DViewportProps {
  mode: "guide" | "studio";
  protocolId: ProtocolId;
  phase?: number;
  frame?: PoseFrame | null;
  metrics?: PoseMetrics;
  estimatedErrorDeg?: number;
  showGoniometer?: boolean;
  showLandmarks?: boolean;
  showRefBand?: boolean;
  isDrift?: boolean;
  activeAngleDeg?: number;
  ariaLabel: string;
  viewLabels?: {
    front: string;
    threeQuarter: string;
    side: string;
    dragHint: string;
    phoneTag: string;
  };
}

const DEFAULT_LABELS = {
  front: "Front",
  threeQuarter: "3/4",
  side: "Side",
  dragHint: "Drag to orbit",
  phoneTag: "PHONE",
};

function arcSectorPoints(
  center: { x: number; y: number },
  rayA: { x: number; y: number },
  rayB: { x: number; y: number },
  radius: number,
): { path: string; midAngleRad: number } {
  const angA = Math.atan2(rayA.y - center.y, rayA.x - center.x);
  const angB = Math.atan2(rayB.y - center.y, rayB.x - center.x);
  let delta = angB - angA;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  const x1 = center.x + radius * Math.cos(angA);
  const y1 = center.y + radius * Math.sin(angA);
  const x2 = center.x + radius * Math.cos(angA + delta);
  const y2 = center.y + radius * Math.sin(angA + delta);
  const sweep = delta >= 0 ? 1 : 0;
  const path = `M ${center.x.toFixed(1)} ${center.y.toFixed(1)} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${radius} ${radius} 0 0 ${sweep} ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
  return { path, midAngleRad: angA + delta * 0.5 };
}

export function Mannequin3DViewport({
  mode,
  protocolId,
  phase = 0.55,
  frame = null,
  metrics,
  estimatedErrorDeg = 4,
  showGoniometer = true,
  showLandmarks = true,
  showRefBand = true,
  isDrift = false,
  activeAngleDeg = 0,
  ariaLabel,
  viewLabels = DEFAULT_LABELS,
}: Mannequin3DViewportProps) {
  const W = mode === "studio" ? 520 : 400;
  const H = mode === "studio" ? 330 : 300;

  const [camera, setCamera] = useState<CameraAngles>(() =>
    getDefaultCamera(protocolId, mode),
  );
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startYaw: number;
    startPitch: number;
  }>({ active: false, startX: 0, startY: 0, startYaw: 0, startPitch: 0 });

  useEffect(() => {
    setCamera(getDefaultCamera(protocolId, mode));
  }, [protocolId, mode]);

  const pose = useMemo(() => {
    if (mode === "studio" && metrics) {
      return buildTelemetryPose3D(protocolId, frame, metrics);
    }
    return buildGuidePose3D(protocolId, phase);
  }, [frame, metrics, mode, phase, protocolId]);

  const palette = useMemo(() => getPalette3D(mode, isDrift), [isDrift, mode]);
  const drawables = useMemo(
    () => buildMannequinDrawList(pose, camera, W, H, palette),
    [H, W, camera, palette, pose],
  );

  // Build perspective floor grid lines (-1.4m..1.4m in x & z)
  const floorLines = useMemo(() => {
    const coords = [-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2];
    const lines: Array<{ id: string; x1: number; y1: number; x2: number; y2: number; major: boolean }> = [];
    for (const c of coords) {
      const a1 = projectPoint3D([c, 0, -1.2], camera, W, H);
      const b1 = projectPoint3D([c, 0, 1.2], camera, W, H);
      lines.push({ id: `x-${c}`, x1: a1.x, y1: a1.y, x2: b1.x, y2: b1.y, major: c === 0 });
      const a2 = projectPoint3D([-1.2, 0, c], camera, W, H);
      const b2 = projectPoint3D([1.2, 0, c], camera, W, H);
      lines.push({ id: `z-${c}`, x1: a2.x, y1: a2.y, x2: b2.x, y2: b2.y, major: c === 0 });
    }
    return lines;
  }, [H, W, camera]);

  // Ground contact shadow beneath feet / chair
  const shadowP = projectPoint3D([pose.joints.midHip[0], 0, pose.joints.midHip[2]], camera, W, H);
  const shadowRx = Math.max(16, 0.24 * shadowP.scale);
  const shadowRy = Math.max(5, 0.085 * shadowP.scale * (0.65 + (camera.pitchDeg / 45) * 0.5));

  // Optional floor phone-camera marker + sightline cone (guide mode)
  const phoneP = pose.phoneMarker
    ? projectPoint3D(pose.phoneMarker.position, camera, W, H)
    : null;
  const phoneTargetP = pose.phoneMarker
    ? projectPoint3D(pose.phoneMarker.target, camera, W, H)
    : null;

  // Projected angle & reference overlays
  const overlayVertex = projectPoint3D(pose.angleOverlay.vertex, camera, W, H);
  const overlayRayA = projectPoint3D(pose.angleOverlay.rayA, camera, W, H);
  const overlayRayB = projectPoint3D(pose.angleOverlay.rayB, camera, W, H);
  const overlayRef = projectPoint3D(pose.angleOverlay.refTarget, camera, W, H);
  const plumbTop = pose.angleOverlay.plumbTop
    ? projectPoint3D(pose.angleOverlay.plumbTop, camera, W, H)
    : null;
  const plumbBottom = pose.angleOverlay.plumbBottom
    ? projectPoint3D(pose.angleOverlay.plumbBottom, camera, W, H)
    : null;

  const arcData = arcSectorPoints(
    overlayVertex,
    overlayRayA,
    overlayRayB,
    mode === "studio" ? 38 : 30,
  );

  // Place callout on the nearest clear side so the leader line never crosses the torso
  const calloutRightSide = overlayVertex.x >= W * 0.45;
  const calloutW = 122;
  const calloutH = 28;
  const calloutX = calloutRightSide
    ? Math.min(W - calloutW - 10, Math.max(overlayVertex.x + 56, W * 0.64))
    : Math.max(10, Math.min(overlayVertex.x - calloutW - 44, W * 0.05));
  const calloutY = Math.max(16, Math.min(H - calloutH - 18, overlayVertex.y - 16));
  const leaderStartX = overlayVertex.x + Math.cos(arcData.midAngleRad) * 40;
  const leaderStartY = overlayVertex.y + Math.sin(arcData.midAngleRad) * 40;
  const leaderEndX = calloutRightSide ? calloutX : calloutX + calloutW;
  const leaderEndY = calloutY + calloutH * 0.5;

  const activePreset: CameraPresetKey | null = (() => {
    for (const key of ["front", "threeQuarter", "side"] as CameraPresetKey[]) {
      const p = CAMERA_PRESETS[key];
      if (Math.abs(wrapYaw(camera.yawDeg - p.yawDeg)) <= 4 && Math.abs(camera.pitchDeg - p.pitchDeg) <= 4) {
        return key;
      }
    }
    return null;
  })();

  const landmarkJoints: Array<{ key: string; pos: Vec3 }> = pose.activeJointKeys.map((k) => ({
    key: k,
    pos: pose.joints[k],
  }));

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startYaw: camera.yawDeg,
      startPitch: camera.pitchDeg,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setCamera({
      yawDeg: wrapYaw(dragRef.current.startYaw - dx * 0.65),
      pitchDeg: clampPitch(dragRef.current.startPitch + dy * 0.35),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div className="flex h-full flex-col bg-[#F9FAFC]">
      <svg
        data-testid="mannequin-3d-svg"
        data-yaw={Math.round(camera.yawDeg)}
        data-pitch={Math.round(camera.pitchDeg)}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={ariaLabel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="block w-full flex-1 cursor-grab select-none touch-none bg-[#F9FAFC] active:cursor-grabbing"
      >
        <rect x="0" y="0" width={W} height={H} fill="#F9FAFC" />

        {/* 3D perspective floor grid */}
        <g aria-hidden="true">
          {floorLines.map((ln) => (
            <line
              key={ln.id}
              x1={ln.x1.toFixed(1)}
              y1={ln.y1.toFixed(1)}
              x2={ln.x2.toFixed(1)}
              y2={ln.y2.toFixed(1)}
              stroke={ln.major ? "#9AA5B4" : "#E5E9F0"}
              strokeWidth={ln.major ? 1.15 : 0.9}
              opacity={ln.major ? 0.72 : 0.95}
            />
          ))}
          <ellipse
            cx={shadowP.x.toFixed(1)}
            cy={shadowP.y.toFixed(1)}
            rx={shadowRx.toFixed(1)}
            ry={shadowRy.toFixed(1)}
            fill="rgba(16, 20, 24, 0.10)"
          />
        </g>

        {/* Floor phone-camera placement cone (guide mode) */}
        {phoneP && phoneTargetP && (() => {
          const clampedPhoneX = Math.max(26, Math.min(W - 26, phoneP.x));
          const clampedPhoneY = Math.max(24, Math.min(H - 18, phoneP.y));
          return (
            <g aria-hidden="true">
              <line
                x1={clampedPhoneX.toFixed(1)}
                y1={(clampedPhoneY - 6).toFixed(1)}
                x2={phoneTargetP.x.toFixed(1)}
                y2={phoneTargetP.y.toFixed(1)}
                stroke="#1E5099"
                strokeWidth="1.2"
                strokeDasharray="4 4"
                opacity="0.48"
              />
              <rect
                x={(clampedPhoneX - 8).toFixed(1)}
                y={(clampedPhoneY - 13).toFixed(1)}
                width="16"
                height="10"
                rx="2"
                fill="#FFFFFF"
                stroke="#1E5099"
                strokeWidth="1.5"
              />
              <circle
                cx={clampedPhoneX.toFixed(1)}
                cy={(clampedPhoneY - 8).toFixed(1)}
                r="2"
                fill="#1E5099"
              />
              <text
                x={clampedPhoneX.toFixed(1)}
                y={(clampedPhoneY + 11).toFixed(1)}
                textAnchor="middle"
                fill="#1E5099"
                fontSize="9"
                fontWeight="600"
                fontFamily="var(--font-mono)"
              >
                {viewLabels.phoneTag}
              </text>
            </g>
          );
        })()}

        {/* Depth-sorted 3D mannequin + scene props */}
        <g aria-hidden="true">
          {drawables.map((item) => {
            if (item.kind === "polygon" && item.points) {
              return (
                <polygon
                  key={item.id}
                  points={item.points}
                  fill={item.fill}
                  stroke={item.stroke}
                  strokeWidth={item.strokeWidth}
                  strokeLinejoin="round"
                />
              );
            }
            if (item.kind === "capsule" && item.a && item.b) {
              if (item.path) {
                return (
                  <path
                    key={item.id}
                    d={item.path}
                    fill={item.fill}
                    stroke={item.stroke}
                    strokeWidth={item.strokeWidth}
                    strokeLinejoin="round"
                  />
                );
              }
              return (
                <circle
                  key={item.id}
                  cx={item.a.x.toFixed(1)}
                  cy={item.a.y.toFixed(1)}
                  r={Math.max(item.rA ?? 4, item.rB ?? 4).toFixed(1)}
                  fill={item.fill}
                  stroke={item.stroke}
                  strokeWidth={item.strokeWidth}
                />
              );
            }
            if (item.kind === "line" && item.a && item.b) {
              return (
                <line
                  key={item.id}
                  x1={item.a.x.toFixed(1)}
                  y1={item.a.y.toFixed(1)}
                  x2={item.b.x.toFixed(1)}
                  y2={item.b.y.toFixed(1)}
                  stroke={item.stroke}
                  strokeWidth={item.strokeWidth}
                  strokeDasharray={item.dashed}
                />
              );
            }
            if (item.kind === "sphere" && item.cx !== undefined && item.cy !== undefined && item.r !== undefined) {
              return (
                <g key={item.id}>
                  <circle
                    cx={item.cx.toFixed(1)}
                    cy={item.cy.toFixed(1)}
                    r={item.r.toFixed(1)}
                    fill={item.fill}
                    stroke={item.stroke}
                    strokeWidth={item.strokeWidth}
                  />
                  {item.headDetail && item.headDetail.frontVisible && (
                    <g>
                      <line
                        x1={item.headDetail.browL.x.toFixed(1)}
                        y1={item.headDetail.browL.y.toFixed(1)}
                        x2={item.headDetail.browR.x.toFixed(1)}
                        y2={item.headDetail.browR.y.toFixed(1)}
                        stroke="#4B5563"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                      />
                      <line
                        x1={item.headDetail.noseTop.x.toFixed(1)}
                        y1={item.headDetail.noseTop.y.toFixed(1)}
                        x2={item.headDetail.noseBottom.x.toFixed(1)}
                        y2={item.headDetail.noseBottom.y.toFixed(1)}
                        stroke="#4B5563"
                        strokeWidth="1.3"
                        strokeLinecap="round"
                      />
                    </g>
                  )}
                </g>
              );
            }
            return null;
          })}
        </g>

        {/* Reference plumb line & guide target */}
        {showRefBand && (
          <g data-testid="mannequin-ref-band" aria-hidden="true">
            {plumbTop && plumbBottom && (
              <line
                x1={plumbTop.x.toFixed(1)}
                y1={plumbTop.y.toFixed(1)}
                x2={plumbBottom.x.toFixed(1)}
                y2={plumbBottom.y.toFixed(1)}
                stroke="#1E5099"
                strokeWidth="1.25"
                strokeDasharray="4 4"
                opacity="0.72"
              />
            )}
            <line
              x1={overlayVertex.x.toFixed(1)}
              y1={overlayVertex.y.toFixed(1)}
              x2={overlayRef.x.toFixed(1)}
              y2={overlayRef.y.toFixed(1)}
              stroke="#116149"
              strokeWidth="2"
              strokeDasharray="5 4"
              opacity="0.78"
            />
          </g>
        )}

        {/* Projected 3D joint angle arc & Studio angle callout */}
        {showGoniometer && (
          <g data-testid="mannequin-arc" aria-hidden="true">
            {!pose.angleOverlay.isBalance && (
              <path
                d={arcData.path}
                fill={mode === "guide" ? "rgba(30, 80, 153, 0.14)" : isDrift ? "rgba(180, 83, 9, 0.15)" : "rgba(17, 97, 73, 0.15)"}
                stroke={palette.activeStroke}
                strokeWidth="1.4"
              />
            )}
            {pose.angleOverlay.isBalance && (
              <line
                x1={overlayRayA.x.toFixed(1)}
                y1={overlayRayA.y.toFixed(1)}
                x2={overlayRayB.x.toFixed(1)}
                y2={overlayRayB.y.toFixed(1)}
                stroke={palette.activeStroke}
                strokeWidth="2.4"
              />
            )}
            {mode === "studio" && (
              <g>
                <line
                  x1={leaderStartX.toFixed(1)}
                  y1={leaderStartY.toFixed(1)}
                  x2={leaderEndX.toFixed(1)}
                  y2={leaderEndY.toFixed(1)}
                  stroke={palette.activeStroke}
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />
                <g transform={`translate(${calloutX.toFixed(1)}, ${calloutY.toFixed(1)})`}>
                  <rect
                    x="0"
                    y="0"
                    width={calloutW}
                    height={calloutH}
                    rx="3"
                    fill="#FFFFFF"
                    stroke={palette.activeStroke}
                    strokeWidth="1.25"
                  />
                  <text
                    data-testid="goniometer-angle-callout"
                    x={calloutW / 2}
                    y="18.5"
                    textAnchor="middle"
                    fill={palette.activeInk}
                    fontSize="12.5"
                    fontWeight="600"
                    fontFamily="var(--font-mono)"
                  >
                    {activeAngleDeg.toFixed(1)}° ±{estimatedErrorDeg.toFixed(0)}°
                  </text>
                </g>
              </g>
            )}
          </g>
        )}

        {/* Active joint articulation rings */}
        {showLandmarks && (
          <g data-testid="mannequin-landmarks" aria-hidden="true">
            {landmarkJoints.map((item) => {
              const p = projectPoint3D(item.pos, camera, W, H);
              return (
                <circle
                  key={item.key}
                  cx={p.x.toFixed(1)}
                  cy={p.y.toFixed(1)}
                  r="4"
                  fill="#FFFFFF"
                  stroke={palette.activeStroke}
                  strokeWidth="2"
                />
              );
            })}
          </g>
        )}
      </svg>

      {/* Camera preset bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-t bg-[var(--plate-bg)] px-2.5 py-1.5"
        style={{ borderColor: "var(--rule-hairline)" }}
      >
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { key: "front", testId: "camera-preset-front", label: viewLabels.front },
              { key: "threeQuarter", testId: "camera-preset-3q", label: viewLabels.threeQuarter },
              { key: "side", testId: "camera-preset-side", label: viewLabels.side },
            ] as const
          ).map((preset) => {
            const pressed = activePreset === preset.key;
            return (
              <button
                key={preset.key}
                type="button"
                data-testid={preset.testId}
                aria-pressed={pressed}
                onClick={() => setCamera({ ...CAMERA_PRESETS[preset.key] })}
                className="min-h-[44px] cursor-pointer rounded-[2px] border px-2.5 text-[0.75rem] font-bold transition-colors duration-150"
                style={{
                  borderColor: pressed ? "var(--status-active)" : "var(--rule-hairline)",
                  backgroundColor: pressed ? "var(--status-active-tint)" : "var(--plate-bg)",
                  color: pressed ? "var(--status-active)" : "var(--ink-muted)",
                }}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <span className="font-mono-tabular inline-flex items-center gap-1 text-[0.75rem] text-[var(--ink-muted)]">
          <Rotate3d className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>{viewLabels.dragHint}</span>
          <span className="text-[var(--ink-primary)] font-semibold">
            {Math.round(camera.yawDeg)}°
          </span>
        </span>
      </div>
    </div>
  );
}
