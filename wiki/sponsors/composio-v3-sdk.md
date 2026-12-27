# Composio v3 Python SDK

> Sources: Composio Docs, Unknown
> Raw: [composio-v3-python-sdk-docs.md](../../raw/sponsors/composio-v3-python-sdk-docs.md)
> Updated: 2026-12-26

## Overview

Install the modern v3/v3.1 Python package with `pip install composio` (never legacy `composio-core`) and configure `COMPOSIO_API_KEY`.

## Session Workflow

Use `AsyncComposio` with user-scoped sessions (`await composio.create(user_id=..., toolkits=["gmail", "googlecalendar", "notion"])`):
- Check status via `await session.toolkits(toolkits=[...])` or `composio.connected_accounts.list(user_ids=[user_id])`.
- Initiate OAuth linking via `session.authorize(toolkit=...)`, which returns `redirect_url`.
- Execute tools via `await session.execute(tool_slug=..., arguments=...)` (direct execution via `await composio.tools.execute(...)` also exists).

Each `user_id` must complete OAuth linking before executing toolkit actions.

## Verified Tool Slugs

- `GMAIL_SEND_EMAIL`: sends mail using `recipient_email`, `subject`, and `body`.
- `GOOGLECALENDAR_CREATE_EVENT`: requires `calendar_id` set to `primary` (never `me`), plus `summary`, `description`, `start_datetime`, and `end_datetime`.
- Notion page creation: v3.1 session docs list `NOTION_CREATE_A_PAGE` while some v3 direct-execution docs list `NOTION_CREATE_PAGE`. Verify the active slug against the live session schema before production wiring.

## See Also

- [Nebius AI Builder Hackathon](../hackathon/nebius-ai-builder-hackathon.md)
