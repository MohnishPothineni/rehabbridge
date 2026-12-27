# Tavily Python SDK

> Sources: Tavily Docs, Unknown
> Raw: [tavily-python-sdk-docs.md](../../raw/sponsors/tavily-python-sdk-docs.md)
> Updated: 2026-12-26

## Overview

The `tavily-python` package exposes `TavilyClient` (configured via `api_key` or `TAVILY_API_KEY`) for real-time web search and clean URL text extraction.

## Search API

Calling `search()` requires `query` and supports:
- `search_depth`: `basic` or `advanced` (default `advanced`).
- `topic`: `general`, `news`, or `finance` (default `general`).
- `max_results`: caps returned results (default 5, varies).
- `include_domains`: list of target domains to filter or prioritize.
- `include_domains_mode`: `restrict` (default hard filter) or `prefer` (soft preference).
- `exclude_domains`, `include_answer`, `include_raw_content`, and `include_images`.

Responses return `query`, optional `answer` and `images`, `results` (each with `title`, `url`, `content`, `score`, `raw_content`, `published_date`, `favicon`), `response_time`, and `usage` (for example `credits: 1`).

## Extract API

Calling `extract()` takes `urls` (a single URL or list) and `extract_depth` (`basic` or `advanced`), returning `results` (`url`, `raw_content`) and `failed_results`.

## See Also

- [Nebius AI Builder Hackathon](../hackathon/nebius-ai-builder-hackathon.md)
