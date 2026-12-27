from __future__ import annotations

import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from cases_data import REFERENCE_CASES, list_case_summaries
from schemas import ReferenceCaseSummary, SessionDetail

app = FastAPI(
    title="RehabBridge API",
    version="0.1.0",
    description="Reference-case and movement-screening orchestrator for RehabBridge (Apache-2.0).",
)

default_origins = ["http://localhost:3000", "http://127.0.0.1:3000"]
extra_origins = [
    o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=default_origins + extra_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "rehabbridge-api"}


@app.get("/api/cases", response_model=list[ReferenceCaseSummary])
def get_cases() -> list[ReferenceCaseSummary]:
    return list_case_summaries()


@app.get("/api/cases/{case_id}", response_model=SessionDetail)
def get_case(case_id: str) -> SessionDetail:
    case = REFERENCE_CASES.get(case_id)
    if case is None:
        raise HTTPException(status_code=404, detail=f"Reference case '{case_id}' not found.")
    return case


@app.get("/api/sessions/{session_id}", response_model=SessionDetail)
def get_session(session_id: str) -> SessionDetail:
    case = REFERENCE_CASES.get(session_id)
    if case is None:
        raise HTTPException(status_code=404, detail=f"Session '{session_id}' not found.")
    return case
