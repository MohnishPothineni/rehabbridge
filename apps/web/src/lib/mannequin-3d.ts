import type { PoseFrame, PoseMetrics, ProtocolId } from "./types";

export type Vec3 = [number, number, number];

export interface CameraAngles {
  yawDeg: number;
  pitchDeg: number;
}

export type CameraPresetKey = "front" | "threeQuarter" | "side";

export const CAMERA_PRESETS: Record<CameraPresetKey, CameraAngles> = {
  front: { yawDeg: 0, pitchDeg: 10 },
  threeQuarter: { yawDeg: -32, pitchDeg: 13 },
  side: { yawDeg: 74, pitchDeg: 10 },
};

export interface ProjectedPoint {
  x: number;
  y: number;
  depth: number;
  scale: number;
}

export interface MannequinJoints3D {
  head: Vec3;
  neck: Vec3;
  midShoulder: Vec3;
  leftShoulder: Vec3;
  rightShoulder: Vec3;
  leftElbow: Vec3;
  rightElbow: Vec3;
  leftWrist: Vec3;
  rightWrist: Vec3;
  midHip: Vec3;
  leftHip: Vec3;
  rightHip: Vec3;
  leftKnee: Vec3;
  rightKnee: Vec3;
  leftAnkle: Vec3;
  rightAnkle: Vec3;
  leftToe: Vec3;
  rightToe: Vec3;
}

export type SegmentKey =
  | "left_thigh"
  | "left_shin"
  | "right_thigh"
  | "right_shin"
  | "left_upper_arm"
  | "left_forearm"
  | "right_upper_arm"
  | "right_forearm"
  | "pelvis"
  | "torso";

export interface PropCounter3D {
  kind: "counter";
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  height: number;
}

export interface PropChair3D {
  kind: "chair";
  xMin: number;
  xMax: number;
  zBack: number;
  zFront: number;
  seatHeight: number;
  backHeight: number;
}

export type SceneProp3D = PropCounter3D | PropChair3D;

export interface PhoneMarker3D {
  position: Vec3;
  target: Vec3;
}

export interface AngleOverlay3D {
  vertex: Vec3;
  rayA: Vec3;
  rayB: Vec3;
  refTarget: Vec3;
  plumbTop?: Vec3;
  plumbBottom?: Vec3;
  isBalance?: boolean;
  label?: string;
}

export interface MannequinPose3D {
  joints: MannequinJoints3D;
  activeSegments: SegmentKey[];
  activeJointKeys: Array<keyof MannequinJoints3D>;
  props: SceneProp3D[];
  phoneMarker: PhoneMarker3D | null;
  angleOverlay: AngleOverlay3D;
  valgusOffsetM?: number;
}

export interface DrawPrimitive {
  depth: number;
  kind: "polygon" | "capsule" | "sphere" | "line";
  id: string;
  points?: string;
  path?: string;
  a?: ProjectedPoint;
  b?: ProjectedPoint;
  rA?: number;
  rB?: number;
  cx?: number;
  cy?: number;
  r?: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  headDetail?: {
    noseTop: ProjectedPoint;
    noseBottom: ProjectedPoint;
    browL: ProjectedPoint;
    browR: ProjectedPoint;
    frontVisible: boolean;
  };
  dashed?: string;
}

const TARGET_CENTER: Vec3 = [0, 0.90, 0];
const CAMERA_DISTANCE = 4.65;

export function getDefaultCamera(
  protocolId: ProtocolId,
  mode: "guide" | "studio",
): CameraAngles {
  if (protocolId === "shoulder_abduction") {
    return { yawDeg: 0, pitchDeg: mode === "guide" ? 8 : 6 };
  }
  if (protocolId === "sit_to_stand_5x") {
    return { yawDeg: 72, pitchDeg: 10 };
  }
  if (protocolId === "balance_hold") {
    return { yawDeg: 14, pitchDeg: 10 };
  }
  return { yawDeg: -30, pitchDeg: 13 };
}

export function clampPitch(pitchDeg: number): number {
  return Math.max(-8, Math.min(38, pitchDeg));
}

export function wrapYaw(yawDeg: number): number {
  let y = yawDeg % 360;
  if (y > 180) y -= 360;
  if (y < -180) y += 360;
  return y;
}

export function projectPoint3D(
  point: Vec3,
  camera: CameraAngles,
  width: number,
  height: number,
): ProjectedPoint {
  const yaw = (camera.yawDeg * Math.PI) / 180;
  const pitch = (clampPitch(camera.pitchDeg) * Math.PI) / 180;

  const dx = point[0] - TARGET_CENTER[0];
  const dy = point[1] - TARGET_CENTER[1];
  const dz = point[2] - TARGET_CENTER[2];

  // Rotate world opposite camera yaw around Y axis
  const cosY = Math.cos(-yaw);
  const sinY = Math.sin(-yaw);
  const rx = dx * cosY + dz * sinY;
  const rz = -dx * sinY + dz * cosY;

  // Pitch camera slightly downward when pitch > 0
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const ry = dy * cosP - rz * sinP;
  const rz2 = dy * sinP + rz * cosP;

  const depth = Math.max(0.5, CAMERA_DISTANCE - rz2);
  const focal = (height / 330) * 580;
  const scale = focal / depth;

  return {
    x: width * 0.5 + rx * scale,
    y: height * 0.52 - ry * scale,
    depth,
    scale,
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function deg2rad(d: number): number {
  return (d * Math.PI) / 180;
}

function add3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scale3(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function midpoint3(a: Vec3, b: Vec3): Vec3 {
  return [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5];
}

function solveSquatLeg(
  ankleX: number,
  ankleZ: number,
  hipX: number,
  hipY: number,
  hipZ: number,
  valgusInwardM = 0,
): { knee: Vec3; ankle: Vec3; toe: Vec3 } {
  const thighLen = 0.43;
  const shinLen = 0.42;
  const ankle: Vec3 = [ankleX, 0.06, ankleZ];
  const toe: Vec3 = [ankleX, 0.03, ankleZ + 0.16];
  const hip: Vec3 = [hipX, hipY, hipZ];

  const dy = hip[1] - ankle[1];
  const dz = hip[2] - ankle[2];
  const dx = hip[0] - ankle[0];
  const dist = clamp(Math.hypot(dx, dy, dz), 0.18, thighLen + shinLen - 0.005);

  const cosA = clamp(
    (shinLen * shinLen + dist * dist - thighLen * thighLen) / (2 * shinLen * dist),
    -1,
    1,
  );
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const dir = normalize3(sub3(hip, ankle));
  // Forward bend direction toward +z
  const forwardBase: Vec3 = [0, 0, 1];
  const dot = forwardBase[0] * dir[0] + forwardBase[1] * dir[1] + forwardBase[2] * dir[2];
  const bendDir = normalize3(sub3(forwardBase, scale3(dir, dot)));

  const kneeRaw = add3(
    ankle,
    add3(scale3(dir, shinLen * cosA), scale3(bendDir, shinLen * sinA)),
  );
  // Shift right knee (x < 0) inward toward x=0 when valgus is flagged
  const knee: Vec3 = [kneeRaw[0] + valgusInwardM, Math.max(0.22, kneeRaw[1]), kneeRaw[2]];
  return { knee, ankle, toe };
}

function createUprightTorso(
  midHip: Vec3,
  trunkLeanRad: number,
  lateralTiltRad = 0,
): {
  leftHip: Vec3;
  rightHip: Vec3;
  midShoulder: Vec3;
  leftShoulder: Vec3;
  rightShoulder: Vec3;
  neck: Vec3;
  head: Vec3;
} {
  const hipHalf = 0.115;
  const shoulderHalf = 0.195;
  const torsoLen = 0.50;

  const upX = Math.sin(lateralTiltRad);
  const upY = Math.cos(trunkLeanRad) * Math.cos(lateralTiltRad);
  const upZ = Math.sin(trunkLeanRad);
  const up = normalize3([upX, upY, upZ]);

  const hipTiltY = Math.sin(lateralTiltRad) * hipHalf;
  const leftHip: Vec3 = [midHip[0] + hipHalf, midHip[1] - hipTiltY, midHip[2]];
  const rightHip: Vec3 = [midHip[0] - hipHalf, midHip[1] + hipTiltY, midHip[2]];

  const midShoulder = add3(midHip, scale3(up, torsoLen));
  const shTiltY = Math.sin(lateralTiltRad * 0.45) * shoulderHalf;
  const leftShoulder: Vec3 = [
    midShoulder[0] + shoulderHalf,
    midShoulder[1] - shTiltY,
    midShoulder[2],
  ];
  const rightShoulder: Vec3 = [
    midShoulder[0] - shoulderHalf,
    midShoulder[1] + shTiltY,
    midShoulder[2],
  ];
  const neck = add3(midShoulder, scale3(up, 0.08));
  const head = add3(neck, scale3(up, 0.15));

  return { leftHip, rightHip, midShoulder, leftShoulder, rightShoulder, neck, head };
}

function solveArmAbduction(
  shoulder: Vec3,
  sideSign: 1 | -1,
  abductionDeg: number,
  forwardBias = 0.08,
): { elbow: Vec3; wrist: Vec3 } {
  const upperLen = 0.28;
  const foreLen = 0.25;
  const rad = deg2rad(clamp(abductionDeg, 6, 175));
  const outX = Math.sin(rad) * sideSign;
  const downY = -Math.cos(rad);
  const dir = normalize3([outX, downY, forwardBias]);
  const elbow = add3(shoulder, scale3(dir, upperLen));
  const foreDir = normalize3([outX * 0.96, downY + 0.08, forwardBias + 0.06]);
  const wrist = add3(elbow, scale3(foreDir, foreLen));
  return { elbow, wrist };
}

function buildFoldedArms(
  leftShoulder: Vec3,
  rightShoulder: Vec3,
  midShoulder: Vec3,
): {
  leftElbow: Vec3;
  rightElbow: Vec3;
  leftWrist: Vec3;
  rightWrist: Vec3;
} {
  const chestCenter: Vec3 = [midShoulder[0], midShoulder[1] - 0.16, midShoulder[2] + 0.15];
  const leftElbow: Vec3 = [leftShoulder[0] + 0.02, leftShoulder[1] - 0.20, leftShoulder[2] + 0.10];
  const rightElbow: Vec3 = [rightShoulder[0] - 0.02, rightShoulder[1] - 0.20, rightShoulder[2] + 0.10];
  const leftWrist: Vec3 = [chestCenter[0] - 0.07, chestCenter[1] + 0.01, chestCenter[2] + 0.03];
  const rightWrist: Vec3 = [chestCenter[0] + 0.07, chestCenter[1] - 0.02, chestCenter[2] + 0.01];
  return { leftElbow, rightElbow, leftWrist, rightWrist };
}

function counterProp(): PropCounter3D {
  return {
    kind: "counter",
    xMin: -0.78,
    xMax: -0.48,
    zMin: -0.22,
    zMax: 0.44,
    height: 0.90,
  };
}

function chairProp(): PropChair3D {
  return {
    kind: "chair",
    xMin: -0.24,
    xMax: 0.24,
    zBack: -0.46,
    zFront: -0.04,
    seatHeight: 0.46,
    backHeight: 0.90,
  };
}

export function buildGuidePose3D(protocolId: ProtocolId, phase: number): MannequinPose3D {
  const p = clamp(phase, 0, 1);

  if (protocolId === "shoulder_abduction") {
    const abdDeg = 14 + p * 146;
    const midHip: Vec3 = [0, 0.91, 0];
    const torso = createUprightTorso(midHip, 0.02);
    const lArm = solveArmAbduction(torso.leftShoulder, 1, abdDeg);
    const rArm = solveArmAbduction(torso.rightShoulder, -1, abdDeg);
    return {
      joints: {
        ...torso,
        midHip,
        leftElbow: lArm.elbow,
        leftWrist: lArm.wrist,
        rightElbow: rArm.elbow,
        rightWrist: rArm.wrist,
        leftKnee: [0.12, 0.48, 0.02],
        rightKnee: [-0.12, 0.48, 0.02],
        leftAnkle: [0.12, 0.06, 0.0],
        rightAnkle: [-0.12, 0.06, 0.0],
        leftToe: [0.12, 0.03, 0.16],
        rightToe: [-0.12, 0.03, 0.16],
      },
      activeSegments: ["left_upper_arm", "left_forearm", "right_upper_arm", "right_forearm"],
      activeJointKeys: ["leftShoulder", "rightShoulder", "leftElbow", "rightElbow"],
      props: [],
      phoneMarker: { position: [0, 0.03, 1.05], target: [0, 1.05, 0] },
      angleOverlay: {
        vertex: torso.leftShoulder,
        rayA: add3(torso.leftShoulder, [0, -0.34, 0]),
        rayB: lArm.elbow,
        refTarget: add3(torso.leftShoulder, [0.34, 0, 0]),
      },
    };
  }

  if (protocolId === "sit_to_stand_5x") {
    // p=0 seated on chair, p=1 upright standing
    const hipY = 0.50 + p * 0.41;
    const hipZ = -0.22 + p * 0.24;
    const trunkLean = deg2rad(Math.sin(p * Math.PI) * 28 + (1 - p) * 6);
    const midHip: Vec3 = [0, hipY, hipZ];
    const torso = createUprightTorso(midHip, trunkLean);
    const arms = buildFoldedArms(torso.leftShoulder, torso.rightShoulder, torso.midShoulder);
    const lLeg = solveSquatLeg(0.12, 0.18, torso.leftHip[0], torso.leftHip[1], torso.leftHip[2]);
    const rLeg = solveSquatLeg(-0.12, 0.18, torso.rightHip[0], torso.rightHip[1], torso.rightHip[2]);
    return {
      joints: {
        ...torso,
        midHip,
        ...arms,
        leftKnee: lLeg.knee,
        rightKnee: rLeg.knee,
        leftAnkle: lLeg.ankle,
        rightAnkle: rLeg.ankle,
        leftToe: lLeg.toe,
        rightToe: rLeg.toe,
      },
      activeSegments: ["left_thigh", "right_thigh", "left_shin", "right_shin"],
      activeJointKeys: ["leftHip", "rightHip", "leftKnee", "rightKnee"],
      props: [chairProp()],
      phoneMarker: { position: [0.92, 0.03, 0.22], target: [0, 0.85, 0] },
      angleOverlay: {
        vertex: lLeg.knee,
        rayA: torso.leftHip,
        rayB: lLeg.ankle,
        refTarget: [lLeg.knee[0], lLeg.knee[1] + 0.34, lLeg.knee[2]],
        plumbTop: [0.12, hipY + 0.12, 0.18],
        plumbBottom: [0.12, 0.0, 0.18],
      },
    };
  }

  if (protocolId === "balance_hold") {
    const swayX = 0.05 + Math.sin(p * Math.PI) * 0.015;
    const midHip: Vec3 = [swayX, 0.90, 0];
    const torso = createUprightTorso(midHip, 0.02, 0.015);
    const lArm: { elbow: Vec3; wrist: Vec3 } = {
      elbow: [torso.leftShoulder[0] + 0.09, torso.leftShoulder[1] - 0.24, 0.05],
      wrist: [torso.leftShoulder[0] + 0.14, torso.leftShoulder[1] - 0.44, 0.10],
    };
    const rArm: { elbow: Vec3; wrist: Vec3 } = {
      elbow: [torso.rightShoulder[0] - 0.14, torso.rightShoulder[1] - 0.18, 0.12],
      wrist: [-0.50, 0.95, 0.18],
    };
    const lift = 0.04 + p * 0.10;
    return {
      joints: {
        ...torso,
        midHip,
        leftElbow: lArm.elbow,
        leftWrist: lArm.wrist,
        rightElbow: rArm.elbow,
        rightWrist: rArm.wrist,
        leftKnee: [0.08 + swayX * 0.4, 0.48, 0.02],
        leftAnkle: [0.07, 0.06, 0.0],
        leftToe: [0.07, 0.03, 0.16],
        rightKnee: [-0.14 + swayX * 0.2, 0.50 - lift * 0.15, 0.14 + lift * 0.35],
        rightAnkle: [-0.14 + swayX * 0.1, 0.10 + lift, -0.06],
        rightToe: [-0.14 + swayX * 0.1, 0.06 + lift, 0.10],
      },
      activeSegments: ["pelvis", "right_thigh", "right_shin"],
      activeJointKeys: ["leftHip", "rightHip", "rightKnee", "rightAnkle"],
      props: [counterProp()],
      phoneMarker: { position: [0.20, 0.03, 1.02], target: [0, 0.88, 0] },
      angleOverlay: {
        vertex: midHip,
        rayA: torso.leftHip,
        rayB: torso.rightHip,
        refTarget: [midHip[0] + 0.28, midHip[1], midHip[2]],
        plumbTop: [midHip[0], 1.56, 0],
        plumbBottom: [midHip[0], 0.0, 0],
        isBalance: true,
      },
    };
  }

  // Default: knee_mini_squat (clean neutral knee tracking beside fixed counter)
  const hipY = 0.90 - p * 0.24;
  const hipZ = -p * 0.14;
  const trunkLean = deg2rad(p * 18);
  const midHip: Vec3 = [0, hipY, hipZ];
  const torso = createUprightTorso(midHip, trunkLean);
  const lLeg = solveSquatLeg(0.14, 0.02, torso.leftHip[0], torso.leftHip[1], torso.leftHip[2]);
  const rLeg = solveSquatLeg(-0.14, 0.02, torso.rightHip[0], torso.rightHip[1], torso.rightHip[2]);
  const lArm: { elbow: Vec3; wrist: Vec3 } = {
    elbow: [torso.leftShoulder[0] + 0.08, torso.leftShoulder[1] - 0.16, torso.leftShoulder[2] + 0.20],
    wrist: [torso.leftShoulder[0] + 0.06, torso.leftShoulder[1] - 0.08, torso.leftShoulder[2] + 0.42],
  };
  const rArm: { elbow: Vec3; wrist: Vec3 } = {
    elbow: [torso.rightShoulder[0] - 0.12, torso.rightShoulder[1] - 0.18, torso.rightShoulder[2] + 0.12],
    wrist: [-0.52, 0.91, 0.14],
  };

  return {
    joints: {
      ...torso,
      midHip,
      leftElbow: lArm.elbow,
      leftWrist: lArm.wrist,
      rightElbow: rArm.elbow,
      rightWrist: rArm.wrist,
      leftKnee: lLeg.knee,
      rightKnee: rLeg.knee,
      leftAnkle: lLeg.ankle,
      rightAnkle: rLeg.ankle,
      leftToe: lLeg.toe,
      rightToe: rLeg.toe,
    },
    activeSegments: ["right_thigh", "right_shin"],
    activeJointKeys: ["rightHip", "rightKnee", "rightAnkle"],
    props: [counterProp()],
    phoneMarker: { position: [-0.62, 0.03, 0.98], target: [0, 0.85, 0] },
    angleOverlay: {
      vertex: rLeg.knee,
      rayA: torso.rightHip,
      rayB: rLeg.ankle,
      refTarget: [rLeg.knee[0], rLeg.knee[1] + 0.32, rLeg.knee[2]],
      plumbTop: [torso.rightHip[0], torso.rightHip[1], torso.rightHip[2]],
      plumbBottom: [torso.rightHip[0], 0.0, 0.02],
    },
  };
}

export function buildTelemetryPose3D(
  protocolId: ProtocolId,
  frame: PoseFrame | null,
  metrics: PoseMetrics,
): MannequinPose3D {
  const angles = frame?.angles_deg ?? {};
  const lm = frame?.landmarks_2d ?? {};

  if (protocolId === "shoulder_abduction") {
    const lDeg = angles.left_shoulder ?? metrics.left_peak_rom_deg ?? 120;
    const rDeg = angles.right_shoulder ?? metrics.right_peak_rom_deg ?? 150;
    const midHip: Vec3 = [0, 0.91, 0];
    const torso = createUprightTorso(midHip, 0.02);
    const lArm = solveArmAbduction(torso.leftShoulder, 1, lDeg);
    const rArm = solveArmAbduction(torso.rightShoulder, -1, rDeg);
    return {
      joints: {
        ...torso,
        midHip,
        leftElbow: lArm.elbow,
        leftWrist: lArm.wrist,
        rightElbow: rArm.elbow,
        rightWrist: rArm.wrist,
        leftKnee: [0.12, 0.48, 0.02],
        rightKnee: [-0.12, 0.48, 0.02],
        leftAnkle: [0.12, 0.06, 0.0],
        rightAnkle: [-0.12, 0.06, 0.0],
        leftToe: [0.12, 0.03, 0.16],
        rightToe: [-0.12, 0.03, 0.16],
      },
      activeSegments: ["left_upper_arm", "left_forearm"],
      activeJointKeys: ["leftShoulder", "leftElbow", "leftWrist"],
      props: [],
      phoneMarker: null,
      angleOverlay: {
        vertex: torso.leftShoulder,
        rayA: add3(torso.leftShoulder, [0, -0.34, 0]),
        rayB: lArm.elbow,
        refTarget: add3(torso.leftShoulder, [0.34, 0, 0]),
      },
    };
  }

  if (protocolId === "balance_hold") {
    const dropDeg = angles.pelvic_drop ?? metrics.asymmetry_delta_deg ?? 0;
    const midHip2dX = lm.mid_hip?.[0];
    const swayX =
      typeof midHip2dX === "number" ? clamp((midHip2dX - 0.5) * 0.45, -0.10, 0.10) : 0.04;
    const tiltRad = deg2rad(clamp(dropDeg, -18, 18));
    const midHip: Vec3 = [swayX, 0.90, 0];
    const torso = createUprightTorso(midHip, 0.02, tiltRad);
    const lArm: { elbow: Vec3; wrist: Vec3 } = {
      elbow: [torso.leftShoulder[0] + 0.10, torso.leftShoulder[1] - 0.23, 0.06],
      wrist: [torso.leftShoulder[0] + 0.16, torso.leftShoulder[1] - 0.42, 0.12],
    };
    const rArm: { elbow: Vec3; wrist: Vec3 } = {
      elbow: [torso.rightShoulder[0] - 0.12, torso.rightShoulder[1] - 0.21, 0.08],
      wrist: [torso.rightShoulder[0] - 0.20, torso.rightShoulder[1] - 0.38, 0.14],
    };
    return {
      joints: {
        ...torso,
        midHip,
        leftElbow: lArm.elbow,
        leftWrist: lArm.wrist,
        rightElbow: rArm.elbow,
        rightWrist: rArm.wrist,
        leftKnee: [0.09 + swayX * 0.4, 0.48, 0.02],
        leftAnkle: [0.08, 0.06, 0.0],
        leftToe: [0.08, 0.03, 0.16],
        rightKnee: [-0.14 + swayX * 0.2, 0.49, 0.16],
        rightAnkle: [-0.14 + swayX * 0.1, 0.18, -0.04],
        rightToe: [-0.14 + swayX * 0.1, 0.14, 0.12],
      },
      activeSegments: ["pelvis"],
      activeJointKeys: ["leftHip", "rightHip", "midHip"],
      props: [],
      phoneMarker: null,
      angleOverlay: {
        vertex: midHip,
        rayA: torso.leftHip,
        rayB: torso.rightHip,
        refTarget: [midHip[0] + 0.28, midHip[1], midHip[2]],
        plumbTop: [midHip[0], 1.56, 0],
        plumbBottom: [midHip[0], 0.0, 0],
        isBalance: true,
      },
    };
  }

  if (protocolId === "sit_to_stand_5x") {
    const lFlex = angles.left_knee ?? 165;
    const rFlex = angles.right_knee ?? 165;
    const meanKnee = (lFlex + rFlex) * 0.5;
    // Frame telemetry stores interior flexion (180 standing, ~90 seated) OR depth flexion (~0-95).
    const bendDeg = meanKnee > 100 ? 180 - meanKnee : meanKnee;
    const tStand = 1 - clamp(bendDeg / 92, 0, 1);
    const hipY = 0.50 + tStand * 0.41;
    const hipZ = -0.22 + tStand * 0.24;
    const trunkLean = deg2rad(Math.sin(tStand * Math.PI) * 28 + (1 - tStand) * 5);
    const midHip: Vec3 = [0, hipY, hipZ];
    const torso = createUprightTorso(midHip, trunkLean);
    const arms = buildFoldedArms(torso.leftShoulder, torso.rightShoulder, torso.midShoulder);
    const lLeg = solveSquatLeg(0.12, 0.18, torso.leftHip[0], torso.leftHip[1], torso.leftHip[2]);
    const rLeg = solveSquatLeg(-0.12, 0.18, torso.rightHip[0], torso.rightHip[1], torso.rightHip[2]);
    return {
      joints: {
        ...torso,
        midHip,
        ...arms,
        leftKnee: lLeg.knee,
        rightKnee: rLeg.knee,
        leftAnkle: lLeg.ankle,
        rightAnkle: rLeg.ankle,
        leftToe: lLeg.toe,
        rightToe: rLeg.toe,
      },
      activeSegments: ["right_thigh", "right_shin"],
      activeJointKeys: ["rightHip", "rightKnee", "rightAnkle"],
      props: [chairProp()],
      phoneMarker: null,
      angleOverlay: {
        vertex: rLeg.knee,
        rayA: torso.rightHip,
        rayB: rLeg.ankle,
        refTarget: [rLeg.knee[0], rLeg.knee[1] + 0.34, rLeg.knee[2]],
        plumbTop: [torso.rightHip[0], torso.rightHip[1], torso.rightHip[2]],
        plumbBottom: [torso.rightHip[0], 0.0, 0.18],
      },
    };
  }

  // knee_mini_squat
  const lKnee = angles.left_knee ?? 150;
  const rKnee = angles.right_knee ?? 140;
  const lBend = lKnee > 100 ? 180 - lKnee : lKnee;
  const rBend = rKnee > 100 ? 180 - rKnee : rKnee;
  const meanBend = clamp((lBend + rBend) * 0.5, 0, 105);
  const squatFrac = clamp(meanBend / 82, 0, 1);
  const delta = Math.abs(lKnee - rKnee);
  // Make medial knee valgus visibly drift inward in 3D when asymmetry > 10°
  const valgusInwardM = delta > 10 ? clamp((delta - 6) * 0.0068, 0.05, 0.13) : 0;

  const hipY = 0.91 - squatFrac * 0.27;
  const hipZ = -squatFrac * 0.15;
  const trunkLean = deg2rad(squatFrac * 20);
  const midHip: Vec3 = [0, hipY, hipZ];
  const torso = createUprightTorso(midHip, trunkLean);
  const lLeg = solveSquatLeg(0.14, 0.02, torso.leftHip[0], torso.leftHip[1], torso.leftHip[2], 0);
  const rLeg = solveSquatLeg(
    -0.14,
    0.02,
    torso.rightHip[0],
    torso.rightHip[1],
    torso.rightHip[2],
    valgusInwardM,
  );
  const lArm: { elbow: Vec3; wrist: Vec3 } = {
    elbow: [torso.leftShoulder[0] + 0.08, torso.leftShoulder[1] - 0.16, torso.leftShoulder[2] + 0.18],
    wrist: [torso.leftShoulder[0] + 0.06, torso.leftShoulder[1] - 0.10, torso.leftShoulder[2] + 0.36],
  };
  const rArm: { elbow: Vec3; wrist: Vec3 } = {
    elbow: [torso.rightShoulder[0] - 0.08, torso.rightShoulder[1] - 0.16, torso.rightShoulder[2] + 0.18],
    wrist: [torso.rightShoulder[0] - 0.06, torso.rightShoulder[1] - 0.10, torso.rightShoulder[2] + 0.36],
  };

  return {
    joints: {
      ...torso,
      midHip,
      leftElbow: lArm.elbow,
      leftWrist: lArm.wrist,
      rightElbow: rArm.elbow,
      rightWrist: rArm.wrist,
      leftKnee: lLeg.knee,
      rightKnee: rLeg.knee,
      leftAnkle: lLeg.ankle,
      rightAnkle: rLeg.ankle,
      leftToe: lLeg.toe,
      rightToe: rLeg.toe,
    },
    activeSegments: ["right_thigh", "right_shin"],
    activeJointKeys: ["rightHip", "rightKnee", "rightAnkle"],
    props: [],
    phoneMarker: null,
    angleOverlay: {
      vertex: rLeg.knee,
      rayA: torso.rightHip,
      rayB: rLeg.ankle,
      refTarget: [rLeg.knee[0], rLeg.knee[1] + 0.32, rLeg.knee[2]],
      plumbTop: [torso.rightHip[0], torso.rightHip[1], torso.rightHip[2]],
      plumbBottom: [torso.rightHip[0], 0.0, 0.02],
    },
    valgusOffsetM: valgusInwardM,
  };
}

function fmtPts(pts: ProjectedPoint[]): string {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
}

function buildBoxFaces(
  idPrefix: string,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  camera: CameraAngles,
  width: number,
  height: number,
  topFill: string,
  sideFill: string,
  stroke = "#9AA5B4",
): DrawPrimitive[] {
  const faces: Array<{ id: string; verts: Vec3[]; fill: string }> = [
    { id: "top", verts: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], fill: topFill },
    { id: "front", verts: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], fill: sideFill },
    { id: "back", verts: [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], fill: sideFill },
    { id: "left", verts: [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], fill: sideFill },
    { id: "right", verts: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], fill: topFill },
  ];
  return faces.map((face) => {
    const projected = face.verts.map((v) => projectPoint3D(v, camera, width, height));
    const avgDepth = projected.reduce((acc, pt) => acc + pt.depth, 0) / projected.length;
    return {
      depth: avgDepth,
      kind: "polygon" as const,
      id: `${idPrefix}-${face.id}`,
      points: fmtPts(projected),
      fill: face.fill,
      stroke,
      strokeWidth: 1,
    };
  });
}

export function buildCapsulePath(
  a: ProjectedPoint,
  b: ProjectedPoint,
  rA: number,
  rB: number,
): string | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return null;
  const nx = -dy / len;
  const ny = dx / len;
  const p1x = a.x + nx * rA;
  const p1y = a.y + ny * rA;
  const p2x = b.x + nx * rB;
  const p2y = b.y + ny * rB;
  const p3x = b.x - nx * rB;
  const p3y = b.y - ny * rB;
  const p4x = a.x - nx * rA;
  const p4y = a.y - ny * rA;
  return [
    `M ${p1x.toFixed(1)} ${p1y.toFixed(1)}`,
    `L ${p2x.toFixed(1)} ${p2y.toFixed(1)}`,
    `A ${rB.toFixed(1)} ${rB.toFixed(1)} 0 0 0 ${p3x.toFixed(1)} ${p3y.toFixed(1)}`,
    `L ${p4x.toFixed(1)} ${p4y.toFixed(1)}`,
    `A ${rA.toFixed(1)} ${rA.toFixed(1)} 0 0 0 ${p1x.toFixed(1)} ${p1y.toFixed(1)}`,
    "Z",
  ].join(" ");
}

export interface Palette3D {
  activeFill: string;
  activeStroke: string;
  activeInk: string;
  nearFill: string;
  farFill: string;
  torsoFill: string;
  ink: string;
}

export function getPalette3D(mode: "guide" | "studio", isDrift = false): Palette3D {
  if (mode === "guide") {
    return {
      activeFill: "#EAF0F9",
      activeStroke: "#1E5099",
      activeInk: "#1E5099",
      nearFill: "#FFFFFF",
      farFill: "#E2E8F0",
      torsoFill: "#ECEFF4",
      ink: "#101418",
    };
  }
  if (isDrift) {
    return {
      activeFill: "#FEF3C7",
      activeStroke: "#B45309",
      activeInk: "#92400E",
      nearFill: "#FFFFFF",
      farFill: "#E2E8F0",
      torsoFill: "#ECEFF4",
      ink: "#101418",
    };
  }
  return {
    activeFill: "#E6F4EF",
    activeStroke: "#116149",
    activeInk: "#116149",
    nearFill: "#FFFFFF",
    farFill: "#E2E8F0",
    torsoFill: "#ECEFF4",
    ink: "#101418",
  };
}

export function buildMannequinDrawList(
  pose: MannequinPose3D,
  camera: CameraAngles,
  width: number,
  height: number,
  palette: Palette3D,
): DrawPrimitive[] {
  const j = pose.joints;
  const P = (v: Vec3) => projectPoint3D(v, camera, width, height);
  const drawables: DrawPrimitive[] = [];

  // Props (counter or sturdy chair)
  for (const prop of pose.props) {
    if (prop.kind === "counter") {
      // Counter cabinet base + crisp top edge
      drawables.push(
        ...buildBoxFaces(
          "counter-base",
          prop.xMin,
          prop.xMax,
          0,
          prop.height - 0.04,
          prop.zMin,
          prop.zMax,
          camera,
          width,
          height,
          "#E5E9F0",
          "#ECEFF4",
          "#9AA5B4",
        ),
        ...buildBoxFaces(
          "counter-top",
          prop.xMin - 0.02,
          prop.xMax + 0.04,
          prop.height - 0.04,
          prop.height,
          prop.zMin - 0.02,
          prop.zMax + 0.02,
          camera,
          width,
          height,
          "#FFFFFF",
          "#DCE3EC",
          "#4B5563",
        ),
      );
    } else if (prop.kind === "chair") {
      // Four legs + seat + backrest
      const legs: Array<[number, number]> = [
        [prop.xMin + 0.03, prop.zBack + 0.03],
        [prop.xMax - 0.03, prop.zBack + 0.03],
        [prop.xMin + 0.03, prop.zFront - 0.03],
        [prop.xMax - 0.03, prop.zFront - 0.03],
      ];
      legs.forEach(([lx, lz], i) => {
        const a = P([lx, 0, lz]);
        const b = P([lx, i < 2 ? prop.backHeight : prop.seatHeight, lz]);
        const rA = 0.018 * a.scale;
        const rB = 0.018 * b.scale;
        drawables.push({
          depth: (a.depth + b.depth) * 0.5,
          kind: "capsule",
          id: `chair-leg-${i}`,
          a,
          b,
          rA,
          rB,
          path: buildCapsulePath(a, b, rA, rB) ?? undefined,
          fill: "#DCE3EC",
          stroke: "#4B5563",
          strokeWidth: 1,
        });
      });
      drawables.push(
        ...buildBoxFaces(
          "chair-seat",
          prop.xMin,
          prop.xMax,
          prop.seatHeight - 0.035,
          prop.seatHeight,
          prop.zBack,
          prop.zFront,
          camera,
          width,
          height,
          "#FFFFFF",
          "#DCE3EC",
          "#4B5563",
        ),
        ...buildBoxFaces(
          "chair-back",
          prop.xMin,
          prop.xMax,
          prop.seatHeight + 0.22,
          prop.backHeight,
          prop.zBack,
          prop.zBack + 0.04,
          camera,
          width,
          height,
          "#FFFFFF",
          "#E5E9F0",
          "#4B5563",
        ),
      );
    }
  }

  const activeSet = new Set(pose.activeSegments);

  // Subtle side shading: nearer/front-aligned limbs stay bright white, recessed back limbs step to cool matte gray
  const sideFill = (midDepth: number, segKey: SegmentKey, avgBodyDepth: number) => {
    if (activeSet.has(segKey)) return palette.activeFill;
    return midDepth <= avgBodyDepth + 0.14 ? palette.nearFill : palette.farFill;
  };
  const segStroke = (segKey: SegmentKey) =>
    activeSet.has(segKey) ? palette.activeStroke : palette.ink;

  const avgBodyDepth = P(j.midHip).depth;

  const addCapsule = (
    id: string,
    segKey: SegmentKey,
    pA: Vec3,
    pB: Vec3,
    radAM: number,
    radBM: number,
  ) => {
    const a = P(pA);
    const b = P(pB);
    const depth = (a.depth + b.depth) * 0.5;
    const rA = Math.max(2.5, radAM * a.scale);
    const rB = Math.max(2.5, radBM * b.scale);
    drawables.push({
      depth,
      kind: "capsule",
      id,
      a,
      b,
      rA,
      rB,
      path: buildCapsulePath(a, b, rA, rB) ?? undefined,
      fill: sideFill(depth, segKey, avgBodyDepth),
      stroke: segStroke(segKey),
      strokeWidth: activeSet.has(segKey) ? 1.8 : 1.4,
    });
  };

  // Sculpted torso quad (ribcage -> waist -> shoulders)
  const torsoVerts = [
    P(j.leftShoulder),
    P(j.rightShoulder),
    P(j.rightHip),
    P(j.leftHip),
  ];
  const torsoDepth = torsoVerts.reduce((s, p) => s + p.depth, 0) / 4;
  drawables.push({
    depth: torsoDepth,
    kind: "polygon",
    id: "torso-block",
    points: fmtPts(torsoVerts),
    fill: palette.torsoFill,
    stroke: palette.ink,
    strokeWidth: 1.5,
  });

  // Pelvis capsule
  addCapsule("pelvis", "pelvis", j.leftHip, j.rightHip, 0.068, 0.068);
  // Clavicle collar bar
  addCapsule("clavicle", "torso", j.leftShoulder, j.rightShoulder, 0.044, 0.044);
  // Neck
  addCapsule("neck", "torso", j.midShoulder, j.neck, 0.036, 0.032);
  // Legs + feet
  addCapsule("left-thigh", "left_thigh", j.leftHip, j.leftKnee, 0.066, 0.048);
  addCapsule("left-shin", "left_shin", j.leftKnee, j.leftAnkle, 0.046, 0.031);
  addCapsule("left-foot", "left_shin", j.leftAnkle, j.leftToe, 0.032, 0.025);

  addCapsule("right-thigh", "right_thigh", j.rightHip, j.rightKnee, 0.066, 0.048);
  addCapsule("right-shin", "right_shin", j.rightKnee, j.rightAnkle, 0.046, 0.031);
  addCapsule("right-foot", "right_shin", j.rightAnkle, j.rightToe, 0.032, 0.025);

  // Arms
  addCapsule("left-upper-arm", "left_upper_arm", j.leftShoulder, j.leftElbow, 0.040, 0.031);
  addCapsule("left-forearm", "left_forearm", j.leftElbow, j.leftWrist, 0.030, 0.022);
  addCapsule("right-upper-arm", "right_upper_arm", j.rightShoulder, j.rightElbow, 0.040, 0.031);
  addCapsule("right-forearm", "right_forearm", j.rightElbow, j.rightWrist, 0.030, 0.022);

  // Subtle sternum centerline on torso front for 3D orientation cue
  const torsoNormalCheck =
    P(add3(j.midShoulder, [0, 0, 0.06])).depth < P(j.midShoulder).depth;
  if (torsoNormalCheck) {
    const chestTop = P(add3(midpoint3(j.midShoulder, j.neck), [0, -0.05, 0.025]));
    const chestBot = P(add3(j.midHip, [0, 0.05, 0.025]));
    drawables.push({
      depth: torsoDepth - 0.02,
      kind: "line",
      id: "sternum-axis",
      a: chestTop,
      b: chestBot,
      fill: "none",
      stroke: "#9AA5B4",
      strokeWidth: 1,
    });
  }

  // Head sphere with crisp front brow/nose marker so front vs back is obvious when orbiting
  const headP = P(j.head);
  const headForward = normalize3(cross3(sub3(j.leftShoulder, j.rightShoulder), sub3(j.head, j.midHip)));
  const frontTest = add3(j.head, scale3(headForward, 0.11));
  const frontP = P(frontTest);
  const frontVisible = frontP.depth < headP.depth;
  const earDir = normalize3(sub3(j.leftShoulder, j.rightShoulder));
  drawables.push({
    depth: headP.depth - 0.01,
    kind: "sphere",
    id: "head",
    cx: headP.x,
    cy: headP.y,
    r: Math.max(8, 0.105 * headP.scale),
    fill: "#FFFFFF",
    stroke: palette.ink,
    strokeWidth: 1.5,
    headDetail: {
      noseTop: P(add3(add3(j.head, scale3(headForward, 0.098)), [0, 0.014, 0])),
      noseBottom: P(add3(add3(j.head, scale3(headForward, 0.098)), [0, -0.022, 0])),
      browL: P(add3(add3(j.head, scale3(headForward, 0.092)), add3(scale3(earDir, 0.042), [0, 0.018, 0]))),
      browR: P(add3(add3(j.head, scale3(headForward, 0.092)), add3(scale3(earDir, -0.042), [0, 0.018, 0]))),
      frontVisible,
    },
  });

  // Sort back-to-front (largest depth first)
  drawables.sort((a, b) => b.depth - a.depth);
  return drawables;
}
