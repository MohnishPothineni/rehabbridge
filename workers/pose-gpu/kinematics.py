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
SHOULDER_TARGET_BAND = (150.0, 180.0)
SHOULDER_ASYMMETRY_WARN_DEG = 12.0
TRUNK_LEAN_WARN_DEG = 8.0
STS_FALL_RISK_SEC = 12.0
BALANCE_PELVIC_DROP_WARN_DEG = 5.0
BALANCE_SWAY_WARN_PCT = 6.0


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


def shoulder_abduction_deg(
    elbow: Sequence[float],
    shoulder: Sequence[float],
    mid_hip: Sequence[float],
    mid_shoulder: Sequence[float],
) -> float:
    """Angle between upper arm (elbow - shoulder) and downward torso (0 deg at side, 180 overhead)."""
    arm = np.asarray(elbow, dtype=float) - np.asarray(shoulder, dtype=float)
    down_torso = np.asarray(mid_hip, dtype=float) - np.asarray(mid_shoulder, dtype=float)
    return float(round(vector_angle_deg(arm, down_torso), 2))


def pelvic_drop_deg(
    left_hip: Sequence[float],
    right_hip: Sequence[float],
) -> float:
    """Contralateral pelvic tilt from the horizontal X-Z plane in degrees (0 deg = level)."""
    diff = np.asarray(right_hip, dtype=float) - np.asarray(left_hip, dtype=float)
    horiz = math.sqrt(float(diff[0]) ** 2 + float(diff[2]) ** 2) if len(diff) > 2 else abs(float(diff[0]))
    if horiz < 1e-6:
        return 0.0
    return float(round(math.degrees(math.atan2(abs(float(diff[1])), horiz)), 2))


def com_sway_pct(
    mid_hip_xs: Sequence[float],
    hip_widths: Sequence[float],
) -> float:
    """Standard deviation of lateral center-of-mass X offset normalized by mean hip width (%)."""
    if len(mid_hip_xs) < 2:
        return 0.0
    mean_width = float(np.mean(np.asarray(hip_widths, dtype=float))) if hip_widths else 0.0
    if mean_width < 1e-6:
        return 0.0
    std_x = float(np.std(np.asarray(mid_hip_xs, dtype=float)))
    return float(round((std_x / mean_width) * 100.0, 2))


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


def _low_confidence_telemetry(
    session_id: str,
    protocol_id: str,
    raw_frame_count: int,
    fps: int,
    duration_sec: float,
    backend: str,
    model: str,
    mean_conf: float,
    usable_ratio: float,
    primary_label: str,
    left_label: str,
    right_label: str,
    band: tuple[float, float],
) -> dict[str, Any]:
    return {
        "session_id": session_id,
        "protocol_id": protocol_id,
        "backend": backend,
        "model": model,
        "fps": fps,
        "frame_count": raw_frame_count,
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
            "primary_metric_label": primary_label,
            "left_label": left_label,
            "right_label": right_label,
            "left_peak_rom_deg": 0.0,
            "right_peak_rom_deg": 0.0,
            "asymmetry_delta_deg": 0.0,
            "target_band_min_deg": band[0],
            "target_band_max_deg": band[1],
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


def analyze_shoulder_abduction(
    session_id: str,
    raw_frames: Sequence[dict[str, Any]],
    fps: int,
    duration_sec: float,
    backend: str,
    model: str,
) -> dict[str, Any]:
    """Build PoseTelemetry dict for shoulder_abduction with <0.65 confidence refusal."""
    confidences = [float(f.get("conf", 0.0)) for f in raw_frames]
    mean_conf = round(float(np.mean(confidences)), 3) if confidences else 0.0
    usable_count = sum(1 for c in confidences if c >= MIN_CONFIDENCE)
    usable_ratio = round(usable_count / len(confidences), 3) if confidences else 0.0
    if not raw_frames or mean_conf < MIN_CONFIDENCE or usable_ratio < 0.5:
        return _low_confidence_telemetry(
            session_id, "shoulder_abduction", len(raw_frames), fps, duration_sec, backend, model,
            mean_conf, usable_ratio, "Peak shoulder abduction", "Left peak ROM", "Right peak ROM",
            SHOULDER_TARGET_BAND,
        )

    timestamps: list[float] = []
    left_raw: list[float] = []
    right_raw: list[float] = []
    trunk_raw: list[float] = []
    for frame in raw_frames:
        lm3 = frame["landmarks_3d"]
        timestamps.append(round(float(frame["t"]), 3))
        left_raw.append(
            shoulder_abduction_deg(lm3["left_elbow"], lm3["left_shoulder"], lm3["mid_hip"], lm3["mid_shoulder"])
        )
        right_raw.append(
            shoulder_abduction_deg(lm3["right_elbow"], lm3["right_shoulder"], lm3["mid_hip"], lm3["mid_shoulder"])
        )
        trunk_raw.append(trunk_lean_deg(lm3["mid_shoulder"], lm3["mid_hip"]))

    left_smooth = smooth_series(left_raw)
    right_smooth = smooth_series(right_raw)
    trunk_smooth = smooth_series(trunk_raw)
    avg_curve = [(l + r) * 0.5 for l, r in zip(left_smooth, right_smooth)]
    rep_peaks = detect_rep_peaks(avg_curve, timestamps, min_peak_deg=60.0, min_prominence_deg=20.0)

    left_peak = round(max(left_smooth), 1)
    right_peak = round(max(right_smooth), 1)
    asymmetry_delta = round(abs(left_peak - right_peak), 1)
    max_lean = round(max(trunk_smooth), 1)
    lean_idx = int(np.argmax(np.asarray(trunk_smooth, dtype=float)))

    flagged_events: list[dict[str, Any]] = []
    if max_lean > TRUNK_LEAN_WARN_DEG:
        flagged_events.append(
            {
                "timestamp_sec": round(timestamps[lean_idx], 2),
                "code": "trunk_lean_compensation",
                "label": "Trunk lean compensation",
                "severity": "caution",
                "measured_value": max_lean,
                "unit": "deg tilt",
                "keyframe_id": None,
            }
        )
    if asymmetry_delta > SHOULDER_ASYMMETRY_WARN_DEG:
        asym_idx = int(
            np.argmax(np.abs(np.asarray(left_smooth, dtype=float) - np.asarray(right_smooth, dtype=float)))
        )
        flagged_events.append(
            {
                "timestamp_sec": round(timestamps[asym_idx], 2),
                "code": "asymmetry_shoulder_abduction",
                "label": "Left/right abduction asymmetry",
                "severity": "caution",
                "measured_value": asymmetry_delta,
                "unit": "deg delta",
                "keyframe_id": None,
            }
        )

    flagged_events.sort(key=lambda ev: float(ev["timestamp_sec"]))
    keyframe_specs = select_clinical_keyframe_specs(duration_sec, rep_peaks, flagged_events)
    for ev in flagged_events:
        if keyframe_specs:
            ev["keyframe_id"] = min(
                keyframe_specs,
                key=lambda kf: abs(float(kf["timestamp_sec"]) - float(ev["timestamp_sec"])),
            )["id"]

    pose_frames = [
        {
            "t": timestamps[i],
            "conf": round(float(frame.get("conf", 0.0)), 2),
            "angles_deg": {
                "left_shoulder": round(left_smooth[i], 1),
                "right_shoulder": round(right_smooth[i], 1),
                "trunk_lean": round(trunk_smooth[i], 1),
            },
            "landmarks_2d": frame["landmarks_2d"],
        }
        for i, frame in enumerate(raw_frames)
    ]
    return {
        "session_id": session_id,
        "protocol_id": "shoulder_abduction",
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
            "primary_metric_label": "Peak shoulder abduction",
            "left_label": "Left peak ROM",
            "right_label": "Right peak ROM",
            "left_peak_rom_deg": left_peak,
            "right_peak_rom_deg": right_peak,
            "asymmetry_delta_deg": asymmetry_delta,
            "target_band_min_deg": SHOULDER_TARGET_BAND[0],
            "target_band_max_deg": SHOULDER_TARGET_BAND[1],
            "max_deviation_value": max_lean,
            "max_deviation_label": "Contralateral trunk lean (deg)",
            "rep_count": len(rep_peaks),
            "rep_peaks_sec": rep_peaks,
        },
        "flagged_events": flagged_events,
        "keyframes": keyframe_specs,
        "frames": pose_frames,
    }


def analyze_sit_to_stand_5x(
    session_id: str,
    raw_frames: Sequence[dict[str, Any]],
    fps: int,
    duration_sec: float,
    backend: str,
    model: str,
) -> dict[str, Any]:
    """Build PoseTelemetry dict for sit_to_stand_5x (CDC STEADI <12s fall-risk screen)."""
    confidences = [float(f.get("conf", 0.0)) for f in raw_frames]
    mean_conf = round(float(np.mean(confidences)), 3) if confidences else 0.0
    usable_count = sum(1 for c in confidences if c >= MIN_CONFIDENCE)
    usable_ratio = round(usable_count / len(confidences), 3) if confidences else 0.0
    if not raw_frames or mean_conf < MIN_CONFIDENCE or usable_ratio < 0.5:
        return _low_confidence_telemetry(
            session_id, "sit_to_stand_5x", len(raw_frames), fps, duration_sec, backend, model,
            mean_conf, usable_ratio, "5-rep chair-rise flexion", "Left peak ROM", "Right peak ROM",
            (0.0, 100.0),
        )

    timestamps: list[float] = []
    left_raw: list[float] = []
    right_raw: list[float] = []
    trunk_raw: list[float] = []
    for frame in raw_frames:
        lm3 = frame["landmarks_3d"]
        timestamps.append(round(float(frame["t"]), 3))
        left_raw.append(knee_flexion_deg(lm3["left_hip"], lm3["left_knee"], lm3["left_ankle"]))
        right_raw.append(knee_flexion_deg(lm3["right_hip"], lm3["right_knee"], lm3["right_ankle"]))
        trunk_raw.append(trunk_lean_deg(lm3["mid_shoulder"], lm3["mid_hip"]))

    left_smooth = smooth_series(left_raw)
    right_smooth = smooth_series(right_raw)
    trunk_smooth = smooth_series(trunk_raw)
    avg_curve = [(l + r) * 0.5 for l, r in zip(left_smooth, right_smooth)]

    # Standing peaks appear as flexion minima (< 25 deg); invert curve to detect standing completions
    inv_curve = [max(0.0, 120.0 - v) for v in avg_curve]
    rep_peaks = detect_rep_peaks(inv_curve, timestamps, min_peak_deg=70.0, min_prominence_deg=20.0, min_distance_sec=1.0)
    elapsed_sec = round(duration_sec, 1)

    left_peak = round(max(left_smooth), 1)
    right_peak = round(max(right_smooth), 1)
    asymmetry_delta = round(abs(left_peak - right_peak), 1)

    flagged_events: list[dict[str, Any]] = []
    if elapsed_sec >= STS_FALL_RISK_SEC:
        flagged_events.append(
            {
                "timestamp_sec": round(timestamps[-1], 2),
                "code": "elevated_fall_risk_sts",
                "label": "Elevated 5x sit-to-stand time (>=12s)",
                "severity": "caution",
                "measured_value": elapsed_sec,
                "unit": "sec",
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
                "code": "asymmetry_sts_extension",
                "label": "Asymmetric chair-rise depth",
                "severity": "caution",
                "measured_value": asymmetry_delta,
                "unit": "deg delta",
                "keyframe_id": None,
            }
        )

    flagged_events.sort(key=lambda ev: float(ev["timestamp_sec"]))
    keyframe_specs = select_clinical_keyframe_specs(duration_sec, rep_peaks, flagged_events)
    for ev in flagged_events:
        if keyframe_specs:
            ev["keyframe_id"] = min(
                keyframe_specs,
                key=lambda kf: abs(float(kf["timestamp_sec"]) - float(ev["timestamp_sec"])),
            )["id"]

    pose_frames = [
        {
            "t": timestamps[i],
            "conf": round(float(frame.get("conf", 0.0)), 2),
            "angles_deg": {
                "left_knee": round(left_smooth[i], 1),
                "right_knee": round(right_smooth[i], 1),
                "trunk_lean": round(trunk_smooth[i], 1),
            },
            "landmarks_2d": frame["landmarks_2d"],
        }
        for i, frame in enumerate(raw_frames)
    ]
    return {
        "session_id": session_id,
        "protocol_id": "sit_to_stand_5x",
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
            "primary_metric_label": "5x Sit-to-Stand knee flexion",
            "left_label": "Left peak flexion",
            "right_label": "Right peak flexion",
            "left_peak_rom_deg": left_peak,
            "right_peak_rom_deg": right_peak,
            "asymmetry_delta_deg": asymmetry_delta,
            "target_band_min_deg": 0.0,
            "target_band_max_deg": 100.0,
            "max_deviation_value": elapsed_sec,
            "max_deviation_label": "Total elapsed time (s · <12s target)",
            "rep_count": len(rep_peaks),
            "rep_peaks_sec": rep_peaks,
        },
        "flagged_events": flagged_events,
        "keyframes": keyframe_specs,
        "frames": pose_frames,
    }


def analyze_balance_hold(
    session_id: str,
    raw_frames: Sequence[dict[str, Any]],
    fps: int,
    duration_sec: float,
    backend: str,
    model: str,
) -> dict[str, Any]:
    """Build PoseTelemetry dict for single-leg / tandem balance hold."""
    confidences = [float(f.get("conf", 0.0)) for f in raw_frames]
    mean_conf = round(float(np.mean(confidences)), 3) if confidences else 0.0
    usable_count = sum(1 for c in confidences if c >= MIN_CONFIDENCE)
    usable_ratio = round(usable_count / len(confidences), 3) if confidences else 0.0
    if not raw_frames or mean_conf < MIN_CONFIDENCE or usable_ratio < 0.5:
        return _low_confidence_telemetry(
            session_id, "balance_hold", len(raw_frames), fps, duration_sec, backend, model,
            mean_conf, usable_ratio, "Pelvic tilt & lateral sway", "Peak pelvic tilt", "Steady hold (s)",
            (0.0, 5.0),
        )

    timestamps: list[float] = []
    pelvic_raw: list[float] = []
    mid_hip_xs: list[float] = []
    hip_widths: list[float] = []
    for frame in raw_frames:
        lm3 = frame["landmarks_3d"]
        timestamps.append(round(float(frame["t"]), 3))
        pelvic_raw.append(pelvic_drop_deg(lm3["left_hip"], lm3["right_hip"]))
        mid_hip_xs.append(float(lm3["mid_hip"][0]))
        hip_vec = np.asarray(lm3["right_hip"], dtype=float) - np.asarray(lm3["left_hip"], dtype=float)
        hip_widths.append(float(np.linalg.norm(hip_vec)))

    pelvic_smooth = smooth_series(pelvic_raw)
    sway_total = com_sway_pct(mid_hip_xs, hip_widths)
    mean_x = float(np.mean(np.asarray(mid_hip_xs, dtype=float)))
    mean_w = max(float(np.mean(np.asarray(hip_widths, dtype=float))), 1e-6)
    sway_series = [round((abs(x - mean_x) / mean_w) * 100.0, 1) for x in mid_hip_xs]

    peak_drop = round(max(pelvic_smooth), 1)
    drop_idx = int(np.argmax(np.asarray(pelvic_smooth, dtype=float)))
    dt = float(np.median(np.diff(np.asarray(timestamps, dtype=float)))) if len(timestamps) > 1 else 1.0 / max(1, fps)
    steady_frames = sum(1 for deg in pelvic_smooth if deg <= 8.0)
    steady_hold_sec = round(min(duration_sec, steady_frames * dt), 1)

    flagged_events: list[dict[str, Any]] = []
    if peak_drop > BALANCE_PELVIC_DROP_WARN_DEG:
        flagged_events.append(
            {
                "timestamp_sec": round(timestamps[drop_idx], 2),
                "code": "pelvic_drop_excess",
                "label": "Contralateral pelvic drop",
                "severity": "caution",
                "measured_value": peak_drop,
                "unit": "deg tilt",
                "keyframe_id": None,
            }
        )
    if sway_total > BALANCE_SWAY_WARN_PCT:
        sway_idx = int(np.argmax(np.asarray(sway_series, dtype=float)))
        flagged_events.append(
            {
                "timestamp_sec": round(timestamps[sway_idx], 2),
                "code": "elevated_lateral_sway",
                "label": "Elevated lateral CoM sway",
                "severity": "caution",
                "measured_value": sway_total,
                "unit": "% hip width",
                "keyframe_id": None,
            }
        )

    flagged_events.sort(key=lambda ev: float(ev["timestamp_sec"]))
    keyframe_specs = select_clinical_keyframe_specs(duration_sec, [round(duration_sec * 0.5, 2)], flagged_events)
    for ev in flagged_events:
        if keyframe_specs:
            ev["keyframe_id"] = min(
                keyframe_specs,
                key=lambda kf: abs(float(kf["timestamp_sec"]) - float(ev["timestamp_sec"])),
            )["id"]

    pose_frames = [
        {
            "t": timestamps[i],
            "conf": round(float(frame.get("conf", 0.0)), 2),
            "angles_deg": {
                "pelvic_drop": round(max(0.0, pelvic_smooth[i]), 1),
                "lateral_sway": sway_series[i],
            },
            "landmarks_2d": frame["landmarks_2d"],
        }
        for i, frame in enumerate(raw_frames)
    ]
    return {
        "session_id": session_id,
        "protocol_id": "balance_hold",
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
            "primary_metric_label": "Pelvic tilt & lateral sway",
            "left_label": "Peak pelvic tilt",
            "right_label": "Steady hold (s)",
            "left_peak_rom_deg": peak_drop,
            "right_peak_rom_deg": steady_hold_sec,
            "asymmetry_delta_deg": peak_drop,
            "target_band_min_deg": 0.0,
            "target_band_max_deg": BALANCE_PELVIC_DROP_WARN_DEG,
            "max_deviation_value": sway_total,
            "max_deviation_label": "Lateral CoM sway std (% hip width)",
            "rep_count": 1,
            "rep_peaks_sec": [round(timestamps[drop_idx], 2)],
        },
        "flagged_events": flagged_events,
        "keyframes": keyframe_specs,
        "frames": pose_frames,
    }


def analyze_protocol(
    protocol_id: str,
    session_id: str,
    raw_frames: Sequence[dict[str, Any]],
    fps: int,
    duration_sec: float,
    backend: str,
    model: str,
) -> dict[str, Any]:
    """Dispatch kinematics analyzer for any of the 4 supported clinical protocols."""
    if protocol_id == "shoulder_abduction":
        return analyze_shoulder_abduction(session_id, raw_frames, fps, duration_sec, backend, model)
    if protocol_id == "sit_to_stand_5x":
        return analyze_sit_to_stand_5x(session_id, raw_frames, fps, duration_sec, backend, model)
    if protocol_id == "balance_hold":
        return analyze_balance_hold(session_id, raw_frames, fps, duration_sec, backend, model)
    return analyze_knee_mini_squat(session_id, raw_frames, fps, duration_sec, backend, model)
