from __future__ import annotations

import math
from pathlib import Path
from schemas import (
    ClinicalAssessment,
    ClinicalCitation,
    ComposioReceipt,
    ComputeTrace,
    DrillRecommendation,
    EnvironmentHazard,
    FlaggedEvent,
    KeyframeRef,
    Observation,
    PipelineTrace,
    PoseFrame,
    PoseMetrics,
    PoseQuality,
    PoseTelemetry,
    RedFlagIntake,
    ReferenceCaseSummary,
    SessionDetail,
    StorageTrace,
    TavilyTrace,
    TokenFactoryCall,
)

CLINICAL_DOMAINS = [
    "nih.gov",
    "ncbi.nlm.nih.gov",
    "medlineplus.gov",
    "who.int",
    "choosept.com",
    "apta.org",
    "orthoinfo.aaos.org",
    "nhs.uk",
]


def _squat_frames(duration_sec: float = 22.0, fps: int = 5) -> list[PoseFrame]:
    """Generate smooth synthetic knee-flexion frames (left reaches 112.8 deg, right 94.2 deg)."""
    count = int(duration_sec * fps)
    frames: list[PoseFrame] = []
    centers = [4.1, 10.6, 17.2]
    for i in range(count):
        t = round(i / fps, 3)
        depth = 0.0
        for idx, c in enumerate(centers):
            w = 1.65
            bump = math.exp(-((t - c) ** 2) / (2 * (w ** 2)))
            if idx == 1:
                bump = min(1.0, bump * 1.04)
            depth = max(depth, bump)

        # Standing ~172 deg internal angle, flexion down to 112.8 deg bend (or ~67.2 internal)
        left_flex = round(8.0 + depth * (112.8 - 8.0), 1)
        right_flex = round(7.5 + depth * (94.2 - 7.5), 1)
        trunk_lean = round(4.0 + depth * 14.5, 1)

        # Frontal-view-inspired coordinates normalized to [0..1] for crisp SVG goniometer
        hip_drop = depth * 0.165
        valgus_shift = depth * 0.048 if 6.2 <= t <= 12.8 or 14.0 <= t <= 18.0 else depth * 0.022
        heel_lift = depth * 0.026 if 14.2 <= t <= 17.8 else 0.0
        conf = round(0.89 - 0.04 * depth - (0.03 if 14.5 <= t <= 16.0 else 0.0), 2)

        l_hip = [round(0.41, 3), round(0.40 + hip_drop, 3)]
        r_hip = [round(0.58, 3), round(0.40 + hip_drop, 3)]
        l_knee = [round(0.39 - depth * 0.014, 3), round(0.61 + hip_drop * 0.35, 3)]
        r_knee = [round(0.59 - valgus_shift, 3), round(0.61 + hip_drop * 0.42, 3)]
        l_ankle = [round(0.40, 3), round(0.84, 3)]
        r_ankle = [round(0.59, 3), round(0.84 - heel_lift, 3)]
        mid_sh = [round(0.495, 3), round(0.19 + hip_drop * 0.92, 3)]
        mid_hip = [round(0.495, 3), round(0.40 + hip_drop, 3)]

        frames.append(
            PoseFrame(
                t=t,
                conf=conf,
                angles_deg={
                    "left_knee": left_flex,
                    "right_knee": right_flex,
                    "trunk_lean": trunk_lean,
                },
                landmarks_2d={
                    "head": [round(0.495, 3), round(0.11 + hip_drop * 0.92, 3)],
                    "left_shoulder": [round(0.39, 3), round(0.20 + hip_drop * 0.92, 3)],
                    "right_shoulder": [round(0.60, 3), round(0.20 + hip_drop * 0.92, 3)],
                    "mid_shoulder": mid_sh,
                    "mid_hip": mid_hip,
                    "left_hip": l_hip,
                    "right_hip": r_hip,
                    "left_knee": l_knee,
                    "right_knee": r_knee,
                    "left_ankle": l_ankle,
                    "right_ankle": r_ankle,
                },
            )
        )
    return frames


def _shoulder_frames(duration_sec: float = 18.0, fps: int = 5) -> list[PoseFrame]:
    """Generate smooth synthetic shoulder abduction frames (right 166.0 deg, left 124.5 deg)."""
    count = int(duration_sec * fps)
    frames: list[PoseFrame] = []
    centers = [3.6, 9.0, 14.4]
    for i in range(count):
        t = round(i / fps, 3)
        lift = 0.0
        for c in centers:
            bump = math.exp(-((t - c) ** 2) / (2 * (1.5 ** 2)))
            lift = max(lift, bump)

        right_abd = round(14.0 + lift * (166.0 - 14.0), 1)
        left_abd = round(14.0 + lift * (124.5 - 14.0), 1)
        trunk_lean = round(1.5 + lift * 10.2, 1)
        conf = round(0.91 - 0.03 * lift, 2)

        l_rad = math.radians(left_abd)
        r_rad = math.radians(right_abd)
        lean_x = lift * 0.032

        l_sh = [round(0.41 + lean_x, 3), round(0.28 - lift * 0.025, 3)]
        r_sh = [round(0.59 + lean_x, 3), round(0.28, 3)]
        l_el = [round(l_sh[0] - math.sin(l_rad) * 0.145, 3), round(l_sh[1] + math.cos(l_rad) * 0.175, 3)]
        r_el = [round(r_sh[0] + math.sin(r_rad) * 0.145, 3), round(r_sh[1] + math.cos(r_rad) * 0.175, 3)]
        l_wr = [round(l_el[0] - math.sin(l_rad) * 0.125, 3), round(l_el[1] + math.cos(l_rad) * 0.155, 3)]
        r_wr = [round(r_el[0] + math.sin(r_rad) * 0.125, 3), round(r_el[1] + math.cos(r_rad) * 0.155, 3)]

        frames.append(
            PoseFrame(
                t=t,
                conf=conf,
                angles_deg={
                    "left_shoulder": left_abd,
                    "right_shoulder": right_abd,
                    "trunk_lean": trunk_lean,
                },
                landmarks_2d={
                    "head": [round(0.50 + lean_x, 3), 0.16],
                    "left_shoulder": l_sh,
                    "right_shoulder": r_sh,
                    "mid_shoulder": [round(0.50 + lean_x, 3), 0.27],
                    "mid_hip": [0.50, 0.56],
                    "left_hip": [0.43, 0.56],
                    "right_hip": [0.57, 0.56],
                    "left_elbow": l_el,
                    "right_elbow": r_el,
                    "left_wrist": l_wr,
                    "right_wrist": r_wr,
                },
            )
        )
    return frames


CASE_A = SessionDetail(
    id="case-a-knee-valgus",
    case_code="CASE A",
    title="Right knee drift & loose rug risk",
    protocol_name="Knee Flexion & Mini-Squat",
    is_reference_case=True,
    is_synthetic_demo=True,
    intake=RedFlagIntake(
        protocol_id="knee_mini_squat",
        language="en",
        age_band="50-64",
        pain_score=3,
        patient_note="Right knee feels stiff going down stairs after gardening.",
        consent_24h_delete=True,
    ),
    telemetry=PoseTelemetry(
        session_id="case-a-knee-valgus",
        protocol_id="knee_mini_squat",
        backend="nebius_serverless",
        model="rtmpose3d-body",
        fps=5,
        frame_count=110,
        duration_sec=22.0,
        quality=PoseQuality(
            mean_confidence=0.87,
            framing_ok=True,
            usable_frame_ratio=0.95,
            estimated_error_deg=4.0,
            warnings=[],
        ),
        metrics=PoseMetrics(
            primary_metric_label="Peak knee flexion",
            left_label="Left peak ROM",
            right_label="Right peak ROM",
            left_peak_rom_deg=112.8,
            right_peak_rom_deg=94.2,
            asymmetry_delta_deg=18.6,
            target_band_min_deg=60.0,
            target_band_max_deg=115.0,
            max_deviation_value=11.4,
            max_deviation_label="Right valgus drift (% hip width)",
            rep_count=3,
            rep_peaks_sec=[4.1, 10.6, 17.2],
        ),
        flagged_events=[
            FlaggedEvent(
                timestamp_sec=8.4,
                code="medial_knee_drift_right",
                label="Inward knee drift (R)",
                severity="caution",
                measured_value=11.4,
                unit="% hip width",
                keyframe_id="kf_04",
            ),
            FlaggedEvent(
                timestamp_sec=15.1,
                code="heel_lift_right",
                label="Right heel lift",
                severity="caution",
                measured_value=4.8,
                unit="deg ankle shift",
                keyframe_id="kf_07",
            ),
        ],
        keyframes=[
            KeyframeRef(id="kf_01", timestamp_sec=1.2, reason="start_framing", s3_key="cases/case-a-knee-valgus/keyframes/kf_01.jpg"),
            KeyframeRef(id="kf_04", timestamp_sec=8.4, reason="worst_deviation", s3_key="cases/case-a-knee-valgus/keyframes/kf_04.jpg"),
            KeyframeRef(id="kf_07", timestamp_sec=15.1, reason="heel_lift_check", s3_key="cases/case-a-knee-valgus/keyframes/kf_07.jpg"),
        ],
        frames=_squat_frames(),
    ),
    assessment=ClinicalAssessment(
        safety_status="caution",
        red_flag_override=False,
        headline="Right knee peaks 18.6° short of left with inward drift on descent.",
        plain_language_summary="On reps 2 and 3, your right knee moves inward as you bend and stops short of your left side. Visual review also notes socks on hardwood next to an unanchored throw rug—move onto a firm, non-slip surface before repeating.",
        translations={
            "en": "On reps 2 and 3, your right knee moves inward as you bend and stops short of your left side. Visual review also notes socks on hardwood next to an unanchored throw rug—move onto a firm, non-slip surface before repeating.",
            "es": "En las repeticiones 2 y 3, la rodilla derecha se desplaza hacia adentro al flexionar y alcanza menos rango que la izquierda. También se observa un tapete suelto en piso de madera: muévase a una superficie antideslizante antes de repetir.",
            "fr": "Aux répétitions 2 et 3, le genou droit rentre vers l'intérieur pendant la descente et fléchit moins que le gauche. Un tapis non fixé est visible sur le parquet : placez-vous sur une surface antidérapante avant de recommencer.",
            "hi": "दोहराव 2 और 3 में झुकते समय आपका दाहिना घुटना अंदर की ओर जाता है और बाईं ओर से कम मुड़ता है। फर्श पर फिसलने वाली चटाई भी दिख रही है—दोहराने से पहले सुरक्षित, बिना फिसलने वाली जगह पर जाएँ।",
            "ar": "في التكرارين 2 و3 تميل الركبة اليمنى للداخل أثناء النزول مع مدى ثني أقل من اليسرى. لوحظت أيضاً سجادة غير ثابتة على أرضية خشبية، لذا انتقل إلى سطح مانع للانزلاق قبل الإعادة.",
        },
        observations=[
            Observation(
                timestamp_sec=8.4,
                source="combined_3d_and_vision",
                finding="Medial knee drift on the right side (11.4% of hip width) exceeding the 8% reference threshold.",
                citation_ids=["AAOS_1"],
            ),
            Observation(
                timestamp_sec=15.1,
                source="combined_3d_and_vision",
                finding="Mild right heel lift during final descent while keeping eyes down toward the floor.",
                citation_ids=["NHS_1"],
            ),
        ],
        environment_hazards=[
            EnvironmentHazard(
                keyframe_id="kf_01",
                hazard="Socks on hardwood next to an unanchored throw rug.",
                recommendation="Step off the rug and wear supportive flat shoes or use a non-slip mat.",
            ),
            EnvironmentHazard(
                keyframe_id="kf_07",
                hazard="Rolling desk chair positioned behind user as balance aid.",
                recommendation="Keep a sturdy counter or fixed wall within light fingertip reach instead of wheeled furniture.",
            ),
        ],
        drills=[
            DrillRecommendation(
                title="Seated Heel Slide (Pain-Free Range)",
                dosage="2 sets × 8 slow reps, 3-second hold",
                cue="Slide heel slowly without sharp pain (keep discomfort at 3/10 or below).",
                citation_id="NHS_1",
            ),
            DrillRecommendation(
                title="Supported Wall Mini-Squat",
                dosage="2 sets × 6 controlled reps, knees aligned over middle toes",
                cue="Stop immediately if swelling, locking, or sharp joint catching appears.",
                citation_id="AAOS_1",
            ),
        ],
        citations=[
            ClinicalCitation(
                id="NHS_1",
                title="Exercises for knee pain",
                domain="nhs.uk",
                url="https://www.nhs.uk/conditions/knee-pain/",
                extracted_snippet="Move slowly within a comfortable range and reduce depth if discomfort rises.",
            ),
            ClinicalCitation(
                id="AAOS_1",
                title="Knee Conditioning Program (OrthoInfo)",
                domain="orthoinfo.aaos.org",
                url="https://orthoinfo.aaos.org/en/recovery/knee-conditioning-program/",
                extracted_snippet="Keep knees aligned over the second toe and maintain full foot contact on the floor.",
            ),
        ],
        clinician_questions=[
            "Could the 18.6° right knee limitation reflect stiffness or protective guarding on stairs?",
            "Should I temporarily limit squat depth to 60°–75° while rebuilding hip-to-knee alignment?",
        ],
    ),
    trace=PipelineTrace(
        session_id="case-a-knee-valgus",
        total_ms=71400,
        is_synthetic_demo=True,
        storage=StorageTrace(
            bucket="rehabbridge-media-demo",
            raw_key="cases/case-a-knee-valgus/input.mp4",
            expires_at="protected-reference-case",
        ),
        compute=ComputeTrace(
            backend="nebius_serverless (synthetic fixture)",
            job_id="demo-l40s-case-a",
            preset="gpu-l40s-intel · preemptible",
            provision_ms=19200,
            run_ms=18400,
            est_cost_usd=0.008,
        ),
        token_factory=[
            TokenFactoryCall(
                role="query_and_translate",
                model="nvidia/Nemotron-3.5-Lightning",
                latency_ms=820,
                input_tokens=310,
                output_tokens=95,
            ),
            TokenFactoryCall(
                role="multimodal_assessment",
                model="nvidia/nemotron-3.5-super-vl-120b-a12b",
                keyframes=8,
                latency_ms=6400,
                input_tokens=14210,
                output_tokens=1180,
            ),
        ],
        tavily=TavilyTrace(domains=CLINICAL_DOMAINS, search_hits=4, extracted_pages=2),
        composio=[
            ComposioReceipt(tool="NOTION_CREATE_A_PAGE", mode="demo_preview", status="ready_in_care_plan"),
            ComposioReceipt(tool="GOOGLECALENDAR_CREATE_EVENT", mode="demo_preview", status="ready_in_care_plan"),
            ComposioReceipt(tool="GMAIL_SEND_EMAIL", mode="demo_preview", status="ready_in_care_plan"),
        ],
    ),
)

CASE_B = SessionDetail(
    id="case-b-shoulder-abduction",
    case_code="CASE B",
    title="Restricted left overhead reach",
    protocol_name="Overhead Shoulder Abduction",
    is_reference_case=True,
    is_synthetic_demo=True,
    intake=RedFlagIntake(
        protocol_id="shoulder_abduction",
        language="en",
        age_band="65+",
        pain_score=2,
        patient_note="Left shoulder catches slightly when reaching top kitchen shelf.",
        consent_24h_delete=True,
    ),
    telemetry=PoseTelemetry(
        session_id="case-b-shoulder-abduction",
        protocol_id="shoulder_abduction",
        backend="nebius_serverless",
        model="rtmpose3d-body",
        fps=5,
        frame_count=90,
        duration_sec=18.0,
        quality=PoseQuality(
            mean_confidence=0.90,
            framing_ok=True,
            usable_frame_ratio=0.97,
            estimated_error_deg=4.0,
            warnings=[],
        ),
        metrics=PoseMetrics(
            primary_metric_label="Peak shoulder abduction",
            left_label="Left peak ROM",
            right_label="Right peak ROM",
            left_peak_rom_deg=124.5,
            right_peak_rom_deg=166.0,
            asymmetry_delta_deg=41.5,
            target_band_min_deg=150.0,
            target_band_max_deg=180.0,
            max_deviation_value=11.7,
            max_deviation_label="Contralateral trunk lean (deg)",
            rep_count=3,
            rep_peaks_sec=[3.6, 9.0, 14.4],
        ),
        flagged_events=[
            FlaggedEvent(
                timestamp_sec=7.8,
                code="trunk_lean_compensation",
                label="Rightward trunk lean",
                severity="caution",
                measured_value=11.7,
                unit="deg tilt",
                keyframe_id="kf_03",
            ),
        ],
        keyframes=[
            KeyframeRef(id="kf_01", timestamp_sec=0.8, reason="start_framing", s3_key="cases/case-b-shoulder-abduction/keyframes/kf_01.jpg"),
            KeyframeRef(id="kf_03", timestamp_sec=7.8, reason="trunk_lean_peak", s3_key="cases/case-b-shoulder-abduction/keyframes/kf_03.jpg"),
        ],
        frames=_shoulder_frames(),
    ),
    assessment=ClinicalAssessment(
        safety_status="caution",
        red_flag_override=False,
        headline="Left shoulder reaches 124.5° with 11.7° torso lean to compensate.",
        plain_language_summary="Your right arm reaches overhead smoothly (166.0°), while the left arm stops at 124.5° and triggers a shoulder shrug plus slight rightward lean on reps 2 and 3.",
        translations={
            "en": "Your right arm reaches overhead smoothly (166.0°), while the left arm stops at 124.5° and triggers a shoulder shrug plus slight rightward lean on reps 2 and 3.",
            "es": "Su brazo derecho sube con fluidez (166.0°), mientras el izquierdo se detiene en 124.5° con elevación del hombro e inclinación leve del tronco.",
            "fr": "Le bras droit atteint 166.0°, tandis que le gauche s'arrête à 124.5° avec une compensation du tronc.",
            "hi": "दायाँ हाथ आसानी से 166.0° तक उठता है, जबकि बायाँ हाथ 124.5° पर रुककर धड़ को झुकाता है।",
            "ar": "ترتفع الذراع اليمنى بسلاسة إلى 166.0° بينما تتوقف اليسرى عند 124.5° مع ميل خفيف في الجذع.",
        },
        observations=[
            Observation(
                timestamp_sec=7.8,
                source="combined_3d_and_vision",
                finding="Rightward torso lean of 11.7° exceeds the 8° threshold as the left arm approaches shoulder height.",
                citation_ids=["AAOS_2"],
            ),
        ],
        environment_hazards=[],
        drills=[
            DrillRecommendation(
                title="Pendulum Shoulder Release",
                dosage="1 set × 60 seconds gentle circles",
                cue="Keep trunk relaxed and avoid forcing past stiffness.",
                citation_id="AAOS_2",
            ),
            DrillRecommendation(
                title="Wall Finger Walk (Pain-Free Height)",
                dosage="2 sets × 5 slow walks",
                cue="Stop climbing before the shoulder shrugs upward toward your ear.",
                citation_id="NHS_2",
            ),
        ],
        citations=[
            ClinicalCitation(
                id="AAOS_2",
                title="Rotator Cuff and Shoulder Conditioning Program",
                domain="orthoinfo.aaos.org",
                url="https://orthoinfo.aaos.org/en/recovery/rotator-cuff-and-shoulder-conditioning-program/",
                extracted_snippet="Perform range-of-motion drills gently and avoid shrugging the shoulder toward the ear.",
            ),
            ClinicalCitation(
                id="NHS_2",
                title="Shoulder pain exercises",
                domain="nhs.uk",
                url="https://www.nhs.uk/conditions/shoulder-pain/",
                extracted_snippet="Work within a comfortable range without leaning your torso to gain height.",
            ),
        ],
        clinician_questions=[
            "Is this 41.5° left/right difference consistent with mild stiffness or impingement?",
        ],
    ),
    trace=PipelineTrace(
        session_id="case-b-shoulder-abduction",
        total_ms=63200,
        is_synthetic_demo=True,
        storage=StorageTrace(
            bucket="rehabbridge-media-demo",
            raw_key="cases/case-b-shoulder-abduction/input.mp4",
            expires_at="protected-reference-case",
        ),
        compute=ComputeTrace(
            backend="nebius_serverless (synthetic fixture)",
            job_id="demo-l40s-case-b",
            preset="gpu-l40s-intel · preemptible",
            provision_ms=17800,
            run_ms=15600,
            est_cost_usd=0.007,
        ),
        token_factory=[
            TokenFactoryCall(
                role="query_and_translate",
                model="nvidia/Nemotron-3.5-Lightning",
                latency_ms=760,
                input_tokens=280,
                output_tokens=88,
            ),
            TokenFactoryCall(
                role="multimodal_assessment",
                model="nvidia/nemotron-3.5-super-vl-120b-a12b",
                keyframes=6,
                latency_ms=5200,
                input_tokens=11340,
                output_tokens=940,
            ),
        ],
        tavily=TavilyTrace(domains=CLINICAL_DOMAINS, search_hits=4, extracted_pages=2),
        composio=[],
    ),
)

CASE_C = SessionDetail(
    id="case-c-red-flag-stop",
    case_code="CASE C",
    title="Red-flag stop screen (acute pop & 8/10 pain)",
    protocol_name="Knee Flexion & Mini-Squat",
    is_reference_case=True,
    is_synthetic_demo=True,
    intake=RedFlagIntake(
        protocol_id="knee_mini_squat",
        language="en",
        age_band="35-49",
        pain_score=8,
        acute_trauma_or_pop=True,
        patient_note="Heard a pop twisting off a curb yesterday; knee feels unstable today.",
        consent_24h_delete=True,
    ),
    telemetry=PoseTelemetry(
        session_id="case-c-red-flag-stop",
        protocol_id="knee_mini_squat",
        backend="safety_gate_short_circuit",
        model="skipped_before_gpu",
        fps=5,
        frame_count=1,
        duration_sec=0.0,
        quality=PoseQuality(
            mean_confidence=0.0,
            framing_ok=False,
            usable_frame_ratio=0.0,
            estimated_error_deg=4.0,
            warnings=["GPU analysis skipped because red-flag safety check stopped the session."],
        ),
        metrics=PoseMetrics(
            primary_metric_label="Session halted before movement",
            left_label="Left peak ROM",
            right_label="Right peak ROM",
            left_peak_rom_deg=0.0,
            right_peak_rom_deg=0.0,
            asymmetry_delta_deg=0.0,
            target_band_min_deg=60.0,
            target_band_max_deg=115.0,
            max_deviation_value=0.0,
            max_deviation_label="Movement testing withheld",
            rep_count=0,
            rep_peaks_sec=[],
        ),
        flagged_events=[
            FlaggedEvent(
                timestamp_sec=0.0,
                code="red_flag_stop",
                label="Safety gate triggered — exercises withheld",
                severity="stop",
                measured_value=8.0,
                unit="pain / 10",
            ),
        ],
        keyframes=[],
        frames=[],
    ),
    assessment=ClinicalAssessment(
        safety_status="stop",
        red_flag_override=True,
        triggered_flags=[
            "Sudden pop or acute trauma",
            "Pain rated 8 / 10 (at or above 7 / 10 threshold)",
        ],
        headline="Pause exercise and consult a licensed clinician.",
        plain_language_summary="Because you reported a sudden pop/acute injury and pain rated 8 out of 10, RehabBridge halted movement recording and withheld all exercise drills. Seek a prompt in-person medical evaluation—especially if the knee swells rapidly, locks, or cannot bear weight.",
        translations={
            "en": "Because you reported a sudden pop/acute injury and pain rated 8 out of 10, RehabBridge halted movement recording and withheld all exercise drills. Seek a prompt in-person medical evaluation—especially if the knee swells rapidly, locks, or cannot bear weight.",
            "es": "Debido al chasquido repentino y al dolor de 8/10, RehabBridge detuvo la prueba y ocultó todos los ejercicios. Solicite una evaluación médica presencial.",
            "fr": "En raison d'un craquement soudain et d'une douleur à 8/10, RehabBridge a suspendu tous les exercices. Consultez rapidement un professionnel de santé.",
            "hi": "अचानक चटक की आवाज़ और 8/10 दर्द के कारण RehabBridge ने सभी व्यायाम रोक दिए हैं। कृपया तुरंत चिकित्सक से जांच कराएँ।",
            "ar": "نظراً لوجود فرقعة مفاجئة وألم بدرجة 8/10، أوقف RehabBridge جميع التمارين. يرجى مراجعة طبيب مختص لتقييم الحالة.",
        },
        observations=[],
        environment_hazards=[],
        drills=[],
        citations=[
            ClinicalCitation(
                id="MEDLINE_1",
                title="Knee injuries and disorders (MedlinePlus)",
                domain="medlineplus.gov",
                url="https://medlineplus.gov/kneeinjuriesanddisorders.html",
                extracted_snippet="Seek prompt evaluation for acute swelling, inability to bear weight, instability, or a popping sensation at injury.",
            ),
            ClinicalCitation(
                id="NHS_URGENT",
                title="When to get urgent help for knee pain",
                domain="nhs.uk",
                url="https://www.nhs.uk/conditions/knee-pain/",
                extracted_snippet="Get urgent advice if you heard a pop, cannot put weight on the leg, or the knee looks deformed or severely swollen.",
            ),
        ],
        clinician_questions=[
            "Should I avoid weight-bearing until imaging rules out ligament or meniscus injury?",
            "What urgent symptoms would require same-day emergency evaluation?",
        ],
    ),
    trace=PipelineTrace(
        session_id="case-c-red-flag-stop",
        total_ms=940,
        is_synthetic_demo=True,
        storage=StorageTrace(
            bucket="rehabbridge-media-demo",
            raw_key="none (video upload blocked by safety gate)",
            expires_at="not-uploaded",
        ),
        compute=ComputeTrace(
            backend="skipped (deterministic safety gate)",
            job_id="none",
            preset="0 GPU seconds billed",
            provision_ms=0,
            run_ms=0,
            est_cost_usd=0.0,
        ),
        token_factory=[
            TokenFactoryCall(
                role="urgent_triage_summary_only",
                model="nvidia/Nemotron-3.5-Lightning",
                latency_ms=420,
                input_tokens=190,
                output_tokens=110,
            ),
        ],
        tavily=TavilyTrace(domains=CLINICAL_DOMAINS, search_hits=3, extracted_pages=2),
        composio=[],
    ),
)

_SAMPLE_CASES_DIR = Path(__file__).resolve().parents[2] / "sample-cases"


def _load_frozen_or_default(default_case: SessionDetail) -> SessionDetail:
    frozen_path = _SAMPLE_CASES_DIR / f"{default_case.id}.json"
    if frozen_path.is_file():
        try:
            return SessionDetail.model_validate_json(frozen_path.read_text(encoding="utf-8"))
        except Exception:
            return default_case
    return default_case


REFERENCE_CASES: dict[str, SessionDetail] = {
    CASE_A.id: _load_frozen_or_default(CASE_A),
    CASE_B.id: _load_frozen_or_default(CASE_B),
    CASE_C.id: _load_frozen_or_default(CASE_C),
}


def list_case_summaries() -> list[ReferenceCaseSummary]:
    items: list[ReferenceCaseSummary] = []
    for c in REFERENCE_CASES.values():
        if c.assessment.red_flag_override:
            metric = "Halted · 8/10 pain"
        else:
            metric = f"Δ {c.telemetry.metrics.asymmetry_delta_deg:.1f}° · ±4°"
        items.append(
            ReferenceCaseSummary(
                id=c.id,
                case_code=c.case_code,
                title=c.title,
                protocol_id=c.telemetry.protocol_id,
                protocol_name=c.protocol_name,
                safety_status=c.assessment.safety_status,
                red_flag_override=c.assessment.red_flag_override,
                is_synthetic_demo=c.is_synthetic_demo,
                headline_metric=metric,
                summary=c.assessment.headline,
                duration_sec=c.telemetry.duration_sec,
            )
        )
    return items
