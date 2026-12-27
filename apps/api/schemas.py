from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field

ProtocolId = Literal[
    "knee_mini_squat",
    "shoulder_abduction",
    "sit_to_stand_5x",
    "balance_hold",
]

SafetyStatus = Literal["cleared", "caution", "stop"]
LanguageCode = Literal["en", "es", "fr", "hi", "ar"]


class RedFlagIntake(BaseModel):
    protocol_id: ProtocolId
    language: LanguageCode = "en"
    age_band: str = "35-49"
    pain_score: int = Field(ge=0, le=10)
    acute_trauma_or_pop: bool = False
    radiating_nerve_symptoms: bool = False
    calf_swelling_or_warmth: bool = False
    unapproved_post_op: bool = False
    dizziness_or_chest_pain: bool = False
    patient_note: str = ""
    consent_24h_delete: bool = False


class PoseQuality(BaseModel):
    mean_confidence: float
    framing_ok: bool
    usable_frame_ratio: float
    estimated_error_deg: float = 4.0
    warnings: list[str] = Field(default_factory=list)


class PoseMetrics(BaseModel):
    primary_metric_label: str
    left_label: str
    right_label: str
    left_peak_rom_deg: float
    right_peak_rom_deg: float
    asymmetry_delta_deg: float
    target_band_min_deg: float
    target_band_max_deg: float
    max_deviation_value: float
    max_deviation_label: str
    rep_count: int
    rep_peaks_sec: list[float]


class FlaggedEvent(BaseModel):
    timestamp_sec: float
    code: str
    label: str
    severity: Literal["caution", "stop"]
    measured_value: float
    unit: str
    keyframe_id: Optional[str] = None


class KeyframeRef(BaseModel):
    id: str
    timestamp_sec: float
    reason: str
    s3_key: str


class PoseFrame(BaseModel):
    t: float
    conf: float
    angles_deg: dict[str, float]
    landmarks_2d: dict[str, list[float]]


class PoseTelemetry(BaseModel):
    session_id: str
    protocol_id: ProtocolId
    backend: str
    model: str
    fps: int
    frame_count: int
    duration_sec: float
    quality: PoseQuality
    metrics: PoseMetrics
    flagged_events: list[FlaggedEvent] = Field(default_factory=list)
    keyframes: list[KeyframeRef] = Field(default_factory=list)
    frames: list[PoseFrame] = Field(default_factory=list)
    video_url: Optional[str] = None
    skeleton_video_url: Optional[str] = None


class Observation(BaseModel):
    timestamp_sec: float
    source: str
    finding: str
    citation_ids: list[str] = Field(default_factory=list)


class EnvironmentHazard(BaseModel):
    keyframe_id: str
    hazard: str
    recommendation: str


class DrillRecommendation(BaseModel):
    title: str
    dosage: str
    cue: str
    citation_id: str


class ClinicalCitation(BaseModel):
    id: str
    title: str
    domain: str
    url: str
    extracted_snippet: str


class ClinicalAssessment(BaseModel):
    safety_status: SafetyStatus
    red_flag_override: bool
    triggered_flags: list[str] = Field(default_factory=list)
    headline: str
    plain_language_summary: str
    translations: dict[str, str] = Field(default_factory=dict)
    observations: list[Observation] = Field(default_factory=list)
    environment_hazards: list[EnvironmentHazard] = Field(default_factory=list)
    drills: list[DrillRecommendation] = Field(default_factory=list)
    citations: list[ClinicalCitation] = Field(default_factory=list)
    clinician_questions: list[str] = Field(default_factory=list)
    disclaimer: str = "Screening and educational aid only; not a medical diagnosis."


class StorageTrace(BaseModel):
    bucket: str
    raw_key: str
    expires_at: str


class ComputeTrace(BaseModel):
    backend: str
    job_id: str
    preset: str
    provision_ms: int
    run_ms: int
    est_cost_usd: float


class TokenFactoryCall(BaseModel):
    role: str
    model: str
    keyframes: int = 0
    latency_ms: int
    input_tokens: int
    output_tokens: int


class TavilyTrace(BaseModel):
    domains: list[str]
    search_hits: int
    extracted_pages: int


class ComposioReceipt(BaseModel):
    tool: str
    mode: str
    status: str
    external_url: Optional[str] = None
    detail: Optional[str] = None
    privacy_mode: Optional[str] = None


class PipelineTrace(BaseModel):
    session_id: str
    total_ms: int
    is_synthetic_demo: bool = True
    storage: StorageTrace
    compute: ComputeTrace
    token_factory: list[TokenFactoryCall]
    tavily: TavilyTrace
    composio: list[ComposioReceipt] = Field(default_factory=list)


class ReferenceCaseSummary(BaseModel):
    id: str
    case_code: str
    title: str
    protocol_id: ProtocolId
    protocol_name: str
    safety_status: SafetyStatus
    red_flag_override: bool
    is_synthetic_demo: bool = True
    headline_metric: str
    summary: str
    duration_sec: float


class SessionDetail(BaseModel):
    id: str
    case_code: str
    title: str
    protocol_name: str
    is_reference_case: bool
    is_synthetic_demo: bool = True
    intake: RedFlagIntake
    telemetry: PoseTelemetry
    assessment: ClinicalAssessment
    trace: PipelineTrace
    lifecycle_status: str = "complete"
    has_uploaded_clip: bool = False
    stage_events: list[dict[str, Any]] = Field(default_factory=list)


class UploadUrlRequest(BaseModel):
    content_type: str
    size_bytes: int
    filename: Optional[str] = None


class UploadUrlResponse(BaseModel):
    session_id: str
    bucket: str
    raw_key: str
    upload_url: str
    method: Literal["PUT"] = "PUT"
    required_headers: dict[str, str]
    presign_expires_in_sec: int
    object_ttl_hours: int = 24
    object_expires_at: str


class DeleteSessionResponse(BaseModel):
    session_id: str
    deleted: bool
    deleted_objects: int


CareActionType = Literal[
    "calendar_schedule",
    "notion_log",
    "gmail_report",
    "clinician_booking",
    "clinician_referral_email",
]
CareActionMode = Literal["demo_workspace", "user_oauth"]
ComposioToolkit = Literal["googlecalendar", "notion", "gmail"]


class ComposioActionRequest(BaseModel):
    actions: list[CareActionType]
    mode: CareActionMode = "demo_workspace"
    skeleton_only: bool = True
    recipient_email: Optional[str] = None
    clinic_name: Optional[str] = None
    clinic_address: Optional[str] = None
    clinic_phone: Optional[str] = None


class ComposioActionResponse(BaseModel):
    session_id: str
    mode: CareActionMode
    user_id: str
    receipts: list[ComposioReceipt]


class ComposioAuthorizeRequest(BaseModel):
    toolkit: ComposioToolkit
    callback_url: Optional[str] = None


class ComposioAuthorizeResponse(BaseModel):
    session_id: str
    toolkit: ComposioToolkit
    user_id: str
    redirect_url: str
    is_demo_preview: bool = False


class VoicePageContext(BaseModel):
    route: Literal["home", "session", "other"] = "home"
    session_id: Optional[str] = None
    protocol_id: Optional[str] = None
    safety_status: Optional[str] = None
    red_flag_override: bool = False
    active_tab: Optional[str] = None
    has_uploaded_clip: bool = False
    has_analysis: bool = False
    has_skeleton_video: bool = False
    is_reference_case: bool = False
    pending_delete_confirmation: bool = False
    language: LanguageCode = "en"


class VoiceCommandRequest(BaseModel):
    transcript: str = Field(min_length=1, max_length=1000)
    language: LanguageCode = "en"
    context: VoicePageContext = Field(default_factory=VoicePageContext)


class VoiceToolCall(BaseModel):
    name: str
    arguments: dict[str, Any] = Field(default_factory=dict)


class VoiceCommandResponse(BaseModel):
    spoken_reply: str
    tool_calls: list[VoiceToolCall] = Field(default_factory=list)
    model: str
    used_fallback: bool = False
    requires_confirmation: bool = False


class VoiceCapabilitiesResponse(BaseModel):
    speech_backend: Literal["nebius_nvidia_gpu", "browser_fallback"]
    stt_model: str
    tts_model: str
    llm_model: str
    gpu_speech_configured: bool


ClinicianSpecialtyFilter = Literal[
    "auto",
    "physical_therapy",
    "orthopedics",
    "urgent_care",
]


class ClinicianResult(BaseModel):
    id: str
    name: str
    specialty: str
    category: Literal["physical_therapy", "orthopedics", "urgent_care", "clinic"]
    phone: Optional[str] = None
    address: str
    lat: float
    lon: float
    distance_km: float
    source: Literal["cms_nppes", "openstreetmap", "offline_demo"]
    npi: Optional[str] = None
    directions_url: str
    website_url: Optional[str] = None
    search_website_url: Optional[str] = None
    profile_url: Optional[str] = None


class FallbackDirectoryLink(BaseModel):
    name: str
    url: str
    region: str


class NearbyCliniciansResponse(BaseModel):
    query_label: str
    center_lat: float
    center_lon: float
    specialty_focus: str
    source: str
    clinicians: list[ClinicianResult] = Field(default_factory=list)
    notice: str
    fallback_directories: list[FallbackDirectoryLink] = Field(default_factory=list)


class VoiceTtsRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    language: LanguageCode = "en"


class VoiceSttResponse(BaseModel):
    transcript: str
    language: LanguageCode
    backend: str
    model: str
    latency_ms: int
