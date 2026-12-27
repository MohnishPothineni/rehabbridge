# Tavily Python SDK Documentation Summary

> Source: https://docs.tavily.com (via search summaries collected in session)
> Collected: 2026-12-26
> Published: Unknown

## Installation and Initialization

- Install package: `pip install tavily-python`
- Initialize: `TavilyClient(api_key=...)` or set environment variable `TAVILY_API_KEY`.

## `search()` Parameters

| Parameter | Type | Description | Default |
| --- | --- | --- | --- |
| `query` | `str` | Search query string (required) | - |
| `search_depth` | `str` | `"basic"` or `"advanced"` | `"advanced"` |
| `topic` | `str` | `"general"`, `"news"`, or `"finance"` | `"general"` |
| `max_results` | `int` | Maximum search results returned | 5 (varies) |
| `include_domains` | `list[str]` | Target domains to restrict or prioritize | `[]` |
| `include_domains_mode` | `str` | `"restrict"` (hard filter) or `"prefer"` (soft preference) | `"restrict"` |
| `exclude_domains` | `list[str]` | Domains to exclude | `[]` |
| `include_answer` | `bool` / `str` | Include LLM answer (`True`, `False`, `"basic"`, `"advanced"`) | `False` |
| `include_raw_content` | `bool` / `str` | Include raw content (`True`, `False`, `"markdown"`, `"text"`) | `False` |
| `include_images` | `bool` | Include query-related image URLs | `False` |

## `search()` Response Structure

Returns a dict containing:
- `query`: original query string
- `answer`: optional summary when `include_answer` enabled
- `images`: optional image list
- `results`: list of objects with `title`, `url`, `content`, `score`, `raw_content`, `published_date`, `favicon`
- `response_time`: execution duration string
- `usage`: credit usage metadata (example: `{"credits": 1}`)

## `extract()` Method

- Extracts clean text content from a URL string or list of URLs.
- Parameters: `urls` and `extract_depth` (`"basic"` or `"advanced"`).
- Response: `results` list (`url`, `raw_content`) plus `failed_results` for URLs that failed extraction.

## Python Example

```python
from tavily import TavilyClient

tavily_client = TavilyClient(api_key="tvly-YOUR_API_KEY")

search_res = tavily_client.search(
    query="knee rehabilitation exercises",
    search_depth="advanced",
    include_domains=["nhs.uk", "orthoinfo.aaos.org"],
    include_domains_mode="restrict",
    max_results=4,
)

extract_res = tavily_client.extract(
    urls=[r["url"] for r in search_res.get("results", [])[:2]],
    extract_depth="basic",
)
```
