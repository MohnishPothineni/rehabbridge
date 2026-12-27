# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (App Router, TypeScript, Tailwind CSS) deploying to Vercel; paired with a Python FastAPI orchestrator and Nebius Serverless GPU worker.

## Users

- Primary: Everyday people with a smartphone seeking free physical rehabilitation or senior fall-prevention screening (post-injury patients, older adults, and multilingual family caregivers).
- Secondary: Nebius AI Builder Hackathon judges evaluating real cloud/AI pipeline behavior, and clinicians receiving exported biomechanical summaries.

## Product Purpose

Free, open-source (Apache-2.0) web platform turning a 15–30 second smartphone video into calibrated 3D joint range-of-motion measurements, home fall-hazard checks, deterministic medical red-flag triage, and public-health-cited recovery plans—no account, no wearables, zero subscription wall. Success means a safe, readable, trustworthy movement screen anyone can run in minutes, plus verifiable live Nebius, NVIDIA, Tavily, and Composio execution.

## Positioning

Combines on-demand 3D GPU pose kinematics (RTMPose3D + Savitzky-Golay smoothing + confidence refusal below 0.65 + honest ±4° optical estimate) with multimodal pixel inspection (`nvidia/nemotron-3.5-super-vl-120b-a12b` spotting loose rugs, socks on hardwood, furniture bracing, and guarding), deterministic code-level medical red-flag suppression, and domain-locked public-health citations (NIH, PubMed/NCBI, MedlinePlus, WHO, APTA/ChoosePT, AAOS OrthoInfo, NHS).

## Operating Context

Home living rooms, bedrooms, and hallways under ordinary daylight or indoor lighting on phone or desktop browsers. Asynchronous clip upload or recording (up to 30 seconds, up to 30 MB) backed by Nebius Object Storage (24-hour auto-delete TTL), Nebius Serverless GPU Jobs (preemptible L40S), direct Nebius Token Factory inference, Tavily clinical search and extract, and dual-mode Composio v3/v3.1 care-plan actions (Google Calendar, Notion, skeleton-only Gmail).

## Capabilities and Constraints

- Initial web build covers Home/Intake (`/`) and Examination Studio (`/session/[id]`) with 3 pre-analyzed reference cases.
- Hero MVP protocol is `knee_mini_squat` plus the deterministic Red-Flag Gate; remaining 3 protocols (`shoulder_abduction`, `sit_to_stand_5x`, `balance_hold`) follow once the vertical slice is verified.
- Anonymous URL-scoped sessions with no login wall.
- Explicit pre-upload consent (24-hour auto-delete) and one-click immediate video/data purge.
- Multilingual plain-language summaries in EN, ES, FR, HI, and AR.
- Screening and educational aid only — not a medical diagnosis or prescription.
- Hosted live through 2027-04-09 within $25 Nebius credits via zero-idle serverless GPUs and per-IP rate limits (5 live GPU jobs/hour).

## Brand Commitments

- Name: RehabBridge
- License: Apache-2.0
- Binding user constraint: "No obvious AI looking website I will absolutely not allow that" — must never read as a generic AI SaaS wrapper or chatbot.

## Evidence on Hand

- Verified hackathon rules, prizes, schedule, and sponsor API docs in `wiki/index.md` (`raw/` and `wiki/`).
- Architecture spec in `ARCHITECTURE.md` and product spec plus 8 vertical-slice tickets in `.scratch/rehabbridge/`.
- Absences (must not fabricate): No real patient testimonials, clinical trials, accuracy benchmarks, or recorded live videos exist yet. Demonstration reference cases must be labeled synthetic/demo until replaced with real Nebius-processed recordings.

## Product Principles

1. Safety before exercises: deterministic code-level red-flag gate overrides everything.
2. Honest measurement over fake precision: report ±4° optical bands and refuse angles when keypoint confidence drops below 0.65.
3. Privacy by default: 24-hour auto-delete TTL, one-click purge, and skeleton-only clinician export.
4. Free universal access: zero login wall, five languages, older-adult readability.
5. Transparent infrastructure: calm patient interface by default, verifiable live Nebius/NVIDIA/Tavily/Composio receipts inside an optional Pipeline Trace drawer.

## Accessibility & Inclusion

- High-contrast legible text (WCAG AAA target for body copy).
- 48px+ touch targets for older adults or limited dexterity.
- Persistent large-text toggle (`A+ Text`).
- Keyboard video scrubbing and reduced-motion support.
- Plain-language summaries across EN, ES, FR, HI, and AR.
