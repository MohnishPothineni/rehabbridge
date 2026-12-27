# Nebius AI Cloud Serverless Jobs and Object Storage

> Source: https://docs.nebius.com (via search summaries collected in session)
> Collected: 2026-12-26
> Published: Unknown

## Serverless AI Paradigms

Nebius Serverless AI abstracts VM provisioning, cluster setup, and drivers into three paradigms:
- Devlabs: interactive browser-based Jupyter/VS Code environments.
- Jobs: finite containerized workloads that spin up, run to completion, and terminate automatically. Billed per second only while active.
- Endpoints: persistent HTTP endpoints for custom real-time inference (e.g., vLLM OpenAI-compatible containers).

## Serverless AI Job CLI, SDK, and Lifecycle

Job lifecycle states:
- `PROVISIONING`: allocates requested GPU platform/preset and prepares VM; retries up to 30 minutes if capacity is unavailable.
- `STARTING`: initializes container environment and pulls image.
- `RUNNING`: container workload is actively executing.
- Terminal states: completion or failure with `status.exit_code`.

CLI creation pattern:

```bash
nebius ai job create \
  --name train-job-01 \
  --image nvidia/cuda:12.4.0-runtime-ubuntu22.04 \
  --platform gpu-l40s-intel \
  --preset 1gpu-8vcpu-32gb \
  --volume "your-bucket-name-or-id:/workspace/data" \
  --container-command bash \
  --args "-c 'python /workspace/data/run.py'" \
  --async --format json
```

- Polling status via CLI: `nebius ai job get <JOB_ID> --format json`
- Note: `timeout` covers both provisioning and container startup duration.
- Python SDK initialization pattern:

```python
from nebius.sdk import SDK
from nebius.aio.cli_config import Config

sdk = SDK(
    config_reader=Config(),
    user_agent_prefix="my-ai-app/1.0",
)
```

## NVIDIA L40S Compute Pricing

- Billing unit: per second, normalized per hour (3600 seconds).
- On-demand NVIDIA L40S (Intel CPU configuration): starts around $1.55 per GPU-hour.
- Preemptible NVIDIA L40S: starts around $0.74 per GPU-hour (flat preemptible rate, distinct from dynamic spot pool fluctuations).

## Object Storage (S3-Compatible)

- Regional endpoint URL format: `https://storage.<region_ID>.nebius.cloud` (for example, `https://storage.eu-north1.nebius.cloud`).
- Authentication: Nebius service account static keys (`aws_access_key_id` starting with `NAKI...`, plus `aws_secret_access_key`), passed directly to `boto3` or via `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`.
- Storage pricing: standard volume around $0.0147 per GiB/month; egress traffic around $0.015 per GiB.
- Integration with Serverless Jobs: buckets can be mounted directly into container paths via `--volume` (`bucket-name-or-id:/container/path`).

```python
import boto3

region_id = "eu-north1"
s3_client = boto3.client(
    "s3",
    region_name=region_id,
    endpoint_url=f"https://storage.{region_id}.nebius.cloud",
)
```
