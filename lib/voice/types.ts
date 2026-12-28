export type VoiceLanguage = "en-IN" | "hi-IN" | "te-IN";

export const VOICE_LANGUAGES: ReadonlyArray<{
  code: VoiceLanguage;
  label: string;
  nativeLabel: string;
  shortLabel: string;
}> = [
  { code: "en-IN", label: "English", nativeLabel: "English", shortLabel: "EN" },
  { code: "hi-IN", label: "Hindi", nativeLabel: "हिन्दी", shortLabel: "HI" },
  { code: "te-IN", label: "Telugu", nativeLabel: "తెలుగు", shortLabel: "TE" },
] as const;

export type VoiceState =
  | "idle"
  | "listening"
  | "processing"
  | "executing"
  | "speaking"
  | "interrupted"
  | "awaiting_confirmation"
  | "awaiting_image"
  | "error";

export type VoiceToolName =
  | "identifyObjects"
  | "readText"
  | "recognizeCurrency"
  | "identifyMedicine"
  | "getCurrentLocation"
  | "startNavigation"
  | "sendEmergencyAlert"
  | "navigateToModule"
  | "goBack"
  | "repeatLastResponse"
  | "readRemainingText"
  | "getDateTime"
  | "stopSpeaking"
  | "setSpeechRate"
  | "setLanguage"
  | "listModules"
  | "readCurrentPage"
  | "setHighContrast"
  | "setTextScale"
  | "setCompanionMode"
  | "startBreathingExercise"
  | "searchWeb"
  | "browseWebsite";

export type LumoraModuleKey =
  | "home"
  | "features"
  | "how-it-works"
  | "about"
  | "accessibility"
  | "contact"
  | "download"
  | "assist"
  | "object-recognition"
  | "ocr"
  | "currency"
  | "medicine"
  | "live-vision"
  | "translate"
  | "motion-awareness"
  | "emotional-support"
  | "web-navigator"
  | "voice"
  | "location"
  | "emergency"
  | "guardian-dashboard"
  | "profile"
  | "login"
  | "sign-up";

export type ValidatedToolCall =
  | { name: "identifyObjects"; args: Record<string, never> }
  | { name: "readText"; args: Record<string, never> }
  | { name: "recognizeCurrency"; args: Record<string, never> }
  | { name: "identifyMedicine"; args: Record<string, never> }
  | { name: "getCurrentLocation"; args: Record<string, never> }
  | { name: "startNavigation"; args: { destination: string } }
  | { name: "sendEmergencyAlert"; args: { reason?: string; confirmed?: boolean } }
  | { name: "navigateToModule"; args: { moduleName: LumoraModuleKey } }
  | { name: "goBack"; args: Record<string, never> }
  | { name: "repeatLastResponse"; args: Record<string, never> }
  | { name: "readRemainingText"; args: Record<string, never> }
  | { name: "getDateTime"; args: Record<string, never> }
  | { name: "stopSpeaking"; args: Record<string, never> }
  | { name: "setSpeechRate"; args: { rate: number } }
  | { name: "setLanguage"; args: { language: VoiceLanguage } }
  | { name: "listModules"; args: Record<string, never> }
  | { name: "readCurrentPage"; args: Record<string, never> }
  | { name: "setHighContrast"; args: { enabled: boolean } }
  | { name: "setTextScale"; args: { scale: "normal" | "large" | "xlarge" } }
  | { name: "setCompanionMode"; args: { enabled: boolean } }
  | { name: "startBreathingExercise"; args: Record<string, never> }
  | { name: "searchWeb"; args: { query: string } }
  | { name: "browseWebsite"; args: { url: string } };

export type VoiceMessage = {
  id: string;
  role: "user" | "assistant" | "system";
  text: string;
  timestamp: string;
  toolName?: VoiceToolName;
  status?: "ok" | "warning" | "error";
  actionUrl?: string;
  actionLabel?: string;
};

export type LastVisionResult = {
  task: "ocr" | "object-recognition" | "currency" | "medicine";
  text: string;
  timestamp: string;
  informationalOnly?: boolean;
};

export type VoiceConversationContext = {
  currentPath: string;
  language: VoiceLanguage;
  conciseSpeech?: boolean;
  companionMode?: boolean;
  lastVisionResult?: LastVisionResult | null;
  remainingTextAvailable?: boolean;
  lastLocation?: { latitude: number; longitude: number; accuracy?: number } | null;
  pendingAction?: { type: "emergency"; reason?: string } | null;
  lastAssistantText?: string | null;
};

export type VoiceApiRequest = {
  message: string;
  history: Array<{ role: "user" | "assistant"; text: string }>;
  context: VoiceConversationContext;
  toolResult?: {
    name: VoiceToolName;
    success: boolean;
    output: string;
  };
};

export type VoiceApiResponse = {
  reply: string;
  toolCalls: ValidatedToolCall[];
  modelUsed?: string;
  source: "gemini" | "fallback";
  error?: string;
};
