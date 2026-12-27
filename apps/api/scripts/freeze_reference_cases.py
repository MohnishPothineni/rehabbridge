"""Freeze processed reference cases into sample-cases/ and optionally upload to Nebius cases/ prefix."""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Sequence

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from cases_data import REFERENCE_CASES
from storage import default_nebius_endpoint

SAMPLE_CASES_DIR = Path(__file__).resolve().parents[3] / "sample-cases"


def freeze_cases(
    output_dir: Path = SAMPLE_CASES_DIR,
    upload_to_s3: bool = False,
    dry_run: bool = False,
) -> list[dict[str, str]]:
    """Export Case A, Case B, and Case C JSON snapshots into protected non-expiring locations."""
    manifest: list[dict[str, str]] = []
    if not dry_run:
        output_dir.mkdir(parents=True, exist_ok=True)

    for case_id, detail in REFERENCE_CASES.items():
        local_path = output_dir / f"{case_id}.json"
        s3_key = f"cases/{case_id}/session.json"
        manifest.append(
            {
                "case_id": case_id,
                "local_path": str(local_path),
                "protected_s3_key": s3_key,
                "protocol_id": detail.telemetry.protocol_id,
            }
        )
        if dry_run:
            continue

        payload = detail.model_dump_json(indent=2)
        local_path.write_text(payload, encoding="utf-8")

        if upload_to_s3:
            import boto3
            from botocore.config import Config

            bucket = os.environ["NEBIUS_S3_BUCKET"]
            region = os.environ.get("NEBIUS_S3_REGION", "eu-north1")
            endpoint = os.environ.get("NEBIUS_S3_ENDPOINT") or default_nebius_endpoint(region)
            s3 = boto3.client(
                "s3",
                region_name=region,
                endpoint_url=endpoint,
                aws_access_key_id=os.environ["NEBIUS_S3_ACCESS_KEY"],
                aws_secret_access_key=os.environ["NEBIUS_S3_SECRET_KEY"],
                config=Config(signature_version="s3v4"),
            )
            s3.put_object(
                Bucket=bucket,
                Key=s3_key,
                Body=payload.encode("utf-8"),
                ContentType="application/json",
            )

    return manifest


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Freeze RehabBridge reference cases into sample-cases/ and protected S3 cases/ prefix."
    )
    parser.add_argument("--dry-run", action="store_true", help="Print target manifest without writing files.")
    parser.add_argument("--upload-s3", action="store_true", help="Also upload JSON under Nebius S3 cases/ prefix.")
    args = parser.parse_args(argv)

    manifest = freeze_cases(upload_to_s3=args.upload_s3, dry_run=args.dry_run)
    print(json.dumps({"dry_run": args.dry_run, "cases": manifest}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
