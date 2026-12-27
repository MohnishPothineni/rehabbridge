# 05: 3D Pose & Kinematics Worker (knee_mini_squat) + Nebius Serverless GPU Job + SSE Progress

**What to build:** Build the containerized RTMPose3D + 3D knee flexion/valgus vector kinematics worker with Savitzky-Golay smoothing, mean keypoint confidence `< 0.65` refusal (never fabricating noisy angles), `±4°` uncertainty metadata, 6–10 clinical keyframe extractions, `ffmpeg` H.264 `yuv420p` `+faststart` playback normalization (so iPhone `.MOV` HEVC uploads play reliably in Chrome), and optional matte skeleton-only MP4 output. Add a GitHub Actions workflow publishing the worker image to GHCR so zero local Docker install is required. Wire the `nebius_serverless` (`gpu-l40s-intel`, mounted S3 `--volume`, 300s timeout) / `local_gpu` / `local_cpu` compute adapter and persist `nebius_job_id` plus `stage_events` in the database so SSE reconnects replay live progress (`PROVISIONING` -> `STARTING` -> `RUNNING`) across tab refreshes.

**Blocked by:** 04: Nebius Object Storage Upload, 24h TTL & One-Click Privacy Purge

**Status:** ready-for-agent

- [ ] Deterministic unit tests verify 3D knee flexion angles, valgus proxy normalization, Savitzky-Golay smoothing, rep-peak detection, and `< 0.65` confidence refusal on synthetic coordinates.
- [ ] Worker transcodes uploaded clips to H.264 `yuv420p` `+faststart` MP4 for browser playback and extracts 6–10 resized clinical keyframes plus optional skeleton-only MP4.
- [ ] GitHub Actions workflow builds and pushes the GPU worker image to `ghcr.io/mohnishpothineni/rehabbridge-pose-gpu` without requiring local Docker.
- [ ] Compute adapter runs identically behind `nebius_serverless`, `local_gpu`, and `local_cpu` returning matching `PoseTelemetry` JSON.
- [ ] `nebius_job_id` and timestamped stage events persist in the DB and replay cleanly on SSE reconnect after a page refresh.
