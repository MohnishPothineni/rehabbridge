from __future__ import annotations

import json
import subprocess
import sys
import time
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

REPO_ROOT = Path(__file__).resolve().parents[3]
API_DIR = Path(__file__).resolve().parents[1]
WORKER_DIR = REPO_ROOT / "workers" / "pose-gpu"

if str(API_DIR) not in sys.path:
    sys.path.insert(0, str(API_DIR))
if str(WORKER_DIR) not in sys.path:
    sys.path.insert(0, str(WORKER_DIR))

from adapters import ExternalAdapters
from composio_adapter import LocalDemoComposioAdapter
from compute import ComputeJobResult
from kinematics import analyze_protocol, pelvic_drop_deg, shoulder_abduction_deg
from main import create_app
from run_worker import execute_worker
from schemas import PoseMetrics, PoseQuality, PoseTelemetry
from storage import LocalDiskStorageAdapter
from tavily_client import LocalClinicalTavilyAdapter
from token_factory import LocalTokenFactoryAdapter


def _generate_tiny_mp4(dest: Path, duration: int = 3) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    proc = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "lavfi",
            "-i",
            f"testsrc2=duration={duration}:size=640x360:rate=10",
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


def test_new_protocol_kinematics_math_and_confidence_gate() -> None:
    # Shoulder abduction: arm straight down = 0 deg, straight horizontal = 90 deg, overhead = 180 deg
    assert shoulder_abduction_deg([0.0, 0.7, 0.0], [0.0, 1.0, 0.0], [0.0, 0.5, 0.0], [0.0, 1.0, 0.0]) == 0.0
    assert shoulder_abduction_deg([0.3, 1.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.5, 0.0], [0.0, 1.0, 0.0]) == 90.0
    assert shoulder_abduction_deg([0.0, 1.3, 0.0], [0.0, 1.0, 0.0], [0.0, 0.5, 0.0], [0.0, 1.0, 0.0]) == 180.0

    # Pelvic drop: level = 0 deg, slight drop -> >0 deg
    assert pelvic_drop_deg([-0.14, 0.84, 0.0], [0.14, 0.84, 0.0]) == 0.0
    assert pelvic_drop_deg([-0.14, 0.84, 0.0], [0.14, 0.81, 0.0]) > 5.0

    for proto in ("knee_mini_squat", "shoulder_abduction", "sit_to_stand_5x", "balance_hold"):
        refused = analyze_protocol(
            protocol_id=proto,
            session_id="s_lowconfProto1",
            raw_frames=[{"t": 0.2 * i, "conf": 0.45, "landmarks_3d": {}, "landmarks_2d": {}} for i in range(5)],
            fps=5,
            duration_sec=1.0,
            backend="local_cpu",
            model="test",
        )
        assert refused["protocol_id"] == proto
        assert refused["quality"]["framing_ok"] is False
        assert refused["frames"] == []


@pytest.mark.parametrize(
    "protocol_id",
    ["shoulder_abduction", "sit_to_stand_5x", "balance_hold"],
)
def test_execute_worker_supports_all_remaining_protocols(
    tmp_path: Path, protocol_id: str
) -> None:
    sid = f"s_{protocol_id[:10]}123"
    _generate_tiny_mp4(tmp_path / "sessions" / sid / "input.mp4", duration=3)
    telemetry = execute_worker(
        session_id=sid,
        protocol_id=protocol_id,
        data_root=tmp_path,
        backend="local_cpu",
        sample_fps=5,
        render_skeleton=True,
    )
    validated = PoseTelemetry.model_validate(telemetry)
    assert validated.protocol_id == protocol_id
    assert validated.quality.framing_ok is True
    assert validated.quality.estimated_error_deg == 4.0
    assert 6 <= len(validated.keyframes) <= 10
    assert (tmp_path / "sessions" / sid / "skeleton.mp4").exists()


def test_per_ip_rate_limit_blocks_6th_gpu_job_with_429(tmp_path: Path) -> None:
    class _FastFakeCompute:
        def run_analysis(self, session_id: str, protocol_id: str, on_stage=None) -> ComputeJobResult:
            return ComputeJobResult(
                job_id=f"fake-{session_id}",
                backend="local_cpu",
                preset="fake",
                provision_ms=1,
                run_ms=1,
                est_cost_usd=0.0,
                telemetry=PoseTelemetry(
                    session_id=session_id,
                    protocol_id=protocol_id,  # type: ignore[arg-type]
                    backend="local_cpu",
                    model="fake",
                    fps=5,
                    frame_count=1,
                    duration_sec=1.0,
                    quality=PoseQuality(
                        mean_confidence=0.4,
                        framing_ok=False,
                        usable_frame_ratio=0.0,
                        estimated_error_deg=4.0,
                        warnings=["Low confidence test fixture"],
                    ),
                    metrics=PoseMetrics(
                        primary_metric_label="Test",
                        left_label="L",
                        right_label="R",
                        left_peak_rom_deg=0.0,
                        right_peak_rom_deg=0.0,
                        asymmetry_delta_deg=0.0,
                        target_band_min_deg=0.0,
                        target_band_max_deg=100.0,
                        max_deviation_value=0.0,
                        max_deviation_label="none",
                        rep_count=0,
                        rep_peaks_sec=[],
                    ),
                    flagged_events=[],
                    keyframes=[],
                    frames=[],
                ),
            )

    storage = LocalDiskStorageAdapter(base_dir=tmp_path / "store", secret=b"rl-secret")
    adapters = ExternalAdapters(
        storage=storage,
        compute=_FastFakeCompute(),
        token_factory=LocalTokenFactoryAdapter(),
        tavily=LocalClinicalTavilyAdapter(),
        composio=LocalDemoComposioAdapter(),
    )
    app = create_app(
        db_path=tmp_path / "sessions.db",
        adapters=adapters,
        gpu_rate_limit_per_hour=5,
        trust_proxy_headers=True,
    )
    client = TestClient(app)

    # 403/404/409 rejected requests must NOT consume IP quota
    assert client.post("/api/sessions/case-a-knee-valgus/analyze", headers={"X-Forwarded-For": "203.0.113.10"}).status_code == 403
    assert client.post("/api/sessions/s_missing12345/analyze", headers={"X-Forwarded-For": "203.0.113.10"}).status_code == 404
    stop = client.post(
        "/api/sessions",
        json={"protocol_id": "knee_mini_squat", "pain_score": 8, "acute_trauma_or_pop": True, "consent_24h_delete": True},
    ).json()["id"]
    assert client.post(f"/api/sessions/{stop}/analyze", headers={"X-Forwarded-For": "203.0.113.10"}).status_code == 409

    # 5 valid jobs from IP A succeed (202)
    ids_a: list[str] = []
    for _ in range(5):
        sid = client.post(
            "/api/sessions",
            json={"protocol_id": "knee_mini_squat", "pain_score": 2, "consent_24h_delete": True},
        ).json()["id"]
        ids_a.append(sid)
        clip = storage.base_dir / "sessions" / sid / "input.mp4"
        clip.parent.mkdir(parents=True, exist_ok=True)
        clip.write_bytes(b"\x00\x00\x00\x18ftypmp42" + b"0" * 32)
        res = client.post(f"/api/sessions/{sid}/analyze", headers={"X-Forwarded-For": "203.0.113.10"})
        assert res.status_code == 202

    # 6th job from IP A returns 429 with Retry-After
    sid_6 = client.post(
        "/api/sessions",
        json={"protocol_id": "knee_mini_squat", "pain_score": 2, "consent_24h_delete": True},
    ).json()["id"]
    clip_6 = storage.base_dir / "sessions" / sid_6 / "input.mp4"
    clip_6.parent.mkdir(parents=True, exist_ok=True)
    clip_6.write_bytes(b"\x00\x00\x00\x18ftypmp42" + b"0" * 32)
    blocked = client.post(f"/api/sessions/{sid_6}/analyze", headers={"X-Forwarded-For": "203.0.113.10"})
    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) >= 1
    assert "rate limit" in blocked.json()["detail"].lower()

    # Different IP B is still allowed (202)
    other_ip = client.post(f"/api/sessions/{sid_6}/analyze", headers={"X-Forwarded-For": "198.51.100.22"})
    assert other_ip.status_code == 202

    # Let background threads finish before temp cleanup
    time.sleep(0.15)


def test_reference_cases_fast_load_freeze_dry_run_and_compliance_docs(tmp_path: Path) -> None:
    app = create_app(db_path=tmp_path / "ref.db")
    client = TestClient(app)

    t0 = time.monotonic()
    for cid in ("case-a-knee-valgus", "case-b-shoulder-abduction", "case-c-red-flag-stop"):
        assert client.get(f"/api/sessions/{cid}").status_code == 200
    assert (time.monotonic() - t0) < 1.0

    script = API_DIR / "scripts" / "freeze_reference_cases.py"
    proc = subprocess.run(
        [sys.executable, str(script), "--dry-run"],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, proc.stderr
    manifest = json.loads(proc.stdout)
    assert manifest["dry_run"] is True
    assert len(manifest["cases"]) == 3
    assert all("cases/" in c["protected_s3_key"] for c in manifest["cases"])

    assert (REPO_ROOT / "LICENSE").exists()
    assert "Apache License" in (REPO_ROOT / "LICENSE").read_text(encoding="utf-8")
    assert (REPO_ROOT / "apps" / "api" / "Dockerfile").exists()
    assert (REPO_ROOT / "apps" / "web" / "vercel.json").exists()

    demo_script = (REPO_ROOT / "docs" / "demo-script.md").read_text(encoding="utf-8")
    for verified_fact in (
        "2027-03-11",
        "2027-04-09",
        "Apache-2.0",
        "https://api.tokenfactory.nebius.com/v1/",
        "nvidia/nemotron-3.5-super-vl-120b-a12b",
        "nvidia/Nemotron-3.5-Lightning",
        "AsyncComposio",
    ):
        assert verified_fact in demo_script
