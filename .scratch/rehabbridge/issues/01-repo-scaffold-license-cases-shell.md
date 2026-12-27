# 01: Repo Scaffold, Apache-2.0 License & Pre-Analyzed Case API + Home/Studio Shell

**What to build:** Establish the runnable monorepo skeleton (web frontend, Python API orchestrator, GPU worker placeholder), confirm the root Apache-2.0 LICENSE and plain-English README baseline, serve a pre-analyzed knee-flexion reference case over the reference-case list/detail API endpoints, and render the initial Home/Intake and Examination Studio shell using that real API data and the Impeccable visual direction locked in Step 5.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Root Apache-2.0 LICENSE is intact and README explains the three-part architecture and local run commands.
- [x] Web frontend and API orchestrator start cleanly locally with zero external cloud keys required.
- [x] Reference-case list and detail endpoints return a complete pre-analyzed `knee_mini_squat` dossier (telemetry, clinical assessment, citations, and trace metadata).
- [x] Home renders the reference case entry card and navigates cleanly to the Examination Studio route showing real fetched telemetry and clinical summary.
- [x] No banned AI-slop aesthetics appear in the shell markup or styles.

## Comments

- Locked Impeccable v4.13.21 **Transit Triage Board** visual world (`seed:485ed1e1a7e99505`, `buildPath: code`) documented in `DESIGN.md` and `.impeccable/design.json`.
- `apps/api`: FastAPI reference-case API serving 3 clearly labeled synthetic demo cases (`case-a-knee-valgus`, `case-b-shoulder-abduction`, `case-c-red-flag-stop`); `pytest` 5/5 pass.
- `apps/web`: Next.js 15.5.31 App Router + Tailwind CSS 4 + TypeScript; `next build` exits 0; `impeccable detect --json` cleared primary warnings.
- Independent Impeccable Finish Reviewer Verdict Pass scored 9/9 round-1 fixes `resolved`, and the newly spotted Case B overhead wrist clip was fixed (`viewBox` top margin padded to `-52`) and visually verified in `studio-b-fixed.png`.
