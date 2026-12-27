# RehabBridge

Free, open-source (**Apache-2.0**) smartphone physical rehabilitation and fall-prevention screening platform built for the [Nebius AI Builder Hackathon](https://nebiusaibuilderhackathon.devpost.com/).

- **No account wall, no wearables, no subscription.**
- **Four clinical screening protocols:** Knee Flexion & Mini-Squat, Overhead Shoulder Abduction, 5x Sit-to-Stand Fall-Risk Screen, and Single-Leg / Tandem Balance.
- **Safety first:** deterministic code-level red-flag gate suppresses exercise drills and video uploads before any GPU or LLM call.
- **Privacy by default:** 24-hour auto-expiry on Nebius Object Storage (`sessions/` prefix; protected `cases/` prefix untouched), one-click purge (`DELETE /api/sessions/{id}`), and skeleton-only clinician exports.
- **Honest measurement:** reports `±4°` optical uncertainty bands and refuses angles when mean pose confidence drops below `0.65`.
- **Direct sponsor stack:** Nebius AI Cloud Serverless GPU Jobs (`gpu-l40s-intel` preemptible, ~$0.74/hr), Nebius Object Storage (`https://storage.<region>.nebius.cloud`), direct Nebius Token Factory (`https://api.tokenfactory.nebius.com/v1/` — `nvidia/nemotron-3.5-super-vl-120b-a12b` + `nvidia/Nemotron-3.5-Lightning`, zero third-party routers), 2-stage domain-locked Tavily retrieval, and dual-mode Composio v3/v3.1 (`AsyncComposio`) care actions.

> Screening and educational aid only — not a medical diagnosis.

## Repository Layout

- `apps/web/` — Next.js (App Router, TypeScript, Tailwind CSS) frontend using the **Transit Triage Board** visual system (`Barlow`, `Atkinson Hyperlegible`, `Overpass Mono`) + Playwright E2E suite.
- `apps/api/` — Python FastAPI orchestrator serving reference cases, deterministic safety gating, presigned S3 upload/purge, `5/hr` IP rate limiting, DB-backed SSE replay, direct Nebius Token Factory routing, Tavily retrieval, and Composio v3 care actions.
- `workers/pose-gpu/` — Containerized CUDA + PyTorch + `RTMPose3D` + `scipy` + `ffmpeg` worker built via [`.github/workflows/build-pose-worker.yml`](.github/workflows/build-pose-worker.yml) → `ghcr.io/mohnishpothineni/rehabbridge-pose-gpu`.
- `docs/demo-script.md` — Fact-checked 3-minute Devpost demo video script.
- `ARCHITECTURE.md` — Full architecture spec, clinical math, and self-grill.
- `DESIGN.md` — Visual design system tokens and accessibility rules.
- `wiki/index.md` — Verified hackathon rules and sponsor API knowledge base (grounded in `raw/`).

## Run Locally (Zero Cloud Cost Fallback)

Without live cloud keys set, `apps/api` automatically uses `LocalDiskStorageAdapter`, `LocalComputeAdapter` (`local_cpu`), `LocalTokenFactoryAdapter`, `LocalClinicalTavilyAdapter`, and `LocalDemoComposioAdapter`.

### 1. API (`apps/api`)

```bash
cd apps/api
uv venv .venv
uv pip install --python .venv/Scripts/python.exe -r requirements.txt
.venv/Scripts/python.exe -m uvicorn main:app --reload --port 8000
```

Run unit + HTTP/SSE seam tests:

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

Run Playwright unit + E2E suite (with API + Web running):

```bash
cd apps/web
npm run build
npm run test:e2e
```

## Live Sponsor Integrations

Copy [`.env.example`](.env.example) and populate the keys you want live:

### Nebius Object Storage (24h TTL & CORS)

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

### Nebius Token Factory (Direct Endpoint)

```bash
cd apps/api
.venv/Scripts/python.exe token_factory.py --list-models
```

### Freeze Reference Cases (`sample-cases/` + Protected `cases/` Prefix)

```bash
cd apps/api
.venv/Scripts/python.exe scripts/freeze_reference_cases.py --dry-run
# Add --upload-s3 with NEBIUS_S3_* keys set to upload under non-expiring cases/ prefix
```

### Composio v3/v3.1 Dual-Mode Care Actions

Uses `composio` (`AsyncComposio` — never legacy `composio-core`). Set `COMPOSIO_API_KEY`, `COMPOSIO_DEMO_USER_ID`, `COMPOSIO_DEMO_RECIPIENT_EMAIL`, and `COMPOSIO_NOTION_PARENT_PAGE_ID` for live Google Calendar (`calendar_id="primary"`), Notion, and Gmail execution.

## Production Deployment (Live Through 2027-04-09)

1. **Frontend (`apps/web`):** Deploy to Vercel using [`apps/web/vercel.json`](apps/web/vercel.json) with `NEXT_PUBLIC_API_URL` pointing to your API host.
2. **API Orchestrator (`apps/api`):** Build [`apps/api/Dockerfile`](apps/api/Dockerfile) from the repo root (`docker build -f apps/api/Dockerfile .`) and deploy on an always-on CPU host (Render / Railway / Fly.io / Nebius CPU VM) with `COMPUTE_BACKEND=nebius_serverless`, `GPU_JOBS_PER_IP_PER_HOUR=5`, and `CORS_ORIGINS` including your Vercel URL.
3. **Heavy GPU Compute (`workers/pose-gpu`):** Automatically built to `ghcr.io/mohnishpothineni/rehabbridge-pose-gpu:latest` by GitHub Actions; zero idle GPU cost.

## License

Apache License 2.0 — see [LICENSE](LICENSE).
