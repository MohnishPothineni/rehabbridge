import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from adapters import ExternalAdapters
from main import create_app
from safety_gate import enforce_post_ai_safety, evaluate_red_flags
from schemas import ClinicalAssessment, ClinicalCitation, DrillRecommendation, RedFlagIntake


class FakeStorageAdapter:
    def presign_upload(self, session_id: str, content_type: str, size_bytes: int) -> dict:
        return {"url": f"https://fake.storage/{session_id}/input.mp4"}

    def delete_session_prefix(self, session_id: str) -> int:
        return 0


class FakeComputeAdapter:
    def submit_job(self, session_id: str, protocol_id: str) -> str:
        return f"fake-job-{session_id}"


class FakeTokenFactoryAdapter:
    def generate_assessment(self, payload: dict) -> dict:
        return {}


class FakeTavilyAdapter:
    def __init__(self) -> None:
        self.calls: list[str] = []

    def fetch_urgent_triage(self, protocol_id: str) -> list[ClinicalCitation]:
        self.calls.append(protocol_id)
        return [
            ClinicalCitation(
                id="FAKE_MEDLINE",
                title="Fake urgent clinical guidance",
                domain="medlineplus.gov",
                url="https://medlineplus.gov/kneeinjuriesanddisorders.html",
                extracted_snippet="Seek in-person medical evaluation for acute red-flag symptoms.",
            )
        ]


class FakeComposioAdapter:
    def execute_action(self, tool_slug: str, arguments: dict, user_id: str) -> dict:
        return {"status": "ok"}


def _make_client(tmp_path: Path) -> tuple[TestClient, FakeTavilyAdapter]:
    tavily = FakeTavilyAdapter()
    adapters = ExternalAdapters(
        storage=FakeStorageAdapter(),
        compute=FakeComputeAdapter(),
        token_factory=FakeTokenFactoryAdapter(),
        tavily=tavily,
        composio=FakeComposioAdapter(),
    )
    app = create_app(db_path=tmp_path / "test_sessions.db", adapters=adapters)
    return TestClient(app), tavily


def test_evaluate_red_flags_safe_baseline_and_pain_6() -> None:
    safe = RedFlagIntake(protocol_id="knee_mini_squat", pain_score=0, consent_24h_delete=True)
    res0 = evaluate_red_flags(safe)
    assert res0.red_flag_override is False
    assert res0.safety_status == "cleared"
    assert res0.triggered_flags == []

    pain6 = RedFlagIntake(protocol_id="knee_mini_squat", pain_score=6, consent_24h_delete=True)
    assert evaluate_red_flags(pain6).red_flag_override is False


def test_enforce_post_ai_safety_wipes_injected_drills() -> None:
    intake = RedFlagIntake(
        protocol_id="knee_mini_squat",
        pain_score=8,
        acute_trauma_or_pop=True,
        consent_24h_delete=True,
    )
    gate = evaluate_red_flags(intake)
    llm_output = ClinicalAssessment(
        safety_status="caution",
        red_flag_override=False,
        headline="Try light squats",
        plain_language_summary="Ignore pain.",
        drills=[
            DrillRecommendation(
                title="Unsafe Deep Squat",
                dosage="3x10",
                cue="Push through",
                citation_id="NONE",
            )
        ],
    )
    guarded = enforce_post_ai_safety(llm_output, gate)
    assert guarded.red_flag_override is True
    assert guarded.safety_status == "stop"
    assert guarded.drills == []
    assert len(guarded.triggered_flags) == 2


def test_create_session_rejects_missing_consent(tmp_path: Path) -> None:
    client, tavily = _make_client(tmp_path)
    res = client.post(
        "/api/sessions",
        json={"protocol_id": "knee_mini_squat", "pain_score": 2, "consent_24h_delete": False},
    )
    assert res.status_code == 422
    assert "consent" in res.json()["detail"].lower()
    assert client.app.state.store.count_sessions() == 0
    assert tavily.calls == []


@pytest.mark.parametrize(
    "override_fields",
    [
        {"pain_score": 7},
        {"acute_trauma_or_pop": True},
        {"radiating_nerve_symptoms": True},
        {"calf_swelling_or_warmth": True},
        {"unapproved_post_op": True},
        {"dizziness_or_chest_pain": True},
    ],
)
def test_each_red_flag_trigger_halts_session_and_persists_citations(
    tmp_path: Path, override_fields: dict
) -> None:
    client, tavily = _make_client(tmp_path)
    payload = {
        "protocol_id": "knee_mini_squat",
        "pain_score": 2,
        "consent_24h_delete": True,
        **override_fields,
    }
    res = client.post("/api/sessions", json=payload)
    assert res.status_code == 201
    created = res.json()
    assert created["id"].startswith("s_")
    assert created["assessment"]["red_flag_override"] is True
    assert created["assessment"]["safety_status"] == "stop"
    assert created["assessment"]["drills"] == []
    assert created["trace"]["compute"]["est_cost_usd"] == 0.0
    assert len(created["assessment"]["citations"]) == 1
    assert tavily.calls == ["knee_mini_squat"]

    fetched = client.get(f"/api/sessions/{created['id']}")
    assert fetched.status_code == 200
    assert fetched.json() == created
    events = client.app.state.store.get_stage_events(created["id"])
    assert events[0]["stage"] == "safety_gate"
    assert events[0]["status"] == "stop"


def test_safe_intake_creates_unguessable_persisted_session(tmp_path: Path) -> None:
    client, tavily = _make_client(tmp_path)
    payload = {
        "protocol_id": "knee_mini_squat",
        "language": "es",
        "age_band": "65+",
        "pain_score": 3,
        "patient_note": "Mild stiffness on stairs.",
        "consent_24h_delete": True,
    }
    first = client.post("/api/sessions", json=payload)
    second = client.post("/api/sessions", json=payload)
    assert first.status_code == 201
    assert second.status_code == 201

    s1, s2 = first.json(), second.json()
    assert s1["id"].startswith("s_") and len(s1["id"]) >= 14
    assert s1["id"] != s2["id"]
    assert s1["assessment"]["red_flag_override"] is False
    assert s1["assessment"]["safety_status"] == "cleared"
    assert s1["intake"]["patient_note"] == "Mild stiffness on stairs."
    assert s1["intake"]["language"] == "es"
    assert s1["intake"]["age_band"] == "65+"
    assert tavily.calls == []

    fetched = client.get(f"/api/sessions/{s1['id']}")
    assert fetched.status_code == 200
    assert fetched.json()["id"] == s1["id"]
    assert fetched.json()["intake"] == s1["intake"]

    # Reference cases continue resolving cleanly alongside persisted sessions
    assert client.get("/api/sessions/case-a-knee-valgus").status_code == 200
    assert client.get("/api/sessions/case-c-red-flag-stop").status_code == 200
