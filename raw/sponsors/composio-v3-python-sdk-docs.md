# Composio Python SDK v3 / v3.1 Documentation Summary

> Source: https://docs.composio.dev (via search summaries collected in session)
> Collected: 2026-12-26
> Published: Unknown

## Installation and Environment

- Install modern v3/v3.1 SDK: `pip install composio` (not legacy `composio-core`).
- Environment variable: `COMPOSIO_API_KEY`.

## Session Pattern (`AsyncComposio`)

Modern v3/v3.1 recommends user-scoped sessions (`composio.create(...)` or `composio.sessions.create(...)`) which manage user isolation, connected account lookup, authorization, and tool execution:

```python
import asyncio
from composio import AsyncComposio

async def main():
    async with AsyncComposio() as composio:
        user_id = "user_123_example"
        toolkits = ["gmail", "googlecalendar", "notion"]

        # Create user-scoped session
        session = await composio.create(
            user_id=user_id,
            toolkits=toolkits,
        )

        # Check connection status or start OAuth linking
        status = await session.toolkits(toolkits=["gmail"])
        # auth_request = session.authorize(toolkit="gmail")
        # redirect_url = auth_request.redirect_url

        # Execute tools inside the session
        gmail_result = await session.execute(
            tool_slug="GMAIL_SEND_EMAIL",
            arguments={
                "recipient_email": "test@example.com",
                "subject": "Hello from Composio v3",
                "body": "Automated email via Composio Python SDK.",
            },
        )

        calendar_result = await session.execute(
            tool_slug="GOOGLECALENDAR_CREATE_EVENT",
            arguments={
                "calendar_id": "primary",
                "summary": "Sync Meeting",
                "description": "Discussing project milestones.",
                "start_datetime": "2026-06-01T10:00:00Z",
                "end_datetime": "2026-06-01T11:00:00Z",
            },
        )

        notion_result = await session.execute(
            tool_slug="NOTION_CREATE_A_PAGE",
            arguments={
                "parent": {"page_id": "YOUR_PARENT_PAGE_ID"},
                "properties": {
                    "title": [{"text": {"content": "New Page"}}]
                },
            },
        )
```

## Notes and Slug Verification

- Direct tool execution is also supported via `await composio.tools.execute(tool_slug, user_id=..., arguments=...)`.
- Connected accounts can be queried via `composio.connected_accounts.list(user_ids=[user_id])`.
- Google Calendar `calendar_id` must be `"primary"` (avoid legacy `"me"`).
- Tool slug naming discrepancy in docs: v3.1 session docs show `NOTION_CREATE_A_PAGE`, whereas some v3 direct-execution docs show `NOTION_CREATE_PAGE`. Verify the active slug from the live session tool schema before production wiring.
- Before executing tools for a `user_id`, that user must have completed OAuth linking for each toolkit via `session.authorize(...)` or the Composio dashboard/CLI.
