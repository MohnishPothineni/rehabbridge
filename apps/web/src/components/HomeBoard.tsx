"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertOctagon,
  ArrowRight,
  ArrowUpRight,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { useAccessibility } from "./AccessibilityProvider";
import { BoardHeader } from "./BoardHeader";
import { GoniometerCanvas } from "./GoniometerCanvas";
import { useVoicePageTools } from "./VoiceAssistantProvider";
import { createSession } from "@/lib/api";
import { getLocalizedProtocolGuide } from "@/lib/exercise-guides";
import { getUiStrings } from "@/lib/i18n";
import type {
  ProtocolId,
  ReferenceCaseSummary,
  SessionDetail,
  VoicePageContext,
  VoiceToolCall,
} from "@/lib/types";

interface HomeBoardProps {
  cases: ReferenceCaseSummary[];
  heroCase: SessionDetail;
  dataSource: "api" | "bundled_fallback";
}

const PROTOCOLS = [
  {
    code: "01",
    id: "knee_mini_squat",
    name: "Knee Flexion & Mini-Squat",
    setup: "Front-diagonal 30–45° ·",
    duration: "15–30s",
    status: "LIVE DEMO",
    tone: "active" as const,
    href: "/session/case-a-knee-valgus",
    action: "Open Case A",
  },
  {
    code: "02",
    id: "shoulder_abduction",
    name: "Overhead Shoulder Abduction",
    setup: "Front view · waist-up ·",
    duration: "15–30s",
    status: "LIVE DEMO",
    tone: "safe" as const,
    href: "/session/case-b-shoulder-abduction",
    action: "Open Case B",
  },
  {
    code: "03",
    id: "sit_to_stand_5x",
    name: "5x Sit-to-Stand Fall-Risk Screen",
    setup: "Side view · chair visible ·",
    duration: "20–30s",
    status: "READY",
    tone: "safe" as const,
    href: "#intake",
    action: "Start screen",
  },
  {
    code: "04",
    id: "balance_hold",
    name: "Single-Leg / Tandem Balance",
    setup: "Front full-body · near wall ·",
    duration: "20–30s",
    status: "READY",
    tone: "safe" as const,
    href: "#intake",
    action: "Start screen",
  },
];

export function HomeBoard({ cases, heroCase, dataSource }: HomeBoardProps) {
  const router = useRouter();
  const { language } = useAccessibility();
  const t = getUiStrings(language);

  // Default preview cursor right at peak squat rep (10.6s) showing Δ 18.6°
  const frames = heroCase.telemetry.frames;
  const peakIndex = Math.max(
    0,
    frames.findIndex((f) => f.t >= 10.6),
  );
  const [frameIdx, setFrameIdx] = useState(peakIndex);
  const [heroViewMode, setHeroViewMode] = useState<"2d" | "3d">("3d");
  const currentFrame = frames[frameIdx] ?? frames[0] ?? null;

  // Deterministic 15-second red-flag screening intake backed by POST /api/sessions
  const [protocolId, setProtocolId] = useState<ProtocolId>("knee_mini_squat");
  const [ageBand, setAgeBand] = useState<"18-34" | "35-49" | "50-64" | "65+">("50-64");
  const [acutePop, setAcutePop] = useState(false);
  const [nerveSymptoms, setNerveSymptoms] = useState(false);
  const [calfSwelling, setCalfSwelling] = useState(false);
  const [postOp, setPostOp] = useState(false);
  const [dizzinessOrChestPain, setDizzinessOrChestPain] = useState(false);
  const [painScore, setPainScore] = useState(3);
  const [consent, setConsent] = useState(false);
  const [intakeNote, setIntakeNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const intakeRef = useRef({
    protocolId,
    ageBand,
    acutePop,
    nerveSymptoms,
    calfSwelling,
    postOp,
    dizzinessOrChestPain,
    painScore,
    consent,
    intakeNote,
    language,
  });
  intakeRef.current = {
    protocolId,
    ageBand,
    acutePop,
    nerveSymptoms,
    calfSwelling,
    postOp,
    dizzinessOrChestPain,
    painScore,
    consent,
    intakeNote,
    language,
  };

  const triggeredFlags: string[] = [];
  if (acutePop) triggeredFlags.push(t.home.flagPop);
  if (nerveSymptoms) triggeredFlags.push(t.home.flagNerve);
  if (calfSwelling) triggeredFlags.push(t.home.flagCalf);
  if (postOp) triggeredFlags.push(t.home.flagPostOp);
  if (dizzinessOrChestPain) triggeredFlags.push(t.home.flagDizziness);
  if (painScore >= 7) triggeredFlags.push(`${t.home.painLevel}: ${painScore}/10 (>= 7)`);
  const isStopped = triggeredFlags.length > 0;

  const submitIntake = async () => {
    const cur = intakeRef.current;
    setSubmitError(null);
    setSubmitting(true);
    try {
      const created = await createSession({
        protocol_id: cur.protocolId,
        language: cur.language,
        age_band: cur.ageBand,
        pain_score: cur.painScore,
        acute_trauma_or_pop: cur.acutePop,
        radiating_nerve_symptoms: cur.nerveSymptoms,
        calf_swelling_or_warmth: cur.calfSwelling,
        unapproved_post_op: cur.postOp,
        dizziness_or_chest_pain: cur.dizzinessOrChestPain,
        patient_note: cur.intakeNote.trim(),
        consent_24h_delete: cur.consent,
      });
      router.push(`/session/${created.id}`);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Unable to reach the screening API. Confirm the FastAPI server is running on port 8000.",
      );
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await submitIntake();
  };

  const voiceContext = useMemo<VoicePageContext>(
    () => ({
      route: "home",
      protocol_id: protocolId,
      safety_status: isStopped ? "stop" : "cleared",
      red_flag_override: isStopped,
      language,
    }),
    [isStopped, language, protocolId],
  );

  useVoicePageTools(voiceContext, async (tool: VoiceToolCall) => {
    const args = tool.arguments;
    if (tool.name === "select_protocol") {
      const next = String(args.protocol_id ?? "") as ProtocolId;
      if (
        next === "knee_mini_squat" ||
        next === "shoulder_abduction" ||
        next === "sit_to_stand_5x" ||
        next === "balance_hold"
      ) {
        intakeRef.current.protocolId = next;
        setProtocolId(next);
      }
    } else if (tool.name === "set_age_band") {
      const band = String(args.age_band ?? "") as "18-34" | "35-49" | "50-64" | "65+";
      if (band === "18-34" || band === "35-49" || band === "50-64" || band === "65+") {
        intakeRef.current.ageBand = band;
        setAgeBand(band);
      }
    } else if (tool.name === "set_pain_score") {
      const score = Math.max(0, Math.min(10, Number(args.score ?? 0)));
      intakeRef.current.painScore = score;
      setPainScore(score);
      setSubmitError(null);
    } else if (tool.name === "set_red_flag") {
      const flag = String(args.flag ?? "");
      const val = Boolean(args.value);
      setSubmitError(null);
      if (flag === "acute_trauma_or_pop") {
        intakeRef.current.acutePop = val;
        setAcutePop(val);
      } else if (flag === "radiating_nerve_symptoms") {
        intakeRef.current.nerveSymptoms = val;
        setNerveSymptoms(val);
      } else if (flag === "calf_swelling_or_warmth") {
        intakeRef.current.calfSwelling = val;
        setCalfSwelling(val);
      } else if (flag === "unapproved_post_op") {
        intakeRef.current.postOp = val;
        setPostOp(val);
      } else if (flag === "dizziness_or_chest_pain") {
        intakeRef.current.dizzinessOrChestPain = val;
        setDizzinessOrChestPain(val);
      }
    } else if (tool.name === "set_patient_note") {
      const note = String(args.note ?? "");
      intakeRef.current.intakeNote = note;
      setIntakeNote(note);
    } else if (tool.name === "set_consent_24h") {
      const accepted = Boolean(args.accepted);
      intakeRef.current.consent = accepted;
      setConsent(accepted);
      setSubmitError(null);
    } else if (tool.name === "submit_safety_check") {
      await submitIntake();
    } else if (tool.name === "read_aloud") {
      const scope = String(args.scope ?? "page_summary");
      const guide = getLocalizedProtocolGuide(intakeRef.current.protocolId, intakeRef.current.language);
      if (scope === "protocol_guide") {
        return `${guide.plainLabel}. ${guide.repsAndPace}. ${guide.steps.join(" ")} ${guide.cameraSetup} ${guide.stopIf}`;
      }
      if (scope === "red_flags") {
        return `${t.home.stopHeadline} ${t.home.stopEmergency}`;
      }
      return `${t.home.heroTitle} ${t.home.heroLead} Current protocol: ${guide.plainLabel}. Pain level: ${intakeRef.current.painScore} out of 10.`;
    }
  });

  return (
    <div className="min-h-screen bg-[var(--board-bg)] text-[var(--ink-primary)]">
      <BoardHeader activeStation={1} stopTriggered={isStopped} />

      <main className="mx-auto max-w-[1400px] px-4 pb-16 sm:px-6 lg:px-8">
        {/* Viewport 1: Civic timetable hero + live calibrated goniometer bay */}
        <section className="grid gap-7 pb-12 pt-6 lg:grid-cols-12 lg:items-start lg:gap-12 lg:pb-14 lg:pt-11">
          <div className="lg:col-span-7">
            <h1 className="font-display max-w-[16ch] text-[clamp(2.15rem,4.3vw,3.6rem)] font-bold leading-[1.03] tracking-[-0.03em] text-[var(--ink-primary)]">
              {t.home.heroTitle}
            </h1>
            <p className="mt-4 max-w-[52ch] text-[1.02rem] leading-[1.58] text-[var(--ink-muted)] [text-wrap:pretty]">
              {t.home.heroLead}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3 lg:hidden">
              <Link
                href="/session/case-a-knee-valgus"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap rounded-[3px] bg-[var(--status-active)] px-4 text-[0.92rem] font-bold text-white no-underline transition-colors duration-150 hover:bg-[var(--status-active-hover)]"
              >
                <span>{t.home.inspectCaseA}</span>
                <ArrowRight className="h-4 w-4" strokeWidth={2} />
              </Link>
              <a
                href="#intake"
                className="inline-flex min-h-[46px] items-center justify-center whitespace-nowrap rounded-[3px] border bg-[var(--plate-bg)] px-4 text-[0.9rem] font-bold text-[var(--ink-primary)] no-underline"
                style={{ borderColor: "var(--rule-strong)" }}
              >
                {t.home.safetyCheckCta}
              </a>
            </div>

            {/* 4-row Swiss departure-board protocol timetable */}
            <div className="mt-7 lg:mt-8">
              <p
                data-testid="protocol-pick-one-note"
                className="mb-2.5 text-[0.86rem] font-semibold text-[var(--ink-primary)]"
              >
                {t.home.pickOneHint}
              </p>
              <div
                className="grid grid-cols-12 border-b-[1.5px] pb-2 text-[0.75rem] font-semibold uppercase tracking-[0.04em] text-[var(--ink-muted)]"
                style={{ borderColor: "var(--rule-strong)" }}
              >
                <span className="col-span-2 font-mono-tabular sm:col-span-1">{t.home.colBay}</span>
                <span className="col-span-6 sm:col-span-7">{t.home.colProtocol}</span>
                <span className="col-span-4 text-right">{t.home.colAction}</span>
              </div>
              <ul>
                {PROTOCOLS.map((proto) => {
                  const localizedGuide = getLocalizedProtocolGuide(
                    proto.id as ProtocolId,
                    language,
                  );
                  const actionLabel =
                    proto.action === "Open Case A"
                      ? t.home.openCaseA
                      : proto.action === "Open Case B"
                        ? t.home.openCaseB
                        : t.home.startScreen;
                  return (
                  <li
                    key={proto.code}
                    className="grid grid-cols-12 items-center gap-2 border-b py-3.5 transition-colors duration-150 hover:bg-[var(--plate-bg)]"
                    style={{ borderColor: "var(--rule-hairline)" }}
                  >
                    <span className="font-mono-tabular col-span-2 text-[0.88rem] font-semibold text-[var(--ink-primary)] sm:col-span-1">
                      {proto.code}
                    </span>
                    <div className="col-span-6 sm:col-span-7">
                      <div className="font-display text-[1.05rem] font-semibold leading-snug text-[var(--ink-primary)]">
                        {proto.name}
                      </div>
                      <div className="mt-0.5 text-[0.84rem] text-[var(--ink-primary)]">
                        {localizedGuide.plainLabel}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.82rem] text-[var(--ink-muted)]">
                        <span>
                          {proto.setup}{" "}
                          <span className="whitespace-nowrap">{proto.duration}</span>
                        </span>
                        <span
                          className="font-mono-tabular inline-block whitespace-nowrap rounded-[2px] px-1.5 py-0.5 text-[0.75rem] font-semibold"
                          style={{
                            backgroundColor:
                              proto.tone === "active"
                                ? "var(--status-active-tint)"
                                : proto.tone === "safe"
                                  ? "var(--status-safe-tint)"
                                  : "var(--tray-bg)",
                            color:
                              proto.tone === "active"
                                ? "var(--status-active)"
                                : proto.tone === "safe"
                                  ? "var(--status-safe)"
                                  : "var(--ink-tray-muted)",
                          }}
                        >
                          {proto.status}
                        </span>
                      </div>
                    </div>
                    <div className="col-span-4 flex justify-end">
                      <Link
                        href={proto.href}
                        onClick={() => {
                          if (proto.href === "#intake") {
                            setProtocolId(proto.id as ProtocolId);
                          }
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap px-2 text-[0.88rem] font-bold text-[var(--status-active)] no-underline hover:underline"
                      >
                        <span>{actionLabel}</span>
                        <ArrowRight className="h-4 w-4" strokeWidth={2} />
                      </Link>
                    </div>
                  </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {/* Right column: Interactive live calibrated goniometer preview bay */}
          <div className="lg:col-span-5">
            <div className="flex items-baseline justify-between pb-2.5">
              <h2 className="font-display text-[1.05rem] font-bold text-[var(--ink-primary)]">
                {t.home.previewHeading}
              </h2>
              <span className="font-mono-tabular text-[0.78rem] text-[var(--ink-muted)]">
                CASE A · t={(currentFrame?.t ?? 0).toFixed(1)}s
              </span>
            </div>

            <GoniometerCanvas
              protocolId={heroCase.telemetry.protocol_id}
              frame={currentFrame}
              metrics={heroCase.telemetry.metrics}
              estimatedErrorDeg={heroCase.telemetry.quality.estimated_error_deg}
              showGoniometer
              showLandmarks
              showRefBand
              compact
              stageViewMode={heroViewMode}
              mannequinBadgeLabel={t.studio.mannequinBadge}
              mannequinFooterLabel={t.studio.mannequinFooter}
              viewLabels={{
                front: t.guide.viewFront,
                threeQuarter: t.guide.viewThreeQuarter,
                side: t.guide.viewSide,
                dragHint: t.guide.dragToOrbit,
                phoneTag: t.guide.phonePositionTag,
              }}
            />

            <div className="mt-3 flex items-center gap-3">
              <label htmlFor="hero-scrub" className="sr-only">
                Scrub synthetic knee flexion preview
              </label>
              <span className="font-mono-tabular text-[0.75rem] text-[var(--ink-muted)]">0s</span>
              <input
                id="hero-scrub"
                type="range"
                min={0}
                max={Math.max(0, frames.length - 1)}
                value={frameIdx}
                onChange={(e) => setFrameIdx(Number(e.target.value))}
                className="board-range flex-1"
              />
              <span className="font-mono-tabular text-[0.75rem] text-[var(--ink-muted)]">22s</span>
            </div>

            <div
              className="mt-2.5 grid grid-cols-2 rounded-[3px] border bg-[var(--tray-bg)] p-1"
              style={{ borderColor: "var(--rule-hairline)" }}
              role="group"
              aria-label={t.studio.stageViewLabel}
            >
              {(
                [
                  { id: "3d" as const, testId: "hero-mode-3d", label: t.studio.stageMode3d },
                  { id: "2d" as const, testId: "hero-mode-2d", label: t.studio.stageMode2d },
                ] as const
              ).map((item) => {
                const active = heroViewMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={item.testId}
                    aria-pressed={active}
                    onClick={() => setHeroViewMode(item.id)}
                    className="min-h-[44px] cursor-pointer rounded-[2px] text-[0.84rem] font-bold transition-colors duration-150"
                    style={{
                      backgroundColor: active ? "var(--plate-bg)" : "transparent",
                      color: active ? "var(--status-active)" : "var(--ink-muted)",
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <dl
              className="mt-3 grid grid-cols-3 border-y py-3 text-center"
              style={{ borderColor: "var(--rule-hairline)" }}
            >
              <div>
                <dt className="text-[0.75rem] text-[var(--ink-muted)]">{t.home.leftKnee}</dt>
                <dd className="font-mono-tabular mt-0.5 text-[1.08rem] font-semibold text-[var(--ink-primary)]">
                  {(currentFrame?.angles_deg.left_knee ?? 0).toFixed(1)}°
                </dd>
              </div>
              <div className="border-x" style={{ borderColor: "var(--rule-hairline)" }}>
                <dt className="text-[0.75rem] text-[var(--ink-muted)]">{t.home.rightKnee}</dt>
                <dd className="font-mono-tabular mt-0.5 text-[1.08rem] font-semibold text-[var(--status-drift-ink)]">
                  {(currentFrame?.angles_deg.right_knee ?? 0).toFixed(1)}°
                </dd>
              </div>
              <div>
                <dt className="text-[0.75rem] text-[var(--ink-muted)]">{t.home.opticalBand}</dt>
                <dd className="font-mono-tabular mt-0.5 text-[1.08rem] font-semibold text-[var(--ink-primary)]">
                  ±{heroCase.telemetry.quality.estimated_error_deg.toFixed(0)}°
                </dd>
              </div>
            </dl>

            <div className="mt-5 hidden flex-wrap items-center gap-3 lg:flex">
              <Link
                href="/session/case-a-knee-valgus"
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-[3px] bg-[var(--status-active)] px-5 text-[0.95rem] font-bold text-white no-underline transition-colors duration-150 hover:bg-[var(--status-active-hover)]"
              >
                <span>{t.home.inspectCaseA}</span>
                <ArrowRight className="h-4 w-4" strokeWidth={2} />
              </Link>
              <a
                href="#intake"
                className="inline-flex min-h-[48px] items-center justify-center whitespace-nowrap rounded-[3px] border bg-[var(--plate-bg)] px-4 text-[0.92rem] font-bold text-[var(--ink-primary)] no-underline transition-colors duration-150 hover:bg-[var(--tray-bg)]"
                style={{ borderColor: "var(--rule-strong)" }}
              >
                {t.home.safetyCheckCta}
              </a>
            </div>
          </div>
        </section>

        {/* Below fold: Safety intake + 3 pre-analyzed reference cases */}
        <section
          id="intake"
          className="grid gap-12 border-t-[1.5px] pt-12 lg:grid-cols-12"
          style={{ borderColor: "var(--rule-strong)" }}
        >
          <div className="lg:col-span-6">
            <h2 className="font-display text-[1.75rem] font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
              {t.home.intakeHeading}
            </h2>
            <p className="mt-2 max-w-[58ch] text-[0.95rem] leading-[1.55] text-[var(--ink-muted)]">
              {t.home.intakeIntro}
            </p>

            <form onSubmit={handleSubmit} className="mt-6">
              <div className="mb-5 grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="protocol-select" className="block text-[0.88rem] font-bold">
                    {t.home.protocolLabel}
                  </label>
                  <select
                    id="protocol-select"
                    value={protocolId}
                    onChange={(e) => setProtocolId(e.target.value as ProtocolId)}
                    className="mt-1.5 min-h-[48px] w-full rounded-[3px] border bg-[var(--plate-bg)] px-3 py-2 text-[0.92rem] text-[var(--ink-primary)]"
                    style={{ borderColor: "var(--rule-hairline)" }}
                  >
                    {PROTOCOLS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                  <p
                    data-testid="intake-protocol-hint"
                    className="mt-1.5 text-[0.82rem] text-[var(--ink-muted)]"
                  >
                    {getLocalizedProtocolGuide(protocolId, language).plainLabel} ·{" "}
                    {getLocalizedProtocolGuide(protocolId, language).repsAndPace}
                  </p>
                </div>
                <div className="sm:col-span-1">
                  <label htmlFor="age-band-select" className="block text-[0.88rem] font-bold">
                    {t.home.ageBandLabel}
                  </label>
                  <select
                    id="age-band-select"
                    value={ageBand}
                    onChange={(e) =>
                      setAgeBand(e.target.value as "18-34" | "35-49" | "50-64" | "65+")
                    }
                    className="mt-1.5 min-h-[48px] w-full rounded-[3px] border bg-[var(--plate-bg)] px-3 py-2 text-[0.92rem] text-[var(--ink-primary)]"
                    style={{ borderColor: "var(--rule-hairline)" }}
                  >
                    <option value="18-34">18–34</option>
                    <option value="35-49">35–49</option>
                    <option value="50-64">50–64</option>
                    <option value="65+">65+</option>
                  </select>
                  <p className="mt-1.5 text-[0.82rem] text-[var(--ink-muted)]">
                    {t.home.ageBandHint}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    id: "flag-pop",
                    checked: acutePop,
                    onChange: setAcutePop,
                    label: t.home.flagPop,
                  },
                  {
                    id: "flag-nerve",
                    checked: nerveSymptoms,
                    onChange: setNerveSymptoms,
                    label: t.home.flagNerve,
                  },
                  {
                    id: "flag-calf",
                    checked: calfSwelling,
                    onChange: setCalfSwelling,
                    label: t.home.flagCalf,
                  },
                  {
                    id: "flag-postop",
                    checked: postOp,
                    onChange: setPostOp,
                    label: t.home.flagPostOp,
                  },
                  {
                    id: "flag-dizziness",
                    checked: dizzinessOrChestPain,
                    onChange: setDizzinessOrChestPain,
                    label: t.home.flagDizziness,
                  },
                ].map((item) => (
                  <label
                    key={item.id}
                    className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-[3px] border bg-[var(--plate-bg)] px-3.5 py-2.5 text-[0.92rem] transition-colors duration-150 hover:bg-[var(--tray-bg)]"
                    style={{ borderColor: item.checked ? "var(--status-stop)" : "var(--rule-hairline)" }}
                  >
                    <input
                      id={item.id}
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => {
                        item.onChange(e.target.checked);
                        setSubmitError(null);
                      }}
                      className="h-5 w-5 accent-[#C91D1D]"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>

              <div className="mt-5">
                <div className="flex items-center justify-between text-[0.92rem]">
                  <label htmlFor="pain-slider" className="font-bold text-[var(--ink-primary)]">
                    {t.home.painLevel}
                  </label>
                  <span
                    className="font-mono-tabular font-semibold"
                    style={{ color: painScore >= 7 ? "var(--status-stop-ink)" : "var(--ink-primary)" }}
                  >
                    {painScore} / 10
                  </span>
                </div>
                <input
                  id="pain-slider"
                  type="range"
                  min={0}
                  max={10}
                  value={painScore}
                  onChange={(e) => {
                    setPainScore(Number(e.target.value));
                    setSubmitError(null);
                  }}
                  className={`board-range mt-1 ${painScore >= 7 ? "pain-high" : ""}`}
                />
                <div className="flex justify-between text-[0.75rem] text-[var(--ink-muted)]">
                  <span>{t.home.painNone}</span>
                  <span>{t.home.painStopThreshold}</span>
                  <span>{t.home.painSevere}</span>
                </div>
              </div>

              <div className="mt-5">
                <label htmlFor="patient-note" className="block text-[0.88rem] font-bold">
                  {t.home.noteLabel}
                </label>
                <textarea
                  id="patient-note"
                  rows={2}
                  value={intakeNote}
                  onChange={(e) => setIntakeNote(e.target.value)}
                  placeholder={t.home.notePlaceholder}
                  className="mt-1.5 w-full rounded-[3px] border bg-[var(--plate-bg)] px-3 py-2 text-[0.92rem] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
                  style={{ borderColor: "var(--rule-hairline)" }}
                />
              </div>

              <label className="mt-4 flex min-h-[44px] cursor-pointer items-start gap-3 text-[0.88rem] text-[var(--ink-muted)]">
                <input
                  id="consent-24h"
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => {
                    setConsent(e.target.checked);
                    setSubmitError(null);
                  }}
                  className="mt-0.5 h-5 w-5 accent-[#1E5099]"
                />
                <span>{t.home.consentLabel}</span>
              </label>

              {isStopped && (
                <div
                  role="alert"
                  className="mt-5 rounded-[3px] border-[1.5px] p-4"
                  style={{
                    borderColor: "var(--status-stop)",
                    backgroundColor: "var(--status-stop-tint)",
                    color: "var(--status-stop-ink)",
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={2} />
                    <div>
                      <p className="font-display text-[1.02rem] font-bold">
                        {t.home.stopHeadline}
                      </p>
                      <p className="mt-1 text-[0.88rem]">
                        {triggeredFlags.join(" · ")}.
                      </p>
                      <p className="mt-2 text-[0.84rem] font-semibold">
                        {t.home.stopEmergency}
                      </p>
                      <Link
                        href="/session/case-c-red-flag-stop"
                        className="mt-2 inline-flex min-h-[40px] items-center gap-1 font-bold text-[var(--status-stop-ink)] underline"
                      >
                        <span>{t.home.stopSampleLink}</span>
                        <ArrowUpRight className="h-4 w-4" strokeWidth={2} />
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              {submitError && (
                <div
                  role="alert"
                  className="mt-4 rounded-[3px] border-[1.5px] p-3.5 text-[0.88rem] font-bold"
                  style={{
                    borderColor: "var(--status-stop)",
                    backgroundColor: "var(--status-stop-tint)",
                    color: "var(--status-stop-ink)",
                  }}
                >
                  {submitError}
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className={`min-h-[48px] cursor-pointer rounded-[3px] px-5 text-[0.95rem] font-bold text-white transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${
                    isStopped
                      ? "bg-[var(--status-stop)] hover:opacity-90"
                      : "bg-[var(--status-active)] hover:bg-[var(--status-active-hover)]"
                  }`}
                >
                  {submitting
                    ? t.home.submitting
                    : isStopped
                      ? t.home.openReferralDossier
                      : t.home.beginScreening}
                </button>
              </div>
            </form>
          </div>

          {/* Right column: 3 Pre-analyzed reference cases */}
          <div className="lg:col-span-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-[1.75rem] font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
                {t.home.referenceCasesHeading}
              </h2>
              <span className="font-mono-tabular text-[0.75rem] text-[var(--ink-muted)]">
                SOURCE: {dataSource === "api" ? "FASTAPI LIVE" : "BUNDLED FALLBACK"}
              </span>
            </div>
            <p className="mt-2 max-w-[58ch] text-[0.95rem] leading-[1.55] text-[var(--ink-muted)]">
              {t.home.referenceCasesIntro}
            </p>

            <ul className="mt-6 border-t-[1.5px]" style={{ borderColor: "var(--rule-strong)" }}>
              {cases.map((c) => {
                const statusBg =
                  c.safety_status === "stop"
                    ? "var(--status-stop-tint)"
                    : c.safety_status === "caution"
                      ? "var(--status-drift-tint)"
                      : "var(--status-safe-tint)";
                const statusInk =
                  c.safety_status === "stop"
                    ? "var(--status-stop-ink)"
                    : c.safety_status === "caution"
                      ? "var(--status-drift-ink)"
                      : "var(--status-safe)";
                const statusLabel =
                  c.safety_status === "stop"
                    ? "STOP"
                    : c.safety_status === "caution"
                      ? "CAUTION"
                      : "CLEARED";

                return (
                  <li
                    key={c.id}
                    className="border-b py-5 transition-colors duration-150 hover:bg-[var(--plate-bg)]"
                    style={{ borderColor: "var(--rule-hairline)" }}
                  >
                    <Link
                      href={`/session/${c.id}`}
                      className="group block px-2 text-[var(--ink-primary)] no-underline"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono-tabular text-[0.8rem] font-semibold text-[var(--ink-primary)]">
                            {c.case_code}
                          </span>
                          <span
                            className="font-mono-tabular rounded-[2px] px-2 py-0.5 text-[0.75rem] font-semibold"
                            style={{ backgroundColor: statusBg, color: statusInk }}
                          >
                            {statusLabel}
                          </span>
                          {c.is_synthetic_demo && (
                            <span className="font-mono-tabular text-[0.75rem] text-[var(--ink-muted)]">
                              Synthetic demo
                            </span>
                          )}
                        </div>
                        <span className="font-mono-tabular text-[0.85rem] font-semibold text-[var(--ink-primary)]">
                          {c.headline_metric}
                        </span>
                      </div>

                      <h3 className="font-display mt-2 text-[1.22rem] font-bold leading-snug text-[var(--ink-primary)] group-hover:text-[var(--status-active)]">
                        {c.title}
                      </h3>
                      <p className="mt-1 text-[0.9rem] leading-relaxed text-[var(--ink-muted)]">
                        {c.summary}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between text-[0.82rem]">
                        <span className="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
                          <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                          {c.protocol_name}
                          {c.duration_sec > 0 ? ` · ${c.duration_sec.toFixed(0)}s` : " · Halted"}
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold text-[var(--status-active)]">
                          Open dossier
                          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div
              className="mt-6 flex items-start gap-3 rounded-[3px] border bg-[var(--tray-bg)] p-4 text-[0.86rem] leading-relaxed text-[var(--ink-tray-muted)]"
              style={{ borderColor: "var(--rule-hairline)" }}
            >
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-safe)]" strokeWidth={1.75} />
              <p>
                <strong className="text-[var(--ink-primary)]">{t.home.privacyTitle}</strong>{" "}
                {t.home.privacyBody}
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer
        className="border-t py-6 text-[0.82rem] text-[var(--ink-muted)]"
        style={{ borderColor: "var(--rule-hairline)" }}
      >
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <p>{t.home.footerDisclaimer}</p>
          <p className="font-mono-tabular">Apache-2.0 · Nebius AI Cloud + Nemotron-3.5-Super-VL</p>
        </div>
      </footer>
    </div>
  );
}
