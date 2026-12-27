from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

from schemas import (
    ClinicalAssessment,
    ClinicalCitation,
    ComputeTrace,
    FlaggedEvent,
    PipelineTrace,
    PoseMetrics,
    PoseQuality,
    PoseTelemetry,
    ProtocolId,
    RedFlagIntake,
    SessionDetail,
    StorageTrace,
    TavilyTrace,
    TokenFactoryCall,
)

CLINICAL_DOMAINS = [
    "nih.gov",
    "ncbi.nlm.nih.gov",
    "medlineplus.gov",
    "who.int",
    "choosept.com",
    "apta.org",
    "orthoinfo.aaos.org",
    "nhs.uk",
]

PROTOCOL_META: dict[ProtocolId, tuple[str, str, str, str, float, float]] = {
    "knee_mini_squat": (
        "Knee Flexion & Mini-Squat",
        "Peak knee flexion",
        "Left peak ROM",
        "Right peak ROM",
        60.0,
        115.0,
    ),
    "shoulder_abduction": (
        "Overhead Shoulder Abduction",
        "Peak shoulder abduction",
        "Left peak ROM",
        "Right peak ROM",
        150.0,
        180.0,
    ),
    "sit_to_stand_5x": (
        "5x Sit-to-Stand Fall-Risk Screen",
        "5-rep elapsed time",
        "Standing knee ext.",
        "Control score",
        0.0,
        12.0,
    ),
    "balance_hold": (
        "Single-Leg / Tandem Balance",
        "Hold duration",
        "Left hold",
        "Right hold",
        10.0,
        30.0,
    ),
}


@dataclass(frozen=True)
class SafetyGateResult:
    red_flag_override: bool
    safety_status: Literal["cleared", "stop"]
    triggered_flags: list[str]


def evaluate_red_flags(intake: RedFlagIntake) -> SafetyGateResult:
    """Deterministic code-level safety screen executed before any upload or LLM prompt."""
    flags: list[str] = []
    if intake.acute_trauma_or_pop:
        flags.append("Sudden pop or acute trauma")
    if intake.radiating_nerve_symptoms:
        flags.append("Radiating nerve pain, numbness, or weakness")
    if intake.calf_swelling_or_warmth:
        flags.append("Sudden calf swelling or warmth")
    if intake.unapproved_post_op:
        flags.append("Recent surgery without clinician exercise clearance")
    if intake.dizziness_or_chest_pain:
        flags.append("Dizziness, fainting, chest pain, or shortness of breath")
    if intake.pain_score >= 7:
        flags.append(f"Pain rated {intake.pain_score} / 10 (at or above 7 / 10 threshold)")

    if flags:
        return SafetyGateResult(
            red_flag_override=True,
            safety_status="stop",
            triggered_flags=flags,
        )
    return SafetyGateResult(
        red_flag_override=False,
        safety_status="cleared",
        triggered_flags=[],
    )


def enforce_post_ai_safety(
    assessment: ClinicalAssessment,
    gate: SafetyGateResult,
) -> ClinicalAssessment:
    """Hard post-AI override: red-flagged sessions may never expose exercise drills."""
    if not gate.red_flag_override:
        return assessment
    merged_flags = list(dict.fromkeys([*gate.triggered_flags, *assessment.triggered_flags]))
    return assessment.model_copy(
        update={
            "safety_status": "stop",
            "red_flag_override": True,
            "triggered_flags": merged_flags,
            "drills": [],
        }
    )


def build_initial_session_detail(
    session_id: str,
    intake: RedFlagIntake,
    gate: SafetyGateResult,
    urgent_citations: list[ClinicalCitation],
) -> SessionDetail:
    proto_name, metric_label, left_lbl, right_lbl, band_min, band_max = PROTOCOL_META[
        intake.protocol_id
    ]

    if gate.red_flag_override:
        flag_text = "; ".join(gate.triggered_flags)
        summary_en = (
            f"Because you reported ({flag_text}), RehabBridge halted movement recording and "
            "withheld all exercise drills. Seek a prompt in-person medical evaluation—especially "
            "if swelling, locking, numbness, or difficulty bearing weight worsens."
        )
        assessment = ClinicalAssessment(
            safety_status="stop",
            red_flag_override=True,
            triggered_flags=gate.triggered_flags,
            headline="Pause exercise and consult a licensed clinician.",
            plain_language_summary=summary_en,
            translations={
                "en": summary_en,
                "es": (
                    f"Debido a los signos de alerta ({flag_text}), RehabBridge detuvo la prueba y "
                    "ocultó todos los ejercicios. Solicite una evaluación médica presencial."
                ),
                "fr": (
                    f"En raison de signes d'alerte ({flag_text}), RehabBridge a suspendu tous les "
                    "exercices. Consultez rapidement un professionnel de santé."
                ),
                "hi": (
                    f"सुरक्षा संकेतों ({flag_text}) के कारण RehabBridge ने सभी व्यायाम रोक दिए हैं। "
                    "कृपया चिकित्सक से जांच कराएँ।"
                ),
                "ar": (
                    f"نظراً لوجود علامات تحذيرية ({flag_text})، أوقف RehabBridge جميع التمارين. "
                    "يرجى مراجعة طبيب مختص لتقييم الحالة."
                ),
            },
            observations=[],
            environment_hazards=[],
            drills=[],
            citations=urgent_citations,
            clinician_questions=[
                "Should I avoid loading this joint until an in-person exam rules out acute injury?",
                "Which urgent warning signs should prompt same-day emergency evaluation?",
            ],
        )
        assessment = enforce_post_ai_safety(assessment, gate)

        return SessionDetail(
            id=session_id,
            case_code="STOP",
            title=f"Safety stop screen — {proto_name}",
            protocol_name=proto_name,
            is_reference_case=False,
            is_synthetic_demo=False,
            intake=intake,
            telemetry=PoseTelemetry(
                session_id=session_id,
                protocol_id=intake.protocol_id,
                backend="safety_gate_short_circuit",
                model="skipped_before_gpu",
                fps=5,
                frame_count=0,
                duration_sec=0.0,
                quality=PoseQuality(
                    mean_confidence=0.0,
                    framing_ok=False,
                    usable_frame_ratio=0.0,
                    estimated_error_deg=4.0,
                    warnings=["GPU analysis skipped because red-flag safety check stopped the session."],
                ),
                metrics=PoseMetrics(
                    primary_metric_label="Session halted before movement",
                    left_label=left_lbl,
                    right_label=right_lbl,
                    left_peak_rom_deg=0.0,
                    right_peak_rom_deg=0.0,
                    asymmetry_delta_deg=0.0,
                    target_band_min_deg=band_min,
                    target_band_max_deg=band_max,
                    max_deviation_value=float(intake.pain_score),
                    max_deviation_label="Reported pain (/10)",
                    rep_count=0,
                    rep_peaks_sec=[],
                ),
                flagged_events=[
                    FlaggedEvent(
                        timestamp_sec=0.0,
                        code="red_flag_stop",
                        label="Safety gate triggered — exercises withheld",
                        severity="stop",
                        measured_value=float(intake.pain_score),
                        unit="pain / 10",
                    )
                ],
                keyframes=[],
                frames=[],
            ),
            assessment=assessment,
            trace=PipelineTrace(
                session_id=session_id,
                total_ms=12,
                is_synthetic_demo=False,
                storage=StorageTrace(
                    bucket="none",
                    raw_key="none (video upload blocked by safety gate)",
                    expires_at="not-uploaded",
                ),
                compute=ComputeTrace(
                    backend="skipped (deterministic safety gate)",
                    job_id="none",
                    preset="0 GPU seconds billed",
                    provision_ms=0,
                    run_ms=0,
                    est_cost_usd=0.0,
                ),
                token_factory=[
                    TokenFactoryCall(
                        role="safety_gate_deterministic_override",
                        model="no_llm_called",
                        latency_ms=0,
                        input_tokens=0,
                        output_tokens=0,
                    )
                ],
                tavily=TavilyTrace(
                    domains=CLINICAL_DOMAINS,
                    search_hits=len(urgent_citations),
                    extracted_pages=len(urgent_citations),
                ),
                composio=[],
            ),
        )

    cleared_summary = (
        "No red-flag symptoms were reported during the 15-second screen. This session is cleared "
        "for a short 15–30 second movement recording (up to 30 MB). Stop immediately if sharp "
        "pain, dizziness, locking, or numbness develops."
    )
    return SessionDetail(
        id=session_id,
        case_code="NEW",
        title=f"Cleared for recording — {proto_name}",
        protocol_name=proto_name,
        is_reference_case=False,
        is_synthetic_demo=False,
        intake=intake,
        telemetry=PoseTelemetry(
            session_id=session_id,
            protocol_id=intake.protocol_id,
            backend="awaiting_upload",
            model="pending",
            fps=5,
            frame_count=0,
            duration_sec=0.0,
            quality=PoseQuality(
                mean_confidence=0.0,
                framing_ok=False,
                usable_frame_ratio=0.0,
                estimated_error_deg=4.0,
                warnings=[],
            ),
            metrics=PoseMetrics(
                primary_metric_label=metric_label,
                left_label=left_lbl,
                right_label=right_lbl,
                left_peak_rom_deg=0.0,
                right_peak_rom_deg=0.0,
                asymmetry_delta_deg=0.0,
                target_band_min_deg=band_min,
                target_band_max_deg=band_max,
                max_deviation_value=0.0,
                max_deviation_label="Awaiting movement clip",
                rep_count=0,
                rep_peaks_sec=[],
            ),
            flagged_events=[],
            keyframes=[],
            frames=[],
        ),
        assessment=ClinicalAssessment(
            safety_status="cleared",
            red_flag_override=False,
            triggered_flags=[],
            headline="Safety check cleared — ready for your movement clip.",
            plain_language_summary=cleared_summary,
            translations={
                "en": cleared_summary,
                "es": "No se informaron signos de alerta. Esta sesión está habilitada para grabar un video corto de 15–30 segundos (máx. 30 MB).",
                "fr": "Aucun signe d'alerte signalé. Cette séance est prête pour un clip de 15–30 secondes (30 Mo max).",
                "hi": "कोई गंभीर चेतावनी संकेत नहीं मिले। यह सत्र 15–30 सेकंड का वीडियो रिकॉर्ड करने के लिए तैयार है।",
                "ar": "لم يتم الإبلاغ عن علامات تحذيرية. الجلسة جاهزة لتسجيل مقطع قصير مدته 15–30 ثانية.",
            },
            observations=[],
            environment_hazards=[],
            drills=[],
            citations=[],
            clinician_questions=[],
        ),
        trace=PipelineTrace(
            session_id=session_id,
            total_ms=4,
            is_synthetic_demo=False,
            storage=StorageTrace(
                bucket="pending-upload",
                raw_key=f"sessions/{session_id}/input.mp4",
                expires_at="24h-after-upload",
            ),
            compute=ComputeTrace(
                backend="awaiting_upload",
                job_id="none",
                preset="0 GPU seconds billed",
                provision_ms=0,
                run_ms=0,
                est_cost_usd=0.0,
            ),
            token_factory=[],
            tavily=TavilyTrace(domains=CLINICAL_DOMAINS, search_hits=0, extracted_pages=0),
            composio=[],
        ),
    )
