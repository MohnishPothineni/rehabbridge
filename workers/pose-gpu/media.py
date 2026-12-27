"""FFmpeg media probing, H.264 playback transcoding, keyframes, and matte skeleton MP4."""

from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any, Sequence

from PIL import Image, ImageDraw


def _parse_fps(rate_str: str) -> float:
    if not rate_str or rate_str == "0/0":
        return 30.0
    if "/" in rate_str:
        num, den = rate_str.split("/", 1)
        try:
            d = float(den)
            return float(num) / d if d else 30.0
        except ValueError:
            return 30.0
    try:
        return float(rate_str)
    except ValueError:
        return 30.0


def probe_video(input_path: Path) -> dict[str, Any]:
    """Read basic video metadata using ffprobe."""
    proc = subprocess.run(
        [
            "ffprobe",
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            "-show_streams",
            str(input_path),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    info = json.loads(proc.stdout)
    video_stream = next(
        (s for s in info.get("streams", []) if s.get("codec_type") == "video"),
        {},
    )
    fmt = info.get("format", {})
    duration_raw = video_stream.get("duration") or fmt.get("duration") or 0.0
    return {
        "duration_sec": round(float(duration_raw), 3),
        "width": int(video_stream.get("width") or 0),
        "height": int(video_stream.get("height") or 0),
        "fps": round(_parse_fps(str(video_stream.get("avg_frame_rate") or "30/1")), 2),
        "codec_name": str(video_stream.get("codec_name") or ""),
        "pix_fmt": str(video_stream.get("pix_fmt") or ""),
    }


def transcode_playback_mp4(input_path: Path, output_path: Path) -> Path:
    """Normalize any phone upload (including HEVC .MOV) to H.264 yuv420p +faststart."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(input_path),
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            "-preset",
            "veryfast",
            "-crf",
            "23",
            "-an",
            str(output_path),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    return output_path


def extract_keyframes(
    video_path: Path,
    keyframe_specs: Sequence[dict[str, Any]],
    output_dir: Path,
    session_id: str,
    max_long_edge: int = 1024,
) -> list[dict[str, Any]]:
    """Extract clinical JPEG keyframes resized to <= max_long_edge on the longest side."""
    output_dir.mkdir(parents=True, exist_ok=True)
    scale_filter = (
        f"scale='if(gte(iw,ih),min(iw,{max_long_edge}),-2)':'if(gte(iw,ih),-2,min(ih,{max_long_edge}))'"
    )
    refs: list[dict[str, Any]] = []
    for spec in keyframe_specs:
        kf_id = str(spec["id"])
        ts = float(spec["timestamp_sec"])
        reason = str(spec.get("reason", "clinical_check"))
        out_path = output_dir / f"{kf_id}.jpg"
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-ss",
                f"{ts:.2f}",
                "-i",
                str(video_path),
                "-frames:v",
                "1",
                "-vf",
                scale_filter,
                "-q:v",
                "3",
                str(out_path),
            ],
            capture_output=True,
            text=True,
            check=True,
        )
        refs.append(
            {
                "id": kf_id,
                "timestamp_sec": round(ts, 2),
                "reason": reason,
                "s3_key": f"sessions/{session_id}/keyframes/{kf_id}.jpg",
            }
        )
    return refs


def render_skeleton_mp4(
    frames: Sequence[dict[str, Any]],
    output_path: Path,
    width: int = 640,
    height: int = 400,
    fps: int = 5,
) -> Path:
    """Render a matte daylight skeleton-only MP4 with zero raw home background."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    proc = subprocess.Popen(
        [
            "ffmpeg",
            "-y",
            "-f",
            "rawvideo",
            "-vcodec",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-s",
            f"{width}x{height}",
            "-r",
            str(max(1, fps)),
            "-i",
            "-",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            "-preset",
            "veryfast",
            "-crf",
            "24",
            str(output_path),
        ],
        stdin=subprocess.PIPE,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )

    assert proc.stdin is not None
    try:
        for frame in frames:
            img = Image.new("RGB", (width, height), (249, 250, 252))
            draw = ImageDraw.Draw(img)

            # Subtle 28px calibration grid matching Transit Triage Board stage
            for x in range(0, width, 28):
                draw.line([(x, 0), (x, height)], fill=(229, 233, 240), width=1)
            for y in range(0, height, 28):
                draw.line([(0, y), (width, y)], fill=(229, 233, 240), width=1)
            floor_y = int(height * 0.87)
            draw.line([(28, floor_y), (width - 28, floor_y)], fill=(154, 165, 180), width=2)

            lm = frame.get("landmarks_2d", {})
            angles = frame.get("angles_deg", {})
            delta = abs(float(angles.get("left_knee", 0.0)) - float(angles.get("right_knee", 0.0)))
            accent = (180, 83, 9) if delta > 10.0 else (17, 97, 73)

            def to_px(name: str) -> tuple[int, int] | None:
                coord = lm.get(name)
                if not coord or len(coord) < 2:
                    return None
                return (int(round(coord[0] * width)), int(round(coord[1] * height)))

            bone_pairs = [
                ("left_shoulder", "right_shoulder", (16, 20, 24)),
                ("left_shoulder", "left_elbow", (16, 20, 24)),
                ("left_elbow", "left_wrist", (16, 20, 24)),
                ("right_shoulder", "right_elbow", (16, 20, 24)),
                ("right_elbow", "right_wrist", (16, 20, 24)),
                ("mid_shoulder", "mid_hip", (16, 20, 24)),
                ("left_hip", "right_hip", (16, 20, 24)),
                ("left_hip", "left_knee", (16, 20, 24)),
                ("left_knee", "left_ankle", (16, 20, 24)),
                ("right_hip", "right_knee", accent),
                ("right_knee", "right_ankle", accent),
            ]
            for a_name, b_name, color in bone_pairs:
                pa, pb = to_px(a_name), to_px(b_name)
                if pa and pb:
                    draw.line([pa, pb], fill=color, width=4)

            head_pt = to_px("head")
            if head_pt:
                r = 12
                draw.ellipse(
                    [(head_pt[0] - r, head_pt[1] - r), (head_pt[0] + r, head_pt[1] + r)],
                    fill=(255, 255, 255),
                    outline=(16, 20, 24),
                    width=2,
                )

            for name in (
                "left_shoulder",
                "right_shoulder",
                "left_hip",
                "right_hip",
                "left_knee",
                "right_knee",
                "left_ankle",
                "right_ankle",
            ):
                p = to_px(name)
                if p:
                    r = 5
                    ring = accent if name == "right_knee" else (16, 20, 24)
                    draw.ellipse(
                        [(p[0] - r, p[1] - r), (p[0] + r, p[1] + r)],
                        fill=(255, 255, 255),
                        outline=ring,
                        width=2,
                    )

            proc.stdin.write(img.tobytes())
    finally:
        proc.stdin.close()

    stderr_out = proc.stderr.read().decode("utf-8", errors="ignore") if proc.stderr else ""
    ret = proc.wait()
    if ret != 0:
        raise RuntimeError(f"ffmpeg skeleton render failed ({ret}): {stderr_out}")
    return output_path
