from __future__ import annotations

import os
import secrets
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

from adapters import ExternalAdapters
from cases_data import REFERENCE_CASES, list_case_summaries
from db import SessionStore, utc_now_iso
from safety_gate import (
    build_initial_session_detail,
    enforce_post_ai_safety,
    evaluate_red_flags,
)
from schemas import (
    DeleteSessionResponse,
    RedFlagIntake,
    ReferenceCaseSummary,
    SessionDetail,
    StorageTrace,
    UploadUrlRequest,
    UploadUrlResponse,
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


def create_app(
    db_path: str | Path | None = None,
    adapters: ExternalAdapters | None = None,
) -> FastAPI:
    store = SessionStore(db_path=db_path)
    ports = adapters or ExternalAdapters.default()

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

    @api.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok", "service": "rehabbridge-api"}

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
        if not intake.consent_24h_delete:
            raise HTTPException(
                status_code=422,
                detail="Explicit 24-hour auto-delete consent is required before starting a screening.",
            )

        session_id = f"s_{secrets.token_urlsafe(12)}"
        gate = evaluate_red_flags(intake)
        urgent_citations = (
            ports.tavily.fetch_urgent_triage(intake.protocol_id)
            if gate.red_flag_override
            else []
        )
        detail = build_initial_session_detail(
            session_id=session_id,
            intake=intake,
            gate=gate,
            urgent_citations=urgent_citations,
        )
        if gate.red_flag_override:
            detail = detail.model_copy(
                update={
                    "assessment": enforce_post_ai_safety(detail.assessment, gate),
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

        store.save_session(detail=detail, status=status, stage_events=[stage_event])
        return detail

    @api.get("/api/sessions/{session_id}", response_model=SessionDetail)
    def get_session(session_id: str) -> SessionDetail:
        case = REFERENCE_CASES.get(session_id)
        if case is not None:
            return case
        persisted = store.get_session(session_id)
        if persisted is not None:
            return persisted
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
        session = store.get_session(session_id)
        if session is None:
            raise HTTPException(status_code=404, detail=f"Session '{session_id}' not found.")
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

        return {
            "stored": True,
            "raw_key": f"sessions/{session_id}/{filename}",
            "size_bytes": len(body),
        }

    @api.delete("/api/sessions/{session_id}", response_model=DeleteSessionResponse)
    def delete_session(session_id: str) -> DeleteSessionResponse:
        if session_id in REFERENCE_CASES:
            raise HTTPException(
                status_code=403,
                detail="Protected reference cases are read-only and cannot be deleted.",
            )
        existing = store.get_session(session_id)
        if existing is None:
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
