import type {
  LumoraModuleKey,
  ValidatedToolCall,
  VoiceLanguage,
  VoiceToolName,
} from "./types";

export const MODULE_ROUTES: Record<LumoraModuleKey, { path: string; label: string }> = {
  home: { path: "/", label: "homepage" },
  features: { path: "/features", label: "features page" },
  "how-it-works": { path: "/how-it-works", label: "how it works page" },
  about: { path: "/about", label: "about page" },
  accessibility: { path: "/accessibility", label: "accessibility page" },
  contact: { path: "/contact", label: "contact page" },
  download: { path: "/download", label: "download page" },
  assist: { path: "/assist", label: "assistance tools hub" },
  "object-recognition": { path: "/assist/object-recognition", label: "object detection" },
  ocr: { path: "/assist/ocr", label: "text recognition" },
  currency: { path: "/assist/currency", label: "currency recognition" },
  medicine: { path: "/assist/medicine", label: "medicine information" },
  "live-vision": { path: "/live-vision", label: "live camera vision" },
  translate: { path: "/translate", label: "live translation" },
  "motion-awareness": { path: "/motion-awareness", label: "motion awareness" },
  "emotional-support": { path: "/emotional-support", label: "emotional support" },
  "web-navigator": { path: "/web-navigator", label: "website navigator" },
  voice: { path: "/voice", label: "Lumora Voice" },
  location: { path: "/location", label: "location" },
  emergency: { path: "/emergency", label: "emergency assistance" },
  "guardian-dashboard": { path: "/guardian-dashboard", label: "guardian dashboard" },
  profile: { path: "/profile", label: "profile and settings" },
  login: { path: "/login", label: "login page" },
  "sign-up": { path: "/sign-up", label: "sign up page" },
};

export const MODULE_KEYS = Object.keys(MODULE_ROUTES) as LumoraModuleKey[];

export const ALLOWED_TOOL_NAMES = new Set<VoiceToolName>([
  "identifyObjects",
  "readText",
  "recognizeCurrency",
  "identifyMedicine",
  "getCurrentLocation",
  "startNavigation",
  "sendEmergencyAlert",
  "navigateToModule",
  "goBack",
  "repeatLastResponse",
  "readRemainingText",
  "getDateTime",
  "stopSpeaking",
  "setSpeechRate",
  "setLanguage",
  "listModules",
  "readCurrentPage",
  "setHighContrast",
  "setTextScale",
  "setCompanionMode",
  "startBreathingExercise",
  "searchWeb",
  "browseWebsite",
]);

export const SENSITIVE_TOOLS = new Set<VoiceToolName>(["sendEmergencyAlert"]);

export const VISION_TASK_BY_TOOL: Partial<
  Record<VoiceToolName, "object-recognition" | "ocr" | "currency" | "medicine">
> = {
  identifyObjects: "object-recognition",
  readText: "ocr",
  recognizeCurrency: "currency",
  identifyMedicine: "medicine",
};

const MODULE_ALIASES: Record<string, LumoraModuleKey> = {
  home: "home",
  homepage: "home",
  main: "home",
  start: "home",
  landing: "home",
  features: "features",
  "how it works": "how-it-works",
  "how-it-works": "how-it-works",
  about: "about",
  accessibility: "accessibility",
  contact: "contact",
  download: "download",
  app: "download",
  assist: "assist",
  tools: "assist",
  assistance: "assist",
  object: "object-recognition",
  objects: "object-recognition",
  "object detection": "object-recognition",
  "object recognition": "object-recognition",
  "object-recognition": "object-recognition",
  camera: "object-recognition",
  ocr: "ocr",
  text: "ocr",
  reading: "ocr",
  "text recognition": "ocr",
  "text reading": "ocr",
  document: "ocr",
  currency: "currency",
  money: "currency",
  banknote: "currency",
  note: "currency",
  "currency recognition": "currency",
  medicine: "medicine",
  pill: "medicine",
  medication: "medicine",
  "medicine recognition": "medicine",
  "medicine information": "medicine",
  "live vision": "live-vision",
  "live camera": "live-vision",
  "open camera": "live-vision",
  "live-vision": "live-vision",
  translate: "translate",
  translator: "translate",
  translation: "translate",
  "live translation": "translate",
  motion: "motion-awareness",
  "motion awareness": "motion-awareness",
  "motion-awareness": "motion-awareness",
  "environmental awareness": "motion-awareness",
  "emotional support": "emotional-support",
  "emotional-support": "emotional-support",
  support: "emotional-support",
  companion: "emotional-support",
  "web navigator": "web-navigator",
  "web-navigator": "web-navigator",
  "website navigator": "web-navigator",
  browser: "web-navigator",
  google: "web-navigator",
  voice: "voice",
  "lumora voice": "voice",
  assistant: "voice",
  location: "location",
  gps: "location",
  where: "location",
  emergency: "emergency",
  sos: "emergency",
  alert: "emergency",
  guardian: "guardian-dashboard",
  "guardian dashboard": "guardian-dashboard",
  "guardian-dashboard": "guardian-dashboard",
  profile: "profile",
  settings: "profile",
  preferences: "profile",
  login: "login",
  "log in": "login",
  signin: "login",
  "sign in": "login",
  signup: "sign-up",
  "sign up": "sign-up",
  "sign-up": "sign-up",
  register: "sign-up",
};

export function resolveModuleKey(raw: string): LumoraModuleKey | null {
  const normalized = raw.trim().toLowerCase().replace(/[_]+/g, " ");
  if (normalized in MODULE_ROUTES) return normalized as LumoraModuleKey;
  if (normalized in MODULE_ALIASES) return MODULE_ALIASES[normalized];
  const dashed = normalized.replace(/\s+/g, "-");
  if (dashed in MODULE_ROUTES) return dashed as LumoraModuleKey;
  return null;
}

const LANGUAGE_VALUES = new Set<VoiceLanguage>(["en-IN", "hi-IN", "te-IN"]);

function resolveLanguage(raw: unknown): VoiceLanguage | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().toLowerCase();
  if (LANGUAGE_VALUES.has(raw as VoiceLanguage)) return raw as VoiceLanguage;
  if (cleaned === "en" || cleaned === "en-us" || cleaned === "en-in" || cleaned === "english") {
    return "en-IN";
  }
  if (cleaned === "hi" || cleaned === "hi-in" || cleaned === "hindi") {
    return "hi-IN";
  }
  if (cleaned === "te" || cleaned === "te-in" || cleaned === "telugu") {
    return "te-IN";
  }
  return null;
}

export function validateToolCall(
  rawName: unknown,
  rawArgs: unknown,
): { ok: true; call: ValidatedToolCall } | { ok: false; reason: string } {
  if (typeof rawName !== "string" || !ALLOWED_TOOL_NAMES.has(rawName as VoiceToolName)) {
    return { ok: false, reason: `Unsupported or disallowed tool: ${String(rawName)}` };
  }
  const name = rawName as VoiceToolName;
  const args =
    rawArgs && typeof rawArgs === "object" && !Array.isArray(rawArgs)
      ? (rawArgs as Record<string, unknown>)
      : {};

  switch (name) {
    case "identifyObjects":
    case "readText":
    case "recognizeCurrency":
    case "identifyMedicine":
    case "getCurrentLocation":
    case "goBack":
    case "repeatLastResponse":
    case "readRemainingText":
    case "getDateTime":
    case "stopSpeaking":
    case "listModules":
    case "readCurrentPage":
    case "startBreathingExercise":
      return { ok: true, call: { name, args: {} } };

    case "startNavigation": {
      const dest = typeof args.destination === "string" ? args.destination.trim() : "";
      if (!dest || dest.length > 200) {
        return { ok: false, reason: "Destination must be a non-empty string under 200 characters." };
      }
      return { ok: true, call: { name, args: { destination: dest } } };
    }

    case "sendEmergencyAlert": {
      const reason =
        typeof args.reason === "string" && args.reason.trim()
          ? args.reason.trim().slice(0, 240)
          : undefined;
      const confirmed = args.confirmed === true ? true : undefined;
      return { ok: true, call: { name, args: { reason, confirmed } } };
    }

    case "navigateToModule": {
      const rawModule = typeof args.moduleName === "string" ? args.moduleName : "";
      const resolved = resolveModuleKey(rawModule);
      if (!resolved) {
        return { ok: false, reason: `Unknown module: ${rawModule}` };
      }
      return { ok: true, call: { name, args: { moduleName: resolved } } };
    }

    case "setSpeechRate": {
      const num = typeof args.rate === "number" ? args.rate : Number(args.rate);
      if (!Number.isFinite(num)) {
        return { ok: false, reason: "Speech rate must be a number between 0.6 and 1.8." };
      }
      const clamped = Math.round(Math.min(1.8, Math.max(0.6, num)) * 10) / 10;
      return { ok: true, call: { name, args: { rate: clamped } } };
    }

    case "setLanguage": {
      const lang = resolveLanguage(args.language);
      if (!lang) {
        return { ok: false, reason: "Supported languages are English (en-IN), Hindi (hi-IN), and Telugu (te-IN)." };
      }
      return { ok: true, call: { name, args: { language: lang } } };
    }

    case "setHighContrast": {
      return { ok: true, call: { name, args: { enabled: Boolean(args.enabled) } } };
    }

    case "setCompanionMode": {
      return { ok: true, call: { name, args: { enabled: Boolean(args.enabled) } } };
    }

    case "setTextScale": {
      const rawScale = typeof args.scale === "string" ? args.scale.trim().toLowerCase() : "normal";
      const scale =
        rawScale === "xlarge" || rawScale === "extra-large" || rawScale === "huge"
          ? "xlarge"
          : rawScale === "large" || rawScale === "big"
            ? "large"
            : "normal";
      return { ok: true, call: { name, args: { scale } } };
    }

    case "searchWeb": {
      const query = typeof args.query === "string" ? args.query.trim().slice(0, 200) : "";
      if (!query) {
        return { ok: false, reason: "Search query must be a non-empty string." };
      }
      return { ok: true, call: { name, args: { query } } };
    }

    case "browseWebsite": {
      const url = typeof args.url === "string" ? args.url.trim().slice(0, 400) : "";
      if (!url) {
        return { ok: false, reason: "Website URL must be a non-empty string." };
      }
      return { ok: true, call: { name, args: { url } } };
    }
  }
}

/**
 * Gemini Function Calling declarations exposed to the server-side model.
 * Strictly maps to existing Lumora AI application capabilities.
 */
export const GEMINI_FUNCTION_DECLARATIONS = [
  {
    name: "identifyObjects",
    description:
      "Use the camera or an uploaded image with Lumora's existing object recognition tool (/api/vision/object-recognition) to describe what is in front of the user.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "readText",
    description:
      "Use the camera or an uploaded image with Lumora's existing OCR tool (/api/vision/ocr) to read printed text from a document, sign, or label.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "recognizeCurrency",
    description:
      "Use the camera or an uploaded image with Lumora's existing currency recognition tool (/api/vision/currency) to identify a banknote or Indian currency denomination.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "identifyMedicine",
    description:
      "Use the camera or an uploaded image with Lumora's existing medicine recognition tool (/api/vision/medicine) to read medicine packaging text ONLY. Never give dosage or treatment advice.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "getCurrentLocation",
    description:
      "Get the user's current geographic coordinates and accuracy using browser geolocation.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "startNavigation",
    description:
      "Prepare accessible walking navigation to a requested destination (e.g. nearest hospital, pharmacy, bus stop) using the user's current location.",
    parameters: {
      type: "OBJECT",
      properties: {
        destination: {
          type: "STRING",
          description: "The destination name or address the user wants to reach.",
        },
      },
      required: ["destination"],
    },
  },
  {
    name: "sendEmergencyAlert",
    description:
      "Initiate an emergency SOS alert request to the user's trusted guardian via /api/emergency. Always requires explicit user confirmation before executing.",
    parameters: {
      type: "OBJECT",
      properties: {
        reason: {
          type: "STRING",
          description: "Optional brief reason for the emergency alert.",
        },
        confirmed: {
          type: "BOOLEAN",
          description: "True ONLY if the user explicitly confirmed sending the emergency alert in this turn.",
        },
      },
    },
  },
  {
    name: "navigateToModule",
    description: "Navigate to a specific page or module inside Lumora AI.",
    parameters: {
      type: "OBJECT",
      properties: {
        moduleName: {
          type: "STRING",
          description: "The Lumora module key to open.",
          enum: MODULE_KEYS,
        },
      },
      required: ["moduleName"],
    },
  },
  {
    name: "goBack",
    description: "Go back to the previous page in browser history.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "repeatLastResponse",
    description: "Repeat the assistant's most recent spoken response.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "readRemainingText",
    description: "Read the remaining portion of a long previously scanned document or result.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "getDateTime",
    description: "Tell the user today's date, day of the week, and current local time.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "stopSpeaking",
    description: "Immediately stop any ongoing text-to-speech playback.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "setSpeechRate",
    description: "Adjust the assistant's text-to-speech speed between 0.6 (slow) and 1.8 (fast).",
    parameters: {
      type: "OBJECT",
      properties: {
        rate: {
          type: "NUMBER",
          description: "Desired speech rate multiplier (0.6 to 1.8).",
        },
      },
      required: ["rate"],
    },
  },
  {
    name: "setLanguage",
    description: "Switch the assistant's speech recognition and spoken output language.",
    parameters: {
      type: "OBJECT",
      properties: {
        language: {
          type: "STRING",
          description: "Target language code: en-IN (English), hi-IN (Hindi), or te-IN (Telugu).",
          enum: ["en-IN", "hi-IN", "te-IN"],
        },
      },
      required: ["language"],
    },
  },
  {
    name: "listModules",
    description: "Read aloud all available pages, tools, and features in Lumora AI.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "readCurrentPage",
    description: "Read aloud the heading and main content summary of the currently open page.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "setHighContrast",
    description: "Turn ultra-high-contrast visual mode on or off for low-vision accessibility.",
    parameters: {
      type: "OBJECT",
      properties: {
        enabled: { type: "BOOLEAN", description: "True to enable high contrast, false to disable." },
      },
      required: ["enabled"],
    },
  },
  {
    name: "setTextScale",
    description: "Adjust text size across the app for low-vision readability.",
    parameters: {
      type: "OBJECT",
      properties: {
        scale: {
          type: "STRING",
          description: "Desired text scale.",
          enum: ["normal", "large", "xlarge"],
        },
      },
      required: ["scale"],
    },
  },
  {
    name: "setCompanionMode",
    description: "Enable or disable warm, empathetic emotional support companion mode.",
    parameters: {
      type: "OBJECT",
      properties: {
        enabled: { type: "BOOLEAN", description: "True to enable emotional support mode, false to disable." },
      },
      required: ["enabled"],
    },
  },
  {
    name: "startBreathingExercise",
    description: "Guide the user calmly through a spoken 4-4-6 breathing exercise to reduce stress or anxiety.",
    parameters: { type: "OBJECT", properties: {} },
  },
  {
    name: "searchWeb",
    description:
      "Search the live web using Lumora's in-app accessible reader (/api/browse) to answer any current, factual, news, weather, schedule, or general web question.",
    parameters: {
      type: "OBJECT",
      properties: {
        query: {
          type: "STRING",
          description: "The search query to look up on the web.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "browseWebsite",
    description:
      "Fetch and read the content of a specific public website directly inside Lumora AI (/api/browse) to summarize it or answer questions about it.",
    parameters: {
      type: "OBJECT",
      properties: {
        url: {
          type: "STRING",
          description: "The website URL or domain to read (e.g. wikipedia.org, bbc.com/news).",
        },
      },
      required: ["url"],
    },
  },
] as const;

export const TOOL_LABELS: Record<VoiceToolName, string> = {
  identifyObjects: "Object Detection",
  readText: "Text Recognition (OCR)",
  recognizeCurrency: "Currency Recognition",
  identifyMedicine: "Medicine Packaging Reader",
  getCurrentLocation: "Current Location",
  startNavigation: "Navigation",
  sendEmergencyAlert: "Emergency Alert",
  navigateToModule: "App Navigation",
  goBack: "Go Back",
  repeatLastResponse: "Repeat Response",
  readRemainingText: "Read Remaining Text",
  getDateTime: "Date & Time",
  stopSpeaking: "Stop Speaking",
  setSpeechRate: "Speech Speed",
  setLanguage: "Language",
  listModules: "Available Features",
  readCurrentPage: "Read Current Page",
  setHighContrast: "High Contrast Mode",
  setTextScale: "Text Size",
  setCompanionMode: "Emotional Support Mode",
  startBreathingExercise: "Breathing Exercise",
  searchWeb: "In-App Web Search",
  browseWebsite: "In-App Web Reader",
};
