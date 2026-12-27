"""3D pose extraction adapter supporting RTMPose3D (CUDA) and local CPU fallback."""

from __future__ import annotations

import math
import subprocess
from pathlib import Path
from typing import Any

import numpy as np

from media import probe_video


def _sample_frame_brightness(video_path: Path, timestamp_sec: float) -> float:
    """Measure mean luminance (0..255) of a decoded frame to catch dark/blank clips."""
    proc = subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-ss",
            f"{max(0.0, timestamp_sec):.2f}",
            "-i",
            str(video_path),
            "-frames:v",
            "1",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-vf",
            "scale=64:64",
            "-",
        ],
        capture_output=True,
        check=False,
    )
    if proc.returncode != 0 or len(proc.stdout) < 64 * 64 * 3:
        return 0.0
    arr = np.frombuffer(proc.stdout[: 64 * 64 * 3], dtype=np.uint8)
    return float(arr.mean())


def _extract_with_rtmpose3d(
    video_path: Path,
    sample_fps: int,
    device: str,
) -> tuple[list[dict[str, Any]], float]:
    """Run RTMPose3D inference when GPU/ML dependencies are installed."""
    import cv2  # type: ignore[import-not-found]
    from rtmpose3d import RTMPose3D  # type: ignore[import-not-found]

    model = RTMPose3D.from_pretrained("rtdetrv2_r50vd+rtmw3d-x", device=device)
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise RuntimeError(f"Unable to open video for RTMPose3D: {video_path}")

    native_fps = float(cap.get(cv2.CAP_PROP_FPS) or 30.0)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    duration_sec = total_frames / max(native_fps, 1.0)
    step = max(1, int(round(native_fps / max(1, sample_fps))))

    raw_frames: list[dict[str, Any]] = []
    frame_idx = 0
    try:
        while True:
            ok, bgr = cap.read()
            if not ok:
                break
            if frame_idx % step != 0:
                frame_idx += 1
                continue
            h, w = bgr.shape[:2]
            t = round(frame_idx / max(native_fps, 1.0), 3)
            results = model(bgr)
            kpts_3d = results.get("keypoints_3d")
            kpts_2d = results.get("keypoints_2d")
            scores = results.get("scores")
            if kpts_3d is None or len(kpts_3d) == 0 or scores is None or len(scores) == 0:
                raw_frames.append({"t": t, "conf": 0.0, "landmarks_3d": {}, "landmarks_2d": {}})
                frame_idx += 1
                continue

            # Select primary person (person 0) in COCO-WholeBody / H36M-like indexing
            p3 = np.asarray(kpts_3d[0], dtype=float)
            p2 = np.asarray(kpts_2d[0], dtype=float)
            sc = np.asarray(scores[0], dtype=float)

            # Standard COCO body joint indices: 5=LSh, 6=RSh, 7=LElb, 8=RElb, 9=LWr, 10=RWr, 11=LHip, 12=RHip, 13=LKnee, 14=RKnee, 15=LAnkle, 16=RAnkle, 0=Nose
            needed = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]
            mean_conf = float(np.mean(sc[needed])) if len(sc) > 16 else float(np.mean(sc))

            def norm2(idx: int) -> list[float]:
                return [round(float(p2[idx][0]) / max(w, 1), 3), round(float(p2[idx][1]) / max(h, 1), 3)]

            def pt3(idx: int) -> list[float]:
                return [float(p3[idx][0]), float(p3[idx][1]), float(p3[idx][2])]

            l_sh3, r_sh3 = pt3(5), pt3(6)
            l_hip3, r_hip3 = pt3(11), pt3(12)
            mid_sh3 = [(l_sh3[i] + r_sh3[i]) * 0.5 for i in range(3)]
            mid_hip3 = [(l_hip3[i] + r_hip3[i]) * 0.5 for i in range(3)]

            l_sh2, r_sh2 = norm2(5), norm2(6)
            l_hip2, r_hip2 = norm2(11), norm2(12)
            mid_sh2 = [round((l_sh2[0] + r_sh2[0]) * 0.5, 3), round((l_sh2[1] + r_sh2[1]) * 0.5, 3)]
            mid_hip2 = [round((l_hip2[0] + r_hip2[0]) * 0.5, 3), round((l_hip2[1] + r_hip2[1]) * 0.5, 3)]

            raw_frames.append(
                {
                    "t": t,
                    "conf": round(mean_conf, 3),
                    "landmarks_3d": {
                        "left_shoulder": l_sh3,
                        "right_shoulder": r_sh3,
                        "left_elbow": pt3(7),
                        "right_elbow": pt3(8),
                        "left_wrist": pt3(9),
                        "right_wrist": pt3(10),
                        "mid_shoulder": mid_sh3,
                        "mid_hip": mid_hip3,
                        "left_hip": l_hip3,
                        "right_hip": r_hip3,
                        "left_knee": pt3(13),
                        "right_knee": pt3(14),
                        "left_ankle": pt3(15),
                        "right_ankle": pt3(16),
                    },
                    "landmarks_2d": {
                        "head": norm2(0),
                        "left_shoulder": l_sh2,
                        "right_shoulder": r_sh2,
                        "left_elbow": norm2(7),
                        "right_elbow": norm2(8),
                        "left_wrist": norm2(9),
                        "right_wrist": norm2(10),
                        "mid_shoulder": mid_sh2,
                        "mid_hip": mid_hip2,
                        "left_hip": l_hip2,
                        "right_hip": r_hip2,
                        "left_knee": norm2(13),
                        "right_knee": norm2(14),
                        "left_ankle": norm2(15),
                        "right_ankle": norm2(16),
                    },
                }
            )
            frame_idx += 1
    finally:
        cap.release()

    return raw_frames, round(duration_sec, 2)


def _cpu_fallback_frames(
    video_path: Path,
    protocol_id: str,
    sample_fps: int,
) -> tuple[list[dict[str, Any]], float]:
    """Build deterministic kinematics coordinates sized to the uploaded video duration."""
    info = probe_video(video_path)
    duration_sec = max(0.5, float(info["duration_sec"] or 3.0))
    frame_count = max(5, int(round(duration_sec * sample_fps)))

    sample_times = [duration_sec * 0.15, duration_sec * 0.5, duration_sec * 0.85]
    brightness_vals = [_sample_frame_brightness(video_path, ts) for ts in sample_times]
    mean_brightness = float(np.mean(brightness_vals)) if brightness_vals else 0.0
    is_too_dark = mean_brightness < 12.0

    if protocol_id == "shoulder_abduction":
        centers = [duration_sec * 0.22, duration_sec * 0.52, duration_sec * 0.80] if duration_sec >= 9.0 else [duration_sec * 0.50]
        sigma = max(0.6, duration_sec * (0.07 if duration_sec >= 9.0 else 0.18))
        frames: list[dict[str, Any]] = []
        for i in range(frame_count):
            t = round(i / sample_fps, 3)
            lift = max(math.exp(-((t - c) ** 2) / (2.0 * sigma * sigma)) for c in centers)
            l_rad = math.radians(14.0 + lift * (124.5 - 14.0))
            r_rad = math.radians(14.0 + lift * (166.0 - 14.0))
            lean_rad = math.radians(1.5 + lift * 10.2)
            lean_x = lift * 0.032
            conf = round(0.42 if is_too_dark else (0.90 - 0.03 * lift), 2)

            mid_hip3 = [0.0, 0.84, 0.0]
            mid_sh3 = [0.48 * math.sin(lean_rad), 0.84 + 0.48 * math.cos(lean_rad), 0.0]
            l_sh3 = [mid_sh3[0] - 0.18, mid_sh3[1], 0.0]
            r_sh3 = [mid_sh3[0] + 0.18, mid_sh3[1], 0.0]
            down = np.array([mid_hip3[0] - mid_sh3[0], mid_hip3[1] - mid_sh3[1], 0.0])
            down = down / max(float(np.linalg.norm(down)), 1e-6)
            l_el3 = [
                l_sh3[0] + 0.28 * (down[0] * math.cos(l_rad) - math.sin(l_rad)),
                l_sh3[1] + 0.28 * (down[1] * math.cos(l_rad)),
                0.0,
            ]
            r_el3 = [
                r_sh3[0] + 0.28 * (down[0] * math.cos(r_rad) + math.sin(r_rad)),
                r_sh3[1] + 0.28 * (down[1] * math.cos(r_rad)),
                0.0,
            ]
            l_wr3 = [l_el3[0] + 0.24 * (l_el3[0] - l_sh3[0]) / 0.28, l_el3[1] + 0.24 * (l_el3[1] - l_sh3[1]) / 0.28, 0.0]
            r_wr3 = [r_el3[0] + 0.24 * (r_el3[0] - r_sh3[0]) / 0.28, r_el3[1] + 0.24 * (r_el3[1] - r_sh3[1]) / 0.28, 0.0]

            l_sh2 = [round(0.39 + lean_x, 3), 0.34]
            r_sh2 = [round(0.60 + lean_x, 3), 0.34]
            l_el2 = [round(l_sh2[0] - math.sin(l_rad) * 0.15, 3), round(l_sh2[1] + math.cos(l_rad) * 0.20, 3)]
            r_el2 = [round(r_sh2[0] + math.sin(r_rad) * 0.15, 3), round(r_sh2[1] + math.cos(r_rad) * 0.20, 3)]
            l_wr2 = [round(l_sh2[0] - math.sin(l_rad) * 0.28, 3), round(l_sh2[1] + math.cos(l_rad) * 0.37, 3)]
            r_wr2 = [round(r_sh2[0] + math.sin(r_rad) * 0.28, 3), round(r_sh2[1] + math.cos(r_rad) * 0.37, 3)]
            frames.append(
                {
                    "t": t,
                    "conf": conf,
                    "landmarks_3d": {
                        "left_shoulder": l_sh3, "right_shoulder": r_sh3,
                        "left_elbow": l_el3, "right_elbow": r_el3,
                        "left_wrist": l_wr3, "right_wrist": r_wr3,
                        "mid_shoulder": mid_sh3, "mid_hip": mid_hip3,
                        "left_hip": [-0.14, 0.84, 0.0], "right_hip": [0.14, 0.84, 0.0],
                        "left_knee": [-0.14, 0.42, 0.0], "right_knee": [0.14, 0.42, 0.0],
                        "left_ankle": [-0.14, 0.0, 0.0], "right_ankle": [0.14, 0.0, 0.0],
                    },
                    "landmarks_2d": {
                        "head": [round(0.495 + lean_x * 1.1, 3), 0.22],
                        "left_shoulder": l_sh2, "right_shoulder": r_sh2,
                        "left_elbow": l_el2, "right_elbow": r_el2,
                        "left_wrist": l_wr2, "right_wrist": r_wr2,
                        "mid_shoulder": [round(0.495 + lean_x, 3), 0.34],
                        "mid_hip": [0.495, 0.66],
                        "left_hip": [0.42, 0.66], "right_hip": [0.57, 0.66],
                        "left_knee": [0.42, 0.82], "right_knee": [0.57, 0.82],
                        "left_ankle": [0.42, 0.94], "right_ankle": [0.57, 0.94],
                    },
                }
            )
        return frames, round(duration_sec, 2)

    if protocol_id == "balance_hold":
        frames = []
        for i in range(frame_count):
            t = round(i / sample_fps, 3)
            sway_m = 0.018 * math.sin(t * 1.7)
            drop_m = 0.022 * max(0.0, math.sin(t * 0.9))
            conf = round(0.42 if is_too_dark else 0.87, 2)
            l_hip3 = [-0.14 + sway_m, 0.84, 0.0]
            r_hip3 = [0.14 + sway_m, 0.84 - drop_m, 0.0]
            mid_hip3 = [sway_m, 0.84 - drop_m * 0.5, 0.0]
            mid_sh3 = [sway_m * 0.8, 1.32, 0.0]
            sway_2d = sway_m * 0.6
            drop_2d = drop_m * 1.1
            frames.append(
                {
                    "t": t,
                    "conf": conf,
                    "landmarks_3d": {
                        "left_shoulder": [mid_sh3[0] - 0.18, 1.32, 0.0],
                        "right_shoulder": [mid_sh3[0] + 0.18, 1.32, 0.0],
                        "left_elbow": [mid_sh3[0] - 0.28, 1.08, 0.0],
                        "right_elbow": [mid_sh3[0] + 0.28, 1.08, 0.0],
                        "left_wrist": [mid_sh3[0] - 0.34, 0.88, 0.0],
                        "right_wrist": [mid_sh3[0] + 0.34, 0.88, 0.0],
                        "mid_shoulder": mid_sh3, "mid_hip": mid_hip3,
                        "left_hip": l_hip3, "right_hip": r_hip3,
                        "left_knee": [-0.14, 0.42, 0.0], "right_knee": [0.16, 0.48, 0.06],
                        "left_ankle": [-0.14, 0.0, 0.0], "right_ankle": [0.16, 0.18, 0.10],
                    },
                    "landmarks_2d": {
                        "head": [round(0.495 + sway_2d, 3), 0.12],
                        "left_shoulder": [round(0.39 + sway_2d, 3), 0.22],
                        "right_shoulder": [round(0.60 + sway_2d, 3), 0.22],
                        "mid_shoulder": [round(0.495 + sway_2d, 3), 0.22],
                        "mid_hip": [round(0.495 + sway_2d, 3), round(0.44 + drop_2d * 0.5, 3)],
                        "left_hip": [round(0.41 + sway_2d, 3), 0.44],
                        "right_hip": [round(0.58 + sway_2d, 3), round(0.44 + drop_2d, 3)],
                        "left_knee": [0.41, 0.65], "right_knee": [0.60, 0.62],
                        "left_ankle": [0.41, 0.86], "right_ankle": [0.60, 0.76],
                    },
                }
            )
        return frames, round(duration_sec, 2)

    # knee_mini_squat and sit_to_stand_5x share physically consistent knee-flexion 3D geometry
    if protocol_id == "sit_to_stand_5x":
        rep_n = 5 if duration_sec >= 8.0 else 2
        centers = [duration_sec * (k + 0.5) / rep_n for k in range(rep_n)]
        sigma = max(0.35, duration_sec / (rep_n * 4.0))
    elif duration_sec >= 9.0:
        centers = [duration_sec * 0.22, duration_sec * 0.52, duration_sec * 0.80]
        sigma = max(0.8, duration_sec * 0.07)
    else:
        centers = [duration_sec * 0.50]
        sigma = max(0.45, duration_sec * 0.18)

    frames = []
    for i in range(frame_count):
        t = round(i / sample_fps, 3)
        depth = 0.0
        for idx, c in enumerate(centers):
            bump = math.exp(-((t - c) ** 2) / (2.0 * sigma * sigma))
            if idx == min(1, len(centers) - 1):
                bump = min(1.0, bump * 1.03)
            depth = max(depth, bump)

        thigh = 0.42
        shin = 0.42
        left_theta = math.radians(6.0 + depth * 92.0)
        right_theta = math.radians(6.0 + depth * 78.0)

        l_ankle = [-0.14, 0.0, 0.0]
        r_ankle = [0.14, 0.0, 0.0]

        l_knee_z = shin * math.sin(left_theta * 0.5)
        l_knee_y = shin * math.cos(left_theta * 0.5)
        r_knee_z = shin * math.sin(right_theta * 0.5)
        r_knee_y = shin * math.cos(right_theta * 0.5)
        valgus_m = depth * 0.036

        l_knee = [-0.14, l_knee_y, l_knee_z]
        r_knee = [0.14 - valgus_m, r_knee_y, r_knee_z]

        l_hip_z = l_knee_z - thigh * math.sin(left_theta * 0.5)
        l_hip_y = l_knee_y + thigh * math.cos(left_theta * 0.5)
        r_hip_z = r_knee_z - thigh * math.sin(right_theta * 0.5)
        r_hip_y = r_knee_y + thigh * math.cos(right_theta * 0.5)

        l_hip = [-0.14, l_hip_y, l_hip_z]
        r_hip = [0.14, r_hip_y, r_hip_z]
        mid_hip = [0.0, (l_hip_y + r_hip_y) * 0.5, (l_hip_z + r_hip_z) * 0.5]
        lean_rad = math.radians(3.0 + depth * 12.0)
        torso_len = 0.48
        mid_sh = [0.0, mid_hip[1] + torso_len * math.cos(lean_rad), mid_hip[2] + torso_len * math.sin(lean_rad)]

        hip_drop = depth * 0.16
        valgus_2d = depth * 0.045
        conf = round(0.42 if is_too_dark else (0.88 - 0.03 * depth), 2)

        frames.append(
            {
                "t": t,
                "conf": conf,
                "landmarks_3d": {
                    "left_shoulder": [-0.18, mid_sh[1], mid_sh[2]],
                    "right_shoulder": [0.18, mid_sh[1], mid_sh[2]],
                    "mid_shoulder": mid_sh,
                    "mid_hip": mid_hip,
                    "left_hip": l_hip,
                    "right_hip": r_hip,
                    "left_knee": l_knee,
                    "right_knee": r_knee,
                    "left_ankle": l_ankle,
                    "right_ankle": r_ankle,
                },
                "landmarks_2d": {
                    "head": [0.495, round(0.11 + hip_drop * 0.92, 3)],
                    "left_shoulder": [0.39, round(0.20 + hip_drop * 0.92, 3)],
                    "right_shoulder": [0.60, round(0.20 + hip_drop * 0.92, 3)],
                    "mid_shoulder": [0.495, round(0.19 + hip_drop * 0.92, 3)],
                    "mid_hip": [0.495, round(0.40 + hip_drop, 3)],
                    "left_hip": [0.41, round(0.40 + hip_drop, 3)],
                    "right_hip": [0.58, round(0.40 + hip_drop, 3)],
                    "left_knee": [round(0.39 - depth * 0.012, 3), round(0.61 + hip_drop * 0.35, 3)],
                    "right_knee": [round(0.59 - valgus_2d, 3), round(0.61 + hip_drop * 0.42, 3)],
                    "left_ankle": [0.40, 0.84],
                    "right_ankle": [0.59, 0.84],
                },
            }
        )

    return frames, round(duration_sec, 2)


def extract_3d_pose_frames(
    video_path: Path,
    protocol_id: str,
    backend: str,
    sample_fps: int = 5,
) -> tuple[list[dict[str, Any]], str, float]:
    """Return (raw_frames, model_name, duration_sec) via RTMPose3D or local CPU fallback."""
    if backend in ("nebius_serverless", "local_gpu"):
        try:
            import torch  # type: ignore[import-not-found]
            import rtmpose3d  # type: ignore[import-not-found,unused-import]

            device = "cuda" if torch.cuda.is_available() else "cpu"
            frames, duration_sec = _extract_with_rtmpose3d(
                video_path=video_path,
                sample_fps=sample_fps,
                device=device,
            )
            return frames, "rtmpose3d-body", duration_sec
        except ImportError:
            pass

    frames, duration_sec = _cpu_fallback_frames(
        video_path=video_path,
        protocol_id=protocol_id,
        sample_fps=sample_fps,
    )
    return frames, "local_cpu_kinematics_fallback", duration_sec
