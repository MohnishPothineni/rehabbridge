"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAccessibility } from "./AccessibilityProvider";
import {
  fetchVoiceCapabilities,
  sendVoiceCommand,
  synthesizeVoiceAudio,
  transcribeVoiceAudio,
} from "@/lib/api";
import type {
  LanguageCode,
  VoiceCapabilitiesResponse,
  VoicePageContext,
  VoiceToolCall,
} from "@/lib/types";

export type VoiceToolExecutor = (
  tool: VoiceToolCall,
) => Promise<string | void> | string | void;

interface VoiceAssistantContextValue {
  voiceOpen: boolean;
  setVoiceOpen: (open: boolean) => void;
  toggleVoiceOpen: () => void;
  listening: boolean;
  micSupported: boolean;
  interimTranscript: string;
  startListening: () => void;
  stopListening: () => void;
  speaking: boolean;
  ttsSupported: boolean;
  autoRead: boolean;
  setAutoRead: (enabled: boolean) => void;
  speak: (text: string, overrideLang?: LanguageCode) => void;
  stopSpeaking: () => void;
  busy: boolean;
  lastTranscript: string;
  lastReply: string;
  lastTools: VoiceToolCall[];
  pendingDeleteConfirm: boolean;
  capabilities: VoiceCapabilitiesResponse;
  submitCommand: (transcript: string) => Promise<void>;
  registerPageTools: (context: VoicePageContext, executor: VoiceToolExecutor) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((evt: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const LANG_BCP47: Record<LanguageCode, string> = {
  en: "en-US",
  es: "es-ES",
  fr: "fr-FR",
  hi: "hi-IN",
  ar: "ar-SA",
};

const NAV_PATHS: Record<string, string> = {
  home: "/",
  case_a: "/session/case-a-knee-valgus",
  case_b: "/session/case-b-shoulder-abduction",
  case_c: "/session/case-c-red-flag-stop",
  intake: "/#intake",
};

const VoiceAssistantContext = createContext<VoiceAssistantContextValue | null>(null);

export function VoiceAssistantProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { language, setLanguage, setLargeText } = useAccessibility();

  const [voiceOpen, setVoiceOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [browserMicSupported, setBrowserMicSupported] = useState(false);
  const [recorderSupported, setRecorderSupported] = useState(false);
  const [ttsSupported, setTtsSupported] = useState(false);
  const [capabilities, setCapabilities] = useState<VoiceCapabilitiesResponse>({
    speech_backend: "browser_fallback",
    stt_model: "browser_web_speech",
    tts_model: "browser_speech_synthesis",
    llm_model: "local_voice_fallback",
    gpu_speech_configured: false,
  });
  const [interimTranscript, setInterimTranscript] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [autoRead, setAutoRead] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lastTranscript, setLastTranscript] = useState("");
  const [lastReply, setLastReply] = useState("");
  const [lastTools, setLastTools] = useState<VoiceToolCall[]>([]);
  const [pendingDeleteConfirm, setPendingDeleteConfirm] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const autoStopTimerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const pageContextRef = useRef<VoicePageContext>({
    route: "other",
    language: "en",
  });
  const pageExecutorRef = useRef<VoiceToolExecutor | null>(null);
  const languageRef = useRef<LanguageCode>(language);
  const autoReadRef = useRef(autoRead);
  const pendingDeleteRef = useRef(pendingDeleteConfirm);
  const capabilitiesRef = useRef(capabilities);

  languageRef.current = language;
  autoReadRef.current = autoRead;
  pendingDeleteRef.current = pendingDeleteConfirm;
  capabilitiesRef.current = capabilities;

  const micSupported =
    browserMicSupported ||
    (capabilities.speech_backend === "nebius_nvidia_gpu" && recorderSupported);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    setBrowserMicSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    setRecorderSupported(
      typeof navigator.mediaDevices?.getUserMedia === "function" &&
        typeof MediaRecorder !== "undefined",
    );
    setTtsSupported("speechSynthesis" in window);

    let cancelled = false;
    void fetchVoiceCapabilities().then((caps) => {
      if (!cancelled) {
        setCapabilities(caps);
        capabilitiesRef.current = caps;
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setPendingDeleteConfirm(false);
    pendingDeleteRef.current = false;
  }, [pathname]);

  const stopMediaTracks = useCallback(() => {
    if (autoStopTimerRef.current !== null) {
      window.clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  }, []);

  const stopSpeaking = useCallback(() => {
    if (audioRef.current) {
      try {
        audioRef.current.pause();
      } catch {
        // Ignore pause errors.
      }
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis errors in restricted environments.
      }
    }
    setSpeaking(false);
  }, []);

  const speakBrowserFallback = useCallback((clean: string, targetLang: LanguageCode) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = LANG_BCP47[targetLang] ?? "en-US";
      utterance.rate = 0.98;
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeaking(false);
    }
  }, []);

  const speak = useCallback(
    (text: string, overrideLang?: LanguageCode) => {
      const clean = text.trim();
      if (!clean) return;
      const targetLang = overrideLang ?? languageRef.current;
      stopSpeaking();
      setLastReply(clean);

      if (capabilitiesRef.current.speech_backend === "nebius_nvidia_gpu") {
        setSpeaking(true);
        void synthesizeVoiceAudio(clean, targetLang)
          .then((blob) => {
            const url = URL.createObjectURL(blob);
            audioUrlRef.current = url;
            const audio = new Audio(url);
            audioRef.current = audio;
            const cleanup = () => {
              if (audioUrlRef.current === url) {
                URL.revokeObjectURL(url);
                audioUrlRef.current = null;
              }
              if (audioRef.current === audio) {
                audioRef.current = null;
              }
              setSpeaking(false);
            };
            audio.onended = cleanup;
            audio.onerror = () => {
              cleanup();
              speakBrowserFallback(clean, targetLang);
            };
            void audio.play().catch(() => {
              cleanup();
              speakBrowserFallback(clean, targetLang);
            });
          })
          .catch(() => {
            speakBrowserFallback(clean, targetLang);
          });
        return;
      }

      speakBrowserFallback(clean, targetLang);
    },
    [speakBrowserFallback, stopSpeaking],
  );

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors if already idle.
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        stopMediaTracks();
      }
    } else {
      stopMediaTracks();
    }
    setListening(false);
  }, [stopMediaTracks]);

  const registerPageTools = useCallback(
    (context: VoicePageContext, executor: VoiceToolExecutor) => {
      pageContextRef.current = context;
      pageExecutorRef.current = executor;
    },
    [],
  );

  const submitCommand = useCallback(
    async (rawTranscript: string) => {
      const transcript = rawTranscript.trim();
      if (!transcript || busy) return;
      setBusy(true);
      setLastTranscript(transcript);
      setInterimTranscript("");

      try {
        const res = await sendVoiceCommand({
          transcript,
          language: languageRef.current,
          context: {
            ...pageContextRef.current,
            language: languageRef.current,
            pending_delete_confirmation: pendingDeleteRef.current,
          },
        });

        setLastTools(res.tool_calls);
        const nextPendingDelete = Boolean(res.requires_confirmation);
        setPendingDeleteConfirm(nextPendingDelete);
        pendingDeleteRef.current = nextPendingDelete;

        let readAloudText: string | null = null;
        for (const tool of res.tool_calls) {
          if (tool.name === "navigate_to") {
            const target = String(tool.arguments.target ?? "");
            const dest = NAV_PATHS[target];
            if (dest) router.push(dest);
          } else if (tool.name === "set_language") {
            const nextLang = String(tool.arguments.language ?? "en") as LanguageCode;
            if (["en", "es", "fr", "hi", "ar"].includes(nextLang)) {
              setLanguage(nextLang);
              languageRef.current = nextLang;
            }
          } else if (tool.name === "set_large_text") {
            setLargeText(Boolean(tool.arguments.enabled));
          } else if (tool.name === "stop_speaking") {
            stopSpeaking();
          } else if (pageExecutorRef.current) {
            const output = await pageExecutorRef.current(tool);
            if (tool.name === "read_aloud" && typeof output === "string" && output.trim()) {
              readAloudText = output.trim();
            }
          }
        }

        const spoken = readAloudText || res.spoken_reply;
        setLastReply(spoken);
        if (readAloudText || autoReadRef.current) {
          speak(spoken, languageRef.current);
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Unable to process voice command right now.";
        setLastReply(msg);
      } finally {
        setBusy(false);
      }
    },
    [busy, router, setLanguage, setLargeText, speak, stopSpeaking],
  );

  const submitCommandRef = useRef(submitCommand);
  submitCommandRef.current = submitCommand;

  const startBrowserRecognition = useCallback(() => {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) {
      setBrowserMicSupported(false);
      return;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stale recognition cleanup.
    }
    const recognition = new Ctor();
    recognition.lang = LANG_BCP47[languageRef.current] ?? "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onresult = (evt) => {
      let interim = "";
      let finalChunk = "";
      for (let i = evt.resultIndex; i < evt.results.length; i += 1) {
        const res = evt.results[i];
        const piece = res?.[0]?.transcript ?? "";
        if (res.isFinal) {
          finalChunk += piece;
        } else {
          interim += piece;
        }
      }
      if (interim) {
        setInterimTranscript(interim.trim());
      }
      if (finalChunk.trim()) {
        setInterimTranscript("");
        void submitCommandRef.current(finalChunk.trim());
      }
    };
    recognition.onerror = () => {
      setListening(false);
      setInterimTranscript("");
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognitionRef.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch {
      setListening(false);
    }
  }, []);

  const startListening = useCallback(() => {
    if (typeof window === "undefined") return;
    stopSpeaking();

    if (
      capabilitiesRef.current.speech_backend === "nebius_nvidia_gpu" &&
      typeof navigator.mediaDevices?.getUserMedia === "function" &&
      typeof MediaRecorder !== "undefined"
    ) {
      setListening(true);
      void navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => {
          mediaStreamRef.current = stream;
          const chunks: Blob[] = [];
          const recorder = new MediaRecorder(stream);
          mediaRecorderRef.current = recorder;
          recorder.ondataavailable = (evt) => {
            if (evt.data && evt.data.size > 0) chunks.push(evt.data);
          };
          recorder.onstop = () => {
            stopMediaTracks();
            setListening(false);
            mediaRecorderRef.current = null;
            const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
            if (blob.size === 0) return;
            void transcribeVoiceAudio(blob, languageRef.current)
              .then((stt) => {
                if (stt.transcript.trim()) {
                  void submitCommandRef.current(stt.transcript.trim());
                } else {
                  setLastReply("No speech detected. Try again or type a command.");
                }
              })
              .catch(() => {
                setLastReply(
                  "GPU speech transcription unavailable; switched to browser fallback or typed command.",
                );
              });
          };
          recorder.start();
          autoStopTimerRef.current = window.setTimeout(() => {
            if (recorder.state !== "inactive") recorder.stop();
          }, 12_000);
        })
        .catch(() => {
          stopMediaTracks();
          setListening(false);
          startBrowserRecognition();
        });
      return;
    }

    startBrowserRecognition();
  }, [startBrowserRecognition, stopMediaTracks, stopSpeaking]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore unmount stop error.
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore unmount stop error.
        }
      }
      stopMediaTracks();
      stopSpeaking();
    };
  }, [stopMediaTracks, stopSpeaking]);

  return (
    <VoiceAssistantContext.Provider
      value={{
        voiceOpen,
        setVoiceOpen,
        toggleVoiceOpen: () => setVoiceOpen((prev) => !prev),
        listening,
        micSupported,
        interimTranscript,
        startListening,
        stopListening,
        speaking,
        ttsSupported,
        autoRead,
        setAutoRead,
        speak,
        stopSpeaking,
        busy,
        lastTranscript,
        lastReply,
        lastTools,
        pendingDeleteConfirm,
        capabilities,
        submitCommand,
        registerPageTools,
      }}
    >
      {children}
    </VoiceAssistantContext.Provider>
  );
}

export function useVoiceAssistant(): VoiceAssistantContextValue {
  const ctx = useContext(VoiceAssistantContext);
  if (!ctx) {
    throw new Error("useVoiceAssistant must be used inside VoiceAssistantProvider");
  }
  return ctx;
}

export function useVoicePageTools(
  context: VoicePageContext,
  executor: VoiceToolExecutor,
) {
  const { registerPageTools } = useVoiceAssistant();
  const executorRef = useRef(executor);
  executorRef.current = executor;

  useEffect(() => {
    registerPageTools(context, (tool) => executorRef.current(tool));
  }, [context, registerPageTools]);
}
