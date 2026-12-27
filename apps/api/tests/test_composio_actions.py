from __future__ import annotations

import asyncio
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from adapters import ExternalAdapters
from cases_data import REFERENCE_CASES
from composio_adapter import (
    ComposioV3Adapter,
    LocalDemoComposioAdapter,
    build_calendar_arguments,
    build_gmail_arguments,
    build_notion_arguments,
    resolve_notion_create_slug,
    resolve_target_user_id,
)
from compute import LocalComputeAdapter
from main import create_app
from schemas import ComposioActionRequest
from storage import LocalDiskStorageAdapter
from tavily_client import LocalClinicalTavilyAdapter
from token_factory import LocalTokenFactoryAdapter


class _FakeComposioSession:
    def __init__(self, available_tools: list[str]) -> None:
        self.tool_slugs = available_tools
        self.executed: list[tuple[str, dict]] = []
        self.authorized: list[dict] = []

    def authorize(self, **kwargs):
        self.authorized.append(kwargs)
        return SimpleNamespace(
            redirect_url=f"https://app.composio.dev/oauth/{kwargs['toolkit']}"
        )

    async def execute(self, tool_slug: str, arguments: dict):
        self.executed.append((tool_slug, arguments))
        if tool_slug == "NOTION_SEARCH_NOTION_PAGE":
            return SimpleNamespace(
                data={
                    "results": [
                        {
                            "id": "profile-skip-001",
                            "url": "https://app.notion.com/p/Mohnish-profile",
                            "properties": {
                                "Person": {},
                                "Membership Type": {},
                                "Name": {},
                            },
                        },
                        {
                            "id": "auto-page-123",
                            "url": "https://app.notion.com/p/RehabBridge-Recovery-Log-123",
                            "properties": {"title": {}},
                        },
                    ]
                },
                error=None,
            )
        if tool_slug == "GMAIL_GET_PROFILE":
            return SimpleNamespace(
                data={"emailAddress": "connected-demo@example.org"},
                error=None,
            )
        return SimpleNamespace(
            data={"htmlLink": f"https://example.test/receipt/{tool_slug.lower()}"},
            error=None,
        )


class _FakeAsyncComposio:
    def __init__(self, available_tools: list[str]) -> None:
        self.created: list[dict] = []
        self.session = _FakeComposioSession(available_tools)

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    async def create(self, user_id: str, toolkits: list[str]):
        self.created.append({"user_id": user_id, "toolkits": toolkits})
        return self.session


def test_payload_builders_enforce_primary_calendar_slug_and_skeleton_privacy() -> None:
    case_a = REFERENCE_CASES["case-a-knee-valgus"].model_copy(
        update={
            "telemetry": REFERENCE_CASES["case-a-knee-valgus"].telemetry.model_copy(
                update={
                    "video_url": "https://storage.example/sessions/raw-bedroom.mp4",
                    "skeleton_video_url": "https://storage.example/sessions/skeleton.mp4",
                }
            )
        }
    )

    cal = build_calendar_arguments(case_a, is_referral=False)
    assert cal["calendar_id"] == "primary"

    assert resolve_notion_create_slug(["NOTION_CREATE_PAGE"]) == "NOTION_CREATE_PAGE"
    assert resolve_notion_create_slug(["NOTION_CREATE_A_PAGE", "NOTION_CREATE_PAGE"]) == "NOTION_CREATE_A_PAGE"
    assert resolve_notion_create_slug(["NOTION_CREATE_NOTION_PAGE", "NOTION_CREATE_A_PAGE"]) == "NOTION_CREATE_NOTION_PAGE"

    notion_args = build_notion_arguments(case_a, parent_page_id="parent-abc")
    assert notion_args["parent_id"] == "parent-abc"
    assert "RehabBridge" in notion_args["title"]
    assert "markdown" in notion_args and "±4°" in notion_args["markdown"]

    # Default skeleton_only=True excludes raw home background video_url
    mail_skel = build_gmail_arguments(case_a, "doc@example.com", skeleton_only=True)
    assert "skeleton.mp4" in mail_skel["body"]
    assert "raw-bedroom.mp4" not in mail_skel["body"]
    assert "skeleton_only" in mail_skel["body"]

    # Explicit opt-in includes raw playback URL
    mail_full = build_gmail_arguments(case_a, "doc@example.com", skeleton_only=False)
    assert "raw-bedroom.mp4" in mail_full["body"]
    assert "include_raw_video" in mail_full["body"]

    # User OAuth isolation vs Demo Care Workspace
    assert resolve_target_user_id("s_abc1234567", "demo_workspace") == "rehabbridge_demo_workspace"
    assert resolve_target_user_id("s_abc1234567", "user_oauth") == "rehabbridge_user_s_abc1234567"


def test_composio_v3_adapter_async_lifecycle_and_notion_schema_slug() -> None:
    # Regression guard: ensure local module names never shadow PyPI `composio_client`.
    from composio import AsyncComposio  # noqa: F401

    fake_client = _FakeAsyncComposio(available_tools=["NOTION_CREATE_PAGE", "GMAIL_SEND_EMAIL"])
    adapter = ComposioV3Adapter(
        api_key="comp-test",
        client_factory=lambda: fake_client,
    )
    case_a = REFERENCE_CASES["case-a-knee-valgus"]

    auth = asyncio.run(adapter.authorize_toolkit("s_userOauth123", "gmail"))
    assert auth.user_id == "rehabbridge_user_s_userOauth123"
    assert auth.redirect_url == "https://app.composio.dev/oauth/gmail"
    assert auth.is_demo_preview is False

    receipts = asyncio.run(
        adapter.execute_care_actions(
            detail=case_a,
            req=ComposioActionRequest(
                actions=["calendar_schedule", "notion_log", "gmail_report"],
                mode="demo_workspace",
                skeleton_only=True,
            ),
        )
    )
    assert [r.tool for r in receipts] == [
        "GOOGLECALENDAR_CREATE_EVENT",
        "NOTION_CREATE_PAGE",
        "GMAIL_SEND_EMAIL",
    ]
    assert all(r.status == "ok" and r.external_url is not None for r in receipts)
    exec_map = {slug: args for slug, args in fake_client.session.executed}
    assert exec_map["GOOGLECALENDAR_CREATE_EVENT"]["calendar_id"] == "primary"
    assert exec_map["NOTION_CREATE_PAGE"]["parent_id"] == "auto-page-123"
    assert exec_map["GMAIL_SEND_EMAIL"]["recipient_email"] == "connected-demo@example.org"
    assert receipts[2].privacy_mode == "skeleton_only"


def test_composio_http_seam_dual_mode_red_flag_filter_and_trace_persistence(
    tmp_path: Path,
) -> None:
    storage = LocalDiskStorageAdapter(base_dir=tmp_path / "store", secret=b"t07-secret")
    adapters = ExternalAdapters(
        storage=storage,
        compute=LocalComputeAdapter(backend="local_cpu", data_root=storage.base_dir),
        token_factory=LocalTokenFactoryAdapter(),
        tavily=LocalClinicalTavilyAdapter(),
        composio=LocalDemoComposioAdapter(),
    )
    app = create_app(db_path=tmp_path / "sessions.db", adapters=adapters)
    client = TestClient(app)

    # 1. Demo Workspace on Case A returns 3 receipts without mutating global REFERENCE_CASES
    orig_count = len(REFERENCE_CASES["case-a-knee-valgus"].trace.composio)
    res_a = client.post(
        "/api/sessions/case-a-knee-valgus/actions/composio",
        json={
            "actions": ["calendar_schedule", "notion_log", "gmail_report"],
            "mode": "demo_workspace",
            "skeleton_only": True,
        },
    )
    assert res_a.status_code == 200
    body_a = res_a.json()
    assert len(body_a["receipts"]) == 3
    assert body_a["receipts"][2]["privacy_mode"] == "skeleton_only"
    assert len(REFERENCE_CASES["case-a-knee-valgus"].trace.composio) == orig_count

    # 2. OAuth authorize endpoint returns user-scoped redirect URL
    auth_res = client.post(
        "/api/sessions/case-a-knee-valgus/actions/composio/authorize",
        json={"toolkit": "gmail"},
    )
    assert auth_res.status_code == 200
    assert "rehabbridge_user_case-a-knee-valgus" in auth_res.json()["user_id"]
    assert auth_res.json()["redirect_url"].startswith("https://")

    # 3. Red-flag stop case blocks workout actions (409) but allows clinician referrals (200)
    blocked = client.post(
        "/api/sessions/case-c-red-flag-stop/actions/composio",
        json={"actions": ["calendar_schedule"], "mode": "demo_workspace"},
    )
    assert blocked.status_code == 409

    allowed_ref = client.post(
        "/api/sessions/case-c-red-flag-stop/actions/composio",
        json={
            "actions": ["clinician_booking", "clinician_referral_email"],
            "mode": "demo_workspace",
        },
    )
    assert allowed_ref.status_code == 200
    assert [r["tool"] for r in allowed_ref.json()["receipts"]] == [
        "GOOGLECALENDAR_CREATE_EVENT",
        "GMAIL_SEND_EMAIL",
    ]
    assert allowed_ref.json()["receipts"][1]["privacy_mode"] == "skeleton_only"

    # 4. Persisted user session records receipts inside trace.composio
    created = client.post(
        "/api/sessions",
        json={"protocol_id": "knee_mini_squat", "pain_score": 2, "consent_24h_delete": True},
    )
    sid = created.json()["id"]
    act_res = client.post(
        f"/api/sessions/{sid}/actions/composio",
        json={"actions": ["notion_log", "gmail_report"], "mode": "demo_workspace"},
    )
    assert act_res.status_code == 200
    fetched = client.get(f"/api/sessions/{sid}").json()
    assert len(fetched["trace"]["composio"]) == 2
    assert fetched["trace"]["composio"][0]["tool"] == "NOTION_CREATE_NOTION_PAGE"

    # 5. Missing session -> 404, empty actions -> 422
    assert (
        client.post(
            "/api/sessions/s_missing12345/actions/composio",
            json={"actions": ["notion_log"], "mode": "demo_workspace"},
        ).status_code
        == 404
    )
    assert (
        client.post(
            f"/api/sessions/{sid}/actions/composio",
            json={"actions": [], "mode": "demo_workspace"},
        ).status_code
        == 422
    )
