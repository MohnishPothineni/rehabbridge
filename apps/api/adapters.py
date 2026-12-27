from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Callable, Protocol

from compute import ComputeJobResult, build_default_compute_adapter
from schemas import ClinicalCitation, ProtocolId
from storage import build_default_storage_adapter


class StorageAdapter(Protocol):
    def presign_upload(self, session_id: str, content_type: str, size_bytes: int) -> dict[str, Any]: ...
    def delete_session_prefix(self, session_id: str) -> int: ...
    def presign_download(self, raw_key: str) -> str: ...
    def read_json(self, raw_key: str) -> dict[str, Any]: ...
    def object_exists(self, raw_key: str) -> bool: ...


class ComputeAdapter(Protocol):
    def run_analysis(
        self,
        session_id: str,
        protocol_id: ProtocolId,
        on_stage: Callable[[dict[str, Any]], None] | None = None,
    ) -> ComputeJobResult: ...


class TokenFactoryAdapter(Protocol):
    def generate_assessment(self, payload: dict[str, Any]) -> dict[str, Any]: ...


class TavilyAdapter(Protocol):
    def fetch_urgent_triage(self, protocol_id: ProtocolId) -> list[ClinicalCitation]: ...


class ComposioAdapter(Protocol):
    def execute_action(self, tool_slug: str, arguments: dict[str, Any], user_id: str) -> dict[str, Any]: ...


class DefaultStorageAdapter:
    def presign_upload(self, session_id: str, content_type: str, size_bytes: int) -> dict[str, Any]:
        raise NotImplementedError("Live Nebius Object Storage upload is configured in Ticket 04.")

    def delete_session_prefix(self, session_id: str) -> int:
        return 0


class DefaultComputeAdapter:
    def run_analysis(
        self,
        session_id: str,
        protocol_id: ProtocolId,
        on_stage: Callable[[dict[str, Any]], None] | None = None,
    ) -> ComputeJobResult:
        raise NotImplementedError("Compute backend is configured in compute.py.")


class DefaultTokenFactoryAdapter:
    def generate_assessment(self, payload: dict[str, Any]) -> dict[str, Any]:
        raise NotImplementedError("Direct Nebius Token Factory inference is configured in Ticket 06.")


class DefaultTavilyAdapter:
    def fetch_urgent_triage(self, protocol_id: ProtocolId) -> list[ClinicalCitation]:
        if protocol_id == "shoulder_abduction":
            return [
                ClinicalCitation(
                    id="MEDLINE_SH",
                    title="Shoulder injuries and disorders (MedlinePlus)",
                    domain="medlineplus.gov",
                    url="https://medlineplus.gov/shoulderinjuriesanddisorders.html",
                    extracted_snippet="Seek prompt evaluation after sudden trauma, loss of arm strength, numbness, or severe pain.",
                ),
                ClinicalCitation(
                    id="NHS_SH",
                    title="When to get urgent help for shoulder pain",
                    domain="nhs.uk",
                    url="https://www.nhs.uk/conditions/shoulder-pain/",
                    extracted_snippet="Get urgent advice if pain is sudden or severe, the shoulder looks deformed, or you cannot move your arm.",
                ),
            ]
        return [
            ClinicalCitation(
                id="MEDLINE_1",
                title="Joint injuries and urgent red flags (MedlinePlus)",
                domain="medlineplus.gov",
                url="https://medlineplus.gov/kneeinjuriesanddisorders.html",
                extracted_snippet="Seek prompt evaluation for acute swelling, inability to bear weight, instability, or a popping sensation at injury.",
            ),
            ClinicalCitation(
                id="NHS_URGENT",
                title="When to get urgent help for joint or leg pain",
                domain="nhs.uk",
                url="https://www.nhs.uk/conditions/knee-pain/",
                extracted_snippet="Get urgent advice if you heard a pop, have calf swelling or warmth, cannot put weight on the leg, or experience numbness.",
            ),
        ]


class DefaultComposioAdapter:
    def execute_action(self, tool_slug: str, arguments: dict[str, Any], user_id: str) -> dict[str, Any]:
        raise NotImplementedError("Dual-mode Composio v3 execution is configured in Ticket 07.")


@dataclass
class ExternalAdapters:
    storage: StorageAdapter
    compute: ComputeAdapter
    token_factory: TokenFactoryAdapter
    tavily: TavilyAdapter
    composio: ComposioAdapter

    @classmethod
    def default(cls) -> ExternalAdapters:
        storage = build_default_storage_adapter()
        return cls(
            storage=storage,
            compute=build_default_compute_adapter(storage),
            token_factory=DefaultTokenFactoryAdapter(),
            tavily=DefaultTavilyAdapter(),
            composio=DefaultComposioAdapter(),
        )
