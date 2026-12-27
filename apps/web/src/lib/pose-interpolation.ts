import type { FlaggedEvent, PoseFrame } from "./types";

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function lerp(a: number, b: number, alpha: number): number {
  return a + (b - a) * alpha;
}

/**
 * Linearly interpolate pose angles, confidence, and 2D landmarks between
 * bracketing frames so playback and pointer-drag scrubbing run smoothly at 60fps.
 */
export function interpolatePoseFrame(
  frames: PoseFrame[],
  timeSec: number,
): PoseFrame | null {
  if (frames.length === 0) return null;
  if (timeSec <= frames[0].t) return frames[0];
  const last = frames[frames.length - 1];
  if (timeSec >= last.t) return last;

  let lo = 0;
  let hi = frames.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].t <= timeSec) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const prev = frames[lo];
  const next = frames[hi];
  const span = next.t - prev.t;
  const alpha = span === 0 ? 0 : (timeSec - prev.t) / span;

  const angles_deg: Record<string, number> = {};
  for (const key of Object.keys(prev.angles_deg)) {
    const a = prev.angles_deg[key];
    const b = next.angles_deg[key];
    angles_deg[key] = b === undefined ? a : round3(lerp(a, b, alpha));
  }
  for (const key of Object.keys(next.angles_deg)) {
    if (!(key in angles_deg)) {
      angles_deg[key] = next.angles_deg[key];
    }
  }

  const landmarks_2d: Record<string, [number, number]> = {};
  for (const key of Object.keys(prev.landmarks_2d)) {
    const a = prev.landmarks_2d[key];
    const b = next.landmarks_2d[key];
    landmarks_2d[key] =
      b === undefined
        ? a
        : [round3(lerp(a[0], b[0], alpha)), round3(lerp(a[1], b[1], alpha))];
  }
  for (const key of Object.keys(next.landmarks_2d)) {
    if (!(key in landmarks_2d)) {
      landmarks_2d[key] = next.landmarks_2d[key];
    }
  }

  return {
    t: round3(timeSec),
    conf: round3(lerp(prev.conf, next.conf, alpha)),
    angles_deg,
    landmarks_2d,
  };
}

/**
 * Find the next or previous flagged-event timestamp relative to currentTime
 * with a 0.15s tolerance so repeated J/K presses advance cleanly across events.
 */
export function getAdjacentEventTime(
  events: FlaggedEvent[],
  currentTime: number,
  direction: "next" | "prev",
): number | null {
  if (events.length === 0) return null;
  const sorted = [...events].sort((a, b) => a.timestamp_sec - b.timestamp_sec);
  const eps = 0.15;

  if (direction === "next") {
    const hit = sorted.find((ev) => ev.timestamp_sec > currentTime + eps);
    return hit ? hit.timestamp_sec : null;
  }

  for (let i = sorted.length - 1; i >= 0; i--) {
    if (sorted[i].timestamp_sec < currentTime - eps) {
      return sorted[i].timestamp_sec;
    }
  }
  return null;
}
