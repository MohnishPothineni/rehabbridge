import type { LanguageCode } from "./types";

export interface UiStrings {
  stations: [string, string, string, string, string];
  home: {
    heroTitle: string;
    heroLead: string;
    inspectCaseA: string;
    safetyCheckCta: string;
    pickOneHint: string;
    colBay: string;
    colProtocol: string;
    colAction: string;
    openCaseA: string;
    openCaseB: string;
    startScreen: string;
    previewHeading: string;
    leftKnee: string;
    rightKnee: string;
    opticalBand: string;
    intakeHeading: string;
    intakeIntro: string;
    protocolLabel: string;
    ageBandLabel: string;
    ageBandHint: string;
    flagPop: string;
    flagNerve: string;
    flagCalf: string;
    flagPostOp: string;
    flagDizziness: string;
    painLevel: string;
    painNone: string;
    painStopThreshold: string;
    painSevere: string;
    noteLabel: string;
    notePlaceholder: string;
    consentLabel: string;
    stopHeadline: string;
    stopEmergency: string;
    stopSampleLink: string;
    submitting: string;
    openReferralDossier: string;
    beginScreening: string;
    referenceCasesHeading: string;
    referenceCasesIntro: string;
    privacyTitle: string;
    privacyBody: string;
    footerDisclaimer: string;
  };
  guide: {
    heading: string;
    pauseDemo: string;
    playDemo: string;
    cameraFloorHeading: string;
    recordingTipsHeading: string;
    recordingTips: [string, string, string];
    unsureHeading: string;
    check24h: string;
    viewFront: string;
    viewThreeQuarter: string;
    viewSide: string;
    dragToOrbit: string;
    phonePositionTag: string;
  };
  studio: {
    backToBoard: string;
    statusStop: string;
    statusCaution: string;
    statusCleared: string;
    copyLink: string;
    copiedLink: string;
    printPdf: string;
    saveLinkBanner: string;
    tabSummary: string;
    tabEvidence: string;
    tabCare: string;
    stopPanelTitle: string;
    stopPanelBody: string;
    emergencyNowHeading: string;
    emergencySigns: [string, string, string];
    clinicExamLead: string;
    clinicExamBody: string;
    referralActionsOnly: string;
    referralActionsDesc: string;
    bookEvaluation: string;
    emailReferralSummary: string;
    awaitingHeading: string;
    awaitingSubcopy: string;
    chooseClip: string;
    uploadClip: string;
    uploadingClip: string;
    runAnalysis: string;
    analyzingPose: string;
    inspectCaseASample: string;
    deleteBtn: string;
    deletingBtn: string;
    drillsHeading: string;
    drillsHint: string;
    howToDoThis: string;
    easierVersionLabel: string;
    skipAskClinicianLabel: string;
    readIllustratedPrefix: string;
    painRuleHeading: string;
    painDuringLabel: string;
    painNextDayLabel: string;
    painDuring: string;
    painNextDay: string;
    painScaleBack: string;
    clinicianEmailLabel: string;
    clinicianEmailPlaceholder: string;
    skeletonOnlyLabel: string;
    runAll3Care: string;
    dispatchingCare: string;
    scheduleCalendar: string;
    logNotion: string;
    emailGmailReport: string;
    printHandoutTitle: string;
    metricsExplainHeading: string;
    metricDeltaNote: string;
    metricErrorNote: string;
    metricConfidenceNote: string;
    purgeNoticeProtected: string;
    purgeNoticeLive: string;
    purgeExternalNote: string;
    uploadRetakeClip: string;
    startFreshIntake: string;
    retakeChecklistHeading: string;
    retakeChecklistItems: [string, string, string];
    replaceClip: string;
    previewClipLabel: string;
    uploadingPercent: string;
    videoViewLabel: string;
    videoOriginal: string;
    videoSkeleton: string;
    skeletonBadge: string;
    stageViewLabel: string;
    stageMode2d: string;
    stageMode3d: string;
    mannequinBadge: string;
    mannequinFooter: string;
  };
  notFound: {
    title: string;
    body: string;
    metaNote: string;
    returnBoard: string;
    inspectCaseA: string;
  };
  errorPage: {
    title: string;
    body: string;
    retry: string;
    returnBoard: string;
  };
  voice: {
    toggleLabel: string;
    stripLabel: string;
    startListening: string;
    stopListening: string;
    listeningStatus: string;
    readPage: string;
    stopAudio: string;
    autoRead: string;
    inputPlaceholder: string;
    runCommand: string;
    unsupportedMicHint: string;
    readAloudBtn: string;
    stopReadingBtn: string;
    confirmDeletePrompt: string;
  };
  clinicianFinder: {
    heading: string;
    stopHeading: string;
    subheading: string;
    stopSubheading: string;
    placeholder: string;
    searchBtn: string;
    useLocationBtn: string;
    locating: string;
    searching: string;
    filterAuto: string;
    filterPt: string;
    filterOrtho: string;
    filterUrgent: string;
    privacyNote: string;
    callLabel: string;
    phoneUnlisted: string;
    directionsLabel: string;
    websiteLabel: string;
    findWebsiteLabel: string;
    npiProfileLabel: string;
    scheduleVisitBtn: string;
    scheduledBtn: string;
    emptyState: string;
    locationDenied: string;
    fallbackHeading: string;
    summaryJumpBtn: string;
  };
  recorder: {
    openBtn: string;
    modalTitle: string;
    framingCue: string;
    startBtn: string;
    stopBtn: string;
    countdownLabel: string;
    instantLabel: string;
    flipCameraBtn: string;
    rearCamera: string;
    frontCamera: string;
    framingToggle: string;
    voiceCueToggle: string;
    useClipBtn: string;
    retakeBtn: string;
    permissionError: string;
    unsupportedError: string;
    maxDurationNote: string;
  };
}

const EN: UiStrings = {
  stations: ["Safety", "Video", "3D Pose", "Review", "Care"],
  home: {
    heroTitle: "Free movement screening from a short phone video.",
    heroLead:
      "Measure joint range of motion, flag home fall hazards, and review exercises cited from NIH, AAOS, and NHS guidelines. No account required. Videos auto-delete in 24 hours.",
    inspectCaseA: "Inspect Case A",
    safetyCheckCta: "Safety check",
    pickOneHint:
      "Pick the one screen that matches your concern — you do not need to do all four.",
    colBay: "Bay",
    colProtocol: "Movement Protocol",
    colAction: "Action",
    openCaseA: "Open Case A",
    openCaseB: "Open Case B",
    startScreen: "Start screen",
    previewHeading: "Live calibration preview",
    leftKnee: "Left knee",
    rightKnee: "Right knee",
    opticalBand: "Optical band",
    intakeHeading: "15-second safety check",
    intakeIntro:
      "Run before every recording. A code-level safety gate halts exercise drills if any urgent symptom appears—never delegated solely to a language model.",
    protocolLabel: "Movement protocol",
    ageBandLabel: "Age band",
    ageBandHint: "Tailors fall-risk guidance.",
    flagPop: "Sudden pop, snap, or acute trauma before pain started",
    flagNerve: "Radiating nerve pain, numbness, tingling, or foot drop",
    flagCalf: "Sudden calf swelling, redness, or warmth on one side",
    flagPostOp: "Recent surgery without clinician clearance to exercise",
    flagDizziness: "Dizziness, fainting, chest pain, or shortness of breath",
    painLevel: "Pain level today",
    painNone: "0 · None",
    painStopThreshold: "7+ · Triggers referral stop",
    painSevere: "10 · Severe",
    noteLabel: "Optional movement note",
    notePlaceholder: "Example: Right knee feels stiff walking downstairs.",
    consentLabel:
      "I consent to video processing for movement screening. Uploaded clips auto-delete after 24 hours and can be purged anytime.",
    stopHeadline: "Pause exercise and consult a licensed clinician.",
    stopEmergency:
      "Call emergency services (e.g., 911 or your local emergency number) right away for chest pain, shortness of breath, fainting, groin numbness/bowel-bladder loss, or inability to bear weight.",
    stopSampleLink: "View sample referral dossier (Case C)",
    submitting: "Running safety gate...",
    openReferralDossier: "Open referral dossier",
    beginScreening: "Begin screening",
    referenceCasesHeading: "Reference cases",
    referenceCasesIntro:
      "Open any pre-built synthetic dossier in under one second to inspect the Digital Goniometer, public-health citations, safety stop screen, and cloud pipeline trace.",
    privacyTitle: "Privacy by default:",
    privacyBody:
      "Raw videos use a 24-hour auto-expiry policy on Nebius Object Storage, one-click deletion removes session records immediately, and clinician exports default to skeleton-only metrics without home backgrounds.",
    footerDisclaimer: "Screening and educational aid only — not a medical diagnosis.",
  },
  guide: {
    heading: "How to perform & film this screen",
    pauseDemo: "Pause demo",
    playDemo: "Play demo",
    cameraFloorHeading: "Camera & floor setup",
    recordingTipsHeading: "Recording tips (phone & 30 MB limit)",
    recordingTips: [
      "Record at 1080p or 720p with the rear camera (avoids selfie left/right mirroring; 4K .MOV clips exceed 30 MB in ~10 seconds).",
      "Wear fitted clothing contrasting the wall and face a bright light or window (avoid harsh backlight behind you).",
      "Prop your phone steady at waist/chest height; on mobile, tapping choose clip lets you record or pick from your gallery.",
    ],
    unsureHeading: "Unsure or unsteady?",
    check24h:
      "24-hour check: if joint pain or swelling is worse tomorrow, pause and check with a clinician.",
    viewFront: "Front",
    viewThreeQuarter: "3/4",
    viewSide: "Side",
    dragToOrbit: "Drag to orbit",
    phonePositionTag: "PHONE",
  },
  studio: {
    backToBoard: "Back to triage board",
    statusStop: "SAFETY STOP",
    statusCaution: "CAUTION",
    statusCleared: "CLEARED",
    copyLink: "Copy link",
    copiedLink: "Copied",
    printPdf: "Print / Save PDF",
    saveLinkBanner:
      "No account was created—closing this tab loses this private URL. Copy the link or print before leaving (clips auto-delete in 24h).",
    tabSummary: "Summary",
    tabEvidence: "Evidence",
    tabCare: "Care Plan",
    stopPanelTitle: "Movement recording halted before GPU analysis",
    stopPanelBody:
      "The deterministic safety check stopped this session because of acute symptoms. No video was uploaded to Nebius Object Storage, and 0 GPU seconds were billed.",
    emergencyNowHeading:
      "Call emergency services right now (e.g., 911 or local emergency number) if you notice:",
    emergencySigns: [
      "Chest pain, sudden shortness of breath, fainting, or dizziness—especially with calf swelling",
      "Loss of bowel or bladder control, or new numbness in the groin or both legs",
      "Visibly deformed joint, open wound, or sudden inability to bear any weight on the leg",
    ],
    clinicExamLead: "Otherwise, arrange a prompt in-person clinic exam:",
    clinicExamBody: "use the referral actions on the right while keeping exercise paused.",
    referralActionsOnly: "Clinician referral actions only",
    referralActionsDesc:
      "Exercise reminders and workouts are withheld on safety-stop sessions. Only clinician referral and appointment tools remain available.",
    bookEvaluation: "Book in-person clinician evaluation",
    emailReferralSummary: "Email red-flag summary to clinician",
    awaitingHeading: "Safety check cleared — ready for your movement clip",
    awaitingSubcopy:
      "Upload a 15–30 second MP4 or MOV clip (up to 30 MB). Files go directly via short-lived signed PUT URL with 24-hour auto-delete expiry.",
    chooseClip: "Choose MP4 or MOV clip",
    uploadClip: "Upload movement clip",
    uploadingClip: "Uploading clip...",
    runAnalysis: "Run 3D pose analysis",
    analyzingPose: "Analyzing 3D pose...",
    inspectCaseASample: "Inspect Case A sample",
    deleteBtn: "Delete My Video & Data Now",
    deletingBtn: "Deleting...",
    drillsHeading: "Recommended low-risk drills",
    drillsHint:
      "Not sure how to do a drill? Expand How to do this below, stay at or under 3/10 discomfort, or bring the clinician questions to a PT.",
    howToDoThis: "How to do this (3 steps) & easier version",
    easierVersionLabel: "Easier version:",
    skipAskClinicianLabel: "Skip & ask a clinician if:",
    readIllustratedPrefix: "Read illustrated guide on",
    painRuleHeading: "During & next-day pain rule (24-hour check)",
    painDuringLabel: "During:",
    painNextDayLabel: "Next 24h:",
    painDuring:
      "Keep discomfort at or below 3/10—mild muscle work or stretch is fine; stop right away on sharp pain, pinching, locking, or dizziness.",
    painNextDay: "Within 24 hours: mild muscle warmth that eases quickly is normal.",
    painScaleBack:
      "If joint swelling, stiffness, or pain is worse the next morning, cut reps and range in half—or pause until a physical therapist evaluates you.",
    clinicianEmailLabel: "Clinician email (optional)",
    clinicianEmailPlaceholder: "clinician@clinic.org (defaults to demo inbox)",
    skeletonOnlyLabel: "Skeleton-only clinician email (excludes raw home background video)",
    runAll3Care: "Run all 3 care actions",
    dispatchingCare: "Dispatching care actions...",
    scheduleCalendar: "Schedule daily reminders (Google Calendar)",
    logNotion: "Log ROM recovery tracker (Notion)",
    emailGmailReport: "Email skeleton-only clinician report (Gmail)",
    printHandoutTitle: "RehabBridge Clinician Screening Handout",
    metricsExplainHeading: "How to read these numbers",
    metricDeltaNote:
      "Side difference (Δ): how far apart left and right peaks are; over ~10° (or pelvic tilt > 5°) is worth noting with a clinician.",
    metricErrorNote:
      "Optical band (±4°): a phone camera estimates angles within roughly ±4°—not a clinic x-ray or physical goniometer.",
    metricConfidenceNote:
      "Keypoint confidence (0.00–1.00): how clearly the camera tracked your joints (under 0.65 triggers a retake instead of guessing).",
    purgeNoticeProtected: "Protected reference case — read-only so every judge sees it.",
    purgeNoticeLive:
      "Uploaded clips auto-expire in 24 hours. Deleting removes RehabBridge's stored files and session record, not emails or calendar events already sent to external accounts.",
    purgeExternalNote:
      "Any emails, Notion pages, or calendar events you already exported remain in those external accounts.",
    uploadRetakeClip: "Upload a retake clip",
    startFreshIntake: "Start fresh intake",
    retakeChecklistHeading: "Retake framing checklist",
    retakeChecklistItems: [
      "Face a bright light or window; avoid harsh backlighting behind you.",
      "Stand 6–8 ft back so your full body (head to ankles) stays in frame.",
      "Prop your phone steady at waist/chest height on a fixed surface.",
    ],
    replaceClip: "Choose a different clip",
    previewClipLabel: "Local clip preview — confirm full body & lighting before uploading",
    uploadingPercent: "Uploading clip",
    videoViewLabel: "Video:",
    videoOriginal: "Original clip",
    videoSkeleton: "Skeleton-only preview",
    skeletonBadge: "Skeleton-only preview · no home background",
    stageViewLabel: "View:",
    stageMode2d: "2D Overlay",
    stageMode3d: "3D Mannequin",
    mannequinBadge: "Angle-driven 3D mannequin",
    mannequinFooter: "Drag to orbit · Angle-driven 3D model",
  },
  notFound: {
    title: "Screening session unavailable",
    body: "Private session links and uploaded clips auto-delete after 24 hours, or immediately when you click Delete My Video & Data Now. Check your link or start a new screening.",
    metaNote: "HTTP 404 · 24h auto-expiry or manual purge",
    returnBoard: "Return to triage board",
    inspectCaseA: "Inspect Case A sample",
  },
  errorPage: {
    title: "Something interrupted this screen",
    body: "Your privacy settings are intact. Try reloading this view or return to the triage board.",
    retry: "Try again",
    returnBoard: "Return to triage board",
  },
  voice: {
    toggleLabel: "Voice",
    stripLabel: "Hands-free voice control",
    startListening: "Speak",
    stopListening: "Stop listening",
    listeningStatus: "Listening...",
    readPage: "Read page",
    stopAudio: "Stop audio",
    autoRead: "Auto-read",
    inputPlaceholder: "Say or type a command (e.g., 'Pain 2, shoulder test' or 'Open Evidence')",
    runCommand: "Run",
    unsupportedMicHint:
      "Microphone speech-to-text is unavailable in this browser; type commands below or use Read page.",
    readAloudBtn: "Read aloud",
    stopReadingBtn: "Stop reading",
    confirmDeletePrompt:
      "Say or type 'confirm delete' to permanently delete your video and session data.",
  },
  clinicianFinder: {
    heading: "Find care near me",
    stopHeading: "Find urgent or orthopedic care near me",
    subheading:
      "RehabBridge screens movement but does not diagnose. Search licensed clinics nearby by ZIP code, city, or GPS.",
    stopSubheading:
      "Safety stop active — locate a nearby urgent care or orthopedic clinic for an in-person exam.",
    placeholder: "ZIP code or city, state (e.g., 94107)",
    searchBtn: "Search clinics",
    useLocationBtn: "Use my location",
    locating: "Locating...",
    searching: "Searching...",
    filterAuto: "Matched",
    filterPt: "Physical therapy",
    filterOrtho: "Orthopedics",
    filterUrgent: "Urgent care",
    privacyNote:
      "Privacy: your ZIP or GPS coordinates are used only for this lookup and are never saved or sent to AI models.",
    callLabel: "Call",
    phoneUnlisted: "Phone unlisted",
    directionsLabel: "Directions",
    websiteLabel: "Website",
    findWebsiteLabel: "Find website",
    npiProfileLabel: "NPI Profile",
    scheduleVisitBtn: "Schedule visit reminder",
    scheduledBtn: "Reminder added",
    emptyState:
      "No matching clinics returned for this area. Try another filter or use an official directory below.",
    locationDenied:
      "Location permission was unavailable. Enter a ZIP code or city instead.",
    fallbackHeading: "Official directories",
    summaryJumpBtn: "Find a physical therapist or clinic near me",
  },
  recorder: {
    openBtn: "Record with camera",
    modalTitle: "Record movement clip",
    framingCue: "Keep head to ankles inside the guide box (6–8 ft back)",
    startBtn: "Start recording",
    stopBtn: "Stop recording",
    countdownLabel: "5s countdown",
    instantLabel: "Instant",
    flipCameraBtn: "Switch camera",
    rearCamera: "Rear camera",
    frontCamera: "Front camera",
    framingToggle: "Framing guide",
    voiceCueToggle: "Spoken cues",
    useClipBtn: "Use this clip",
    retakeBtn: "Retake",
    permissionError:
      "Camera access was denied or no camera was detected. Grant permission or use Choose MP4 or MOV clip instead.",
    unsupportedError:
      "In-browser recording is unavailable in this browser. Use Choose MP4 or MOV clip instead.",
    maxDurationNote: "720p · max 30s (stays under 30 MB)",
  },
};

const ES: UiStrings = {
  stations: ["Seguridad", "Video", "Pose 3D", "Revisión", "Cuidado"],
  home: {
    heroTitle: "Evaluación de movimiento gratuita desde un video corto.",
    heroLead:
      "Mida el rango articular, detecte riesgos de caída en casa y revise ejercicios respaldados por NIH, AAOS y NHS. Sin cuenta. Los videos se borran en 24 horas.",
    inspectCaseA: "Ver Caso A",
    safetyCheckCta: "Control de seguridad",
    pickOneHint:
      "Elija solo la prueba que coincida con su molestia — no necesita hacer las cuatro.",
    colBay: "Bahía",
    colProtocol: "Protocolo de movimiento",
    colAction: "Acción",
    openCaseA: "Abrir Caso A",
    openCaseB: "Abrir Caso B",
    startScreen: "Iniciar prueba",
    previewHeading: "Vista previa de calibración",
    leftKnee: "Rodilla izq.",
    rightKnee: "Rodilla der.",
    opticalBand: "Margen óptico",
    intakeHeading: "Verificación de seguridad de 15 segundos",
    intakeIntro:
      "Ejecútela antes de grabar. Un filtro de código detiene los ejercicios si hay síntomas urgentes, sin depender solo de un modelo de lenguaje.",
    protocolLabel: "Protocolo de movimiento",
    ageBandLabel: "Rango de edad",
    ageBandHint: "Ajusta la guía de caídas.",
    flagPop: "Chasquido repentino o golpe agudo antes del dolor",
    flagNerve: "Dolor nervioso irradiado, entumecimiento, hormigueo o debilidad",
    flagCalf: "Hinchazón, enrojecimiento o calor repentino en una pantorrilla",
    flagPostOp: "Cirugía reciente sin alta médica para hacer ejercicio",
    flagDizziness: "Mareo, desmayo, dolor en el pecho o falta de aire",
    painLevel: "Nivel de dolor hoy",
    painNone: "0 · Ninguno",
    painStopThreshold: "7+ · Activa pausa médica",
    painSevere: "10 · Severo",
    noteLabel: "Nota opcional sobre el movimiento",
    notePlaceholder: "Ejemplo: La rodilla derecha está rígida al bajar escaleras.",
    consentLabel:
      "Consiento el procesamiento del video para esta evaluación. Los clips se borran automáticamente tras 24 horas y pueden eliminarse en cualquier momento.",
    stopHeadline: "Detenga el ejercicio y consulte a un profesional.",
    stopEmergency:
      "Llame a emergencias (ej., 911 o su número local) de inmediato si hay dolor en el pecho, falta de aire, desmayo, pérdida de control de esfínteres o imposibilidad de apoyar peso.",
    stopSampleLink: "Ver expediente de referencia (Caso C)",
    submitting: "Verificando seguridad...",
    openReferralDossier: "Abrir remisión médica",
    beginScreening: "Comenzar evaluación",
    referenceCasesHeading: "Casos de referencia",
    referenceCasesIntro:
      "Abra cualquier expediente sintético en menos de un segundo para inspeccionar el goniómetro digital, las citas médicas y el registro de seguridad.",
    privacyTitle: "Privacidad por defecto:",
    privacyBody:
      "Los videos expiran en 24 horas en Nebius Object Storage, la eliminación inmediata borra el registro y el correo al clínico usa solo el esqueleto sin fondo doméstico.",
    footerDisclaimer: "Solo ayuda educativa y de evaluación — no es un diagnóstico médico.",
  },
  guide: {
    heading: "Cómo realizar y grabar esta prueba",
    pauseDemo: "Pausar demo",
    playDemo: "Reproducir demo",
    cameraFloorHeading: "Cámara y preparación del piso",
    recordingTipsHeading: "Consejos de grabación (celular y límite de 30 MB)",
    recordingTips: [
      "Grabe en 1080p o 720p con la cámara trasera (evita el espejo izq./der. de selfie; los videos 4K .MOV superan 30 MB en ~10 s).",
      "Use ropa ajustada que contraste con la pared y mire hacia una luz brillante o ventana (evite contraluz detrás de usted).",
      "Apoye el celular firme a la altura de la cintura/pecho; en móvil, puede grabar directo o elegir de su galería.",
    ],
    unsureHeading: "¿Inseguro o inestable?",
    check24h:
      "Control de 24 h: si el dolor o la hinchazón empeoran mañana, haga una pausa y consulte a un clínico.",
    viewFront: "Frente",
    viewThreeQuarter: "3/4",
    viewSide: "Perfil",
    dragToOrbit: "Arrastrar para girar",
    phonePositionTag: "TELÉFONO",
  },
  studio: {
    backToBoard: "Volver al tablero",
    statusStop: "PAUSA DE SEGURIDAD",
    statusCaution: "PRECAUCIÓN",
    statusCleared: "APROBADO",
    copyLink: "Copiar enlace",
    copiedLink: "Copiado",
    printPdf: "Imprimir / PDF",
    saveLinkBanner:
      "No se creó una cuenta: cerrar esta pestaña pierde este enlace privado. Copie el enlace o imprima antes de salir (los clips se borran en 24 h).",
    tabSummary: "Resumen",
    tabEvidence: "Evidencia",
    tabCare: "Plan de cuidado",
    stopPanelTitle: "Grabación detenida antes del análisis GPU",
    stopPanelBody:
      "La verificación de seguridad detuvo esta sesión por síntomas agudos. No se subió ningún video y se facturaron 0 segundos de GPU.",
    emergencyNowHeading:
      "Llame a emergencias ahora mismo (ej., 911 o su número local) si nota:",
    emergencySigns: [
      "Dolor en el pecho, falta de aire súbita, desmayo o mareo — sobre todo con hinchazón en la pantorrilla",
      "Pérdida de control intestinal/vesical o entumecimiento nuevo en la ingle o ambas piernas",
      "Articulación deformada, herida abierta o imposibilidad súbita de apoyar peso",
    ],
    clinicExamLead: "De lo contrario, coordine una evaluación presencial pronta:",
    clinicExamBody: "use las acciones de remisión a la derecha y mantenga el ejercicio en pausa.",
    referralActionsOnly: "Solo acciones de remisión clínica",
    referralActionsDesc:
      "Los recordatorios de ejercicio están bloqueados en sesiones detenidas. Solo se permiten herramientas de remisión y cita médica.",
    bookEvaluation: "Reservar evaluación presencial",
    emailReferralSummary: "Enviar resumen de alerta al clínico",
    awaitingHeading: "Seguridad aprobada — listo para su video",
    awaitingSubcopy:
      "Suba un clip MP4 o MOV de 15–30 segundos (máx. 30 MB). Se envía por URL firmada PUT con borrado automático en 24 horas.",
    chooseClip: "Elegir clip MP4 o MOV",
    uploadClip: "Subir video de movimiento",
    uploadingClip: "Subiendo clip...",
    runAnalysis: "Ejecutar análisis 3D",
    analyzingPose: "Analizando pose 3D...",
    inspectCaseASample: "Ver ejemplo Caso A",
    deleteBtn: "Eliminar mi video y datos ahora",
    deletingBtn: "Eliminando...",
    drillsHeading: "Ejercicios de bajo riesgo recomendados",
    drillsHint:
      "¿No sabe cómo hacer un ejercicio? Despliegue Cómo hacerlo abajo, mantenga la molestia en 3/10 o menos, o consulte a un fisioterapeuta.",
    howToDoThis: "Cómo hacerlo (3 pasos) y versión más fácil",
    easierVersionLabel: "Versión más fácil:",
    skipAskClinicianLabel: "Omita y consulte a un clínico si:",
    readIllustratedPrefix: "Ver guía ilustrada en",
    painRuleHeading: "Regla de dolor durante y al día siguiente (24 h)",
    painDuringLabel: "Durante:",
    painNextDayLabel: "Próx. 24 h:",
    painDuring:
      "Mantenga la molestia en 3/10 o menos; deténgase de inmediato ante dolor agudo, bloqueo o mareo.",
    painNextDay: "En 24 horas: un calor muscular leve que cede rápido es normal.",
    painScaleBack:
      "Si la hinchazón, rigidez o dolor empeoran a la mañana siguiente, reduzca repeticiones a la mitad o haga una pausa.",
    clinicianEmailLabel: "Correo del clínico (opcional)",
    clinicianEmailPlaceholder: "clinico@clinica.org (por defecto correo demo)",
    skeletonOnlyLabel: "Correo solo con esqueleto (excluye video original del hogar)",
    runAll3Care: "Ejecutar las 3 acciones de cuidado",
    dispatchingCare: "Enviando acciones...",
    scheduleCalendar: "Programar recordatorios diarios (Google Calendar)",
    logNotion: "Registrar progreso ROM (Notion)",
    emailGmailReport: "Enviar informe solo esqueleto al clínico (Gmail)",
    printHandoutTitle: "Hoja de evaluación clínica RehabBridge",
    metricsExplainHeading: "Cómo leer estas cifras",
    metricDeltaNote:
      "Diferencia entre lados (Δ): separación entre pico izquierdo y derecho; > ~10° (o inclinación pélvica > 5°) conviene revisarlo.",
    metricErrorNote:
      "Margen óptico (±4°): la cámara del celular estima ángulos con ±4° aprox., no reemplaza una medición clínica.",
    metricConfidenceNote:
      "Confianza (0.00–1.00): claridad de rastreo articular (< 0.65 pide repetir el video en lugar de adivinar).",
    purgeNoticeProtected: "Caso de referencia protegido — solo lectura.",
    purgeNoticeLive:
      "Los clips expiran en 24 h. Eliminar borra los archivos y datos de RehabBridge, no correos ni eventos ya enviados a cuentas externas.",
    purgeExternalNote:
      "Los correos, páginas de Notion o eventos de calendario ya exportados permanecen en esas cuentas externas.",
    uploadRetakeClip: "Subir un nuevo clip",
    startFreshIntake: "Iniciar nueva evaluación",
    retakeChecklistHeading: "Lista de encuadre para repetir",
    retakeChecklistItems: [
      "Mire hacia una luz brillante o ventana; evite el contraluz detrás de usted.",
      "Ubíquese a 2–2,5 m para que todo el cuerpo (cabeza a tobillos) quede dentro.",
      "Apoye el celular firme a la altura de la cintura/pecho en una superficie fija.",
    ],
    replaceClip: "Elegir otro clip",
    previewClipLabel: "Vista previa local — confirme cuerpo completo e iluminación antes de subir",
    uploadingPercent: "Subiendo clip",
    videoViewLabel: "Video:",
    videoOriginal: "Clip original",
    videoSkeleton: "Vista solo esqueleto",
    skeletonBadge: "Vista solo esqueleto · sin fondo doméstico",
    stageViewLabel: "Vista:",
    stageMode2d: "Vista 2D",
    stageMode3d: "Maniquí 3D",
    mannequinBadge: "Maniquí 3D guiado por ángulos",
    mannequinFooter: "Arrastrar para girar · Modelo 3D por ángulos",
  },
  notFound: {
    title: "Sesión de evaluación no disponible",
    body: "Los enlaces privados y los videos se borran automáticamente tras 24 horas o de inmediato al eliminar sus datos. Revise el enlace o inicie una nueva evaluación.",
    metaNote: "HTTP 404 · Expiración 24 h o borrado manual",
    returnBoard: "Volver al tablero",
    inspectCaseA: "Ver ejemplo Caso A",
  },
  errorPage: {
    title: "Algo interrumpió esta pantalla",
    body: "Su configuración de privacidad está intacta. Intente recargar esta vista o vuelva al tablero.",
    retry: "Intentar de nuevo",
    returnBoard: "Volver al tablero",
  },
  voice: {
    toggleLabel: "Voz",
    stripLabel: "Control por voz manos libres",
    startListening: "Hablar",
    stopListening: "Detener micrófono",
    listeningStatus: "Escuchando...",
    readPage: "Leer página",
    stopAudio: "Detener audio",
    autoRead: "Auto-lectura",
    inputPlaceholder: "Diga o escriba una orden (ej., 'pain 2, shoulder test' o 'open Evidence')",
    runCommand: "Ejecutar",
    unsupportedMicHint:
      "El reconocimiento de voz no está disponible en este navegador; escriba órdenes abajo o use Leer página.",
    readAloudBtn: "Leer en voz alta",
    stopReadingBtn: "Detener lectura",
    confirmDeletePrompt:
      "Diga o escriba 'confirm delete' para eliminar permanentemente su video y datos.",
  },
  clinicianFinder: {
    heading: "Buscar atención cerca de mí",
    stopHeading: "Buscar atención urgente u ortopédica cercana",
    subheading:
      "RehabBridge evalúa movimiento pero no diagnostica. Busque clínicas cercanas por código postal, ciudad o GPS.",
    stopSubheading:
      "Pausa de seguridad activa: ubique un centro urgente u ortopédico para una revisión presencial.",
    placeholder: "Código postal o ciudad (ej., 94107)",
    searchBtn: "Buscar clínicas",
    useLocationBtn: "Usar mi ubicación",
    locating: "Ubicando...",
    searching: "Buscando...",
    filterAuto: "Sugerida",
    filterPt: "Fisioterapia",
    filterOrtho: "Ortopedia",
    filterUrgent: "Urgencias",
    privacyNote:
      "Privacidad: su código postal o GPS se usa solo para esta búsqueda y nunca se guarda ni se envía a IA.",
    callLabel: "Llamar",
    phoneUnlisted: "Sin teléfono",
    directionsLabel: "Cómo llegar",
    websiteLabel: "Sitio web",
    findWebsiteLabel: "Buscar sitio web",
    npiProfileLabel: "Perfil NPI",
    scheduleVisitBtn: "Programar recordatorio",
    scheduledBtn: "Recordatorio agregado",
    emptyState:
      "No se encontraron clínicas para esta zona. Pruebe otro filtro o use un directorio oficial abajo.",
    locationDenied:
      "No se pudo obtener su ubicación. Ingrese un código postal o ciudad.",
    fallbackHeading: "Directorios oficiales",
    summaryJumpBtn: "Buscar fisioterapeuta o clínica cerca de mí",
  },
  recorder: {
    openBtn: "Grabar con cámara",
    modalTitle: "Grabar clip de movimiento",
    framingCue: "Mantenga de la cabeza a los tobillos dentro del recuadro (2–2,5 m)",
    startBtn: "Iniciar grabación",
    stopBtn: "Detener grabación",
    countdownLabel: "Cuenta de 5 s",
    instantLabel: "Inmediato",
    flipCameraBtn: "Cambiar cámara",
    rearCamera: "Cámara trasera",
    frontCamera: "Cámara frontal",
    framingToggle: "Guía de encuadre",
    voiceCueToggle: "Avisos por voz",
    useClipBtn: "Usar este clip",
    retakeBtn: "Repetir",
    permissionError:
      "Se denegó el acceso a la cámara o no se detectó ninguna. Conceda permiso o elija un archivo MP4/MOV.",
    unsupportedError:
      "La grabación en el navegador no está disponible. Use Elegir clip MP4 o MOV.",
    maxDurationNote: "720p · máx. 30 s (menos de 30 MB)",
  },
};

const FR: UiStrings = {
  stations: ["Sécurité", "Vidéo", "Pose 3D", "Bilan", "Suivi"],
  home: {
    heroTitle: "Évaluation gratuite du mouvement à partir d'une courte vidéo.",
    heroLead:
      "Mesurez l'amplitude articulaire, repérez les risques de chute à domicile et consultez des exercices issus de NIH, AAOS et NHS. Sans compte. Suppression sous 24 h.",
    inspectCaseA: "Voir le Cas A",
    safetyCheckCta: "Bilan sécurité",
    pickOneHint:
      "Choisissez uniquement le test qui correspond à votre gêne — inutile de faire les quatre.",
    colBay: "Poste",
    colProtocol: "Protocole de mouvement",
    colAction: "Action",
    openCaseA: "Ouvrir Cas A",
    openCaseB: "Ouvrir Cas B",
    startScreen: "Démarrer",
    previewHeading: "Aperçu de calibration",
    leftKnee: "Genou gauche",
    rightKnee: "Genou droit",
    opticalBand: "Marge optique",
    intakeHeading: "Contrôle sécurité de 15 secondes",
    intakeIntro:
      "À faire avant chaque vidéo. Un garde-fou déterministe bloque les exercices en cas de symptôme urgent, sans dépendre uniquement d'un modèle IA.",
    protocolLabel: "Protocole de mouvement",
    ageBandLabel: "Tranche d'âge",
    ageBandHint: "Adapte le risque de chute.",
    flagPop: "Craquement soudain ou traumatisme aigu avant la douleur",
    flagNerve: "Douleur nerveuse irradiante, engourdissement ou faiblesse",
    flagCalf: "Gonflement, rougeur ou chaleur soudaine d'un mollet",
    flagPostOp: "Chirurgie récente sans accord médical pour l'exercice",
    flagDizziness: "Vertiges, malaise, douleur thoracique ou essoufflement",
    painLevel: "Douleur aujourd'hui",
    painNone: "0 · Aucune",
    painStopThreshold: "7+ · Déclenche l'arrêt",
    painSevere: "10 · Sévère",
    noteLabel: "Note de mouvement (facultatif)",
    notePlaceholder: "Exemple : Genou droit raide en descendant les escaliers.",
    consentLabel:
      "J'accepte le traitement vidéo pour cette évaluation. Les clips sont supprimés automatiquement après 24 heures et effaçables à tout moment.",
    stopHeadline: "Arrêtez l'exercice et consultez un clinicien.",
    stopEmergency:
      "Appelez les urgences (ex. 15/112/911) immédiatement en cas de douleur thoracique, essoufflement, malaise, perte de contrôle sphinctérien ou appui impossible.",
    stopSampleLink: "Voir un dossier d'alerte (Cas C)",
    submitting: "Vérification en cours...",
    openReferralDossier: "Ouvrir le dossier de suivi",
    beginScreening: "Commencer l'évaluation",
    referenceCasesHeading: "Cas de référence",
    referenceCasesIntro:
      "Ouvrez un dossier synthétique instantané pour explorer le goniomètre numérique, les citations cliniques et l'arrêt sécurité.",
    privacyTitle: "Confidentialité par défaut :",
    privacyBody:
      "Les vidéos expirent après 24 h sur Nebius Object Storage, la suppression immédiate efface tout et l'export clinicien n'inclut que le squelette.",
    footerDisclaimer: "Outil d'évaluation et d'éducation uniquement — pas un diagnostic médical.",
  },
  guide: {
    heading: "Comment effectuer et filmer ce test",
    pauseDemo: "Pause démo",
    playDemo: "Lire démo",
    cameraFloorHeading: "Caméra et préparation du sol",
    recordingTipsHeading: "Conseils vidéo (téléphone et limite 30 Mo)",
    recordingTips: [
      "Filmez en 1080p ou 720p avec la caméra arrière (évite l'effet miroir selfie ; la 4K .MOV dépasse 30 Mo en ~10 s).",
      "Portez des vêtements ajustés contrastant avec le mur face à une lumière vive (évitez le contre-jour).",
      "Calez le téléphone à hauteur de taille/poitrine ; sur mobile, vous pouvez filmer ou choisir depuis la galerie.",
    ],
    unsureHeading: "Incertain ou instable ?",
    check24h:
      "Contrôle 24 h : si la douleur ou le gonflement augmente demain, faites une pause et consultez.",
    viewFront: "Face",
    viewThreeQuarter: "3/4",
    viewSide: "Profil",
    dragToOrbit: "Glisser pour pivoter",
    phonePositionTag: "TÉLÉPHONE",
  },
  studio: {
    backToBoard: "Retour au tableau",
    statusStop: "ARRÊT SÉCURITÉ",
    statusCaution: "PRUDENCE",
    statusCleared: "VALIDÉ",
    copyLink: "Copier le lien",
    copiedLink: "Copié",
    printPdf: "Imprimer / PDF",
    saveLinkBanner:
      "Aucun compte créé : fermer cet onglet fait perdre ce lien privé. Copiez le lien ou imprimez avant de partir (vidéos supprimées sous 24 h).",
    tabSummary: "Résumé",
    tabEvidence: "Preuves",
    tabCare: "Plan de soin",
    stopPanelTitle: "Enregistrement arrêté avant l'analyse GPU",
    stopPanelBody:
      "Le contrôle sécurité a bloqué cette séance pour symptômes aigus. Aucune vidéo n'a été téléversée et 0 seconde GPU n'a été facturée.",
    emergencyNowHeading:
      "Appelez les urgences immédiatement (ex. 15/112/911) si vous observez :",
    emergencySigns: [
      "Douleur thoracique, essoufflement soudain, malaise ou vertiges — surtout avec un mollet gonflé",
      "Perte de contrôle urinaire/fécale ou nouvel engourdissement à l'aine ou aux deux jambes",
      "Articulation déformée, plaie ouverte ou impossibilité soudaine de poser le pied",
    ],
    clinicExamLead: "Sinon, prévoyez un examen clinique en présentiel :",
    clinicExamBody: "utilisez les actions de référence à droite tout en suspendant l'exercice.",
    referralActionsOnly: "Actions d'orientation clinique uniquement",
    referralActionsDesc:
      "Les rappels d'exercices sont bloqués sur les séances arrêtées. Seuls les outils d'orientation médicale restent actifs.",
    bookEvaluation: "Réserver une évaluation clinique",
    emailReferralSummary: "Envoyer le résumé d'alerte au clinicien",
    awaitingHeading: "Contrôle validé — prêt pour votre vidéo",
    awaitingSubcopy:
      "Téléversez un clip MP4 ou MOV de 15–30 s (max. 30 Mo) via URL signée PUT avec suppression automatique sous 24 h.",
    chooseClip: "Choisir un clip MP4 ou MOV",
    uploadClip: "Téléverser le clip",
    uploadingClip: "Téléversement...",
    runAnalysis: "Lancer l'analyse 3D",
    analyzingPose: "Analyse 3D en cours...",
    inspectCaseASample: "Voir l'exemple Cas A",
    deleteBtn: "Supprimer ma vidéo et mes données",
    deletingBtn: "Suppression...",
    drillsHeading: "Exercices doux recommandés",
    drillsHint:
      "Un doute sur un mouvement ? Dépliez Comment faire ci-dessous, restez à 3/10 max., ou parlez-en à un kinésithérapeute.",
    howToDoThis: "Comment faire (3 étapes) et version plus simple",
    easierVersionLabel: "Version plus simple :",
    skipAskClinicianLabel: "Arrêtez et consultez si :",
    readIllustratedPrefix: "Lire le guide illustré sur",
    painRuleHeading: "Règle douleur pendant et lendemain (24 h)",
    painDuringLabel: "Pendant :",
    painNextDayLabel: "24 h après :",
    painDuring:
      "Gardez la gêne sous 3/10 ; stoppez immédiatement en cas de douleur vive, blocage ou vertige.",
    painNextDay: "Sous 24 h : une légère chaleur musculaire qui passe vite est normale.",
    painScaleBack:
      "Si le gonflement, la raideur ou la douleur empirent le lendemain matin, réduisez de moitié ou faites une pause.",
    clinicianEmailLabel: "E-mail du clinicien (facultatif)",
    clinicianEmailPlaceholder: "clinicien@cabinet.org (démo par défaut)",
    skeletonOnlyLabel: "E-mail squelette seul (exclut la vidéo brute du domicile)",
    runAll3Care: "Exécuter les 3 actions de suivi",
    dispatchingCare: "Envoi en cours...",
    scheduleCalendar: "Planifier des rappels quotidiens (Google Calendar)",
    logNotion: "Journaliser l'amplitude (Notion)",
    emailGmailReport: "Envoyer le rapport squelette seul (Gmail)",
    printHandoutTitle: "Fiche de bilan clinique RehabBridge",
    metricsExplainHeading: "Comment lire ces chiffres",
    metricDeltaNote:
      "Écart gauche/droite (Δ) : différence entre les deux pics ; > ~10° (ou bascule pelvienne > 5°) mérite un avis clinique.",
    metricErrorNote:
      "Marge optique (±4°) : une caméra de téléphone estime les angles à ±4° près, pas comme un goniomètre médical.",
    metricConfidenceNote:
      "Confiance (0,00–1,00) : netteté du suivi des articulations (< 0,65 déclenche une nouvelle prise).",
    purgeNoticeProtected: "Cas de référence protégé — lecture seule.",
    purgeNoticeLive:
      "Les clips expirent sous 24 h. La suppression efface les données de RehabBridge, pas les e-mails ni événements déjà envoyés ailleurs.",
    purgeExternalNote:
      "Les e-mails, pages Notion ou événements déjà exportés restent dans vos comptes externes.",
    uploadRetakeClip: "Téléverser une nouvelle prise",
    startFreshIntake: "Recommencer le bilan",
    retakeChecklistHeading: "Liste de cadrage avant reprise",
    retakeChecklistItems: [
      "Placez-vous face à une lumière vive ou une fenêtre ; évitez le contre-jour.",
      "Reculez à 2–2,5 m pour garder tout le corps (tête aux chevilles) dans le cadre.",
      "Calez le téléphone à hauteur de taille/poitrine sur un support fixe.",
    ],
    replaceClip: "Choisir un autre clip",
    previewClipLabel: "Aperçu local — vérifiez le corps entier et la lumière avant l'envoi",
    uploadingPercent: "Téléversement",
    videoViewLabel: "Vidéo :",
    videoOriginal: "Clip original",
    videoSkeleton: "Aperçu squelette seul",
    skeletonBadge: "Aperçu squelette seul · sans décor domestique",
    stageViewLabel: "Vue :",
    stageMode2d: "Vue 2D",
    stageMode3d: "Mannequin 3D",
    mannequinBadge: "Mannequin 3D piloté par angles",
    mannequinFooter: "Glisser pour pivoter · Modèle 3D par angles",
  },
  notFound: {
    title: "Séance d'évaluation introuvable",
    body: "Les liens privés et vidéos sont supprimés automatiquement après 24 heures ou immédiatement sur demande. Vérifiez votre lien ou lancez une nouvelle séance.",
    metaNote: "HTTP 404 · Expiration 24 h ou suppression manuelle",
    returnBoard: "Retour au tableau",
    inspectCaseA: "Voir l'exemple Cas A",
  },
  errorPage: {
    title: "Une interruption est survenue",
    body: "Vos paramètres de confidentialité restent intacts. Réessayez ou revenez au tableau.",
    retry: "Réessayer",
    returnBoard: "Retour au tableau",
  },
  voice: {
    toggleLabel: "Voix",
    stripLabel: "Commande vocale mains libres",
    startListening: "Parler",
    stopListening: "Arrêter le micro",
    listeningStatus: "Écoute...",
    readPage: "Lire la page",
    stopAudio: "Arrêter l'audio",
    autoRead: "Lecture auto",
    inputPlaceholder: "Dites ou saisissez une commande (ex. 'pain 2, shoulder test' ou 'open Evidence')",
    runCommand: "Exécuter",
    unsupportedMicHint:
      "La dictée vocale n'est pas disponible dans ce navigateur ; saisissez vos commandes ci-dessous ou utilisez Lire la page.",
    readAloudBtn: "Lire à voix haute",
    stopReadingBtn: "Arrêter la lecture",
    confirmDeletePrompt:
      "Dites ou saisissez 'confirm delete' pour supprimer définitivement vos données.",
  },
  clinicianFinder: {
    heading: "Trouver un soin près de moi",
    stopHeading: "Trouver un centre urgent ou orthopédique",
    subheading:
      "RehabBridge évalue le mouvement sans poser de diagnostic. Cherchez des cliniques par code postal, ville ou GPS.",
    stopSubheading:
      "Arrêt sécurité actif — trouvez une clinique urgente ou orthopédique pour un examen en personne.",
    placeholder: "Code postal ou ville (ex. 94107)",
    searchBtn: "Chercher",
    useLocationBtn: "Ma position",
    locating: "Localisation...",
    searching: "Recherche...",
    filterAuto: "Recommandée",
    filterPt: "Kinésithérapie",
    filterOrtho: "Orthopédie",
    filterUrgent: "Urgences",
    privacyNote:
      "Confidentialité : votre position sert uniquement à cette recherche et n'est jamais enregistrée ni transmise à l'IA.",
    callLabel: "Appeler",
    phoneUnlisted: "Téléphone absent",
    directionsLabel: "Itinéraire",
    websiteLabel: "Site web",
    findWebsiteLabel: "Chercher le site",
    npiProfileLabel: "Profil NPI",
    scheduleVisitBtn: "Planifier un rappel",
    scheduledBtn: "Rappel ajouté",
    emptyState:
      "Aucune clinique trouvée pour ce secteur. Changez de filtre ou consultez un annuaire officiel ci-dessous.",
    locationDenied:
      "Localisation refusée. Saisissez un code postal ou une ville.",
    fallbackHeading: "Annuaires officiels",
    summaryJumpBtn: "Trouver un kinésithérapeute ou une clinique",
  },
  recorder: {
    openBtn: "Filmer avec la caméra",
    modalTitle: "Enregistrer le mouvement",
    framingCue: "Gardez la tête aux chevilles dans le cadre (2–2,5 m)",
    startBtn: "Démarrer l'enregistrement",
    stopBtn: "Arrêter l'enregistrement",
    countdownLabel: "Décompte 5 s",
    instantLabel: "Immédiat",
    flipCameraBtn: "Changer caméra",
    rearCamera: "Caméra arrière",
    frontCamera: "Caméra avant",
    framingToggle: "Guide de cadrage",
    voiceCueToggle: "Signaux vocaux",
    useClipBtn: "Utiliser ce clip",
    retakeBtn: "Reprendre",
    permissionError:
      "Accès caméra refusé ou aucune caméra détectée. Autorisez la caméra ou choisissez un clip MP4/MOV.",
    unsupportedError:
      "L'enregistrement intégré est indisponible dans ce navigateur. Utilisez un clip MP4/MOV.",
    maxDurationNote: "720p · max 30 s (sous 30 Mo)",
  },
};

const HI: UiStrings = {
  stations: ["सुरक्षा", "वीडियो", "3D पोज़", "समीक्षा", "देखभाल"],
  home: {
    heroTitle: "एक छोटे फ़ोन वीडियो से मुफ़्त मूवमेंट जाँच।",
    heroLead:
      "जोड़ों की गति मापें, घर में गिरने के जोखिम पहचानें और NIH, AAOS व NHS के प्रमाणित व्यायाम देखें। कोई खाता नहीं। वीडियो 24 घंटे में स्वतः हट जाते हैं।",
    inspectCaseA: "केस A देखें",
    safetyCheckCta: "सुरक्षा जाँच",
    pickOneHint:
      "अपनी समस्या से मेल खाने वाली केवल एक जाँच चुनें — चारों करने की ज़रूरत नहीं है।",
    colBay: "क्रम",
    colProtocol: "मूवमेंट प्रोटोकॉल",
    colAction: "कार्य",
    openCaseA: "केस A खोलें",
    openCaseB: "केस B खोलें",
    startScreen: "शुरू करें",
    previewHeading: "लाइव कैलिब्रेशन पूर्वावलोकन",
    leftKnee: "बायाँ घुटना",
    rightKnee: "दायाँ घुटना",
    opticalBand: "अनुमानित त्रुटि",
    intakeHeading: "15-सेकंड की सुरक्षा जाँच",
    intakeIntro:
      "हर रिकॉर्डिंग से पहले करें। गंभीर लक्षण होने पर कोड-स्तरीय सुरक्षा गेट सभी व्यायाम रोक देता है।",
    protocolLabel: "मूवमेंट प्रोटोकॉल",
    ageBandLabel: "आयु वर्ग",
    ageBandHint: "गिरने के जोखिम का संदर्भ।",
    flagPop: "दर्द शुरू होने से पहले अचानक चटक या गंभीर चोट",
    flagNerve: "फैलता नस दर्द, सुन्नपन, झुनझुनी या पैर की कमज़ोरी",
    flagCalf: "एक तरफ़ पिंडली में अचानक सूजन, लाली या गर्माहट",
    flagPostOp: "बिना डॉक्टर अनुमति के हाल की सर्जरी",
    flagDizziness: "चक्कर, बेहोशी, सीने में दर्द या साँस फूलना",
    painLevel: "आज दर्द का स्तर",
    painNone: "0 · नहीं",
    painStopThreshold: "7+ · सुरक्षा रोक सक्रिय",
    painSevere: "10 · गंभीर",
    noteLabel: "वैकल्पिक मूवमेंट नोट",
    notePlaceholder: "उदाहरण: सीढ़ियाँ उतरते समय दाएँ घुटने में जकड़न।",
    consentLabel:
      "मैं जाँच हेतु वीडियो प्रोसेसिंग की सहमति देता/देती हूँ। वीडियो 24 घंटे बाद स्वतः हट जाते हैं और कभी भी मिटाए जा सकते हैं।",
    stopHeadline: "व्यायाम रोकें और चिकित्सक से मिलें।",
    stopEmergency:
      "सीने में दर्द, साँस फूलना, बेहोशी, मल-मूत्र नियंत्रण खोना या पैर पर वज़न न रख पाने पर तुरंत आपातकालीन सेवा (108/112/911) को कॉल करें।",
    stopSampleLink: "उदाहरण रेफ़रल रिपोर्ट देखें (केस C)",
    submitting: "सुरक्षा जाँच चल रही है...",
    openReferralDossier: "रेफ़रल रिपोर्ट खोलें",
    beginScreening: "जाँच शुरू करें",
    referenceCasesHeading: "उदाहरण केस",
    referenceCasesIntro:
      "डिजिटल गोनियोमीटर, स्वास्थ्य स्रोत और सुरक्षा रोक देखने के लिए कोई भी तैयार डेमो केस खोलें।",
    privacyTitle: "डिफ़ॉल्ट गोपनीयता:",
    privacyBody:
      "वीडियो 24 घंटे में स्वतः हटते हैं, एक क्लिक में डेटा डिलीट होता है और क्लिनिशियन रिपोर्ट में केवल स्केलेटन आँकड़े जाते हैं।",
    footerDisclaimer: "केवल शैक्षणिक व प्रारंभिक जाँच सहायक — चिकित्सीय निदान नहीं।",
  },
  guide: {
    heading: "यह जाँच कैसे करें और फ़िल्म करें",
    pauseDemo: "डेमो रोकें",
    playDemo: "डेमो चलाएँ",
    cameraFloorHeading: "कैमरा और फ़र्श सेटअप",
    recordingTipsHeading: "रिकॉर्डिंग टिप्स (फ़ोन और 30 MB सीमा)",
    recordingTips: [
      "रियर कैमरे से 1080p या 720p में रिकॉर्ड करें (सेल्फी मिररिंग से बचें; 4K .MOV ~10 सेकंड में 30 MB पार कर जाता है)।",
      "दीवार से अलग रंग के फ़िटिंग कपड़े पहनें और सामने तेज़ रोशनी रखें (पीछे खिड़की से बचें)।",
      "फ़ोन को कमर/छाती की ऊँचाई पर स्थिर रखें; मोबाइल पर सीधे रिकॉर्ड या गैलरी से चुन सकते हैं।",
    ],
    unsureHeading: "असुरक्षित या अस्थिर लग रहा है?",
    check24h:
      "24-घंटे जाँच: यदि कल जोड़ों का दर्द या सूजन बढ़े, तो रोकें और चिकित्सक से सलाह लें।",
    viewFront: "सामने",
    viewThreeQuarter: "3/4",
    viewSide: "साइड",
    dragToOrbit: "घुमाने के लिए खींचें",
    phonePositionTag: "फ़ोन",
  },
  studio: {
    backToBoard: "मुख्य बोर्ड पर लौटें",
    statusStop: "सुरक्षा रोक",
    statusCaution: "सावधानी",
    statusCleared: "मंज़ूर",
    copyLink: "लिंक कॉपी करें",
    copiedLink: "कॉपी हो गया",
    printPdf: "प्रिंट / PDF",
    saveLinkBanner:
      "कोई खाता नहीं बना है — टैब बंद करने पर यह निजी लिंक खो सकता है। जाने से पहले लिंक कॉपी या प्रिंट करें (क्लिप 24 घंटे में हटेंगे)।",
    tabSummary: "सारांश",
    tabEvidence: "साक्ष्य",
    tabCare: "केयर प्लान",
    stopPanelTitle: "GPU विश्लेषण से पहले रिकॉर्डिंग रोक दी गई",
    stopPanelBody:
      "गंभीर लक्षणों के कारण सुरक्षा जाँच ने सत्र रोक दिया। कोई वीडियो अपलोड नहीं हुआ और 0 GPU सेकंड खर्च हुए।",
    emergencyNowHeading:
      "यदि निम्न लक्षण दिखें तो तुरंत आपातकालीन सेवा (108/112/911) को कॉल करें:",
    emergencySigns: [
      "सीने में दर्द, अचानक साँस फूलना, बेहोशी या चक्कर — खासकर पिंडली की सूजन के साथ",
      "मल या मूत्र नियंत्रण खोना, या जाँघ/दोनों पैरों में नया सुन्नपन",
      "जोड़ का विकृत दिखना, खुला घाव या पैर पर बिल्कुल वज़न न रख पाना",
    ],
    clinicExamLead: "अन्यथा जल्द चिकित्सक से प्रत्यक्ष जाँच कराएँ:",
    clinicExamBody: "दाईं ओर दिए रेफ़रल विकल्प उपयोग करें और व्यायाम बंद रखें।",
    referralActionsOnly: "केवल क्लिनिशियन रेफ़रल कार्य",
    referralActionsDesc:
      "रोके गए सत्रों में व्यायाम रिमाइंडर बंद रहते हैं। केवल अपॉइंटमेंट व रेफ़रल विकल्प उपलब्ध हैं।",
    bookEvaluation: "प्रत्यक्ष जाँच अपॉइंटमेंट बुक करें",
    emailReferralSummary: "चिकित्सक को अलर्ट सारांश ईमेल करें",
    awaitingHeading: "सुरक्षा जाँच पूरी — वीडियो अपलोड के लिए तैयार",
    awaitingSubcopy:
      "15–30 सेकंड की MP4 या MOV क्लिप (अधिकतम 30 MB) अपलोड करें। यह 24 घंटे बाद स्वतः हट जाएगी।",
    chooseClip: "MP4 या MOV क्लिप चुनें",
    uploadClip: "वीडियो अपलोड करें",
    uploadingClip: "अपलोड हो रहा है...",
    runAnalysis: "3D पोज़ विश्लेषण चलाएँ",
    analyzingPose: "3D विश्लेषण जारी...",
    inspectCaseASample: "केस A उदाहरण देखें",
    deleteBtn: "मेरा वीडियो और डेटा अभी हटाएँ",
    deletingBtn: "हटाया जा रहा है...",
    drillsHeading: "सुझाए गए हल्के व्यायाम",
    drillsHint:
      "अभ्यास का तरीका जानने के लिए नीचे कैसे करें खोलें, असुविधा 3/10 तक रखें, या फ़िज़ियोथेरेपिस्ट से पूछें।",
    howToDoThis: "कैसे करें (3 चरण) व आसान विकल्प",
    easierVersionLabel: "आसान विकल्प:",
    skipAskClinicianLabel: "रोकें और चिकित्सक से पूछें यदि:",
    readIllustratedPrefix: "सचित्र गाइड पढ़ें:",
    painRuleHeading: "व्यायाम के दौरान व अगले दिन दर्द नियम (24 घंटे)",
    painDuringLabel: "दौरान:",
    painNextDayLabel: "अगले 24 घंटे:",
    painDuring:
      "असुविधा 3/10 या उससे कम रखें; तेज़ दर्द, अटकने या चक्कर पर तुरंत रुकें।",
    painNextDay: "24 घंटे में हल्की गर्माहट जो जल्दी शांत हो जाए सामान्य है।",
    painScaleBack:
      "यदि अगली सुबह सूजन, जकड़न या दर्द बढ़े, तो दोहराव आधा करें या रोक दें।",
    clinicianEmailLabel: "चिकित्सक का ईमेल (वैकल्पिक)",
    clinicianEmailPlaceholder: "clinician@clinic.org (डिफ़ॉल्ट डेमो इनबॉक्स)",
    skeletonOnlyLabel: "केवल स्केलेटन ईमेल (घर का वीडियो शामिल नहीं)",
    runAll3Care: "तीनों केयर कार्य चलाएँ",
    dispatchingCare: "कार्य भेजे जा रहे हैं...",
    scheduleCalendar: "दैनिक रिमाइंडर सेट करें (Google Calendar)",
    logNotion: "ROM प्रगति रिकॉर्ड करें (Notion)",
    emailGmailReport: "स्केलेटन रिपोर्ट ईमेल करें (Gmail)",
    printHandoutTitle: "RehabBridge क्लिनिकल स्क्रीनिंग रिपोर्ट",
    metricsExplainHeading: "इन आँकड़ों को कैसे पढ़ें",
    metricDeltaNote:
      "दोनों ओर का अंतर (Δ): बाएँ और दाएँ अधिकतम मान का अंतर; ~10° से अधिक (या पेल्विक टिल्ट > 5°) चिकित्सक को दिखाएँ।",
    metricErrorNote:
      "ऑप्टिकल सीमा (±4°): फ़ोन कैमरा लगभग ±4° के अनुमान से मापता है, यह क्लिनिकल एक्स-रे नहीं है।",
    metricConfidenceNote:
      "कॉन्फ़िडेंस (0.00–1.00): जोड़ों की ट्रैकिंग स्पष्टता (0.65 से कम होने पर अनुमान लगाने के बजाय दोबारा वीडियो लिया जाता है)।",
    purgeNoticeProtected: "सुरक्षित उदाहरण केस — केवल पढ़ने के लिए।",
    purgeNoticeLive:
      "वीडियो 24 घंटे में स्वतः हटते हैं। हटाने से RehabBridge का डेटा मिटता है, बाहरी ईमेल/कैलेंडर में पहले भेजी गई प्रतियाँ नहीं।",
    purgeExternalNote:
      "पहले से भेजे गए ईमेल, Notion पेज या कैलेंडर इवेंट उन बाहरी खातों में बने रहते हैं।",
    uploadRetakeClip: "दोबारा वीडियो अपलोड करें",
    startFreshIntake: "नई सुरक्षा जाँच शुरू करें",
    retakeChecklistHeading: "दोबारा रिकॉर्डिंग की जाँच सूची",
    retakeChecklistItems: [
      "सामने तेज़ रोशनी या खिड़की रखें; पीछे से आने वाली रोशनी से बचें।",
      "6–8 फ़ीट पीछे खड़े हों ताकि सिर से टखने तक पूरा शरीर दिखाई दे।",
      "फ़ोन को कमर/छाती की ऊँचाई पर स्थिर जगह पर टिकाएँ।",
    ],
    replaceClip: "दूसरी क्लिप चुनें",
    previewClipLabel: "स्थानीय पूर्वावलोकन — अपलोड से पहले पूरा शरीर व रोशनी जाँचें",
    uploadingPercent: "अपलोड हो रहा है",
    videoViewLabel: "वीडियो:",
    videoOriginal: "मूल क्लिप",
    videoSkeleton: "केवल स्केलेटन पूर्वावलोकन",
    skeletonBadge: "केवल स्केलेटन · घर की पृष्ठभूमि नहीं",
    stageViewLabel: "दृश्य:",
    stageMode2d: "2D ओवरले",
    stageMode3d: "3D मॉडल",
    mannequinBadge: "कोण-आधारित 3D मॉडल",
    mannequinFooter: "घुमाने के लिए खींचें · कोण-आधारित 3D मॉडल",
  },
  notFound: {
    title: "स्क्रीनिंग सत्र उपलब्ध नहीं है",
    body: "निजी सत्र लिंक और वीडियो 24 घंटे बाद या तुरंत डेटा हटाने पर मिट जाते हैं। अपना लिंक जाँचें या नई जाँच शुरू करें।",
    metaNote: "HTTP 404 · 24 घंटे में स्वतः हटाना या मैनुअल डिलीट",
    returnBoard: "मुख्य बोर्ड पर लौटें",
    inspectCaseA: "केस A उदाहरण देखें",
  },
  errorPage: {
    title: "इस स्क्रीन में कोई रुकावट आई",
    body: "आपकी गोपनीयता सेटिंग सुरक्षित हैं। फिर से प्रयास करें या मुख्य बोर्ड पर लौटें।",
    retry: "पुनः प्रयास करें",
    returnBoard: "मुख्य बोर्ड पर लौटें",
  },
  voice: {
    toggleLabel: "आवाज़",
    stripLabel: "हैंड्स-फ़्री वॉइस नियंत्रण",
    startListening: "बोलें",
    stopListening: "सुनना बंद करें",
    listeningStatus: "सुन रहा है...",
    readPage: "पेज पढ़ें",
    stopAudio: "ऑडियो रोकें",
    autoRead: "स्वतः पढ़ें",
    inputPlaceholder: "कमांड बोलें या लिखें (जैसे 'pain 2, shoulder test' या 'open Evidence')",
    runCommand: "चलाएँ",
    unsupportedMicHint:
      "इस ब्राउज़र में माइक उपलब्ध नहीं है; नीचे कमांड लिखें या पेज पढ़ें का उपयोग करें।",
    readAloudBtn: "बोलकर सुनाएँ",
    stopReadingBtn: "पढ़ना रोकें",
    confirmDeletePrompt:
      "अपना वीडियो और डेटा स्थायी रूप से हटाने के लिए 'confirm delete' बोलें या लिखें।",
  },
  clinicianFinder: {
    heading: "मेरे पास क्लिनिक खोजें",
    stopHeading: "पास में आपातकालीन या हड्डी रोग क्लिनिक खोजें",
    subheading:
      "RehabBridge गति की जाँच करता है, निदान नहीं। पिन/ZIP कोड, शहर या GPS से नज़दीकी क्लिनिक देखें।",
    stopSubheading:
      "सुरक्षा रोक सक्रिय — प्रत्यक्ष जाँच के लिए नज़दीकी अर्जेन्ट केयर या ऑर्थोपेडिक क्लिनिक खोजें।",
    placeholder: "ZIP कोड या शहर (जैसे 94107)",
    searchBtn: "क्लिनिक खोजें",
    useLocationBtn: "मेरी लोकेशन उपयोग करें",
    locating: "लोकेशन मिल रही है...",
    searching: "खोज रहा है...",
    filterAuto: "सुझावित",
    filterPt: "फ़िज़ियोथेरेपी",
    filterOrtho: "ऑर्थोपेडिक",
    filterUrgent: "अर्जेन्ट केयर",
    privacyNote:
      "गोपनीयता: आपका ZIP या GPS केवल इस खोज के लिए उपयोग होता है और कभी सहेजा या AI को नहीं भेजा जाता।",
    callLabel: "कॉल करें",
    phoneUnlisted: "नंबर उपलब्ध नहीं",
    directionsLabel: "दिशा-निर्देश",
    websiteLabel: "वेबसाइट",
    findWebsiteLabel: "वेबसाइट खोजें",
    npiProfileLabel: "NPI प्रोफ़ाइल",
    scheduleVisitBtn: "विज़िट रिमाइंडर सेट करें",
    scheduledBtn: "रिमाइंडर जोड़ा गया",
    emptyState:
      "इस क्षेत्र में कोई क्लिनिक नहीं मिला। दूसरा फ़िल्टर चुनें या नीचे आधिकारिक निर्देशिका देखें।",
    locationDenied:
      "लोकेशन अनुमति उपलब्ध नहीं है। कृपया ZIP कोड या शहर लिखें।",
    fallbackHeading: "आधिकारिक निर्देशिकाएँ",
    summaryJumpBtn: "मेरे पास फ़िज़ियोथेरेपिस्ट या क्लिनिक खोजें",
  },
  recorder: {
    openBtn: "कैमरे से रिकॉर्ड करें",
    modalTitle: "मूवमेंट क्लिप रिकॉर्ड करें",
    framingCue: "सिर से टखनों तक गाइड बॉक्स के अंदर रहें (6–8 फ़ीट दूर)",
    startBtn: "रिकॉर्डिंग शुरू करें",
    stopBtn: "रिकॉर्डिंग रोकें",
    countdownLabel: "5 सेकंड उलटी गिनती",
    instantLabel: "तुरंत",
    flipCameraBtn: "कैमरा बदलें",
    rearCamera: "रियर कैमरा",
    frontCamera: "फ़्रंट कैमरा",
    framingToggle: "फ़्रेमिंग गाइड",
    voiceCueToggle: "बोलकर संकेत",
    useClipBtn: "यह क्लिप उपयोग करें",
    retakeBtn: "दोबारा लें",
    permissionError:
      "कैमरा अनुमति नहीं मिली या कैमरा नहीं मिला। अनुमति दें या MP4/MOV फ़ाइल चुनें।",
    unsupportedError:
      "इस ब्राउज़र में इन-ब्राउज़र रिकॉर्डिंग उपलब्ध नहीं है। MP4/MOV फ़ाइल चुनें।",
    maxDurationNote: "720p · अधिकतम 30 सेकंड (30 MB से कम)",
  },
};

const AR: UiStrings = {
  stations: ["السلامة", "الفيديو", "تحليل 3D", "المراجعة", "الرعاية"],
  home: {
    heroTitle: "فحص مجاني للحركة من مقطع فيديو قصير بالهاتف.",
    heroLead:
      "قس مدى حركة المفاصل، واكتشف مخاطر السقوط في المنزل، وراجع تمارين مستندة إلى إرشادات NIH وAAOS وNHS. بدون حساب. تُحذف المقاطع خلال 24 ساعة.",
    inspectCaseA: "معاينة الحالة A",
    safetyCheckCta: "فحص السلامة",
    pickOneHint:
      "اختر فحصاً واحداً يناسب شكواك — لست بحاجة لأداء الأربعة جميعاً.",
    colBay: "الرقم",
    colProtocol: "بروتوكول الحركة",
    colAction: "الإجراء",
    openCaseA: "فتح الحالة A",
    openCaseB: "فتح الحالة B",
    startScreen: "ابدأ الفحص",
    previewHeading: "معاينة المعايرة المباشرة",
    leftKnee: "الركبة اليسرى",
    rightKnee: "الركبة اليمنى",
    opticalBand: "هامش الدقة",
    intakeHeading: "فحص سلامة سريع (15 ثانية)",
    intakeIntro:
      "يُجرى قبل كل تسجيل. يوقف حاجز برمجي جميع التمارين فوراً عند ظهور أعراض خطيرة دون الاعتماد على الذكاء الاصطناعي وحده.",
    protocolLabel: "بروتوكول الحركة",
    ageBandLabel: "الفئة العمرية",
    ageBandHint: "يخصّص تقييم السقوط.",
    flagPop: "فرقعة مفاجئة أو إصابة حادة قبل بدء الألم",
    flagNerve: "ألم عصبي ممتد أو تنميل أو ضعف في القدم",
    flagCalf: "تورّم أو احمرار أو سخونة مفاجئة في بطة الساق",
    flagPostOp: "جراحة حديثة دون إذن الطبيب لممارسة التمارين",
    flagDizziness: "دوخة أو إغماء أو ألم في الصدر أو ضيق تنفس",
    painLevel: "مستوى الألم اليوم",
    painNone: "0 · لا يوجد",
    painStopThreshold: "7+ · يفعّل الإيقاف الطبي",
    painSevere: "10 · شديد",
    noteLabel: "ملاحظة اختيارية عن الحركة",
    notePlaceholder: "مثال: تيبّس في الركبة اليمنى عند نزول الدرج.",
    consentLabel:
      "أوافق على معالجة الفيديو لفحص الحركة. تُحذف المقاطع تلقائياً بعد 24 ساعة ويمكن حذفها في أي وقت.",
    stopHeadline: "أوقف التمرين واستشر طبيباً مختصاً.",
    stopEmergency:
      "اتصل بالطوارئ فوراً (مثل 911 أو رقم الطوارئ المحلي) عند ألم الصدر، ضيق التنفس، الإغماء، فقدان التحكم بالإخراج، أو عدم القدرة على تحميل الوزن.",
    stopSampleLink: "عرض ملف إحالة تجريبي (الحالة C)",
    submitting: "جارٍ فحص السلامة...",
    openReferralDossier: "فتح ملف الإحالة الطبية",
    beginScreening: "بدء الفحص",
    referenceCasesHeading: "حالات مرجعية",
    referenceCasesIntro:
      "افتح أي ملف تجريبي في أقل من ثانية لاستعراض المنقلة الرقمية، المراجع الطبية، وشاشة الإيقاف الآمن.",
    privacyTitle: "الخصوصية افتراضياً:",
    privacyBody:
      "تنتهي صلاحية المقاطع خلال 24 ساعة على Nebius Object Storage، والحذف الفوري يزيل السجل، والتقرير الطبي يرسل الهيكل العظمي فقط.",
    footerDisclaimer: "أداة فحص وتثقيف فقط — وليست تشخيصاً طبياً.",
  },
  guide: {
    heading: "كيفية أداء وتصوير هذا الفحص",
    pauseDemo: "إيقاف العرض",
    playDemo: "تشغيل العرض",
    cameraFloorHeading: "إعداد الكاميرا والأرضية",
    recordingTipsHeading: "نصائح التصوير (الهاتف وحد 30 MB)",
    recordingTips: [
      "صوّر بدقة 1080p أو 720p بالكاميرا الخلفية (تجنّب انعكاس الكاميرا الأمامية؛ مقاطع 4K .MOV تتجاوز 30 MB خلال ~10 ثوانٍ).",
      "ارتدِ ملابس مناسبة بلون مختلف عن الجدار وواجه إضاءة ساطعة (تجنّب الضوء الخلفي).",
      "ثبّت الهاتف بارتفاع الخصر/الصدر؛ على الجوال يمكنك التسجيل مباشرة أو الاختيار من المعرض.",
    ],
    unsureHeading: "غير متأكد أو غير متوازن؟",
    check24h:
      "فحص 24 ساعة: إذا زاد الألم أو التورّم غداً، توقف واستشر طبيباً.",
    viewFront: "أمامي",
    viewThreeQuarter: "3/4",
    viewSide: "جانبي",
    dragToOrbit: "اسحب للتدوير",
    phonePositionTag: "الهاتف",
  },
  studio: {
    backToBoard: "العودة إلى اللوحة",
    statusStop: "إيقاف سلامة",
    statusCaution: "حذر",
    statusCleared: "مُجاز",
    copyLink: "نسخ الرابط",
    copiedLink: "تم النسخ",
    printPdf: "طباعة / PDF",
    saveLinkBanner:
      "لم يُنشأ حساب — إغلاق هذه الصفحة يُفقدك هذا الرابط الخاص. انسخه أو اطبعه قبل المغادرة (تُحذف المقاطع خلال 24 ساعة).",
    tabSummary: "الملخص",
    tabEvidence: "الأدلة",
    tabCare: "خطة الرعاية",
    stopPanelTitle: "تم إيقاف التسجيل قبل تحليل GPU",
    stopPanelBody:
      "أوقف فحص السلامة هذه الجلسة بسبب أعراض حادة. لم يُرفع أي فيديو ولم يُحتسب أي وقت GPU.",
    emergencyNowHeading:
      "اتصل بالطوارئ فوراً (مثل 911 أو رقم الطوارئ المحلي) إذا لاحظت:",
    emergencySigns: [
      "ألم في الصدر، ضيق تنفس مفاجئ، إغماء أو دوخة — خصوصاً مع تورّم بطة الساق",
      "فقدان التحكم بالمثانة أو الأمعاء أو تنميل جديد في منطقة الفخذ أو الساقين",
      "تغيّر شكل المفصل، جرح مفتوح، أو عجز مفاجئ عن تحميل الوزن على الساق",
    ],
    clinicExamLead: "وإلا، رتّب لفحص طبي حضوري قريب:",
    clinicExamBody: "استخدم إجراءات الإحالة على الجانب الآخر مع إيقاف التمارين.",
    referralActionsOnly: "إجراءات الإحالة الطبية فقط",
    referralActionsDesc:
      "تم حجب تذكيرات التمارين في الجلسات المتوقفة. تتوفر فقط أدوات الإحالة وحجز الطبيب.",
    bookEvaluation: "حجز تقييم طبي حضوري",
    emailReferralSummary: "إرسال ملخص التنبيه للطبيب",
    awaitingHeading: "اجتزت فحص السلامة — جاهز لمقطع الفيديو",
    awaitingSubcopy:
      "ارفع مقطع MP4 أو MOV مدته 15–30 ثانية (حتى 30 MB). يُحذف تلقائياً بعد 24 ساعة.",
    chooseClip: "اختر مقطع MP4 أو MOV",
    uploadClip: "رفع مقطع الحركة",
    uploadingClip: "جارٍ الرفع...",
    runAnalysis: "تشغيل تحليل 3D",
    analyzingPose: "جارٍ التحليل...",
    inspectCaseASample: "معاينة الحالة A",
    deleteBtn: "حذف الفيديو والبيانات الآن",
    deletingBtn: "جارٍ الحذف...",
    drillsHeading: "تمارين منخفضة الخطورة مقترحة",
    drillsHint:
      "غير متأكد من طريقة التمرين؟ افتح طريقة الأداء أدناه والتزم بانزعاج لا يتجاوز 3/10 أو استشر أخصائي علاج طبيعي.",
    howToDoThis: "طريقة الأداء (3 خطوات) ونسخة أسهل",
    easierVersionLabel: "نسخة أسهل:",
    skipAskClinicianLabel: "توقف واسأل طبيباً إذا:",
    readIllustratedPrefix: "اقرأ الدليل المصوّر على",
    painRuleHeading: "قاعدة الألم أثناء التمرين وفي اليوم التالي (24 ساعة)",
    painDuringLabel: "أثناء:",
    painNextDayLabel: "خلال 24 ساعة:",
    painDuring:
      "أبقِ الانزعاج عند 3/10 أو أقل؛ توقف فوراً عند ألم حاد أو قفل مفصل أو دوخة.",
    painNextDay: "خلال 24 ساعة: دفء عضلي خفيف يزول سريعاً أمر طبيعي.",
    painScaleBack:
      "إذا ساء التورّم أو التيبّس أو الألم في صباح اليوم التالي، قلّل التكرارات للنصف أو توقف.",
    clinicianEmailLabel: "بريد الطبيب (اختياري)",
    clinicianEmailPlaceholder: "clinician@clinic.org (افتراضياً بريد تجريبي)",
    skeletonOnlyLabel: "تقرير بالهيكل العظمي فقط (بدون فيديو المنزل الأصلي)",
    runAll3Care: "تنفيذ إجراءات الرعاية الثلاثة",
    dispatchingCare: "جارٍ الإرسال...",
    scheduleCalendar: "جدولة تذكيرات يومية (Google Calendar)",
    logNotion: "تسجيل تقدم المدى الحركي (Notion)",
    emailGmailReport: "إرسال تقرير الهيكل العظمي (Gmail)",
    printHandoutTitle: "تقرير فحص RehabBridge للطبيب",
    metricsExplainHeading: "كيفية قراءة هذه الأرقام",
    metricDeltaNote:
      "الفارق بين الجانبين (Δ): الفرق بين أعلى قيمة يمنى ويسرى؛ تجاوز ~10° (أو ميل الحوض > 5°) يستحق المراجعة.",
    metricErrorNote:
      "هامش الدقة (±4°): كاميرا الهاتف تقدّر الزوايا ضمن ±4° تقريباً وليست بديلاً عن القياس الطبي.",
    metricConfidenceNote:
      "موثوقية التتبع (0.00–1.00): وضوح رصد المفاصل (أقل من 0.65 يطلب إعادة التصوير بدل التخمين).",
    purgeNoticeProtected: "حالة مرجعية محمية — للقراءة فقط.",
    purgeNoticeLive:
      "تنتهي صلاحية المقاطع خلال 24 ساعة. الحذف يزيل ملفات وسجل RehabBridge فقط، وليس الرسائل أو الأحداث المرسلة مسبقاً لحسابات خارجية.",
    purgeExternalNote:
      "أي رسائل أو صفحات Notion أو مواعيد تقويم تم تصديرها مسبقاً تبقى في تلك الحسابات الخارجية.",
    uploadRetakeClip: "رفع مقطع إعادة التصوير",
    startFreshIntake: "بدء فحص جديد",
    retakeChecklistHeading: "قائمة فحص إطار إعادة التصوير",
    retakeChecklistItems: [
      "واجه إضاءة ساطعة أو نافذة وتجنّب الإضاءة الخلفية.",
      "قف على بعد 6–8 أقدام ليظهر كامل الجسم من الرأس إلى الكاحلين.",
      "ثبّت الهاتف بارتفاع الخصر/الصدر على سطح مستقر.",
    ],
    replaceClip: "اختيار مقطع آخر",
    previewClipLabel: "معاينة محلية — تأكد من ظهور الجسم بالكامل والإضاءة قبل الرفع",
    uploadingPercent: "جارٍ الرفع",
    videoViewLabel: "الفيديو:",
    videoOriginal: "المقطع الأصلي",
    videoSkeleton: "معاينة الهيكل العظمي فقط",
    skeletonBadge: "معاينة الهيكل العظمي فقط · بدون خلفية المنزل",
    stageViewLabel: "العرض:",
    stageMode2d: "عرض 2D",
    stageMode3d: "مجسّم 3D",
    mannequinBadge: "مجسّم 3D مدفوع بالزوايا",
    mannequinFooter: "اسحب للتدوير · نموذج 3D بالزوايا",
  },
  notFound: {
    title: "جلسة الفحص غير متوفرة",
    body: "تُحذف الروابط الخاصة ومقاطع الفيديو تلقائياً بعد 24 ساعة أو فوراً عند الحذف اليدوي. تحقق من الرابط أو ابدأ فحصاً جديداً.",
    metaNote: "HTTP 404 · انتهاء خلال 24 ساعة أو حذف يدوي",
    returnBoard: "العودة إلى اللوحة",
    inspectCaseA: "معاينة الحالة A",
  },
  errorPage: {
    title: "حدث انقطاع في هذه الشاشة",
    body: "إعدادات الخصوصية لديك سليمة. أعد المحاولة أو عد إلى اللوحة الرئيسية.",
    retry: "إعادة المحاولة",
    returnBoard: "العودة إلى اللوحة",
  },
  voice: {
    toggleLabel: "صوت",
    stripLabel: "التحكم الصوتي بدون لمس",
    startListening: "تحدّث",
    stopListening: "إيقاف الميكروفون",
    listeningStatus: "جارٍ الاستماع...",
    readPage: "قراءة الصفحة",
    stopAudio: "إيقاف الصوت",
    autoRead: "قراءة تلقائية",
    inputPlaceholder: "قل أو اكتب أمراً (مثل 'pain 2, shoulder test' أو 'open Evidence')",
    runCommand: "تنفيذ",
    unsupportedMicHint:
      "التعرّف على الصوت غير متوفر في هذا المتصفح؛ اكتب الأوامر أدناه أو استخدم قراءة الصفحة.",
    readAloudBtn: "اقرأ بصوت عالٍ",
    stopReadingBtn: "إيقاف القراءة",
    confirmDeletePrompt:
      "قل أو اكتب 'confirm delete' لحذف الفيديو والبيانات نهائياً.",
  },
  clinicianFinder: {
    heading: "ابحث عن عيادة قريبة",
    stopHeading: "ابحث عن رعاية عاجلة أو عظام قريبة",
    subheading:
      "يفحص RehabBridge الحركة ولا يشخّص. ابحث عن العيادات المرخّصة بالرمز البريدي أو المدينة أو GPS.",
    stopSubheading:
      "إيقاف السلامة مفعّل — ابحث عن عيادة رعاية عاجلة أو عظام لفحص حضوري.",
    placeholder: "الرمز البريدي أو المدينة (مثل 94107)",
    searchBtn: "بحث عن عيادات",
    useLocationBtn: "استخدام موقعي",
    locating: "جارٍ تحديد الموقع...",
    searching: "جارٍ البحث...",
    filterAuto: "مقترح",
    filterPt: "علاج طبيعي",
    filterOrtho: "عظام",
    filterUrgent: "رعاية عاجلة",
    privacyNote:
      "الخصوصية: يُستخدم موقعك لهذا البحث فقط ولا يُحفظ أبداً أو يُرسل إلى نماذج الذكاء الاصطناعي.",
    callLabel: "اتصال",
    phoneUnlisted: "الهاتف غير مدرج",
    directionsLabel: "الاتجاهات",
    websiteLabel: "الموقع",
    findWebsiteLabel: "ابحث عن الموقع",
    npiProfileLabel: "ملف NPI",
    scheduleVisitBtn: "جدولة تذكير بالزيارة",
    scheduledBtn: "تمت الإضافة",
    emptyState:
      "لم يتم العثور على عيادات في هذه المنطقة. جرّب تصفية أخرى أو الدلائل الرسمية أدناه.",
    locationDenied:
      "تعذّر الوصول للموقع. أدخل الرمز البريدي أو المدينة بدلاً من ذلك.",
    fallbackHeading: "الدلائل الرسمية",
    summaryJumpBtn: "ابحث عن أخصائي علاج طبيعي أو عيادة قريبة",
  },
  recorder: {
    openBtn: "تسجيل بالكاميرا",
    modalTitle: "تسجيل مقطع الحركة",
    framingCue: "أبقِ جسمك من الرأس إلى الكاحلين داخل الإطار (6–8 أقدام)",
    startBtn: "بدء التسجيل",
    stopBtn: "إيقاف التسجيل",
    countdownLabel: "عدّ تنازلي 5 ث",
    instantLabel: "فوري",
    flipCameraBtn: "تبديل الكاميرا",
    rearCamera: "الخلفية",
    frontCamera: "الأمامية",
    framingToggle: "إطار التأطير",
    voiceCueToggle: "تنبيهات صوتية",
    useClipBtn: "استخدام هذا المقطع",
    retakeBtn: "إعادة التصوير",
    permissionError:
      "تم رفض إذن الكاميرا أو لم يُعثر على كاميرا. اسمح بالوصول أو اختر ملف MP4/MOV.",
    unsupportedError:
      "التسجيل داخل المتصفح غير متوفر هنا. استخدم خيار اختيار ملف MP4/MOV.",
    maxDurationNote: "720p · حد 30 ثانية (أقل من 30 MB)",
  },
};

const DICT: Record<LanguageCode, UiStrings> = {
  en: EN,
  es: ES,
  fr: FR,
  hi: HI,
  ar: AR,
};

export function getUiStrings(lang: LanguageCode): UiStrings {
  return DICT[lang] ?? EN;
}
