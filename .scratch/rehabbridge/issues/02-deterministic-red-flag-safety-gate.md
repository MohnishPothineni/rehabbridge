# 02: Deterministic Red-Flag Safety Gate & Intake Screening Flow

**What to build:** Add the mandatory 15-second red-flag screening check and 24-hour auto-delete consent prompt on Home before upload/screening. Enforce a deterministic code-level safety gate inside the orchestrator (never left solely to model prompting) that detects acute pop/trauma, radiating nerve symptoms, sudden calf swelling/warmth, pain >= 7/10, or unapproved post-op status, suppresses all exercise drills, displays the muted-crimson clinician-referral stop view, and locks down the FastAPI HTTP seam test harness using injected external adapters.

**Blocked by:** 01: Repo Scaffold, Apache-2.0 License & Pre-Analyzed Case API + Home/Studio Shell

**Status:** ready-for-agent

- [ ] Submitting intake without explicit 24-hour auto-delete consent is rejected with a clear validation error.
- [ ] Each red-flag trigger (`pain_score >= 7`, acute pop/trauma, radiating nerve symptoms, calf swelling/warmth, unapproved post-op) sets `red_flag_override = true` in server code and suppresses all exercise drills.
- [ ] Red-flagged sessions render the clinician-referral stop card in place of exercises and restrict care actions to clinician referral/booking.
- [ ] Safe intakes create an anonymous unguessable session ID and persist intake data in the database.
- [ ] Automated HTTP API seam tests pass using fake injected `ExternalAdapters` with zero live network or GPU calls.
