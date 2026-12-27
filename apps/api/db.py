from __future__ import annotations

import json
import os
import sqlite3
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from schemas import SessionDetail


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class SessionStore:
    def __init__(self, db_path: str | Path | None = None) -> None:
        default_path = Path(__file__).resolve().parent / ".rehabbridge.db"
        env_path = os.environ.get("REHABBRIDGE_DB_PATH")
        self.db_path = Path(db_path or env_path or default_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), timeout=10.0)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS sessions (
                    id TEXT PRIMARY KEY,
                    protocol_id TEXT NOT NULL,
                    status TEXT NOT NULL,
                    red_flag_override INTEGER NOT NULL,
                    nebius_job_id TEXT,
                    intake_json TEXT NOT NULL,
                    detail_json TEXT NOT NULL,
                    stage_events_json TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS gpu_rate_limits (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    client_ip TEXT NOT NULL,
                    created_epoch REAL NOT NULL
                )
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_gpu_rate_limits_ip_time ON gpu_rate_limits (client_ip, created_epoch)"
            )
            conn.commit()

    def save_session(
        self,
        detail: SessionDetail,
        status: str,
        stage_events: list[dict[str, Any]],
        nebius_job_id: str | None = None,
    ) -> None:
        now = utc_now_iso()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO sessions (
                    id, protocol_id, status, red_flag_override, nebius_job_id,
                    intake_json, detail_json, stage_events_json, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    status = excluded.status,
                    red_flag_override = excluded.red_flag_override,
                    nebius_job_id = COALESCE(excluded.nebius_job_id, sessions.nebius_job_id),
                    detail_json = excluded.detail_json,
                    stage_events_json = excluded.stage_events_json,
                    updated_at = excluded.updated_at
                """,
                (
                    detail.id,
                    detail.intake.protocol_id,
                    status,
                    1 if detail.assessment.red_flag_override else 0,
                    nebius_job_id,
                    detail.intake.model_dump_json(),
                    detail.model_dump_json(),
                    json.dumps(stage_events),
                    now,
                    now,
                ),
            )
            conn.commit()

    def get_session(self, session_id: str) -> SessionDetail | None:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT detail_json FROM sessions WHERE id = ?", (session_id,)
            ).fetchone()
        if row is None:
            return None
        return SessionDetail.model_validate_json(row["detail_json"])

    def get_stage_events(self, session_id: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute(
                "SELECT stage_events_json FROM sessions WHERE id = ?", (session_id,)
            ).fetchone()
        if row is None:
            return []
        return json.loads(row["stage_events_json"])

    def get_session_meta(self, session_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT status, nebius_job_id, detail_json, stage_events_json
                FROM sessions WHERE id = ?
                """,
                (session_id,),
            ).fetchone()
        if row is None:
            return None
        return {
            "status": str(row["status"]),
            "nebius_job_id": row["nebius_job_id"],
            "detail": SessionDetail.model_validate_json(row["detail_json"]),
            "stage_events": json.loads(row["stage_events_json"]),
        }

    def append_stage_event(
        self,
        session_id: str,
        event: dict[str, Any],
        status: str | None = None,
        nebius_job_id: str | None = None,
    ) -> None:
        now = utc_now_iso()
        with self._connect() as conn:
            row = conn.execute(
                "SELECT status, nebius_job_id, stage_events_json FROM sessions WHERE id = ?",
                (session_id,),
            ).fetchone()
            if row is None:
                return
            events = json.loads(row["stage_events_json"])
            events.append(event)
            next_status = status if status is not None else str(row["status"])
            next_job_id = nebius_job_id or row["nebius_job_id"]
            conn.execute(
                """
                UPDATE sessions
                SET status = ?, nebius_job_id = ?, stage_events_json = ?, updated_at = ?
                WHERE id = ?
                """,
                (next_status, next_job_id, json.dumps(events), now, session_id),
            )
            conn.commit()

    def delete_session(self, session_id: str) -> bool:
        with self._connect() as conn:
            cursor = conn.execute("DELETE FROM sessions WHERE id = ?", (session_id,))
            conn.commit()
        return cursor.rowcount > 0

    def count_sessions(self) -> int:
        with self._connect() as conn:
            row = conn.execute("SELECT COUNT(*) AS c FROM sessions").fetchone()
        return int(row["c"]) if row else 0

    def check_and_record_gpu_job(
        self,
        client_ip: str,
        limit: int = 5,
        window_sec: int = 3600,
        now_epoch: float | None = None,
    ) -> tuple[bool, int]:
        """Enforce per-IP sliding-window cap on live GPU analysis jobs."""
        now = time.time() if now_epoch is None else now_epoch
        cutoff = now - window_sec
        with self._connect() as conn:
            conn.execute("DELETE FROM gpu_rate_limits WHERE created_epoch < ?", (cutoff,))
            rows = conn.execute(
                "SELECT created_epoch FROM gpu_rate_limits WHERE client_ip = ? ORDER BY created_epoch ASC",
                (client_ip,),
            ).fetchall()
            if len(rows) >= limit:
                oldest = float(rows[0]["created_epoch"])
                retry_after = max(1, int(window_sec - (now - oldest)))
                conn.commit()
                return False, retry_after
            conn.execute(
                "INSERT INTO gpu_rate_limits (client_ip, created_epoch) VALUES (?, ?)",
                (client_ip, now),
            )
            conn.commit()
        return True, 0
