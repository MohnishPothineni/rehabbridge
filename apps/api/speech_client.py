"""Optional NVIDIA GPU speech adapter (Parakeet TDT STT + Magpie/Riva TTS) with clean browser fallback."""

from __future__ import annotations

import os
import time
from typing import Any

import httpx

from schemas import LanguageCode, VoiceSttResponse

DEFAULT_STT_MODEL = "nvidia/parakeet-tdt-0.6b-v2"
DEFAULT_TTS_MODEL = "nvidia/magpie-tts-multilingual"
MAX_AUDIO_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MiB

MIME_EXT_MAP = {
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/mpeg": "mp3",
    "audio/mp4": "m4a",
}


class SpeechServiceUnavailableError(RuntimeError):
    """Raised when the optional Nebius NVIDIA GPU speech service is unset or unreachable."""


class NebiusGpuSpeechAdapter:
    """OpenAI-compatible speech client targeting a self-hosted Nebius L40S Parakeet/Magpie container."""

    is_gpu_configured: bool = True
    speech_backend: str = "nebius_nvidia_gpu"

    def __init__(
        self,
        endpoint_url: str,
        api_key: str | None = None,
        stt_model: str | None = None,
        tts_model: str | None = None,
        http_client: Any | None = None,
    ) -> None:
        self.endpoint_url = endpoint_url.strip().rstrip("/")
        self.api_key = (api_key or "").strip() or None
        self.stt_model = (stt_model or "").strip() or DEFAULT_STT_MODEL
        self.tts_model = (tts_model or "").strip() or DEFAULT_TTS_MODEL
        self._http_client = http_client

    def _headers(self) -> dict[str, str]:
        if self.api_key:
            return {"Authorization": f"Bearer {self.api_key}"}
        return {}

    def _post(self, path: str, **kwargs: Any) -> httpx.Response:
        url = f"{self.endpoint_url}{path}"
        if self._http_client is not None:
            return self._http_client.post(url, headers=self._headers(), timeout=15.0, **kwargs)
        with httpx.Client(timeout=15.0) as client:
            return client.post(url, headers=self._headers(), **kwargs)

    def transcribe_audio(
        self,
        audio_bytes: bytes,
        content_type: str,
        language: LanguageCode = "en",
    ) -> VoiceSttResponse:
        if not audio_bytes:
            raise ValueError("Audio payload must not be empty.")
        if len(audio_bytes) > MAX_AUDIO_UPLOAD_BYTES:
            raise OverflowError("Audio payload exceeds the 10 MB maximum size.")

        clean_mime = (content_type or "audio/webm").split(";", 1)[0].strip().lower()
        ext = MIME_EXT_MAP.get(clean_mime, "webm")
        filename = f"speech.{ext}"

        started = time.monotonic()
        try:
            resp = self._post(
                "/v1/audio/transcriptions",
                files={"file": (filename, audio_bytes, clean_mime)},
                data={"model": self.stt_model, "language": language},
            )
            if resp.status_code >= 400:
                raise SpeechServiceUnavailableError(
                    f"GPU STT service returned HTTP {resp.status_code}."
                )
            data = resp.json()
        except SpeechServiceUnavailableError:
            raise
        except Exception as exc:
            raise SpeechServiceUnavailableError(f"GPU STT service unreachable: {exc}") from exc

        transcript = str(data.get("text") or data.get("transcript") or "").strip()
        latency_ms = max(1, int((time.monotonic() - started) * 1000))
        return VoiceSttResponse(
            transcript=transcript,
            language=language,
            backend=self.speech_backend,
            model=self.stt_model,
            latency_ms=latency_ms,
        )

    def synthesize_speech(
        self,
        text: str,
        language: LanguageCode = "en",
    ) -> tuple[bytes, str]:
        try:
            resp = self._post(
                "/v1/audio/speech",
                json={
                    "model": self.tts_model,
                    "input": text,
                    "language": language,
                    "response_format": "wav",
                },
            )
            if resp.status_code >= 400:
                raise SpeechServiceUnavailableError(
                    f"GPU TTS service returned HTTP {resp.status_code}."
                )
            media_type = resp.headers.get("content-type", "audio/wav").split(";", 1)[0].strip()
            return resp.content, media_type or "audio/wav"
        except SpeechServiceUnavailableError:
            raise
        except Exception as exc:
            raise SpeechServiceUnavailableError(f"GPU TTS service unreachable: {exc}") from exc


class DisabledGpuSpeechAdapter:
    """Zero-cost fallback delegating STT/TTS to the browser's built-in Web Speech APIs."""

    is_gpu_configured: bool = False
    speech_backend: str = "browser_fallback"
    stt_model: str = "browser_web_speech"
    tts_model: str = "browser_speech_synthesis"

    def transcribe_audio(
        self,
        audio_bytes: bytes,
        content_type: str,
        language: LanguageCode = "en",
    ) -> VoiceSttResponse:
        if not audio_bytes:
            raise ValueError("Audio payload must not be empty.")
        if len(audio_bytes) > MAX_AUDIO_UPLOAD_BYTES:
            raise OverflowError("Audio payload exceeds the 10 MB maximum size.")
        raise SpeechServiceUnavailableError(
            "NEBIUS_SPEECH_ENDPOINT_URL is not configured; using instant browser speech fallback."
        )

    def synthesize_speech(
        self,
        text: str,
        language: LanguageCode = "en",
    ) -> tuple[bytes, str]:
        raise SpeechServiceUnavailableError(
            "NEBIUS_SPEECH_ENDPOINT_URL is not configured; using instant browser speech fallback."
        )


def build_default_speech_adapter() -> NebiusGpuSpeechAdapter | DisabledGpuSpeechAdapter:
    offline = os.environ.get("REHABBRIDGE_OFFLINE_AI", "").strip().lower() == "true"
    endpoint = os.environ.get("NEBIUS_SPEECH_ENDPOINT_URL", "").strip()
    if not offline and endpoint:
        return NebiusGpuSpeechAdapter(
            endpoint_url=endpoint,
            api_key=os.environ.get("NEBIUS_SPEECH_API_KEY", "").strip() or None,
            stt_model=os.environ.get("NEBIUS_STT_MODEL", DEFAULT_STT_MODEL),
            tts_model=os.environ.get("NEBIUS_TTS_MODEL", DEFAULT_TTS_MODEL),
        )
    return DisabledGpuSpeechAdapter()
