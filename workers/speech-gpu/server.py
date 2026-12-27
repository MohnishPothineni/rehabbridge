"""NVIDIA L40S Speech Microservice: Parakeet TDT (STT) + Magpie / Riva (TTS)."""

from __future__ import annotations

import io
import os
import subprocess
import tempfile
from pathlib import Path
from typing import Any

import soundfile as sf
from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field

DEFAULT_STT_MODEL = os.environ.get("NEBIUS_STT_MODEL", "nvidia/parakeet-tdt-0.6b-v2")
DEFAULT_TTS_MODEL = os.environ.get("NEBIUS_TTS_MODEL", "nvidia/magpie-tts-multilingual")
API_KEY = os.environ.get("SPEECH_WORKER_API_KEY", "").strip()
RIVA_SERVER_URL = os.environ.get("RIVA_SERVER_URL", "").strip()

app = FastAPI(title="RehabBridge NVIDIA Speech Worker", version="0.1.0")

_asr_model: Any | None = None
_tts_model: Any | None = None


class SpeechRequest(BaseModel):
    model: str = DEFAULT_TTS_MODEL
    input: str = Field(min_length=1, max_length=2000)
    language: str = "en"
    response_format: str = "wav"


def _check_auth(authorization: str | None) -> None:
    if not API_KEY:
        return
    if not authorization or authorization.strip() != f"Bearer {API_KEY}":
        raise HTTPException(status_code=401, detail="Invalid speech worker bearer token.")


def _get_asr_model() -> Any:
    global _asr_model
    if _asr_model is None:
        import nemo.collections.asr as nemo_asr  # type: ignore[import-not-found]

        _asr_model = nemo_asr.models.ASRModel.from_pretrained(model_name=DEFAULT_STT_MODEL)
    return _asr_model


def _get_tts_model() -> Any:
    global _tts_model
    if _tts_model is None:
        import nemo.collections.tts as nemo_tts  # type: ignore[import-not-found]

        _tts_model = nemo_tts.models.MagpieTTSModel.from_pretrained(model_name=DEFAULT_TTS_MODEL)
    return _tts_model


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "stt_model": DEFAULT_STT_MODEL,
        "tts_model": DEFAULT_TTS_MODEL,
        "riva_configured": bool(RIVA_SERVER_URL),
    }


@app.post("/v1/audio/transcriptions")
async def transcribe(
    file: UploadFile = File(...),
    model: str = Form(DEFAULT_STT_MODEL),
    language: str = Form("en"),
    authorization: str | None = Header(default=None),
) -> dict[str, str]:
    _check_auth(authorization)
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=422, detail="Empty audio upload.")

    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "input.audio"
        wav = Path(tmp) / "audio_16k.wav"
        src.write_bytes(raw)
        proc = subprocess.run(
            ["ffmpeg", "-y", "-i", str(src), "-ac", "1", "-ar", "16000", str(wav)],
            capture_output=True,
            text=True,
            check=False,
        )
        if proc.returncode != 0:
            raise HTTPException(status_code=400, detail=f"ffmpeg audio decode failed: {proc.stderr[-300:]}")

        asr = _get_asr_model()
        outputs = asr.transcribe([str(wav)])
        text = outputs[0].text if hasattr(outputs[0], "text") else str(outputs[0])
        return {"text": text.strip(), "model": model, "language": language}


@app.post("/v1/audio/speech")
def synthesize(
    req: SpeechRequest,
    authorization: str | None = Header(default=None),
) -> Response:
    _check_auth(authorization)
    if RIVA_SERVER_URL:
        import riva.client  # type: ignore[import-not-found]

        auth = riva.client.Auth(uri=RIVA_SERVER_URL)
        tts_service = riva.client.SpeechSynthesisService(auth)
        lang_map = {"en": "en-US", "es": "es-US", "fr": "fr-FR", "hi": "hi-IN", "ar": "ar-XA"}
        resp = tts_service.synthesize(
            req.input,
            language_code=lang_map.get(req.language, "en-US"),
            sample_rate_hz=22050,
        )
        return Response(content=resp.audio, media_type="audio/wav")

    tts = _get_tts_model()
    audio_tensor = tts.do_tts(req.input, language=req.language)
    audio_np = audio_tensor[0].detach().cpu().numpy() if hasattr(audio_tensor[0], "detach") else audio_tensor[0]
    buf = io.BytesIO()
    sf.write(buf, audio_np, samplerate=22050, format="WAV")
    return Response(content=buf.getvalue(), media_type="audio/wav")
