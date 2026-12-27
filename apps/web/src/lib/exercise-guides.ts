import type { LanguageCode, ProtocolId } from "./types";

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

const PROTOCOL_GUIDES_I18N: Record<
  Exclude<LanguageCode, "en">,
  Record<ProtocolId, ProtocolGuide>
> = {
  es: {
    knee_mini_squat: {
      plainLabel: "Rodilla rígida en escaleras · flexión suave",
      cameraTag: "2 m · frente diagonal",
      cameraSetup:
        "Apoye el celular a la altura de la cintura, a 2 m (6–8 pies) en ángulo diagonal frontal, con cuerpo completo e iluminación al frente.",
      safetyProp:
        "Párese junto a un mostrador o pared firme sobre piso antideslizante (retire tapetes sueltos).",
      repsAndPace: "3 flexiones lentas y suaves (15–30 s)",
      steps: [
        "Párese con los pies al ancho de hombros junto a un mostrador para apoyo ligero.",
        "Flexione ambas rodillas suavemente solo hasta donde sea estable, alineando rodillas con dedos medios.",
        "Haga una pausa de 1 segundo, suba con control y repita 3 veces sin apuro.",
      ],
      skipOrModify:
        "¿Inseguro o inestable? Deje una mano apoyada en un mostrador firme, baje solo unos centímetros o omita la grabación.",
      stopIf: "Deténgase si el dolor supera 3/10, la rodilla se traba o pierde estabilidad.",
    },
    shoulder_abduction: {
      plainLabel: "Dificultad para alcanzar estantes · elevación de brazos",
      cameraTag: "1.5–2 m · frente recto",
      cameraSetup:
        "Apoye el celular a la altura del pecho, a 1.5–2 m de frente para ver caderas, hombros y alcance completo.",
      safetyProp: "De pie o sentado en silla firme sin ruedas con espacio libre a los lados.",
      repsAndPace: "3 elevaciones lentas (15–30 s)",
      steps: [
        "Empiece con ambos brazos relajados a los lados y hombros abajo.",
        "Levante ambos brazos lentamente hacia los lados sin inclinar el tronco.",
        "Deténgase antes de sentir pellizco o encoger el hombro, baje despacio y repita 3 veces.",
      ],
      skipOrModify:
        "¿Con molestia? Hágalo sentado, suba solo hasta la altura del hombro u omita la prueba.",
      stopIf: "Deténgase ante pellizco agudo, entumecimiento del brazo o dolor mayor a 3/10.",
    },
    sit_to_stand_5x: {
      plainLabel: "Levantarse de sillas · fuerza y riesgo de caídas",
      cameraTag: "2 m · vista lateral",
      cameraSetup:
        "Coloque el celular de lado a unos 2 m (6–8 pies) para encuadrar toda la silla y su cuerpo completo.",
      safetyProp: "Use una silla firme sin ruedas apoyada contra la pared sobre piso antideslizante.",
      repsAndPace: "5 repeticiones controladas (20–30 s)",
      steps: [
        "Siéntese en la mitad frontal de la silla con pies firmes y brazos cruzados sobre el pecho.",
        "Póngase de pie por completo y vuelva a sentarse con control, sin dejarse caer.",
        "Repita 5 veces a ritmo seguro; use apoyabrazos si necesita seguridad.",
      ],
      skipOrModify:
        "¿Inestable? Use un cojín firme más alto, apóyese en los brazos o pare tras 1–2 repeticiones.",
      stopIf: "Deténgase ante mareo, falta de aire o dolor de rodilla/espalda mayor a 3/10.",
    },
    balance_hold: {
      plainLabel: "Inestabilidad al estar de pie · equilibrio",
      cameraTag: "2 m · frente recto",
      cameraSetup:
        "Coloque el celular frente a usted a 2 m (6–8 pies) mostrando todo el cuerpo y ambos pies.",
      safetyProp: "Párese junto a un mostrador firme o pared sobre piso plano antideslizante.",
      repsAndPace: "Sostener 10–20 s (clip de 20–30 s)",
      steps: [
        "Mire un punto fijo a la altura de los ojos junto a un mostrador firme.",
        "Coloque un pie delante del otro (talón-punta) o levante levemente un pie.",
        "Sostenga 10–20 s tocando el mostrador de inmediato si se tambalea.",
      ],
      skipOrModify:
        "¿Riesgo de caída? Separe un poco los pies (semi-tándem) con dedos en el mostrador u omita la prueba.",
      stopIf: "Deténgase ante vértigo, dolor de tobillo o pérdida repetida de equilibrio.",
    },
  },
  fr: {
    knee_mini_squat: {
      plainLabel: "Genou raide dans les escaliers · flexion douce",
      cameraTag: "2 m · face diagonale",
      cameraSetup:
        "Posez le téléphone à hauteur de taille à 2 m en diagonale avant, corps entier visible et bien éclairé.",
      safetyProp:
        "Restez près d'un comptoir fixe ou d'un mur sur un sol antidérapant (retirez les tapis).",
      repsAndPace: "3 flexions lentes et peu profondes (15–30 s)",
      steps: [
        "Tenez-vous pieds largeur d'épaules près d'un support fixe.",
        "Pliez légèrement les genoux en gardant l'axe au-dessus des orteils du milieu.",
        "Marquez 1 seconde de pause, remontez calmement et répétez 3 fois.",
      ],
      skipOrModify:
        "Incertain ? Gardez une main sur le comptoir, descendez de quelques centimètres ou ignorez l'enregistrement.",
      stopIf: "Arrêtez si la douleur dépasse 3/10, le genou bloque ou vous vacillez.",
    },
    shoulder_abduction: {
      plainLabel: "Gêne pour atteindre les étagères · élévation bras",
      cameraTag: "1,5–2 m · face droite",
      cameraSetup:
        "Placez le téléphone à hauteur de poitrine à 1,5–2 m de face pour voir hanches, épaules et bras levés.",
      safetyProp: "Debout ou assis sur une chaise ferme sans roulettes, espace dégagé.",
      repsAndPace: "3 élévations lentes (15–30 s)",
      steps: [
        "Bras détendus le long du corps, épaules basses.",
        "Levez lentement les deux bras sur les côtés sans pencher le buste.",
        "Arrêtez avant tout pincement, redescendez doucement et répétez 3 fois.",
      ],
      skipOrModify: "Douloureux ? Faites-le assis ou arrêtez à hauteur d'épaule.",
      stopIf: "Arrêtez en cas de pincement vif, engourdissement ou douleur > 3/10.",
    },
    sit_to_stand_5x: {
      plainLabel: "Se lever d'une chaise · force jambes et chutes",
      cameraTag: "2 m · vue de profil",
      cameraSetup:
        "Placez le téléphone sur le côté à 2 m pour filmer la chaise entière et tout votre corps.",
      safetyProp: "Chaise solide sans roulettes calée contre un mur sur sol antidérapant.",
      repsAndPace: "5 levers contrôlés (20–30 s)",
      steps: [
        "Asseyez-vous à l'avant de la chaise, pieds à plat et bras croisés.",
        "Levez-vous complètement puis rasseyez-vous doucement sans tomber.",
        "Répétez 5 fois ; utilisez les accoudoirs si nécessaire pour la sécurité.",
      ],
      skipOrModify: "Instable ? Ajoutez un coussin ferme, aidez-vous des mains ou arrêtez après 1–2 levers.",
      stopIf: "Arrêtez en cas de vertiges, essoufflement ou douleur > 3/10.",
    },
    balance_hold: {
      plainLabel: "Déséquilibre debout · test d'équilibre",
      cameraTag: "2 m · face droite",
      cameraSetup:
        "Placez le téléphone face à vous à 2 m, corps entier et pieds visibles.",
      safetyProp: "Tenez-vous près d'un comptoir fixe sur sol plat antidérapant.",
      repsAndPace: "Maintien 10–20 s (clip 20–30 s)",
      steps: [
        "Regardez un point fixe à hauteur des yeux près d'un comptoir.",
        "Placez un pied devant l'autre (talon-pointe) ou levez légèrement un pied.",
        "Tenez 10–20 s en posant la main dès que vous vacillez.",
      ],
      skipOrModify: "Risque de chute ? Écartez légèrement les pieds avec les doigts sur le support.",
      stopIf: "Arrêtez en cas de vertige, douleur à la cheville ou déséquilibre répété.",
    },
  },
  hi: {
    knee_mini_squat: {
      plainLabel: "सीढ़ियों पर घुटने में जकड़न · हल्का झुकाव जाँच",
      cameraTag: "6–8 फ़ीट · तिरछा सामने",
      cameraSetup:
        "फ़ोन को कमर की ऊँचाई पर 6–8 फ़ीट दूर सामने-तिरछे कोण पर रखें, ताकि पूरा शरीर दिखे।",
      safetyProp: "मज़बूत काउंटर या दीवार के पास बिना फिसलने वाले फ़र्श पर खड़े हों।",
      repsAndPace: "3 धीमे, हल्के झुकाव (15–30 सेकंड)",
      steps: [
        "काउंटर के पास पैरों को कंधों के बराबर खोलकर खड़े हों।",
        "घुटनों को धीरे-धीरे थोड़ा ही मोड़ें और उन्हें बीच की उंगलियों की सीध में रखें।",
        "1 सेकंड रुकें, धीरे सीधे खड़े हों और 3 बार दोहराएँ।",
      ],
      skipOrModify: "अस्थिर लग रहा है? एक हाथ काउंटर पर रखें, थोड़ा ही झुकें या रिकॉर्डिंग छोड़ दें।",
      stopIf: "दर्द 3/10 से बढ़े, घुटना अटके या संतुलन बिगड़े तो तुरंत रुकें।",
    },
    shoulder_abduction: {
      plainLabel: "ऊपर हाथ उठाने में परेशानी · कंधा जाँच",
      cameraTag: "5–7 फ़ीट · सीधा सामने",
      cameraSetup:
        "फ़ोन छाती की ऊँचाई पर 5–7 फ़ीट सामने रखें ताकि कमर से ऊपर पूरे हाथ दिखें।",
      safetyProp: "सीधे खड़े हों या मज़बूत कुर्सी पर बैठें, दोनों तरफ़ खुली जगह रखें।",
      repsAndPace: "3 धीमे हाथ उठाव (15–30 सेकंड)",
      steps: [
        "दोनों हाथ शरीर के पास ढीले रखें, कंधे नीचे।",
        "धड़ को झुकाए बिना दोनों हाथ धीरे-धीरे बगल से ऊपर उठाएँ।",
        "चुभन से पहले रुकें, धीरे नीचे लाएँ और 3 बार दोहराएँ।",
      ],
      skipOrModify: "दर्द हो तो बैठकर करें या केवल कंधे की ऊँचाई तक उठाएँ।",
      stopIf: "तेज़ चुभन, हाथ में सुन्नपन या 3/10 से अधिक दर्द पर रुकें।",
    },
    sit_to_stand_5x: {
      plainLabel: "कुर्सी से उठना · पैरों की ताक़त व गिरने का जोखिम",
      cameraTag: "6–8 फ़ीट · बगल से",
      cameraSetup:
        "फ़ोन बगल में 6–8 फ़ीट दूर रखें ताकि पूरी कुर्सी और शरीर दिखाई दे।",
      safetyProp: "दीवार से सटी हुई मज़बूत, बिना पहिये वाली कुर्सी इस्तेमाल करें।",
      repsAndPace: "5 नियंत्रित उठ-बैठ (20–30 सेकंड)",
      steps: [
        "कुर्सी के आगे के हिस्से पर सीधे बैठें, हाथ छाती पर मोड़ें।",
        "धीरे पूरा खड़े हों और बिना झटके के नियंत्रित रूप से बैठें।",
        "5 बार दोहराएँ; ज़रूरत हो तो सुरक्षा के लिए सहारा लें।",
      ],
      skipOrModify: "अस्थिर लगें? ऊँचा तकिया रखें, हाथों का सहारा लें या 1–2 बार में रुक जाएँ।",
      stopIf: "चक्कर, साँस फूलने या 3/10 से अधिक दर्द पर तुरंत रुकें।",
    },
    balance_hold: {
      plainLabel: "खड़े रहने में डगमगाहट · संतुलन जाँच",
      cameraTag: "6–8 फ़ीट · सीधा सामने",
      cameraSetup: "फ़ोन 6–8 फ़ीट सामने रखें ताकि पूरा शरीर और दोनों पैर साफ़ दिखें।",
      safetyProp: "मज़बूत काउंटर या दीवार के ठीक पास बिना फिसलने वाले फ़र्श पर खड़े हों।",
      repsAndPace: "10–20 सेकंड संतुलन (20–30 सेकंड क्लिप)",
      steps: [
        "आँखों के स्तर पर सामने एक स्थिर बिंदु देखें।",
        "एक पैर को दूसरे के ठीक आगे रखें या एक पैर थोड़ा उठाएँ।",
        "10–20 सेकंड रुकें; डगमगाते ही काउंटर छू लें।",
      ],
      skipOrModify: "गिरने का डर हो? पैरों को थोड़ा अलग रखकर उंगलियाँ काउंटर पर टिकाएँ।",
      stopIf: "चक्कर, टखने में दर्द या बार-बार संतुलन खोने पर रुकें।",
    },
  },
  ar: {
    knee_mini_squat: {
      plainLabel: "تيبّس الركبة على الدرج · ثني خفيف",
      cameraTag: "2 م · أمامي مائل",
      cameraSetup:
        "ثبّت الهاتف بارتفاع الخصر على بُعد 2 متر بزاوية أمامية مائلة مع ظهور كامل الجسم وإضاءة جيدة.",
      safetyProp: "قف بجانب طاولة ثابتة أو جدار على أرضية غير زلقة (أزل السجاد المتحرك).",
      repsAndPace: "3 انحناءات بطيئة وخفيفة (15–30 ثانية)",
      steps: [
        "قف بعرض الكتفين بجانب سطح ثابت للدعم الخفيف.",
        "اثنِ الركبتين برفق في مدى مريح مع توجيههما نحو الأصابع الوسطى.",
        "توقف ثانية واحدة ثم قف بسلاسة وكرر 3 مرات.",
      ],
      skipOrModify: "غير متوازن؟ أبقِ يدك على السطح الثابت أو انزل بضعة سنتيمترات فقط.",
      stopIf: "توقف إذا تجاوز الألم 3/10 أو انغلقت الركبة أو اختل التوازن.",
    },
    shoulder_abduction: {
      plainLabel: "صعوبة الوصول للرفوف · رفع الذراعين",
      cameraTag: "1.5–2 م · أمامي مباشر",
      cameraSetup:
        "ثبّت الهاتف بارتفاع الصدر على بُعد 1.5–2 م أمامك لإظهار الكتفين والوركين والوصول الكامل.",
      safetyProp: "قف أو اجلس على كرسي ثابت بدون عجلات مع مساحة فارغة جانباً.",
      repsAndPace: "3 رفعات بطيئة (15–30 ثانية)",
      steps: [
        "ابدأ والذراعان مسترخيتان بجانبك والكتفان للأسفل.",
        "ارفع الذراعين ببطء للجانبين ولأعلى دون إمالة الجذع.",
        "توقف قبل أي ألم أو رفع الكتف، أنزلهما ببطء وكرر 3 مرات.",
      ],
      skipOrModify: "يؤلمك؟ نفّذه جالساً أو ارفع لمستوى الكتف فقط.",
      stopIf: "توقف عند قرصة حادة أو تنميل في الذراع أو ألم فوق 3/10.",
    },
    sit_to_stand_5x: {
      plainLabel: "القيام من الكرسي · قوة الساقين وخطر السقوط",
      cameraTag: "2 م · تصوير جانبي",
      cameraSetup: "ضع الهاتف بجانبك على بُعد 2 متر لإظهار الكرسي بالكامل وجسمك كاملاً.",
      safetyProp: "استخدم كرسياً ثابتاً بدون عجلات ملاصقاً للجدار.",
      repsAndPace: "5 وقفات متزنة (20–30 ثانية)",
      steps: [
        "اجلس قرب مقدمة الكرسي والقدمان مسطحتان والذراعان متقاطعتان.",
        "قف بالكامل ثم اجلس بتحكم دون السقوط على المقعد.",
        "كرر 5 مرات بإيقاع آمن؛ استخدم مساند الذراعين عند الحاجة.",
      ],
      skipOrModify: "غير ثابت؟ استخدم وسادة أعلى أو اسند بيديك أو توقف بعد 1–2 تكرار.",
      stopIf: "توقف فوراً عند دوخة أو ضيق نفس أو ألم فوق 3/10.",
    },
    balance_hold: {
      plainLabel: "عدم اتزان عند الوقوف · فحص التوازن",
      cameraTag: "2 م · أمامي مباشر",
      cameraSetup: "ضع الهاتف أمامك على بُعد 2 متر لإظهار كامل الجسم والقدمين.",
      safetyProp: "قف بجانب سطح ثابت أو جدار على أرضية مستوية مانعة للانزلاق.",
      repsAndPace: "ثبات 10–20 ثانية (مقطع 20–30 ثانية)",
      steps: [
        "ثبّت نظرك على نقطة بمستوى العينين بجانب سطح ثابت.",
        "ضع قدماً أمام الأخرى مباشرة أو ارفع إحدى القدمين قليلاً.",
        "اثبت 10–20 ثانية والمس السطح فوراً عند أي تمايل.",
      ],
      skipOrModify: "قلق من السقوط؟ وسّع المسافة قليلاً مع إبقاء الأصابع على السطح الثابت.",
      stopIf: "توقف عند دوار أو ألم بالكاحل أو فقدان متكرر للتوازن.",
    },
  },
};

export function getLocalizedProtocolGuide(
  protocolId: ProtocolId,
  lang: LanguageCode,
): ProtocolGuide {
  if (lang === "en") return PROTOCOL_GUIDES[protocolId];
  return PROTOCOL_GUIDES_I18N[lang]?.[protocolId] ?? PROTOCOL_GUIDES[protocolId];
}

const GENERIC_DRILL_I18N: Record<Exclude<LanguageCode, "en">, DrillGuide> = {
  es: {
    steps: [
      "Abra primero la guía clínica enlazada abajo para confirmar la postura inicial.",
      "Practique 1–2 repeticiones lentas junto a un mostrador firme o sentado en una silla estable.",
      "Respire con calma y deténgase en cualquier momento si la molestia supera 3/10.",
    ],
    easierOption:
      "Reduzca el movimiento a la mitad, hágalo más lento o espere la revisión de un fisioterapeuta.",
    avoidIf: "Dolor agudo, bloqueo articular, mareos, entumecimiento o hinchazón al día siguiente.",
  },
  fr: {
    steps: [
      "Ouvrez d'abord le guide clinique lié ci-dessous pour vérifier la posture de départ.",
      "Faites 1–2 répétitions lentes près d'un comptoir fixe ou assis sur une chaise stable.",
      "Respirez calmement et stoppez si la gêne dépasse 3/10.",
    ],
    easierOption:
      "Réduisez l'amplitude de moitié, ralentissez le rythme ou attendez l'avis d'un kinésithérapeute.",
    avoidIf: "Douleur vive, blocage, vertige, engourdissement ou gonflement le lendemain.",
  },
  hi: {
    steps: [
      "पहले नीचे दिए गए स्वास्थ्य गाइड को खोलकर सही शुरुआती मुद्रा देख लें।",
      "मज़बूत काउंटर के पास या स्थिर कुर्सी पर बैठकर 1–2 धीमे अभ्यास करें।",
      "साँस सामान्य रखें और असुविधा 3/10 से ऊपर जाने पर तुरंत रुकें।",
    ],
    easierOption: "गति को आधा कर दें, धीरे करें या फ़िज़ियोथेरेपिस्ट की सलाह तक रोक दें।",
    avoidIf: "तेज़ दर्द, जोड़ अटकना, चक्कर, सुन्नपन या अगले दिन सूजन।",
  },
  ar: {
    steps: [
      "افتح الدليل الطبي المرتبط أدناه أولاً للتأكد من وضعية البداية.",
      "جرّب 1–2 تكراراً بطيئاً بجانب سطح ثابت أو جالساً على كرسي مستقر.",
      "تنفّس بهدوء وتوقف فوراً إذا تجاوز الانزعاج 3/10.",
    ],
    easierOption: "قلّل مدى الحركة للنصف أو أبطئ الإيقاع أو أجّل التمرين حتى استشارة المختص.",
    avoidIf: "ألم حاد، انغلاق مفصل، دوخة، تنميل أو تورّم في اليوم التالي.",
  },
};

const CORE_DRILL_I18N: Record<
  Exclude<LanguageCode, "en">,
  Record<string, DrillGuide>
> = {
  es: {
    "heel slide": {
      steps: [
        "Siéntese erguido en silla firme o acuéstese boca arriba con las piernas estiradas.",
        "Deslice lentamente un talón hacia su cuerpo hasta sentir un estiramiento suave sin dolor.",
        "Sostenga 3 segundos respirando normal y deslice el talón de vuelta con control.",
      ],
      easierOption: "Use una toalla debajo del muslo o pie para ayudar a doblar hasta la mitad.",
      avoidIf: "Chasquido agudo, bloqueo, hinchazón rápida o dolor mayor a 3/10.",
    },
    "mini-squat": {
      steps: [
        "Apóyese suavemente en una pared o mostrador firme, pies al ancho de caderas.",
        "Doble las rodillas solo 20–40° manteniendo talones planos y rodillas alineadas.",
        "Haga una pausa breve y empuje parejo con ambos pies para volver a ponerse de pie.",
      ],
      easierOption: "Baje solo unos centímetros con ambas manos apoyadas en un mostrador.",
      avoidIf: "Inestabilidad de rodilla, calor/hinchazón posterior o dolor agudo en rótula.",
    },
    pendulum: {
      steps: [
        "Inclínese ligeramente apoyando la mano sana en una mesa y deje colgar el brazo afectado.",
        "Mueva el peso del cuerpo suavemente para hacer círculos pequeños y relajados.",
        "Cambie de sentido a los 30 segundos manteniendo el hombro y cuello relajados.",
      ],
      easierOption: "Haga balanceos cortos hacia adelante y atrás en lugar de círculos.",
      avoidIf: "Pellizco agudo, mareo al inclinarse u hormigueo en el brazo.",
    },
    "finger walk": {
      steps: [
        "Párese frente a una pared despejada a un brazo de distancia con hombros relajados.",
        "Apoye las yemas de los dedos en la pared y camine lentamente hacia arriba.",
        "Deténgase antes de encoger el hombro o sentir pellizco y baje despacio.",
      ],
      easierOption: "Acérquese un poco a la pared y suba solo hasta la altura del pecho.",
      avoidIf: "Dolor agudo, tensión cervical o molestia que dure más de 2 horas.",
    },
    "sit-to-stand": {
      steps: [
        "Siéntese al frente de una silla firme sin ruedas apoyada en la pared.",
        "Incline el pecho un poco al frente, empuje por los talones y póngase de pie.",
        "Vuelva a sentarse en 2–3 segundos con control, sin dejarse caer.",
      ],
      easierOption: "Use un cojín firme más alto y apóyese en los brazos de la silla.",
      avoidIf: "Mareo al ponerse de pie, opresión en el pecho o rodillas hacia adentro.",
    },
    "knee extension": {
      steps: [
        "Siéntese derecho en una silla firme con la espalda apoyada y pies planos.",
        "Estire lentamente una pierna hasta alinear la espinilla sin bloquear con fuerza.",
        "Sostenga 2 segundos y baje despacio en 3 segundos antes de cambiar.",
      ],
      easierOption: "Suba solo hasta la mitad y mantenga el tobillo relajado.",
      avoidIf: "Dolor agudo tras la rótula, hinchazón o calambre persistente.",
    },
    "tandem stance": {
      steps: [
        "Párese junto a un mostrador firme sobre piso antideslizante con manos cerca.",
        "Ponga un pie justo delante del otro mirando un punto fijo al frente.",
        "Sostenga 10–20 s tocando el mostrador si se tambalea; luego cambie de pie.",
      ],
      easierOption: "Separe ligeramente los pies (semi-tándem) manteniendo apoyo suave.",
      avoidIf: "Vértigo, inestabilidad de tobillo o riesgo de caída estando solo.",
    },
    "weight shift": {
      steps: [
        "Párese junto a un mostrador con un pie medio paso delante del otro.",
        "Pase el peso lentamente al pie delantero hasta despegar suave el talón trasero.",
        "Regrese el peso al pie trasero con calma y repita despacio.",
      ],
      easierOption: "Mantenga ambas manos en el mostrador con un paso más corto.",
      avoidIf: "Vértigo, dolor agudo de tobillo/cadera o pérdida de equilibrio.",
    },
  },
  fr: {
    "heel slide": {
      steps: [
        "Assis droit sur une chaise ferme ou allongé sur le dos, jambes tendues.",
        "Glissez lentement un talon vers vous jusqu'à un léger étirement sans douleur.",
        "Maintenez 3 secondes puis glissez le talon en arrière calmement.",
      ],
      easierOption: "Passez une serviette sous la cuisse ou le pied pour guider le mouvement.",
      avoidIf: "Blocage, claquement vif, gonflement rapide ou douleur > 3/10.",
    },
    "mini-squat": {
      steps: [
        "Appuyez-vous légèrement contre un mur ou un comptoir, pieds largeur de hanches.",
        "Pliez les genoux de 20–40° talons à plat et genoux dans l'axe.",
        "Marquez une pause et poussez également sur les deux pieds pour remonter.",
      ],
      easierOption: "Descendez de quelques centimètres avec les deux mains sur le comptoir.",
      avoidIf: "Genou instable, chaleur/gonflement ensuite ou douleur vive à la rotule.",
    },
    pendulum: {
      steps: [
        "Penchez-vous légèrement main saine sur une table, bras douloureux relâché vers le bas.",
        "Basculez doucement le corps pour créer de petits cercles sans forcer l'épaule.",
        "Inversez le sens après 30 secondes en gardant la nuque détendue.",
      ],
      easierOption: "Faites de petits balancements avant-arrière plutôt que des cercles.",
      avoidIf: "Pincement vif, vertige en se penchant ou fourmillements dans le bras.",
    },
    "finger walk": {
      steps: [
        "Face à un mur dégagé à longueur de bras, épaules basses et détendues.",
        "Posez le bout des doigts sur le mur et montez lentement.",
        "Arrêtez avant de hausser l'épaule puis redescendez doucement.",
      ],
      easierOption: "Approchez-vous du mur et montez seulement jusqu'à la poitrine.",
      avoidIf: "Pincement aigu, tension cervicale ou douleur durant plus de 2 h.",
    },
    "sit-to-stand": {
      steps: [
        "Assis à l'avant d'une chaise stable sans roulettes calée contre un mur.",
        "Penchez légèrement le buste, poussez dans les talons et levez-vous.",
        "Rasseyez-vous en 2–3 secondes avec contrôle sans vous laisser tomber.",
      ],
      easierOption: "Ajoutez un coussin ferme et utilisez les accoudoirs.",
      avoidIf: "Étourdissement au lever, gêne thoracique ou genoux qui rentrent.",
    },
    "knee extension": {
      steps: [
        "Assis droit sur une chaise ferme, dos soutenu et pieds à plat.",
        "Tendez doucement une jambe à l'horizontale sans verrouiller brutalement.",
        "Maintenez 2 secondes puis abaissez lentement sur 3 secondes.",
      ],
      easierOption: "Levez seulement à mi-hauteur avec la cheville détendue.",
      avoidIf: "Douleur vive sous la rotule, gonflement ou crampe persistante.",
    },
    "tandem stance": {
      steps: [
        "Près d'un comptoir fixe sur sol antidérapant, doigts au-dessus du support.",
        "Placez un pied juste devant l'autre, regard fixe droit devant.",
        "Tenez 10–20 s en touchant le support dès que nécessaire puis inversez.",
      ],
      easierOption: "Écartez légèrement les pieds (semi-tandem) avec appui léger.",
      avoidIf: "Vertiges, cheville instable ou risque de chute seul.",
    },
    "weight shift": {
      steps: [
        "Près d'un comptoir, un pied avancé d'un demi-pas.",
        "Transférez doucement le poids vers l'avant jusqu'à décoller le talon arrière.",
        "Revenez lentement sur le pied arrière et répétez calmement.",
      ],
      easierOption: "Gardez les deux mains sur le comptoir et réduisez le pas.",
      avoidIf: "Vertiges, douleur aiguë de cheville/hanche ou perte d'équilibre.",
    },
  },
  hi: {
    "heel slide": {
      steps: [
        "स्थिर कुर्सी पर सीधे बैठें या पीठ के बल लेटकर दोनों पैर सीधे रखें।",
        "एक एड़ी को धीरे-धीरे शरीर की ओर हल्का खिंचाव आने तक खिसकाएँ।",
        "3 सेकंड रुकें और धीरे-धीरे एड़ी वापस सीधी कर लें।",
      ],
      easierOption: "जांघ या पैर के नीचे तौलिया लगाकर हल्के सहारे से आधा ही मोड़ें।",
      avoidIf: "तेज़ आवाज़/अटकन, अचानक सूजन या 3/10 से अधिक दर्द।",
    },
    "mini-squat": {
      steps: [
        "दीवार या मज़बूत काउंटर के पास कूल्हों के बराबर पैर खोलकर खड़े हों।",
        "एड़ियाँ ज़मीन पर रखते हुए घुटनों को केवल 20–40° ही मोड़ें।",
        "पल भर रुकें और दोनों पैरों से समान ज़ोर लगाकर सीधे खड़े हों।",
      ],
      easierOption: "दोनों हाथ काउंटर पर रखकर केवल थोड़ा ही नीचे जाएँ।",
      avoidIf: "घुटना डगमगाना, बाद में सूजन/गर्माहट या तेज़ दर्द।",
    },
    pendulum: {
      steps: [
        "स्वस्थ हाथ मेज़ पर रखकर हल्का झुकें और दर्द वाले हाथ को ढीला लटकाएँ।",
        "कंधे से ज़ोर लगाए बिना शरीर हिलाकर छोटे, शांत घेरे बनाएँ।",
        "30 सेकंड बाद दिशा बदलें और गर्दन ढीली रखें।",
      ],
      easierOption: "पूरे गोल के बजाय हल्का आगे-पीछे झुलाएँ।",
      avoidIf: "तेज़ चुभन, झुकने पर चक्कर या हाथ में झुनझुनी।",
    },
    "finger walk": {
      steps: [
        "खाली दीवार से एक हाथ दूरी पर खड़े हों और कंधे नीचे रखें।",
        "उंगलियाँ दीवार पर रखकर धीरे-धीरे ऊपर चलाएँ।",
        "कंधा उचकने या चुभन से पहले रुकें और धीरे नीचे आएँ।",
      ],
      easierOption: "दीवार के थोड़ा पास खड़े होकर केवल छाती की ऊँचाई तक जाएँ।",
      avoidIf: "तेज़ चुभन, गर्दन खिंचाव या 2 घंटे बाद भी दर्द।",
    },
    "sit-to-stand": {
      steps: [
        "दीवार से सटी स्थिर कुर्सी के आगे हिस्से पर बैठें।",
        "छाती हल्की आगे झुकाएँ, एड़ियों से ज़ोर लगाकर खड़े हों।",
        "झटके बिना 2–3 सेकंड में नियंत्रित रूप से बैठें।",
      ],
      easierOption: "ऊँचा तकिया रखें और कुर्सी के हत्थों का सहारा लें।",
      avoidIf: "खड़े होते ही चक्कर, सीने में भारीपन या घुटने अंदर झुकना।",
    },
    "knee extension": {
      steps: [
        "स्थिर कुर्सी पर पीठ टिकाकर सीधे बैठें और पैर फ़र्श पर रखें।",
        "एक पैर धीरे-धीरे सीधा करें पर घुटने को झटके से लॉक न करें।",
        "2 सेकंड रोकें और 3 सेकंड में धीरे नीचे लाएँ।",
      ],
      easierOption: "पैर आधा ही ऊपर उठाएँ और टखना ढीला रखें।",
      avoidIf: "घुटने के पीछे तेज़ दर्द, सूजन या लगातार ऐंठन।",
    },
    "tandem stance": {
      steps: [
        "काउंटर के पास बिना फिसलने वाले फ़र्श पर खड़े हों, हाथ ऊपर पास रखें।",
        "एक पैर दूसरे के ठीक आगे रखकर सामने स्थिर बिंदु देखें।",
        "10–20 सेकंड रुकें; डगमगाते ही काउंटर छू लें और फिर पैर बदलें।",
      ],
      easierOption: "पैरों को हल्का चौड़ा (सेमी-टैंडम) रखकर उंगलियों का सहारा लें।",
      avoidIf: "चक्कर, टखने में अस्थिरता या अकेले गिरने का डर।",
    },
    "weight shift": {
      steps: [
        "काउंटर के पास एक पैर आधा कदम आगे रखकर खड़े हों।",
        "वज़न धीरे आगे के पैर पर लाएँ जब तक पिछली एड़ी हल्की उठे।",
        "शांत गति से वज़न पीछे लाएँ और फिर दोहराएँ।",
      ],
      easierOption: "दोनों हाथ काउंटर पर रखें और कदम छोटा रखें।",
      avoidIf: "चक्कर, टखने/कूल्हे में तेज़ दर्द या संतुलन खोना।",
    },
  },
  ar: {
    "heel slide": {
      steps: [
        "اجلس معتدلاً على كرسي ثابت أو استلقِ على ظهرك والساقان ممدودتان.",
        "اسحب أحد الكعبين ببطء نحوك حتى تشعر بتمدد خفيف بلا ألم.",
        "اثبت 3 ثوانٍ ثم أعد الكعب ببطء للوضع الأول.",
      ],
      easierOption: "استخدم منشفة تحت الفخذ أو القدم للمساعدة والاكتفاء بنصف المدى.",
      avoidIf: "انغلاق مفصل أو تورّم سريع أو ألم يتجاوز 3/10.",
    },
    "mini-squat": {
      steps: [
        "اسند ظهرك برفق للجدار أو يدك لطاولة ثابتة والقدمان بعرض الورك.",
        "اثنِ الركبتين 20–40° فقط مع ثبات الكعبين واستقامة الركبتين.",
        "توقف لحظة ثم ادفع بكلتا القدمين بالتساوي للوقوف.",
      ],
      easierOption: "انزل بضعة سنتيمترات فقط مع وضع اليدين على سطح ثابت.",
      avoidIf: "انفلات الركبة أو حرارة/تورّم لاحق أو ألم حاد بالرضفة.",
    },
    pendulum: {
      steps: [
        "مل للأمام مع إسناد اليد السليمة على طاولة وترك الذراع المصابة متدلية.",
        "حرّك وزن جسمك بلطف لصنع دوائر صغيرة ومسترخية دون شد الكتف.",
        "اعكس الاتجاه بعد 30 ثانية مع إبقاء الرقبة مسترخية.",
      ],
      easierOption: "استبدل الدوائر بتأرجح قصير للأمام والخلف فقط.",
      avoidIf: "قرصة حادة أو دوخة عند الميل أو تنميل بالذراع.",
    },
    "finger walk": {
      steps: [
        "قف أمام جدار فارغ بمسافة ذراع والكتفان مسترخيان لأسفل.",
        "ضع أطراف أصابعك على الجدار واصعد بها ببطء للأعلى.",
        "توقف قبل رفع الكتف أو الألم ثم انزل ببطء.",
      ],
      easierOption: "اقترب قليلاً من الجدار واصعد لمستوى الصدر فقط.",
      avoidIf: "ألم حاد أو شد بالرقبة أو ألم يستمر أكثر من ساعتين.",
    },
    "sit-to-stand": {
      steps: [
        "اجلس بمقدمة كرسي ثابت بدون عجلات ملاصق للجدار.",
        "مل بصدرك قليلاً للأمام وادفع بالكعبين للوقوف.",
        "عد للجلوس بتحكم خلال 2–3 ثوانٍ دون الارتطام بالمقعد.",
      ],
      easierOption: "ضع وسادة ثابتة أعلى واستخدم مساند اليدين للمساعدة.",
      avoidIf: "دوخة عند الوقوف أو ضيق بالصدر أو ميل الركبتين للداخل.",
    },
    "knee extension": {
      steps: [
        "اجلس معتدلاً على كرسي ثابت والظهر مسنود والقدمان مسطحتان.",
        "مدّ ساقاً واحدة ببطء حتى تستوي دون قفل قوي للركبة.",
        "اثبت ثانيتين ثم أنزل القدم خلال 3 ثوانٍ وبدّل الجانب.",
      ],
      easierOption: "ارفع لنصف المدى فقط مع إبقاء الكاحل مسترخياً.",
      avoidIf: "ألم حاد خلف الرضفة أو تورّم أو تشنّج مستمر.",
    },
    "tandem stance": {
      steps: [
        "قف قرب سطح ثابت على أرضية غير زلقة وأصابعك قريبة منه.",
        "ضع قدماً أمام الأخرى مباشرة مع تثبيت النظر للأمام.",
        "اثبت 10–20 ثانية والمس السطح عند التمايل ثم بدّل القدمين.",
      ],
      easierOption: "وسّع المسافة قليلاً (نصف ترادفي) مع لمس خفيف للسطح.",
      avoidIf: "دوار أو عدم ثبات بالكاحل أو خوف من السقوط بمفردك.",
    },
    "weight shift": {
      steps: [
        "قف بجانب سطح ثابت مع تقديم قدم واحدة نصف خطوة.",
        "انقل وزنك ببطء للقدم الأمامية حتى يرتفع الكعب الخلفي برفق.",
        "ارجع للقدم الخلفية بهدوء وكرر بإيقاع متزن.",
      ],
      easierOption: "أبقِ كلتا اليدين على السطح بخطوة أقصر.",
      avoidIf: "دوار أو ألم حاد بالكاحل/الورك أو فقدان التوازن.",
    },
  },
};

export function getLocalizedDrillGuide(
  title: string,
  protocolId: ProtocolId | undefined,
  lang: LanguageCode,
): DrillGuide {
  if (lang === "en") return getDrillGuide(title, protocolId);
  const lower = title.toLowerCase();
  const map = CORE_DRILL_I18N[lang];
  if (map) {
    for (const [key, guide] of Object.entries(map)) {
      if (lower.includes(key)) return guide;
    }
  }
  return GENERIC_DRILL_I18N[lang] ?? getDrillGuide(title, protocolId);
}
