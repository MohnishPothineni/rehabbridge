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

### 3. Nebius Object Storage Setup (24h TTL & CORS)

Without Nebius credentials set, `apps/api` automatically falls back to `LocalDiskStorageAdapter` under `apps/api/.local_storage/` (gitignored) so local dev and E2E tests work at zero cloud cost.

For live Nebius Object Storage (`https://storage.<region>.nebius.cloud` with `NAKI...` static keys), copy [`.env.example`](.env.example) and run:

```bash
cd apps/api
# Preview lifecycle (24h TTL on sessions/, leaving cases/ intact) and CORS (PUT/GET/HEAD)
.venv/Scripts/python.exe scripts/configure_nebius_bucket.py --dry-run \
  --bucket rehabbridge-media \
  --region eu-north1 \
  --origin https://your-app.vercel.app

# Apply to your live Nebius bucket (requires NEBIUS_S3_ACCESS_KEY & NEBIUS_S3_SECRET_KEY)
.venv/Scripts/python.exe scripts/configure_nebius_bucket.py \
  --bucket rehabbridge-media \
  --region eu-north1 \
  --origin https://your-app.vercel.app
```

### 4. Nebius Token Factory & Tavily Grounding

Without `NEBIUS_API_KEY` or `TAVILY_API_KEY`, `apps/api` automatically falls back to deterministic local grounding (`LocalTokenFactoryAdapter` + `LocalClinicalTavilyAdapter`) so tests and demos stay zero-cost.

When live keys are set in your environment, Token Factory connects directly to `https://api.tokenfactory.nebius.com/v1/` (zero third-party routers). Verify active model slugs via:

```bash
cd apps/api
.venv/Scripts/python.exe token_factory.py --list-models
```

### 5. Composio v3/v3.1 Dual-Mode Care Actions

Uses the modern `composio` SDK (`AsyncComposio` session workflow — never `composio-core`). Without `COMPOSIO_API_KEY`, `apps/api` falls back to `LocalDemoComposioAdapter` with `calendar_id="primary"` and `skeleton_only=True` Gmail privacy defaults.

Set `COMPOSIO_API_KEY`, `COMPOSIO_DEMO_USER_ID`, `COMPOSIO_DEMO_RECIPIENT_EMAIL`, and `COMPOSIO_NOTION_PARENT_PAGE_ID` for live Calendar, Notion, and Gmail execution.

## License

Apache License 2.0 — see [LICENSE](LICENSE).
