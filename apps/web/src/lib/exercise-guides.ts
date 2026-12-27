import type { ProtocolId } from "./types";

export interface ProtocolGuide {
  plainLabel: string;
  cameraTag: string;
  cameraSetup: string;
  safetyProp: string;
  repsAndPace: string;
  steps: [string, string, string];
  skipOrModify: string;
  stopIf: string;
}

export const PROTOCOL_GUIDES: Record<ProtocolId, ProtocolGuide> = {
  knee_mini_squat: {
    plainLabel: "Stiff knee on stairs · shallow bend test",
    cameraTag: "6–8 ft · 30–45° front",
    cameraSetup:
      "Prop your phone waist-high, 6–8 ft (2 m) away at a slight front-diagonal angle. Keep your whole body from head to shoes in frame with bright light in front of you.",
    safetyProp:
      "Stand beside a sturdy kitchen counter or wall on a flat, non-slip floor (step off loose rugs and move wheeled chairs away).",
    repsAndPace: "3 slow, shallow bends (15–30s total)",
    steps: [
      "Stand feet shoulder-width apart beside a counter or wall for light fingertip support if needed.",
      "Bend both knees slowly into a comfortable shallow squat—only as far as feels steady, keeping knees tracking over your middle toes.",
      "Pause 1 second, stand back up smoothly, and repeat 3 times without rushing.",
    ],
    skipOrModify:
      "Unsure or unsteady? Keep one hand lightly on a fixed counter, bend only a few inches, or skip recording and bring the clinician questions to a PT.",
    stopIf:
      "Stop right away if pain climbs above 3/10, a knee locks/catches, or you feel unsteady.",
  },
  shoulder_abduction: {
    plainLabel: "Trouble reaching shelves · arm raise test",
    cameraTag: "5–7 ft · straight front",
    cameraSetup:
      "Prop your phone chest-high, 5–7 ft (1.5–2 m) away facing straight ahead so your hips, shoulders, and full overhead reach stay inside the frame.",
    safetyProp:
      "Stand or sit upright on a firm armless chair with clear space beside both arms.",
    repsAndPace: "3 slow overhead raises (15–30s total)",
    steps: [
      "Start with both arms relaxed at your sides, thumbs pointing forward and shoulders down.",
      "Raise both arms slowly out to the sides and up toward the ceiling together without leaning your torso.",
      "Stop before sharp pinching or shrugging, lower slowly, and repeat 3 times.",
    ],
    skipOrModify:
      "Unsure or painful? Perform seated, lift only to shoulder height, or skip this screen and ask a clinician in person.",
    stopIf:
      "Stop immediately if you feel sharp catching in the shoulder, numbness in the arm, or pain above 3/10.",
  },
  sit_to_stand_5x: {
    plainLabel: "Getting up from chairs · leg strength & fall check",
    cameraTag: "6–8 ft · side view",
    cameraSetup:
      "Prop your phone waist-high, 6–8 ft (2 m) to your side so the full chair and your body from head to feet stay visible.",
    safetyProp:
      "Use a sturdy, standard-height non-rolling chair backed firmly against a wall on a non-slip floor.",
    repsAndPace: "5 steady stand-ups (20–30s total)",
    steps: [
      "Sit near the front half of the chair with feet flat on the floor and arms folded across your chest.",
      "Stand all the way up until hips and knees are straight, then sit back down with control—do not plop.",
      "Repeat 5 times at a safe, steady pace; use your hands on the armrests or thighs if needed for safety.",
    ],
    skipOrModify:
      "Feeling wobbly? Use a firmer, slightly higher cushion, keep hands on sturdy armrests, or stop after 1–2 reps—never force all 5.",
    stopIf:
      "Stop immediately if you feel dizzy, lightheaded, short of breath, or knee/back pain rises above 3/10.",
  },
  balance_hold: {
    plainLabel: "Feeling unsteady · standing balance check",
    cameraTag: "6–8 ft · straight front",
    cameraSetup:
      "Prop your phone waist-high, 6–8 ft (2 m) straight in front of you with your full body and feet clearly visible.",
    safetyProp:
      "Stand right next to a sturdy kitchen counter or wall (within fingertip reach) on a flat, bare non-slip floor—have another person nearby if you worry about falling.",
    repsAndPace: "10–20s steady hold (20–30s clip)",
    steps: [
      "Stand beside a fixed counter looking straight ahead at an eye-level spot on the wall.",
      "Place one foot directly in front of the other (heel-to-toe tandem) OR lift one foot slightly off the floor.",
      "Hold as steadily as you can for 10–20 seconds, touching the counter right away whenever you wobble.",
    ],
    skipOrModify:
      "Not safe standing narrow or on one leg? Keep feet slightly staggered (semi-tandem) with fingertips on the counter, or skip this test and talk to a doctor or PT.",
    stopIf:
      "Stop immediately on dizziness, spinning (vertigo), ankle pain, or if you need to grab support repeatedly.",
  },
};

export interface DrillGuide {
  steps: [string, string, string];
  easierOption: string;
  avoidIf: string;
}

const DRILL_GUIDES: Array<{ match: string; guide: DrillGuide }> = [
  {
    match: "heel slide",
    guide: {
      steps: [
        "Sit upright on a firm chair or lie on your back with both legs comfortably straight.",
        "Slowly slide one heel back toward your body along the floor or bed until you feel a mild, pain-free stretch.",
        "Hold for 3 seconds, breathe evenly, then slide the heel slowly back out to the starting position.",
      ],
      easierOption:
        "Loop a bath towel loosely behind your thigh or under your foot to guide the bend with less effort, and stop halfway.",
      avoidIf:
        "Sharp catching, knee locking, rapidly increasing swelling, or pain climbing above 3/10.",
    },
  },
  {
    match: "mini-squat",
    guide: {
      steps: [
        "Stand with your back lightly against a wall or one hand resting on a sturdy counter, feet hip-width apart.",
        "Bend knees only 20–40° (a few inches down) while keeping your heels flat and knees aimed over your middle toes.",
        "Pause briefly with steady breathing, then push evenly through both feet to stand tall again.",
      ],
      easierOption:
        "Reduce depth to a gentle 2-inch bend while keeping both hands lightly on a kitchen counter for balance.",
      avoidIf:
        "The knee gives way, feels hot or swollen afterward, or causes sharp kneecap pain.",
    },
  },
  {
    match: "pendulum",
    guide: {
      steps: [
        "Lean forward slightly with your non-painful hand resting solidly on a table or counter, letting the sore arm hang straight down.",
        "Gently shift your body weight so the hanging arm swings in small, relaxed circles—do not pull with shoulder muscles.",
        "Reverse directions slowly after 30 seconds while keeping your neck and upper shoulder relaxed.",
      ],
      easierOption:
        "Make smaller, slower forward-and-back swings (about 6 inches wide) instead of full circles.",
      avoidIf:
        "Sharp pinching, dizziness while leaning forward, or numbness/tingling traveling down the arm.",
    },
  },
  {
    match: "finger walk",
    guide: {
      steps: [
        "Stand facing a clear wall about an arm's length away with shoulders relaxed down away from your ears.",
        "Place the fingertips of your target hand lightly on the wall and walk them upward like a spider.",
        "Stop right before your shoulder shrugs or pinches, hold 2 seconds, then walk your fingers slowly back down.",
      ],
      easierOption:
        "Stand slightly closer to the wall and keep the elbow gently bent, climbing only to chest height.",
      avoidIf:
        "Sharp catching in the shoulder joint, neck strain, or pain lingering past 2 hours afterward.",
    },
  },
  {
    match: "sit-to-stand",
    guide: {
      steps: [
        "Sit near the front half of a sturdy, non-rolling chair backed against a wall, feet flat slightly behind your knees.",
        "Lean your chest slightly forward, press down through both heels, and stand up slowly until hips and knees are straight.",
        "Sit back down over 2–3 seconds with full control instead of dropping onto the seat.",
      ],
      easierOption:
        "Place a firm folded pillow on the seat so it is taller, and use your hands on sturdy armrests to assist.",
      avoidIf:
        "Lightheadedness when standing up, chest tightness, shortness of breath, or knees buckling inward.",
    },
  },
  {
    match: "knee extension",
    guide: {
      steps: [
        "Sit tall in a firm chair with your back supported and feet resting flat on the floor.",
        "Slowly straighten one leg forward until the shin is level with your knee—avoid snapping or aggressively locking it.",
        "Hold gently for 2 seconds, then lower your foot back down smoothly over 3 seconds before switching sides.",
      ],
      easierOption:
        "Lift only halfway up toward straight and keep the ankle relaxed rather than pulling toes toward you.",
      avoidIf:
        "Sharp pain behind the kneecap, swelling flare-up, or cramping that does not ease when resting.",
    },
  },
  {
    match: "tandem stance",
    guide: {
      steps: [
        "Stand beside a sturdy counter or wall on a flat, bare non-slip floor with fingertips hovering just above the surface.",
        "Step one foot straight ahead of the other like standing on a narrow line, eyes focused on a steady spot ahead.",
        "Hold evenly for 10–20 seconds while breathing calmly, touching the counter whenever you wobble, then switch feet.",
      ],
      easierOption:
        "Widen your feet slightly into a staggered step (semi-tandem) and keep light fingertip contact on the counter.",
      avoidIf:
        "Dizziness, spinning sensation (vertigo), ankle instability, or feeling at risk of falling alone.",
    },
  },
  {
    match: "weight shift",
    guide: {
      steps: [
        "Stand near a kitchen counter with feet hip-width apart and one foot stepped comfortably half a pace forward.",
        "Shift your weight slowly onto the front foot until your back heel begins to lift softly, pausing 1–2 seconds.",
        "Roll back smoothly onto the rear foot so the front toes lighten, then repeat at a calm pace.",
      ],
      easierOption:
        "Keep both hands resting lightly on the counter and use a smaller stride between front and back feet.",
      avoidIf:
        "Vertigo, sharp ankle or hip pain, or losing balance even with fingertip counter support.",
    },
  },
];

const FALLBACK_DRILL_GUIDE: DrillGuide = {
  steps: [
    "Open the linked clinical guide below to confirm starting posture before trying the movement.",
    "Practice 1–2 slow, gentle trial reps beside a sturdy counter or seated in a firm non-rolling chair.",
    "Keep breathing steadily and stop at any time if discomfort rises above 3/10.",
  ],
  easierOption:
    "Cut the range of motion in half, slow down the pace, or pause this drill until reviewed in person by a physical therapist.",
  avoidIf:
    "Sharp pain, joint locking or catching, dizziness, numbness, or next-day swelling.",
};

export function getDrillGuide(title: string, _protocolId?: ProtocolId): DrillGuide {
  const lower = title.toLowerCase();
  const match = DRILL_GUIDES.find((entry) => lower.includes(entry.match));
  return match ? match.guide : FALLBACK_DRILL_GUIDE;
}

export const EMERGENCY_NOW_SIGNS: string[] = [
  "Chest pain, sudden shortness of breath, fainting, or dizziness—especially with calf swelling",
  "Loss of bowel or bladder control, or new numbness in the groin or both legs",
  "Visibly deformed joint, open wound, or sudden inability to bear any weight on the leg",
];

export const PAIN_MONITORING_RULES = {
  during:
    "Keep discomfort at or below 3/10—mild muscle work or stretch is fine; stop right away on sharp pain, pinching, locking, or dizziness.",
  nextDay: "Within 24 hours: mild muscle warmth that eases quickly is normal.",
  scaleBack:
    "If joint swelling, stiffness, or pain is worse the next morning, cut reps and range in half—or pause until a physical therapist evaluates you.",
};
