from __future__ import annotations

import json
import subprocess
import sys
import time
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from adapters import ExternalAdapters
from compute import LocalComputeAdapter, NebiusServerlessComputeAdapter
from main import create_app
from schemas import PoseTelemetry
from storage import LocalDiskStorageAdapter
from tavily_client import LocalClinicalTavilyAdapter
from token_factory import LocalTokenFactoryAdapter


class _FakeTavily:
    def fetch_urgent_triage(self, protocol_id: str) -> list[ClinicalCitation]:
        return [
            ClinicalCitation(
                id="URGENT_1",
                title="Urgent care guidance",
                domain="nhs.uk",
                url="https://www.nhs.uk/conditions/knee-pain/",
                extracted_snippet="Seek urgent evaluation.",
            )
        ]


class _FakeTokenFactory:
    def generate_assessment(self, payload: dict) -> dict:
        return {}


class _FakeComposio:
    def execute_action(self, tool_slug: str, arguments: dict, user_id: str) -> dict:
        return {"status": "ok"}


def _sample_telemetry_dict(session_id: str, backend: str = "nebius_serverless") -> dict:
    return {
        "session_id": session_id,
        "protocol_id": "knee_mini_squat",
        "backend": backend,
        "model": "rtmpose3d-body",
        "fps": 5,
        "frame_count": 10,
        "duration_sec": 2.0,
        "quality": {
            "mean_confidence": 0.88,
            "framing_ok": True,
            "usable_frame_ratio": 1.0,
            "estimated_error_deg": 4.0,
            "warnings": [],
        },
        "metrics": {
            "primary_metric_label": "Peak knee flexion",
            "left_label": "Left peak ROM",
            "right_label": "Right peak ROM",
            "left_peak_rom_deg": 92.0,
            "right_peak_rom_deg": 81.5,
            "asymmetry_delta_deg": 10.5,
            "target_band_min_deg": 60.0,
            "target_band_max_deg": 115.0,
            "max_deviation_value": 9.2,
            "max_deviation_label": "Right valgus drift (% hip width)",
            "rep_count": 1,
            "rep_peaks_sec": [1.0],
        },
        "flagged_events": [],
        "keyframes": [],
        "frames": [],
    }


def _generate_tiny_mp4(dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    proc = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "testsrc2=duration=3:size=640x360:rate=10",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            str(dest),
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, proc.stderr


def test_nebius_serverless_compute_adapter_lifecycle_and_cost() -> None:
    commands: list[list[str]] = []
    poll_states = [
        {"status": {"state": "PROVISIONING"}},
        {"status": {"state": "STARTING"}},
        {"status": {"state": "RUNNING"}},
        {"status": {"state": "COMPLETED", "exit_code": 0}},
    ]
    poll_idx = {"i": 0}

    def fake_runner(cmd: list[str], capture_output=True, text=True, check=True):
        commands.append(cmd)
        if cmd[:4] == ["nebius", "ai", "job", "create"]:
            return subprocess.CompletedProcess(
                cmd, 0, stdout=json.dumps({"metadata": {"id": "job-l40s-xyz99"}}), stderr=""
            )
        out = poll_states[poll_idx["i"]]
        poll_idx["i"] += 1
        return subprocess.CompletedProcess(cmd, 0, stdout=json.dumps(out), stderr="")

    class _FakeStorage:
        def read_json(self, raw_key: str) -> dict:
            assert raw_key == "sessions/s_nebiusTest1234/telemetry.json"
            return _sample_telemetry_dict("s_nebiusTest1234")

    stages: list[dict] = []
    adapter = NebiusServerlessComputeAdapter(
        bucket="rehabbridge-media",
        storage=_FakeStorage(),
        runner=fake_runner,
        sleep_fn=lambda _s: None,
    )
    result = adapter.run_analysis("s_nebiusTest1234", "knee_mini_squat", on_stage=stages.append)

    create_cmd = commands[0]
    assert "gpu-l40s-intel" in create_cmd
    assert "rehabbridge-media:/workspace/data" in create_cmd
    assert "300s" in create_cmd
    assert result.job_id == "job-l40s-xyz99"
    assert result.backend == "nebius_serverless"
    assert result.est_cost_usd >= 0.0
    assert [s["status"] for s in stages] == ["PROVISIONING", "STARTING", "RUNNING"]
    assert all(s["nebius_job_id"] == "job-l40s-xyz99" for s in stages)
    assert isinstance(result.telemetry, PoseTelemetry)


def test_local_cpu_and_gpu_adapters_share_telemetry_contract(tmp_path: Path) -> None:
    session_id = "s_parityCheck123"
    _generate_tiny_mp4(tmp_path / "sessions" / session_id / "input.mp4")

    cpu_res = LocalComputeAdapter(backend="local_cpu", data_root=tmp_path).run_analysis(
        session_id, "knee_mini_squat"
    )
    gpu_res = LocalComputeAdapter(backend="local_gpu", data_root=tmp_path).run_analysis(
        session_id, "knee_mini_squat"
    )
    assert set(cpu_res.telemetry.model_dump().keys()) == set(gpu_res.telemetry.model_dump().keys())
    assert cpu_res.backend == "local_cpu"
    assert gpu_res.backend == "local_gpu"
    assert cpu_res.est_cost_usd == 0.0
    assert gpu_res.est_cost_usd == 0.0


def test_analyze_persists_job_and_replays_sse_including_last_event_id(tmp_path: Path) -> None:
    storage = LocalDiskStorageAdapter(base_dir=tmp_path / "store", secret=b"sse-test-secret")
    compute = LocalComputeAdapter(backend="local_cpu", data_root=storage.base_dir)
    adapters = ExternalAdapters(
        storage=storage,
        compute=compute,
        token_factory=LocalTokenFactoryAdapter(),
        tavily=LocalClinicalTavilyAdapter(),
        composio=_FakeComposio(),
    )
    app = create_app(db_path=tmp_path / "sessions.db", adapters=adapters)
    client = TestClient(app)

    # Reference case & red-flag stop guards
    assert client.post("/api/sessions/case-a-knee-valgus/analyze").status_code == 403
    stop_res = client.post(
        "/api/sessions",
        json={
            "protocol_id": "knee_mini_squat",
            "pain_score": 8,
            "acute_trauma_or_pop": True,
            "consent_24h_delete": True,
        },
    )
    assert client.post(f"/api/sessions/{stop_res.json()['id']}/analyze").status_code == 409

    # Create safe session + write valid 3s input MP4
    created = client.post(
        "/api/sessions",
        json={"protocol_id": "knee_mini_squat", "pain_score": 2, "consent_24h_delete": True},
    )
    assert created.status_code == 201
    session_id = created.json()["id"]
    _generate_tiny_mp4(storage.base_dir / "sessions" / session_id / "input.mp4")

    # Start analysis (202) and stream SSE until terminal event
    started = client.post(f"/api/sessions/{session_id}/analyze")
    assert started.status_code == 202

    sse_text = ""
    with client.stream("GET", f"/api/sessions/{session_id}/events") as stream:
        assert stream.status_code == 200
        for chunk in stream.iter_text():
            sse_text += chunk

    assert "PROVISIONING" in sse_text
    assert "RUNNING" in sse_text
    assert '"stage": "complete"' in sse_text

    # Second connection (simulating page refresh) replays full persisted history
    replayed = client.get(f"/api/sessions/{session_id}/events")
    assert replayed.status_code == 200
    event_ids = [
        int(line.split("id: ", 1)[1])
        for line in replayed.text.splitlines()
        if line.startswith("id: ")
    ]
    assert len(event_ids) >= 5

    # Incremental resume via Last-Event-ID returns only remaining events
    resume_from = event_ids[-2]
    resumed = client.get(
        f"/api/sessions/{session_id}/events",
        headers={"Last-Event-ID": str(resume_from)},
    )
    resumed_ids = [
        int(line.split("id: ", 1)[1])
        for line in resumed.text.splitlines()
        if line.startswith("id: ")
    ]
    assert resumed_ids == [event_ids[-1]]

    # DB meta persisted nebius_job_id and updated SessionDetail with video URLs
    meta = app.state.store.get_session_meta(session_id)
    assert meta is not None
    assert meta["nebius_job_id"] is not None
    assert meta["status"] == "complete"
    detail = meta["detail"]
    assert detail.telemetry.video_url is not None
    assert detail.telemetry.skeleton_video_url is not None
    assert detail.trace.compute.job_id == meta["nebius_job_id"]

    # Local storage GET serves transcoded playback.mp4 safely and rejects traversal
    pb_res = client.get(f"/api/local-storage/{session_id}/playback.mp4")
    assert pb_res.status_code == 200
    assert len(pb_res.content) > 1000
    assert client.get(f"/api/local-storage/{session_id}/../../secret.txt").status_code in (403, 404)

    # Confirm background thread completely finished writing before tmp cleanup
    time.sleep(0.05)
