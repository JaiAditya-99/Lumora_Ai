"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { parseOfflineCommand } from "@/lib/voice/offline-parser";
import {
  createSpeechRecognition,
  explainSpeechError,
  formatLocalDateTime,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  speakText,
  splitIntoSpeechChunks,
  stopSpeech,
  type SpeechRecognitionLike,
} from "@/lib/voice/speech";
import { MODULE_ROUTES, VISION_TASK_BY_TOOL } from "@/lib/voice/tools";
import type {
  LastVisionResult,
  ValidatedToolCall,
  VoiceApiResponse,
  VoiceLanguage,
  VoiceMessage,
  VoiceState,
} from "@/lib/voice/types";
import { VoiceCameraModal } from "./voice-camera-modal";

type VisionTask = "object-recognition" | "ocr" | "currency" | "medicine";

type PendingAction = { type: "emergency"; reason?: string } | null;

type VoiceContextValue = {
  state: VoiceState;
  statusMessage: string;
  interimTranscript: string;
  messages: VoiceMessage[];
  lastAssistantText: string;
  language: VoiceLanguage;
  speechRate: number;
  handsFree: boolean;
  wakeWordEnabled: boolean;
  wakeWordActive: boolean;
  companionMode: boolean;
  highContrast: boolean;
  textScale: "normal" | "large" | "xlarge";
  isOnline: boolean;
  recognitionSupported: boolean;
  synthesisSupported: boolean;
  remainingTextAvailable: boolean;
  pendingAction: PendingAction;
  lastVisionResult: LastVisionResult | null;
  startListening: (opts?: { announceListening?: boolean; pushToTalk?: boolean }) => void;
  stopListening: () => void;
  toggleListening: () => void;
  interrupt: () => void;
  stopSpeakingNow: () => void;
  repeatLastResponse: () => void;
  readRemainingText: () => void;
  submitCommand: (text: string) => Promise<void>;
  setLanguage: (lang: VoiceLanguage) => void;
  setSpeechRate: (rate: number) => void;
  setHandsFree: (enabled: boolean) => void;
  setWakeWordEnabled: (enabled: boolean) => void;
  setCompanionMode: (enabled: boolean) => void;
  setHighContrast: (enabled: boolean) => void;
  setTextScale: (scale: "normal" | "large" | "xlarge") => void;
  readCurrentPage: () => void;
  startBreathingExercise: () => void;
  confirmPendingAction: () => Promise<void>;
  cancelPendingAction: () => void;
  clearConversation: () => void;
  openCameraForTask: (task: VisionTask) => void;
};

const VoiceContext = createContext<VoiceContextValue | null>(null);

const RATE_STORAGE_KEY = "lumora.voice.speechRate";
const LANG_STORAGE_KEY = "lumora.voice.language";
const WAKE_STORAGE_KEY = "lumora.voice.wakeWord";
const CONTRAST_STORAGE_KEY = "lumora.a11y.highContrast";
const SCALE_STORAGE_KEY = "lumora.a11y.textScale";
const COMPANION_STORAGE_KEY = "lumora.voice.companionMode";

const WAKE_WORD_REGEX =
  /\b(?:(?:hey|hi|hello|ok|okay|yo)\s+)?(?:lumora|lamora|lumorah|lumera|lamoura)\b[,:\s]*|\b(?:hey|hi|hello|ok|okay|yo)\s+(?:laura|alora|luma|aura|tomorrow|mora|dora|no\s+more)\b[,:\s]*/i;

function extractWakeCommand(transcript: string): { detected: boolean; command: string } {
  // Ignore obvious self-echo of our own startup/status phrases.
  if (/\blumora\s+(?:voice\s+is\s+ready|ai\s+is|reads\s+visible|only\s+reads|never\s+submits)\b/i.test(transcript)) {
    return { detected: false, command: "" };
  }
  const match = WAKE_WORD_REGEX.exec(transcript);
  if (!match) return { detected: false, command: "" };
  const after = transcript.slice(match.index + match[0].length).trim();
  return { detected: true, command: after };
}

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function VoiceProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const [state, setState] = useState<VoiceState>("idle");
  const [statusMessage, setStatusMessage] = useState(
    "Lumora Voice is ready. Hold Spacebar and speak a command anytime.",
  );
  const [interimTranscript, setInterimTranscript] = useState("");
  const [messages, setMessages] = useState<VoiceMessage[]>([]);
  const [lastAssistantText, setLastAssistantText] = useState("");
  const [language, setLanguageState] = useState<VoiceLanguage>("en-IN");
  const [speechRate, setSpeechRateState] = useState<number>(1.0);
  const [handsFree, setHandsFree] = useState(false);
  const [wakeWordEnabled, setWakeWordEnabledState] = useState(false);
  const [wakeWordActive, setWakeWordActive] = useState(false);
  const [companionMode, setCompanionModeState] = useState(false);
  const [highContrast, setHighContrastState] = useState(false);
  const [textScale, setTextScaleState] = useState<"normal" | "large" | "xlarge">("normal");
  const [isOnline, setIsOnline] = useState(true);
  const [recognitionSupported, setRecognitionSupported] = useState(false);
  const [synthesisSupported, setSynthesisSupported] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [pendingVisionTask, setPendingVisionTask] = useState<VisionTask | null>(null);
  const [lastVisionResult, setLastVisionResult] = useState<LastVisionResult | null>(null);
  const [lastLocation, setLastLocation] = useState<{
    latitude: number;
    longitude: number;
    accuracy?: number;
  } | null>(null);
  const [textChunks, setTextChunks] = useState<string[]>([]);
  const [chunkIndex, setChunkIndex] = useState(0);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeRecRef = useRef<SpeechRecognitionLike | null>(null);
  const wakeRestartTimerRef = useRef<number | null>(null);
  const wakeWordEnabledRef = useRef(false);
  const companionModeRef = useRef(false);
  const stateRef = useRef<VoiceState>("idle");
  const handsFreeRef = useRef(false);
  const languageRef = useRef<VoiceLanguage>("en-IN");
  const speechRateRef = useRef(1.0);
  const lastAssistantRef = useRef("");
  const messagesRef = useRef<VoiceMessage[]>([]);
  const pendingActionRef = useRef<PendingAction>(null);
  const lastVisionRef = useRef<LastVisionResult | null>(null);
  const lastLocationRef = useRef<typeof lastLocation>(null);
  const chunksRef = useRef<string[]>([]);
  const chunkIndexRef = useRef(0);
  const pathnameRef = useRef(pathname || "/");
  const startListeningRef = useRef<(opts?: { announceListening?: boolean; pushToTalk?: boolean }) => void>(() => {});
  const abortControllerRef = useRef<AbortController | null>(null);
  const spaceHeldRef = useRef(false);
  const spaceCancelledRef = useRef(false);
  const listeningCueTimerRef = useRef<number | null>(null);
  const interruptResetTimerRef = useRef<number | null>(null);
  const startupAnnouncedRef = useRef(false);

  const transitionTo = useCallback((next: VoiceState, message?: string) => {
    stateRef.current = next;
    setState(next);
    if (message !== undefined) setStatusMessage(message);
  }, []);

  useEffect(() => { stateRef.current = state; }, [state]);
  useEffect(() => { handsFreeRef.current = handsFree; }, [handsFree]);
  useEffect(() => { wakeWordEnabledRef.current = wakeWordEnabled; }, [wakeWordEnabled]);
  useEffect(() => { companionModeRef.current = companionMode; }, [companionMode]);
  useEffect(() => { languageRef.current = language; }, [language]);
  useEffect(() => { speechRateRef.current = speechRate; }, [speechRate]);
  useEffect(() => { lastAssistantRef.current = lastAssistantText; }, [lastAssistantText]);
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { pendingActionRef.current = pendingAction; }, [pendingAction]);
  useEffect(() => { lastVisionRef.current = lastVisionResult; }, [lastVisionResult]);
  useEffect(() => { lastLocationRef.current = lastLocation; }, [lastLocation]);
  useEffect(() => { chunksRef.current = textChunks; }, [textChunks]);
  useEffect(() => { chunkIndexRef.current = chunkIndex; }, [chunkIndex]);
  useEffect(() => { pathnameRef.current = pathname || "/"; }, [pathname]);

  useEffect(() => {
    setRecognitionSupported(isSpeechRecognitionSupported());
    setSynthesisSupported(isSpeechSynthesisSupported());
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);

    try {
      const savedRate = Number(window.localStorage.getItem(RATE_STORAGE_KEY));
      if (Number.isFinite(savedRate) && savedRate >= 0.6 && savedRate <= 1.8) {
        setSpeechRateState(savedRate);
      }
      const savedLang = window.localStorage.getItem(LANG_STORAGE_KEY) as VoiceLanguage | null;
      if (savedLang === "en-IN" || savedLang === "hi-IN" || savedLang === "te-IN") {
        setLanguageState(savedLang);
      }
      if (window.localStorage.getItem(WAKE_STORAGE_KEY) === "true") {
        wakeWordEnabledRef.current = true;
        setWakeWordEnabledState(true);
      }
      if (window.localStorage.getItem(CONTRAST_STORAGE_KEY) === "true") {
        setHighContrastState(true);
        document.documentElement.classList.add("high-contrast");
      }
      const savedScale = window.localStorage.getItem(SCALE_STORAGE_KEY);
      if (savedScale === "normal" || savedScale === "large" || savedScale === "xlarge") {
        setTextScaleState(savedScale);
        document.documentElement.dataset.textScale = savedScale;
      }
      if (window.localStorage.getItem(COMPANION_STORAGE_KEY) === "true") {
        companionModeRef.current = true;
        setCompanionModeState(true);
      }
    } catch {
      // localStorage may be disabled in privacy mode.
    }

    const onOnline = () => setIsOnline(true);
    const onOffline = () => {
      setIsOnline(false);
      setStatusMessage("You are offline. Essential voice controls like navigation, date, and repeat still work.");
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    if (!startupAnnouncedRef.current) {
      startupAnnouncedRef.current = true;
      const readyText = "Lumora Voice is ready. Hold Spacebar and speak a command anytime.";
      setStatusMessage(readyText);
      // Best-effort startup announcement; browsers may block autoplay before a user gesture.
      if (isSpeechSynthesisSupported()) {
        try {
          speakText(readyText, { lang: languageRef.current, rate: speechRateRef.current });
        } catch {
          // Ignore autoplay restrictions gracefully.
        }
      }
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      if (listeningCueTimerRef.current !== null) window.clearTimeout(listeningCueTimerRef.current);
      if (interruptResetTimerRef.current !== null) window.clearTimeout(interruptResetTimerRef.current);
      if (wakeRestartTimerRef.current !== null) window.clearTimeout(wakeRestartTimerRef.current);
      abortControllerRef.current?.abort();
      recognitionRef.current?.stop();
      wakeRecRef.current?.stop();
      stopSpeech();
    };
  }, []);

  const appendMessage = useCallback(
    (
      role: VoiceMessage["role"],
      text: string,
      extras?: Pick<VoiceMessage, "toolName" | "status" | "actionUrl" | "actionLabel">,
    ) => {
      const entry: VoiceMessage = {
        id: createId(),
        role,
        text,
        timestamp: nowTimeLabel(),
        ...extras,
      };
      setMessages((prev) => [...prev.slice(-39), entry]);
    },
    [],
  );

  const speak = useCallback(
    (text: string, opts?: { continueHandsFree?: boolean; recordAsLast?: boolean }) => {
      if (!text.trim()) return;
      if (opts?.recordAsLast !== false) {
        setLastAssistantText(text);
      }
      setStatusMessage(text);

      const started = speakText(text, {
        lang: languageRef.current,
        rate: speechRateRef.current,
        onStart: () => {
          setState("speaking");
        },
        onEnd: () => {
          if (pendingActionRef.current) {
            setState("awaiting_confirmation");
            return;
          }
          setState("idle");
          if (opts?.continueHandsFree && handsFreeRef.current) {
            window.setTimeout(() => {
              if (handsFreeRef.current && stateRef.current === "idle") {
                startListeningRef.current();
              }
            }, 350);
          }
        },
        onError: () => {
          setState("idle");
        },
      });

      if (!started) {
        setState(pendingActionRef.current ? "awaiting_confirmation" : "idle");
      }
    },
    [],
  );

  const setLanguage = useCallback(
    (lang: VoiceLanguage) => {
      setLanguageState(lang);
      try {
        window.localStorage.setItem(LANG_STORAGE_KEY, lang);
      } catch {
        // Safe ignore.
      }
    },
    [],
  );

  const setSpeechRate = useCallback((rate: number) => {
    const clamped = Math.round(Math.min(1.8, Math.max(0.6, rate)) * 10) / 10;
    setSpeechRateState(clamped);
    try {
      window.localStorage.setItem(RATE_STORAGE_KEY, String(clamped));
    } catch {
      // Safe ignore.
    }
  }, []);

  const setHighContrast = useCallback(
    (enabled: boolean) => {
      setHighContrastState(enabled);
      if (typeof document !== "undefined") {
        document.documentElement.classList.toggle("high-contrast", enabled);
      }
      try {
        window.localStorage.setItem(CONTRAST_STORAGE_KEY, String(enabled));
      } catch {
        // Safe ignore.
      }
      speak(enabled ? "High contrast mode turned on." : "High contrast mode turned off.", { recordAsLast: false });
    },
    [speak],
  );

  const setTextScale = useCallback(
    (scale: "normal" | "large" | "xlarge") => {
      setTextScaleState(scale);
      if (typeof document !== "undefined") {
        document.documentElement.dataset.textScale = scale;
      }
      try {
        window.localStorage.setItem(SCALE_STORAGE_KEY, scale);
      } catch {
        // Safe ignore.
      }
      speak(`Text size set to ${scale}.`, { recordAsLast: false });
    },
    [speak],
  );

  const setCompanionMode = useCallback(
    (enabled: boolean) => {
      companionModeRef.current = enabled;
      setCompanionModeState(enabled);
      try {
        window.localStorage.setItem(COMPANION_STORAGE_KEY, String(enabled));
      } catch {
        // Safe ignore.
      }
      const msg = enabled
        ? "Emotional support mode is on. I am an AI companion here to listen calmly and support you."
        : "Emotional support mode turned off.";
      appendMessage("assistant", msg, { toolName: "setCompanionMode", status: "ok" });
      speak(msg, { continueHandsFree: true });
    },
    [appendMessage, speak],
  );

  const readCurrentPage = useCallback(() => {
    if (typeof document === "undefined") return;
    const main = document.querySelector("#main-content") ?? document.body;
    const heading = main.querySelector("h1")?.textContent?.trim();
    const firstPara = main.querySelector("p")?.textContent?.trim();
    const summary = [
      heading ? `You are on: ${heading}.` : "Reading current page.",
      firstPara ? firstPara.slice(0, 280) : "",
    ]
      .filter(Boolean)
      .join(" ");
    appendMessage("assistant", summary, { toolName: "readCurrentPage", status: "ok" });
    speak(summary, { continueHandsFree: true });
  }, [appendMessage, speak]);

  const startBreathingExercise = useCallback(() => {
    const script =
      "Let's take a gentle breath together. Breathe in slowly through your nose for four seconds: one, two, three, four. Hold softly for four seconds: one, two, three, four. Now breathe out slowly for six seconds: one, two, three, four, five, six. You are doing great. Say repeat to do another round, or tell me how you are feeling.";
    appendMessage("assistant", script, { toolName: "startBreathingExercise", status: "ok" });
    speak(script, { continueHandsFree: true });
  }, [appendMessage, speak]);

  const stopSpeakingNow = useCallback(() => {
    stopSpeech();
    setState(pendingActionRef.current ? "awaiting_confirmation" : "idle");
    setStatusMessage("Speech stopped.");
  }, []);

  const repeatLastResponse = useCallback(() => {
    const last = lastAssistantRef.current;
    if (!last) {
      speak("There is no previous response to repeat yet.", { recordAsLast: false });
      return;
    }
    speak(last, { continueHandsFree: true, recordAsLast: false });
  }, [speak]);

  const readRemainingText = useCallback(() => {
    const chunks = chunksRef.current;
    const nextIdx = chunkIndexRef.current + 1;
    if (!chunks.length || nextIdx >= chunks.length) {
      speak("There is no more remaining text to read.");
      return;
    }
    setChunkIndex(nextIdx);
    const hasMore = nextIdx + 1 < chunks.length;
    const suffix = hasMore ? " Say read more to continue." : "";
    const text = `${chunks[nextIdx]}${suffix}`;
    appendMessage("assistant", text, { toolName: "readRemainingText", status: "ok" });
    speak(text, { continueHandsFree: true });
  }, [appendMessage, speak]);

  const getCurrentCoords = useCallback(
    () =>
      new Promise<{ latitude: number; longitude: number; accuracy: number }>((resolve, reject) => {
        if (typeof navigator === "undefined" || !navigator.geolocation) {
          reject(new Error("Geolocation is not supported by this browser."));
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const coords = {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
            };
            setLastLocation(coords);
            resolve(coords);
          },
          (err) => {
            if (err.code === err.PERMISSION_DENIED) {
              reject(new Error("Location permission was denied. Please enable it in your browser settings."));
            } else if (err.code === err.POSITION_UNAVAILABLE) {
              reject(new Error("Your current location is unavailable right now."));
            } else {
              reject(new Error("The location request timed out. Please try again."));
            }
          },
          { enableHighAccuracy: true, timeout: 12_000, maximumAge: 15_000 },
        );
      }),
    [],
  );

  const executeEmergencyRequest = useCallback(
    async (reason?: string) => {
      setState("executing");
      setPendingAction(null);
      setStatusMessage("Checking emergency assistance status…");

      let coords: { latitude: number; longitude: number; accuracy: number } | undefined;
      try {
        coords = await getCurrentCoords();
      } catch {
        // Proceed without coordinates; server validates properly.
      }

      try {
        const res = await fetch("/api/emergency", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(coords ? { ...coords, reason } : { reason }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
        if (res.status === 401) {
          const msg =
            "You need to sign in before checking emergency assistance. No alert was sent. Say open login to sign in.";
          appendMessage("assistant", msg, {
            toolName: "sendEmergencyAlert",
            status: "warning",
            actionUrl: "/login",
            actionLabel: "Sign in",
          });
          speak(msg, { continueHandsFree: true });
          return;
        }
        const msg =
          data.error ||
          data.message ||
          "Emergency delivery is not confirmed in this build. No alert was sent.";
        appendMessage("assistant", msg, {
          toolName: "sendEmergencyAlert",
          status: res.ok ? "ok" : "warning",
          actionUrl: "/emergency",
          actionLabel: "Open Emergency page",
        });
        speak(msg, { continueHandsFree: true });
      } catch {
        const msg = "The emergency service is unavailable. No alert was confirmed as sent.";
        appendMessage("assistant", msg, { toolName: "sendEmergencyAlert", status: "error" });
        setState("error");
        speak(msg);
      }
    },
    [appendMessage, getCurrentCoords, speak],
  );

  const runToolCall = useCallback(
    async (call: ValidatedToolCall, modelReply: string): Promise<boolean> => {
      const visionTask = VISION_TASK_BY_TOOL[call.name];
      if (visionTask) {
        setState("awaiting_image");
        setPendingVisionTask(visionTask);
        const prompt =
          modelReply ||
          `Opening camera for ${visionTask.replace("-", " ")}. Point your camera or choose an image.`;
        appendMessage("assistant", prompt, { toolName: call.name, status: "ok" });
        speak(prompt, { continueHandsFree: false });
        return true;
      }

      switch (call.name) {
        case "stopSpeaking": {
          stopSpeakingNow();
          return true;
        }
        case "repeatLastResponse": {
          repeatLastResponse();
          return true;
        }
        case "readRemainingText": {
          readRemainingText();
          return true;
        }
        case "getDateTime": {
          const msg = formatLocalDateTime(languageRef.current);
          appendMessage("assistant", msg, { toolName: "getDateTime", status: "ok" });
          speak(msg, { continueHandsFree: true });
          return true;
        }
        case "setSpeechRate": {
          setSpeechRate(call.args.rate);
          const msg = `Speech speed set to ${call.args.rate} times.`;
          appendMessage("assistant", msg, { toolName: "setSpeechRate", status: "ok" });
          speak(msg, { continueHandsFree: true });
          return true;
        }
        case "setLanguage": {
          setLanguage(call.args.language);
          const label =
            call.args.language === "hi-IN"
              ? "Hindi"
              : call.args.language === "te-IN"
                ? "Telugu"
                : "English";
          const msg = `Language switched to ${label}.`;
          appendMessage("assistant", msg, { toolName: "setLanguage", status: "ok" });
          speak(msg, { continueHandsFree: true });
          return true;
        }
        case "listModules": {
          const msg =
            "You can say: open object detection, read text, identify currency, read medicine packaging, where am I, start navigation, emergency SOS, emotional support mode, breathing exercise, high contrast on, bigger text, read this page, or open guardian dashboard.";
          appendMessage("assistant", msg, { toolName: "listModules", status: "ok" });
          speak(msg, { continueHandsFree: true });
          return true;
        }
        case "readCurrentPage": {
          readCurrentPage();
          return true;
        }
        case "setHighContrast": {
          setHighContrast(call.args.enabled);
          return true;
        }
        case "setTextScale": {
          setTextScale(call.args.scale);
          return true;
        }
        case "setCompanionMode": {
          setCompanionMode(call.args.enabled);
          return true;
        }
        case "startBreathingExercise": {
          startBreathingExercise();
          return true;
        }
        case "searchWeb":
        case "browseWebsite": {
          const isSearch = call.name === "searchWeb";
          const label = isSearch ? call.args.query : call.args.url;
          transitionTo(
            "executing",
            isSearch
              ? `Searching the web for "${label}"…`
              : `Reading ${label} inside Lumora…`,
          );
          try {
            const browseRes = await fetch("/api/browse", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(
                isSearch ? { query: call.args.query } : { url: call.args.url },
              ),
            });
            const browseData = (await browseRes.json().catch(() => ({}))) as {
              error?: string;
              mode?: "search" | "page";
              title?: string;
              results?: Array<{ title: string; href: string; snippet: string }>;
              blocks?: Array<{ type: "heading" | "text"; text: string }>;
            };

            if (!browseRes.ok) {
              const errMsg =
                browseData.error || "Could not reach that website right now.";
              appendMessage("assistant", errMsg, {
                toolName: call.name,
                status: "error",
                actionUrl: "/web-navigator",
                actionLabel: "Open Website Navigator",
              });
              speak(errMsg, { continueHandsFree: true });
              return true;
            }

            const rawText =
              browseData.mode === "search"
                ? (browseData.results ?? [])
                    .slice(0, 6)
                    .map((r, i) => `${i + 1}. ${r.title}: ${r.snippet}`)
                    .join("\n") || "No results found."
                : `${browseData.title ?? label}\n` +
                  (browseData.blocks ?? [])
                    .slice(0, 14)
                    .map((b) => b.text)
                    .join(" ");

            // Store for follow-up questions ("tell me more", "read the rest").
            const chunks = splitIntoSpeechChunks(rawText, 360);
            setTextChunks(chunks);
            setChunkIndex(0);
            setLastVisionResult({
              task: "ocr",
              text: rawText.slice(0, 3500),
              timestamp: nowTimeLabel(),
            });

            // Ask Gemini to summarize the real live web data naturally for voice.
            let answer = chunks[0] ?? rawText.slice(0, 360);
            try {
              const voiceRes = await fetch("/api/voice", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  message: `Answer the user naturally based on this ${isSearch ? "web search" : "webpage"}.`,
                  history: messagesRef.current
                    .filter((m) => m.role === "user" || m.role === "assistant")
                    .slice(-8)
                    .map((m) => ({ role: m.role as "user" | "assistant", text: m.text })),
                  context: {
                    currentPath: pathnameRef.current,
                    language: languageRef.current,
                    companionMode: companionModeRef.current,
                    lastVisionResult: {
                      task: "ocr",
                      text: rawText.slice(0, 2500),
                      timestamp: nowTimeLabel(),
                    },
                  },
                  toolResult: {
                    name: call.name,
                    success: true,
                    output: rawText.slice(0, 2600),
                  },
                }),
              });
              const voiceData = (await voiceRes.json().catch(() => ({}))) as VoiceApiResponse;
              if (voiceRes.ok && voiceData.reply) {
                answer = voiceData.reply;
              }
            } catch {
              // Keep direct readable chunk if Gemini summarization is temporarily busy.
            }

            const finalSpoken =
              chunks.length > 1 ? `${answer} Say read more to hear more from this page.` : answer;
            appendMessage("assistant", finalSpoken, {
              toolName: call.name,
              status: "ok",
              actionUrl: "/web-navigator",
              actionLabel: "Open Website Navigator",
            });
            speak(finalSpoken, { continueHandsFree: true });
          } catch {
            const errMsg = "Network error while reading that website.";
            appendMessage("assistant", errMsg, { toolName: call.name, status: "error" });
            speak(errMsg, { continueHandsFree: true });
          }
          return true;
        }
        case "goBack": {
          const msg = "Going back to the previous page.";
          appendMessage("assistant", msg, { toolName: "goBack", status: "ok" });
          speak(msg, { continueHandsFree: true });
          router.back();
          return true;
        }
        case "navigateToModule": {
          const target = MODULE_ROUTES[call.args.moduleName];
          const msg = modelReply || `Opening ${target.label}.`;
          appendMessage("assistant", msg, {
            toolName: "navigateToModule",
            status: "ok",
            actionUrl: target.path,
            actionLabel: `Open ${target.label}`,
          });
          router.push(target.path);
          speak(msg, { continueHandsFree: true });
          return true;
        }
        case "getCurrentLocation": {
          transitionTo("executing", "Finding your precise locality and city…");
          try {
            const coords = await getCurrentCoords();
            let msg = "";
            try {
              const geoRes = await fetch("/api/location", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ latitude: coords.latitude, longitude: coords.longitude }),
              });
              const geo = (await geoRes.json().catch(() => ({}))) as { spoken?: string; shortAddress?: string };
              if (geoRes.ok && geo.spoken) {
                const accuracyText =
                  coords.accuracy > 0 ? ` Accuracy is about ${Math.round(coords.accuracy)} meters.` : "";
                msg = `${geo.spoken}${accuracyText}`;
              }
            } catch {
              // Handled below without reading raw coordinates aloud.
            }
            if (!msg) {
              msg = "I found your device location, but could not look up the exact street and city name right now. Please try again in a moment.";
            }
            appendMessage("assistant", msg, {
              toolName: "getCurrentLocation",
              status: "ok",
              actionUrl: "/location",
              actionLabel: "Open Location page",
            });
            speak(msg, { continueHandsFree: true });
          } catch (err) {
            const msg =
              err instanceof Error ? err.message : "Could not retrieve your location.";
            appendMessage("assistant", msg, { toolName: "getCurrentLocation", status: "error" });
            speak(msg, { continueHandsFree: true });
          }
          return true;
        }
        case "startNavigation": {
          setState("executing");
          setStatusMessage(`Preparing navigation to ${call.args.destination}…`);
          let originParam = "";
          try {
            const coords = await getCurrentCoords();
            originParam = `&origin=${coords.latitude},${coords.longitude}`;
          } catch {
            // Maps can still open destination search without origin.
          }
          const mapsUrl = `https://www.google.com/maps/dir/?api=1&travelmode=walking${originParam}&destination=${encodeURIComponent(call.args.destination)}`;
          const msg = `Walking directions to ${call.args.destination} are ready. Use the Open Directions button to launch navigation.`;
          appendMessage("assistant", msg, {
            toolName: "startNavigation",
            status: "ok",
            actionUrl: mapsUrl,
            actionLabel: `Open directions to ${call.args.destination}`,
          });
          speak(msg, { continueHandsFree: true });
          return true;
        }
        case "sendEmergencyAlert": {
          if (call.args.confirmed === true && pendingActionRef.current?.type === "emergency") {
            await executeEmergencyRequest(call.args.reason ?? pendingActionRef.current.reason);
            return true;
          }
          setPendingAction({ type: "emergency", reason: call.args.reason });
          setState("awaiting_confirmation");
          const msg =
            "Please confirm: do you want to start an emergency alert request to your trusted guardian? Say yes to confirm, or no to cancel.";
          appendMessage("assistant", msg, {
            toolName: "sendEmergencyAlert",
            status: "warning",
          });
          speak(msg, { continueHandsFree: false });
          return true;
        }
      }
      return false;
    },
    [
      appendMessage,
      executeEmergencyRequest,
      getCurrentCoords,
      readRemainingText,
      repeatLastResponse,
      router,
      setLanguage,
      setSpeechRate,
      speak,
      stopSpeakingNow,
    ],
  );

  const handleVisionCapture = useCallback(
    async (file: File) => {
      const task = pendingVisionTask;
      setPendingVisionTask(null);
      if (!task) return;

      setState("executing");
      setStatusMessage("Analyzing image with Lumora vision…");

      const formData = new FormData();
      formData.append("image", file);

      try {
        abortControllerRef.current?.abort();
        const controller = new AbortController();
        abortControllerRef.current = controller;

        const response = await fetch(`/api/vision/${task}`, {
          method: "POST",
          body: formData,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
          result?: { text?: string; informationalOnly?: boolean };
        };

        if (response.status === 401) {
          const msg =
            "Please sign in first to use camera recognition. Say open login to go to the sign in page.";
          appendMessage("assistant", msg, {
            status: "warning",
            actionUrl: "/login",
            actionLabel: "Sign in",
          });
          speak(msg, { continueHandsFree: true });
          return;
        }
        if (!response.ok || !data.result?.text) {
          const msg = data.error || "Vision analysis could not be completed. Please try again.";
          appendMessage("assistant", msg, { status: "error" });
          setState("error");
          speak(msg, { continueHandsFree: true });
          return;
        }

        const rawText = data.result.text.trim();
        const safetySuffix =
          task === "medicine"
            ? " Note: this is packaging information only, not medical or dosage advice. Please consult a doctor or pharmacist."
            : "";

        setLastVisionResult({
          task,
          text: rawText,
          timestamp: nowTimeLabel(),
          informationalOnly: Boolean(data.result.informationalOnly || task === "medicine"),
        });

        const chunks = splitIntoSpeechChunks(rawText, 360);
        setTextChunks(chunks);
        setChunkIndex(0);

        const firstChunk = chunks[0] ?? rawText;
        const moreHint = chunks.length > 1 ? " Say read more to hear the rest." : "";
        const spokenOutput = `${firstChunk}${moreHint}${safetySuffix}`;

        appendMessage("assistant", spokenOutput, {
          toolName:
            task === "object-recognition"
              ? "identifyObjects"
              : task === "ocr"
                ? "readText"
                : task === "currency"
                  ? "recognizeCurrency"
                  : "identifyMedicine",
          status: "ok",
        });
        speak(spokenOutput, { continueHandsFree: true });
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        const msg = "Could not connect to the vision service. Please check your internet connection and try again.";
        appendMessage("assistant", msg, { status: "error" });
        transitionTo("error", msg);
        speak(msg, { continueHandsFree: true });
      } finally {
        abortControllerRef.current = null;
      }
    },
    [appendMessage, pendingVisionTask, speak],
  );

  const submitCommand = useCallback(
    async (rawText: string) => {
      const cleaned = rawText.trim();
      if (!cleaned) return;

      stopSpeech();
      setInterimTranscript("");
      appendMessage("user", cleaned);
      setState("processing");
      setStatusMessage("Thinking…");

      const ctx = {
        currentPath: pathnameRef.current,
        language: languageRef.current,
        companionMode: companionModeRef.current,
        lastVisionResult: lastVisionRef.current,
        remainingTextAvailable: chunkIndexRef.current + 1 < chunksRef.current.length,
        lastLocation: lastLocationRef.current,
        pendingAction: pendingActionRef.current,
        lastAssistantText: lastAssistantRef.current,
      };

      // Handle explicit offline/confirmation immediately when offline.
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const offline = parseOfflineCommand(cleaned, ctx);
        if (offline.matched) {
          if (offline.toolCalls.length > 0) {
            await runToolCall(offline.toolCalls[0], offline.reply);
          } else {
            setPendingAction(null);
            appendMessage("assistant", offline.reply, { status: "ok" });
            speak(offline.reply, { continueHandsFree: true });
          }
          return;
        }
        const msg =
          "You appear to be offline. I can still navigate pages, go back, repeat, read the date and time, or adjust speech speed.";
        appendMessage("assistant", msg, { status: "warning" });
        speak(msg, { continueHandsFree: true });
        return;
      }

      // Ask server-side Gemini Function Calling agent first.
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      try {
        const response = await fetch("/api/voice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            message: cleaned,
            history: messagesRef.current
              .filter((m) => m.role === "user" || m.role === "assistant")
              .slice(-14)
              .map((m) => ({ role: m.role as "user" | "assistant", text: m.text })),
            context: ctx,
          }),
        });
        if (controller.signal.aborted) return;

        const data = (await response.json().catch(() => ({}))) as VoiceApiResponse;
        if (response.ok && data.source === "gemini") {
          if (data.toolCalls?.length > 0) {
            await runToolCall(data.toolCalls[0], data.reply);
            return;
          }
          if (pendingActionRef.current && /\b(no|cancel|stop|abort|never mind)\b/i.test(cleaned)) {
            setPendingAction(null);
          }
          const reply = data.reply || "I am here to help. What would you like to do next?";
          appendMessage("assistant", reply, { status: "ok" });
          speak(reply, { continueHandsFree: true });
          return;
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        // Fall through to deterministic offline/local parser.
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }

      // Graceful fallback to local parser if Gemini is unavailable.
      const fallback = parseOfflineCommand(cleaned, ctx);
      if (fallback.matched) {
        if (fallback.toolCalls.length > 0) {
          await runToolCall(fallback.toolCalls[0], fallback.reply);
        } else {
          setPendingAction(null);
          appendMessage("assistant", fallback.reply, { status: "ok" });
          speak(fallback.reply, { continueHandsFree: true });
        }
        return;
      }

      const errorMsg =
        "The AI voice service is temporarily unavailable. You can still say open object detection, read text, identify currency, where am I, go back, or today's date.";
      appendMessage("assistant", errorMsg, { status: "warning" });
      speak(errorMsg, { continueHandsFree: true });
    },
    [appendMessage, runToolCall, speak],
  );

  const interrupt = useCallback(() => {
    if (listeningCueTimerRef.current !== null) {
      window.clearTimeout(listeningCueTimerRef.current);
      listeningCueTimerRef.current = null;
    }
    if (interruptResetTimerRef.current !== null) {
      window.clearTimeout(interruptResetTimerRef.current);
      interruptResetTimerRef.current = null;
    }
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    stopSpeech();
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.abort?.();
        rec.stop();
      } catch {
        // Safe no-op.
      }
    }
    setInterimTranscript("");
    transitionTo("interrupted", "Stopped.");
    interruptResetTimerRef.current = window.setTimeout(() => {
      interruptResetTimerRef.current = null;
      if (stateRef.current === "interrupted") {
        transitionTo(
          pendingActionRef.current ? "awaiting_confirmation" : "idle",
          "Lumora Voice is ready. Hold Spacebar and speak a command anytime.",
        );
      }
    }, 800);
  }, [transitionTo]);

  const stopListening = useCallback(() => {
    if (listeningCueTimerRef.current !== null) {
      window.clearTimeout(listeningCueTimerRef.current);
      listeningCueTimerRef.current = null;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // Safe no-op.
    }
    setInterimTranscript("");
    if (stateRef.current === "listening") {
      transitionTo("processing", "Processing your command…");
    }
  }, [transitionTo]);

  const startListening = useCallback(
    (opts?: { announceListening?: boolean; pushToTalk?: boolean }) => {
      if (recognitionRef.current) {
        return;
      }
      if (!isSpeechRecognitionSupported()) {
        const msg =
          "Speech recognition is not supported by this browser. You can still type your command below and hear spoken responses.";
        transitionTo("error", msg);
        speak(msg, { recordAsLast: false });
        return;
      }

      if (listeningCueTimerRef.current !== null) {
        window.clearTimeout(listeningCueTimerRef.current);
        listeningCueTimerRef.current = null;
      }
      if (interruptResetTimerRef.current !== null) {
        window.clearTimeout(interruptResetTimerRef.current);
        interruptResetTimerRef.current = null;
      }

      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      stopSpeech();

      const beginRecognition = () => {
        // If user already released Spacebar during the brief cue, do not start mic.
        if (opts?.pushToTalk && !spaceHeldRef.current) {
          transitionTo(pendingActionRef.current ? "awaiting_confirmation" : "idle");
          return;
        }
        if (recognitionRef.current) return;

        const recognition = createSpeechRecognition(languageRef.current);
        if (!recognition) return;

        let finalTranscript = "";
        let hadError = false;

        recognition.onstart = () => {
          transitionTo(
            "listening",
            opts?.pushToTalk
              ? "I'm listening… release Spacebar when you're done."
              : "Listening… speak your command now.",
          );
          setInterimTranscript("");
        };

        recognition.onresult = (event) => {
          let interim = "";
          for (let i = event.resultIndex ?? 0; i < event.results.length; i += 1) {
            const res = event.results[i];
            const piece = res?.[0]?.transcript ?? "";
            if (res?.isFinal) {
              finalTranscript += `${piece} `;
            } else {
              interim += piece;
            }
          }
          setInterimTranscript(interim.trim() || finalTranscript.trim());
        };

        recognition.onerror = (event) => {
          hadError = true;
          const code = event.error || "unknown";
          const friendly = explainSpeechError(code);
          if (code === "aborted") {
            return;
          }
          if (code === "no-speech" && (handsFreeRef.current || opts?.pushToTalk)) {
            transitionTo("idle", friendly);
            return;
          }
          transitionTo("error", friendly);
          speak(friendly, { recordAsLast: false });
        };

        recognition.onend = () => {
          recognitionRef.current = null;
          spaceHeldRef.current = false;
          const cleaned = finalTranscript.trim();
          if (cleaned) {
            void submitCommand(cleaned);
          } else if (!hadError && stateRef.current !== "interrupted") {
            transitionTo(pendingActionRef.current ? "awaiting_confirmation" : "idle");
            setInterimTranscript("");
          }
        };

        recognitionRef.current = recognition;
        try {
          recognition.start();
        } catch {
          recognitionRef.current = null;
          transitionTo("error", "Could not start microphone listening. Please try again.");
        }
      };

      if (opts?.announceListening && isSpeechSynthesisSupported()) {
        transitionTo("listening", "I'm listening…");
        let started = false;
        const startOnce = () => {
          if (started) return;
          started = true;
          if (listeningCueTimerRef.current !== null) {
            window.clearTimeout(listeningCueTimerRef.current);
            listeningCueTimerRef.current = null;
          }
          beginRecognition();
        };
        const spoke = speakText("I'm listening", {
          lang: languageRef.current,
          rate: Math.min(1.4, Math.max(1.0, speechRateRef.current)),
          onEnd: startOnce,
          onError: startOnce,
        });
        if (!spoke) {
          startOnce();
          return;
        }
        // Safety fallback so recording starts promptly even if browser delays TTS onEnd.
        listeningCueTimerRef.current = window.setTimeout(startOnce, 650);
      } else {
        beginRecognition();
      }
    },
    [speak, submitCommand, transitionTo],
  );

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  const toggleListening = useCallback(() => {
    if (stateRef.current === "listening") {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

  const confirmPendingAction = useCallback(async () => {
    if (pendingActionRef.current?.type === "emergency") {
      await executeEmergencyRequest(pendingActionRef.current.reason);
    }
  }, [executeEmergencyRequest]);

  const cancelPendingAction = useCallback(() => {
    setPendingAction(null);
    const msg = "Cancelled. No emergency alert was requested.";
    appendMessage("assistant", msg, { status: "ok" });
    speak(msg, { continueHandsFree: true });
  }, [appendMessage, speak]);

  const clearConversation = useCallback(() => {
    setMessages([]);
    setLastAssistantText("");
    setTextChunks([]);
    setChunkIndex(0);
    setPendingAction(null);
    setStatusMessage("Conversation cleared.");
  }, []);

  const openCameraForTask = useCallback(
    (task: VisionTask) => {
      setPendingVisionTask(task);
      setState("awaiting_image");
      speak(
        task === "medicine"
          ? "Opening camera for medicine packaging. I only read printed text and do not give dosage advice."
          : `Opening camera for ${task.replace("-", " ")}.`,
        { recordAsLast: false },
      );
    },
    [speak],
  );

  // Global keyboard shortcuts:
  // - SPACEBAR (hold to talk, release to send; press while busy/speaking to interrupt)
  // - Alt+M (toggle listening)
  // - Escape (interrupt ongoing speech or processing)
  useEffect(() => {
    function isEditableTarget(target: EventTarget | null): boolean {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
      if (target.isContentEditable) return true;
      if (target.getAttribute("role") === "textbox") return true;
      return false;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.altKey && (event.key === "m" || event.key === "M")) {
        event.preventDefault();
        toggleListening();
        return;
      }

      if (event.key === "Escape") {
        const current = stateRef.current;
        if (current === "speaking" || current === "processing" || current === "executing" || current === "listening") {
          event.preventDefault();
          interrupt();
        }
        return;
      }

      if (event.code === "Space" && !event.altKey && !event.ctrlKey && !event.metaKey) {
        if (isEditableTarget(event.target)) return;
        // Always prevent browser page scroll on Spacebar when not editing text.
        event.preventDefault();
        if (event.repeat) return;

        const current = stateRef.current;
        // Do NOT restart recording while interrupting an active operation.
        if (current === "speaking" || current === "processing" || current === "executing") {
          spaceCancelledRef.current = true;
          interrupt();
          return;
        }
        if (current === "listening" || spaceHeldRef.current) {
          return;
        }

        spaceCancelledRef.current = false;
        spaceHeldRef.current = true;
        startListeningRef.current({ announceListening: true, pushToTalk: true });
      }
    }

    function onKeyUp(event: KeyboardEvent) {
      if (event.code !== "Space") return;
      if (isEditableTarget(event.target) && !spaceHeldRef.current && !spaceCancelledRef.current) return;
      event.preventDefault();

      if (spaceCancelledRef.current) {
        spaceCancelledRef.current = false;
        return;
      }

      if (spaceHeldRef.current) {
        spaceHeldRef.current = false;
        if (listeningCueTimerRef.current !== null) {
          window.clearTimeout(listeningCueTimerRef.current);
          listeningCueTimerRef.current = null;
          stopSpeech();
        }
        if (recognitionRef.current) {
          stopListening();
        } else if (stateRef.current === "listening") {
          transitionTo(pendingActionRef.current ? "awaiting_confirmation" : "idle");
        }
      }
    }

    function handleFocusLoss() {
      spaceHeldRef.current = false;
      spaceCancelledRef.current = false;
      if (listeningCueTimerRef.current !== null) {
        window.clearTimeout(listeningCueTimerRef.current);
        listeningCueTimerRef.current = null;
      }
      if (recognitionRef.current) {
        stopListening();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", handleFocusLoss);
    document.addEventListener("visibilitychange", handleFocusLoss);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", handleFocusLoss);
      document.removeEventListener("visibilitychange", handleFocusLoss);
    };
  }, [interrupt, stopListening, toggleListening, transitionTo]);

  const setWakeWordEnabled = useCallback(
    (enabled: boolean) => {
      wakeWordEnabledRef.current = enabled;
      setWakeWordEnabledState(enabled);
      try {
        window.localStorage.setItem(WAKE_STORAGE_KEY, String(enabled));
      } catch {
        // Safe ignore.
      }
      if (enabled) {
        if (!isSpeechRecognitionSupported()) {
          wakeWordEnabledRef.current = false;
          setWakeWordEnabledState(false);
          const msg = "Wake word 'Hey Lumora' is not supported by this browser. Use Hold Spacebar or the text input instead.";
          setStatusMessage(msg);
          speak(msg, { recordAsLast: false });
          return;
        }
        const msg = "Wake word enabled. Say 'Hey Lumora' anytime to open and talk to me.";
        setStatusMessage(msg);
        speak(msg, { recordAsLast: false });
      } else {
        if (wakeRestartTimerRef.current !== null) {
          window.clearTimeout(wakeRestartTimerRef.current);
          wakeRestartTimerRef.current = null;
        }
        if (wakeRecRef.current) {
          const rec = wakeRecRef.current;
          wakeRecRef.current = null;
          rec.onresult = null;
          rec.onerror = null;
          rec.onend = null;
          try {
            rec.abort?.();
            rec.stop();
          } catch {
            // Safe no-op.
          }
        }
        setWakeWordActive(false);
        setStatusMessage("Wake word turned off.");
      }
    },
    [speak],
  );

  // Background wake-word listener for "Hey Lumora" / "Lumora" barge-in interruption.
  // Runs during idle, speaking, processing, and executing (paused only while active command mic or camera modal is open).
  useEffect(() => {
    function stopWakeListener() {
      if (wakeRestartTimerRef.current !== null) {
        window.clearTimeout(wakeRestartTimerRef.current);
        wakeRestartTimerRef.current = null;
      }
      if (wakeRecRef.current) {
        const rec = wakeRecRef.current;
        wakeRecRef.current = null;
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        try {
          rec.abort?.();
          rec.stop();
        } catch {
          // Safe no-op.
        }
      }
      setWakeWordActive(false);
    }

    const canListenForWake =
      state === "idle" ||
      state === "speaking" ||
      state === "processing" ||
      state === "executing" ||
      state === "awaiting_confirmation";

    if (!wakeWordEnabled || !canListenForWake || recognitionRef.current || !isSpeechRecognitionSupported()) {
      stopWakeListener();
      return;
    }

    let cancelled = false;
    let triggerHandled = false;
    let interimTriggerTimer: number | null = null;
    let handoffTimer: number | null = null;

    const clearWakeTimers = () => {
      if (interimTriggerTimer !== null) {
        window.clearTimeout(interimTriggerTimer);
        interimTriggerTimer = null;
      }
      if (handoffTimer !== null) {
        window.clearTimeout(handoffTimer);
        handoffTimer = null;
      }
    };

    const fireWakeTrigger = (command: string) => {
      if (cancelled || triggerHandled) return;
      triggerHandled = true;
      clearWakeTimers();
      stopWakeListener();

      const current = stateRef.current;
      // Barge-in: immediately interrupt ongoing speech, processing, or execution!
      if (current === "speaking" || current === "processing" || current === "executing") {
        abortControllerRef.current?.abort();
        abortControllerRef.current = null;
        stopSpeech();
        if (interruptResetTimerRef.current !== null) {
          window.clearTimeout(interruptResetTimerRef.current);
          interruptResetTimerRef.current = null;
        }
        transitionTo("interrupted", "Interrupted — I'm listening.");
      }

      if (pathnameRef.current !== "/voice") {
        router.push("/voice");
      }

      // Wait briefly so Chrome/macOS/Android fully release the microphone handle
      // before opening the command SpeechRecognition session.
      handoffTimer = window.setTimeout(() => {
        handoffTimer = null;
        if (command.length > 0) {
          if (/^(stop|quiet|cancel|shut up|silence)$/i.test(command)) {
            interrupt();
          } else {
            void submitCommand(command);
          }
        } else {
          startListeningRef.current({ announceListening: true });
        }
      }, 320);
    };

    const startWakeListener = () => {
      if (cancelled || !wakeWordEnabledRef.current || recognitionRef.current) {
        return;
      }
      const wakeRec = createSpeechRecognition(language);
      if (!wakeRec) return;
      wakeRec.continuous = true;
      wakeRec.interimResults = true;
      triggerHandled = false;

      wakeRec.onstart = () => {
        if (!cancelled) setWakeWordActive(true);
      };

      wakeRec.onresult = (event) => {
        if (cancelled || triggerHandled || recognitionRef.current) return;
        for (let i = event.resultIndex ?? 0; i < event.results.length; i += 1) {
          const res = event.results[i];
          const text = res?.[0]?.transcript ?? "";
          const { detected, command } = extractWakeCommand(text);
          if (!detected) continue;

          if (res?.isFinal) {
            fireWakeTrigger(command);
            return;
          }

          // Interim detection: trigger after a short pause so users can barge in instantly.
          if (interimTriggerTimer !== null) window.clearTimeout(interimTriggerTimer);
          interimTriggerTimer = window.setTimeout(() => {
            interimTriggerTimer = null;
            fireWakeTrigger(command);
          }, command.length > 0 ? 800 : 450);
          return;
        }
      };

      wakeRec.onerror = (event) => {
        const code = event.error || "";
        if (code === "not-allowed" || code === "service-not-allowed") {
          clearWakeTimers();
          stopWakeListener();
          wakeWordEnabledRef.current = false;
          setWakeWordEnabledState(false);
          try {
            window.localStorage.setItem(WAKE_STORAGE_KEY, "false");
          } catch {
            // Safe ignore.
          }
          const msg = "Microphone permission was denied, so 'Hey Lumora' wake word was turned off.";
          setStatusMessage(msg);
          speak(msg, { recordAsLast: false });
        }
      };

      wakeRec.onend = () => {
        wakeRecRef.current = null;
        setWakeWordActive(false);
        if (cancelled || triggerHandled || !wakeWordEnabledRef.current || recognitionRef.current) {
          return;
        }
        // Automatically re-arm continuous wake-word listening after browser silence timeout.
        wakeRestartTimerRef.current = window.setTimeout(() => {
          wakeRestartTimerRef.current = null;
          startWakeListener();
        }, 400);
      };

      wakeRecRef.current = wakeRec;
      try {
        wakeRec.start();
      } catch {
        wakeRecRef.current = null;
        setWakeWordActive(false);
      }
    };

    wakeRestartTimerRef.current = window.setTimeout(startWakeListener, 350);

    return () => {
      cancelled = true;
      clearWakeTimers();
      stopWakeListener();
    };
  }, [interrupt, language, router, speak, state, submitCommand, transitionTo, wakeWordEnabled]);

  const value = useMemo<VoiceContextValue>(
    () => ({
      state,
      statusMessage,
      interimTranscript,
      messages,
      lastAssistantText,
      language,
      speechRate,
      handsFree,
      wakeWordEnabled,
      wakeWordActive,
      companionMode,
      highContrast,
      textScale,
      isOnline,
      recognitionSupported,
      synthesisSupported,
      remainingTextAvailable: chunkIndex + 1 < textChunks.length,
      pendingAction,
      lastVisionResult,
      startListening,
      stopListening,
      toggleListening,
      interrupt,
      stopSpeakingNow,
      repeatLastResponse,
      readRemainingText,
      submitCommand,
      setLanguage,
      setSpeechRate,
      setHandsFree,
      setWakeWordEnabled,
      setCompanionMode,
      setHighContrast,
      setTextScale,
      readCurrentPage,
      startBreathingExercise,
      confirmPendingAction,
      cancelPendingAction,
      clearConversation,
      openCameraForTask,
    }),
    [
      cancelPendingAction,
      chunkIndex,
      clearConversation,
      companionMode,
      confirmPendingAction,
      handsFree,
      highContrast,
      interrupt,
      interimTranscript,
      isOnline,
      language,
      lastAssistantText,
      lastVisionResult,
      messages,
      openCameraForTask,
      pendingAction,
      readCurrentPage,
      readRemainingText,
      recognitionSupported,
      repeatLastResponse,
      setCompanionMode,
      setHighContrast,
      setLanguage,
      setSpeechRate,
      setTextScale,
      setWakeWordEnabled,
      speechRate,
      startBreathingExercise,
      startListening,
      state,
      statusMessage,
      stopListening,
      stopSpeakingNow,
      submitCommand,
      synthesisSupported,
      textChunks.length,
      textScale,
      toggleListening,
      wakeWordActive,
      wakeWordEnabled,
    ],
  );

  return (
    <VoiceContext.Provider value={value}>
      {children}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {state === "listening"
          ? "I'm listening for your voice command."
          : state === "processing"
            ? "Processing your request."
            : state === "executing"
              ? "Executing task."
              : state === "interrupted"
                ? "Stopped."
                : statusMessage}
      </div>
      {pendingVisionTask && (
        <VoiceCameraModal
          task={pendingVisionTask}
          onCapture={(file) => void handleVisionCapture(file)}
          onCancel={() => {
            setPendingVisionTask(null);
            setState("idle");
            speak("Camera cancelled.", { recordAsLast: false });
          }}
        />
      )}
    </VoiceContext.Provider>
  );
}

export function useVoice(): VoiceContextValue {
  const ctx = useContext(VoiceContext);
  if (!ctx) {
    throw new Error("useVoice must be used within a VoiceProvider.");
  }
  return ctx;
}
