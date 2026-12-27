from __future__ import annotations

import subprocess
import sys
import time
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from adapters import ExternalAdapters
from composio_adapter import LocalDemoComposioAdapter
from compute import LocalComputeAdapter
from main import create_app
from schemas import PoseTelemetry, RedFlagIntake
from storage import LocalDiskStorageAdapter
from tavily_client import APPROVED_CLINICAL_DOMAINS, LocalClinicalTavilyAdapter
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


class _RotatingUrlStorage(LocalDiskStorageAdapter):
    def __init__(self, base_dir: Path, secret: bytes) -> None:
        super().__init__(base_dir=base_dir, secret=secret)
        self._sign_counter = 0

    def presign_download(self, raw_key: str) -> str:
        self._sign_counter += 1
        return f"https://storage.eu-north1.nebius.cloud/rehabbridge-media/{raw_key}?sig=tok{self._sign_counter}"


class _FailingTavily:
    def retrieve_clinical_guidance(self, query: str, protocol_id: str, urgent_only: bool = False):
        raise RuntimeError("Tavily 503 transient outage")

    def fetch_urgent_triage(self, protocol_id: str):
        raise RuntimeError("Tavily 503 transient outage")


class _FailingTokenFactory:
    def generate_clinical_query(self, intake: RedFlagIntake, telemetry: PoseTelemetry):
        raise TimeoutError("Token Factory query timeout")

    def generate_multimodal_assessment(
        self, intake, telemetry, keyframe_data_urls, grounding, gate
    ):
        raise TimeoutError("Token Factory VLM timeout")

    def translate_summary(self, summary_en: str, target_languages=("en", "es", "fr", "hi", "ar")):
        raise TimeoutError("Token Factory translate timeout")


def test_get_session_resigns_fresh_presigned_video_urls_on_each_read(tmp_path: Path) -> None:
    storage = _RotatingUrlStorage(base_dir=tmp_path / "store", secret=b"resign-secret")
    compute = LocalComputeAdapter(backend="local_cpu", data_root=storage.base_dir)
    adapters = ExternalAdapters(
        storage=storage,
        compute=compute,
        token_factory=LocalTokenFactoryAdapter(),
        tavily=LocalClinicalTavilyAdapter(),
        composio=LocalDemoComposioAdapter(),
    )
    app = create_app(db_path=tmp_path / "sessions.db", adapters=adapters)
    client = TestClient(app)

    sid = client.post(
        "/api/sessions",
        json={"protocol_id": "knee_mini_squat", "pain_score": 2, "consent_24h_delete": True},
    ).json()["id"]
    _generate_tiny_mp4(storage.base_dir / "sessions" / sid / "input.mp4")

    assert client.post(f"/api/sessions/{sid}/analyze").status_code == 202
    with client.stream("GET", f"/api/sessions/{sid}/events") as stream:
        for _ in stream.iter_text():
            pass

    stored_before = app.state.store.get_session(sid)
    assert stored_before is not None

    first = client.get(f"/api/sessions/{sid}").json()
    second = client.get(f"/api/sessions/{sid}").json()
    assert first["telemetry"]["video_url"] != second["telemetry"]["video_url"]
    assert first["telemetry"]["skeleton_video_url"] != second["telemetry"]["skeleton_video_url"]
    assert "sig=tok" in second["telemetry"]["video_url"]
    assert "sig=tok" in second["telemetry"]["skeleton_video_url"]

    # Stored SQLite row is not mutated by GET re-signing
    stored_after = app.state.store.get_session(sid)
    assert stored_after is not None
    assert stored_after.telemetry.video_url == stored_before.telemetry.video_url
    assert stored_after.telemetry.skeleton_video_url == stored_before.telemetry.skeleton_video_url
    time.sleep(0.05)


def test_get_session_exposes_uploaded_state_and_stage_events_for_reload(tmp_path: Path) -> None:
    storage = LocalDiskStorageAdapter(base_dir=tmp_path / "store", secret=b"reload-secret")
    adapters = ExternalAdapters(
        storage=storage,
        compute=LocalComputeAdapter(backend="local_cpu", data_root=storage.base_dir),
        token_factory=LocalTokenFactoryAdapter(),
        tavily=LocalClinicalTavilyAdapter(),
        composio=LocalDemoComposioAdapter(),
    )
    app = create_app(db_path=tmp_path / "sessions.db", adapters=adapters)
    client = TestClient(app)

    sid = client.post(
        "/api/sessions",
        json={"protocol_id": "knee_mini_squat", "pain_score": 2, "consent_24h_delete": True},
    ).json()["id"]

    payload_bytes = b"\x00\x00\x00\x18ftypmp42" + b"1" * 256
    up_url = client.post(
        f"/api/sessions/{sid}/upload-url",
        json={"content_type": "video/mp4", "size_bytes": len(payload_bytes)},
    ).json()["upload_url"]
    rel_url = up_url.replace("http://testserver", "")
    assert (
        client.put(rel_url, content=payload_bytes, headers={"Content-Type": "video/mp4"}).status_code
        == 200
    )

    fetched = client.get(f"/api/sessions/{sid}").json()
    assert fetched["lifecycle_status"] == "uploaded"
    assert fetched["has_uploaded_clip"] is True
    assert any(ev["stage"] == "uploaded" for ev in fetched["stage_events"])
    assert any(ev["size_bytes"] == len(payload_bytes) for ev in fetched["stage_events"] if ev["stage"] == "uploaded")


def test_analysis_preserves_gpu_telemetry_when_tavily_and_token_factory_fail(tmp_path: Path) -> None:
    storage = LocalDiskStorageAdapter(base_dir=tmp_path / "store", secret=b"fallback-secret")
    compute = LocalComputeAdapter(backend="local_cpu", data_root=storage.base_dir)
    adapters = ExternalAdapters(
        storage=storage,
        compute=compute,
        token_factory=_FailingTokenFactory(),  # type: ignore[arg-type]
        tavily=_FailingTavily(),  # type: ignore[arg-type]
        composio=LocalDemoComposioAdapter(),
    )
    app = create_app(db_path=tmp_path / "sessions.db", adapters=adapters)
    client = TestClient(app)

    sid = client.post(
        "/api/sessions",
        json={"protocol_id": "knee_mini_squat", "pain_score": 2, "consent_24h_delete": True},
    ).json()["id"]
    _generate_tiny_mp4(storage.base_dir / "sessions" / sid / "input.mp4")

    assert client.post(f"/api/sessions/{sid}/analyze").status_code == 202
    sse_out = ""
    with client.stream("GET", f"/api/sessions/{sid}/events") as stream:
        for chunk in stream.iter_text():
            sse_out += chunk

    assert '"stage": "complete"' in sse_out
    assert "FALLBACK" in sse_out

    fetched = client.get(f"/api/sessions/{sid}").json()
    assert fetched["lifecycle_status"] == "complete"
    assert len(fetched["telemetry"]["frames"]) > 0
    assert fetched["telemetry"]["video_url"] is not None
    assert fetched["telemetry"]["skeleton_video_url"] is not None
    assert len(fetched["assessment"]["citations"]) >= 2
    assert all(c["domain"] in APPROVED_CLINICAL_DOMAINS for c in fetched["assessment"]["citations"])
    assert set(fetched["assessment"]["translations"].keys()) == {"en", "es", "fr", "hi", "ar"}
    roles = [c["role"] for c in fetched["trace"]["token_factory"]]
    assert roles == [
        "query_generation (fallback)",
        "multimodal_assessment (fallback)",
        "translation (fallback)",
    ]
    time.sleep(0.05)
