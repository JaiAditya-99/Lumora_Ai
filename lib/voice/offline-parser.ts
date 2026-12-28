import { MODULE_ROUTES, resolveModuleKey } from "./tools";
import type { ValidatedToolCall, VoiceConversationContext } from "./types";

export type OfflineParseResult = {
  matched: boolean;
  reply: string;
  toolCalls: ValidatedToolCall[];
};

/**
 * Deterministic offline/fallback command parser so essential Lumora Voice
 * controls continue working when offline or when Gemini is unavailable.
 */
export function parseOfflineCommand(
  rawText: string,
  context: VoiceConversationContext,
): OfflineParseResult {
  const text = rawText.trim().toLowerCase().replace(/[?.!,]/g, " ").replace(/\s+/g, " ").trim();
  if (!text) {
    return { matched: false, reply: "", toolCalls: [] };
  }

  // Handle pending emergency confirmation immediately, even offline.
  if (context.pendingAction?.type === "emergency") {
    if (/^(yes|confirm|send it|do it|proceed|send alert|yes confirm|yes send)/.test(text)) {
      return {
        matched: true,
        reply: "Confirmed. Checking emergency assistance now.",
        toolCalls: [{ name: "sendEmergencyAlert", args: { confirmed: true } }],
      };
    }
    if (/^(no|cancel|stop|abort|never mind|don'?t send)/.test(text)) {
      return {
        matched: true,
        reply: "Emergency alert request cancelled. You are safe.",
        toolCalls: [],
      };
    }
  }

  // Emotional support & breathing exercises (works even offline)
  if (/\b(breathing exercise|calm me down|help me relax|breathe with me|panic|anxious)\b/.test(text)) {
    return {
      matched: true,
      reply: "I'm right here with you. Let's do a calm breathing exercise together.",
      toolCalls: [{ name: "startBreathingExercise", args: {} }],
    };
  }
  if (/\b(emotional support|companion mode|talk to me|be my friend|need someone to talk)\b/.test(text)) {
    return {
      matched: true,
      reply: "Emotional support mode is on. I'm here to listen warmly whenever you want to talk.",
      toolCalls: [{ name: "setCompanionMode", args: { enabled: true } }],
    };
  }
  if (/\b(i feel (lonely|sad|scared|stressed|overwhelmed|afraid|alone)|i am (lonely|sad|scared|stressed|overwhelmed|afraid))\b/.test(text)) {
    return {
      matched: true,
      reply:
        "I hear you, and it's completely okay to feel that way. You don't have to face it alone. I'm an AI companion here to listen, and if you want we can do a slow breathing exercise together or reach out to your trusted guardian.",
      toolCalls: [],
    };
  }

  // Accessibility controls (works offline)
  if (/\b(high contrast on|enable high contrast|turn on high contrast)\b/.test(text)) {
    return {
      matched: true,
      reply: "Turning on high contrast mode.",
      toolCalls: [{ name: "setHighContrast", args: { enabled: true } }],
    };
  }
  if (/\b(high contrast off|disable high contrast|turn off high contrast)\b/.test(text)) {
    return {
      matched: true,
      reply: "Turning off high contrast mode.",
      toolCalls: [{ name: "setHighContrast", args: { enabled: false } }],
    };
  }
  if (/\b(bigger text|larger text|increase text|zoom in|make text bigger)\b/.test(text)) {
    return {
      matched: true,
      reply: "Making text larger.",
      toolCalls: [{ name: "setTextScale", args: { scale: "large" } }],
    };
  }
  if (/\b(extra large text|huge text|biggest text|maximum text)\b/.test(text)) {
    return {
      matched: true,
      reply: "Setting text to extra large.",
      toolCalls: [{ name: "setTextScale", args: { scale: "xlarge" } }],
    };
  }
  if (/\b(normal text|default text|smaller text|reset text)\b/.test(text)) {
    return {
      matched: true,
      reply: "Resetting text to normal size.",
      toolCalls: [{ name: "setTextScale", args: { scale: "normal" } }],
    };
  }
  if (/\b(what can you do|list features|list modules|help|available commands|menu)\b/.test(text)) {
    return {
      matched: true,
      reply: "Reading all available Lumora AI features.",
      toolCalls: [{ name: "listModules", args: {} }],
    };
  }
  if (/\b(read this page|read the page|what('s| is) on (this |the )?(screen|page)|describe (this |the )?(screen|page))\b/.test(text)) {
    return {
      matched: true,
      reply: "Reading the current page.",
      toolCalls: [{ name: "readCurrentPage", args: {} }],
    };
  }

  // Web search & in-app website reading
  const webSearchMatch = text.match(/^(?:search(?: for| the web for)?|google|look up|find online)\s+(.+)$/);
  if (webSearchMatch?.[1]) {
    const query = webSearchMatch[1].trim();
    return {
      matched: true,
      reply: `Searching the web for ${query}.`,
      toolCalls: [{ name: "searchWeb", args: { query } }],
    };
  }
  const browseMatch = text.match(/^(?:browse|read website|open website|visit)\s+([a-z0-9.-]+\.[a-z]{2,}(?:\/\S*)?)$/i);
  if (browseMatch?.[1]) {
    const url = browseMatch[1].trim();
    return {
      matched: true,
      reply: `Opening ${url} inside Lumora.`,
      toolCalls: [{ name: "browseWebsite", args: { url } }],
    };
  }

  // Stop speaking
  if (/^(stop|quiet|silence|mute|stop speaking|be quiet|hush)$/.test(text)) {
    return {
      matched: true,
      reply: "Stopped speaking.",
      toolCalls: [{ name: "stopSpeaking", args: {} }],
    };
  }

  // Repeat last response
  if (/\b(repeat|say that again|what did you say|pardon|come again)\b/.test(text)) {
    return {
      matched: true,
      reply: "Repeating my last response.",
      toolCalls: [{ name: "repeatLastResponse", args: {} }],
    };
  }

  // Read remaining text
  if (/\b(read more|read the rest|remaining text|continue reading|keep reading|next part)\b/.test(text)) {
    return {
      matched: true,
      reply: "Reading the remaining text.",
      toolCalls: [{ name: "readRemainingText", args: {} }],
    };
  }

  // Date and time
  if (/\b(what('s| is) (today'?s |the )?date|what day is it|today'?s date|current time|what time is it|date and time)\b/.test(text)) {
    return {
      matched: true,
      reply: "Checking today's date and time.",
      toolCalls: [{ name: "getDateTime", args: {} }],
    };
  }

  // Language switching
  if (/\b(switch to hindi|speak hindi|hindi language|in hindi)\b/.test(text)) {
    return {
      matched: true,
      reply: "Switching to Hindi.",
      toolCalls: [{ name: "setLanguage", args: { language: "hi-IN" } }],
    };
  }
  if (/\b(switch to telugu|speak telugu|telugu language|in telugu)\b/.test(text)) {
    return {
      matched: true,
      reply: "Switching to Telugu.",
      toolCalls: [{ name: "setLanguage", args: { language: "te-IN" } }],
    };
  }
  if (/\b(switch to english|speak english|english language|in english)\b/.test(text)) {
    return {
      matched: true,
      reply: "Switching to English.",
      toolCalls: [{ name: "setLanguage", args: { language: "en-IN" } }],
    };
  }

  // Speech speed
  if (/\b(speak slower|slower|slow down)\b/.test(text)) {
    return {
      matched: true,
      reply: "Slowing down speech speed.",
      toolCalls: [{ name: "setSpeechRate", args: { rate: 0.8 } }],
    };
  }
  if (/\b(speak faster|faster|speed up)\b/.test(text)) {
    return {
      matched: true,
      reply: "Speeding up speech.",
      toolCalls: [{ name: "setSpeechRate", args: { rate: 1.3 } }],
    };
  }
  if (/\b(normal speed|reset speed|default speed)\b/.test(text)) {
    return {
      matched: true,
      reply: "Resetting speech speed to normal.",
      toolCalls: [{ name: "setSpeechRate", args: { rate: 1 } }],
    };
  }

  // Go back
  if (/^(go back|back|previous page|return)$/.test(text)) {
    return {
      matched: true,
      reply: "Going back.",
      toolCalls: [{ name: "goBack", args: {} }],
    };
  }

  // Return home
  if (/\b(go home|return (to the )?home(page)?|open home(page)?|take me home)\b/.test(text)) {
    return {
      matched: true,
      reply: "Returning to the homepage.",
      toolCalls: [{ name: "navigateToModule", args: { moduleName: "home" } }],
    };
  }

  // Emergency SOS
  if (/\b(emergency|sos|send (an )?alert|alert my guardian|help me now|call my guardian)\b/.test(text)) {
    return {
      matched: true,
      reply:
        "Are you sure you want to start an emergency alert request to your guardian? Say yes to confirm or no to cancel.",
      toolCalls: [{ name: "sendEmergencyAlert", args: { confirmed: false } }],
    };
  }

  // Current location
  if (/\b(where am i|my location|current location|my coordinates)\b/.test(text)) {
    return {
      matched: true,
      reply: "Checking your current location.",
      toolCalls: [{ name: "getCurrentLocation", args: {} }],
    };
  }

  // Navigation
  const navMatch = text.match(/^(?:take me to|navigate to|directions to|route to|guide me to)\s+(?:the\s+)?(.+)$/);
  if (navMatch?.[1]) {
    const dest = navMatch[1].trim();
    const asModule = resolveModuleKey(dest);
    if (asModule && !/(nearest|closest|hospital|pharmacy|store|station|stop|bank|restaurant|clinic|airport)/.test(dest)) {
      return {
        matched: true,
        reply: `Opening ${MODULE_ROUTES[asModule].label}.`,
        toolCalls: [{ name: "navigateToModule", args: { moduleName: asModule } }],
      };
    }
    return {
      matched: true,
      reply: `Preparing walking navigation to ${dest}.`,
      toolCalls: [{ name: "startNavigation", args: { destination: dest } }],
    };
  }

  // Open module commands
  const openMatch = text.match(/^(?:open|go to|show|launch)\s+(?:the\s+)?(.+?)(?:\s+page|\s+module|\s+tool)?$/);
  if (openMatch?.[1]) {
    const resolved = resolveModuleKey(openMatch[1].trim());
    if (resolved) {
      return {
        matched: true,
        reply: `Opening ${MODULE_ROUTES[resolved].label}.`,
        toolCalls: [{ name: "navigateToModule", args: { moduleName: resolved } }],
      };
    }
  }

  // Vision tools
  if (/\b(what is in front of me|what('s| is) around me|describe (my surroundings|the scene|this)|identify objects?|object detection)\b/.test(text)) {
    return {
      matched: true,
      reply: "Opening camera for object detection.",
      toolCalls: [{ name: "identifyObjects", args: {} }],
    };
  }
  if (/\b(read (?:this |the )?(?:document|text|page|sign|label)|scan text|ocr)\b/.test(text)) {
    return {
      matched: true,
      reply: "Opening camera for text recognition.",
      toolCalls: [{ name: "readText", args: {} }],
    };
  }
  if (/\b(identify (this |the )?(currency|note|money|bill)|currency recognition|how much money|what note is this)\b/.test(text)) {
    return {
      matched: true,
      reply: "Opening camera for currency recognition.",
      toolCalls: [{ name: "recognizeCurrency", args: {} }],
    };
  }
  if (/\b(identify (this |the )?(medicine|pill|tablet|medication)|read (this )?medicine|medicine recognition)\b/.test(text)) {
    return {
      matched: true,
      reply:
        "Opening camera to read the medicine packaging. I only read printed packaging text and do not give dosage or treatment advice.",
      toolCalls: [{ name: "identifyMedicine", args: {} }],
    };
  }

  return { matched: false, reply: "", toolCalls: [] };
}
