import { NextResponse, type NextRequest } from "next/server";
import { runGeminiVoiceAgent } from "@/lib/voice/gemini";
import type { VoiceApiRequest, VoiceLanguage } from "@/lib/voice/types";

export const maxDuration = 30;

const MAX_BODY_BYTES = 64 * 1024;
const ALLOWED_LANGUAGES = new Set<VoiceLanguage>(["en-IN", "hi-IN", "te-IN"]);

function sanitizeRequest(raw: unknown): VoiceApiRequest | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const message = typeof obj.message === "string" ? obj.message.trim().slice(0, 1500) : "";
  const toolResultRaw = obj.toolResult && typeof obj.toolResult === "object"
    ? (obj.toolResult as Record<string, unknown>)
    : null;

  if (!message && !toolResultRaw) return null;

  const historyRaw = Array.isArray(obj.history) ? obj.history : [];
  const history: VoiceApiRequest["history"] = [];
  for (const item of historyRaw.slice(-20)) {
    if (!item || typeof item !== "object") continue;
    const entry = item as Record<string, unknown>;
    if ((entry.role === "user" || entry.role === "assistant") && typeof entry.text === "string") {
      history.push({ role: entry.role, text: entry.text.slice(0, 1500) });
    }
  }

  const ctxRaw = obj.context && typeof obj.context === "object"
    ? (obj.context as Record<string, unknown>)
    : {};

  const language: VoiceLanguage =
    typeof ctxRaw.language === "string" && ALLOWED_LANGUAGES.has(ctxRaw.language as VoiceLanguage)
      ? (ctxRaw.language as VoiceLanguage)
      : "en-IN";

  const lastVisionRaw =
    ctxRaw.lastVisionResult && typeof ctxRaw.lastVisionResult === "object"
      ? (ctxRaw.lastVisionResult as Record<string, unknown>)
      : null;

  const lastVisionResult =
    lastVisionRaw &&
    typeof lastVisionRaw.text === "string" &&
    (lastVisionRaw.task === "ocr" ||
      lastVisionRaw.task === "object-recognition" ||
      lastVisionRaw.task === "currency" ||
      lastVisionRaw.task === "medicine")
      ? {
          task: lastVisionRaw.task as "ocr" | "object-recognition" | "currency" | "medicine",
          text: lastVisionRaw.text.slice(0, 4000),
          timestamp: typeof lastVisionRaw.timestamp === "string" ? lastVisionRaw.timestamp : "",
          informationalOnly: Boolean(lastVisionRaw.informationalOnly),
        }
      : null;

  const lastLocRaw =
    ctxRaw.lastLocation && typeof ctxRaw.lastLocation === "object"
      ? (ctxRaw.lastLocation as Record<string, unknown>)
      : null;

  const lastLocation =
    lastLocRaw && typeof lastLocRaw.latitude === "number" && typeof lastLocRaw.longitude === "number"
      ? {
          latitude: lastLocRaw.latitude,
          longitude: lastLocRaw.longitude,
          accuracy: typeof lastLocRaw.accuracy === "number" ? lastLocRaw.accuracy : undefined,
        }
      : null;

  const pendingRaw =
    ctxRaw.pendingAction && typeof ctxRaw.pendingAction === "object"
      ? (ctxRaw.pendingAction as Record<string, unknown>)
      : null;

  const pendingAction =
    pendingRaw && pendingRaw.type === "emergency"
      ? {
          type: "emergency" as const,
          reason: typeof pendingRaw.reason === "string" ? pendingRaw.reason.slice(0, 240) : undefined,
        }
      : null;

  return {
    message,
    history,
    context: {
      currentPath: typeof ctxRaw.currentPath === "string" ? ctxRaw.currentPath.slice(0, 120) : "/",
      language,
      conciseSpeech: Boolean(ctxRaw.conciseSpeech),
      companionMode: Boolean(ctxRaw.companionMode),
      lastVisionResult,
      remainingTextAvailable: Boolean(ctxRaw.remainingTextAvailable),
      lastLocation,
      pendingAction,
      lastAssistantText:
        typeof ctxRaw.lastAssistantText === "string" ? ctxRaw.lastAssistantText.slice(0, 800) : null,
    },
    ...(toolResultRaw && typeof toolResultRaw.name === "string" && typeof toolResultRaw.output === "string"
      ? {
          toolResult: {
            name: toolResultRaw.name as NonNullable<VoiceApiRequest["toolResult"]>["name"],
            success: Boolean(toolResultRaw.success),
            output: toolResultRaw.output.slice(0, 3000),
          },
        }
      : {}),
  };
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Voice request payload is too large." }, { status: 413 });
  }

  let rawBody: unknown;
  try {
    const rawText = await request.text();
    if (new TextEncoder().encode(rawText).byteLength > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Voice request payload is too large." }, { status: 413 });
    }
    rawBody = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const sanitized = sanitizeRequest(rawBody);
  if (!sanitized) {
    return NextResponse.json({ error: "Please provide a spoken command or message." }, { status: 400 });
  }

  const result = await runGeminiVoiceAgent(sanitized);
  if (result.source === "fallback") {
    return NextResponse.json(result, { status: 503 });
  }
  return NextResponse.json(result, { status: 200 });
}
