from __future__ import annotations

import json
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from adapters import ExternalAdapters
from main import create_app
from schemas import ClinicalCitation, UploadUrlResponse
from scripts.configure_nebius_bucket import (
    build_cors_configuration,
    build_lifecycle_configuration,
)
from storage import (
    LocalDiskStorageAdapter,
    MAX_UPLOAD_BYTES,
    NebiusS3StorageAdapter,
    validate_session_prefix,
)


class FakeStorageAdapter:
    def __init__(self, deleted_count: int = 2) -> None:
        self.presign_calls: list[tuple[str, str, int]] = []
        self.delete_calls: list[str] = []
        self.deleted_count = deleted_count

    def presign_upload(self, session_id: str, content_type: str, size_bytes: int) -> dict:
        self.presign_calls.append((session_id, content_type, size_bytes))
        norm_ct = content_type.split(";", 1)[0].strip().lower()
        ext = (
            "mov"
            if norm_ct == "video/quicktime"
            else "webm"
            if norm_ct == "video/webm"
            else "mp4"
        )
        return {
            "session_id": session_id,
            "bucket": "rehabbridge-test-bucket",
            "raw_key": f"sessions/{session_id}/input.{ext}",
            "upload_url": f"https://storage.eu-north1.nebius.cloud/rehabbridge-test-bucket/sessions/{session_id}/input.{ext}?X-Amz-Expires=600",
            "method": "PUT",
            "required_headers": {"Content-Type": content_type},
            "presign_expires_in_sec": 600,
            "object_ttl_hours": 24,
            "object_expires_at": "2026-12-28T00:00:00+00:00",
        }

    def delete_session_prefix(self, session_id: str) -> int:
        self.delete_calls.append(session_id)
        return self.deleted_count


class FakeComputeAdapter:
    def submit_job(self, session_id: str, protocol_id: str) -> str:
        return f"fake-job-{session_id}"


class FakeTokenFactoryAdapter:
    def generate_assessment(self, payload: dict) -> dict:
        return {}


class FakeTavilyAdapter:
    def fetch_urgent_triage(self, protocol_id: str) -> list[ClinicalCitation]:
        return [
            ClinicalCitation(
                id="FAKE_URGENT",
                title="Urgent clinical evaluation guidance",
                domain="medlineplus.gov",
                url="https://medlineplus.gov/kneeinjuriesanddisorders.html",
                extracted_snippet="Seek medical care for acute symptoms.",
            )
        ]


class FakeComposioAdapter:
    def execute_action(self, tool_slug: str, arguments: dict, user_id: str) -> dict:
        return {"status": "ok"}


def _make_client(tmp_path: Path, storage=None) -> tuple[TestClient, object]:
    storage_adapter = storage or FakeStorageAdapter()
    adapters = ExternalAdapters(
        storage=storage_adapter,
        compute=FakeComputeAdapter(),
        token_factory=FakeTokenFactoryAdapter(),
        tavily=FakeTavilyAdapter(),
        composio=FakeComposioAdapter(),
    )
    app = create_app(db_path=tmp_path / "sessions.db", adapters=adapters)
    return TestClient(app), storage_adapter


def _create_safe_session(client: TestClient) -> str:
    res = client.post(
        "/api/sessions",
        json={
            "protocol_id": "knee_mini_squat",
            "pain_score": 2,
            "consent_24h_delete": True,
        },
    )
    assert res.status_code == 201
    return res.json()["id"]


@pytest.mark.parametrize(
    ("content_type", "expected_ext"),
    [
        ("video/mp4", "mp4"),
        ("video/mp4; codecs=avc1", "mp4"),
        ("video/quicktime", "mov"),
        ("video/webm", "webm"),
        ("video/webm; codecs=vp9", "webm"),
    ],
)
def test_upload_url_accepts_mp4_and_mov_and_persists_trace(
    tmp_path: Path, content_type: str, expected_ext: str
) -> None:
    storage = FakeStorageAdapter()
    client, _ = _make_client(tmp_path, storage=storage)
    session_id = _create_safe_session(client)

    res = client.post(
        f"/api/sessions/{session_id}/upload-url",
        json={"content_type": content_type, "size_bytes": 1024, "filename": f"clip.{expected_ext}"},
    )
    assert res.status_code == 200
    body = UploadUrlResponse.model_validate(res.json())
    assert body.session_id == session_id
    assert body.method == "PUT"
    assert body.raw_key == f"sessions/{session_id}/input.{expected_ext}"
    assert body.object_ttl_hours == 24
    assert body.presign_expires_in_sec == 600
    assert body.required_headers["Content-Type"].startswith("video/")
    assert len(storage.presign_calls) == 1

    fetched = client.get(f"/api/sessions/{session_id}")
    assert fetched.status_code == 200
    assert fetched.json()["trace"]["storage"]["raw_key"] == body.raw_key
    events = client.app.state.store.get_stage_events(session_id)
    assert any(ev["stage"] == "upload_url_issued" for ev in events)


def test_upload_url_rejects_oversized_nonpositive_and_unsupported_types(tmp_path: Path) -> None:
    storage = FakeStorageAdapter()
    client, _ = _make_client(tmp_path, storage=storage)
    session_id = _create_safe_session(client)

    too_big = client.post(
        f"/api/sessions/{session_id}/upload-url",
        json={"content_type": "video/mp4", "size_bytes": MAX_UPLOAD_BYTES + 1},
    )
    assert too_big.status_code == 413

    zero_bytes = client.post(
        f"/api/sessions/{session_id}/upload-url",
        json={"content_type": "video/mp4", "size_bytes": 0},
    )
    assert zero_bytes.status_code == 422

    neg_bytes = client.post(
        f"/api/sessions/{session_id}/upload-url",
        json={"content_type": "video/mp4", "size_bytes": -10},
    )
    assert neg_bytes.status_code == 422

    bad_avi = client.post(
        f"/api/sessions/{session_id}/upload-url",
        json={"content_type": "video/x-msvideo", "size_bytes": 512},
    )
    assert bad_avi.status_code == 415

    bad_png = client.post(
        f"/api/sessions/{session_id}/upload-url",
        json={"content_type": "image/png", "size_bytes": 512},
    )
    assert bad_png.status_code == 415
    assert storage.presign_calls == []


def test_upload_url_blocks_red_flag_missing_and_reference_sessions(tmp_path: Path) -> None:
    storage = FakeStorageAdapter()
    client, _ = _make_client(tmp_path, storage=storage)

    stop_res = client.post(
        "/api/sessions",
        json={
            "protocol_id": "knee_mini_squat",
            "pain_score": 8,
            "acute_trauma_or_pop": True,
            "consent_24h_delete": True,
        },
    )
    assert stop_res.status_code == 201
    stop_id = stop_res.json()["id"]

    blocked = client.post(
        f"/api/sessions/{stop_id}/upload-url",
        json={"content_type": "video/mp4", "size_bytes": 1024},
    )
    assert blocked.status_code == 409

    missing = client.post(
        "/api/sessions/s_doesnotexist123/upload-url",
        json={"content_type": "video/mp4", "size_bytes": 1024},
    )
    assert missing.status_code == 404

    ref_case = client.post(
        "/api/sessions/case-a-knee-valgus/upload-url",
        json={"content_type": "video/mp4", "size_bytes": 1024},
    )
    assert ref_case.status_code == 403
    assert storage.presign_calls == []


def test_delete_session_purges_storage_and_db_while_protecting_reference_cases(
    tmp_path: Path,
) -> None:
    storage = FakeStorageAdapter(deleted_count=3)
    client, _ = _make_client(tmp_path, storage=storage)
    session_id = _create_safe_session(client)

    # Reference cases are never deletable and never call storage purge
    ref_del = client.delete("/api/sessions/case-a-knee-valgus")
    assert ref_del.status_code == 403
    assert storage.delete_calls == []
    assert client.get("/api/sessions/case-a-knee-valgus").status_code == 200

    # Normal session purge removes storage prefix and DB row
    deleted = client.delete(f"/api/sessions/{session_id}")
    assert deleted.status_code == 200
    assert deleted.json() == {
        "session_id": session_id,
        "deleted": True,
        "deleted_objects": 3,
    }
    assert storage.delete_calls == [session_id]
    assert client.get(f"/api/sessions/{session_id}").status_code == 404
    assert client.delete(f"/api/sessions/{session_id}").status_code == 404


@pytest.mark.parametrize(
    "bad_id",
    ["cases/case-a", "case-a-knee-valgus", "../etc", "sessions/s_12345678", "", "s_short"],
)
def test_validate_session_prefix_rejects_unsafe_ids(bad_id: str) -> None:
    with pytest.raises(ValueError):
        validate_session_prefix(bad_id)


def test_nebius_s3_adapter_presigns_sigv4_and_deletes_only_session_prefix() -> None:
    adapter = NebiusS3StorageAdapter(
        bucket="rehabbridge-media",
        region="eu-north1",
        access_key="NAKITESTACCESSKEY1234",
        secret_key="test-secret-key-value-for-offline-sigv4",
    )
    assert adapter.endpoint_url == "https://storage.eu-north1.nebius.cloud"

    session_id = "s_offlineTest12345"
    presigned = adapter.presign_upload(session_id, "video/mp4", 2048)
    parsed = urlparse(presigned["upload_url"])
    qs = parse_qs(parsed.query)
    assert parsed.netloc == "storage.eu-north1.nebius.cloud"
    assert parsed.path == f"/rehabbridge-media/sessions/{session_id}/input.mp4"
    assert qs["X-Amz-Algorithm"] == ["AWS4-HMAC-SHA256"]
    assert qs["X-Amz-Expires"] == ["600"]

    class _FakeS3Client:
        def __init__(self) -> None:
            self.list_prefixes: list[str] = []
            self.deleted_keys: list[str] = []

        def list_objects_v2(self, **kwargs):
            self.list_prefixes.append(kwargs["Prefix"])
            if "ContinuationToken" not in kwargs:
                return {
                    "Contents": [
                        {"Key": f"sessions/{session_id}/input.mp4"},
                        {"Key": f"sessions/{session_id}/keyframes/kf_01.jpg"},
                    ],
                    "IsTruncated": True,
                    "NextContinuationToken": "page-2",
                }
            return {
                "Contents": [{"Key": f"sessions/{session_id}/telemetry.json"}],
                "IsTruncated": False,
            }

        def delete_objects(self, **kwargs):
            self.deleted_keys.extend(obj["Key"] for obj in kwargs["Delete"]["Objects"])

    fake_s3 = _FakeS3Client()
    delete_adapter = NebiusS3StorageAdapter(
        bucket="rehabbridge-media",
        region="eu-north1",
        access_key="NAKITESTACCESSKEY1234",
        secret_key="test-secret-key-value-for-offline-sigv4",
        client=fake_s3,
    )
    removed = delete_adapter.delete_session_prefix(session_id)
    assert removed == 3
    assert fake_s3.list_prefixes == [f"sessions/{session_id}/", f"sessions/{session_id}/"]
    assert all(k.startswith(f"sessions/{session_id}/") for k in fake_s3.deleted_keys)
    assert all(not k.startswith("cases/") for k in fake_s3.deleted_keys)


def test_local_disk_storage_adapter_roundtrip_and_signature_check(tmp_path: Path) -> None:
    local_dir = tmp_path / "local_storage"
    storage = LocalDiskStorageAdapter(base_dir=local_dir, secret=b"unit-test-secret")
    client, _ = _make_client(tmp_path, storage=storage)
    session_id = _create_safe_session(client)

    payload_bytes = b"\x00\x00\x00\x18ftypmp42" + b"0" * 128
    up_res = client.post(
        f"/api/sessions/{session_id}/upload-url",
        json={"content_type": "video/mp4", "size_bytes": len(payload_bytes)},
    )
    assert up_res.status_code == 200
    upload = up_res.json()
    rel_url = upload["upload_url"].replace("http://testserver", "")

    # Tampered token rejected
    bad_url = rel_url.replace("token=", "token=00")
    tampered = client.put(
        bad_url,
        content=payload_bytes,
        headers={"Content-Type": "video/mp4"},
    )
    assert tampered.status_code == 403

    # Valid signed PUT persists file on disk
    put_res = client.put(
        rel_url,
        content=payload_bytes,
        headers={"Content-Type": "video/mp4"},
    )
    assert put_res.status_code == 200
    stored_path = local_dir / "sessions" / session_id / "input.mp4"
    assert stored_path.exists()
    assert stored_path.read_bytes() == payload_bytes

    # Expired URL rejected
    expired_storage = LocalDiskStorageAdapter(base_dir=local_dir, secret=b"unit-test-secret")
    expired_token = expired_storage._sign(
        session_id, "input.mp4", int(time.time()) - 10, len(payload_bytes), "video/mp4"
    )
    expired_res = client.put(
        f"/api/local-storage/{session_id}/input.mp4?expires={int(time.time()) - 10}&token={expired_token}&size={len(payload_bytes)}&mime=video%2Fmp4",
        content=payload_bytes,
        headers={"Content-Type": "video/mp4"},
    )
    assert expired_res.status_code == 403

    # Delete removes local file and DB row
    del_res = client.delete(f"/api/sessions/{session_id}")
    assert del_res.status_code == 200
    assert del_res.json()["deleted_objects"] == 1
    assert not stored_path.exists()
    assert client.get(f"/api/sessions/{session_id}").status_code == 404


def test_configure_nebius_bucket_helpers_and_dry_run() -> None:
    lifecycle = build_lifecycle_configuration()
    assert len(lifecycle["Rules"]) == 1
    rule = lifecycle["Rules"][0]
    assert rule["Status"] == "Enabled"
    assert rule["Filter"] == {"Prefix": "sessions/"}
    assert rule["Expiration"] == {"Days": 1}

    cors = build_cors_configuration(["https://rehabbridge.vercel.app/", "http://localhost:3000"])
    cors_rule = cors["CORSRules"][0]
    assert cors_rule["AllowedMethods"] == ["PUT", "GET", "HEAD"]
    assert cors_rule["AllowedOrigins"] == [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://rehabbridge.vercel.app",
    ]

    script_path = Path(__file__).resolve().parents[1] / "scripts" / "configure_nebius_bucket.py"
    proc = subprocess.run(
        [
            sys.executable,
            str(script_path),
            "--dry-run",
            "--bucket",
            "rehabbridge-media",
            "--region",
            "eu-north1",
            "--origin",
            "https://rehabbridge.vercel.app",
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, proc.stderr
    data = json.loads(proc.stdout)
    assert data["endpoint_url"] == "https://storage.eu-north1.nebius.cloud"
    assert data["lifecycle"]["Rules"][0]["Filter"] == {"Prefix": "sessions/"}
    assert "https://rehabbridge.vercel.app" in data["cors"]["CORSRules"][0]["AllowedOrigins"]
