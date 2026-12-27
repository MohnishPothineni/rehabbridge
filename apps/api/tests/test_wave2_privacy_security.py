from __future__ import annotations

import os
import sqlite3
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from adapters import ExternalAdapters
from composio_adapter import LocalDemoComposioAdapter
from compute import ComputeJobResult
from main import create_app
from schemas import PoseMetrics, PoseQuality, PoseTelemetry
from storage import LocalDiskStorageAdapter
from tavily_client import LocalClinicalTavilyAdapter
from token_factory import LocalTokenFactoryAdapter


class _QuickFakeCompute:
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
                    warnings=["Low confidence fixture"],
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


def _write_dummy_clip(storage: LocalDiskStorageAdapter, session_id: str) -> Path:
    clip = storage.base_dir / "sessions" / session_id / "input.mp4"
    clip.parent.mkdir(parents=True, exist_ok=True)
    clip.write_bytes(b"\x00\x00\x00\x18ftypmp42" + b"0" * 32)
    return clip


def test_24h_ttl_sweeper_purges_expired_sessions_and_local_files_preserving_fresh_and_reference(
    tmp_path: Path,
) -> None:
    storage = LocalDiskStorageAdapter(base_dir=tmp_path / "store", secret=b"ttl-secret")
    adapters = ExternalAdapters(
        storage=storage,
        compute=_QuickFakeCompute(),
        token_factory=LocalTokenFactoryAdapter(),
        tavily=LocalClinicalTavilyAdapter(),
        composio=LocalDemoComposioAdapter(),
    )
    db_path = tmp_path / "sessions.db"
    app = create_app(db_path=db_path, adapters=adapters, sweep_interval_sec=3600.0)
    client = TestClient(app)

    expired_id = client.post(
        "/api/sessions",
        json={"protocol_id": "knee_mini_squat", "pain_score": 2, "consent_24h_delete": True},
    ).json()["id"]
    fresh_id = client.post(
        "/api/sessions",
        json={"protocol_id": "knee_mini_squat", "pain_score": 2, "consent_24h_delete": True},
    ).json()["id"]

    expired_clip = _write_dummy_clip(storage, expired_id)
    fresh_clip = _write_dummy_clip(storage, fresh_id)

    # Backdate expired session row and local folder mtime by 25 hours
    old_iso = (datetime.now(timezone.utc) - timedelta(hours=25)).isoformat()
    old_epoch = time.time() - (25 * 3600)
    with sqlite3.connect(str(db_path)) as conn:
        conn.execute("UPDATE sessions SET created_at = ? WHERE id = ?", (old_iso, expired_id))
        conn.commit()
    os.utime(expired_clip, (old_epoch, old_epoch))
    os.utime(expired_clip.parent, (old_epoch, old_epoch))

    # Expired session is purged on read -> HTTP 404 and folder deleted
    assert client.get(f"/api/sessions/{expired_id}").status_code == 404
    assert not expired_clip.parent.exists()

    # Fresh session and reference case stay intact
    assert client.get(f"/api/sessions/{fresh_id}").status_code == 200
    assert fresh_clip.exists()
    assert client.get("/api/sessions/case-a-knee-valgus").status_code == 200

    # Direct sweep removes orphan expired local dirs and expired DB rows
    orphan_id = "s_orphanOld123456"
    orphan_clip = _write_dummy_clip(storage, orphan_id)
    os.utime(orphan_clip, (old_epoch, old_epoch))
    os.utime(orphan_clip.parent, (old_epoch, old_epoch))
    assert storage.purge_expired_session_dirs(ttl_hours=24) == 1
    assert not orphan_clip.parent.exists()
    assert fresh_clip.exists()


def test_analyze_rejects_missing_clip_and_concurrent_runs_without_burning_quota(
    tmp_path: Path,
) -> None:
    storage = LocalDiskStorageAdapter(base_dir=tmp_path / "store", secret=b"precond-secret")
    adapters = ExternalAdapters(
        storage=storage,
        compute=_QuickFakeCompute(),
        token_factory=LocalTokenFactoryAdapter(),
        tavily=LocalClinicalTavilyAdapter(),
        composio=LocalDemoComposioAdapter(),
    )
    app = create_app(db_path=tmp_path / "sessions.db", adapters=adapters, gpu_rate_limit_per_hour=2)
    client = TestClient(app)

    sid = client.post(
        "/api/sessions",
        json={"protocol_id": "knee_mini_squat", "pain_score": 2, "consent_24h_delete": True},
    ).json()["id"]

    # Missing clip -> 400 before rate-limit check
    missing_res = client.post(f"/api/sessions/{sid}/analyze")
    assert missing_res.status_code == 400
    assert "no uploaded video clip" in missing_res.json()["detail"].lower()

    # Simulate an already-running job -> 409 before rate-limit check
    _write_dummy_clip(storage, sid)
    app.state.store.append_stage_event(
        sid,
        {"stage": "gpu_running", "status": "RUNNING", "detail": "In progress"},
        status="gpu_running",
    )
    dup_res = client.post(f"/api/sessions/{sid}/analyze")
    assert dup_res.status_code == 409
    assert "already running" in dup_res.json()["detail"].lower()

    # Verify zero rate-limit quota was consumed by either rejected call
    with sqlite3.connect(str(tmp_path / "sessions.db")) as conn:
        count = conn.execute("SELECT COUNT(*) FROM gpu_rate_limits").fetchone()[0]
    assert count == 0


def test_x_forwarded_for_ignored_when_trust_proxy_headers_false(tmp_path: Path) -> None:
    storage = LocalDiskStorageAdapter(base_dir=tmp_path / "store", secret=b"xff-secret")
    adapters = ExternalAdapters(
        storage=storage,
        compute=_QuickFakeCompute(),
        token_factory=LocalTokenFactoryAdapter(),
        tavily=LocalClinicalTavilyAdapter(),
        composio=LocalDemoComposioAdapter(),
    )
    app = create_app(
        db_path=tmp_path / "sessions.db",
        adapters=adapters,
        gpu_rate_limit_per_hour=2,
        trust_proxy_headers=False,
    )
    client = TestClient(app)

    for idx, spoofed_ip in enumerate(("198.51.100.1", "198.51.100.2", "198.51.100.3")):
        sid = client.post(
            "/api/sessions",
            json={"protocol_id": "knee_mini_squat", "pain_score": 2, "consent_24h_delete": True},
        ).json()["id"]
        _write_dummy_clip(storage, sid)
        res = client.post(
            f"/api/sessions/{sid}/analyze",
            headers={"X-Forwarded-For": spoofed_ip},
        )
        if idx < 2:
            assert res.status_code == 202
        else:
            assert res.status_code == 429

    time.sleep(0.1)
