"""Deterministic 3D biomechanics helpers for RehabBridge (knee_mini_squat)."""

from __future__ import annotations

import math
from typing import Any, Sequence

import numpy as np
from scipy.signal import find_peaks, savgol_filter

MIN_CONFIDENCE = 0.65
ESTIMATED_ERROR_DEG = 4.0
KNEE_TARGET_BAND = (60.0, 115.0)
KNEE_ASYMMETRY_WARN_DEG = 10.0
VALGUS_WARN_PCT = 8.0


def vector_angle_deg(v1: Sequence[float], v2: Sequence[float]) -> float:
    """Compute the angle in degrees between two 3D vectors (zero-norm safe)."""
    a = np.asarray(v1, dtype=float)
    b = np.asarray(v2, dtype=float)
    norm_a = float(np.linalg.norm(a))
    norm_b = float(np.linalg.norm(b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    cos_theta = float(np.clip(np.dot(a, b) / (norm_a * norm_b), -1.0, 1.0))
    return math.degrees(math.acos(cos_theta))


def knee_flexion_deg(
    hip: Sequence[float],
    knee: Sequence[float],
    ankle: Sequence[float],
) -> float:
    """Compute flexion bend (0 deg straight leg, 90 deg right angle), clamped [0, 160]."""
    h = np.asarray(hip, dtype=float)
    k = np.asarray(knee, dtype=float)
    a = np.asarray(ankle, dtype=float)
    internal = vector_angle_deg(h - k, a - k)
    flexion = 180.0 - internal
    return float(max(0.0, min(160.0, round(flexion, 2))))


def trunk_lean_deg(
    mid_shoulder: Sequence[float],
    mid_hip: Sequence[float],
    up_axis: Sequence[float] = (0.0, 1.0, 0.0),
) -> float:
    """Compute torso lean away from vertical up-axis in degrees."""
    torso = np.asarray(mid_shoulder, dtype=float) - np.asarray(mid_hip, dtype=float)
    return float(round(vector_angle_deg(torso, up_axis), 2))


def frontal_valgus_proxy_pct(
    hip: Sequence[float],
    knee: Sequence[float],
    ankle: Sequence[float],
    left_hip: Sequence[float],
    right_hip: Sequence[float],
    side: str,
) -> float:
    """Signed medial knee offset from (hip -> ankle) line normalized by hip width (%)."""
    h = np.asarray(hip, dtype=float)
    k = np.asarray(knee, dtype=float)
    a = np.asarray(ankle, dtype=float)
    lh = np.asarray(left_hip, dtype=float)
    rh = np.asarray(right_hip, dtype=float)

    hip_vec = rh - lh
    hip_width = float(np.linalg.norm(hip_vec))
    if hip_width < 1e-6:
        return 0.0
    ml_axis = hip_vec / hip_width

    leg_vec = a - h
    leg_len_sq = float(np.dot(leg_vec, leg_vec))
    if leg_len_sq < 1e-6:
        return 0.0

    t_proj = float(np.dot(k - h, leg_vec) / leg_len_sq)
    closest = h + t_proj * leg_vec
    offset = float(np.dot(k - closest, ml_axis))

    # Positive means inward/medial collapse toward the midline
    signed = offset if side == "left" else -offset
    return float(round((signed / hip_width) * 100.0, 2))


def smooth_series(
    values: Sequence[float],
    window_length: int = 7,
    polyorder: int = 2,
) -> list[float]:
    """Smooth a 1D telemetry series via Savitzky-Golay filter with short-clip safety."""
    n = len(values)
    if n < 3:
        return [float(round(v, 2)) for v in values]

    win = min(window_length, n)
    if win % 2 == 0:
        win -= 1
    if win <= polyorder:
        win = polyorder + 1 if (polyorder + 1) % 2 == 1 else polyorder + 2
    if win > n:
        return [float(round(v, 2)) for v in values]

    arr = np.asarray(values, dtype=float)
    smoothed = savgol_filter(arr, window_length=win, polyorder=min(polyorder, win - 1))
    return [float(round(float(v), 2)) for v in smoothed]


def detect_rep_peaks(
    angles_deg: Sequence[float],
    timestamps: Sequence[float],
    min_peak_deg: float = 40.0,
    min_prominence_deg: float = 15.0,
    min_distance_sec: float = 1.5,
) -> list[float]:
    """Detect repetition flexion peaks across a smoothed angle curve."""
    if len(angles_deg) < 3 or len(angles_deg) != len(timestamps):
        return []

    dt = float(np.median(np.diff(np.asarray(timestamps, dtype=float)))) if len(timestamps) > 1 else 0.2
    distance_samples = max(1, int(round(min_distance_sec / max(dt, 1e-3))))
    peaks, _ = find_peaks(
        np.asarray(angles_deg, dtype=float),
        height=min_peak_deg,
        prominence=min_prominence_deg,
        distance=distance_samples,
    )
    return [round(float(timestamps[idx]), 2) for idx in peaks]


def select_clinical_keyframe_specs(
    duration_sec: float,
    rep_peaks_sec: Sequence[float],
    flagged_events: Sequence[dict[str, Any]],
    min_count: int = 6,
    max_count: int = 10,
) -> list[dict[str, Any]]:
    """Select 6-10 deduplicated timestamps covering framing, peaks, and deviations."""
    dur = max(duration_sec, 0.5)
    candidates: list[tuple[float, str]] = [
        (round(min(0.4, dur * 0.08), 2), "start_framing"),
    ]
    for idx, t_peak in enumerate(rep_peaks_sec, start=1):
        candidates.append((round(max(0.0, min(dur - 0.1, t_peak)), 2), f"rep_peak_{idx}"))
    for ev in flagged_events:
        t_ev = float(ev.get("timestamp_sec", 0.0))
        candidates.append((round(max(0.0, min(dur - 0.1, t_ev)), 2), str(ev.get("code", "deviation"))))
    candidates.append((round(max(0.1, dur - min(0.4, dur * 0.08)), 2), "end_framing"))

    # Deduplicate timestamps closer than 0.25s
    selected: list[tuple[float, str]] = []
    for t_val, reason in candidates:
        if all(abs(t_val - existing_t) >= 0.25 for existing_t, _ in selected):
            selected.append((t_val, reason))
        if len(selected) >= max_count:
            break

    # Pad evenly across the clip to guarantee at least min_count clinical keyframes
    if len(selected) < min_count:
        steps = max(min_count + 2, 8)
        for frac in np.linspace(0.05, 0.95, steps):
            t_fill = round(float(frac * dur), 2)
            if all(abs(t_fill - existing_t) >= 0.15 for existing_t, _ in selected):
                selected.append((t_fill, "interval_check"))
            if len(selected) >= min_count:
                break

    selected.sort(key=lambda item: item[0])
    return [
        {
            "id": f"kf_{idx:02d}",
            "timestamp_sec": t_val,
            "reason": reason,
        }
        for idx, (t_val, reason) in enumerate(selected[:max_count], start=1)
    ]


def analyze_knee_mini_squat(
    session_id: str,
    raw_frames: Sequence[dict[str, Any]],
    fps: int,
    duration_sec: float,
    backend: str,
    model: str,
) -> dict[str, Any]:
    """Build PoseTelemetry dict for knee_mini_squat with <0.65 confidence refusal."""
    confidences = [float(f.get("conf", 0.0)) for f in raw_frames]
    mean_conf = round(float(np.mean(confidences)), 3) if confidences else 0.0
    usable_count = sum(1 for c in confidences if c >= MIN_CONFIDENCE)
    usable_ratio = round(usable_count / len(confidences), 3) if confidences else 0.0

    if not raw_frames or mean_conf < MIN_CONFIDENCE or usable_ratio < 0.5:
        return {
            "session_id": session_id,
            "protocol_id": "knee_mini_squat",
            "backend": backend,
            "model": model,
            "fps": fps,
            "frame_count": len(raw_frames),
            "duration_sec": round(float(duration_sec), 2),
            "quality": {
                "mean_confidence": mean_conf,
                "framing_ok": False,
                "usable_frame_ratio": usable_ratio,
                "estimated_error_deg": ESTIMATED_ERROR_DEG,
                "warnings": [
                    f"Mean keypoint confidence ({mean_conf:.2f}) is below the {MIN_CONFIDENCE:.2f} reliability threshold. Retake in bright lighting with your full body visible."
                ],
            },
            "metrics": {
                "primary_metric_label": "Peak knee flexion",
                "left_label": "Left peak ROM",
                "right_label": "Right peak ROM",
                "left_peak_rom_deg": 0.0,
                "right_peak_rom_deg": 0.0,
                "asymmetry_delta_deg": 0.0,
                "target_band_min_deg": KNEE_TARGET_BAND[0],
                "target_band_max_deg": KNEE_TARGET_BAND[1],
                "max_deviation_value": 0.0,
                "max_deviation_label": "Insufficient confidence — angles withheld",
                "rep_count": 0,
                "rep_peaks_sec": [],
            },
            "flagged_events": [
                {
                    "timestamp_sec": 0.0,
                    "code": "low_confidence_retake",
                    "label": "Framing/lighting too unclear — retake needed",
                    "severity": "caution",
                    "measured_value": mean_conf,
                    "unit": "confidence",
                    "keyframe_id": None,
                }
            ],
            "keyframes": [],
            "frames": [],
        }

    timestamps: list[float] = []
    left_raw: list[float] = []
    right_raw: list[float] = []
    trunk_raw: list[float] = []
    valgus_r_raw: list[float] = []
    valgus_l_raw: list[float] = []

    for frame in raw_frames:
        lm3 = frame["landmarks_3d"]
        timestamps.append(round(float(frame["t"]), 3))
        left_raw.append(
            knee_flexion_deg(lm3["left_hip"], lm3["left_knee"], lm3["left_ankle"])
        )
        right_raw.append(
            knee_flexion_deg(lm3["right_hip"], lm3["right_knee"], lm3["right_ankle"])
        )
        trunk_raw.append(trunk_lean_deg(lm3["mid_shoulder"], lm3["mid_hip"]))
        valgus_r_raw.append(
            frontal_valgus_proxy_pct(
                lm3["right_hip"],
                lm3["right_knee"],
                lm3["right_ankle"],
                lm3["left_hip"],
                lm3["right_hip"],
                side="right",
            )
        )
        valgus_l_raw.append(
            frontal_valgus_proxy_pct(
                lm3["left_hip"],
                lm3["left_knee"],
                lm3["left_ankle"],
                lm3["left_hip"],
                lm3["right_hip"],
                side="left",
            )
        )

    left_smooth = smooth_series(left_raw)
    right_smooth = smooth_series(right_raw)
    trunk_smooth = smooth_series(trunk_raw)
    valgus_r_smooth = smooth_series(valgus_r_raw)
    valgus_l_smooth = smooth_series(valgus_l_raw)

    avg_curve = [(l + r) * 0.5 for l, r in zip(left_smooth, right_smooth)]
    rep_peaks = detect_rep_peaks(avg_curve, timestamps)

    left_peak = round(max(left_smooth), 1)
    right_peak = round(max(right_smooth), 1)
    asymmetry_delta = round(abs(left_peak - right_peak), 1)

    max_valgus_r = max(valgus_r_smooth)
    max_valgus_l = max(valgus_l_smooth)
    worst_valgus_side = "right" if max_valgus_r >= max_valgus_l else "left"
    worst_valgus_series = valgus_r_smooth if worst_valgus_side == "right" else valgus_l_smooth
    worst_valgus_val = round(max(worst_valgus_series), 1)
    worst_valgus_idx = int(np.argmax(np.asarray(worst_valgus_series, dtype=float)))

    flagged_events: list[dict[str, Any]] = []
    if worst_valgus_val > VALGUS_WARN_PCT:
        label_side = "R" if worst_valgus_side == "right" else "L"
        flagged_events.append(
            {
                "timestamp_sec": round(timestamps[worst_valgus_idx], 2),
                "code": f"medial_knee_drift_{worst_valgus_side}",
                "label": f"Inward knee drift ({label_side})",
                "severity": "caution",
                "measured_value": worst_valgus_val,
                "unit": "% hip width",
                "keyframe_id": None,
            }
        )
    if asymmetry_delta > KNEE_ASYMMETRY_WARN_DEG:
        asym_idx = int(
            np.argmax(np.abs(np.asarray(left_smooth, dtype=float) - np.asarray(right_smooth, dtype=float)))
        )
        flagged_events.append(
            {
                "timestamp_sec": round(timestamps[asym_idx], 2),
                "code": "asymmetry_knee_flexion",
                "label": "Left/right flexion asymmetry",
                "severity": "caution",
                "measured_value": asymmetry_delta,
                "unit": "deg delta",
                "keyframe_id": None,
            }
        )

    flagged_events.sort(key=lambda ev: float(ev["timestamp_sec"]))
    keyframe_specs = select_clinical_keyframe_specs(duration_sec, rep_peaks, flagged_events)

    # Link flagged events to nearest clinical keyframe ID
    for ev in flagged_events:
        if keyframe_specs:
            nearest = min(
                keyframe_specs,
                key=lambda kf: abs(float(kf["timestamp_sec"]) - float(ev["timestamp_sec"])),
            )
            ev["keyframe_id"] = nearest["id"]

    pose_frames: list[dict[str, Any]] = []
    for idx, frame in enumerate(raw_frames):
        pose_frames.append(
            {
                "t": timestamps[idx],
                "conf": round(float(frame.get("conf", 0.0)), 2),
                "angles_deg": {
                    "left_knee": round(left_smooth[idx], 1),
                    "right_knee": round(right_smooth[idx], 1),
                    "trunk_lean": round(trunk_smooth[idx], 1),
                },
                "landmarks_2d": frame["landmarks_2d"],
            }
        )

    return {
        "session_id": session_id,
        "protocol_id": "knee_mini_squat",
        "backend": backend,
        "model": model,
        "fps": fps,
        "frame_count": len(pose_frames),
        "duration_sec": round(float(duration_sec), 2),
        "quality": {
            "mean_confidence": round(mean_conf, 2),
            "framing_ok": True,
            "usable_frame_ratio": round(usable_ratio, 2),
            "estimated_error_deg": ESTIMATED_ERROR_DEG,
            "warnings": [],
        },
        "metrics": {
            "primary_metric_label": "Peak knee flexion",
            "left_label": "Left peak ROM",
            "right_label": "Right peak ROM",
            "left_peak_rom_deg": left_peak,
            "right_peak_rom_deg": right_peak,
            "asymmetry_delta_deg": asymmetry_delta,
            "target_band_min_deg": KNEE_TARGET_BAND[0],
            "target_band_max_deg": KNEE_TARGET_BAND[1],
            "max_deviation_value": max(0.0, worst_valgus_val),
            "max_deviation_label": f"{worst_valgus_side.title()} valgus drift (% hip width)",
            "rep_count": len(rep_peaks),
            "rep_peaks_sec": rep_peaks,
        },
        "flagged_events": flagged_events,
        "keyframes": keyframe_specs,
        "frames": pose_frames,
    }
