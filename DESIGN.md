---
name: RehabBridge
description: Daylight Swiss civic departure-board movement screening and Digital Goniometer system.
colors:
  board-bg: "#F7F8FA"
  plate-bg: "#FFFFFF"
  tray-bg: "#ECEFF4"
  stage-bg: "#F9FAFC"
  ink-primary: "#101418"
  ink-muted: "#4B5563"
  ink-tray-muted: "#374151"
  rule-strong: "#101418"
  rule-hairline: "#D5DBE3"
  grid-line: "#E5E9F0"
  floor-line: "#9AA5B4"
  scrollbar-thumb: "#9CA3AF"
  status-safe: "#116149"
  status-safe-tint: "#E6F4EF"
  status-active: "#1E5099"
  status-active-hover: "#163D76"
  status-active-tint: "#EAF0F9"
  status-drift: "#B45309"
  status-drift-ink: "#92400E"
  status-drift-tint: "#FEF3C7"
  status-stop: "#C91D1D"
  status-stop-ink: "#991B1B"
  status-stop-tint: "#FDECEC"
typography:
  display:
    fontFamily: "\"Barlow\", system-ui, sans-serif"
    fontSize: "clamp(2.15rem, 4.3vw, 3.6rem)"
    fontWeight: 700
    lineHeight: 1.03
    letterSpacing: "-0.03em"
  stop-headline:
    fontFamily: "\"Barlow\", system-ui, sans-serif"
    fontSize: "1.8rem"
    fontWeight: 700
    lineHeight: 1.25
  section-heading:
    fontFamily: "\"Barlow\", system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    letterSpacing: "-0.02em"
  studio-title:
    fontFamily: "\"Barlow\", system-ui, sans-serif"
    fontSize: "clamp(1.6rem, 2.6vw, 2.2rem)"
    fontWeight: 700
    letterSpacing: "-0.025em"
  card-title:
    fontFamily: "\"Barlow\", system-ui, sans-serif"
    fontSize: "1.22rem"
    fontWeight: 700
    lineHeight: 1.375
  wordmark:
    fontFamily: "\"Barlow\", system-ui, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 700
    letterSpacing: "-0.02em"
  body-lead:
    fontFamily: "\"Atkinson Hyperlegible\", system-ui, sans-serif"
    fontSize: "1.02rem"
    fontWeight: 400
    lineHeight: 1.58
  body:
    fontFamily: "\"Atkinson Hyperlegible\", system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  label-table:
    fontFamily: "\"Atkinson Hyperlegible\", system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    letterSpacing: "0.04em"
  metric-mono:
    fontFamily: "\"Overpass Mono\", ui-monospace, monospace"
    fontSize: "1.08rem"
    fontWeight: 600
    fontFeature: "\"tnum\""
  label-mono:
    fontFamily: "\"Overpass Mono\", ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 600
    fontFeature: "\"tnum\""
rounded:
  xs: "2px"
  sm: "3px"
  md: "4px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  col-gap: "48px"
  header-h: "56px"
  container-max: "1400px"
  drawer-w: "440px"
components:
  button-primary:
    backgroundColor: "{colors.status-active}"
    textColor: "{colors.plate-bg}"
    rounded: "{rounded.sm}"
    padding: "0 20px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.status-active-hover}"
  button-secondary:
    backgroundColor: "{colors.plate-bg}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.sm}"
    padding: "0 16px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.tray-bg}"
  button-danger:
    backgroundColor: "{colors.plate-bg}"
    textColor: "{colors.status-stop-ink}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "40px"
  badge-active:
    backgroundColor: "{colors.status-active-tint}"
    textColor: "{colors.status-active}"
    typography: "{typography.label-mono}"
    rounded: "{rounded.xs}"
    padding: "2px 6px"
  badge-safe:
    backgroundColor: "{colors.status-safe-tint}"
    textColor: "{colors.status-safe}"
    typography: "{typography.label-mono}"
    rounded: "{rounded.xs}"
    padding: "2px 8px"
  badge-drift:
    backgroundColor: "{colors.status-drift-tint}"
    textColor: "{colors.status-drift-ink}"
    typography: "{typography.label-mono}"
    rounded: "{rounded.xs}"
    padding: "2px 8px"
  badge-stop:
    backgroundColor: "{colors.status-stop-tint}"
    textColor: "{colors.status-stop-ink}"
    typography: "{typography.label-mono}"
    rounded: "{rounded.xs}"
    padding: "2px 8px"
  badge-neutral:
    backgroundColor: "{colors.tray-bg}"
    textColor: "{colors.ink-tray-muted}"
    typography: "{typography.label-mono}"
    rounded: "{rounded.xs}"
    padding: "2px 8px"
  input-field:
    backgroundColor: "{colors.plate-bg}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
  checkbox-row:
    backgroundColor: "{colors.plate-bg}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.sm}"
    padding: "10px 14px"
    height: "48px"
  tab-dossier:
    backgroundColor: "{colors.plate-bg}"
    textColor: "{colors.status-active}"
    height: "48px"
  drawer-trace:
    backgroundColor: "{colors.tray-bg}"
    textColor: "{colors.ink-primary}"
    padding: "24px"
    width: "440px"
  stage-goniometer:
    backgroundColor: "{colors.stage-bg}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
---

# Design System: RehabBridge

## Overview

**Creative North Star: "Transit Triage Board"**

RehabBridge frames free smartphone physical rehabilitation and fall-prevention screening as a calm, daylight Swiss civic departure board. Protocols `01` through `04`, live joint angles, uncertainty bands (`±4°`), and deterministic medical stop signals read in two seconds without login walls, dark neon AI dashboards, SaaS marketing cards, or cream-serif wellness clichés.

The built app (`apps/web`) pairs cool-white daylight surfaces (`#F7F8FA`), pure-white active plates (`#FFFFFF`), and recessed platform trays (`#ECEFF4`) with jet-ink rules (`#101418`). A single calm steel blue (`#1E5099`) drives navigation, active controls, and primary actions, while alpine green (`#116149`), ochre (`#B45309` / `#92400E`), and signal red (`#C91D1D` / `#991B1B`) carry strictly clinical status meanings.

Shipped values match the surface brief direction with two minor implementation adjustments: the hero display size landed at `clamp(2.15rem, 4.3vw, 3.6rem)` (down slightly from `clamp(2.4rem, 4.4vw, 3.75rem)` in the brief), and both the Home hero and Examination Studio use Tailwind's 12-column `7/5` split (`58.3% / 41.7%`).

**Key Characteristics:**
- Daylight cool-white triage canvas ruled by crisp `1.5px` jet-ink structural borders and `1px` hairlines.
- Continuous 5-stop horizontal station rail (`01 Safety — 02 Video — 03 3D Pose — 04 Review — 05 Care`) inside a sticky `56px` utility header.
- Zero decorative elevation: hierarchy comes from tonal plate shifts, border weights, and typographic contrast.
- Honest clinical presentation: `Synthetic demo` labels, `±4°` optical uncertainty bands, and tabular monospace measurements everywhere.
- Built-in older-adult legibility via `Atkinson Hyperlegible`, persistent `A+ Text` root scaling (`16px` to `18.5px`), and 5-language switching (`EN`, `ES`, `FR`, `HI`, `AR`).

## Colors

Cool civic neutrals occupy ~90% of the viewport; four high-contrast semantic hues appear strictly to communicate active state, alignment, drift, or medical stop.

### Neutral
- **Board Background (`--board-bg`)** (#F7F8FA): Page canvas for `html`, `body`, sticky `BoardHeader`, and main route shells.
- **Plate Background (`--plate-bg`)** (#FFFFFF): Active plates, form inputs, secondary buttons, hovered table rows, citation cards, goniometer header/footer strips, chart plot surface, active dossier tab, and SVG joint markers.
- **Tray Background (`--tray-bg`)** (#ECEFF4): Recessed secondary surfaces (`PipelineTraceDrawer`, privacy notice box, `Synthetic demo` and `PLANNED` badges, care-mode segmented track, scrollbar track).
- **Stage Background** (#F9FAFC, literal in `GoniometerCanvas.tsx`): Slightly cooler backdrop behind the 28px calibration grid inside the SVG goniometer frame.
- **Ink Primary (`--ink-primary`)** (#101418): Headings, primary copy, wordmark, tabular metrics, and neutral SVG skeleton bones.
- **Ink Muted (`--ink-muted`)** (#4B5563): Supporting copy, protocol setup metadata, inactive nav items, chart axis ticks, and table headers.
- **Ink Tray Muted (`--ink-tray-muted`)** (#374151): Higher-contrast slate used on `#ECEFF4` tray surfaces (`PLANNED` chip, calibration bar, privacy notice).
- **Rule Strong (`--rule-strong`)** (#101418): Structural `1.5px` dividers under header, protocol header, intake/reference splits, drawer edge, goniometer frame, and stop cards.
- **Rule Hairline (`--rule-hairline`)** (#D5DBE3): Subtle `1px` row dividers, card borders, slider tracks, and inactive rail connectors.
- **Grid Line** (#E5E9F0, literal in SVG components): 28px background calibration grid in `GoniometerCanvas` and horizontal ticks in `AngleTraceChart`.
- **Floor Line** (#9AA5B4, literal in `GoniometerCanvas.tsx`): Ground-plane horizontal reference rule at `y=288`.
- **Scrollbar Thumb** (#9CA3AF, literal in `globals.css`): Thin scrollbar thumb over `--tray-bg`.

### Primary (Active & Controls)
- **Status Active (`--status-active`)** (#1E5099): Primary CTAs, active rail station, active tab underline, active layer toggle, focus ring, text caret, hyperlinks, left-limb chart curve, and plumb line.
- **Status Active Hover (`--status-active-hover`)** (#163D76): Hover fill for primary steel-blue buttons.
- **Status Active Tint (`--status-active-tint`)** (#EAF0F9): Soft fill for active station pills, `LIVE DEMO` (Protocol 01), `A+ Text` active toggle, active layer toggles, and `::selection`.

### Secondary (Cleared / Safe)
- **Status Safe (`--status-safe`)** (#116149): Cleared checks, past rail stations, aligned goniometer sector/bones (`Δ` below drift threshold), target ROM dashed arc, drill dosage lines, and GPU cost receipt.
- **Status Safe Tint (`--status-safe-tint`)** (#E6F4EF): `CLEARED` / `ALIGNED` / Protocol 02 badge fills and target ROM band inside `AngleTraceChart`.

### Tertiary (Drift & Caution)
- **Status Drift (`--status-drift`)** (#B45309): Border and stroke accent for asymmetry drift, right-limb chart curve, dashed event markers, and room/fall-risk hazard cards.
- **Status Drift Ink (`--status-drift-ink`)** (#92400E): Darker ochre ink ensuring legible contrast on `#FEF3C7` and white (`DRIFT`, `CAUTION`, right knee readout, hazard recommendation copy).
- **Status Drift Tint (`--status-drift-tint`)** (#FEF3C7): Fill for `CAUTION` / `DRIFT` badges, flagged-moment jump buttons, and environment hazard cards.

### Stop (Deterministic Red Flag)
- **Status Stop (`--status-stop`)** (#C91D1D): Structural border/accent for halted sessions, triggered red-flag checkbox borders, `pain >= 7` slider thumb, chart stop markers, and delete-button outline.
- **Status Stop Ink (`--status-stop-ink`)** (#991B1B): Deep crimson text inside stop alerts, `STOP` / `SAFETY STOP` badges, `7+` pain indicator, and destructive purge button.
- **Status Stop Tint (`--status-stop-tint`)** (#FDECEC): Background fill for red-flag alerts, halted studio banner, and stopped station rail chip.

SVG translucent overlays (not `:root` vars): `rgba(17, 97, 73, 0.14)` aligned goniometer sector, `rgba(180, 83, 9, 0.14)` drift goniometer sector, `rgba(201, 29, 29, 0.28)` stop-card inner divider, and `rgba(16, 20, 24, 0.28)` drawer backdrop scrim.

### Named Rules
**The Signal Red Exclusivity Rule.** Reserve signal red (`#C91D1D` / `#991B1B` / `#FDECEC`) solely for deterministic medical red-flag stops, pain ratings at or above `7/10`, destructive data deletion, and stop markers on the angle chart; never use red for ordinary accents or marketing emphasis.

## Typography

Fonts load via `next/font/google` in `apps/web/src/app/layout.tsx` with `display: "swap"` and expose CSS variables on `<html>`: `--font-display` (`Barlow`, 500/600/700), `--font-body` (`Atkinson Hyperlegible`, 400/700), and `--font-mono` (`Overpass Mono`, 400/500/600). All headings apply `text-wrap: balance`; key narrative paragraphs apply `text-wrap: pretty`.

- **Display** (Barlow 700, `clamp(2.15rem, 4.3vw, 3.6rem)`, `line-height: 1.03`, `-0.03em`, `max-width: 16ch`): Home viewport H1.
- **Stop Headline** (Barlow 700, `1.8rem`, `line-height: 1.25`): Halted safety-stop card headline in `SessionStudio`.
- **Section Heading** (Barlow 700, `1.75rem`, `-0.02em`): `15-second safety check` and `Reference cases` H2 titles.
- **Studio Title** (Barlow 700, `clamp(1.6rem, 2.6vw, 2.2rem)`, `-0.025em`): Examination Studio case H1.
- **Card / Panel Title** (Barlow 700, `1.22rem`–`1.32rem`, `line-height: 1.375`): Reference case titles, assessment headline (`1.32rem`), and drawer/tab headings (`1.2rem`–`1.25rem`).
- **Wordmark** (Barlow 700, `1.15rem`, `-0.02em`): `RehabBridge` header brand link.
- **Body Lead** (Atkinson Hyperlegible 400, `1.02rem`, `line-height: 1.58`, `max-width: 52ch`): Hero lead copy.
- **Body** (Atkinson Hyperlegible 400/700, `0.88rem`–`1rem`, `line-height: 1.55`–`1.6`): Clinical summaries, intake labels, citations, and footer text.
- **Table & Section Label** (Atkinson Hyperlegible 600, `0.75rem`–`0.82rem`, uppercase, `0.04em`): Protocol table header (`BAY`, `MOVEMENT PROTOCOL`, `ACTION`) and dossier sub-list labels.
- **Metric Mono** (Overpass Mono 600, `0.85rem`–`1.08rem`, `tabular-nums`): Knee readout tiles, headline metrics, and SVG angle callout (`13px` SVG text).
- **Label Mono** (Overpass Mono 400/600, `0.75rem`–`0.78rem`, `tabular-nums`): Bay codes, station rail numbers, badges, chart ticks (`10.5px` SVG text), timestamps, and trace metadata. Note: `PipelineTraceDrawer.tsx` currently renders the Tavily domain string at `0.72rem` (minor drift below the `0.75rem` floor).

Root scaling: `html` defaults to `16px`; `html[data-large-text="true"]` shifts root font size to `18.5px` (~15.6% larger) across all `rem`-based typography.

### Named Rules
**The Tabular Figures Rule.** Render every bay code (`01`–`04`), station counter (`01/05`), joint angle (`94.2° ±4°`), timestamp (`10.6s`), confidence score, and cloud trace receipt in Overpass Mono with `font-variant-numeric: tabular-nums` so numbers never jitter during playback scrubbing.

## Spacing & Layout

- **Container:** Centered `max-w-[1400px]` shell with responsive horizontal padding (`12px` mobile / `24px` `sm` / `32px` `lg` in header; `16px` mobile / `24px` `sm` / `32px` `lg` in main and footer).
- **Sticky Utility Header:** Fixed `56px` height (`h-14`), `1.5px` bottom rule (`--rule-strong`), `z-30`. Below `1024px` (`lg`), the 5-stop station rail collapses to a compact `01/05` pill (showing station label at `sm`+).
- **Asymmetric 12-Column Grid:** Hero, intake/cases, and Examination Studio all align to a `12`-column CSS grid at `lg` (`1024px`) using a `7/5` split (`58.3%` primary left / `41.7%` inspection right).
- **Spacing Rhythm:** Built from tight operational increments (`2px`, `4px`, `6px`, `8px`, `10px`, `12px`, `16px`, `20px`, `24px`, `28px`, `32px`, `48px`, `56px`, `64px`). Hero and intake grids open with `48px` (`lg:gap-12`) column gaps; intake starts with a `1.5px` top rule and `48px` (`pt-12`) top padding.
- **Responsive Mobile Hero:** Mobile hides the bottom-of-goniometer CTA pair and duplicates `Inspect Case A` / `Safety check` directly below the hero lead paragraph for above-the-fold reach.
- **Slide-Over Drawer:** `PipelineTraceDrawer` anchors right at `max-w-[440px]`, `100%` viewport height, `24px` padding, `overflow-y-auto`, with a dim backdrop button occupying remaining width.

## Elevation & Depth

RehabBridge is a flat, print-calibrated board with **no ambient card shadows or drop-shadow glassmorphism**.

- **Layer 0 (Board Canvas):** `#F7F8FA` continuous backdrop.
- **Layer 1 (Active Plates):** `#FFFFFF` framed by `1px` (`#D5DBE3`) or `1.5px` (`#101418`) solid borders, plus `#F9FAFC` SVG calibration stage.
- **Layer 2 (Recessed Trays):** `#ECEFF4` for utility inspection (`PipelineTraceDrawer`), privacy banner, neutral status tags, and care-mode switcher track.
- **Layer 3 (Drawer Scrim):** Fixed `z-50` overlay backed by `rgba(16, 20, 24, 0.28)`.

### Shadow Vocabulary
- **Range Slider Thumb** (`0 1px 2px rgba(16, 20, 24, 0.28)`): Applied solely to `input[type="range"].board-range` thumbs (`18px × 18px`, `2px` white border) so the scrub handle separates crisply over `#D5DBE3` tracks.

### Named Rules
**The Flat Hairline Rule.** Separate board regions with `1.5px` jet-ink structural rules (`#101418`), `1px` hairlines (`#D5DBE3`), and tonal shifts between board (`#F7F8FA`), plate (`#FFFFFF`), and tray (`#ECEFF4`); reserve `box-shadow` strictly for the draggable range-slider thumb (`0 1px 2px rgba(16, 20, 24, 0.28)`).

## Shapes

Architectural, tight radii reinforce the clinical transit-instrument feel:
- **Micro (`2px`):** Status badges (`LIVE DEMO`, `PLANNED`, `STOP`, `CAUTION`, `CLEARED`, `Synthetic demo`, `DRIFT`/`ALIGNED`), segmented active option pill, range track, and range thumb.
- **Standard (`3px`):** Primary/secondary/danger buttons, wordmark emblem box, station rail chips, inputs/textarea, red-flag checkbox rows, alert banners, citation cards, hazard cards, trace cards, angle chart frame, drawer close button, and SVG callout tag.
- **Instrument Frame (`4px`):** Outer `GoniometerCanvas` container and `SessionStudio` safety-stop card/banner.
- **Geometric Vectors:** `lucide-react` stroke icons (`1.75` or `2` stroke width, never emoji or filled blobs), `4.5px`-radius white SVG landmark rings, and dashed target ROM arcs (`stroke-dasharray: 5 4` / `4 4`).

## Components

### Header & Station Rail (`BoardHeader`)
Sticky `56px` daylight bar with `1.5px` `#101418` bottom border. Holds the `28px` bordered `Activity` emblem + `RehabBridge` wordmark, 5-stop station rail (`01 Safety` to `05 Care`) with `20px × 1.5px` connector lines (steel blue when passed/active, hairline when future), optional `Pipeline Trace` toggle (inverts to `#1E5099` fill / `#FFFFFF` ink when open), `A+ Text` toggle, and `EN/ES/FR/HI/AR` native `<select>`.

### Buttons
Flat, high-contrast rectangular controls (`3px` radius, bold Atkinson Hyperlegible, `150ms` color transition).
- **Primary (`button-primary`):** Steel blue `#1E5099` fill, `#FFFFFF` text, `48px` min-height (`Play`/`Pause` uses `44px` min-height, `96px` min-width), `#163D76` hover, `opacity: 0.45` disabled.
- **Secondary (`button-secondary`):** Pure white `#FFFFFF`, `1.5px` `#101418` border, `#101418` text, `#ECEFF4` hover.
- **Danger (`button-danger`):** Pure white `#FFFFFF`, `1px` `#C91D1D` border, `#991B1B` text, `40px` min-height, disabled (`opacity: 0.5`) on read-only reference cases.

### Status Badges & Chips
Compact tabular-mono tags (`2px` radius, `12px` / `0.75rem`, weight 600, `2px 6px` or `2px 8px` padding): `active` (`#EAF0F9`/`#1E5099`), `safe` (`#E6F4EF`/`#116149`), `drift` (`#FEF3C7`/`#92400E`), `stop` (`#FDECEC`/`#991B1B`), and `neutral` (`#ECEFF4`/`#374151`). Framed variants add a `1px` matching semantic border (`GoniometerCanvas` delta pill, `SessionStudio` header status).

### Protocol Timetable Rows (`HomeBoard`)
4-row departure board (`01`–`04`) separated by `1px` `#D5DBE3` hairlines beneath a `1.5px` `#101418` header row. Left monospace bay number, center Barlow protocol name + setup cue + status badge, right steel-blue action link (`ArrowRight`, `44px` min-height). Row hover shifts background to `#FFFFFF`. Rows `03` and `04` are currently `PLANNED` anchors to `#intake`.

### Form Controls (Safety Intake)
Checkbox rows sit inside `48px`-min-height `#FFFFFF` plates (`3px` radius, `1px` `#D5DBE3` border flipping to `#C91D1D` when checked, `20px` `#C91D1D` native checkbox accent, `#ECEFF4` hover). Pain range slider uses custom `.board-range` styling (`4px` track, `18px` square-rounded thumb turning `#C91D1D` at `>= 7`). Optional textarea uses `#FFFFFF`, `#D5DBE3` border, `3px` radius, `8px 12px` padding. Consent checkbox uses `#1E5099` accent.

### Digital Goniometer (`GoniometerCanvas`)
Signature measurement frame (`4px` radius, `1px` `#101418` border): crisp HTML top bar (`Synthetic demo` pill + `Δ X.X° DRIFT/ALIGNED` pill), `520×330` SVG stage on `#F9FAFC` with `28px` `#E5E9F0` grid, floor plane line, dashed `#116149` target ROM arc (`r=66`), translucent angle sector with tick marks (`r=48`), confidence-scaled skeleton strokes (`1.5px`–`3.2px`), leader-line callout (`124×30` white box reading `94.2° ±4°`), and HTML bottom calibration bar (`Floor plane · 3D projection` and `Conf X.XX · ±X°`).

### Joint Angle Trace Chart (`AngleTraceChart`)
Interactive `680×190` click-to-seek SVG chart on `#FFFFFF` (`170px` rendered height, `3px` radius, `#D5DBE3` border). Features `#E6F4EF` target ROM band, `#E5E9F0` horizontal grid, `#1E5099` left-limb path, `#B45309` right-limb path, dashed vertical event markers (`#B45309` or `#C91D1D`), and `#101418` vertical playhead cursor with `3.5px` top dot.

### Dossier Tabs & Pipeline Trace Drawer (`SessionStudio`, `PipelineTraceDrawer`)
Dossier switches between `Summary`, `Evidence`, and `Care Plan` across a 3-column `48px` tab bar (`1.5px` `#101418` base rule, `2px` active `#1E5099` bottom indicator, `#FFFFFF` active plate). `Care Plan` currently holds a `Demo Workspace` / `My OAuth` segmented toggle and three non-interactive `Coming soon` action rows. `PipelineTraceDrawer` slides over on `#ECEFF4` with `1.5px` `#101418` left rule and five monospace telemetry sections.

## States & Accessibility

- **Focus:** Global `:focus-visible` renders a `2px solid #1E5099` outline with `2px` offset. Selection highlights use `#EAF0F9` / `#101418`; input carets use `#1E5099`.
- **Interactive States:** Rows hover to `#FFFFFF`; secondary buttons and checkbox rows hover to `#ECEFF4`; primary buttons darken to `#163D76`; disabled primary/danger controls drop opacity (`0.45` / `0.5`) with `cursor: not-allowed`.
- **Error / Safety Stop:** Triggering any red-flag checkbox or `pain >= 7` renders a `role="alert"` crimson-bordered stop banner, halts upload/clearance (`Blocked by safety gate`), switches Station `01` to `#FDECEC` / `#991B1B`, and on `/session/case-c-red-flag-stop` replaces the goniometer with a deterministic halt panel.
- **Keyboard & Motion:** Studio supports `Space` (play/pause), `←`/`→` (`0.25s` step), `J`/`K` (flagged-moment jumps), and `Escape` (close drawer). `prefers-reduced-motion: reduce` collapses animations/transitions to `0.01ms` and disables smooth scroll.
- **Multilingual & RTL:** Persistent `A+ Text` scales root font size (`16px` → `18.5px`) in `localStorage`; language selector switches EN/ES/FR/HI/AR. Note (drift): `AccessibilityProvider.tsx` applies `document.documentElement.dir = "rtl"` on interactive change, not on initial `localStorage` hydration (only the summary paragraph in `SessionStudio.tsx` binds `dir` directly).
- **Touch Target Drift (not canonized):** `PRODUCT.md` targets `48px+` touch targets. Primary CTAs, red-flag rows, dossier tabs, and care rows meet `48px`, while header utility controls (`40px`), wordmark link (`44px`), playback/layer/danger buttons (`40px`–`44px`), and the `Back to triage board` link (`36px`) currently ship smaller.

## Do's and Don'ts

### Do:
- **Do** keep the page grounded in daylight neutral tones (`#F7F8FA`, `#FFFFFF`, `#ECEFF4`) with `1.5px` `#101418` structural rules and `1px` `#D5DBE3` hairlines.
- **Do** use `Overpass Mono` with `font-variant-numeric: tabular-nums` for bay codes, angles, timestamps, confidence values, and Pipeline Trace receipts.
- **Do** pair every joint angle readout with its optical uncertainty band (`±4°`) and label unrecorded fixture cases explicitly as `Synthetic demo`.
- **Do** use the darker accessible ink tokens (`#92400E` on `#FEF3C7`, `#991B1B` on `#FDECEC`, `#374151` on `#ECEFF4`) wherever muted or semantic text sits on tinted fills.
- **Do** route new controls through CSS custom properties in `apps/web/src/app/globals.css` rather than duplicating raw hex literals inside component attributes.
- **Do** maintain `2px` `#1E5099` `:focus-visible` outlines, keyboard scrubbing bindings, and `prefers-reduced-motion` overrides on all interactive additions.

### Don't:
- **Don't** introduce dark-mode neon gradients, glowing AI orbs, SaaS marketing bento cards, or cream-serif wellness styling anywhere in RehabBridge.
- **Don't** use signal red (`#C91D1D` / `#991B1B` / `#FDECEC`) outside deterministic medical stops, `pain >= 7` alerts, destructive data purge, or chart stop markers.
- **Don't** add ambient `box-shadow` drop shadows to plates, rows, badges, or drawers; keep shadow strictly on the `input[type="range"].board-range` thumb.
- **Don't** render body or status text smaller than `0.75rem` (`12px`) or drop interactive control targets below `44px` on new components (aim for `48px` to match `PRODUCT.md`).
- **Don't** invent fake clinical precision, live Nebius telemetry badges, or real-patient endorsements on synthetic demo fixtures.
- **Don't** put decorative kickers or eyebrows above page headlines; reserve uppercase `0.75rem–0.82rem` labels strictly for data table headers and section sub-lists.
