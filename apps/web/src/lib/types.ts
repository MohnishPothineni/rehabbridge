export type ProtocolId =
  | "knee_mini_squat"
  | "shoulder_abduction"
  | "sit_to_stand_5x"
  | "balance_hold";

export type SafetyStatus = "cleared" | "caution" | "stop";
export type LanguageCode = "en" | "es" | "fr" | "hi" | "ar";

export interface RedFlagIntake {
  protocol_id: ProtocolId;
  language: LanguageCode;
  age_band: string;
  pain_score: number;
  acute_trauma_or_pop: boolean;
  radiating_nerve_symptoms: boolean;
  calf_swelling_or_warmth: boolean;
  unapproved_post_op: boolean;
  dizziness_or_chest_pain?: boolean;
  patient_note: string;
  consent_24h_delete: boolean;
}

export interface PoseQuality {
  mean_confidence: number;
  framing_ok: boolean;
  usable_frame_ratio: number;
  estimated_error_deg: number;
  warnings: string[];
}

export interface PoseMetrics {
  primary_metric_label: string;
  left_label: string;
  right_label: string;
  left_peak_rom_deg: number;
  right_peak_rom_deg: number;
  asymmetry_delta_deg: number;
  target_band_min_deg: number;
  target_band_max_deg: number;
  max_deviation_value: number;
  max_deviation_label: string;
  rep_count: number;
  rep_peaks_sec: number[];
}

export interface FlaggedEvent {
  timestamp_sec: number;
  code: string;
  label: string;
  severity: "caution" | "stop";
  measured_value: number;
  unit: string;
  keyframe_id?: string | null;
}

export interface KeyframeRef {
  id: string;
  timestamp_sec: number;
  reason: string;
  s3_key: string;
}

export interface PoseFrame {
  t: number;
  conf: number;
  angles_deg: Record<string, number>;
  landmarks_2d: Record<string, [number, number]>;
}

export interface PoseTelemetry {
  session_id: string;
  protocol_id: ProtocolId;
  backend: string;
  model: string;
  fps: number;
  frame_count: number;
  duration_sec: number;
  quality: PoseQuality;
  metrics: PoseMetrics;
  flagged_events: FlaggedEvent[];
  keyframes: KeyframeRef[];
  frames: PoseFrame[];
  video_url?: string | null;
  skeleton_video_url?: string | null;
}

export interface Observation {
  timestamp_sec: number;
  source: string;
  finding: string;
  citation_ids: string[];
}

export interface EnvironmentHazard {
  keyframe_id: string;
  hazard: string;
  recommendation: string;
}

export interface DrillRecommendation {
  title: string;
  dosage: string;
  cue: string;
  citation_id: string;
}

export interface ClinicalCitation {
  id: string;
  title: string;
  domain: string;
  url: string;
  extracted_snippet: string;
}

export interface ClinicalAssessment {
  safety_status: SafetyStatus;
  red_flag_override: boolean;
  triggered_flags: string[];
  headline: string;
  plain_language_summary: string;
  translations: Record<string, string>;
  observations: Observation[];
  environment_hazards: EnvironmentHazard[];
  drills: DrillRecommendation[];
  citations: ClinicalCitation[];
  clinician_questions: string[];
  disclaimer: string;
}

export interface PipelineTrace {
  session_id: string;
  total_ms: number;
  is_synthetic_demo: boolean;
  storage: {
    bucket: string;
    raw_key: string;
    expires_at: string;
  };
  compute: {
    backend: string;
    job_id: string;
    preset: string;
    provision_ms: number;
    run_ms: number;
    est_cost_usd: number;
  };
  token_factory: Array<{
    role: string;
    model: string;
    keyframes: number;
    latency_ms: number;
    input_tokens: number;
    output_tokens: number;
  }>;
  tavily: {
    domains: string[];
    search_hits: number;
    extracted_pages: number;
  };
  composio: Array<{
    tool: string;
    mode: string;
    status: string;
    external_url?: string | null;
    detail?: string | null;
    privacy_mode?: string | null;
  }>;
}

export interface ReferenceCaseSummary {
  id: string;
  case_code: string;
  title: string;
  protocol_id: ProtocolId;
  protocol_name: string;
  safety_status: SafetyStatus;
  red_flag_override: boolean;
  is_synthetic_demo: boolean;
  headline_metric: string;
  summary: string;
  duration_sec: number;
}

export interface SessionDetail {
  id: string;
  case_code: string;
  title: string;
  protocol_name: string;
  is_reference_case: boolean;
  is_synthetic_demo: boolean;
  intake: RedFlagIntake;
  telemetry: PoseTelemetry;
  assessment: ClinicalAssessment;
  trace: PipelineTrace;
  lifecycle_status?: string;
  has_uploaded_clip?: boolean;
  stage_events?: Array<{
    stage: string;
    status: string;
    detail?: string;
    nebius_job_id?: string;
    size_bytes?: number;
    ts?: string;
  }>;
}

export interface UploadUrlRequest {
  content_type: string;
  size_bytes: number;
  filename?: string;
}

export interface UploadUrlResponse {
  session_id: string;
  bucket: string;
  raw_key: string;
  upload_url: string;
  method: "PUT";
  required_headers: Record<string, string>;
  presign_expires_in_sec: number;
  object_ttl_hours: number;
  object_expires_at: string;
}

export interface DeleteSessionResponse {
  session_id: string;
  deleted: boolean;
  deleted_objects: number;
}

export type CareActionType =
  | "calendar_schedule"
  | "notion_log"
  | "gmail_report"
  | "clinician_booking"
  | "clinician_referral_email";

export type CareActionMode = "demo_workspace" | "user_oauth";
export type ComposioToolkit = "googlecalendar" | "notion" | "gmail";

export interface ComposioActionRequest {
  actions: CareActionType[];
  mode: CareActionMode;
  skeleton_only?: boolean;
  recipient_email?: string;
  clinic_name?: string;
  clinic_address?: string;
  clinic_phone?: string;
}

export interface ComposioActionResponse {
  session_id: string;
  mode: CareActionMode;
  user_id: string;
  receipts: PipelineTrace["composio"];
}

export interface ComposioAuthorizeRequest {
  toolkit: ComposioToolkit;
  callback_url?: string;
}

export interface ComposioAuthorizeResponse {
  session_id: string;
  toolkit: ComposioToolkit;
  user_id: string;
  redirect_url: string;
  is_demo_preview: boolean;
}

export interface VoicePageContext {
  route: "home" | "session" | "other";
  session_id?: string | null;
  protocol_id?: string | null;
  safety_status?: string | null;
  red_flag_override?: boolean;
  active_tab?: string | null;
  has_uploaded_clip?: boolean;
  has_analysis?: boolean;
  has_skeleton_video?: boolean;
  is_reference_case?: boolean;
  pending_delete_confirmation?: boolean;
  language: LanguageCode;
}

export interface VoiceToolCall {
  name: string;
  arguments: Record<string, unknown>;
}

export interface VoiceCommandRequest {
  transcript: string;
  language: LanguageCode;
  context: VoicePageContext;
}

export interface VoiceCommandResponse {
  spoken_reply: string;
  tool_calls: VoiceToolCall[];
  model: string;
  used_fallback: boolean;
  requires_confirmation: boolean;
}

export interface VoiceCapabilitiesResponse {
  speech_backend: "nebius_nvidia_gpu" | "browser_fallback";
  stt_model: string;
  tts_model: string;
  llm_model: string;
  gpu_speech_configured: boolean;
}

export type ClinicianSpecialtyFilter =
  | "auto"
  | "physical_therapy"
  | "orthopedics"
  | "urgent_care";

export interface ClinicianResult {
  id: string;
  name: string;
  specialty: string;
  category: "physical_therapy" | "orthopedics" | "urgent_care" | "clinic";
  phone: string | null;
  address: string;
  lat: number;
  lon: number;
  distance_km: number;
  source: "cms_nppes" | "openstreetmap" | "offline_demo";
  npi: string | null;
  directions_url: string;
  website_url?: string | null;
  search_website_url?: string | null;
  profile_url?: string | null;
}

export interface FallbackDirectoryLink {
  name: string;
  url: string;
  region: string;
}

export interface NearbyCliniciansResponse {
  query_label: string;
  center_lat: number;
  center_lon: number;
  specialty_focus: string;
  source: string;
  clinicians: ClinicianResult[];
  notice: string;
  fallback_directories: FallbackDirectoryLink[];
}

export interface VoiceSttResponse {
  transcript: string;
  language: LanguageCode;
  backend: string;
  model: string;
  latency_ms: number;
}
