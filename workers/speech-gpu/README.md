# RehabBridge NVIDIA GPU Speech Worker

Optional OpenAI-compatible STT/TTS microservice running **NVIDIA Parakeet TDT 0.6B** (`nvidia/parakeet-tdt-0.6b-v2`) and **NVIDIA Magpie Multilingual TTS** (`nvidia/magpie-tts-multilingual`) — or proxying an optional **NVIDIA Riva** server — on a **Nebius AI Cloud NVIDIA L40S** (`gpu-l40s-intel`, `1gpu-8vcpu-32gb`).

## Endpoints
- `GET /health`
- `POST /v1/audio/transcriptions` (decodes uploaded clip to 16 kHz mono WAV via `ffmpeg`)
- `POST /v1/audio/speech` (returns `audio/wav`)

## Local / Nebius Deployment
```bash
docker build -t rehabbridge-speech-gpu:latest workers/speech-gpu
docker run --gpus all -p 8080:8080 \
  -e SPEECH_WORKER_API_KEY=your-token \
  -e NEBIUS_STT_MODEL=nvidia/parakeet-tdt-0.6b-v2 \
  -e NEBIUS_TTS_MODEL=nvidia/magpie-tts-multilingual \
  rehabbridge-speech-gpu:latest
```

Point `apps/api` at the running worker via `.env`:
```env
NEBIUS_SPEECH_ENDPOINT_URL=https://<your-l40s-host>:8080
NEBIUS_SPEECH_API_KEY=your-token
```

## Cost Note
A preemptible NVIDIA L40S costs **~$0.74/hr** (~$18/day). Run this worker for live demos/benchmarks and leave `NEBIUS_SPEECH_ENDPOINT_URL` unset during idle judging weeks so RehabBridge automatically serves zero-cost instant **Browser Web Speech API** fallback while keeping **Nebius Token Factory (`Nemotron-3.5-Lightning`)** tool calling active.
