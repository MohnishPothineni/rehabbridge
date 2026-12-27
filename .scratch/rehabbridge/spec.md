# RehabBridge — MVP & Full Hackathon Spec

Status: ready-for-agent

## Problem Statement

According to WHO figures, 2.4 billion people globally need physical rehabilitation, and falls are the second leading cause of accidental injury deaths worldwide. Outpatient physical therapy typically costs $150–$300 per session and is inaccessible across rural, uninsured, and low-income communities. Existing consumer fitness apps rely on subscription walls, ungrounded generic LLM advice, or inaccurate 2D pixel math without safety triage or home-environment fall-hazard review.

## Solution

RehabBridge is a free, open-source (Apache-2.0) web platform that turns a short 15–30 second smartphone video into a clinician-grounded movement screen and safe care plan—no account, no wearables, and zero idle GPU cost.

Users complete a 15-second red-flag safety check and consent prompt before upload. Safe recordings move directly to Nebius Object Storage (24-hour auto-expiry) and trigger an on-demand Nebius AI Cloud Serverless GPU job (preemptible NVIDIA L40S) that extracts 3D pose landmarks, smoothed joint kinematics, repetition peaks, and clinical keyframes. The orchestrator calls Nebius Token Factory directly—pairing `nvidia/Nemotron-3.5-Lightning` for query formulation and translation with `nvidia/nemotron-3.5-super-vl-120b-a12b` inspecting extracted keyframes alongside 3D telemetry—grounded by two-stage domain-restricted Tavily clinical retrieval (NIH, PubMed/NCBI, MedlinePlus, WHO, APTA/ChoosePT, AAOS OrthoInfo, NHS). Users export care plans or doctor referrals through dual-mode Composio v3/v3.1 actions (Google Calendar, Notion, Gmail).

Initial MVP tracer bullet ships **one hero protocol (`knee_mini_squat`) plus the deterministic Red-Flag Gate** end-to-end before expanding to the remaining three protocols (`shoulder_abduction`, `sit_to_stand_5x`, `balance_hold`).

## User Stories

1. As a patient with knee stiffness, I want to start a movement screening without creating an account, so that I can get help immediately from my phone browser.
2. As a patient in acute pain, I want a mandatory 15-second red-flag check before uploading, so that the app stops me from attempting unsafe exercises when I need a doctor.
3. As a patient triggering a red flag (acute pop/trauma, nerve numbness/radiating pain, calf swelling/warmth, pain >= 7/10, or unapproved post-op status), I want all exercise drills suppressed and replaced with an urgent clinician-referral card grounded in verified public health guidance, so that I never receive dangerous instructions.
4. As a patient submitting a 15–30 second clip (<= 30 MB), I want clear framing guidance and live progress updates (provisioning, running, clinical review), so that I know the analysis is working rather than frozen.
5. As a patient watching my examination dossier, I want a crisp synchronized video overlay showing joint angles with honest uncertainty bands (±4° optical estimate), so that I can see exactly where asymmetry or inward knee drift occurred.
6. As a patient whose video is cropped or blurry (keypoint confidence < 0.65), I want the app to refuse to fabricate joint angles and ask for a clearer retake, so that I am never misled by noisy numbers.
7. As a patient filming in my home, I want visual fall hazards (loose rugs, socks on hardwood, furniture bracing) flagged alongside joint measurements, so that I can make my space safer before trying drills.
8. As a patient reading recommended exercises, I want every drill dosage and stop rule backed by clickable NIH, WHO, AAOS, APTA, or NHS citations, so that I can trust where the guidance came from.
9. As a non-English-speaking patient or caregiver, I want the plain-language assessment translated cleanly into EN, ES, FR, HI, or AR, so that I can understand and follow safety cues.
10. As an older adult using a phone, I want high-contrast text, 48px+ touch targets, a persistent large-text toggle, and keyboard scrubbing, so that the interface stays comfortable and legible.
11. As a privacy-conscious patient filming inside my bedroom or living room, I want explicit consent with 24-hour auto-deletion of my raw video, so that my recordings do not sit indefinitely in cloud storage.
12. As a privacy-conscious patient, I want a one-click button to delete my video and all session data immediately, so that I stay in control of my personal footage.
13. As a patient sharing results with a clinician, I want clinician email exports to default to skeleton-only metrics without raw home background video, so that my living space remains private.
14. As a patient continuing rehab, I want one-click actions to add reminders to my Google Calendar, log progress to Notion, and email a structured summary via Gmail (via my own OAuth connection), so that screening translates into real follow-through.
15. As a hackathon judge landing on the site, I want to open three pre-processed real Nebius clinical reference cases in under one second (including a knee drift + rug hazard case, a restricted shoulder case, and a red-flag stop case), so that I can evaluate the entire product immediately without waiting on a video upload.
16. As a hackathon judge evaluating Nebius and partner sponsor integration, I want a collapsible Pipeline Trace drawer showing the real Nebius Object Storage key/expiry, Nebius GPU Job ID/timing/estimated cost, direct Token Factory model names/tokens/latency, Tavily clinical domains/hits, and Composio execution receipts, so that I can verify zero fake or stubbed claims.
17. As a hackathon judge testing Composio, I want a pre-authenticated Demo Care Workspace toggle to trigger real Google Calendar, Notion, and Gmail runtime actions in one click without connecting my personal OAuth accounts, so that I can verify live integration immediately.
18. As a solo builder running the site for a month of judging on $25 free credits, I want serverless GPU jobs that auto-terminate when done plus per-IP rate limits (5 live GPU jobs/hour), so that the live demo stays online through April 9, 2027 without draining credits.
19. As a clinician receiving an exported summary, I want peak ROM, L/R asymmetry delta, optical uncertainty band, flagged timestamps, room hazards, and patient-ready follow-up questions in a concise format, so that the report is actually useful during a visit.
20. As an open-source contributor, I want a clean Apache-2.0 licensed repository with plain-English setup docs and a local CPU/GPU compute fallback backend, so that I can run and extend RehabBridge at zero cloud cost.

## Implementation Decisions

- **Hero-first scope sequence:** Deliver `knee_mini_squat` plus the deterministic Red-Flag Gate through all layers first; expand to `shoulder_abduction`, `sit_to_stand_5x`, and `balance_hold` plus all three frozen Nebius reference cases once the vertical slice is verified.
- **Monorepo boundary:** Three clear responsibilities — browser frontend (Next.js App Router, TypeScript, Tailwind CSS), Python FastAPI orchestrator API with SQLite (dev) / PostgreSQL (prod) persistence, and containerized GPU pose-estimation worker.
- **Deterministic safety gate module:** Pre-AI and post-AI rule checks enforced in orchestrator code, never left solely to model prompting. Any red flag hard-overrides drill generation, triggers urgent-care Tavily triage only, switches UI to the crimson clinician-referral stop card, and limits Composio actions to clinician referral/booking.
- **3D biomechanics worker contract:** Runs RTMPose3D on CUDA inside Nebius Serverless GPU Jobs to lift detections into 3D metric space, computes joint angles using 3D vector dot/cross products, applies Savitzky-Golay smoothing to reduce jitter, enforces mean keypoint confidence >= 0.65 (refusing fabricated angles otherwise), emits honest ±4° optical uncertainty metadata, extracts 6–10 clinical keyframes (start framing, peak ROM, worst compensation, contact check), and optionally renders a restrained matte skeleton-only MP4 for private clinician exports.
- **Compute adapter port:** Supports `nebius_serverless` (production, preemptible NVIDIA L40S preset with mounted S3 volume and 300s timeout, polling `PROVISIONING` -> `STARTING` -> `RUNNING` -> exit code), `local_gpu`, and `local_cpu` backends behind a single interface returning identical `PoseTelemetry` JSON.
- **Nebius Object Storage contract:** S3-compatible storage using the regional endpoint format `https://storage.<region>.nebius.cloud` with explicit region name and Nebius service account static keys (`NAKI...`). Stores raw uploads and artifacts under session-scoped prefixes with a 24-hour bucket lifecycle TTL; keeps frozen reference cases under a protected non-expiring prefix. Immediate purge endpoint deletes all objects under the session prefix plus database records.
- **Direct Nebius Token Factory routing:** Uses the official OpenAI-compatible SDK directly against `https://api.tokenfactory.nebius.com/v1/` with zero third-party routers. Routes query formulation and multilingual translation (EN/ES/FR/HI/AR) to `nvidia/Nemotron-3.5-Lightning`, and multimodal assessment (6–10 resized <= 1024px clinical keyframes + 3D telemetry + patient note + Tavily extracts) to `nvidia/nemotron-3.5-super-vl-120b-a12b` (verifying exact active slugs from `GET /v1/models`). Caps output tokens at 1800 and validates structured `ClinicalAssessment` JSON before returning.
- **Two-stage Tavily clinical retrieval:** Stage 1 calls `search()` with `include_domains_mode="restrict"` locked to `nih.gov`, `ncbi.nlm.nih.gov`, `medlineplus.gov`, `who.int`, `choosept.com`, `apta.org`, `orthoinfo.aaos.org`, and `nhs.uk`. Stage 2 calls `extract()` on the top 2 clinical pages so drill dosages and stop criteria are grounded verbatim with inline clickable citations. Protocol extracts may be cached for 24h while keeping live runtime searches active per session.
- **Dual-mode Composio v3/v3.1 integration:** Uses the modern `composio` package (`AsyncComposio` session workflow, never legacy `composio-core`) supporting both `demo_workspace` (pre-authenticated test Notion, Google Calendar `"primary"`, and test Gmail inbox for 1-click judge testing) and `user_oauth` (patient-linked via `session.authorize`). Executes `GOOGLECALENDAR_CREATE_EVENT` (always `calendar_id="primary"`), Notion page creation (`NOTION_CREATE_A_PAGE` — verify live slug from session tool schema before wiring), and `GMAIL_SEND_EMAIL` (defaulting to skeleton-only report mode).
- **API & live progress contract:** REST endpoints for listing reference cases, creating sessions with red-flag validation, issuing presigned upload URLs (<= 30 MB, MP4/MOV), starting rate-limited analysis (5 live GPU jobs/IP/hour), fetching full session dossiers, executing Composio actions, and deleting sessions; plus an SSE stream broadcasting stage transitions (`safety_gate`, `gpu_provisioning`, `gpu_running`, `tavily_retrieval`, `nemotron_reasoning`, `complete`, `error`).
- **Frontend & visual quality rules:** Zero login wall (anonymous unguessable URL session IDs). Examination Studio couples `<video>` with a synchronized 60fps SVG Digital Goniometer overlay, clickable deviation timeline, synced angle chart, clinical dossier tabs, language selector, persistent large-text toggle, and collapsible Pipeline Trace drawer (closed by default). Visual world, tokens, typography, and anti-AI-slop rules are executed and verified through Impeccable in the Look phase.
- **Hosting & credit preservation:** Frontend on Vercel, lightweight always-on CPU API host, serverless on-demand Nebius GPUs with zero idle burn, keeping live deployment available through end of judging (April 9, 2027).

## Testing Decisions

- **Single primary test seam (highest architectural boundary):** Test the FastAPI HTTP + SSE API boundary with an injected `ExternalAdapters` port (`StorageAdapter`, `ComputeAdapter`, `TokenFactoryAdapter`, `TavilyAdapter`, `ComposioAdapter`). Fakes implement the exact external contracts so CI and local tests verify the entire session lifecycle—consent enforcement, deterministic red-flag suppression, presigned upload limits, IP rate limiting, SSE stage ordering, malformed/low-confidence pose refusal, Tavily domain filtering, Composio dual-mode dispatch (including skeleton-only default), and immediate S3/DB deletion—with zero live GPU spend or flaky network calls.
- **Deterministic domain unit tests:** Test pure 3D kinematics calculations (knee flexion dot-product angles, valgus proxy normalization, Savitzky-Golay smoothing, rep-peak detection, low-confidence gating) against synthetic joint-coordinate fixtures with known geometric answers.
- **Browser end-to-end verification:** Smoke-test `/` and `/session/[id]` in Playwright (plus Impeccable visual/gstack QA checks) across desktop and mobile widths covering instant reference case load, red-flag stop card, SVG Digital Goniometer scrubbing, large-text toggle, language switching, and Pipeline Trace drawer inspection.
- **Good tests assert external behavior only:** Assert HTTP status codes, response schemas, SSE event sequences, suppression of exercise drills on red flags, purged records after delete, and visible UI states—never private helper names or internal mocks.
- **Prior art:** Greenfield repository; no existing test suite yet.

## Out of Scope

- User accounts, login walls, passwords, or multi-tenant clinic billing.
- Real-time WebRTC live camera streaming into cloud GPUs (upload/record clip + async job only).
- Medical diagnosis, prescriptions, or personalized treatment claims replacing licensed clinicians.
- Always-on idle GPU virtual machines during the judging period.
- Third-party LLM router proxies between the app and Nebius Token Factory.
- Paid tiers, subscriptions, or wearable/hardware sensor requirements.
- More than the 4 scoped clinical protocols during the hackathon window.

## Further Notes

- Devpost submission deadline: **2027-03-11 (12:00 PM PT)**. Judging: **2027-03-12 to 2027-04-09**. Winners announced around **2027-04-27**.
- Root Apache-2.0 `LICENSE` and clear `README` are pass/fail submission requirements.
- Verified sponsor documentation, pricing, and SDK notes live in the project's local wiki (`wiki/index.md`) and must stay grounded to `raw/`.
- Step 4 (`/plan-eng-review`) locks technical edge cases and architecture before Step 5 (`/impeccable`) builds the initial web frontend.
