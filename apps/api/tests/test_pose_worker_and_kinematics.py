from __future__ import annotations

import json
import math
import subprocess
import sys
from pathlib import Path

from PIL import Image

WORKER_DIR = Path(__file__).resolve().parents[3] / "workers" / "pose-gpu"
if str(WORKER_DIR) not in sys.path:
    sys.path.insert(0, str(WORKER_DIR))

from kinematics import (
    analyze_knee_mini_squat,
    detect_rep_peaks,
    frontal_valgus_proxy_pct,
    knee_flexion_deg,
    smooth_series,
)
from media import probe_video
from run_worker import execute_worker


def test_knee_flexion_vector_math() -> None:
    # Straight leg (hip above knee above ankle) -> 0 deg flexion
    assert knee_flexion_deg([0.0, 0.84, 0.0], [0.0, 0.42, 0.0], [0.0, 0.0, 0.0]) == 0.0
    # 90 deg right angle bend
    assert knee_flexion_deg([0.0, 0.42, 0.42], [0.0, 0.42, 0.0], [0.0, 0.0, 0.0]) == 90.0
    # 60 deg bend (120 deg internal angle)
    hip = [0.0, 0.42 + 0.42 * math.cos(math.radians(60)), 0.42 * math.sin(math.radians(60))]
    assert abs(knee_flexion_deg(hip, [0.0, 0.42, 0.0], [0.0, 0.0, 0.0]) - 60.0) < 0.2


def test_frontal_valgus_proxy_normalization() -> None:
    l_hip = [-0.14, 0.84, 0.0]
    r_hip = [0.14, 0.84, 0.0]
    # Aligned right knee -> 0%
    assert (
        frontal_valgus_proxy_pct(r_hip, [0.14, 0.42, 0.0], [0.14, 0.0, 0.0], l_hip, r_hip, "right")
        == 0.0
    )
    # Right knee collapsed inward by 0.028m (10% of 0.28m hip width) -> +10%
    assert (
        frontal_valgus_proxy_pct(
            r_hip, [0.112, 0.42, 0.0], [0.14, 0.0, 0.0], l_hip, r_hip, "right"
        )
        == 10.0
    )
    # Left knee collapsed inward by 0.028m -> +10%
    assert (
        frontal_valgus_proxy_pct(
            l_hip, [-0.112, 0.42, 0.0], [-0.14, 0.0, 0.0], l_hip, r_hip, "left"
        )
        == 10.0
    )


def test_savgol_smoothing_and_rep_peaks() -> None:
    fps = 5
    duration = 18.0
    timestamps = [round(i / fps, 2) for i in range(int(duration * fps))]
    centers = [3.0, 9.0, 15.0]
    clean = []
    noisy = []
    for idx, t in enumerate(timestamps):
        depth = max(math.exp(-((t - c) ** 2) / (2 * 1.1 ** 2)) for c in centers)
        val = 8.0 + depth * 82.0
        clean.append(val)
        noisy.append(val + (5.0 if idx % 2 == 0 else -5.0))

    smoothed = smooth_series(noisy)
    raw_err = sum(abs(a - b) for a, b in zip(noisy, clean)) / len(clean)
    smooth_err = sum(abs(a - b) for a, b in zip(smoothed, clean)) / len(clean)
    assert smooth_err < raw_err * 0.6

    peaks = detect_rep_peaks(smoothed, timestamps)
    assert len(peaks) == 3
    for detected, expected in zip(peaks, centers):
        assert abs(detected - expected) <= 0.4


def test_confidence_below_065_refuses_angles() -> None:
    low_conf_frames = [
        {
            "t": i * 0.2,
            "conf": 0.52,
            "landmarks_3d": {
                "left_shoulder": [-0.18, 1.3, 0.0],
                "right_shoulder": [0.18, 1.3, 0.0],
                "mid_shoulder": [0.0, 1.3, 0.0],
                "mid_hip": [0.0, 0.84, 0.0],
                "left_hip": [-0.14, 0.84, 0.0],
                "right_hip": [0.14, 0.84, 0.0],
                "left_knee": [-0.14, 0.42, 0.1],
                "right_knee": [0.11, 0.42, 0.1],
                "left_ankle": [-0.14, 0.0, 0.0],
                "right_ankle": [0.14, 0.0, 0.0],
            },
            "landmarks_2d": {},
        }
        for i in range(15)
    ]
    telemetry = analyze_knee_mini_squat(
        session_id="s_lowconf12345",
        raw_frames=low_conf_frames,
        fps=5,
        duration_sec=3.0,
        backend="local_cpu",
        model="rtmpose3d-body",
    )
    assert telemetry["quality"]["framing_ok"] is False
    assert telemetry["quality"]["mean_confidence"] < 0.65
    assert telemetry["quality"]["estimated_error_deg"] == 4.0
    assert telemetry["frames"] == []
    assert telemetry["metrics"]["rep_count"] == 0
    assert telemetry["flagged_events"][0]["code"] == "low_confidence_retake"
    assert any("0.65" in w for w in telemetry["quality"]["warnings"])


def test_execute_worker_transcodes_mov_extracts_keyframes_and_skeleton_mp4(
    tmp_path: Path,
) -> None:
    session_id = "s_workerMov12345"
    session_dir = tmp_path / "sessions" / session_id
    session_dir.mkdir(parents=True)
    input_mov = session_dir / "input.mov"

    # Generate a 4s bright synthetic .mov input clip via ffmpeg
    gen = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=duration=4:size=1280x720:rate=15",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            str(input_mov),
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    assert gen.returncode == 0, gen.stderr

    progress_events: list[dict] = []
    telemetry = execute_worker(
        session_id=session_id,
        protocol_id="knee_mini_squat",
        data_root=tmp_path,
        backend="local_cpu",
        sample_fps=5,
        render_skeleton=True,
        on_progress=progress_events.append,
    )

    # Playback normalization check
    playback = session_dir / "playback.mp4"
    assert playback.exists()
    pb_info = probe_video(playback)
    assert pb_info["codec_name"] == "h264"
    assert pb_info["pix_fmt"] == "yuv420p"

    # Keyframes check (6..10 resized <= 1024px)
    keyframes = telemetry["keyframes"]
    assert 6 <= len(keyframes) <= 10
    for kf in keyframes:
        kf_path = session_dir / "keyframes" / f"{kf['id']}.jpg"
        assert kf_path.exists()
        with Image.open(kf_path) as im:
            assert max(im.size) <= 1024

    # Skeleton-only MP4 check
    skeleton = session_dir / "skeleton.mp4"
    assert skeleton.exists()
    sk_info = probe_video(skeleton)
    assert sk_info["codec_name"] == "h264"
    assert sk_info["pix_fmt"] == "yuv420p"

    # Persisted telemetry & status check
    assert (session_dir / "telemetry.json").exists()
    assert json.loads((session_dir / "status.json").read_text(encoding="utf-8"))["status"] == "succeeded"
    assert telemetry["quality"]["framing_ok"] is True
    assert telemetry["quality"]["estimated_error_deg"] == 4.0
    assert len(progress_events) >= 4
