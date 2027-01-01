from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import secrets
import shutil
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.parse import quote

MAX_UPLOAD_BYTES = 30 * 1024 * 1024  # 30 MiB (31,457,280 bytes)
ALLOWED_VIDEO_CONTENT_TYPES: dict[str, str] = {
    "video/mp4": "mp4",
    "video/quicktime": "mov",
    "video/webm": "webm",
}
SESSION_ID_RE = re.compile(r"^s_[A-Za-z0-9_-]{8,64}$")
PRESIGN_TTL_SEC = 600  # 10 minutes
OBJECT_TTL_HOURS = 24


class UnsupportedMediaTypeError(ValueError):
    """Raised when an upload MIME type is not MP4 or MOV."""


class InvalidUploadSizeError(ValueError):
    """Raised when an upload reports a non-positive byte count."""


class PayloadTooLargeError(ValueError):
    """Raised when an upload exceeds the 30 MiB cap."""


class UploadVerificationError(PermissionError):
    """Raised when a signed local upload request fails verification."""


def validate_session_prefix(session_id: str) -> str:
    """Validate anonymous session ID and return its isolated storage prefix."""
    if not SESSION_ID_RE.match(session_id):
        raise ValueError(
            f"Refusing unsafe storage prefix for session ID '{session_id}'."
        )
    return f"sessions/{session_id}/"


def normalize_video_content_type(content_type: str) -> tuple[str, str]:
    """Normalize Content-Type header (stripping codecs) and enforce MP4/MOV."""
    normalized = content_type.split(";", 1)[0].strip().lower()
    ext = ALLOWED_VIDEO_CONTENT_TYPES.get(normalized)
    if ext is None:
        allowed = ", ".join(sorted(ALLOWED_VIDEO_CONTENT_TYPES.keys()))
        raise UnsupportedMediaTypeError(
            f"Unsupported video format '{content_type}'. Allowed formats: {allowed}."
        )
    return normalized, ext


def validate_upload_size(size_bytes: int) -> None:
    """Enforce strictly positive byte counts up to MAX_UPLOAD_BYTES (30 MiB)."""
    if size_bytes <= 0:
        raise InvalidUploadSizeError("Upload size must be greater than 0 bytes.")
    if size_bytes > MAX_UPLOAD_BYTES:
        mb = MAX_UPLOAD_BYTES // (1024 * 1024)
        raise PayloadTooLargeError(
            f"File exceeds the {mb} MB maximum upload size ({size_bytes} bytes provided)."
        )


def session_input_key(session_id: str, ext: str) -> str:
    """Build the session-scoped raw video key (never under protected cases/)."""
    prefix = validate_session_prefix(session_id)
    if ext not in ("mp4", "mov", "webm"):
        raise UnsupportedMediaTypeError(f"Unsupported video extension '{ext}'.")
    return f"{prefix}input.{ext}"


def default_nebius_endpoint(region: str) -> str:
    """Build the documented Nebius S3-compatible regional endpoint URL."""
    clean_region = region.strip()
    if not clean_region:
        raise ValueError("NEBIUS_S3_REGION must be non-empty.")
    return f"https://storage.{clean_region}.nebius.cloud"


def _ttl_expiry_iso(hours: int = OBJECT_TTL_HOURS) -> str:
    return (datetime.now(timezone.utc) + timedelta(hours=hours)).isoformat()


class NebiusS3StorageAdapter:
    """S3-compatible adapter targeting Nebius Object Storage (NAKI... static keys)."""

    def __init__(
        self,
        bucket: str,
        region: str,
        access_key: str,
        secret_key: str,
        endpoint_url: str | None = None,
        presign_ttl_sec: int = PRESIGN_TTL_SEC,
        client: Any | None = None,
    ) -> None:
        self.bucket = bucket
        self.region = region
        self.endpoint_url = endpoint_url or default_nebius_endpoint(region)
        self.presign_ttl_sec = presign_ttl_sec
        if client is not None:
            self.client = client
        else:
            import boto3
            from botocore.config import Config

            self.client = boto3.client(
                "s3",
                region_name=self.region,
                endpoint_url=self.endpoint_url,
                aws_access_key_id=access_key,
                aws_secret_access_key=secret_key,
                config=Config(signature_version="s3v4"),
            )

    def presign_upload(
        self, session_id: str, content_type: str, size_bytes: int
    ) -> dict[str, Any]:
        mime, ext = normalize_video_content_type(content_type)
        validate_upload_size(size_bytes)
        raw_key = session_input_key(session_id, ext)
        upload_url = self.client.generate_presigned_url(
            ClientMethod="put_object",
            Params={
                "Bucket": self.bucket,
                "Key": raw_key,
                "ContentType": mime,
                "ContentLength": size_bytes,
            },
            ExpiresIn=self.presign_ttl_sec,
            HttpMethod="PUT",
        )
        return {
            "session_id": session_id,
            "bucket": self.bucket,
            "raw_key": raw_key,
            "upload_url": upload_url,
            "method": "PUT",
            "required_headers": {"Content-Type": mime},
            "presign_expires_in_sec": self.presign_ttl_sec,
            "object_ttl_hours": OBJECT_TTL_HOURS,
            "object_expires_at": _ttl_expiry_iso(OBJECT_TTL_HOURS),
        }

    def delete_session_prefix(self, session_id: str) -> int:
        prefix = validate_session_prefix(session_id)
        deleted_count = 0
        continuation_token: str | None = None

        while True:
            kwargs: dict[str, Any] = {"Bucket": self.bucket, "Prefix": prefix}
            if continuation_token:
                kwargs["ContinuationToken"] = continuation_token
            response = self.client.list_objects_v2(**kwargs)
            keys = [obj["Key"] for obj in response.get("Contents", []) if "Key" in obj]
            for start in range(0, len(keys), 1000):
                chunk = keys[start : start + 1000]
                self.client.delete_objects(
                    Bucket=self.bucket,
                    Delete={"Objects": [{"Key": key} for key in chunk], "Quiet": True},
                )
                deleted_count += len(chunk)
            if not response.get("IsTruncated"):
                break
            continuation_token = response.get("NextContinuationToken")

        return deleted_count

    def presign_download(self, raw_key: str) -> str:
        if ".." in raw_key.split("/"):
            raise ValueError(f"Unsafe storage key '{raw_key}'.")
        return self.client.generate_presigned_url(
            ClientMethod="get_object",
            Params={"Bucket": self.bucket, "Key": raw_key},
            ExpiresIn=self.presign_ttl_sec,
            HttpMethod="GET",
        )

    def read_json(self, raw_key: str) -> dict[str, Any]:
        return json.loads(self.read_bytes(raw_key).decode("utf-8"))

    def read_bytes(self, raw_key: str) -> bytes:
        if ".." in raw_key.split("/"):
            raise ValueError(f"Unsafe storage key '{raw_key}'.")
        resp = self.client.get_object(Bucket=self.bucket, Key=raw_key)
        return resp["Body"].read()

    def put_bytes(
        self,
        raw_key: str,
        data: bytes,
        content_type: str = "application/octet-stream",
    ) -> None:
        if ".." in raw_key.split("/"):
            raise ValueError(f"Unsafe storage key '{raw_key}'.")
        self.client.put_object(
            Bucket=self.bucket,
            Key=raw_key,
            Body=data,
            ContentType=content_type,
        )

    def object_exists(self, raw_key: str) -> bool:
        try:
            self.client.head_object(Bucket=self.bucket, Key=raw_key)
            return True
        except Exception:
            return False


class LocalDiskStorageAdapter:
    """Zero-cloud fallback storing session clips under apps/api/.local_storage."""

    def __init__(
        self,
        base_dir: str | Path | None = None,
        secret: bytes | None = None,
        presign_ttl_sec: int = PRESIGN_TTL_SEC,
    ) -> None:
        default_dir = Path(__file__).resolve().parent / ".local_storage"
        env_dir = os.environ.get("REHABBRIDGE_LOCAL_STORAGE_DIR")
        self.base_dir = Path(base_dir or env_dir or default_dir).resolve()
        env_secret = os.environ.get("REHABBRIDGE_LOCAL_STORAGE_SECRET")
        self._secret = secret or (env_secret.encode("utf-8") if env_secret else secrets.token_bytes(32))
        self.presign_ttl_sec = presign_ttl_sec
        self.bucket = "local-disk-fallback"

    def _sign(
        self, session_id: str, filename: str, expires: int, size_bytes: int, mime: str
    ) -> str:
        msg = f"{session_id}:{filename}:{expires}:{size_bytes}:{mime}".encode("utf-8")
        return hmac.new(self._secret, msg, hashlib.sha256).hexdigest()

    def presign_upload(
        self, session_id: str, content_type: str, size_bytes: int
    ) -> dict[str, Any]:
        mime, ext = normalize_video_content_type(content_type)
        validate_upload_size(size_bytes)
        raw_key = session_input_key(session_id, ext)
        filename = f"input.{ext}"
        expires = int(time.time()) + self.presign_ttl_sec
        token = self._sign(session_id, filename, expires, size_bytes, mime)
        upload_url = (
            f"/api/local-storage/{session_id}/{filename}"
            f"?expires={expires}&token={token}&size={size_bytes}&mime={quote(mime, safe='')}"
        )
        return {
            "session_id": session_id,
            "bucket": self.bucket,
            "raw_key": raw_key,
            "upload_url": upload_url,
            "method": "PUT",
            "required_headers": {"Content-Type": mime},
            "presign_expires_in_sec": self.presign_ttl_sec,
            "object_ttl_hours": OBJECT_TTL_HOURS,
            "object_expires_at": _ttl_expiry_iso(OBJECT_TTL_HOURS),
        }

    def verify_and_store(
        self,
        session_id: str,
        filename: str,
        content_type: str,
        body: bytes,
        expires: int,
        token: str,
        expected_size: int,
        expected_mime: str,
    ) -> Path:
        validate_session_prefix(session_id)
        if filename not in ("input.mp4", "input.mov", "input.webm"):
            raise UploadVerificationError("Invalid target filename.")
        if expires < int(time.time()):
            raise UploadVerificationError("Signed upload URL has expired.")

        norm_expected, expected_ext = normalize_video_content_type(expected_mime)
        if filename != f"input.{expected_ext}":
            raise UploadVerificationError("Upload filename does not match signed content type.")

        validate_upload_size(expected_size)
        expected_token = self._sign(session_id, filename, expires, expected_size, norm_expected)
        if not hmac.compare_digest(expected_token, token):
            raise UploadVerificationError("Invalid upload signature.")

        norm_actual, _ = normalize_video_content_type(content_type)
        if norm_actual != norm_expected:
            raise UnsupportedMediaTypeError(
                f"Uploaded Content-Type '{content_type}' does not match signed '{norm_expected}'."
            )

        validate_upload_size(len(body))
        if len(body) != expected_size:
            raise InvalidUploadSizeError(
                f"Uploaded body size ({len(body)}) does not match declared size ({expected_size})."
            )

        target = (self.base_dir / "sessions" / session_id / filename).resolve()
        sessions_root = (self.base_dir / "sessions").resolve()
        if sessions_root not in target.parents:
            raise UploadVerificationError("Resolved upload path escapes storage root.")

        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(body)
        return target

    def delete_session_prefix(self, session_id: str) -> int:
        validate_session_prefix(session_id)
        folder = (self.base_dir / "sessions" / session_id).resolve()
        sessions_root = (self.base_dir / "sessions").resolve()
        if sessions_root not in folder.parents or not folder.exists():
            return 0
        files = [p for p in folder.rglob("*") if p.is_file()]
        count = len(files)
        shutil.rmtree(folder)
        return count

    def purge_expired_session_dirs(
        self,
        ttl_hours: int = OBJECT_TTL_HOURS,
        now_epoch: float | None = None,
    ) -> int:
        """Remove local session folders older than ttl_hours (never touches outside sessions/)."""
        sessions_root = (self.base_dir / "sessions").resolve()
        if not sessions_root.is_dir():
            return 0
        now = time.time() if now_epoch is None else now_epoch
        cutoff = now - (ttl_hours * 3600)
        removed = 0
        for entry in list(sessions_root.iterdir()):
            if not entry.is_dir() or not SESSION_ID_RE.match(entry.name):
                continue
            resolved = entry.resolve()
            if sessions_root not in resolved.parents:
                continue
            mtimes = [resolved.stat().st_mtime]
            for child in resolved.rglob("*"):
                try:
                    mtimes.append(child.stat().st_mtime)
                except OSError:
                    continue
            if max(mtimes) <= cutoff:
                shutil.rmtree(resolved, ignore_errors=True)
                removed += 1
        return removed

    def presign_download(self, raw_key: str) -> str:
        parts = raw_key.replace("\\", "/").split("/")
        if len(parts) < 3 or parts[0] != "sessions" or ".." in parts:
            raise ValueError(f"Unsafe local storage key '{raw_key}'.")
        session_id = parts[1]
        validate_session_prefix(session_id)
        rel_path = "/".join(parts[2:])
        return f"/api/local-storage/{session_id}/{rel_path}"

    def resolve_safe_path(self, raw_key: str) -> Path:
        parts = raw_key.replace("\\", "/").split("/")
        if len(parts) < 3 or parts[0] != "sessions" or ".." in parts:
            raise ValueError(f"Unsafe local storage key '{raw_key}'.")
        validate_session_prefix(parts[1])
        target = (self.base_dir / Path(*parts)).resolve()
        sessions_root = (self.base_dir / "sessions").resolve()
        if sessions_root not in target.parents:
            raise ValueError(f"Storage path escapes sessions root: '{raw_key}'.")
        return target

    def read_json(self, raw_key: str) -> dict[str, Any]:
        return json.loads(self.read_bytes(raw_key).decode("utf-8"))

    def read_bytes(self, raw_key: str) -> bytes:
        return self.resolve_safe_path(raw_key).read_bytes()

    def put_bytes(
        self,
        raw_key: str,
        data: bytes,
        content_type: str = "application/octet-stream",
    ) -> None:
        del content_type
        target = self.resolve_safe_path(raw_key)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)

    def object_exists(self, raw_key: str) -> bool:
        try:
            return self.resolve_safe_path(raw_key).is_file()
        except ValueError:
            return False


def build_default_storage_adapter() -> NebiusS3StorageAdapter | LocalDiskStorageAdapter:
    """Use Nebius Object Storage when credentials are configured, else local disk."""
    forced = os.environ.get("REHABBRIDGE_STORAGE_BACKEND", "").strip().lower()
    bucket = os.environ.get("NEBIUS_S3_BUCKET", "").strip()
    access_key = os.environ.get("NEBIUS_S3_ACCESS_KEY", "").strip()
    secret_key = os.environ.get("NEBIUS_S3_SECRET_KEY", "").strip()
    region = os.environ.get("NEBIUS_S3_REGION", "eu-north1").strip() or "eu-north1"
    endpoint = os.environ.get("NEBIUS_S3_ENDPOINT", "").strip() or None

    if forced != "local" and bucket and access_key and secret_key:
        return NebiusS3StorageAdapter(
            bucket=bucket,
            region=region,
            access_key=access_key,
            secret_key=secret_key,
            endpoint_url=endpoint,
        )
    return LocalDiskStorageAdapter()
