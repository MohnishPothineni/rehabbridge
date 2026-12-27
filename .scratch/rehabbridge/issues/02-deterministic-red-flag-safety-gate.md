# 02: Deterministic Red-Flag Safety Gate & Intake Screening Flow

**What to build:** Add the mandatory 15-second red-flag screening check and 24-hour auto-delete consent prompt on Home before upload/screening. Enforce a deterministic code-level safety gate inside the orchestrator (never left solely to model prompting) that detects acute pop/trauma, radiating nerve symptoms, sudden calf swelling/warmth, pain >= 7/10, or unapproved post-op status, suppresses all exercise drills, displays the muted-crimson clinician-referral stop view, and locks down the FastAPI HTTP seam test harness using injected external adapters.

**Blocked by:** 01: Repo Scaffold, Apache-2.0 License & Pre-Analyzed Case API + Home/Studio Shell

**Status:** done

- [x] Submitting intake without explicit 24-hour auto-delete consent is rejected with a clear validation error.
- [x] Each red-flag trigger (`pain_score >= 7`, acute pop/trauma, radiating nerve symptoms, calf swelling/warmth, unapproved post-op) sets `red_flag_override = true` in server code and suppresses all exercise drills.
- [x] Red-flagged sessions render the clinician-referral stop card in place of exercises and restrict care actions to clinician referral/booking.
- [x] Safe intakes create an anonymous unguessable session ID and persist intake data in the database.
- [x] Automated HTTP API seam tests pass using fake injected `ExternalAdapters` with zero live network or GPU calls.

## Comments

- Added `apps/api/adapters.py` (`ExternalAdapters` port), `apps/api/safety_gate.py` (`evaluate_red_flags` + `enforce_post_ai_safety` + dossier builders), `apps/api/db.py` (SQLite `SessionStore`), `create_app()` + `POST /api/sessions` in `apps/api/main.py`, and `apps/api/tests/test_safety_gate_and_sessions.py`.
- Wired `HomeBoard.tsx` intake form to real `POST /api/sessions` with protocol selector and explicit consent validation; added clinician-referral-only actions on red-flag stop view and cleared `02 Video` panel on awaiting-upload sessions in `SessionStudio.tsx`; fixed RTL `dir` hydration on reload in `AccessibilityProvider.tsx`.
- Verified: `pytest -v` 14/14 pass (`1.41s`); `next build` exits 0; live smoke checks verified `422` missing consent, `201` red-flag stop + SSR render (`drills=0`), and `201` cleared session + SSR render.
