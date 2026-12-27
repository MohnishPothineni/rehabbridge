# RehabBridge — Architecture, Clinical Safety & Visual Design Specification

> Free, open-source, smartphone-only physical rehabilitation and fall-prevention examination platform built on **Nebius AI Cloud**, **Nebius Token Factory (`nvidia/nemotron-3.5-super-vl-120b-a12b`)**, **Tavily**, and **Composio**.
>
> Target event: [Nebius AI Builder Hackathon](https://nebiusaibuilderhackathon.devpost.com/) | Submission deadline: **March 11, 2027 (12:00 PM PT)** | Judging period: **March 12 – April 9, 2027** | License: **Apache-2.0**

---

## 1. Vision, Social Impact & Hackathon Strategy

### The Global Problem
According to the World Health Organization (WHO), **2.4 billion people worldwide** live with a health condition that benefits from rehabilitation, and falls are the **second leading cause of accidental injury deaths** globally. Outpatient physical therapy commonly costs **$150–$300 per session** in high-income countries and is effectively inaccessible in rural, uninsured, and low-income communities.

**RehabBridge** turns any smartphone camera and browser into a calm, transparent, clinician-grounded movement screening and home-rehab companion—completely **free**, **open-source**, and **multilingual**—with zero wearable sensors, zero proprietary app install, and zero subscription wall.

### Why RehabBridge Fits a Global-Nominee Scope
Like universal emergency medical tooling that protects every astronaut regardless of mission, RehabBridge targets a **universal human need** (pain-free mobility, post-injury recovery, and senior fall prevention) rather than a narrow B2B SaaS vertical. Anyone with a phone—a recovering knee-surgery patient in rural Ohio, an older adult checking balance safety in Mumbai, or a family caregiver supporting a parent in Madrid—can use it immediately.

### Alignment With Devpost Judging Criteria & Prize Stacking

| Criterion / Prize | How RehabBridge Wins |
| :--- | :--- |
| **Potential Impact** *(25%)* | Addresses 2.4B people needing rehab; ships free under Apache-2.0; includes a deterministic medical red-flag triage gate, senior fall-hazard detection, and multilingual output (EN, ES, FR, HI, AR). |
| **Quality of the Idea** *(25%)* | Non-obvious fusion of **quantitative 3D GPU biomechanics** (`RTMPose3D` + kinematic vector math) with **qualitative visual reasoning** (detecting slippery rugs, braces, facial wincing, furniture compensation) that neither an LLM nor a skeleton tracker can accomplish alone. |
| **Technological Implementation** *(25%)* | Genuine end-to-end cloud AI pipeline: **Nebius Object Storage** + **Nebius AI Cloud Serverless GPU Jobs** + direct **Nebius Token Factory** multi-model routing (`Nemotron-3.5-Super-VL` + `Nemotron-3.5-Lightning`) + SSE lifecycle streaming + 2-stage Tavily clinical retrieval + Composio v3 runtime tool execution. |
| **Presentation & Documentation** *(25%)* | Editorial "Nordic Clinical Precision" interface (zero AI-slop aesthetics), 3 instant pre-processed clinical cases for zero-wait judging, collapsible `[ Pipeline Trace ]` inspector revealing real cloud IDs/tokens/costs, clean Apache-2.0 monorepo, and a tight 3-minute end-to-end demo video. |
| **Grand / 2nd / 3rd Place** *($20k / $15k / $10k)* | Combines universal healthcare impact with rigorous, defensible GPU + multimodal engineering and honest clinical guardrails. |
| **Best Use of NVIDIA** *($5,000 cash)* | Makes direct calls to `nvidia/nemotron-3.5-super-vl-120b-a12b` on `https://api.tokenfactory.nebius.com/v1/` (no third-party routers), feeding 6–10 extracted clinical keyframes alongside 3D joint-angle telemetry, patient notes, and multi-session history. |
| **Best Use of Tavily** *($5,000 credits)* | Runs 2-stage domain-locked clinical retrieval (`tavily_client.search` restricted to NIH, PubMed/NCBI, MedlinePlus, WHO, APTA/ChoosePT, AAOS OrthoInfo, NHS) followed by `tavily_client.extract` to ground drill dosages and safety stops verbatim with inline citations. |
| **Best Use of Composio** *(1 yr Pro + $4,000 credits)* | Runs live Composio v3/v3.1 (`composio` SDK) session runtime executions for `GOOGLECALENDAR_CREATE_EVENT`, `NOTION_CREATE_A_PAGE` *(verify live slug from session schema)*, and `GMAIL_SEND_EMAIL` via dual-mode auth (real patient OAuth + pre-authenticated Demo Care Workspace for frictionless judge testing). |

---

## 2. Brutal Self-Grill (10 Adversarial Audits & Concrete Fixes)

Before writing a single line of application code, here is an honest adversarial audit attacking RehabBridge from the perspective of clinicians, cloud engineers, partner judges, designers, and solo-builder reality.

| # | Reviewer Persona | The Attack | Why It Could Sink the Project | Concrete Fix Built Into This Design |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Physical Therapist** | *"2D pixel angles from a tilted smartphone camera are mathematically wrong. Calling them 'clinical angles' is misleading."* | A patient filming 30° off-axis sees distorted knee flexion angles, destroying clinical credibility with informed judges. | Run **RTMPose3D** (PyTorch/CUDA) inside the Nebius GPU worker to lift 2D keypoints into **3D metric coordinates**, compute segment angles via 3D vector dot products (`arccos((A·B) / (|A||B|))`), apply a Savitzky-Golay / Butterworth low-pass filter (`scipy.signal`) to remove frame jitter, refuse to fabricate angles when joint confidence `< 0.65` or body framing is cropped, and display honest uncertainty bands (`±4° optical estimate`). |
| 2 | **Medical Safety & Liability** | *"What if someone with a torn ACL, spinal nerve compression, or DVT films a squat and your AI tells them to keep doing reps?"* | Unsafe medical advice is an instant disqualifier for any healthcare submission. | Implement a **deterministic Pre-AI + Post-AI Clinical Safety Gate** in application code (never delegated solely to the LLM). A 15-second red-flag screen checks: acute pop/trauma, radiating nerve pain/numbness, sudden calf swelling/warmth, pain `>= 7/10`, and unapproved post-op status. Any trigger hard-overrides the pipeline: suppresses all exercise drills, renders a muted-crimson clinician-referral stop card, pulls urgent triage guidance via Tavily, and switches Composio actions to doctor referral/appointment scheduling. A clear "screening & education aid, not a medical diagnosis" notice sits in the intake flow and footer. |
| 3 | **Nebius Cloud & Budget Engineer** | *"Leaving a GPU VM online from March 12 to April 9 will burn your $25 credit in under a day. Serverless cold starts (30–120s) will make judges close the tab."* | Either the hosted demo dies during judging (fail) or judges bounce during a blank spinner (low score). | Never run an idle 24/7 GPU VM. Use **Nebius AI Cloud Serverless GPU Jobs** (`gpu-l40s-intel` preemptible at ~$0.74/hr ≈ **$0.02 per 90s job**, giving ~1,000 live runs from $25). Pre-bake a slim container image so startup stays fast. Ship **3 pre-processed real Nebius clinical reference cases** that load in `< 1s` for instant exploration. Stream real Nebius lifecycle events (`PROVISIONING` → `STARTING` → `RUNNING`) via SSE with elapsed time and stage context. Add per-IP rate limits (5 live GPU jobs/hr, max 30s / 30MB clip, 300s job timeout). Provide `COMPUTE_BACKEND=nebius_serverless | local_gpu | local_cpu` for $0 local development. |
| 4 | **NVIDIA Prize Judge** | *"Why do you need `Nemotron-3.5-Super-VL`? Couldn't you feed the JSON joint angles into any cheap text model?"* | If the VL model never inspects actual pixels, the NVIDIA integration reads like checkbox stuffing. | Pass **`nvidia/nemotron-3.5-super-vl-120b-a12b` 6–10 extracted clinical keyframes** (start, peak ROM, worst compensation frame, heel/foot contact crop, wide room shot) *together with* the 3D angle telemetry JSON, patient intake note, and prior session history inside its 1M-token context. Only a vision-language model can detect **environmental fall hazards** (loose throw rugs, socks on polished wood, rolling chairs), **visible braces/wraps**, **hand bracing on furniture**, **facial wincing/guarding**, and **heel lift**. Pair with `nvidia/Nemotron-3.5-Lightning` for fast clinical query generation and multilingual plain-language translation. |
| 5 | **Composio Prize Judge** | *"I am not connecting my personal Gmail and Google Calendar OAuth to a stranger's hackathon app just to test one button."* | High OAuth friction means judges never see Composio run at runtime, losing the partner prize. | Build **dual-mode Composio v3/v3.1 integration** using the modern `composio` package (never legacy `composio-core`): (a) **Connect Your Own Accounts** flow (`session.authorize(toolkit=...)`) for real patients, plus (b) a pre-authenticated **RehabBridge Demo Care Workspace** wired to a dedicated test Notion database, Google Calendar (`"primary"`), and test Gmail inbox so judges can execute **real runtime Composio tool calls in 1 click** and immediately open the live created Notion page / Calendar event / email receipt. |
| 6 | **Tavily Prize Judge** | *"Adding 3 random blog links at the bottom of an LLM answer isn't meaningful Tavily usage."* | Generic web search can return unvetted fitness blogs and doesn't prove clinical grounding. | Implement **2-stage domain-locked clinical retrieval**: Stage 1 calls `tavily_client.search` restricted strictly via `include_domains` to peer-reviewed and public health institutions (`nih.gov`, `ncbi.nlm.nih.gov`, `medlineplus.gov`, `who.int`, `choosept.com`, `apta.org`, `orthoinfo.aaos.org`, `nhs.uk`). Stage 2 calls `tavily_client.extract` on the top 2–3 guideline pages so recommended sets, reps, holds, modifications, and stop rules are grounded verbatim in extracted clinical text with inline clickable citations (`[NHS 1]`, `[AAOS 2]`). |
| 7 | **Principal Product Designer** | *"Most AI hackathon sites look like the same purple-gradient dark-mode chatbot wrapper. Patients—especially older adults—hate that."* | Weak visual craft immediately signals "vibe-coded wrapper" and drags down Presentation & Documentation and perceived clinical trust. | Enforce the **Nordic Clinical Precision** design system in Section 3 with a **PR-blocking Anti-AI-Slop Ban List**: matte warm paper surfaces, hairline rules, editorial serif + humanist sans + tabular monospace typography, restrained botanical pine/ochre/crimson palette, crisp SVG digital goniometer overlaid cleanly on video, and zero dark-mode neon, sparkles, glass blobs, or chatbot walls. |
| 8 | **Solo Beginner Scope Lead** | *"You're new to full-stack. If you try to build user auth, multi-tenant Postgres, WebRTC live streaming, and 25 exercises, you won't finish."* | Unfinished features destroy live demos far worse than a focused, rock-solid product. | Lock scope tightly to **4 high-impact clinical protocols**, **zero login wall** (anonymous unguessable URL session IDs), **upload/record clip → async job** (no fragile WebRTC), and a clean 3-directory monorepo (`apps/web`, `apps/api`, `workers/pose-gpu`). Reach a working vertical slice (end-to-end single exercise) by Week 4—leaving 6 full weeks for polish, testing, and demo storytelling. |
| 9 | **Patient Privacy Auditor** | *"Users are filming themselves inside their bedrooms and living rooms and uploading those videos to a cloud bucket."* | Health-adjacent video in someone's home carries real privacy risk and judges will ask how it is handled. | Require explicit pre-upload consent ("processed for movement screening, auto-deleted in 24 hours"). Configure a **24-hour Nebius Object Storage lifecycle TTL** so raw videos self-destruct automatically. Ship a prominent **"Delete My Video & Data Now"** button (`DELETE /api/sessions/{id}`) that immediately purges S3 objects and database rows. Default clinician email exports to **"Skeleton-Only Mode"** (sends charts, ROM numbers, and stick-figure overlay without raw home background video unless opted in). |
| 10 | **Devpost Compliance Lead** | *"Teams get disqualified every hackathon over a missing LICENSE file, broken hosted link during judging, or failing to show Nebius clearly in the video."* | Silly administrative misses forfeit prize eligibility after months of work. | Add root `LICENSE` (Apache-2.0) and clear `README.md` in **Milestone 1**. Keep Nebius Token Factory calls direct (no router wrappers). Verify live hosted deployment stays up **March 11 – April 9, 2027** with a lightweight CPU API host and zero-idle serverless GPUs. Script the 3-minute demo video explicitly showing Nebius Object Storage, Nebius GPU Job execution, `Nemotron-3.5-Super-VL`, Tavily, and Composio receipts. |

---

## 3. Visual Design System — "Nordic Clinical Precision" (Zero AI Slop)

The interface should feel like a **printed Scandinavian physiotherapy examination dossier fused with a Swiss precision measuring instrument**—calm, tactile, spacious, deeply trustworthy, and immediately readable by a 72-year-old patient recovering from a hip replacement.

### Hard Anti-AI-Slop Ban List (PR-Blocking Rules)

Every commit touching `apps/web` must respect these prohibitions:

- **No** dark-mode black/navy backgrounds with purple, violet, indigo, or cyan neon gradients.
- **No** sparkle, magic-wand, glowing-orb, or friendly-robot icons anywhere in the UI.
- **No** glassmorphism cards, blurred translucent floating blobs, or mesh backgrounds.
- **No** animated gradient headline text or pulsing shimmer CTAs.
- **No** generic SaaS landing-page 3-column feature-card grids with rounded icon badges.
- **No** fabricated confidence meters (e.g., glowing "99.4% AI Confidence" donut rings). Only report real measured telemetry (`keypoint confidence`, `±4° optical estimate`, `sample count`).
- **No** chat-bubble walls of unformatted markdown. Output renders as structured clinical assessment sheets.
- **No** buzzword marketing copy (strictly ban the words *"Supercharge"*, *"Next-Gen"*, *"Revolutionize"*, *"Unleash"*, *"Seamless"*, *"Cutting-edge"*, *"Powered by AI"* from all user-facing strings).
- **No** messy neon-rainbow OpenCV skeletons burned into the default video player. The main examination view uses a razor-sharp synchronized SVG digital goniometer.

### Color Tokens — Matte Paper & Clinical Ink (Zero Gradients)

| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#F6F4EF` | Warm Alabaster page background (feels like matte cotton paper). |
| `--bg-sheet` | `#FDFCFA` | Crisp Paper clinical sheets, tables, and examination panels. |
| `--bg-tray` | `#EFECE4` | Warm Linen recessed controls, timeline tracks, and code/trace trays. |
| `--border-hairline` | `#E5E0D5` | `1px solid` structural rules (no heavy drop shadows). |
| `--border-strong` | `#CFC8B8` | Active borders, focused inputs, and table dividers. |
| `--ink-primary` | `#161B19` | Deep Slate primary body text and headings (`>13:1` contrast on `#FDFCFA`). |
| `--ink-secondary` | `#525C57` | Muted Olive-Slate labels, clinical notes, captions (`>6.5:1` contrast). |
| `--accent-pine` | `#1E4D3B` | Botanical Pine: primary CTAs, healthy ROM bands, active joint arcs. |
| `--accent-pine-hover` | `#163A2C` | Hover/active state for primary actions. |
| `--accent-pine-tint` | `#EAF1EE` | Soft pine fill for healthy status pills and active protocol selection. |
| `--accent-ochre` | `#B85028` | Warm Terracotta Ochre: asymmetry drift, compensation flags, caution markers. |
| `--accent-ochre-tint` | `#F8ECE6` | Soft ochre fill for drift callouts and caution markers. |
| `--accent-crimson` | `#A62626` | Muted Crimson: **exclusively** for medical red-flag stop screens and delete warnings. |
| `--accent-crimson-tint` | `#FBF2F2` | Soft crimson background for the clinical stop card. |

Elevation rule: use **crisp `1px` hairline borders and surface value shifts** (`#F6F4EF` → `#FDFCFA` → `#EFECE4`) instead of soft drop shadows. Corner radii remain architectural and restrained: `4px` for inputs/badges, `6px` for buttons/sheets, `8px` max for the video stage.

### Typography

| Role | Font Family | Weights | Styling Rules |
| :--- | :--- | :--- | :--- |
| **Display / Editorial Serif** | `Newsreader` | 400, 500, 600 | Used for page titles, protocol headers, and key clinical verdicts. Slightly tight tracking (`-0.015em`). |
| **UI / Body Sans** | `Plus Jakarta Sans` | 400, 500, 600 | High x-height legibility for instructions, forms, and multilingual notes. Default `16px` body (`1.6` line-height); `18.5px` in Large Text mode. |
| **Clinical Telemetry Mono** | `IBM Plex Mono` | 400, 500 | Always `font-variant-numeric: tabular-nums`. Used for degrees (`118.4°`), deltas (`Δ 8.7°`), timestamps (`00:04.2s`), confidence (`0.84`), and Nebius Job / Trace IDs. |

### The Digital Goniometer (Signature Visual Component)

Instead of burning thick neon lines into the video, the examination player renders a **synchronized SVG vector overlay** directly over the `<video>` element, driven on `requestAnimationFrame` from the Nebius GPU worker's per-frame `PoseTelemetry` JSON:

- **Segment lines:** `1.5px` hairline strokes (`#FDFCFA` outer casing `2.5px` at `60%` opacity + `#1E4D3B` pine core; shifts smoothly to `#B85028` terracotta when a joint crosses its compensation threshold).
- **Protractor arc sector:** Translucent wedge (`18%` fill opacity) drawn dynamically around the active joint vertex (e.g., knee or shoulder), showing the true live angle with radial tick marks every `15°`.
- **Angle readout pill:** Crisp matte `#FDFCFA` pill with `1px solid #E5E0D5` border, monospace `tabular-nums` angle (`104.2° ±4°`), anchored cleanly offset from the joint so it never obscures the limb.
- **Layer toggles:** Minimal text toggles under the player: `[ Goniometer ]` `[ Landmarks ]` `[ Reference Band ]` `[ Full-Body Only ]`.
- **Clinician attachment option:** The GPU worker *also* generates an optional subtle bone-rendered MP4 (matte pine/ochre palette) saved in Nebius Object Storage for downloadable/emailable clinician reports when the user opts out of raw video sharing.

### Wireframes (3 Core Views)

#### View 1 — `/` Clinic Home & Movement Intake

```text
+-----------------------------------------------------------------------------+
|  RehabBridge                             [ A+ Text ] [ EN v ] [ Cases ]     |
+-----------------------------------------------------------------------------+
|                                                                             |
|  Free movement screening                                                    |
|  from a short phone video.                                                  |
|                                                                             |
|  Record a 15–30 second clip on any phone to measure joint range of motion,  |
|  flag fall risks in your room, and review exercises grounded in NIH,        |
|  AAOS, and NHS guidance. No account required. Videos auto-delete in 24h.    |
|                                                                             |
|  +---------------------------+  +---------------------------+               |
|  | 01  KNEE                  |  | 02  SHOULDER              |               |
|  | Knee Flexion & Mini-Squat |  | Overhead Abduction Reach  |               |
|  | Side/front 45 deg · 15-30s|  | Front view · 15-30s       |               |
|  +---------------------------+  +---------------------------+               |
|  +---------------------------+  +---------------------------+               |
|  | 03  MOBILITY / FALL RISK  |  | 04  BALANCE               |               |
|  | 5x Sit-to-Stand Screen    |  | Single-Leg / Tandem Hold  |               |
|  | Side/front view · 20-30s  |  | Front full-body · 20-30s  |               |
|  +---------------------------+  +---------------------------+               |
|                                                                             |
|  +---------------------------------+  +----------------------------------+  |
|  |  Submit Your Recording          |  |  Explore Pre-Analyzed Cases      |  |
|  |  [ Drop MP4/MOV or Record ]     |  |  Processed on Nebius L40S GPU:   |  |
|  |  Max 30s · 30 MB · Stay in view |  |  > Case A: Knee valgus + rug risk|  |
|  |                                 |  |  > Case B: Restricted L shoulder |  |
|  |  15-second safety check:        |  |  > Case C: Red-flag stop screen  |  |
|  |  [ ] Sudden pop or major trauma |  +----------------------------------+  |
|  |  [ ] Numbness / nerve pain      |                                        |
|  |  [ ] Calf swelling or warmth    |                                        |
|  |  Pain today (0-10): [===o---] 3 |                                        |
|  |  [x] I consent (24h auto-delete)|                                        |
|  |                                 |                                        |
|  |  [ Begin Screening -> ]         |                                        |
|  +---------------------------------+                                        |
|                                                                             |
|  Screening & educational aid — not a medical diagnosis. Apache-2.0.         |
+-----------------------------------------------------------------------------+
```

#### View 2 — `/session/[id]` Movement Examination Studio

```text
+-----------------------------------------------------------------------------+
|  <- New Screening   Knee Flexion · Case A          [ Pipeline Trace ] [EN v]|
+-----------------------------------------------------------------------------+
|  LEFT STAGE (60%)                       |  RIGHT DOSSIER (40%)              |
|  +-----------------------------------+  |  [Summary] [Evidence] [Care Plan] |
|  |                                   |  |  -------------------------------- |
|  |      <video> + SVG Goniometer     |  |  OBSERVATION                      |
|  |                                   |  |  Peak flexion reached 94.2 deg    |
|  |          \   94.2 deg (+/-4)      |  |  on the right vs 112.8 deg left   |
|  |           o                       |  |  (delta 18.6 deg). Medial knee    |
|  |          / )                      |  |  drift noted on reps 2 and 3.     |
|  |         /                         |  |                                   |
|  +-----------------------------------+  |  KEY METRICS (tabular mono)       |
|  [Play] 00:08.4 / 00:22.0               |  Left Peak ROM      112.8 deg     |
|  [Goniometer] [Landmarks] [Ref Band]    |  Right Peak ROM      94.2 deg     |
|                                         |  L/R Asymmetry     Delta 18.6 deg |
|  EVENT TIMELINE (clickable markers)     |  Est. Optical Err  +/- 4.0 deg    |
|  |---o----------!----------!---------|  |  Room Safety Note  Loose rug      |
|    Rep 1    00:08.4    00:15.1          |                    flagged [kf-4] |
|             Knee drift Heel lift        |                                   |
|                                         |  ENVIRONMENT & VISUAL CUES        |
|  ANGLE TRACE (degrees over time)        |  - Socks on wood floor (slip risk)|
|  120|   /\       /\       /\            |  - Hand brace on chair, rep 3     |
|   90|  /  \     /  \     /  \           |                                   |
|   60|_/____\___/____\___/____\_         |  [ View NHS / AAOS Evidence -> ]  |
|  -------------------------------------  |                                   |
|  [ Delete My Video & Data Now ]         |  Mode: [Demo Workspace] [My OAuth]|
+-----------------------------------------------------------------------------+
```

*Note on Red-Flag State:* When the safety gate triggers, the Right Dossier replaces all exercises with a single `--accent-crimson-tint` (`#FBF2F2`) card featuring a `#A62626` left border: **"Pause exercise and consult a licensed clinician"**, listing the triggered symptom(s), plain-language urgent-care signs grounded in Tavily NHS/MedlinePlus extracts, and a single Composio action button to save/email a summary for the doctor.

#### View 3 — Collapsible `[ Pipeline Trace ]` Drawer (Judge Mode)

Closed by default so the patient sees calm clinical prose. Opens from the top bar in one click as a crisp right-edge monospace drawer (max-width `420px`, `#EFECE4` tray background, `1px` border) showing real live execution metadata:

```text
+------------------------------------------+
|  Pipeline Trace                    [ X ] |
+------------------------------------------+
|  STATUS: COMPLETED (71.4 s total)        |
|                                          |
|  1. NEBIUS OBJECT STORAGE                |
|     bucket: rehabbridge-media-eu-north1  |
|     raw: sessions/s_8f2a/input.mp4       |
|     ttl: expires 2026-12-27T19:30Z       |
|                                          |
|  2. NEBIUS AI CLOUD (SERVERLESS GPU)     |
|     job_id: job-l40s-92c1e7              |
|     preset: gpu-l40s-intel · preemptible |
|     lifecycle: PROVISION(19s)->RUN(18s)  |
|     model: RTMPose3D + SavGol filter     |
|     frames: 660 · mean_conf: 0.87        |
|     est_cost: $0.008                     |
|                                          |
|  3. NEBIUS TOKEN FACTORY (DIRECT)        |
|     model: nvidia/nemotron-3.5-super-vl  |
|     keyframes: 8 sent · ctx: 14,210 tok  |
|     latency: 6.4 s · out: 1,180 tok      |
|     fast_model: Nemotron-3.5-Lightning   |
|                                          |
|  4. TAVILY CLINICAL RETRIEVAL            |
|     domains: nhs.uk, orthoinfo.aaos.org  |
|     search: 4 hits · extract: 2 pages    |
|                                          |
|  5. COMPOSIO v3 EXECUTIONS               |
|     NOTION_CREATE_A_PAGE      OK [open]  |
|     GOOGLECALENDAR_CREATE     OK [open]  |
|     GMAIL_SEND_EMAIL          OK [open]  |
+------------------------------------------+
```

### Accessibility Standards
- **Contrast:** WCAG AAA (`> 7:1`) on all body copy; WCAG AA minimum (`>= 4.5:1`) on muted captions and chart labels.
- **Touch targets:** Minimum `48px` height on all interactive buttons, checkboxes, and timeline markers (friendly to arthritis/reduced dexterity).
- **Large Text toggle (`A+ Text`):** Persistent preference scaling base font from `16px` → `18.5px`.
- **Keyboard scrubbing:** `Space` play/pause, `Left/Right` step `0.25s`, `J/K` jump between flagged deviation markers, `Escape` closes drawers.
- **Reduced motion:** Honors `prefers-reduced-motion: reduce` globally; animations are strictly functional transitions (`150ms` ease-out opacity/transform, zero bouncing or looping).

---

## 4. System Architecture & Nebius AI Cloud Workflow

### End-to-End Pipeline Diagram

```mermaid
flowchart LR
    U["Patient Browser (Next.js)"] -->|"1. Red-flag check + consent"| API["FastAPI Orchestrator"]
    U -->|"2. Presigned PUT (MP4 <=30s)"| S3["Nebius Object Storage (S3)"]
    API -->|"3. Safe? No -> Referral Mode"| TAV["Tavily Clinical Retrieval"]
    API -->|"4. Safe -> Submit Job"| GPU["Nebius Serverless GPU Job (L40S)"]
    S3 -->|"Mounted via --volume"| GPU
    GPU -->|"RTMPose3D + 3D Kinematics + Keyframes"| S3
    GPU -->|"telemetry.json + progress events"| API
    API -->|"5. SSE live states"| U
    API -->|"6a. Fast query / translate"| LIGHT["Token Factory (Nemotron-3.5-Lightning)"]
    API -->|"6b. Keyframes + 3D telemetry"| VL["Token Factory (Nemotron-3.5-Super-VL)"]
    LIGHT --> TAV
    TAV -->|"NIH / WHO / AAOS / NHS extracts"| VL
    VL -->|"Grounded ClinicalAssessment JSON"| API
    API -->|"7. 1-Click Care Plan Actions"| COMP["Composio v3 (Calendar / Notion / Gmail)"]
    API -->|"Live receipts + Trace"| U
```

### Concrete Nebius AI Cloud Mechanics

1. **Nebius Object Storage (S3-Compatible via `boto3`):**
   - Stores raw uploaded clip (`sessions/{id}/input.mp4`), extracted clinical keyframes (`sessions/{id}/keyframes/kf_{n}.jpg`), optional skeleton-only MP4 (`sessions/{id}/skeleton.mp4`), and `telemetry.json`.
   - Bucket lifecycle rule auto-expires everything under `sessions/` after **24 hours**.
   - Reference cases live under a separate protected prefix `cases/` so judges always have instant examples.
   - Regional endpoint pattern: `https://storage.<region>.nebius.cloud` (configured via `NEBIUS_S3_ENDPOINT` + `NEBIUS_S3_REGION`, static keys starting with `NAKI...`).

2. **Nebius AI Cloud Serverless GPU Jobs (`workers/pose-gpu`):**
   - Containerized PyTorch + CUDA worker built once and pushed to a container registry.
   - Uses **RTMPose3D** (`rtmpose3d` standalone PyTorch wrapper with auto-downloaded/baked weights) + `opencv-python-headless` + `scipy.signal` (Savitzky-Golay smoothing) + `ffmpeg` (optional matte pine/ochre skeleton-only MP4 render).
   - Launched on demand via `nebius ai job create` (or Nebius Python SDK `SDK(config_reader=Config())`) with:
     - `--platform gpu-l40s-intel` (preemptible L40S preset, `1gpu-8vcpu-32gb` or lowest single-GPU L40S tier available in target region)
     - `--volume` mounting the Nebius Object Storage bucket directly into `/workspace/data`
     - Hard execution timeout of `300s`
   - Worker writes JSON progress snapshots to `sessions/{id}/status.json`; FastAPI polls both the Nebius job state (`PROVISIONING` → `STARTING` → `RUNNING` → terminal exit code) and `status.json`, bridging live updates to the browser over **Server-Sent Events (`GET /api/sessions/{id}/events`)**.
   - **Adapter Pattern for $0 Local Development:**
     - `COMPUTE_BACKEND=nebius_serverless` *(production / judging / final demo)*
     - `COMPUTE_BACKEND=local_gpu` *(local CUDA machine during dev)*
     - `COMPUTE_BACKEND=local_cpu` *(lightweight laptop fallback running the exact same telemetry contract at lower FPS)*

3. **Nebius Token Factory (Direct OpenAI-Compatible API — No Third-Party Routers):**
   - Base URL: `https://api.tokenfactory.nebius.com/v1/`
   - Primary multimodal model: `nvidia/nemotron-3.5-super-vl-120b-a12b` *(verify exact active tag via `GET /v1/models` on Milestone 1)* — receives `6–10` base64/presigned keyframes + structured 3D joint telemetry JSON + patient notes + prior session comparison + extracted Tavily clinical guidelines.
   - Fast auxiliary model: `nvidia/Nemotron-3.5-Lightning` *(verify exact tag via `GET /v1/models`)* — generates focused clinical search queries for Tavily and translates final plain-language explanations into ES/FR/HI/AR when requested.

4. **Budget & Guardrail Math (Staying Well Inside $25 Free Credits):**

| Resource | Free Credit | Estimated Unit Cost | Capacity Before Depletion | Guardrail |
| :--- | :---: | :---: | :---: | :--- |
| **Nebius AI Cloud (`gpu-l40s-intel` preemptible)** | $25.00 | ~$0.74/hr (~$0.015–$0.02 per 60–90s job) | ~1,200+ live runs | 5 live GPU jobs/IP/hr; max 30s/30MB clip; 300s timeout; 3 cached reference cases. |
| **Nebius Object Storage** | Included in AI Cloud | ~$0.015/GiB-month | Negligible (< $0.10/mo) | 24-hour auto-expiry lifecycle policy on `sessions/`. |
| **Nebius Token Factory** | $25.00 | Serverless per-token (low-cent per call) | Thousands of sessions | Cap keyframes at 10 resized JPEGs (`<= 1024px` long edge), `max_tokens=1800`. |
| **Tavily API** | $25.00 | ~1–2 credits per search/extract | Thousands of calls | Cache identical clinical protocol extracts for 24h in DB while still executing live runtime search for every session. |

---

## 5. Clinical Protocols, Data Contracts & API Spec

### The 4 Supported Clinical Protocols

| Protocol ID | Name | Filming Setup | Primary 3D Joint Math | Healthy Reference Band | Flagged Compensations (`3D + Super-VL`) | Protocol-Specific Stop / Escalation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `knee_mini_squat` | Knee Flexion & Mini-Squat | Front-diagonal (30–45°) or side, full body head-to-feet, 15–30s, 3 slow reps | Knee flexion: angle between `(Hip - Knee)` and `(Ankle - Knee)`. Frontal valgus proxy: signed distance of Knee from `(Hip -> Ankle)` vertical plane normalized by hip width. | Flexion peak `60°–115°` (modified rehab target); L/R asymmetry `<= 10°`; valgus drift `<= 8%` | Heel lift (visual + ankle angle), knee caving inward, torso pitching forward, holding chair/wall, loose rug/socks | Acute knee pop, locking/giving way, visible joint effusion, pain `>= 7/10` |
| `shoulder_abduction` | Overhead Shoulder Abduction | Front view, waist-up + raised arms visible, 15–30s, 3 slow reps | Abduction: angle between `(Elbow - Shoulder)` and downward torso vector `(MidHip - MidShoulder)`. Trunk lean: tilt of `(MidShoulder - MidHip)` from vertical. | Abduction `150°–180°`; L/R asymmetry `<= 12°`; contralateral trunk lean `<= 8°` | Shoulder shrugging (visual ear-to-shoulder gap), sideways trunk lean, elbow bending to cheat reach, wincing | Sudden drop-arm weakness, sharp pinching `>= 7/10`, recent dislocation/unapproved surgery |
| `sit_to_stand_5x` | 5x Sit-to-Stand Fall-Risk Screen | Side or 45° angle showing chair seat + feet, 20–30s | Rep cycle via hip vertical velocity + knee extension angle reaching `>= 165°` at standing peak. Total elapsed time across 5 full reps. | CDC STEADI reference: `< 12s` lower fall risk; `>= 12s` elevated fall risk screen *(adjusted for age context)* | Using hands on thighs/armrests (`Super-VL` visual check), plopping down uncontrolled, chair sliding, unstable seat cushion | Dizziness/orthostatic lightheadedness, chest pain, unable to rise without severe pain |
| `balance_hold` | Single-Leg / Tandem Balance | Front full-body near sturdy counter/wall, 20–30s | Center-of-mass sway: std-dev of `MidHip` lateral X offset normalized by hip width. Pelvic drop: angle between `(LHip - RHip)` and horizontal. | Steadily held `>= 20s` (tandem) or `>= 10s` (single-leg, older adult context); pelvic drop `<= 5°` | Contralateral hip drop, windmilling arms, hopping/stepping out, cluttered floor / pet / cord hazards | Recent unexplained fall with head strike, vertigo, sudden unilateral leg weakness |

### Core Data Contracts (JSON)

#### 1. `RedFlagIntake`
```json
{
  "protocol_id": "knee_mini_squat",
  "language": "en",
  "age_band": "50-64",
  "pain_score": 3,
  "acute_trauma_or_pop": false,
  "radiating_nerve_symptoms": false,
  "calf_swelling_or_warmth": false,
  "unapproved_post_op": false,
  "patient_note": "Right knee feels stiff going down stairs after gardening.",
  "consent_24h_delete": true
}
```

#### 2. `PoseTelemetry` (Output of Nebius GPU Worker → `telemetry.json`)
```json
{
  "session_id": "s_8f2a9c",
  "protocol_id": "knee_mini_squat",
  "backend": "nebius_serverless",
  "model": "rtmpose3d-body",
  "fps": 30,
  "frame_count": 660,
  "duration_sec": 22.0,
  "quality": {
    "mean_confidence": 0.87,
    "framing_ok": true,
    "usable_frame_ratio": 0.94,
    "estimated_error_deg": 4.0,
    "warnings": []
  },
  "metrics": {
    "left_peak_rom_deg": 112.8,
    "right_peak_rom_deg": 94.2,
    "asymmetry_delta_deg": 18.6,
    "max_valgus_norm_pct": 11.4,
    "rep_count": 3,
    "rep_peaks_sec": [4.1, 10.6, 17.2]
  },
  "flagged_events": [
    {
      "timestamp_sec": 8.4,
      "code": "medial_knee_drift_right",
      "severity": "caution",
      "measured_value": 11.4,
      "unit": "pct_hip_width",
      "keyframe_key": "sessions/s_8f2a9c/keyframes/kf_04.jpg"
    }
  ],
  "keyframes": [
    { "id": "kf_01", "timestamp_sec": 1.2, "reason": "start_framing", "s3_key": "sessions/s_8f2a9c/keyframes/kf_01.jpg" },
    { "id": "kf_04", "timestamp_sec": 8.4, "reason": "worst_deviation", "s3_key": "sessions/s_8f2a9c/keyframes/kf_04.jpg" }
  ],
  "frames": [
    {
      "t": 0.033,
      "conf": 0.91,
      "angles_deg": { "left_knee": 172.1, "right_knee": 170.4, "trunk_lean": 4.2 },
      "landmarks_2d": {
        "left_hip": [0.46, 0.48],
        "left_knee": [0.46, 0.68],
        "left_ankle": [0.45, 0.87],
        "right_hip": [0.55, 0.48],
        "right_knee": [0.54, 0.68],
        "right_ankle": [0.55, 0.87]
      }
    }
  ]
}
```

#### 3. `ClinicalAssessment` (Structured Output of `Nemotron-3.5-Super-VL` + Tavily Grounding)
```json
{
  "safety_status": "caution",
  "red_flag_override": false,
  "headline": "Right knee stops 18.6 deg short of left with inward drift on descent.",
  "plain_language_summary": "During reps 2 and 3, your right knee moves inward as you bend. A loose rug is also visible under your feet, which increases slip risk during squats.",
  "observations": [
    {
      "timestamp_sec": 8.4,
      "source": "combined_3d_and_vision",
      "finding": "Medial knee drift on right side paired with slight right heel lift.",
      "citation_ids": ["AAOS_1"]
    }
  ],
  "environment_hazards": [
    {
      "keyframe_id": "kf_01",
      "hazard": "Socks on wood floor next to unanchored throw rug.",
      "recommendation": "Move to a non-slip mat or wear supportive flat shoes before repeating."
    }
  ],
  "drills": [
    {
      "title": "Seated Heel Slide (Pain-Free Range)",
      "dosage": "2 sets x 8 slow reps, 3-second hold",
      "cue": "Keep pain at or below 3/10; stop immediately if swelling or locking appears.",
      "citation_id": "NHS_1"
    }
  ],
  "citations": [
    {
      "id": "NHS_1",
      "title": "Knee exercises following injury",
      "domain": "nhs.uk",
      "url": "https://www.nhs.uk/...",
      "extracted_snippet": "Perform slowly within a comfortable range..."
    }
  ],
  "clinician_questions": [
    "Could the 18.6 deg right-side limitation reflect joint stiffness or guarding from my prior strain?"
  ],
  "disclaimer": "Screening and educational aid only; not a medical diagnosis."
}
```

#### 4. `PipelineTrace`
```json
{
  "session_id": "s_8f2a9c",
  "total_ms": 71400,
  "storage": { "bucket": "rehabbridge-media", "raw_key": "sessions/s_8f2a9c/input.mp4", "expires_at": "2026-12-27T19:30:00Z" },
  "compute": { "backend": "nebius_serverless", "job_id": "job-l40s-92c1e7", "preset": "gpu-l40s-intel", "provision_ms": 19200, "run_ms": 18400, "est_cost_usd": 0.008 },
  "token_factory": [
    { "role": "query_and_translate", "model": "nvidia/Nemotron-3.5-Lightning", "latency_ms": 820, "input_tokens": 310, "output_tokens": 95 },
    { "role": "multimodal_assessment", "model": "nvidia/nemotron-3.5-super-vl-120b-a12b", "keyframes": 8, "latency_ms": 6400, "input_tokens": 14210, "output_tokens": 1180 }
  ],
  "tavily": { "domains": ["nih.gov", "ncbi.nlm.nih.gov", "medlineplus.gov", "who.int", "choosept.com", "apta.org", "orthoinfo.aaos.org", "nhs.uk"], "search_hits": 4, "extracted_pages": 2 },
  "composio": [
    { "tool": "NOTION_CREATE_A_PAGE", "mode": "demo_workspace", "status": "ok", "external_url": "https://www.notion.so/..." }
  ]
}
```

### REST & SSE API Endpoints (`apps/api`)

| Method & Path | Purpose |
| :--- | :--- |
| `GET /api/cases` | Returns the 3 pre-processed real Nebius clinical reference cases (`< 1s` load). |
| `POST /api/sessions` | Validates `RedFlagIntake` + consent, creates anonymous session ID, runs deterministic safety check immediately. |
| `POST /api/sessions/{id}/upload-url` | Issues presigned Nebius S3 `PUT` URL (enforces `<= 30 MB`, `video/mp4` or `video/quicktime`). |
| `POST /api/sessions/{id}/analyze` | Rate-limits by IP (5/hr). If red-flagged: skips exercise generation, runs urgent Tavily triage only. Otherwise launches Nebius Serverless GPU Job (or local backend) + background orchestrator. |
| `GET /api/sessions/{id}/events` | SSE stream emitting live stage progress (`safety_gate`, `gpu_provisioning`, `gpu_running`, `tavily_retrieval`, `nemotron_reasoning`, `complete`, `error`). |
| `GET /api/sessions/{id}` | Returns full session dossier: video presigned `GET` URL, `PoseTelemetry`, `ClinicalAssessment`, and `PipelineTrace`. |
| `POST /api/sessions/{id}/actions/composio` | Executes selected Composio v3 tools (`notion_log`, `calendar_schedule`, `gmail_report`) with `mode: "demo_workspace" | "user_oauth"` and `skeleton_only: bool`. |
| `DELETE /api/sessions/{id}` | Immediate privacy purge: deletes all S3 objects under `sessions/{id}/` and removes DB rows. |

### Verified SDK Integration Patterns

#### Nebius Token Factory (`openai` SDK, direct endpoint)
```python
import os
from openai import OpenAI

client = OpenAI(
    base_url="https://api.tokenfactory.nebius.com/v1/",
    api_key=os.environ["NEBIUS_API_KEY"],
)

response = client.chat.completions.create(
    model=os.environ.get("NEBIUS_VL_MODEL", "nvidia/nemotron-3.5-super-vl-120b-a12b"),
    messages=[
        {"role": "system", "content": CLINICAL_SYSTEM_PROMPT},
        {
            "role": "user",
            "content": [
                {"type": "text", "text": json_telemetry_plus_tavily_extracts},
                *[
                    {"type": "image_url", "image_url": {"url": kf_data_url}}
                    for kf_data_url in clinical_keyframe_data_urls
                ],
            ],
        },
    ],
    temperature=0.4,  # Lower variance for structured JSON; benchmark vs 1.0/top_p=0.95 during M3
    top_p=0.95,
    max_tokens=1800,
)
```

#### Nebius Object Storage (`boto3`, S3-compatible)
```python
import os
import boto3

s3 = boto3.client(
    "s3",
    region_name=os.environ["NEBIUS_S3_REGION"],  # e.g. eu-north1
    endpoint_url=os.environ["NEBIUS_S3_ENDPOINT"],  # e.g. https://storage.eu-north1.nebius.cloud
    aws_access_key_id=os.environ["NEBIUS_S3_ACCESS_KEY"],  # Nebius static key (NAKI...)
    aws_secret_access_key=os.environ["NEBIUS_S3_SECRET_KEY"],
)
```

#### Nebius Serverless GPU Job (`nebius ai job create` template)
```bash
nebius ai job create \
  --name "rehabbridge-${SESSION_ID}" \
  --image "${WORKER_IMAGE_URI}" \
  --platform "gpu-l40s-intel" \
  --preset "1gpu-8vcpu-32gb" \
  --volume "${NEBIUS_BUCKET_NAME}:/workspace/data" \
  --container-command python3 \
  --args "/app/run_worker.py --session-id ${SESSION_ID} --protocol ${PROTOCOL_ID}"
```
*(In Python orchestrator, call via Nebius Python SDK `SDK(config_reader=Config())` or subprocess wrapper around `nebius ai job create --async --format json` and poll `nebius ai job get <job_id> --format json`.)*

#### Tavily 2-Stage Clinical Grounding (`tavily-python`)
```python
import os
from tavily import TavilyClient

CLINICAL_DOMAINS = [
    "nih.gov", "ncbi.nlm.nih.gov", "medlineplus.gov",
    "who.int", "choosept.com", "apta.org",
    "orthoinfo.aaos.org", "nhs.uk",
]

tavily = TavilyClient(api_key=os.environ["TAVILY_API_KEY"])
search_res = tavily.search(
    query=clinical_query,
    search_depth="advanced",
    include_domains=CLINICAL_DOMAINS,
    max_results=4,
)
urls = [r["url"] for r in search_res.get("results", [])[:2]]
extracted = tavily.extract(urls=urls, extract_depth="basic") if urls else {"results": []}
```

#### Composio v3/v3.1 Runtime Actions (`composio` package — never `composio-core`)
```python
from composio import AsyncComposio

async with AsyncComposio() as composio:
    session = await composio.create(
        user_id=target_user_id,
        toolkits=["gmail", "googlecalendar", "notion"],
    )
    # Check status / authorize if user OAuth is not connected yet:
    # auth_req = session.authorize(toolkit="gmail") -> auth_req.redirect_url

    # calendar_id must be "primary" (never "me")
    cal_res = await session.execute(
        tool_slug="GOOGLECALENDAR_CREATE_EVENT",
        arguments={
            "calendar_id": "primary",
            "summary": event_title,
            "description": event_body,
            "start_datetime": start_iso,
            "end_datetime": end_iso,
        },
    )
    # Note: verify live Notion slug (v3.1 docs show NOTION_CREATE_A_PAGE; some v3 docs show NOTION_CREATE_PAGE)
    notion_res = await session.execute(
        tool_slug="NOTION_CREATE_A_PAGE",
        arguments={"parent": {"page_id": parent_page_id}, "properties": notion_props},
    )
    gmail_res = await session.execute(
        tool_slug="GMAIL_SEND_EMAIL",
        arguments={"recipient_email": recipient, "subject": subject, "body": html_or_text_body},
    )
```

---

## 6. Monorepo Structure & Beginner-Friendly Tech Stack

Designed so a solo developer learning full-stack development can trace every single layer without drowning in boilerplate.

```text
nebius-hackathon/
├── apps/
│   ├── web/                     # Next.js (App Router, TypeScript, Tailwind CSS)
│   │   ├── app/
│   │   │   ├── page.tsx         # View 1: Clinic Home, 4 protocols, Upload, Red-Flag check
│   │   │   └── session/[id]/    # View 2: Examination Studio + View 3: Pipeline Trace Drawer
│   │   ├── components/
│   │   │   ├── GoniometerPlayer.tsx   # <video> + synced SVG protractor overlay
│   │   │   ├── AngleChart.tsx         # Minimal hairline SVG/Recharts curve synced to playhead
│   │   │   ├── SafetyStopCard.tsx     # Crimson clinician-referral override view
│   │   │   └── PipelineTraceDrawer.tsx
│   │   └── lib/api.ts           # Typed REST + SSE client talking to FastAPI
│   └── api/                     # Python FastAPI Orchestrator
│       ├── main.py              # REST + SSE endpoints, CORS, IP rate limits
│       ├── safety_gate.py       # Deterministic pre-AI + post-AI red-flag rules
│       ├── storage.py           # boto3 Nebius Object Storage presign/read/delete
│       ├── compute.py           # Adapter: nebius_serverless | local_gpu | local_cpu
│       ├── token_factory.py     # Direct OpenAI SDK calls to Nebius Token Factory
│       ├── tavily_client.py     # Domain-locked search + extract clinical grounding
│       ├── composio_client.py   # Dual-mode Composio v3 executor (Demo + OAuth)
│       └── db.py                # SQLite (dev) / PostgreSQL (prod) session store
├── workers/
│   └── pose-gpu/                # Containerized Nebius Serverless GPU Worker
│       ├── Dockerfile           # Slim CUDA + PyTorch + RTMPose3D + ffmpeg
│       ├── run_worker.py        # Reads mounted S3 video, writes telemetry/keyframes/MP4
│       └── kinematics.py        # 3D vector dot-product angles, SavGol filter, rep detector
├── sample-cases/                # 3 pre-processed real Nebius reference cases (JSON + assets)
├── LICENSE                      # Apache-2.0 (Devpost pass/fail requirement)
├── README.md                    # Plain-English setup, architecture diagram, run instructions
└── design.md                    # This specification
```

### Deployment Topology (Live Through April 9, 2027)
- **Frontend (`apps/web`):** Vercel (free tier, instant HTTPS, global CDN).
- **API Orchestrator (`apps/api`):** Single lightweight always-on CPU container host (e.g., Railway / Fly.io / Render or a tiny Nebius CPU VM) backed by SQLite volume or managed Postgres.
- **Heavy Compute (`workers/pose-gpu`):** **Nebius AI Cloud Serverless GPU Jobs** — zero cost when idle, spins up on demand per submission, auto-terminates on completion.
- **Media Storage:** **Nebius Object Storage** with 24-hour lifecycle expiration on `sessions/`.
- **LLM / VLM Inference:** **Nebius Token Factory** (pay-per-token serverless).

---

## 7. 10-Week Phased Build Plan (Dec 26, 2026 – Mar 11, 2027) & Demo Script

### Milestones & Verification Gates

| Milestone | Dates | Scope | Verification Gate |
| :--- | :--- | :--- | :--- |
| **M1 — Foundation & Clinical Shell** | Dec 27 – Jan 9 | Claim Nebius Builder Program credits ($25 AI Cloud, $25 Token Factory, $25 Tavily) + Composio key. Add Apache-2.0 `LICENSE`. Verify exact Token Factory slugs via `GET /v1/models`. Scaffold monorepo (`apps/web`, `apps/api`, `workers/pose-gpu`) and build View 1 (`/`) using Nordic Clinical Precision tokens with mock data. | `GET /v1/models` returns exact Nemotron slugs; `/` renders cleanly in desktop & mobile with zero banned AI-slop elements; `LICENSE` exists at root. |
| **M2 — GPU Pose Worker & 3D Math** | Jan 10 – Jan 23 | Build `workers/pose-gpu` with `RTMPose3D` + `kinematics.py` (3D vector math, Savitzky-Golay filter, confidence check, rep detection, keyframe extraction, optional matte skeleton MP4). Test locally via `local_cpu`/`local_gpu`, then package Docker image and run a real **Nebius Serverless GPU Job** reading/writing **Nebius Object Storage**. | One real smartphone mini-squat video processed end-to-end on a Nebius L40S Serverless Job produces valid `telemetry.json` + keyframes in S3 for `< $0.05`. |
| **M3 — Token Factory, Safety Gate & Tavily** | Jan 24 – Feb 6 | Implement deterministic `safety_gate.py`, 2-stage domain-locked `tavily_client.py`, and direct `token_factory.py` routing (`Nemotron-3.5-Lightning` for query/translate + `Nemotron-3.5-Super-VL` for keyframe + telemetry reasoning). Wire FastAPI endpoints + SSE events. | Normal case returns grounded `ClinicalAssessment` JSON with valid `[NHS/AAOS]` citations + visual hazard flags; red-flag test case suppresses all exercises and outputs urgent referral triage. |
| **M4 — Goniometer Studio & Trace Drawer** | Feb 7 – Feb 20 | Build View 2 (`/session/[id]`) with synchronized `<video>` + SVG Digital Goniometer (`GoniometerPlayer.tsx`), clickable deviation timeline, synced `AngleChart.tsx`, multilingual toggle (EN/ES/FR/HI/AR), `SafetyStopCard.tsx`, and collapsible View 3 `[ Pipeline Trace ]` drawer. | Scrubbing timeline updates SVG protractor wedge, monospace angle pill, and chart cursor in sync at 60fps; `A+ Text` and keyboard shortcuts work; Trace Drawer displays real Nebius IDs. |
| **M5 — Composio v3, Reference Cases & Privacy** | Feb 21 – Mar 1 | Wire dual-mode Composio v3 (`demo_workspace` + real patient OAuth) for Notion, Google Calendar (`"primary"`), and Gmail (defaulting to skeleton-only attachment). Run and freeze **3 real Nebius-processed reference cases** (Case A: knee valgus + rug hazard, Case B: restricted left shoulder, Case C: red-flag stop screen). Ship 24h S3 TTL + 1-click `DELETE /api/sessions/{id}` purge. | 1-click Demo Workspace action creates a real Notion page, Calendar event, and test email receipt; 3 reference cases load in `< 1s`; delete button removes S3 objects and DB row. |
| **M6 — Hardening, Deploy & Demo Video** | Mar 2 – Mar 11 | Enable IP rate limits (5 live GPU jobs/hr), stress-test cold starts & error states, verify responsive mobile layout, deploy Vercel + API host + Nebius bucket/worker, polish `README.md` with clear run guide, audit Apache-2.0 license, record & edit 3-minute Devpost demo video, submit **48h early**. | Clean incognito run of live URL passes full happy path + red-flag path + 1-click Composio; credit burn rate projects comfortable headroom through April 9, 2027. |

### Winning 3-Minute Devpost Demo Video Script

| Timestamp | Visual on Screen | Key Narration Point |
| :--- | :--- | :--- |
| **0:00 – 0:25** | Calm opening on `/` Clinic Home (`Nordic Clinical Precision`). Quick stat overlay: 2.4B people, $150–$300/session. | Why access to rehab shouldn't depend on income or ZIP code—introducing **RehabBridge**, free and Apache-2.0 open source. |
| **0:25 – 0:55** | Upload a real 20-second phone mini-squat video (with a subtle throw rug & slight knee drift). Show intake + 15s red-flag check + consent. Click **Begin Screening**. | Live architecture callout as SSE progress updates: video goes straight to **Nebius Object Storage** (24h auto-delete) and launches an on-demand **Nebius AI Cloud Serverless L40S GPU Job**. |
| **0:55 – 1:40** | Live cut to completed `/session/[id]` studio. Scrub video—SVG Digital Goniometer protractor wedge shifts from pine to terracotta at `00:08.4s` (`Δ 18.6°`). Toggle `Landmarks` and `Ref Band`. | Explain why GPU 3D pose math (`RTMPose3D` + Savitzky-Golay filter) handles exact geometry, while **`nvidia/nemotron-3.5-super-vl-120b-a12b`** via direct **Nebius Token Factory** watches the keyframes to catch the loose throw rug, socks on wood, and heel lift. Switch language to Spanish (`ES`) briefly. |
| **1:40 – 2:10** | Open **Evidence** tab showing inline `[NHS]` / `[AAOS]` citations. Trigger quick Case C toggle showing deterministic crimson **Red-Flag Stop Card**. | Highlight **Tavily** 2-stage domain-locked clinical extraction (no random blog advice) and deterministic medical safety overrides. |
| **2:10 – 2:38** | Open **Care Plan**, click 1-click **Demo Workspace** actions. Jump briefly to real created **Google Calendar** event, **Notion** tracker page, and skeleton-only **Gmail** clinician summary. | Show **Composio v3** turning static feedback into scheduled real-world recovery—plus privacy-preserving skeleton-only export. |
| **2:38 – 3:00** | Open collapsible **`[ Pipeline Trace ]`** drawer showing real Nebius S3 URI, GPU Job ID/timing/cost (~$0.01), direct Token Factory model tokens, Tavily domains, and Composio receipts. Fade to live URL + GitHub repo (Apache-2.0). | Close with cost sustainability (~$0.01–$0.02/run on preemptible L40S, zero idle GPU burn) and mission impact. |
