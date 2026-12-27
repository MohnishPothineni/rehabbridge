# 08: Remaining 3 Clinical Protocols, 3 Real Nebius Reference Cases & Production Hardening

**What to build:** Expand kinematics, prompts, and UI cards to the remaining three clinical protocols (`shoulder_abduction`, `sit_to_stand_5x`, `balance_hold`). Process and freeze three real Nebius L40S reference cases under the protected non-expiring storage prefix (`< 1s` load): Case A (knee valgus + loose rug hazard), Case B (restricted left shoulder), and Case C (red-flag stop screen). Enforce per-IP rate limiting (5 live GPU jobs/hour), deploy the frontend on Vercel and API orchestrator on an always-on CPU host verified live through `2027-04-09`, polish `README.md`, run gstack `/qa` + `/review`, and finalize the 3-minute demo video script verified against `wiki/`.

**Blocked by:** 03: Synchronized Digital Goniometer Player, Event Timeline & Angle Trace, 07: Dual-Mode Composio v3 Care Actions (Calendar, Notion, Skeleton-Only Gmail)

**Status:** ready-for-human

- [x] All four clinical protocols (`knee_mini_squat`, `shoulder_abduction`, `sit_to_stand_5x`, `balance_hold`) pass kinematics unit tests and end-to-end UI rendering.
- [ ] Three real Nebius-processed reference cases load in under 1 second from the protected storage prefix without expiring under the 24-hour TTL rule. *(Ready: run `apps/api/scripts/freeze_reference_cases.py --upload-s3` with live Nebius L40S jobs & `NEBIUS_S3_*` credentials; synthetic fallback cases already load `< 1s`.)*
- [x] Submitting a 6th live GPU job from the same IP within 1 hour returns HTTP 429 with a clear retry message.
- [ ] Public Vercel frontend and always-on CPU API pass clean incognito happy-path, red-flag, delete-purge, and 1-click Demo Workspace smoke checks. *(Ready: deploy `apps/web/vercel.json` + `apps/api/Dockerfile` and run live incognito checks with sponsor keys.)*
- [x] `README.md` setup instructions, Apache-2.0 `LICENSE`, and 3-minute demo script align strictly with verified facts in `wiki/`.
