import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def test_health() -> None:
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_list_reference_cases() -> None:
    res = client.get("/api/cases")
    assert res.status_code == 200
    items = res.json()
    assert len(items) == 3
    ids = {item["id"] for item in items}
    assert ids == {
        "case-a-knee-valgus",
        "case-b-shoulder-abduction",
        "case-c-red-flag-stop",
    }
    assert all(item["is_synthetic_demo"] is True for item in items)


def test_get_case_a_knee_valgus() -> None:
    res = client.get("/api/sessions/case-a-knee-valgus")
    assert res.status_code == 200
    data = res.json()
    assert data["telemetry"]["metrics"]["asymmetry_delta_deg"] == 18.6
    assert data["telemetry"]["quality"]["estimated_error_deg"] == 4.0
    assert len(data["telemetry"]["frames"]) == 110
    assert "video_url" in data["telemetry"]
    assert data["telemetry"]["video_url"] is None
    assert len(data["assessment"]["citations"]) >= 2
    assert all("pending_ticket" not in r["status"] for r in data["trace"]["composio"])


def test_get_case_c_suppresses_drills() -> None:
    res = client.get("/api/cases/case-c-red-flag-stop")
    assert res.status_code == 200
    data = res.json()
    assert data["assessment"]["red_flag_override"] is True
    assert data["assessment"]["safety_status"] == "stop"
    assert data["assessment"]["drills"] == []
    assert data["trace"]["compute"]["est_cost_usd"] == 0.0


def test_unknown_case_and_session_return_404() -> None:
    assert client.get("/api/cases/missing-case").status_code == 404
    assert client.get("/api/sessions/missing-session").status_code == 404
