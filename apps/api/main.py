from __future__ import annotations

import asyncio
import base64
import json
import os
import secrets
import threading
import time
from pathlib import Path
from typing import Any, Optional

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response, StreamingResponse

from adapters import ExternalAdapters
from cases_data import REFERENCE_CASES, list_case_summaries
from db import SessionStore, is_timestamp_expired, utc_now_iso
from safety_gate import (
    build_initial_session_detail,
    enforce_post_ai_safety,
    evaluate_red_flags,
)
from clinicians_client import LocalDemoClinicianAdapter
from composio_adapter import RedFlagActionBlockedError, resolve_target_user_id
from schemas import (
    ClinicalAssessment,
    ClinicianSpecialtyFilter,
    ComposioActionRequest,
    ComposioActionResponse,
    ComposioAuthorizeRequest,
    ComposioAuthorizeResponse,
    ComputeTrace,
    DeleteSessionResponse,
    LanguageCode,
    NearbyCliniciansResponse,
    ProtocolId,
    RedFlagIntake,
    ReferenceCaseSummary,
    SessionDetail,
    StorageTrace,
    TavilyTrace,
    TokenFactoryCall,
    UploadUrlRequest,
    UploadUrlResponse,
    VoiceCapabilitiesResponse,
    VoiceCommandRequest,
    VoiceCommandResponse,
    VoiceSttResponse,
    VoiceTtsRequest,
)
from speech_client import (
    DisabledGpuSpeechAdapter,
    MAX_AUDIO_UPLOAD_BYTES,
    SpeechServiceUnavailableError,
)
from voice_agent import LocalVoiceCommandAdapter
from tavily_client import APPROVED_CLINICAL_DOMAINS, LocalClinicalTavilyAdapter
from token_factory import (
    MAX_KEYFRAMES,
    LocalTokenFactoryAdapter,
    build_degraded_fallback_assessment,
)
from storage import (
    InvalidUploadSizeError,
    LocalDiskStorageAdapter,
    OBJECT_TTL_HOURS,
    PRESIGN_TTL_SEC,
    PayloadTooLargeError,
    UnsupportedMediaTypeError,
    UploadVerificationError,
    _ttl_expiry_iso,
    normalize_video_content_type,
    session_input_key,
    validate_upload_size,
)


ACTIVE_ANALYSIS_STATUSES = frozenset(
    {
        "queued",
        "gpu_provisioning",
        "gpu_running",
        "tavily_retrieval",
        "nemotron_reasoning",
    }
)


def create_app(
    db_path: str | Path | None = None,
    adapters: ExternalAdapters | None = None,
    gpu_rate_limit_per_hour: int | None = None,
    trust_proxy_headers: bool | None = None,
    session_ttl_hours: int = OBJECT_TTL_HOURS,
    sweep_interval_sec: float = 300.0,
) -> FastAPI:
    store = SessionStore(db_path=db_path)
    ports = adapters or ExternalAdapters.default()
    rate_limit = (
        gpu_rate_limit_per_hour
        if gpu_rate_limit_per_hour is not None
        else int(os.environ.get("GPU_JOBS_PER_IP_PER_HOUR", "5"))
    )
    trust_proxy = (
        trust_proxy_headers
        if trust_proxy_headers is not None
        else os.environ.get("TRUST_PROXY_HEADERS", "false").strip().lower()
        in ("1", "true", "yes")
    )
    sweep_lock = threading.Lock()
    last_sweep_state = {"ts": 0.0}

    api = FastAPI(
        title="RehabBridge API",
        version="0.2.0",
        description="Reference-case, safety-gate, and movement-screening orchestrator for RehabBridge (Apache-2.0).",
    )
    api.state.store = store
    api.state.adapters = ports

    default_origins = ["http://localhost:3000", "http://127.0.0.1:3000"]
    extra_origins = [
        o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()
    ]

    api.add_middleware(
        CORSMiddleware,
        allow_origins=default_origins + extra_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["*"],
    )

    def _storage_object_exists(raw_key: str) -> bool:
        if not hasattr(ports.storage, "object_exists"):
            return False
        try:
            return bool(ports.storage.object_exists(raw_key))
        except Exception:
            return False

    def _resolve_download_url(raw_key: str, base_url: str) -> str | None:
        if not hasattr(ports.storage, "presign_download"):
            return None
        url = ports.storage.presign_download(raw_key)
        if url.startswith("/"):
            return f"{base_url}{url}"
        return url

    def _session_has_uploaded_clip(session_id: str, detail: SessionDetail) -> bool:
        candidates: list[str] = []
        raw_key = detail.trace.storage.raw_key
        if raw_key and raw_key.startswith(f"sessions/{session_id}/"):
            candidates.append(raw_key)
        for fallback_key in (
            f"sessions/{session_id}/input.mp4",
            f"sessions/{session_id}/input.mov",
            f"sessions/{session_id}/input.webm",
        ):
            if fallback_key not in candidates:
                candidates.append(fallback_key)
        return any(_storage_object_exists(key) for key in candidates)

    def _hydrate_session_detail(
        session_id: str, meta: dict[str, Any], base_url: str
    ) -> SessionDetail:
        detail: SessionDetail = meta["detail"]
        status = str(meta["status"])
        stage_events = list(meta["stage_events"])
        has_clip = (
            False
            if status == "halted_red_flag"
            else _session_has_uploaded_clip(session_id, detail)
        )
        telemetry = detail.telemetry
        if (
            status == "complete"
            or telemetry.video_url is not None
            or telemetry.skeleton_video_url is not None
        ):
            playback_key = f"sessions/{session_id}/playback.mp4"
            skeleton_key = f"sessions/{session_id}/skeleton.mp4"
            video_url = telemetry.video_url
            skeleton_url = telemetry.skeleton_video_url
            if _storage_object_exists(playback_key):
                fresh_video = _resolve_download_url(playback_key, base_url)
                if fresh_video is not None:
                    video_url = fresh_video
            if _storage_object_exists(skeleton_key):
                fresh_skel = _resolve_download_url(skeleton_key, base_url)
                if fresh_skel is not None:
                    skeleton_url = fresh_skel
            if (
                video_url != telemetry.video_url
                or skeleton_url != telemetry.skeleton_video_url
            ):
                telemetry = telemetry.model_copy(
                    update={
                        "video_url": video_url,
                        "skeleton_video_url": skeleton_url,
                    }
                )
        return detail.model_copy(
            update={
                "telemetry": telemetry,
                "lifecycle_status": status,
                "has_uploaded_clip": has_clip,
                "stage_events": stage_events,
            }
        )

    def _sweep_expired_sessions(force: bool = False) -> list[str]:
        now_mono = time.monotonic()
        with sweep_lock:
            if not force and last_sweep_state["ts"] > 0 and (now_mono - last_sweep_state["ts"]) < sweep_interval_sec:
                return []
            last_sweep_state["ts"] = now_mono
        purged = store.purge_expired_sessions(
            delete_storage_fn=ports.storage.delete_session_prefix,
            ttl_hours=session_ttl_hours,
            protected_ids=set(REFERENCE_CASES.keys()),
        )
        if isinstance(ports.storage, LocalDiskStorageAdapter):
            ports.storage.purge_expired_session_dirs(ttl_hours=session_ttl_hours)
        return purged

    def _purge_if_session_expired(
        session_id: str, meta: dict[str, Any] | None
    ) -> dict[str, Any] | None:
        if meta is None:
            return None
        created_at = meta.get("created_at")
        if created_at and is_timestamp_expired(str(created_at), ttl_hours=session_ttl_hours):
            try:
                ports.storage.delete_session_prefix(session_id)
            except Exception:
                pass
            store.delete_session(session_id)
            return None
        return meta

    _sweep_expired_sessions(force=True)

    @api.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok", "service": "rehabbridge-api"}

    @api.post("/api/voice/command", response_model=VoiceCommandResponse)
    def run_voice_command(req: VoiceCommandRequest) -> VoiceCommandResponse:
        agent = ports.voice_agent or LocalVoiceCommandAdapter()
        try:
            return agent.interpret_command(req)
        except Exception:
            return LocalVoiceCommandAdapter().interpret_command(req)

    @api.get("/api/voice/capabilities", response_model=VoiceCapabilitiesResponse)
    def get_voice_capabilities() -> VoiceCapabilitiesResponse:
        speech = ports.speech or DisabledGpuSpeechAdapter()
        agent = ports.voice_agent or LocalVoiceCommandAdapter()
        llm_model = str(getattr(agent, "requested_model", "local_voice_fallback"))
        backend = (
            "nebius_nvidia_gpu"
            if speech.speech_backend == "nebius_nvidia_gpu"
            else "browser_fallback"
        )
        return VoiceCapabilitiesResponse(
            speech_backend=backend,
            stt_model=speech.stt_model,
            tts_model=speech.tts_model,
            llm_model=llm_model,
            gpu_speech_configured=bool(speech.is_gpu_configured),
        )

    @api.post("/api/voice/stt", response_model=VoiceSttResponse)
    async def run_voice_stt(
        request: Request,
        language: LanguageCode = "en",
    ) -> VoiceSttResponse:
        audio_bytes = await request.body()
        if not audio_bytes:
            raise HTTPException(status_code=422, detail="Audio payload must not be empty.")
        if len(audio_bytes) > MAX_AUDIO_UPLOAD_BYTES:
            raise HTTPException(
                status_code=413,
                detail="Audio payload exceeds the 10 MB maximum size.",
            )
        speech = ports.speech or DisabledGpuSpeechAdapter()
        content_type = request.headers.get("content-type", "audio/webm")
        try:
            return speech.transcribe_audio(
                audio_bytes=audio_bytes,
                content_type=content_type,
                language=language,
            )
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        except OverflowError as exc:
            raise HTTPException(status_code=413, detail=str(exc)) from exc
        except SpeechServiceUnavailableError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc

    @api.post("/api/voice/tts")
    def run_voice_tts(req: VoiceTtsRequest) -> Response:
        speech = ports.speech or DisabledGpuSpeechAdapter()
        try:
            audio_bytes, media_type = speech.synthesize_speech(
                text=req.text,
                language=req.language,
            )
        except SpeechServiceUnavailableError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        return Response(
            content=audio_bytes,
            media_type=media_type,
            headers={"X-RehabBridge-Speech-Backend": speech.speech_backend},
        )

    @api.get("/api/cases", response_model=list[ReferenceCaseSummary])
    def get_cases() -> list[ReferenceCaseSummary]:
        return list_case_summaries()

    @api.get("/api/cases/{case_id}", response_model=SessionDetail)
    def get_case(case_id: str) -> SessionDetail:
        case = REFERENCE_CASES.get(case_id)
        if case is None:
            raise HTTPException(
                status_code=404, detail=f"Reference case '{case_id}' not found."
            )
        return case

    @api.post("/api/sessions", response_model=SessionDetail, status_code=201)
    def create_session(intake: RedFlagIntake) -> SessionDetail:
        _sweep_expired_sessions()
        if not intake.consent_24h_delete:
            raise HTTPException(
                status_code=422,
                detail="Explicit 24-hour auto-delete consent is required before starting a screening.",
            )

        session_id = f"s_{secrets.token_urlsafe(12)}"
        gate = evaluate_red_flags(intake)
        urgent_citations = []
        tavily_trace_override: TavilyTrace | None = None
        if gate.red_flag_override:
            if hasattr(ports.tavily, "retrieve_clinical_guidance"):
                topic = "shoulder" if intake.protocol_id == "shoulder_abduction" else "knee"
                try:
                    g_res = ports.tavily.retrieve_clinical_guidance(
                        query=f"urgent red flags when to see doctor {topic} pain pop swelling numbness",
                        protocol_id=intake.protocol_id,
                        urgent_only=True,
                    )
                    urgent_citations = g_res.citations
                    tavily_trace_override = TavilyTrace(
                        domains=g_res.domains,
                        search_hits=g_res.search_hits,
                        extracted_pages=g_res.extracted_pages,
                    )
                except Exception:
                    urgent_citations = ports.tavily.fetch_urgent_triage(intake.protocol_id)
            else:
                urgent_citations = ports.tavily.fetch_urgent_triage(intake.protocol_id)
        detail = build_initial_session_detail(
            session_id=session_id,
            intake=intake,
            gate=gate,
            urgent_citations=urgent_citations,
        )
        if gate.red_flag_override:
            updated_trace = (
                detail.trace.model_copy(update={"tavily": tavily_trace_override})
                if tavily_trace_override is not None
                else detail.trace
            )
            detail = detail.model_copy(
                update={
                    "assessment": enforce_post_ai_safety(detail.assessment, gate),
                    "trace": updated_trace,
                }
            )
            status = "halted_red_flag"
            stage_event = {
                "stage": "safety_gate",
                "status": "stop",
                "ts": utc_now_iso(),
                "flags": gate.triggered_flags,
            }
        else:
            status = "awaiting_upload"
            stage_event = {
                "stage": "safety_gate",
                "status": "cleared",
                "ts": utc_now_iso(),
            }

        detail = detail.model_copy(
            update={
                "lifecycle_status": status,
                "has_uploaded_clip": False,
                "stage_events": [stage_event],
            }
        )
        store.save_session(detail=detail, status=status, stage_events=[stage_event])
        return detail

    @api.get("/api/sessions/{session_id}", response_model=SessionDetail)
    def get_session(session_id: str, request: Request) -> SessionDetail:
        _sweep_expired_sessions()
        case = REFERENCE_CASES.get(session_id)
        if case is not None:
            return case
        meta = _purge_if_session_expired(session_id, store.get_session_meta(session_id))
        if meta is not None:
            return _hydrate_session_detail(
                session_id, meta, str(request.base_url).rstrip("/")
            )
        raise HTTPException(status_code=404, detail=f"Session '{session_id}' not found.")

    @api.post("/api/sessions/{session_id}/upload-url", response_model=UploadUrlResponse)
    def create_upload_url(
        session_id: str, req: UploadUrlRequest, request: Request
    ) -> UploadUrlResponse:
        if session_id in REFERENCE_CASES:
            raise HTTPException(
                status_code=403,
                detail="Protected reference cases are read-only.",
            )
        meta = _purge_if_session_expired(session_id, store.get_session_meta(session_id))
        if meta is None:
            raise HTTPException(status_code=404, detail=f"Session '{session_id}' not found.")
        session: SessionDetail = meta["detail"]
        if session.assessment.red_flag_override:
            raise HTTPException(
                status_code=409,
                detail="Upload blocked: this session was halted by the deterministic red-flag safety gate.",
            )
        if not session.intake.consent_24h_delete:
            raise HTTPException(
                status_code=422,
                detail="Explicit 24-hour auto-delete consent is required before uploading.",
            )

        try:
            validate_upload_size(req.size_bytes)
            normalized_mime, ext = normalize_video_content_type(req.content_type)
        except InvalidUploadSizeError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        except PayloadTooLargeError as exc:
            raise HTTPException(status_code=413, detail=str(exc)) from exc
        except UnsupportedMediaTypeError as exc:
            raise HTTPException(status_code=415, detail=str(exc)) from exc

        result = ports.storage.presign_upload(
            session_id=session_id,
            content_type=normalized_mime,
            size_bytes=req.size_bytes,
        )
        raw_url = str(result.get("upload_url") or result.get("url") or "")
        if raw_url.startswith("/"):
            raw_url = f"{str(request.base_url).rstrip('/')}{raw_url}"

        bucket = str(result.get("bucket") or "rehabbridge-media")
        raw_key = str(result.get("raw_key") or session_input_key(session_id, ext))
        object_expires_at = str(result.get("object_expires_at") or _ttl_expiry_iso(OBJECT_TTL_HOURS))
        required_headers = dict(result.get("required_headers") or {"Content-Type": normalized_mime})
        presign_ttl = int(result.get("presign_expires_in_sec") or PRESIGN_TTL_SEC)
        ttl_hours = int(result.get("object_ttl_hours") or OBJECT_TTL_HOURS)

        response = UploadUrlResponse(
            session_id=session_id,
            bucket=bucket,
            raw_key=raw_key,
            upload_url=raw_url,
            method="PUT",
            required_headers=required_headers,
            presign_expires_in_sec=presign_ttl,
            object_ttl_hours=ttl_hours,
            object_expires_at=object_expires_at,
        )

        updated_trace = session.trace.model_copy(
            update={
                "storage": StorageTrace(
                    bucket=bucket,
                    raw_key=raw_key,
                    expires_at=object_expires_at,
                )
            }
        )
        updated_detail = session.model_copy(update={"trace": updated_trace})
        events = store.get_stage_events(session_id)
        events.append(
            {
                "stage": "upload_url_issued",
                "status": "ok",
                "ts": utc_now_iso(),
                "raw_key": raw_key,
                "size_bytes": req.size_bytes,
            }
        )
        store.save_session(
            detail=updated_detail,
            status="upload_url_issued",
            stage_events=events,
        )
        return response

    @api.put("/api/local-storage/{session_id}/{filename}")
    async def put_local_storage(
        session_id: str,
        filename: str,
        expires: int,
        token: str,
        size: int,
        mime: str,
        request: Request,
    ) -> dict[str, object]:
        if not isinstance(ports.storage, LocalDiskStorageAdapter):
            raise HTTPException(status_code=404, detail="Local disk upload endpoint is inactive.")

        body = await request.body()
        content_type = request.headers.get("content-type", "")
        try:
            ports.storage.verify_and_store(
                session_id=session_id,
                filename=filename,
                content_type=content_type,
                body=body,
                expires=expires,
                token=token,
                expected_size=size,
                expected_mime=mime,
            )
        except UploadVerificationError as exc:
            raise HTTPException(status_code=403, detail=str(exc)) from exc
        except UnsupportedMediaTypeError as exc:
            raise HTTPException(status_code=415, detail=str(exc)) from exc
        except PayloadTooLargeError as exc:
            raise HTTPException(status_code=413, detail=str(exc)) from exc
        except (InvalidUploadSizeError, ValueError) as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

        if store.get_session_meta(session_id) is not None:
            store.append_stage_event(
                session_id,
                {
                    "stage": "uploaded",
                    "status": "ok",
                    "raw_key": f"sessions/{session_id}/{filename}",
                    "size_bytes": len(body),
                    "ts": utc_now_iso(),
                },
                status="uploaded",
            )

        return {
            "stored": True,
            "raw_key": f"sessions/{session_id}/{filename}",
            "size_bytes": len(body),
        }

    @api.get("/api/local-storage/{session_id}/{rel_path:path}")
    def get_local_storage(session_id: str, rel_path: str) -> FileResponse:
        if not isinstance(ports.storage, LocalDiskStorageAdapter):
            raise HTTPException(status_code=404, detail="Local disk storage endpoint is inactive.")
        raw_key = f"sessions/{session_id}/{rel_path}"
        try:
            target = ports.storage.resolve_safe_path(raw_key)
        except ValueError as exc:
            raise HTTPException(status_code=403, detail=str(exc)) from exc
        if not target.is_file():
            raise HTTPException(status_code=404, detail="Stored object not found.")
        return FileResponse(path=str(target))

    def _run_analysis_job(session_id: str, base_url: str) -> None:
        meta = store.get_session_meta(session_id)
        if meta is None:
            return
        detail: SessionDetail = meta["detail"]
        protocol_id = detail.intake.protocol_id

        def on_stage(event: dict[str, object]) -> None:
            job_id = str(event["nebius_job_id"]) if event.get("nebius_job_id") else None
            stage = str(event.get("stage") or "gpu_running")
            store.append_stage_event(
                session_id,
                dict(event),
                status=stage,
                nebius_job_id=job_id,
            )

        try:
            result = ports.compute.run_analysis(
                session_id=session_id,
                protocol_id=protocol_id,
                on_stage=on_stage,
            )
            telemetry = result.telemetry
            playback_key = f"sessions/{session_id}/playback.mp4"
            skeleton_key = f"sessions/{session_id}/skeleton.mp4"
            video_url = (
                _resolve_download_url(playback_key, base_url)
                if ports.storage.object_exists(playback_key)
                else None
            )
            skeleton_url = (
                _resolve_download_url(skeleton_key, base_url)
                if ports.storage.object_exists(skeleton_key)
                else None
            )
            telemetry = telemetry.model_copy(
                update={
                    "video_url": video_url,
                    "skeleton_video_url": skeleton_url,
                }
            )

            token_calls = []
            tavily_trace = TavilyTrace(
                domains=list(APPROVED_CLINICAL_DOMAINS),
                search_hits=0,
                extracted_pages=0,
            )
            ai_elapsed_ms = 0

            if not telemetry.quality.framing_ok:
                warning = (
                    telemetry.quality.warnings[0]
                    if telemetry.quality.warnings
                    else "Mean keypoint confidence fell below 0.65. Please retake your clip."
                )
                assessment = ClinicalAssessment(
                    safety_status="caution",
                    red_flag_override=False,
                    triggered_flags=[],
                    headline="Retake needed — pose confidence fell below 0.65.",
                    plain_language_summary=warning,
                    translations={"en": warning},
                    observations=[],
                    environment_hazards=[],
                    drills=[],
                    citations=[],
                    clinician_questions=[],
                )
            else:
                ai_started = time.monotonic()
                gate = evaluate_red_flags(detail.intake)

                on_stage(
                    {
                        "stage": "tavily_retrieval",
                        "status": "RUNNING",
                        "detail": "Retrieving domain-locked public-health clinical guidelines",
                        "nebius_job_id": result.job_id,
                        "ts": utc_now_iso(),
                    }
                )
                try:
                    query_res = ports.token_factory.generate_clinical_query(detail.intake, telemetry)
                    token_calls.append(query_res.trace_call)
                except Exception:
                    query_res = LocalTokenFactoryAdapter().generate_clinical_query(
                        detail.intake, telemetry
                    )
                    token_calls.append(
                        query_res.trace_call.model_copy(
                            update={"role": "query_generation (fallback)"}
                        )
                    )

                try:
                    grounding = ports.tavily.retrieve_clinical_guidance(
                        query=query_res.query,
                        protocol_id=protocol_id,
                        urgent_only=gate.red_flag_override,
                    )
                except Exception:
                    grounding = LocalClinicalTavilyAdapter().retrieve_clinical_guidance(
                        query=query_res.query,
                        protocol_id=protocol_id,
                        urgent_only=gate.red_flag_override,
                    )
                    on_stage(
                        {
                            "stage": "tavily_retrieval",
                            "status": "FALLBACK",
                            "detail": "Live Tavily unavailable; using curated NIH/AAOS/NHS guidance",
                            "nebius_job_id": result.job_id,
                            "ts": utc_now_iso(),
                        }
                    )
                tavily_trace = TavilyTrace(
                    domains=grounding.domains,
                    search_hits=grounding.search_hits,
                    extracted_pages=grounding.extracted_pages,
                )

                on_stage(
                    {
                        "stage": "nemotron_reasoning",
                        "status": "RUNNING",
                        "detail": "Reviewing keyframes + 3D telemetry via Nemotron-3.5-Super-VL",
                        "nebius_job_id": result.job_id,
                        "ts": utc_now_iso(),
                    }
                )
                keyframe_data_urls: list[str] = []
                for kf in telemetry.keyframes[:MAX_KEYFRAMES]:
                    try:
                        if _storage_object_exists(kf.s3_key):
                            img_bytes = ports.storage.read_bytes(kf.s3_key)
                            b64 = base64.b64encode(img_bytes).decode("ascii")
                            keyframe_data_urls.append(f"data:image/jpeg;base64,{b64}")
                    except Exception:
                        continue

                try:
                    assessment_res = ports.token_factory.generate_multimodal_assessment(
                        intake=detail.intake,
                        telemetry=telemetry,
                        keyframe_data_urls=keyframe_data_urls,
                        grounding=grounding,
                        gate=gate,
                    )
                    assessment_obj = assessment_res.assessment
                    token_calls.extend(assessment_res.trace_calls)
                except Exception:
                    assessment_obj = enforce_post_ai_safety(
                        build_degraded_fallback_assessment(detail.intake, telemetry, grounding),
                        gate,
                    )
                    token_calls.append(
                        TokenFactoryCall(
                            role="multimodal_assessment (fallback)",
                            model="local_fallback",
                            keyframes=len(keyframe_data_urls),
                            latency_ms=0,
                            input_tokens=0,
                            output_tokens=0,
                        )
                    )

                try:
                    trans_res = ports.token_factory.translate_summary(
                        assessment_obj.plain_language_summary,
                        ("en", "es", "fr", "hi", "ar"),
                    )
                    translations = trans_res.translations
                    token_calls.append(trans_res.trace_call)
                except Exception:
                    translations = {
                        lang: assessment_obj.plain_language_summary
                        for lang in ("en", "es", "fr", "hi", "ar")
                    }
                    token_calls.append(
                        TokenFactoryCall(
                            role="translation (fallback)",
                            model="local_fallback",
                            keyframes=0,
                            latency_ms=0,
                            input_tokens=0,
                            output_tokens=0,
                        )
                    )

                assessment = enforce_post_ai_safety(
                    assessment_obj.model_copy(
                        update={"translations": translations}
                    ),
                    gate,
                )
                ai_elapsed_ms = int((time.monotonic() - ai_started) * 1000)

            updated_trace = detail.trace.model_copy(
                update={
                    "total_ms": result.provision_ms + result.run_ms + ai_elapsed_ms,
                    "compute": ComputeTrace(
                        backend=result.backend,
                        job_id=result.job_id,
                        preset=result.preset,
                        provision_ms=result.provision_ms,
                        run_ms=result.run_ms,
                        est_cost_usd=result.est_cost_usd,
                    ),
                    "token_factory": token_calls,
                    "tavily": tavily_trace,
                }
            )
            latest_meta = store.get_session_meta(session_id)
            if latest_meta is None:
                return
            updated_detail = detail.model_copy(
                update={
                    "case_code": "LIVE",
                    "title": f"Analyzed session — {detail.protocol_name}",
                    "telemetry": telemetry,
                    "assessment": assessment,
                    "trace": updated_trace,
                }
            )
            events = list(latest_meta["stage_events"])
            events.append(
                {
                    "stage": "complete",
                    "status": "complete",
                    "detail": f"Pose analysis complete ({result.job_id})",
                    "nebius_job_id": result.job_id,
                    "ts": utc_now_iso(),
                }
            )
            store.save_session(
                detail=updated_detail,
                status="complete",
                stage_events=events,
                nebius_job_id=result.job_id,
            )
        except Exception as exc:
            store.append_stage_event(
                session_id,
                {
                    "stage": "error",
                    "status": "error",
                    "detail": str(exc),
                    "ts": utc_now_iso(),
                },
                status="error",
            )

    @api.post("/api/sessions/{session_id}/analyze", status_code=202)
    def analyze_session(session_id: str, request: Request) -> dict[str, str]:
        if session_id in REFERENCE_CASES:
            raise HTTPException(
                status_code=403,
                detail="Protected reference cases are read-only.",
            )
        meta = _purge_if_session_expired(session_id, store.get_session_meta(session_id))
        if meta is None:
            raise HTTPException(status_code=404, detail=f"Session '{session_id}' not found.")
        detail: SessionDetail = meta["detail"]
        if detail.assessment.red_flag_override:
            raise HTTPException(
                status_code=409,
                detail="Analysis blocked: session halted by deterministic red-flag safety gate.",
            )
        if str(meta["status"]) in ACTIVE_ANALYSIS_STATUSES:
            raise HTTPException(
                status_code=409,
                detail="Analysis is already running for this session.",
            )
        if not _session_has_uploaded_clip(session_id, detail):
            raise HTTPException(
                status_code=400,
                detail="No uploaded video clip found for this session. Upload an MP4 or MOV clip before starting 3D pose analysis.",
            )

        if trust_proxy:
            forwarded = request.headers.get("x-forwarded-for", "").strip()
            client_ip = (
                forwarded.split(",", 1)[0].strip()
                if forwarded
                else (request.client.host if request.client else "unknown")
            )
        else:
            client_ip = request.client.host if request.client else "unknown"
        allowed, retry_after = store.check_and_record_gpu_job(
            client_ip=client_ip, limit=rate_limit, window_sec=3600
        )
        if not allowed:
            raise HTTPException(
                status_code=429,
                detail=(
                    f"Rate limit exceeded: max {rate_limit} live GPU analysis jobs per hour "
                    f"per IP. Retry in {retry_after} seconds or inspect the instant reference cases."
                ),
                headers={"Retry-After": str(retry_after)},
            )

        store.append_stage_event(
            session_id,
            {
                "stage": "analysis_queued",
                "status": "queued",
                "detail": "Analysis job queued",
                "ts": utc_now_iso(),
            },
            status="queued",
        )
        base_url = str(request.base_url).rstrip("/")
        worker_thread = threading.Thread(
            target=_run_analysis_job,
            args=(session_id, base_url),
            daemon=True,
        )
        worker_thread.start()
        return {"session_id": session_id, "status": "queued"}

    @api.get("/api/sessions/{session_id}/events")
    async def stream_session_events(session_id: str, request: Request) -> StreamingResponse:
        if session_id in REFERENCE_CASES:
            async def ref_stream():
                payload = json.dumps({"stage": "complete", "status": "complete", "detail": "Reference case ready"})
                yield f"id: 0\nevent: stage\ndata: {payload}\n\n"

            return StreamingResponse(
                ref_stream(),
                media_type="text/event-stream",
                headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
            )

        if _purge_if_session_expired(session_id, store.get_session_meta(session_id)) is None:
            raise HTTPException(status_code=404, detail=f"Session '{session_id}' not found.")

        last_event_id_raw = request.headers.get("last-event-id", "").strip()
        cursor = 0
        if last_event_id_raw.isdigit():
            cursor = int(last_event_id_raw) + 1

        async def event_stream():
            nonlocal cursor
            terminal_states = {"complete", "error", "halted_red_flag"}
            max_ticks = 2400  # ~360s safety bound
            for _ in range(max_ticks):
                meta = store.get_session_meta(session_id)
                if meta is None:
                    return
                events = meta["stage_events"]
                while cursor < len(events):
                    ev = events[cursor]
                    yield f"id: {cursor}\nevent: stage\ndata: {json.dumps(ev)}\n\n"
                    ev_stage = str(ev.get("stage") or "")
                    cursor += 1
                    if ev_stage in ("complete", "error"):
                        return
                if meta["status"] in terminal_states and cursor >= len(events):
                    return
                if await request.is_disconnected():
                    return
                await asyncio.sleep(0.15)

        return StreamingResponse(
            event_stream(),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    @api.post("/api/sessions/{session_id}/actions/composio", response_model=ComposioActionResponse)
    async def run_composio_actions(
        session_id: str, req: ComposioActionRequest
    ) -> ComposioActionResponse:
        if not req.actions:
            raise HTTPException(
                status_code=422,
                detail="Select at least one care action to execute.",
            )
        detail = REFERENCE_CASES.get(session_id)
        if detail is None:
            meta = _purge_if_session_expired(session_id, store.get_session_meta(session_id))
            detail = meta["detail"] if meta is not None else None
        if detail is None:
            raise HTTPException(status_code=404, detail=f"Session '{session_id}' not found.")

        try:
            receipts = await ports.composio.execute_care_actions(detail=detail, req=req)
        except RedFlagActionBlockedError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc

        user_id = resolve_target_user_id(session_id, req.mode)
        if not detail.is_reference_case:
            meta = store.get_session_meta(session_id)
            if meta is not None:
                latest_detail: SessionDetail = meta["detail"]
                updated_trace = latest_detail.trace.model_copy(
                    update={"composio": [*latest_detail.trace.composio, *receipts]}
                )
                updated_detail = latest_detail.model_copy(update={"trace": updated_trace})
                events = list(meta["stage_events"])
                events.append(
                    {
                        "stage": "composio_action",
                        "status": "ok",
                        "detail": f"Executed {len(receipts)} Composio action(s) ({req.mode})",
                        "ts": utc_now_iso(),
                    }
                )
                store.save_session(
                    detail=updated_detail,
                    status=meta["status"],
                    stage_events=events,
                    nebius_job_id=meta["nebius_job_id"],
                )

        return ComposioActionResponse(
            session_id=session_id,
            mode=req.mode,
            user_id=user_id,
            receipts=receipts,
        )

    @api.post(
        "/api/sessions/{session_id}/actions/composio/authorize",
        response_model=ComposioAuthorizeResponse,
    )
    async def authorize_composio(
        session_id: str, req: ComposioAuthorizeRequest
    ) -> ComposioAuthorizeResponse:
        detail = REFERENCE_CASES.get(session_id)
        if detail is None:
            meta = _purge_if_session_expired(session_id, store.get_session_meta(session_id))
            detail = meta["detail"] if meta is not None else None
        if detail is None:
            raise HTTPException(status_code=404, detail=f"Session '{session_id}' not found.")
        return await ports.composio.authorize_toolkit(
            session_id=session_id,
            toolkit=req.toolkit,
            callback_url=req.callback_url,
        )

    @api.get("/api/clinicians/nearby", response_model=NearbyCliniciansResponse)
    async def find_nearby_clinicians(
        query: Optional[str] = None,
        lat: Optional[float] = None,
        lon: Optional[float] = None,
        protocol_id: ProtocolId = "knee_mini_squat",
        urgent_only: bool = False,
        specialty: ClinicianSpecialtyFilter = "auto",
        radius_km: float = Query(15.0, ge=1.0, le=50.0),
        limit: int = Query(8, ge=1, le=12),
    ) -> NearbyCliniciansResponse:
        has_query = bool(query and query.strip())
        has_coords = lat is not None and lon is not None
        if not has_query and not has_coords:
            raise HTTPException(
                status_code=422,
                detail="Provide a ZIP/city query or both lat and lon coordinates.",
            )
        if has_coords and not (-90.0 <= float(lat) <= 90.0 and -180.0 <= float(lon) <= 180.0):
            raise HTTPException(
                status_code=422,
                detail="Coordinates out of valid latitude/longitude bounds.",
            )

        directory = ports.clinicians or LocalDemoClinicianAdapter()
        try:
            return await directory.find_nearby(
                query=query.strip() if has_query else None,
                lat=float(lat) if has_coords else None,
                lon=float(lon) if has_coords else None,
                protocol_id=protocol_id,
                urgent_only=urgent_only,
                specialty=specialty,
                radius_km=radius_km,
                limit=limit,
            )
        except ValueError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc

    @api.delete("/api/sessions/{session_id}", response_model=DeleteSessionResponse)
    def delete_session(session_id: str) -> DeleteSessionResponse:
        if session_id in REFERENCE_CASES:
            raise HTTPException(
                status_code=403,
                detail="Protected reference cases are read-only and cannot be deleted.",
            )
        meta = _purge_if_session_expired(session_id, store.get_session_meta(session_id))
        if meta is None:
            raise HTTPException(status_code=404, detail=f"Session '{session_id}' not found.")

        deleted_objects = ports.storage.delete_session_prefix(session_id)
        store.delete_session(session_id)
        return DeleteSessionResponse(
            session_id=session_id,
            deleted=True,
            deleted_objects=deleted_objects,
        )

    return api


app = create_app()
