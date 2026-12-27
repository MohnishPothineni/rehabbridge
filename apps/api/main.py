from __future__ import annotations

import os
import secrets
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from adapters import ExternalAdapters
from cases_data import REFERENCE_CASES, list_case_summaries
from db import SessionStore, utc_now_iso
from safety_gate import (
    build_initial_session_detail,
    enforce_post_ai_safety,
    evaluate_red_flags,
)
from schemas import RedFlagIntake, ReferenceCaseSummary, SessionDetail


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
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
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

    return api


app = create_app()
