# RehabBridge GPU Pose Worker (`workers/pose-gpu`)

Containerized worker scheduled for **Ticket 05** (`05-3d-pose-worker-nebius-gpu-sse.md`).

Planned contents:
- Slim CUDA + PyTorch + `RTMPose3D` + `scipy` + `ffmpeg` container (`Dockerfile`)
- Built and pushed to `ghcr.io/mohnishpothineni/rehabbridge-pose-gpu` via GitHub Actions (no local Docker required)
- Runs on **Nebius AI Cloud Serverless GPU Jobs** (`gpu-l40s-intel`, preemptible, `--volume` S3 mount, 300s timeout)
- Transcodes uploads to H.264 `yuv420p` `+faststart` MP4, extracts 6–10 clinical keyframes, refuses angles when mean confidence `< 0.65`, and writes `telemetry.json` plus optional matte skeleton-only MP4
