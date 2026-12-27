# 06: Direct Nebius Token Factory (Nemotron-3.5-Super-VL + Lightning) & 2-Stage Tavily Grounding

**What to build:** Connect directly to Nebius Token Factory (`https://api.tokenfactory.nebius.com/v1/`, zero third-party routers), routing query generation and EN/ES/FR/HI/AR translation to `nvidia/Nemotron-3.5-Lightning` and multimodal assessment (6–10 resized <= 1024px clinical keyframes + 3D telemetry + patient note + clinical extracts) to `nvidia/nemotron-3.5-super-vl-120b-a12b` (verifying active slugs via `GET /v1/models`). Run two-stage domain-locked Tavily retrieval (`search` with `include_domains_mode="restrict"` on NIH, NCBI/PubMed, MedlinePlus, WHO, ChoosePT, APTA, AAOS OrthoInfo, NHS + `extract` on top 2 pages). Validate structured JSON with markdown-fence stripping, 1 bounded repair retry, and a safe degraded fallback preserving 3D metrics + citations; keep red-flagged sessions on urgent triage only; surface real model/token/latency/domain stats in `[ Pipeline Trace ]`.

**Blocked by:** 05: 3D Pose & Kinematics Worker (knee_mini_squat) + Nebius Serverless GPU Job + SSE Progress

**Status:** ready-for-agent

- [ ] Token Factory client calls `https://api.tokenfactory.nebius.com/v1/` directly with zero router proxies and logs real model name, token counts, and latency into `PipelineTrace`.
- [ ] Tavily retrieval restricts domains strictly to approved public-health/clinical hosts and extracts verbatim text from up to 2 pages for inline citations.
- [ ] Malformed or fenced VLM JSON triggers fence stripping, at most 1 repair retry, and a graceful fallback dossier preserving measured 3D metrics and Tavily citations without crashing.
- [ ] Red-flag sessions skip exercise generation completely and return urgent clinician-referral guidance grounded in Tavily public-health extracts.
- [ ] Multilingual toggle translates plain-language summaries cleanly into EN, ES, FR, HI, and AR via the fast model.
