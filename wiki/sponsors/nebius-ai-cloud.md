# Nebius AI Cloud

> Sources: Nebius AI Cloud Docs, Unknown
> Raw: [nebius-ai-cloud-serverless-and-storage.md](../../raw/sponsors/nebius-ai-cloud-serverless-and-storage.md)
> Updated: 2026-12-26

## Overview

Nebius AI Cloud provides Serverless AI compute (Devlabs, Jobs, and Endpoints) plus S3-compatible Object Storage that mounts directly inside containerized GPU jobs.

## Serverless AI Jobs

Jobs run finite containerized workloads that terminate automatically on completion and bill per second only while active.

Lifecycle states:
- `PROVISIONING`: allocates GPU hardware and prepares the VM; retries up to 30 minutes if capacity is unavailable.
- `STARTING`: pulls the image and initializes the container.
- `RUNNING`: executes the container workload.
- Terminal states: completion or failure reported via `status.exit_code`.

Job orchestration runs through `nebius ai job create` (using `--async --format json`, `--platform`, `--preset`, and `--volume`) and `nebius ai job get`, or through the Python SDK (`from nebius.sdk import SDK` and `from nebius.aio.cli_config import Config`). The job timeout covers both provisioning and container startup.

## NVIDIA L40S Pricing

Compute bills per second, normalized per hour (3600 seconds):
- On-demand NVIDIA L40S (Intel CPU config): starts around $1.55 per GPU-hour.
- Preemptible NVIDIA L40S: starts around $0.74 per GPU-hour at a flat preemptible rate.

## Object Storage (S3-Compatible)

- Regional endpoint format: `https://storage.<region_ID>.nebius.cloud` (example: `https://storage.eu-north1.nebius.cloud`).
- Python `boto3` client requires `region_name` and `endpoint_url`.
- Static access keys from Nebius service accounts start with `NAKI...` (passed directly or via `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`).
- Pricing: standard volume around $0.0147 per GiB/month; egress around $0.015 per GiB.
- Buckets mount directly into Serverless Jobs via `--volume`.

## See Also

- [Nebius AI Builder Hackathon](../hackathon/nebius-ai-builder-hackathon.md)
- [Nebius Token Factory](nebius-token-factory.md)
