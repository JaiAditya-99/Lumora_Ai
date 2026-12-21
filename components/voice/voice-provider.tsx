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
  isOnline: boolean;
  recognitionSupported: boolean;
  synthesisSupported: boolean;
  remainingTextAvailable: boolean;
  pendingAction: PendingAction;
  lastVisionResult: LastVisionResult | null;
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
  stopSpeakingNow: () => void;
  repeatLastResponse: () => void;
  readRemainingText: () => void;
  submitCommand: (text: string) => Promise<void>;
  setLanguage: (lang: VoiceLanguage) => void;
  setSpeechRate: (rate: number) => void;
  setHandsFree: (enabled: boolean) => void;
  confirmPendingAction: () => Promise<void>;
  cancelPendingAction: () => void;
  clearConversation: () => void;
  openCameraForTask: (task: VisionTask) => void;
};

const VoiceContext = createContext<VoiceContextValue | null>(null);

const RATE_STORAGE_KEY = "lumora.voice.speechRate";
const LANG_STORAGE_KEY = "lumora.voice.language";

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
  const [statusMessage, setStatusMessage] = useState("Lumora Voice is ready. Tap the microphone or press Alt+M to speak.");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [messages, setMessages] = useState<VoiceMessage[]>([]);
  const [lastAssistantText, setLastAssistantText] = useState("");
  const [language, setLanguageState] = useState<VoiceLanguage>("en-IN");
  const [speechRate, setSpeechRateState] = useState<number>(1.0);
  const [handsFree, setHandsFree] = useState(false);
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
  const startListeningRef = useRef<() => void>(() => {});

  useEffect(() => { stateRef.current = state; }, [state]);
  useEffect(() => { handsFreeRef.current = handsFree; }, [handsFree]);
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
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      recognitionRef.current?.stop();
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
          { enableHighAccuracy: false, timeout: 10_000, maximumAge: 30_000 },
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
          setState("executing");
          setStatusMessage("Requesting your current location…");
          try {
            const coords = await getCurrentCoords();
            const msg = `Your current location is latitude ${coords.latitude.toFixed(4)}, longitude ${coords.longitude.toFixed(4)}, accurate to about ${Math.round(coords.accuracy)} meters.`;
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
        const response = await fetch(`/api/vision/${task}`, {
          method: "POST",
          body: formData,
        });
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
      } catch {
        const msg = "Could not connect to the vision service. Please check your internet connection and try again.";
        appendMessage("assistant", msg, { status: "error" });
        setState("error");
        speak(msg, { continueHandsFree: true });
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
      try {
        const response = await fetch("/api/voice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: cleaned,
            history: messagesRef.current
              .filter((m) => m.role === "user" || m.role === "assistant")
              .slice(-14)
              .map((m) => ({ role: m.role as "user" | "assistant", text: m.text })),
            context: ctx,
          }),
        });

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
      } catch {
        // Fall through to deterministic offline/local parser.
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

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Safe no-op.
    }
    recognitionRef.current = null;
    setInterimTranscript("");
    setState(pendingActionRef.current ? "awaiting_confirmation" : "idle");
    setStatusMessage("Listening stopped.");
  }, []);

  const startListening = useCallback(() => {
    if (!isSpeechRecognitionSupported()) {
      const msg =
        "Speech recognition is not supported by this browser. You can still type your command below and hear spoken responses.";
      setState("error");
      setStatusMessage(msg);
      speak(msg, { recordAsLast: false });
      return;
    }

    stopSpeech();
    try {
      recognitionRef.current?.stop();
    } catch {
      // Safe no-op.
    }

    const recognition = createSpeechRecognition(languageRef.current);
    if (!recognition) return;

    let finalTranscript = "";
    let hadError = false;

    recognition.onstart = () => {
      setState("listening");
      setInterimTranscript("");
      setStatusMessage("Listening… speak your command now.");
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
      if (code === "no-speech" && handsFreeRef.current) {
        setState("idle");
        setStatusMessage(friendly);
        return;
      }
      setState("error");
      setStatusMessage(friendly);
      speak(friendly, { recordAsLast: false });
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      const cleaned = finalTranscript.trim();
      if (cleaned) {
        void submitCommand(cleaned);
      } else if (!hadError) {
        setState(pendingActionRef.current ? "awaiting_confirmation" : "idle");
        setInterimTranscript("");
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setState("error");
      setStatusMessage("Could not start microphone listening. Please try again.");
    }
  }, [speak, submitCommand]);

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

  // Global keyboard shortcuts: Alt+M toggles listening, Escape stops speaking.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.altKey && (event.key === "m" || event.key === "M")) {
        event.preventDefault();
        toggleListening();
      } else if (event.key === "Escape" && stateRef.current === "speaking") {
        stopSpeakingNow();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stopSpeakingNow, toggleListening]);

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
      isOnline,
      recognitionSupported,
      synthesisSupported,
      remainingTextAvailable: chunkIndex + 1 < textChunks.length,
      pendingAction,
      lastVisionResult,
      startListening,
      stopListening,
      toggleListening,
      stopSpeakingNow,
      repeatLastResponse,
      readRemainingText,
      submitCommand,
      setLanguage,
      setSpeechRate,
      setHandsFree,
      confirmPendingAction,
      cancelPendingAction,
      clearConversation,
      openCameraForTask,
    }),
    [
      cancelPendingAction,
      chunkIndex,
      clearConversation,
      confirmPendingAction,
      handsFree,
      interimTranscript,
      isOnline,
      language,
      lastAssistantText,
      lastVisionResult,
      messages,
      openCameraForTask,
      pendingAction,
      readRemainingText,
      recognitionSupported,
      repeatLastResponse,
      setLanguage,
      setSpeechRate,
      speechRate,
      startListening,
      state,
      statusMessage,
      stopListening,
      stopSpeakingNow,
      submitCommand,
      synthesisSupported,
      textChunks.length,
      toggleListening,
    ],
  );

  return (
    <VoiceContext.Provider value={value}>
      {children}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {state === "listening"
          ? "Listening for your voice command."
          : state === "processing"
            ? "Processing your request."
            : state === "executing"
              ? "Executing task."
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
