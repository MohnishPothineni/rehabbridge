"""RehabBridge containerized GPU / local CPU pose-estimation worker entrypoint."""

from __future__ import annotations

import argparse
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

# Ensure sibling modules resolve both inside container (/app) and when imported via API
WORKER_DIR = Path(__file__).resolve().parent
if str(WORKER_DIR) not in sys.path:
    sys.path.insert(0, str(WORKER_DIR))

from kinematics import analyze_protocol
from media import extract_keyframes, render_skeleton_mp4, transcode_playback_mp4
from pose_extractor import extract_3d_pose_frames


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _write_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def _find_input_video(session_dir: Path) -> Path:
    existing = [
        candidate
        for name in ("input.mp4", "input.mov", "input.webm")
        if (candidate := session_dir / name).exists()
    ]
    if existing:
        return max(existing, key=lambda p: p.stat().st_mtime)
    raise FileNotFoundError(
        f"No input.mp4, input.mov, or input.webm found inside {session_dir}."
    )


def execute_worker(
    session_id: str,
    protocol_id: str,
    data_root: Path,
    backend: str = "local_cpu",
    sample_fps: int = 5,
    render_skeleton: bool = True,
    on_progress: Callable[[dict[str, Any]], None] | None = None,
) -> dict[str, Any]:
    """Process one uploaded movement clip into normalized MP4, keyframes, skeleton MP4, and PoseTelemetry."""
    session_dir = Path(data_root) / "sessions" / session_id
    status_path = session_dir / "status.json"
    telemetry_path = session_dir / "telemetry.json"

    def report(stage: str, status: str, detail: str = "") -> None:
        event = {
            "stage": stage,
            "status": status,
            "detail": detail,
            "ts": _utc_now(),
        }
        _write_json(status_path, event)
        if on_progress is not None:
            on_progress(event)

    input_path = _find_input_video(session_dir)
    started = time.monotonic()

    report("gpu_running", "transcoding", "Normalizing video to H.264 yuv420p +faststart MP4")
    playback_path = session_dir / "playback.mp4"
    transcode_playback_mp4(input_path, playback_path)

    report("gpu_running", "pose_extraction", f"Extracting 3D pose landmarks ({backend})")
    raw_frames, model_name, duration_sec = extract_3d_pose_frames(
        video_path=playback_path,
        protocol_id=protocol_id,
        backend=backend,
        sample_fps=sample_fps,
    )

    report("gpu_running", "kinematics", f"Computing 3D kinematics ({protocol_id})")
    telemetry = analyze_protocol(
        protocol_id=protocol_id,
        session_id=session_id,
        raw_frames=raw_frames,
        fps=sample_fps,
        duration_sec=duration_sec,
        backend=backend,
        model=model_name,
    )

    if telemetry["quality"]["framing_ok"] and telemetry["keyframes"]:
        report("gpu_running", "keyframes", f"Extracting {len(telemetry['keyframes'])} clinical keyframes")
        kf_refs = extract_keyframes(
            video_path=playback_path,
            keyframe_specs=telemetry["keyframes"],
            output_dir=session_dir / "keyframes",
            session_id=session_id,
            max_long_edge=1024,
        )
        telemetry["keyframes"] = kf_refs

        if render_skeleton and telemetry["frames"]:
            report("gpu_running", "skeleton_render", "Rendering matte skeleton-only MP4")
            render_skeleton_mp4(
                frames=telemetry["frames"],
                output_path=session_dir / "skeleton.mp4",
                fps=sample_fps,
            )

    _write_json(telemetry_path, telemetry)
    elapsed_ms = int((time.monotonic() - started) * 1000)
    report("gpu_running", "succeeded", f"Worker finished in {elapsed_ms} ms")
    return telemetry


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="RehabBridge 3D Pose & Kinematics Worker")
    parser.add_argument("--session-id", required=True)
    parser.add_argument("--protocol", default="knee_mini_squat")
    parser.add_argument("--data-root", default="/workspace/data")
    parser.add_argument("--backend", default="nebius_serverless")
    parser.add_argument("--sample-fps", type=int, default=5)
    parser.add_argument("--render-skeleton", action="store_true")
    args = parser.parse_args(argv)

    execute_worker(
        session_id=args.session_id,
        protocol_id=args.protocol,
        data_root=Path(args.data_root),
        backend=args.backend,
        sample_fps=args.sample_fps,
        render_skeleton=args.render_skeleton,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
