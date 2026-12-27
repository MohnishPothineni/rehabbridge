# 07: Dual-Mode Composio v3 Care Actions (Calendar, Notion, Skeleton-Only Gmail)

**What to build:** Integrate the modern `composio` v3/v3.1 Python SDK (`AsyncComposio` session pattern — `composio.create`, `session.authorize`, `session.execute` — never legacy `composio-core`). Support both a pre-authenticated Demo Care Workspace (1-click real runtime actions for judges without personal OAuth) and Connect Your Own Accounts OAuth linking. Execute `GOOGLECALENDAR_CREATE_EVENT` (always `calendar_id="primary"`), live-verified Notion page creation slug (`NOTION_CREATE_A_PAGE` verified against session schema), and `GMAIL_SEND_EMAIL` defaulting to skeleton-only privacy mode (no raw bedroom/living-room video unless opted in). Record live receipts and external links in both the Care Plan tab and `[ Pipeline Trace ]`.

**Blocked by:** 06: Direct Nebius Token Factory (Nemotron-3.5-Super-VL + Lightning) & 2-Stage Tavily Grounding

**Status:** ready-for-agent

- [ ] Demo Care Workspace triggers real runtime Calendar, Notion, and Gmail actions in 1 click without requiring judge OAuth.
- [ ] Patient OAuth linking returns valid authorization redirect URLs and scopes execution strictly to the linked user session.
- [ ] Google Calendar creation always targets `"primary"` and Notion slug is confirmed against the live session tool schema.
- [ ] Clinician Gmail exports default to skeleton-only metrics/charts without raw background video.
- [ ] Seam tests verify dual-mode dispatch, red-flag referral-only action filtering, and receipt recording in `PipelineTrace`.
