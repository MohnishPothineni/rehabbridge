"""Configure 24h TTL lifecycle expiration and browser CORS on Nebius Object Storage."""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Sequence

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from storage import default_nebius_endpoint

DEFAULT_LOCAL_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]


def build_lifecycle_configuration(
    session_prefix: str = "sessions/",
    expire_days: int = 1,
) -> dict:
    """Expire anonymous session uploads after 24h while keeping cases/ untouched."""
    return {
        "Rules": [
            {
                "ID": "rehabbridge-sessions-24h-ttl",
                "Status": "Enabled",
                "Filter": {"Prefix": session_prefix},
                "Expiration": {"Days": expire_days},
                "AbortIncompleteMultipartUpload": {"DaysAfterInitiation": expire_days},
            }
        ]
    }


def build_cors_configuration(origins: Sequence[str]) -> dict:
    """Allow direct browser PUT/GET/HEAD uploads from localhost and production origins."""
    merged: list[str] = []
    for candidate in [*DEFAULT_LOCAL_ORIGINS, *origins]:
        cleaned = candidate.strip().rstrip("/")
        if cleaned and cleaned not in merged:
            merged.append(cleaned)
    return {
        "CORSRules": [
            {
                "AllowedOrigins": merged,
                "AllowedMethods": ["PUT", "GET", "HEAD"],
                "AllowedHeaders": ["*"],
                "ExposeHeaders": ["ETag", "Content-Length", "Content-Type"],
                "MaxAgeSeconds": 3600,
            }
        ]
    }


def parse_args(argv: Sequence[str] | None = None) -> argparse.Namespace:
    env_origins = [
        o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()
    ]
    parser = argparse.ArgumentParser(
        description="Apply 24-hour TTL lifecycle and browser CORS policy to a Nebius S3 bucket."
    )
    parser.add_argument(
        "--bucket",
        default=os.environ.get("NEBIUS_S3_BUCKET", ""),
        help="Target Nebius Object Storage bucket name (defaults to NEBIUS_S3_BUCKET).",
    )
    parser.add_argument(
        "--region",
        default=os.environ.get("NEBIUS_S3_REGION", "eu-north1"),
        help="Nebius region ID (defaults to NEBIUS_S3_REGION or eu-north1).",
    )
    parser.add_argument(
        "--endpoint",
        default=os.environ.get("NEBIUS_S3_ENDPOINT", ""),
        help="Optional override for https://storage.<region>.nebius.cloud.",
    )
    parser.add_argument(
        "--origin",
        action="append",
        dest="origins",
        default=list(env_origins),
        help="Additional allowed browser origin (repeatable, e.g. https://rehabbridge.vercel.app).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print lifecycle and CORS JSON payloads without contacting Nebius.",
    )
    return parser.parse_args(argv)


def main(argv: Sequence[str] | None = None) -> int:
    args = parse_args(argv)
    if not args.bucket:
        print("Error: --bucket or NEBIUS_S3_BUCKET is required.", file=sys.stderr)
        return 2

    endpoint_url = args.endpoint.strip() or default_nebius_endpoint(args.region)
    lifecycle = build_lifecycle_configuration(session_prefix="sessions/", expire_days=1)
    cors = build_cors_configuration(args.origins)

    payload = {
        "bucket": args.bucket,
        "region": args.region,
        "endpoint_url": endpoint_url,
        "lifecycle": lifecycle,
        "cors": cors,
    }

    if args.dry_run:
        print(json.dumps(payload, indent=2))
        return 0

    access_key = os.environ.get("NEBIUS_S3_ACCESS_KEY", "").strip()
    secret_key = os.environ.get("NEBIUS_S3_SECRET_KEY", "").strip()
    if not access_key or not secret_key:
        print(
            "Error: NEBIUS_S3_ACCESS_KEY and NEBIUS_S3_SECRET_KEY are required for live apply.",
            file=sys.stderr,
        )
        return 2

    import boto3
    from botocore.config import Config

    s3 = boto3.client(
        "s3",
        region_name=args.region,
        endpoint_url=endpoint_url,
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
        config=Config(signature_version="s3v4"),
    )

    s3.put_bucket_lifecycle_configuration(
        Bucket=args.bucket,
        LifecycleConfiguration=lifecycle,
    )
    s3.put_bucket_cors(
        Bucket=args.bucket,
        CORSConfiguration=cors,
    )

    verified_lifecycle = s3.get_bucket_lifecycle_configuration(Bucket=args.bucket)
    verified_cors = s3.get_bucket_cors(Bucket=args.bucket)
    print(
        json.dumps(
            {
                "status": "applied",
                "bucket": args.bucket,
                "endpoint_url": endpoint_url,
                "lifecycle_rules": verified_lifecycle.get("Rules", []),
                "cors_rules": verified_cors.get("CORSRules", []),
            },
            indent=2,
            default=str,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
