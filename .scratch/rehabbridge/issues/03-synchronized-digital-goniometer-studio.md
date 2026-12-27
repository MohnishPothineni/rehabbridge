# 03: Synchronized Digital Goniometer Player, Event Timeline & Angle Trace

**What to build:** Build the full Examination Studio interactive media experience: a crisp browser-rendered SVG Digital Goniometer overlaid onto `<video>` and synchronized to playback time (protractor arc, threshold color transition from healthy to caution, tabular-mono degree readout with honest `±4°` optical estimate), clickable deviation markers along an event timeline, a playhead-synced angle chart, layer toggles, EN/ES/FR/HI/AR language selector, persistent `A+ Text` large-text mode, keyboard scrubbing (`Space`, Left/Right arrows, `J/K`), and the collapsible `[ Pipeline Trace ]` drawer (closed by default).

**Blocked by:** 01: Repo Scaffold, Apache-2.0 License & Pre-Analyzed Case API + Home/Studio Shell

**Status:** ready-for-agent

- [ ] Playing or scrubbing video updates the SVG goniometer arc, degree pill, and angle-chart playhead cursor smoothly in sync.
- [ ] Clicking a flagged deviation marker jumps playback directly to that timestamp.
- [ ] Layer toggles (`Goniometer`, `Landmarks`, `Ref Band`) turn overlays on/off without interrupting playback.
- [ ] Persistent `A+ Text` toggle enlarges readable body copy across reloads, and keyboard shortcuts (`Space`, arrows, `J/K`, `Escape`) operate reliably.
- [ ] `[ Pipeline Trace ]` drawer starts closed and opens on click to reveal storage, GPU job, Token Factory, Tavily, and Composio receipts.
