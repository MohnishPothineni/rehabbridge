# RehabBridge

Free, open-source (**Apache-2.0**) smartphone physical rehabilitation and fall-prevention screening platform built for the [Nebius AI Builder Hackathon](https://nebiusaibuilderhackathon.devpost.com/).

- **No account wall, no wearables, no subscription.**
- **Safety first:** deterministic red-flag gate suppresses exercise drills before any model prompt.
- **Privacy by default:** 24-hour auto-expiry on Nebius Object Storage, one-click purge, and skeleton-only clinician exports.
- **Honest measurement:** reports ±4° optical uncertainty bands and refuses angles when pose confidence drops below 0.65.

> Screening and educational aid only — not a medical diagnosis.

## Architecture

- `apps/web/` — Next.js (App Router, TypeScript, Tailwind CSS) frontend using the **Transit Triage Board** visual system (`Barlow`, `Atkinson Hyperlegible`, `Overpass Mono`).
- `apps/api/` — Python FastAPI orchestrator serving reference cases, deterministic safety gating, SSE progress, Tavily domain-locked clinical retrieval, direct Nebius Token Factory inference (`nvidia/nemotron-3.5-super-vl-120b-a12b` + `nvidia/Nemotron-3.5-Lightning`), and dual-mode Composio v3/v3.1 care actions.
- `workers/pose-gpu/` — Containerized GPU pose-estimation worker (Ticket 05, built via GitHub Actions → GHCR for Nebius Serverless L40S jobs).
- `ARCHITECTURE.md` — Full system specification and self-grill.
- `wiki/` — Verified hackathon rules and sponsor API knowledge base (grounded in `raw/`).

## Run Locally

### 1. API (`apps/api`)

```bash
cd apps/api
uv venv .venv
uv pip install --python .venv/Scripts/python.exe -r requirements.txt
.venv/Scripts/python.exe -m uvicorn main:app --reload --port 8000
```

Run tests:

```bash
.venv/Scripts/python.exe -m pytest -v
```

### 2. Web (`apps/web`)

```bash
cd apps/web
npm install
npm run dev
```

Open `http://localhost:3000`. Set `NEXT_PUBLIC_API_URL` if the API runs on a different origin (defaults to `http://localhost:8000`).

## License

Apache License 2.0 — see [LICENSE](LICENSE).
