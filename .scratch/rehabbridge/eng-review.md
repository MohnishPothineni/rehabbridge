# Step 4 — Engineering Review (`/plan-eng-review`)

- **Target:** [spec.md](spec.md), [ARCHITECTURE.md](../../ARCHITECTURE.md), and tickets `01`–`08`
- **Date:** 2026-12-26
- **Scope Challenge Result:** `scope reduced per recommendation` — deliver `knee_mini_squat` + deterministic Red-Flag Gate end-to-end before expanding to `shoulder_abduction`, `sit_to_stand_5x`, and `balance_hold` (confirmed by user `yes`).

## Two Shapes Considered (Design-Twice)

| Dimension | Shape A (Chosen): Next.js + FastAPI + Nebius Serverless GPU Worker | Shape B (Rejected): Next.js Route Handlers BFF on Vercel |
| :--- | :--- | :--- |
| **SSE / Long GPU Polling** | Always-on CPU FastAPI host handles persistent SSE streams and 30–120s Nebius Serverless job polling cleanly. | Vercel serverless functions hit execution timeouts during GPU cold starts and split state across edge/node lambdas. |
| **Local Fallback & Testing** | Python orchestrator shares data contracts and kinematics helpers directly with `workers/pose-gpu` (`local_cpu` / `local_gpu` / `nebius_serverless`). | Forces Node-to-Python spawning or duplicating business logic across TypeScript and Python. |
| **Interface Depth** | Single HTTP + SSE boundary with injected `ExternalAdapters` port hides storage, compute, Token Factory, Tavily, and Composio behind clean fakes. | Scatters vendor SDK clients across many serverless route handlers. |

## Calibrated Findings

1. **`[CRITICAL] (confidence: 9/10)` `ARCHITECTURE.md` (Nebius S3 + Playback)** — Direct browser `PUT` uploads to Nebius Object Storage fail without an explicit bucket CORS policy (`PUT`/`GET`/`HEAD` from localhost + Vercel origin). In addition, iPhone `.MOV` (HEVC) clips often render audio-only or blank in Chrome.
   - **Disposition:** Accepted → **Ticket 04** (repeatable bucket CORS + 24h TTL setup script/docs) and **Ticket 05** (`ffmpeg` H.264 `yuv420p` `+faststart` playback normalization before returning browser video).

2. **`[CRITICAL] (confidence: 9/10)` `ARCHITECTURE.md` (SSE Lifecycle)** — Holding live GPU progress only in in-memory queues loses state on browser tab refresh or API container restart during a 30–120s serverless job.
   - **Disposition:** Accepted → **Ticket 05** (persist `nebius_job_id` and timestamped `stage_events` in the database; replay history on SSE reconnect before streaming new updates).

3. **`[CRITICAL] (confidence: 8/10)` Local Environment Probe (`docker: NOT FOUND`)** — Local Windows host does not have Docker installed, blocking local GPU container builds needed by Nebius Serverless Jobs.
   - **Disposition:** Accepted → **Ticket 05** (add GitHub Actions workflow building and pushing `workers/pose-gpu` to public GHCR `ghcr.io/mohnishpothineni/rehabbridge-pose-gpu`; zero local Docker required, free for public repos).

4. **`[INFORMATIONAL] (confidence: 9/10)` `ARCHITECTURE.md` (Token Factory Output Parsing)** — Multimodal VLM responses may wrap JSON in markdown code fences or occasionally omit optional keys, breaking strict UI rendering.
   - **Disposition:** Accepted → **Ticket 06** (strip markdown fences, validate with Pydantic, allow at most 1 bounded repair retry, then fall back cleanly while preserving measured 3D metrics and Tavily citations).

5. **`[INFORMATIONAL] (confidence: 8/10)` Root `design.md` vs Impeccable `DESIGN.md`** — Windows NTFS is case-insensitive, so keeping our 52 KB architecture document at `design.md` collides with Impeccable's `DESIGN.md` visual system record during Step 5.
   - **Disposition:** Accepted → Fixed immediately via `git mv design.md ARCHITECTURE.md`.

## Testing & Performance Confirmation

- **Primary seam:** FastAPI HTTP + SSE boundary with injected `ExternalAdapters` (`Storage`, `Compute`, `TokenFactory`, `Tavily`, `Composio`) — zero live GPU or network spend in CI.
- **Unit seam:** Pure 3D kinematics tests (dot-product flexion, valgus proxy, Savitzky-Golay filter, rep peaks, `< 0.65` confidence gate) on synthetic fixtures.
- **Performance target:** Pre-analyzed reference cases load `< 1s`; SVG Digital Goniometer updates smoothly on `requestAnimationFrame` at 60fps; live GPU jobs capped at 5/IP/hour, 30 MB / 30s, 300s timeout.
- **Eight red-flags screen:** No split ownership (DB owns session state & `stage_events`), no router proxies (direct Token Factory calls), no shallow pass-through wrappers over SDKs.

## Next Step

Proceed to **Step 5 (Look — `/impeccable` v4.13.21)** to record `PRODUCT.md`, `.impeccable/config.json`, run the visual direction lock, and build the initial `/` + `/session/[id]` frontend (Ticket 01).
