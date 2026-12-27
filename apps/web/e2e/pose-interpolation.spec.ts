import { expect, test } from "@playwright/test";
import { getAdjacentEventTime, interpolatePoseFrame } from "../src/lib/pose-interpolation";
import type { FlaggedEvent, PoseFrame } from "../src/lib/types";

const SAMPLE_FRAMES: PoseFrame[] = [
  {
    t: 1.0,
    conf: 0.8,
    angles_deg: { left_knee: 10.0, right_knee: 20.0 },
    landmarks_2d: { right_knee: [0.5, 0.6], left_knee: [0.4, 0.6] },
  },
  {
    t: 3.0,
    conf: 0.9,
    angles_deg: { left_knee: 50.0, right_knee: 40.0 },
    landmarks_2d: { right_knee: [0.6, 0.8], left_knee: [0.3, 0.8] },
  },
];

const SAMPLE_EVENTS: FlaggedEvent[] = [
  {
    timestamp_sec: 15.1,
    code: "heel_lift_right",
    label: "Right heel lift",
    severity: "caution",
    measured_value: 4.8,
    unit: "deg ankle shift",
  },
  {
    timestamp_sec: 8.4,
    code: "medial_knee_drift_right",
    label: "Inward knee drift (R)",
    severity: "caution",
    measured_value: 11.4,
    unit: "% hip width",
  },
];

test.describe("pose-interpolation helpers", () => {
  test("returns null for empty frames", () => {
    expect(interpolatePoseFrame([], 1.5)).toBeNull();
  });

  test("clamps below start and above end", () => {
    expect(interpolatePoseFrame(SAMPLE_FRAMES, 0.0)).toEqual(SAMPLE_FRAMES[0]);
    expect(interpolatePoseFrame(SAMPLE_FRAMES, 10.0)).toEqual(SAMPLE_FRAMES[1]);
  });

  test("returns exact endpoints", () => {
    expect(interpolatePoseFrame(SAMPLE_FRAMES, 1.0)).toEqual(SAMPLE_FRAMES[0]);
    expect(interpolatePoseFrame(SAMPLE_FRAMES, 3.0)).toEqual(SAMPLE_FRAMES[1]);
  });

  test("linearly interpolates angles, landmarks, and confidence at midpoint", () => {
    const mid = interpolatePoseFrame(SAMPLE_FRAMES, 2.0);
    expect(mid).not.toBeNull();
    expect(mid?.t).toBe(2.0);
    expect(mid?.conf).toBeCloseTo(0.85, 3);
    expect(mid?.angles_deg.left_knee).toBeCloseTo(30.0, 3);
    expect(mid?.angles_deg.right_knee).toBeCloseTo(30.0, 3);
    expect(mid?.landmarks_2d.right_knee).toEqual([0.55, 0.7]);
    expect(mid?.landmarks_2d.left_knee).toEqual([0.35, 0.7]);
  });

  test("steps across unsorted flagged events with 0.15s tolerance", () => {
    expect(getAdjacentEventTime([], 5.0, "next")).toBeNull();
    expect(getAdjacentEventTime(SAMPLE_EVENTS, 0.0, "next")).toBe(8.4);
    expect(getAdjacentEventTime(SAMPLE_EVENTS, 8.3, "next")).toBe(15.1);
    expect(getAdjacentEventTime(SAMPLE_EVENTS, 8.4, "next")).toBe(15.1);
    expect(getAdjacentEventTime(SAMPLE_EVENTS, 15.1, "next")).toBeNull();

    expect(getAdjacentEventTime(SAMPLE_EVENTS, 20.0, "prev")).toBe(15.1);
    expect(getAdjacentEventTime(SAMPLE_EVENTS, 15.1, "prev")).toBe(8.4);
    expect(getAdjacentEventTime(SAMPLE_EVENTS, 8.5, "prev")).toBeNull();
    expect(getAdjacentEventTime(SAMPLE_EVENTS, 8.4, "prev")).toBeNull();
  });
});
