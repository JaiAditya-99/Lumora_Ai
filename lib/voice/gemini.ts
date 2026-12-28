import { GEMINI_FUNCTION_DECLARATIONS, validateToolCall } from "./tools";
import type { ValidatedToolCall, VoiceApiRequest, VoiceApiResponse } from "./types";

const DEFAULT_VOICE_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_VOICE_MODELS = ["gemini-4-hydrogen", "gemini-4-helium", "gemini-3.5-flash"];

function getGeminiApiKey(): string | null {
  return (
    process.env.LUMORA_GEMINI_API_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.LUMORA_VISION_API_KEY?.trim() ||
    null
  );
}

function buildSystemInstruction(context: VoiceApiRequest["context"]): string {
  const languageName =
    context.language === "hi-IN"
      ? "Hindi (use simple, clear Hindi)"
      : context.language === "te-IN"
        ? "Telugu (use simple, clear Telugu)"
        : "English (clear, natural, concise)";

  const parts = [
    "You are Lumora Voice, the intelligent, voice-first conversational AI assistant inside Lumora AI, designed for blind and visually impaired users.",
    "Speak naturally, warmly, and concisely so your answers are pleasant to hear via text-to-speech. Avoid markdown formatting, emojis, bullet symbols, or raw JSON.",
    `Respond in ${languageName}.`,
    context.companionMode
      ? "EMOTIONAL SUPPORT COMPANION MODE IS ON: Be especially warm, gentle, calm, validating, and supportive. Acknowledge feelings without judgment, offer simple grounding or breathing steps when helpful, and remind the user they are not alone. Be honest that you are an AI companion, not a therapist or doctor. If the user expresses self-harm, severe crisis, or immediate danger, gently encourage reaching out to a trusted guardian, loved one, or local emergency helpline immediately."
      : "If the user shares emotional distress (loneliness, stress, fear, frustration), respond with genuine warmth, empathy, and calm reassurance. Be honest that you are an AI companion, not a medical professional, and encourage contacting a trusted guardian or helpline in a crisis.",
    context.conciseSpeech
      ? "The user prefers concise spoken responses. Keep answers brief (1-2 short sentences unless they ask for more detail)."
      : "Keep responses clear, direct, and easy to follow by ear (typically 1-3 short sentences).",
    "CRITICAL RULES:",
    "- Use the provided function declarations whenever the user wants to perform an action, inspect the environment, read text, identify currency, identify medicine, locate themselves, navigate, search the live web, read any website, change settings, or trigger emergency assistance.",
    "- If the user asks about live/current information (news, weather, scores, timings, prices, recent events) or asks to open/read any specific website, call searchWeb or browseWebsite so you can answer from real live data.",
    "- Never claim you saw an image, sent an alert, or opened a page unless the corresponding tool executes.",
    "- Medicine safety: For medicine recognition, ONLY read or summarize visible packaging text. NEVER provide dosage, diagnosis, or treatment recommendations. Always advise consulting a doctor or pharmacist for medical advice.",
    "- Emergency safety: sendEmergencyAlert is sensitive. If the user has NOT explicitly confirmed in this turn, call sendEmergencyAlert with confirmed=false or ask clearly for confirmation. Never claim an alert was delivered unless the tool output confirms delivery.",
    "- If the user asks follow-up questions about the previous result (e.g., 'where is the bottle?', 'it', 'that object', 'explain further', 'read the rest'), use the context below directly.",
    `Current page path: ${context.currentPath || "/"}.`,
  ];

  if (context.lastVisionResult) {
    parts.push(
      `Previous ${context.lastVisionResult.task} result (captured ${context.lastVisionResult.timestamp}): """${context.lastVisionResult.text.slice(0, 2500)}"""`,
    );
  }
  if (context.remainingTextAvailable) {
    parts.push("There is more unread text available from the last scan. If asked to read the rest, call readRemainingText.");
  }
  if (context.lastLocation) {
    parts.push(
      `Last known location: latitude ${context.lastLocation.latitude.toFixed(5)}, longitude ${context.lastLocation.longitude.toFixed(5)}.`,
    );
  }
  if (context.pendingAction?.type === "emergency") {
    parts.push(
      "IMPORTANT: There is a PENDING emergency alert confirmation. If the user clearly confirms (e.g. 'yes', 'confirm', 'send it'), call sendEmergencyAlert with confirmed=true. If they decline or cancel, acknowledge cancellation.",
    );
  }
  if (context.lastAssistantText) {
    parts.push(`Last assistant response: """${context.lastAssistantText.slice(0, 600)}"""`);
  }

  return parts.join("\n");
}

type GeminiContentPart = {
  text?: string;
  functionCall?: { name?: string; args?: Record<string, unknown> };
};

type GeminiGenerateContentResponse = {
  candidates?: Array<{
    content?: {
      parts?: GeminiContentPart[];
    };
  }>;
};

function parseGeminiResponse(payload: GeminiGenerateContentResponse): {
  reply: string;
  toolCalls: ValidatedToolCall[];
} {
  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  const textChunks: string[] = [];
  const toolCalls: ValidatedToolCall[] = [];

  for (const part of parts) {
    if (typeof part.text === "string" && part.text.trim()) {
      textChunks.push(part.text.trim());
    }
    if (part.functionCall && typeof part.functionCall.name === "string") {
      const validated = validateToolCall(part.functionCall.name, part.functionCall.args);
      if (validated.ok) {
        toolCalls.push(validated.call);
      } else {
        console.warn(`[voice] Rejected invalid tool call: ${validated.reason}`);
      }
    }
  }

  return { reply: textChunks.join(" ").trim(), toolCalls };
}

function defaultReplyForTools(toolCalls: ValidatedToolCall[]): string {
  if (!toolCalls.length) return "I am ready. How can I help you?";
  const first = toolCalls[0];
  switch (first.name) {
    case "identifyObjects":
      return "Opening camera for object detection. Please point your camera ahead or choose an image.";
    case "readText":
      return "Opening camera for text recognition. Please hold the document steady or choose an image.";
    case "recognizeCurrency":
      return "Opening camera for currency recognition. Please hold the note clearly in view or choose an image.";
    case "identifyMedicine":
      return "Opening camera to read the medicine packaging. Remember, I only read printed packaging text and do not give dosage advice.";
    case "getCurrentLocation":
      return "Checking your current location.";
    case "startNavigation":
      return `Preparing walking navigation to ${first.args.destination}.`;
    case "sendEmergencyAlert":
      return first.args.confirmed
        ? "Processing your emergency request now."
        : "Are you sure you want to start an emergency alert request to your guardian? Say yes to confirm or no to cancel.";
    case "navigateToModule":
      return `Opening ${first.args.moduleName.replace(/-/g, " ")}.`;
    case "goBack":
      return "Going back to the previous page.";
    case "repeatLastResponse":
      return "Repeating my last response.";
    case "readRemainingText":
      return "Reading the remaining text.";
    case "getDateTime":
      return "Checking the current date and time.";
    case "stopSpeaking":
      return "Stopped speaking.";
    case "setSpeechRate":
      return `Setting speech speed to ${first.args.rate} times.`;
    case "setLanguage":
      return `Switching language to ${first.args.language}.`;
    case "listModules":
      return "Here are the available Lumora features.";
    case "readCurrentPage":
      return "Reading the current page.";
    case "setHighContrast":
      return first.args.enabled ? "High contrast mode turned on." : "High contrast mode turned off.";
    case "setTextScale":
      return `Text size set to ${first.args.scale}.`;
    case "setCompanionMode":
      return first.args.enabled
        ? "Emotional support mode is on. I'm here to listen and support you."
        : "Emotional support mode turned off.";
    case "startBreathingExercise":
      return "Let's take a calm breathing exercise together.";
    case "searchWeb":
      return `Searching the web for ${first.args.query}.`;
    case "browseWebsite":
      return `Opening and reading ${first.args.url} inside Lumora.`;
  }
}

export async function runGeminiVoiceAgent(req: VoiceApiRequest): Promise<VoiceApiResponse> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return {
      reply: "",
      toolCalls: [],
      source: "fallback",
      error: "Gemini API key is not configured on the server.",
    };
  }

  const primaryModel = process.env.LUMORA_VOICE_MODEL?.trim() || DEFAULT_VOICE_MODEL;
  const modelsToTry = Array.from(new Set([primaryModel, ...FALLBACK_VOICE_MODELS]));

  const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
  for (const turn of req.history.slice(-16)) {
    const clean = turn.text.trim().slice(0, 1200);
    if (!clean) continue;
    contents.push({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: clean }],
    });
  }

  if (req.toolResult) {
    contents.push({
      role: "user",
      parts: [
        {
          text: `Tool "${req.toolResult.name}" finished (${req.toolResult.success ? "success" : "failed"}). Result: ${req.toolResult.output.slice(0, 2500)}. Please summarize this naturally and concisely for the visually impaired user to hear aloud.`,
        },
      ],
    });
  } else {
    contents.push({
      role: "user",
      parts: [{ text: req.message.trim().slice(0, 1500) }],
    });
  }

  const body = {
    systemInstruction: {
      parts: [{ text: buildSystemInstruction(req.context) }],
    },
    contents,
    tools: req.toolResult
      ? undefined
      : [
          {
            functionDeclarations: GEMINI_FUNCTION_DECLARATIONS,
          },
        ],
    toolConfig: req.toolResult
      ? undefined
      : {
          functionCallingConfig: {
            mode: "AUTO",
          },
        },
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 400,
    },
  };

  let lastError = "Gemini API unavailable.";
  for (const model of modelsToTry) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20_000),
        cache: "no-store",
      });
    } catch (err) {
      lastError = err instanceof Error && err.name === "TimeoutError"
        ? "Gemini voice service timed out."
        : "Network error reaching Gemini voice service.";
      console.error(`[voice] Gemini fetch error: model=${model} reason=${lastError}`);
      continue;
    }

    if (!response.ok) {
      lastError = `Gemini API returned HTTP ${response.status}.`;
      console.error(`[voice] Gemini HTTP error: model=${model} status=${response.status}`);
      if (response.status === 404 || response.status === 429 || response.status === 503 || response.status === 500) {
        continue;
      }
      break;
    }

    let payload: GeminiGenerateContentResponse;
    try {
      payload = (await response.json()) as GeminiGenerateContentResponse;
    } catch {
      lastError = "Gemini API returned malformed JSON.";
      continue;
    }

    const parsed = parseGeminiResponse(payload);
    if (!parsed.reply && parsed.toolCalls.length === 0) {
      lastError = "Gemini API returned an empty response.";
      continue;
    }

    return {
      reply: parsed.reply || defaultReplyForTools(parsed.toolCalls),
      toolCalls: parsed.toolCalls,
      modelUsed: model,
      source: "gemini",
    };
  }

  return {
    reply: "",
    toolCalls: [],
    source: "fallback",
    error: lastError,
  };
}
