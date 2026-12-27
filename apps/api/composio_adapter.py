"""Dual-mode Composio v3/v3.1 care-action client (Demo Care Workspace + patient OAuth)."""

from __future__ import annotations

import inspect
import os
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Sequence

from schemas import (
    CareActionMode,
    CareActionType,
    ComposioActionRequest,
    ComposioAuthorizeResponse,
    ComposioReceipt,
    ComposioToolkit,
    SessionDetail,
)

DEMO_USER_ID_DEFAULT = "rehabbridge_demo_workspace"
DEMO_RECIPIENT_EMAIL_DEFAULT = "demo-clinician@example.com"
ALLOWED_STOP_ACTIONS = frozenset({"clinician_booking", "clinician_referral_email"})
NOTION_CREATE_CANDIDATES = (
    "NOTION_CREATE_NOTION_PAGE",
    "NOTION_CREATE_A_PAGE",
    "NOTION_CREATE_PAGE",
)


class RedFlagActionBlockedError(ValueError):
    """Raised when a workout/exercise care action is attempted on a red-flag stop session."""


def resolve_target_user_id(
    session_id: str,
    mode: CareActionMode,
    demo_user_id: str | None = None,
) -> str:
    """Resolve isolated Composio user_id for Demo Care Workspace vs patient OAuth."""
    if mode == "demo_workspace":
        return demo_user_id or os.environ.get("COMPOSIO_DEMO_USER_ID", DEMO_USER_ID_DEFAULT)
    return f"rehabbridge_user_{session_id}"


def resolve_notion_create_slug(available_tools: Sequence[str] | None) -> str:
    """Select active Notion create-page slug verified against live session tool schema."""
    if not available_tools:
        return NOTION_CREATE_CANDIDATES[0]
    upper_map = {str(t).upper(): str(t) for t in available_tools}
    for cand in NOTION_CREATE_CANDIDATES:
        if cand in upper_map:
            return upper_map[cand]
    return NOTION_CREATE_CANDIDATES[0]


def enforce_red_flag_action_filter(
    detail: SessionDetail,
    actions: Sequence[CareActionType],
) -> None:
    """Block exercise reminders and workout logs on halted red-flag sessions."""
    if not detail.assessment.red_flag_override:
        return
    blocked = [a for a in actions if a not in ALLOWED_STOP_ACTIONS]
    if blocked:
        raise RedFlagActionBlockedError(
            f"Safety-stop sessions only permit clinician referral actions; blocked: {', '.join(blocked)}."
        )


def build_calendar_arguments(
    detail: SessionDetail,
    is_referral: bool = False,
    clinic_name: str | None = None,
    clinic_address: str | None = None,
    clinic_phone: str | None = None,
) -> dict[str, Any]:
    """Always target Google Calendar 'primary' (never 'me')."""
    start_dt = (datetime.now(timezone.utc) + timedelta(days=1)).replace(
        hour=9, minute=0, second=0, microsecond=0
    )
    end_dt = start_dt + timedelta(minutes=30 if (is_referral or clinic_name) else 15)

    clinic_lines = []
    if clinic_name:
        clinic_lines.append(f"Clinic: {clinic_name}")
    if clinic_address:
        clinic_lines.append(f"Address: {clinic_address}")
    if clinic_phone:
        clinic_lines.append(f"Phone: {clinic_phone}")
    clinic_block = ("\n\n" + "\n".join(clinic_lines)) if clinic_lines else ""

    if is_referral:
        flags = "; ".join(detail.assessment.triggered_flags) or "acute red-flag symptom"
        description = (
            f"Urgent in-person clinician evaluation recommended for {detail.protocol_name}.\n"
            f"Triggered safety flags: {flags}\n"
            "No exercise drills were assigned."
            f"{clinic_block}"
        )
        summary = (
            f"RehabBridge: Clinic visit — {clinic_name} ({detail.case_code})"
            if clinic_name
            else f"RehabBridge: In-person clinician evaluation ({detail.case_code})"
        )
    elif clinic_name:
        description = (
            f"RehabBridge clinician visit reminder for {detail.protocol_name}.\n"
            f"Optical error band: ±{detail.telemetry.quality.estimated_error_deg:.0f}°"
            f"{clinic_block}"
        )
        summary = f"RehabBridge: Clinic visit — {clinic_name}"
    else:
        drills = "\n".join(f"- {d.title} ({d.dosage})" for d in detail.assessment.drills) or "- Gentle pain-free mobility check"
        description = (
            f"RehabBridge screening reminder for {detail.protocol_name}.\n"
            f"Optical error band: ±{detail.telemetry.quality.estimated_error_deg:.0f}°\n"
            f"Suggested low-risk drills:\n{drills}"
        )
        summary = f"RehabBridge: Daily rehab check-in ({detail.protocol_name})"

    return {
        "calendar_id": "primary",
        "summary": summary,
        "description": description,
        "start_datetime": start_dt.isoformat().replace("+00:00", "Z"),
        "end_datetime": end_dt.isoformat().replace("+00:00", "Z"),
    }


def build_notion_arguments(
    detail: SessionDetail,
    parent_page_id: str | None = None,
) -> dict[str, Any]:
    """Build verified Composio v3.1 NOTION_CREATE_NOTION_PAGE payload."""
    m = detail.telemetry.metrics
    title = f"RehabBridge {detail.case_code} — {detail.protocol_name} (Δ {m.asymmetry_delta_deg:.1f}°)"
    hazards = [h.hazard for h in detail.assessment.environment_hazards]
    drills = [f"- {d.title} ({d.dosage})" for d in detail.assessment.drills]
    citations = [f"- [{c.id}] {c.title} ({c.domain}) — {c.url}" for c in detail.assessment.citations]
    markdown_lines = [
        f"## {detail.protocol_name} ({detail.case_code})",
        "",
        f"- **{m.left_label}:** {m.left_peak_rom_deg:.1f}°",
        f"- **{m.right_label}:** {m.right_peak_rom_deg:.1f}°",
        f"- **L/R asymmetry delta:** Δ {m.asymmetry_delta_deg:.1f}° (±{detail.telemetry.quality.estimated_error_deg:.0f}° optical estimate)",
        f"- **Detected reps:** {m.rep_count}",
        "",
        "### Room & fall-risk cues",
        *([f"- {hz}" for hz in hazards] if hazards else ["- None flagged"]),
        "",
        "### Suggested low-risk drills",
        *(drills if drills else ("- None assigned",)),
        "",
        "### Verified public-health citations",
        *(citations if citations else ("- None",)),
        "",
        f"_{detail.assessment.disclaimer}_",
    ]
    return {
        "parent_id": parent_page_id or os.environ.get("COMPOSIO_NOTION_PARENT_PAGE_ID", "demo-parent-page"),
        "title": title,
        "markdown": "\n".join(markdown_lines),
    }


def build_gmail_arguments(
    detail: SessionDetail,
    recipient_email: str,
    skeleton_only: bool = True,
    is_referral: bool = False,
) -> dict[str, Any]:
    """Build clinician Gmail payload defaulting to privacy-preserving skeleton-only mode."""
    if is_referral:
        flags = "\n".join(f"- {f}" for f in detail.assessment.triggered_flags) or "- Acute symptom reported"
        questions = "\n".join(f"- {q}" for q in detail.assessment.clinician_questions)
        citations = "\n".join(f"- [{c.id}] {c.title}: {c.url}" for c in detail.assessment.citations)
        body = (
            f"RehabBridge Urgent Clinician Referral ({detail.case_code})\n"
            f"Protocol: {detail.protocol_name}\n"
            "Privacy mode: skeleton_only (no raw video attached)\n\n"
            f"Triggered safety-stop flags:\n{flags}\n\n"
            "All exercise drills were withheld by the deterministic safety gate.\n\n"
            f"Questions for visit:\n{questions}\n\n"
            f"Public-health references:\n{citations}\n"
        )
        return {
            "recipient_email": recipient_email,
            "subject": f"RehabBridge Red-Flag Referral Summary — {detail.protocol_name}",
            "body": body,
        }

    m = detail.telemetry.metrics
    events = (
        "\n".join(f"- {ev.timestamp_sec:.1f}s: {ev.label} ({ev.measured_value:.1f} {ev.unit})" for ev in detail.telemetry.flagged_events)
        or "- None flagged"
    )
    questions = "\n".join(f"- {q}" for q in detail.assessment.clinician_questions)

    if skeleton_only:
        media_line = (
            f"Skeleton-only export URL: {detail.telemetry.skeleton_video_url}"
            if detail.telemetry.skeleton_video_url
            else "Skeleton-only export: metrics included below (raw home background video excluded)."
        )
    else:
        media_line = (
            f"Patient opted in to raw playback video URL: {detail.telemetry.video_url}"
            if detail.telemetry.video_url
            else "Patient opted in to raw video link (no playback URL stored on this fixture)."
        )

    body = (
        f"RehabBridge Clinician Movement Summary ({detail.case_code})\n"
        f"Protocol: {detail.protocol_name}\n"
        f"Privacy mode: {'skeleton_only' if skeleton_only else 'include_raw_video'}\n\n"
        f"Key Measurements (±{detail.telemetry.quality.estimated_error_deg:.0f}° optical estimate):\n"
        f"- {m.left_label}: {m.left_peak_rom_deg:.1f}°\n"
        f"- {m.right_label}: {m.right_peak_rom_deg:.1f}°\n"
        f"- L/R asymmetry delta: Δ {m.asymmetry_delta_deg:.1f}°\n"
        f"- Detected reps: {m.rep_count}\n\n"
        f"Flagged moments:\n{events}\n\n"
        f"{media_line}\n\n"
        f"Clinician follow-up questions:\n{questions}\n"
    )
    return {
        "recipient_email": recipient_email,
        "subject": f"RehabBridge Summary ({'Skeleton-Only' if skeleton_only else 'Full Clip'}) — {detail.protocol_name}",
        "body": body,
    }


def _extract_result_data(result: Any) -> dict[str, Any] | None:
    if isinstance(result, dict):
        data = result.get("data")
        return data if isinstance(data, dict) else result
    data = getattr(result, "data", None)
    return data if isinstance(data, dict) else None


def _extract_error(result: Any) -> str | None:
    if isinstance(result, dict):
        err = result.get("error")
    else:
        err = getattr(result, "error", None)
    if err:
        return str(err)
    return None


def _extract_external_url(result: Any) -> str | None:
    candidates: list[dict[str, Any]] = []
    if isinstance(result, dict):
        candidates.append(result)
    data = _extract_result_data(result)
    if isinstance(data, dict):
        candidates.append(data)
        nested = data.get("response_data")
        if isinstance(nested, dict):
            candidates.append(nested)
    for mapping in candidates:
        for key in ("external_url", "htmlLink", "url", "link"):
            val = mapping.get(key)
            if isinstance(val, str) and val.startswith(("http://", "https://")):
                return val
    return None


def _is_notion_person_profile(item: dict[str, Any]) -> bool:
    props = item.get("properties")
    return isinstance(props, dict) and {"Person", "Membership Type"}.issubset(props.keys())


def _extract_available_tool_slugs(session: Any) -> list[str]:
    for attr in ("tool_slugs", "available_tools"):
        val = getattr(session, attr, None)
        if isinstance(val, (list, tuple)):
            return [str(x) for x in val]
    return []


async def _maybe_await(value: Any) -> Any:
    if inspect.isawaitable(value):
        return await value
    return value


class ComposioV3Adapter:
    """Modern AsyncComposio v3/v3.1 session adapter (never legacy composio-core)."""

    def __init__(
        self,
        api_key: str | None = None,
        demo_user_id: str | None = None,
        demo_recipient_email: str | None = None,
        notion_parent_page_id: str | None = None,
        client_factory: Callable[[], Any] | None = None,
    ) -> None:
        self.api_key = api_key or os.environ.get("COMPOSIO_API_KEY", "")
        self.demo_user_id = demo_user_id or os.environ.get("COMPOSIO_DEMO_USER_ID", DEMO_USER_ID_DEFAULT)
        self.demo_recipient_email = demo_recipient_email or os.environ.get(
            "COMPOSIO_DEMO_RECIPIENT_EMAIL", DEMO_RECIPIENT_EMAIL_DEFAULT
        )
        self.notion_parent_page_id = notion_parent_page_id or os.environ.get(
            "COMPOSIO_NOTION_PARENT_PAGE_ID", ""
        )
        self._client_factory = client_factory

    def _create_client(self) -> Any:
        if self._client_factory is not None:
            return self._client_factory()
        from composio import AsyncComposio  # type: ignore[import-not-found]

        return AsyncComposio(api_key=self.api_key)

    async def authorize_toolkit(
        self,
        session_id: str,
        toolkit: ComposioToolkit,
        callback_url: str | None = None,
    ) -> ComposioAuthorizeResponse:
        user_id = resolve_target_user_id(session_id, "user_oauth", self.demo_user_id)
        async with self._create_client() as composio:
            session = await composio.create(user_id=user_id, toolkits=[toolkit])
            kwargs: dict[str, Any] = {"toolkit": toolkit}
            if callback_url:
                kwargs["callback_url"] = callback_url
            auth_req = await _maybe_await(session.authorize(**kwargs))
            redirect_url = str(getattr(auth_req, "redirect_url", "") or auth_req.get("redirect_url", ""))
        return ComposioAuthorizeResponse(
            session_id=session_id,
            toolkit=toolkit,
            user_id=user_id,
            redirect_url=redirect_url,
            is_demo_preview=False,
        )

    async def execute_care_actions(
        self,
        detail: SessionDetail,
        req: ComposioActionRequest,
    ) -> list[ComposioReceipt]:
        enforce_red_flag_action_filter(detail, req.actions)
        user_id = resolve_target_user_id(detail.id, req.mode, self.demo_user_id)
        recipient = req.recipient_email or self.demo_recipient_email
        receipts: list[ComposioReceipt] = []

        async with self._create_client() as composio:
            session = await composio.create(
                user_id=user_id,
                toolkits=["gmail", "googlecalendar", "notion"],
            )
            notion_slug = resolve_notion_create_slug(_extract_available_tool_slugs(session))

            resolved_notion_parent = self.notion_parent_page_id
            if "notion_log" in req.actions and not resolved_notion_parent:
                try:
                    search_res = await session.execute(
                        tool_slug="NOTION_SEARCH_NOTION_PAGE",
                        arguments={"query": "", "page_size": 5},
                    )
                    sdata = _extract_result_data(search_res) or {}
                    results = sdata.get("results")
                    if not isinstance(results, list):
                        results = (sdata.get("response_data") or {}).get("results")
                    if isinstance(results, list):
                        for item in results:
                            if not isinstance(item, dict):
                                continue
                            # Notion Person Profile pages cannot hold child content.
                            if _is_notion_person_profile(item):
                                continue
                            first_id = item.get("id")
                            if isinstance(first_id, str) and first_id.strip():
                                resolved_notion_parent = first_id.strip()
                                break
                except Exception:
                    pass

            resolved_recipient = recipient
            has_gmail_action = any(a in ("gmail_report", "clinician_referral_email") for a in req.actions)
            if (
                has_gmail_action
                and not req.recipient_email
                and self.demo_recipient_email == DEMO_RECIPIENT_EMAIL_DEFAULT
            ):
                try:
                    prof_res = await session.execute(
                        tool_slug="GMAIL_GET_PROFILE",
                        arguments={"user_id": "me"},
                    )
                    pdata = _extract_result_data(prof_res) or {}
                    email_addr = pdata.get("emailAddress") or (
                        pdata.get("response_data") or {}
                    ).get("emailAddress")
                    if isinstance(email_addr, str) and "@" in email_addr:
                        resolved_recipient = email_addr.strip()
                except Exception:
                    pass

            for action in req.actions:
                if action in ("calendar_schedule", "clinician_booking"):
                    tool_slug = "GOOGLECALENDAR_CREATE_EVENT"
                    args = build_calendar_arguments(
                        detail,
                        is_referral=(action == "clinician_booking"),
                        clinic_name=req.clinic_name,
                        clinic_address=req.clinic_address,
                        clinic_phone=req.clinic_phone,
                    )
                    privacy_mode = "metrics_only"
                elif action == "notion_log":
                    tool_slug = notion_slug
                    args = build_notion_arguments(detail, resolved_notion_parent or None)
                    privacy_mode = "metrics_only"
                else:
                    tool_slug = "GMAIL_SEND_EMAIL"
                    is_ref = action == "clinician_referral_email"
                    effective_skeleton = True if is_ref else req.skeleton_only
                    args = build_gmail_arguments(
                        detail,
                        recipient_email=resolved_recipient,
                        skeleton_only=effective_skeleton,
                        is_referral=is_ref,
                    )
                    privacy_mode = "skeleton_only" if effective_skeleton else "include_raw_video"

                raw_res = await session.execute(tool_slug=tool_slug, arguments=args)
                err = _extract_error(raw_res)
                detail_msg = (
                    f"{action} failed: {err}"
                    if err
                    else f"{action} dispatched for {user_id}"
                )
                receipts.append(
                    ComposioReceipt(
                        tool=tool_slug,
                        mode=req.mode,
                        status="error" if err else "ok",
                        external_url=_extract_external_url(raw_res),
                        detail=detail_msg,
                        privacy_mode=privacy_mode,
                    )
                )

        return receipts


class LocalDemoComposioAdapter:
    """Zero-cloud fallback simulating Composio v3 receipts when COMPOSIO_API_KEY is unset."""

    def __init__(
        self,
        demo_user_id: str | None = None,
        demo_recipient_email: str | None = None,
    ) -> None:
        self.demo_user_id = demo_user_id or os.environ.get("COMPOSIO_DEMO_USER_ID", DEMO_USER_ID_DEFAULT)
        self.demo_recipient_email = demo_recipient_email or os.environ.get(
            "COMPOSIO_DEMO_RECIPIENT_EMAIL", DEMO_RECIPIENT_EMAIL_DEFAULT
        )

    async def authorize_toolkit(
        self,
        session_id: str,
        toolkit: ComposioToolkit,
        callback_url: str | None = None,
    ) -> ComposioAuthorizeResponse:
        user_id = resolve_target_user_id(session_id, "user_oauth", self.demo_user_id)
        cb_note = f"&callback={callback_url}" if callback_url else ""
        return ComposioAuthorizeResponse(
            session_id=session_id,
            toolkit=toolkit,
            user_id=user_id,
            redirect_url=f"https://app.composio.dev/connect/{toolkit}?user_id={user_id}{cb_note}",
            is_demo_preview=True,
        )

    async def execute_care_actions(
        self,
        detail: SessionDetail,
        req: ComposioActionRequest,
    ) -> list[ComposioReceipt]:
        enforce_red_flag_action_filter(detail, req.actions)
        recipient = req.recipient_email or self.demo_recipient_email
        receipts: list[ComposioReceipt] = []
        notion_slug = resolve_notion_create_slug(NOTION_CREATE_CANDIDATES)

        for action in req.actions:
            if action in ("calendar_schedule", "clinician_booking"):
                args = build_calendar_arguments(
                    detail,
                    is_referral=(action == "clinician_booking"),
                    clinic_name=req.clinic_name,
                    clinic_address=req.clinic_address,
                    clinic_phone=req.clinic_phone,
                )
                receipts.append(
                    ComposioReceipt(
                        tool="GOOGLECALENDAR_CREATE_EVENT",
                        mode=req.mode,
                        status="demo_preview_ok",
                        external_url=None,
                        detail=f"calendar_id={args['calendar_id']} · {args['summary']}",
                        privacy_mode="metrics_only",
                    )
                )
            elif action == "notion_log":
                args = build_notion_arguments(detail)
                receipts.append(
                    ComposioReceipt(
                        tool=notion_slug,
                        mode=req.mode,
                        status="demo_preview_ok",
                        external_url=None,
                        detail=args["title"],
                        privacy_mode="metrics_only",
                    )
                )
            else:
                is_ref = action == "clinician_referral_email"
                effective_skeleton = True if is_ref else req.skeleton_only
                build_gmail_arguments(
                    detail,
                    recipient_email=recipient,
                    skeleton_only=effective_skeleton,
                    is_referral=is_ref,
                )
                privacy_mode = "skeleton_only" if effective_skeleton else "include_raw_video"
                receipts.append(
                    ComposioReceipt(
                        tool="GMAIL_SEND_EMAIL",
                        mode=req.mode,
                        status="demo_preview_ok",
                        external_url=None,
                        detail=f"to {recipient} ({privacy_mode})",
                        privacy_mode=privacy_mode,
                    )
                )
        return receipts


def build_default_composio_adapter() -> ComposioV3Adapter | LocalDemoComposioAdapter:
    offline = os.environ.get("REHABBRIDGE_OFFLINE_AI", "").strip().lower() == "true"
    api_key = os.environ.get("COMPOSIO_API_KEY", "").strip()
    if not offline and api_key:
        return ComposioV3Adapter(api_key=api_key)
    return LocalDemoComposioAdapter()
