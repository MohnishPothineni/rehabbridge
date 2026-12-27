from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Callable, Protocol, Sequence

from clinicians_client import (
    ClinicianDirectoryAdapter,
    build_default_clinician_adapter,
)
from compute import ComputeJobResult, build_default_compute_adapter
from composio_adapter import build_default_composio_adapter
from safety_gate import SafetyGateResult
from schemas import (
    ClinicalCitation,
    ComposioActionRequest,
    ComposioAuthorizeResponse,
    ComposioReceipt,
    ComposioToolkit,
    LanguageCode,
    PoseTelemetry,
    ProtocolId,
    RedFlagIntake,
    SessionDetail,
    VoiceCommandRequest,
    VoiceCommandResponse,
    VoiceSttResponse,
)
from speech_client import build_default_speech_adapter
from storage import build_default_storage_adapter
from tavily_client import TavilyGroundingResult, build_default_tavily_adapter
from token_factory import (
    AssessmentResult,
    QueryResult,
    TranslationResult,
    build_default_token_factory_adapter,
)
from voice_agent import build_default_voice_agent


class StorageAdapter(Protocol):
    def presign_upload(self, session_id: str, content_type: str, size_bytes: int) -> dict[str, Any]: ...
    def delete_session_prefix(self, session_id: str) -> int: ...
    def presign_download(self, raw_key: str) -> str: ...
    def read_json(self, raw_key: str) -> dict[str, Any]: ...
    def read_bytes(self, raw_key: str) -> bytes: ...
    def object_exists(self, raw_key: str) -> bool: ...


class ComputeAdapter(Protocol):
    def run_analysis(
        self,
        session_id: str,
        protocol_id: ProtocolId,
        on_stage: Callable[[dict[str, Any]], None] | None = None,
    ) -> ComputeJobResult: ...


class TokenFactoryAdapter(Protocol):
    def generate_clinical_query(
        self,
        intake: RedFlagIntake,
        telemetry: PoseTelemetry,
    ) -> QueryResult: ...

    def generate_multimodal_assessment(
        self,
        intake: RedFlagIntake,
        telemetry: PoseTelemetry,
        keyframe_data_urls: Sequence[str],
        grounding: TavilyGroundingResult,
        gate: SafetyGateResult,
    ) -> AssessmentResult: ...

    def translate_summary(
        self,
        summary_en: str,
        target_languages: Sequence[str] = ("en", "es", "fr", "hi", "ar"),
    ) -> TranslationResult: ...


class TavilyAdapter(Protocol):
    def retrieve_clinical_guidance(
        self,
        query: str,
        protocol_id: ProtocolId,
        urgent_only: bool = False,
    ) -> TavilyGroundingResult: ...

    def fetch_urgent_triage(self, protocol_id: ProtocolId) -> list[ClinicalCitation]: ...


class ComposioAdapter(Protocol):
    async def authorize_toolkit(
        self,
        session_id: str,
        toolkit: ComposioToolkit,
        callback_url: str | None = None,
    ) -> ComposioAuthorizeResponse: ...

    async def execute_care_actions(
        self,
        detail: SessionDetail,
        req: ComposioActionRequest,
    ) -> list[ComposioReceipt]: ...


class VoiceAgentAdapter(Protocol):
    def interpret_command(self, req: VoiceCommandRequest) -> VoiceCommandResponse: ...


class SpeechAdapter(Protocol):
    is_gpu_configured: bool
    speech_backend: str
    stt_model: str
    tts_model: str

    def transcribe_audio(
        self,
        audio_bytes: bytes,
        content_type: str,
        language: LanguageCode = "en",
    ) -> VoiceSttResponse: ...

    def synthesize_speech(
        self,
        text: str,
        language: LanguageCode = "en",
    ) -> tuple[bytes, str]: ...


@dataclass
class ExternalAdapters:
    storage: StorageAdapter
    compute: ComputeAdapter
    token_factory: TokenFactoryAdapter
    tavily: TavilyAdapter
    composio: ComposioAdapter
    voice_agent: VoiceAgentAdapter | None = None
    speech: SpeechAdapter | None = None
    clinicians: ClinicianDirectoryAdapter | None = None

    @classmethod
    def default(cls) -> ExternalAdapters:
        storage = build_default_storage_adapter()
        return cls(
            storage=storage,
            compute=build_default_compute_adapter(storage),
            token_factory=build_default_token_factory_adapter(),
            tavily=build_default_tavily_adapter(),
            composio=build_default_composio_adapter(),
            voice_agent=build_default_voice_agent(),
            speech=build_default_speech_adapter(),
            clinicians=build_default_clinician_adapter(),
        )
