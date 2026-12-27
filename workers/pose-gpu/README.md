# RehabBridge GPU Pose Worker (`workers/pose-gpu`)

Containerized 3D pose-estimation and biomechanics worker running on **Nebius AI Cloud Serverless GPU Jobs** (`gpu-l40s-intel`, preemptible, `--volume` S3 mount, `300s` timeout) or locally via CPU fallback.

## Files

- `kinematics.py` — 3D dot-product knee flexion, normalized frontal valgus proxy, Savitzky-Golay smoothing, repetition peak detection, `6–10` keyframe selection, and `< 0.65` confidence refusal (`±4°` uncertainty band).
- `media.py` — `ffprobe` inspection, `ffmpeg` H.264 `yuv420p` `+faststart` playback normalization, `<= 1024px` clinical JPEG keyframes, and matte skeleton-only MP4 renderer.
- `pose_extractor.py` — `RTMPose3D` CUDA extractor (with clean local CPU fallback when ML GPU packages are absent).
- `run_worker.py` — CLI and Python entrypoint writing `status.json`, `playback.mp4`, `keyframes/kf_*.jpg`, optional `skeleton.mp4`, and `telemetry.json`.
- `Dockerfile` — CUDA 12.4 runtime + PyTorch + `ffmpeg` + `RTMPose3D` image.

## Container Image (GHCR)

Built automatically via [`.github/workflows/build-pose-worker.yml`](../../.github/workflows/build-pose-worker.yml) (zero local Docker required):

```text
ghcr.io/mohnishpothineni/rehabbridge-pose-gpu:latest
```

## Local Invocation

```bash
python workers/pose-gpu/run_worker.py \
  --session-id s_example12345 \
  --protocol knee_mini_squat \
  --data-root apps/api/.local_storage \
  --backend local_cpu \
  --render-skeleton
```
