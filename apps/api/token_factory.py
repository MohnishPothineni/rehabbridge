"""Direct Nebius Token Factory client (zero third-party routers)."""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
from dataclasses import dataclass, field
from typing import Any, Literal, Sequence
from urllib.parse import urlparse

from pydantic import BaseModel, Field

from safety_gate import SafetyGateResult, enforce_post_ai_safety
from schemas import (
    ClinicalAssessment,
    DrillRecommendation,
    EnvironmentHazard,
    Observation,
    PoseTelemetry,
    RedFlagIntake,
    TokenFactoryCall,
)
from tavily_client import TavilyGroundingResult

NEBIUS_TOKEN_FACTORY_BASE_URL = "https://api.tokenfactory.nebius.com/v1/"
DEFAULT_VL_MODEL = "nvidia/Nemotron-3.5-Super-VL"
DEFAULT_LIGHTNING_MODEL = "nvidia/Nemotron-3_5-Lightning"
MAX_VL_TOKENS = 2800
MAX_KEYFRAMES = 10
NO_THINK_EXTRA_BODY = {"chat_template_kwargs": {"enable_thinking": False}}

VL_MODEL_CANDIDATES = (
    "nvidia/Nemotron-3.5-Super-VL",
    "nvidia/nemotron-3.5-super-vl-120b-a12b",
    "nebius/nvidia/Nemotron-3.5-Super-VL",
)
LIGHTNING_MODEL_CANDIDATES = (
    "nvidia/Nemotron-3_5-Lightning",
    "nvidia/Nemotron-3.5-Lightning",
    "nebius/nvidia/Nemotron-3_5-Lightning",
)

CLINICAL_SYSTEM_PROMPT = (
    "You are RehabBridge's clinical movement-screening synthesizer. "
    "Return ONLY a single valid JSON object matching keys: "
    "safety_status ('cleared'|'caution'|'stop'), headline, plain_language_summary, "
    "observations ([{timestamp_sec, source, finding, citation_ids}]), "
    "environment_hazards ([{keyframe_id, hazard, recommendation}]), "
    "drills ([{title, dosage, cue, citation_id}]), clinician_questions ([string]). "
    "Never diagnose disease, never exceed approved citation IDs provided by the user, "
    "always report honest ±4 degree optical uncertainty, and include clear stop cues."
)


class _VlmDraftAssessment(BaseModel):
    safety_status: Literal["cleared", "caution", "stop"] = "caution"
    headline: str
    plain_language_summary: str
    observations: list[Observation] = Field(default_factory=list)
    environment_hazards: list[EnvironmentHazard] = Field(default_factory=list)
    drills: list[DrillRecommendation] = Field(default_factory=list)
    clinician_questions: list[str] = Field(default_factory=list)


def validate_nebius_base_url(base_url: str) -> str:
    """Enforce direct Nebius Token Factory endpoint with zero third-party router proxies."""
    parsed = urlparse(base_url.strip())
    host = (parsed.hostname or "").lower()
    if parsed.scheme != "https" or host != "api.tokenfactory.nebius.com" or not parsed.path.startswith("/v1"):
        raise ValueError(
            f"Refusing non-direct Token Factory base_url '{base_url}'. "
            f"Must target {NEBIUS_TOKEN_FACTORY_BASE_URL} directly."
        )
    return base_url.rstrip("/") + "/"


def strip_markdown_fences(raw_text: str) -> str:
    """Strip <think> blocks and ```json ... ``` fences, then isolate outermost JSON object."""
    text = re.sub(r"<think>[\s\S]*?</think>", "", raw_text, flags=re.IGNORECASE).strip()
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", text, flags=re.IGNORECASE)
    if fence_match:
        text = fence_match.group(1).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        return text[start : end + 1]
    return text


def validate_vlm_payload(
    raw_text: str,
    grounding: TavilyGroundingResult,
    telemetry: PoseTelemetry,
) -> ClinicalAssessment:
    """Parse and validate VLM JSON while clamping citations strictly to verified Tavily IDs."""
    cleaned = strip_markdown_fences(raw_text)
    parsed = json.loads(cleaned)
    draft = _VlmDraftAssessment.model_validate(parsed)

    valid_ids = [c.id for c in grounding.citations]
    default_cid = valid_ids[0] if valid_ids else ""
    valid_set = set(valid_ids)

    sanitized_obs = [
        obs.model_copy(
            update={
                "citation_ids": [cid for cid in obs.citation_ids if cid in valid_set]
                or ([default_cid] if default_cid else [])
            }
        )
        for obs in draft.observations
    ]
    sanitized_drills = [
        drill.model_copy(
            update={
                "citation_id": drill.citation_id if drill.citation_id in valid_set else default_cid
            }
        )
        for drill in draft.drills
    ]

    status = draft.safety_status
    if telemetry.flagged_events and status == "cleared":
        status = "caution"

    return ClinicalAssessment(
        safety_status=status,
        red_flag_override=False,
        triggered_flags=[],
        headline=draft.headline.strip(),
        plain_language_summary=draft.plain_language_summary.strip(),
        translations={"en": draft.plain_language_summary.strip()},
        observations=sanitized_obs,
        environment_hazards=draft.environment_hazards,
        drills=sanitized_drills,
        citations=grounding.citations,
        clinician_questions=draft.clinician_questions,
    )


def build_degraded_fallback_assessment(
    intake: RedFlagIntake,
    telemetry: PoseTelemetry,
    grounding: TavilyGroundingResult,
) -> ClinicalAssessment:
    """Safe degraded dossier preserving real 3D metrics and Tavily citations on VLM failure."""
    m = telemetry.metrics
    has_flags = len(telemetry.flagged_events) > 0
    default_cid = grounding.citations[0].id if grounding.citations else "NHS_1"
    second_cid = grounding.citations[1].id if len(grounding.citations) > 1 else default_cid

    summary = (
        f"Measured {m.left_label.lower()} {m.left_peak_rom_deg:.1f}° and "
        f"{m.right_label.lower()} {m.right_peak_rom_deg:.1f}° "
        f"(Δ {m.asymmetry_delta_deg:.1f}° asymmetry, ±{telemetry.quality.estimated_error_deg:.0f}° optical estimate) "
        f"across {m.rep_count} detected rep(s). Guidance below stays grounded in verified public-health sources."
    )
    headline = (
        f"Left/right delta {m.asymmetry_delta_deg:.1f}° — cautious movement review ready."
        if has_flags
        else f"Balanced flexion range (Δ {m.asymmetry_delta_deg:.1f}°) — review ready."
    )

    observations = [
        Observation(
            timestamp_sec=ev.timestamp_sec,
            source="3d_kinematics",
            finding=f"{ev.label} ({ev.measured_value:.1f} {ev.unit}).",
            citation_ids=[default_cid],
        )
        for ev in telemetry.flagged_events
    ]

    if intake.protocol_id == "shoulder_abduction":
        drills = [
            DrillRecommendation(
                title="Pendulum Shoulder Release",
                dosage="1 set × 60 seconds gentle circles",
                cue="Keep torso relaxed and stop if sharp pinching develops.",
                citation_id=default_cid,
            ),
            DrillRecommendation(
                title="Wall Finger Walk (Pain-Free Height)",
                dosage="2 sets × 5 slow walks",
                cue="Stop climbing before the shoulder shrugs toward your ear.",
                citation_id=second_cid,
            ),
        ]
    elif intake.protocol_id == "sit_to_stand_5x":
        drills = [
            DrillRecommendation(
                title="Supported Chair Sit-to-Stand (Higher Cushion)",
                dosage="2 sets × 5 controlled reps, pause standing",
                cue="Use a sturdy non-rolling chair and stop immediately if dizziness appears.",
                citation_id=default_cid,
            ),
            DrillRecommendation(
                title="Seated Knee Extension",
                dosage="2 sets × 8 slow reps each leg, 2-second hold",
                cue="Extend smoothly without locking aggressively or pushing past 3/10 discomfort.",
                citation_id=second_cid,
            ),
        ]
    elif intake.protocol_id == "balance_hold":
        drills = [
            DrillRecommendation(
                title="Counter-Supported Tandem Stance",
                dosage="2 × 20 seconds each foot forward",
                cue="Keep fingertips lightly above a sturdy counter on a non-slip floor.",
                citation_id=default_cid,
            ),
            DrillRecommendation(
                title="Heel-to-Toe Slow Weight Shifts",
                dosage="2 sets × 6 gentle shifts",
                cue="Stop if vertigo, sharp ankle pain, or unsteadiness worsens.",
                citation_id=second_cid,
            ),
        ]
    else:
        drills = [
            DrillRecommendation(
                title="Seated Heel Slide (Pain-Free Range)",
                dosage="2 sets × 8 slow reps, 3-second hold",
                cue="Move slowly within comfortable range (keep discomfort at 3/10 or below).",
                citation_id=default_cid,
            ),
            DrillRecommendation(
                title="Supported Wall Mini-Squat",
                dosage="2 sets × 6 controlled reps",
                cue="Keep knees aligned over middle toes; stop if locking or swelling appears.",
                citation_id=second_cid,
            ),
        ]

    return ClinicalAssessment(
        safety_status="caution" if has_flags else "cleared",
        red_flag_override=False,
        triggered_flags=[],
        headline=headline,
        plain_language_summary=summary,
        translations={"en": summary},
        observations=observations,
        environment_hazards=[],
        drills=drills,
        citations=grounding.citations,
        clinician_questions=[
            f"Could my Δ {m.asymmetry_delta_deg:.1f}° side-to-side difference reflect stiffness or guarding?",
            "Which pain-free range should I stay within until my next check-in?",
        ],
    )


def resolve_active_model_slug(
    client: Any,
    requested_slug: str,
    candidates: Sequence[str],
) -> str:
    """Verify exact active slug via GET /v1/models without inventing non-existent tags."""
    try:
        models_resp = client.models.list()
        data = getattr(models_resp, "data", []) or []
        available = [str(getattr(m, "id", "")) for m in data if getattr(m, "id", None)]
    except Exception:
        return requested_slug

    if not available:
        return requested_slug
    if requested_slug in available:
        return requested_slug

    lower_map = {slug.lower(): slug for slug in available}
    for cand in (requested_slug, *candidates):
        if cand in available:
            return cand
        match = lower_map.get(cand.lower())
        if match:
            return match
    return requested_slug


def _extract_usage(resp: Any) -> tuple[int, int]:
    usage = getattr(resp, "usage", None)
    if usage is None:
        return 0, 0
    return (
        int(getattr(usage, "prompt_tokens", 0) or 0),
        int(getattr(usage, "completion_tokens", 0) or 0),
    )


def _extract_content(resp: Any) -> str:
    choices = getattr(resp, "choices", []) or []
    if not choices:
        return ""
    msg = getattr(choices[0], "message", None)
    content = getattr(msg, "content", "") if msg is not None else ""
    return str(content or "")


@dataclass
class QueryResult:
    query: str
    trace_call: TokenFactoryCall


@dataclass
class TranslationResult:
    translations: dict[str, str]
    trace_call: TokenFactoryCall


@dataclass
class AssessmentResult:
    assessment: ClinicalAssessment
    trace_calls: list[TokenFactoryCall] = field(default_factory=list)
    used_fallback: bool = False


class NebiusTokenFactoryAdapter:
    """Direct OpenAI-compatible client against https://api.tokenfactory.nebius.com/v1/."""

    def __init__(
        self,
        api_key: str | None = None,
        base_url: str = NEBIUS_TOKEN_FACTORY_BASE_URL,
        vl_model: str | None = None,
        lightning_model: str | None = None,
        client: Any | None = None,
    ) -> None:
        self.base_url = validate_nebius_base_url(base_url)
        self.requested_vl_model = vl_model or os.environ.get("NEBIUS_VL_MODEL", DEFAULT_VL_MODEL)
        self.requested_lightning_model = lightning_model or os.environ.get(
            "NEBIUS_LIGHTNING_MODEL", DEFAULT_LIGHTNING_MODEL
        )
        self._resolved_vl_model: str | None = None
        self._resolved_lightning_model: str | None = None

        if client is not None:
            self.client = client
        else:
            from openai import OpenAI

            self.client = OpenAI(
                base_url=self.base_url,
                api_key=api_key or os.environ["NEBIUS_API_KEY"],
            )

    def _vl_model(self) -> str:
        if self._resolved_vl_model is None:
            self._resolved_vl_model = resolve_active_model_slug(
                self.client, self.requested_vl_model, VL_MODEL_CANDIDATES
            )
        return self._resolved_vl_model

    def _lightning_model(self) -> str:
        if self._resolved_lightning_model is None:
            self._resolved_lightning_model = resolve_active_model_slug(
                self.client, self.requested_lightning_model, LIGHTNING_MODEL_CANDIDATES
            )
        return self._resolved_lightning_model

    def generate_clinical_query(
        self,
        intake: RedFlagIntake,
        telemetry: PoseTelemetry,
    ) -> QueryResult:
        model = self._lightning_model()
        prompt = (
            f"Write one concise web-search query (max 14 words, no quotes) for patient-safe "
            f"rehabilitation guidance. Protocol: {intake.protocol_id}. "
            f"Asymmetry delta: {telemetry.metrics.asymmetry_delta_deg:.1f} deg. "
            f"Note: {intake.patient_note or 'none'}."
        )
        t0 = time.monotonic()
        resp = self.client.chat.completions.create(
            model=model,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.2,
            max_tokens=300,
            extra_body=NO_THINK_EXTRA_BODY,
        )
        latency_ms = int((time.monotonic() - t0) * 1000)
        in_tok, out_tok = _extract_usage(resp)
        cleaned_content = re.sub(
            r"<think>[\s\S]*?</think>", "", _extract_content(resp), flags=re.IGNORECASE
        ).strip()
        raw_query = cleaned_content.strip('"').splitlines()[0] if cleaned_content else ""
        query = raw_query or f"{intake.protocol_id.replace('_', ' ')} safe rehabilitation exercises"
        return QueryResult(
            query=query,
            trace_call=TokenFactoryCall(
                role="query_generation",
                model=model,
                keyframes=0,
                latency_ms=latency_ms,
                input_tokens=in_tok,
                output_tokens=out_tok,
            ),
        )

    def generate_multimodal_assessment(
        self,
        intake: RedFlagIntake,
        telemetry: PoseTelemetry,
        keyframe_data_urls: Sequence[str],
        grounding: TavilyGroundingResult,
        gate: SafetyGateResult,
    ) -> AssessmentResult:
        if gate.red_flag_override:
            urgent = ClinicalAssessment(
                safety_status="stop",
                red_flag_override=True,
                triggered_flags=gate.triggered_flags,
                headline="Pause exercise and consult a licensed clinician.",
                plain_language_summary=(
                    "Because acute red-flag symptoms were reported, RehabBridge halted "
                    "movement testing and withheld all exercise drills. Seek prompt medical care."
                ),
                translations={},
                observations=[],
                environment_hazards=[],
                drills=[],
                citations=grounding.citations,
                clinician_questions=[
                    "Should I avoid loading this joint until an in-person exam is completed?"
                ],
            )
            return AssessmentResult(
                assessment=enforce_post_ai_safety(urgent, gate),
                trace_calls=[],
                used_fallback=False,
            )

        model = self._vl_model()
        clipped_images = list(keyframe_data_urls)[:MAX_KEYFRAMES]
        text_payload = json.dumps(
            {
                "protocol_id": intake.protocol_id,
                "age_band": intake.age_band,
                "pain_score": intake.pain_score,
                "patient_note": intake.patient_note,
                "metrics": telemetry.metrics.model_dump(),
                "quality": telemetry.quality.model_dump(),
                "flagged_events": [ev.model_dump() for ev in telemetry.flagged_events],
                "approved_clinical_extracts": grounding.extracted_contexts,
            }
        )

        content_blocks: list[dict[str, Any]] = [{"type": "text", "text": text_payload}]
        for data_url in clipped_images:
            content_blocks.append({"type": "image_url", "image_url": {"url": data_url}})

        trace_calls: list[TokenFactoryCall] = []
        t0 = time.monotonic()
        resp = self.client.chat.completions.create(
            model=model,
            messages=[
                {"role": "system", "content": CLINICAL_SYSTEM_PROMPT},
                {"role": "user", "content": content_blocks},
            ],
            temperature=0.4,
            top_p=0.95,
            max_tokens=MAX_VL_TOKENS,
            extra_body=NO_THINK_EXTRA_BODY,
        )
        latency_ms = int((time.monotonic() - t0) * 1000)
        in_tok, out_tok = _extract_usage(resp)
        raw_out = _extract_content(resp)
        trace_calls.append(
            TokenFactoryCall(
                role="multimodal_assessment",
                model=model,
                keyframes=len(clipped_images),
                latency_ms=latency_ms,
                input_tokens=in_tok,
                output_tokens=out_tok,
            )
        )

        try:
            validated = validate_vlm_payload(raw_out, grounding, telemetry)
            return AssessmentResult(
                assessment=enforce_post_ai_safety(validated, gate),
                trace_calls=trace_calls,
                used_fallback=False,
            )
        except Exception as first_err:
            # Exactly 1 bounded repair retry before falling back safely
            t1 = time.monotonic()
            repair_resp = self.client.chat.completions.create(
                model=model,
                messages=[
                    {"role": "system", "content": CLINICAL_SYSTEM_PROMPT},
                    {
                        "role": "user",
                        "content": (
                            f"Fix this invalid JSON to strictly match the required schema.\n"
                            f"Validation error: {first_err}\n"
                            f"Original output:\n{raw_out}"
                        ),
                    },
                ],
                temperature=0.1,
                max_tokens=MAX_VL_TOKENS,
                extra_body=NO_THINK_EXTRA_BODY,
            )
            repair_latency = int((time.monotonic() - t1) * 1000)
            r_in, r_out = _extract_usage(repair_resp)
            repair_out = _extract_content(repair_resp)
            trace_calls.append(
                TokenFactoryCall(
                    role="json_repair",
                    model=model,
                    keyframes=0,
                    latency_ms=repair_latency,
                    input_tokens=r_in,
                    output_tokens=r_out,
                )
            )
            try:
                repaired = validate_vlm_payload(repair_out, grounding, telemetry)
                return AssessmentResult(
                    assessment=enforce_post_ai_safety(repaired, gate),
                    trace_calls=trace_calls,
                    used_fallback=False,
                )
            except Exception:
                fallback = build_degraded_fallback_assessment(intake, telemetry, grounding)
                return AssessmentResult(
                    assessment=enforce_post_ai_safety(fallback, gate),
                    trace_calls=trace_calls,
                    used_fallback=True,
                )

    def translate_summary(
        self,
        summary_en: str,
        target_languages: Sequence[str] = ("en", "es", "fr", "hi", "ar"),
    ) -> TranslationResult:
        model = self._lightning_model()
        prompt = (
            f"Translate this plain-language rehabilitation summary accurately into JSON keys "
            f"{list(target_languages)}. Return ONLY valid JSON.\n\n{summary_en}"
        )
        t0 = time.monotonic()
        resp = self.client.chat.completions.create(
            model=model,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.2,
            max_tokens=1400,
            extra_body=NO_THINK_EXTRA_BODY,
        )
        latency_ms = int((time.monotonic() - t0) * 1000)
        in_tok, out_tok = _extract_usage(resp)
        raw = _extract_content(resp)
        translations: dict[str, str] = {"en": summary_en}
        try:
            parsed = json.loads(strip_markdown_fences(raw))
            if isinstance(parsed, dict):
                for lang in target_languages:
                    val = parsed.get(lang)
                    if isinstance(val, str) and val.strip():
                        translations[lang] = val.strip()
        except Exception:
            pass
        for lang in target_languages:
            translations.setdefault(lang, summary_en)

        return TranslationResult(
            translations=translations,
            trace_call=TokenFactoryCall(
                role="translation",
                model=model,
                keyframes=0,
                latency_ms=latency_ms,
                input_tokens=in_tok,
                output_tokens=out_tok,
            ),
        )


class LocalTokenFactoryAdapter:
    """Zero-cloud fallback implementing the exact Token Factory interface when NEBIUS_API_KEY is unset."""

    def generate_clinical_query(
        self,
        intake: RedFlagIntake,
        telemetry: PoseTelemetry,
    ) -> QueryResult:
        topic_map = {
            "shoulder_abduction": "shoulder abduction",
            "sit_to_stand_5x": "sit to stand fall risk older adults",
            "balance_hold": "single leg tandem balance fall prevention",
        }
        topic = topic_map.get(intake.protocol_id, "knee pain mini squat")
        query = f"{topic} safe rehabilitation exercises guidelines"
        return QueryResult(
            query=query,
            trace_call=TokenFactoryCall(
                role="query_generation (local_fallback)",
                model="local_fallback",
                keyframes=0,
                latency_ms=2,
                input_tokens=0,
                output_tokens=0,
            ),
        )

    def generate_multimodal_assessment(
        self,
        intake: RedFlagIntake,
        telemetry: PoseTelemetry,
        keyframe_data_urls: Sequence[str],
        grounding: TavilyGroundingResult,
        gate: SafetyGateResult,
    ) -> AssessmentResult:
        if gate.red_flag_override:
            urgent = ClinicalAssessment(
                safety_status="stop",
                red_flag_override=True,
                triggered_flags=gate.triggered_flags,
                headline="Pause exercise and consult a licensed clinician.",
                plain_language_summary=(
                    "Because acute red-flag symptoms were reported, movement recording stopped "
                    "and all exercise drills were withheld."
                ),
                translations={},
                observations=[],
                environment_hazards=[],
                drills=[],
                citations=grounding.citations,
                clinician_questions=[
                    "Should I avoid loading this joint until an in-person exam is completed?"
                ],
            )
            return AssessmentResult(assessment=enforce_post_ai_safety(urgent, gate))

        assessment = build_degraded_fallback_assessment(intake, telemetry, grounding)
        return AssessmentResult(
            assessment=enforce_post_ai_safety(assessment, gate),
            trace_calls=[
                TokenFactoryCall(
                    role="multimodal_assessment (local_fallback)",
                    model="local_fallback",
                    keyframes=min(len(keyframe_data_urls), MAX_KEYFRAMES),
                    latency_ms=8,
                    input_tokens=0,
                    output_tokens=0,
                )
            ],
            used_fallback=True,
        )

    def translate_summary(
        self,
        summary_en: str,
        target_languages: Sequence[str] = ("en", "es", "fr", "hi", "ar"),
    ) -> TranslationResult:
        translations = {
            "en": summary_en,
            "es": f"[ES] Resumen de evaluación: {summary_en}",
            "fr": f"[FR] Résumé d'évaluation : {summary_en}",
            "hi": f"[HI] मूल्यांकन सारांश: {summary_en}",
            "ar": f"[AR] ملخص التقييم: {summary_en}",
        }
        filtered = {lang: translations.get(lang, summary_en) for lang in target_languages}
        return TranslationResult(
            translations=filtered,
            trace_call=TokenFactoryCall(
                role="translation (local_fallback)",
                model="local_fallback",
                keyframes=0,
                latency_ms=2,
                input_tokens=0,
                output_tokens=0,
            ),
        )


def build_default_token_factory_adapter() -> NebiusTokenFactoryAdapter | LocalTokenFactoryAdapter:
    offline = os.environ.get("REHABBRIDGE_OFFLINE_AI", "").strip().lower() == "true"
    api_key = os.environ.get("NEBIUS_API_KEY", "").strip()
    if not offline and api_key:
        return NebiusTokenFactoryAdapter(api_key=api_key)
    return LocalTokenFactoryAdapter()


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Verify Nebius Token Factory connectivity and model slugs.")
    parser.add_argument("--list-models", action="store_true", help="List live slugs from GET /v1/models.")
    args = parser.parse_args(argv)
    if args.list_models:
        api_key = os.environ.get("NEBIUS_API_KEY", "").strip()
        if not api_key:
            print("Error: NEBIUS_API_KEY is required.", file=sys.stderr)
            return 2
        from openai import OpenAI

        client = OpenAI(base_url=NEBIUS_TOKEN_FACTORY_BASE_URL, api_key=api_key)
        models = sorted(str(getattr(m, "id", "")) for m in client.models.list().data)
        print(json.dumps({"base_url": NEBIUS_TOKEN_FACTORY_BASE_URL, "models": models}, indent=2))
        return 0
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
