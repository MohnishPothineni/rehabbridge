"""Unified compute adapter for Nebius Serverless GPU Jobs and local CPU/GPU worker runs."""

from __future__ import annotations

import json
import os
import secrets
import subprocess
import sys
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

from schemas import PoseTelemetry, ProtocolId
from storage import LocalDiskStorageAdapter

PREEMPTIBLE_L40S_USD_PER_HOUR = 0.74
DEFAULT_WORKER_IMAGE = "ghcr.io/mohnishpothineni/rehabbridge-pose-gpu:latest"
DEFAULT_GPU_PLATFORM = "gpu-l40s-intel"
DEFAULT_GPU_PRESET = "1gpu-8vcpu-32gb"

StageCallback = Callable[[dict[str, Any]], None]
CommandRunner = Callable[..., subprocess.CompletedProcess[str]]


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _import_execute_worker() -> Callable[..., dict[str, Any]]:
    worker_dir = Path(__file__).resolve().parents[2] / "workers" / "pose-gpu"
    if str(worker_dir) not in sys.path:
        sys.path.insert(0, str(worker_dir))
    from run_worker import execute_worker  # type: ignore[import-not-found]

    return execute_worker


@dataclass
class ComputeJobResult:
    job_id: str
    backend: str
    preset: str
    provision_ms: int
    run_ms: int
    est_cost_usd: float
    telemetry: PoseTelemetry


class LocalComputeAdapter:
    """Runs the shared worker in-process on local_cpu or local_gpu at $0 cloud cost."""

    def __init__(
        self,
        backend: str = "local_cpu",
        data_root: str | Path | None = None,
        sample_fps: int = 5,
    ) -> None:
        self.backend = backend if backend in ("local_cpu", "local_gpu") else "local_cpu"
        default_root = Path(__file__).resolve().parent / ".local_storage"
        self.data_root = Path(data_root or default_root).resolve()
        self.sample_fps = sample_fps

    def run_analysis(
        self,
        session_id: str,
        protocol_id: ProtocolId,
        on_stage: StageCallback | None = None,
    ) -> ComputeJobResult:
        job_id = f"{self.backend}-{session_id}-{secrets.token_hex(3)}"

        def emit(stage: str, status: str, detail: str = "") -> None:
            if on_stage is not None:
                on_stage(
                    {
                        "stage": stage,
                        "status": status,
                        "detail": detail,
                        "nebius_job_id": job_id,
                        "ts": _utc_now_iso(),
                    }
                )

        prov_start = time.monotonic()
        emit("gpu_provisioning", "PROVISIONING", f"Preparing {self.backend} worker")
        emit("gpu_provisioning", "STARTING", "Loading local kinematics runtime")
        provision_ms = int((time.monotonic() - prov_start) * 1000)

        execute_worker = _import_execute_worker()
        run_start = time.monotonic()
        emit("gpu_running", "RUNNING", f"Processing clip on {self.backend}")

        raw_telemetry = execute_worker(
            session_id=session_id,
            protocol_id=protocol_id,
            data_root=self.data_root,
            backend=self.backend,
            sample_fps=self.sample_fps,
            render_skeleton=True,
            on_progress=lambda ev: emit(
                str(ev.get("stage", "gpu_running")),
                str(ev.get("status", "RUNNING")),
                str(ev.get("detail", "")),
            ),
        )
        run_ms = max(1, int((time.monotonic() - run_start) * 1000))
        telemetry = PoseTelemetry.model_validate(raw_telemetry)
        return ComputeJobResult(
            job_id=job_id,
            backend=self.backend,
            preset=f"{self.backend} · local runtime",
            provision_ms=provision_ms,
            run_ms=run_ms,
            est_cost_usd=0.0,
            telemetry=telemetry,
        )


class NebiusServerlessComputeAdapter:
    """Submits finite GPU jobs to Nebius AI Cloud via `nebius ai job create/get`."""

    def __init__(
        self,
        bucket: str,
        storage: Any,
        image: str = DEFAULT_WORKER_IMAGE,
        platform: str = DEFAULT_GPU_PLATFORM,
        preset: str = DEFAULT_GPU_PRESET,
        timeout_sec: int = 300,
        poll_interval_sec: float = 2.0,
        max_polls: int = 160,
        runner: CommandRunner | None = None,
        sleep_fn: Callable[[float], None] = time.sleep,
    ) -> None:
        self.bucket = bucket
        self.storage = storage
        self.image = image
        self.platform = platform
        self.preset = preset
        self.timeout_sec = timeout_sec
        self.poll_interval_sec = poll_interval_sec
        self.max_polls = max_polls
        self.runner: CommandRunner = runner or subprocess.run
        self.sleep_fn = sleep_fn

    def _run_cli(self, cmd: list[str]) -> dict[str, Any]:
        proc = self.runner(cmd, capture_output=True, text=True, check=True)
        return json.loads(proc.stdout)

    def run_analysis(
        self,
        session_id: str,
        protocol_id: ProtocolId,
        on_stage: StageCallback | None = None,
    ) -> ComputeJobResult:
        create_cmd = [
            "nebius",
            "ai",
            "job",
            "create",
            "--name",
            f"rehabbridge-{session_id}",
            "--image",
            self.image,
            "--platform",
            self.platform,
            "--preset",
            self.preset,
            "--volume",
            f"{self.bucket}:/workspace/data",
            "--timeout",
            f"{self.timeout_sec}s",
            "--container-command",
            "python3",
            "--args",
            (
                f"/app/run_worker.py --session-id {session_id} "
                f"--protocol {protocol_id} --data-root /workspace/data "
                f"--backend nebius_serverless --render-skeleton"
            ),
            "--async",
            "--format",
            "json",
        ]

        created = self._run_cli(create_cmd)
        job_id = str(created.get("metadata", {}).get("id") or created.get("id") or "")
        if not job_id:
            raise RuntimeError(f"Nebius job create returned no job ID: {created}")

        def emit(stage: str, status: str, detail: str = "") -> None:
            if on_stage is not None:
                on_stage(
                    {
                        "stage": stage,
                        "status": status,
                        "detail": detail,
                        "nebius_job_id": job_id,
                        "ts": _utc_now_iso(),
                    }
                )

        started_wall = time.monotonic()
        first_running_at: float | None = None
        last_state = ""

        for _ in range(self.max_polls):
            poll_data = self._run_cli(
                ["nebius", "ai", "job", "get", job_id, "--format", "json"]
            )
            status_obj = poll_data.get("status", {})
            state = str(status_obj.get("state") or "").upper()
            exit_code = status_obj.get("exit_code")

            if state != last_state and state in ("PROVISIONING", "STARTING", "RUNNING"):
                last_state = state
                if state == "RUNNING" and first_running_at is None:
                    first_running_at = time.monotonic()
                stage_name = "gpu_running" if state == "RUNNING" else "gpu_provisioning"
                emit(stage_name, state, f"Nebius job {job_id}: {state}")

            if exit_code is not None or state in (
                "DONE",
                "COMPLETED",
                "FAILED",
                "CANCELLED",
                "ERROR",
            ):
                if exit_code not in (None, 0) or state in ("FAILED", "CANCELLED", "ERROR"):
                    raise RuntimeError(
                        f"Nebius job {job_id} failed (state={state}, exit_code={exit_code})."
                    )
                finished_wall = time.monotonic()
                provision_ms = (
                    int((first_running_at - started_wall) * 1000)
                    if first_running_at is not None
                    else 0
                )
                run_ms = (
                    int((finished_wall - first_running_at) * 1000)
                    if first_running_at is not None
                    else int((finished_wall - started_wall) * 1000)
                )
                run_ms = max(1, run_ms)
                est_cost = round((run_ms / 3_600_000.0) * PREEMPTIBLE_L40S_USD_PER_HOUR, 4)

                raw_telemetry = self.storage.read_json(f"sessions/{session_id}/telemetry.json")
                telemetry = PoseTelemetry.model_validate(raw_telemetry)
                return ComputeJobResult(
                    job_id=job_id,
                    backend="nebius_serverless",
                    preset=f"{self.platform} · {self.preset} (preemptible)",
                    provision_ms=provision_ms,
                    run_ms=run_ms,
                    est_cost_usd=est_cost,
                    telemetry=telemetry,
                )

            self.sleep_fn(self.poll_interval_sec)

        raise TimeoutError(f"Nebius job {job_id} exceeded polling limit ({self.max_polls}).")


def build_default_compute_adapter(storage: Any) -> NebiusServerlessComputeAdapter | LocalComputeAdapter:
    """Select Nebius Serverless GPU Jobs or local CPU/GPU runtime based on COMPUTE_BACKEND."""
    backend = os.environ.get("COMPUTE_BACKEND", "local_cpu").strip().lower()
    if backend == "nebius_serverless":
        bucket = os.environ.get("NEBIUS_S3_BUCKET", "").strip()
        image = os.environ.get("NEBIUS_WORKER_IMAGE", DEFAULT_WORKER_IMAGE).strip() or DEFAULT_WORKER_IMAGE
        platform = os.environ.get("NEBIUS_GPU_PLATFORM", DEFAULT_GPU_PLATFORM).strip() or DEFAULT_GPU_PLATFORM
        preset = os.environ.get("NEBIUS_GPU_PRESET", DEFAULT_GPU_PRESET).strip() or DEFAULT_GPU_PRESET
        if not bucket:
            raise ValueError("NEBIUS_S3_BUCKET is required when COMPUTE_BACKEND=nebius_serverless.")
        return NebiusServerlessComputeAdapter(
            bucket=bucket,
            storage=storage,
            image=image,
            platform=platform,
            preset=preset,
        )

    data_root = storage.base_dir if isinstance(storage, LocalDiskStorageAdapter) else None
    return LocalComputeAdapter(
        backend="local_gpu" if backend == "local_gpu" else "local_cpu",
        data_root=data_root,
    )
