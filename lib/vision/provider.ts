export const visionTasks = ["ocr", "object-recognition", "currency", "medicine"] as const;
export type VisionTask = (typeof visionTasks)[number];

type VisionSuccess = { data: { task: VisionTask; text: string; informationalOnly?: boolean }; status: 200 };
type VisionFailure = { error: string; status: 502 | 503 | 504 };

export function isVisionTask(value: string): value is VisionTask {
  return (visionTasks as readonly string[]).includes(value);
}

function stringFrom(value: unknown, keys: string[]): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  for (const key of keys) {
    const candidate = record[key];
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  if (record.result && typeof record.result === "object") return stringFrom(record.result, keys);
  return null;
}

function normalizeProviderResult(task: VisionTask, value: unknown): VisionSuccess["data"] | null {
  const keys: Record<VisionTask, string[]> = {
    ocr: ["text", "extracted_text"],
    "object-recognition": ["description", "objects", "text"],
    currency: ["denomination", "text"],
    medicine: ["information", "description", "text", "extracted_text"],
  };
  const text = stringFrom(value, keys[task]);
  if (!text) return null;
  return { task, text, ...(task === "medicine" ? { informationalOnly: true } : {}) };
}

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_GEMINI_MODELS = ["gemini-4-hydrogen", "gemini-4-helium", "gemini-3.5-flash"];

const geminiPrompts: Record<VisionTask, string> = {
  ocr: "Extract and read all clearly visible text from this image accurately and concisely. If parts are blurry or unreadable, explicitly state what is unclear.",
  "object-recognition": "Describe the main objects, layout, and surroundings in this image clearly and concisely for a blind or visually impaired user. State any uncertainty.",
  currency: "Identify the currency type, country, and denomination shown in this image. If the denomination or side is unclear or partially obscured, say so clearly instead of guessing.",
  medicine: "Read only the clearly visible text from this medicine package (name, active ingredient, strength, expiry date, and printed warnings). Explicitly note anything illegible. Do not guess or give medical or dosage advice.",
};

function isGeminiInteractionsEndpoint(endpoint: string): boolean {
  try {
    const parsed = new URL(endpoint);
    return parsed.hostname === "generativelanguage.googleapis.com" && parsed.pathname.includes("/interactions");
  } catch {
    return false;
  }
}

function extractGeminiText(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;

  if (typeof record.output_text === "string" && record.output_text.trim()) {
    return record.output_text.trim();
  }

  // Gemini Interactions API v1 format: steps[{ type: "model_output", content: [{ type: "text", text }] }]
  if (Array.isArray(record.steps)) {
    const parts: string[] = [];
    for (const step of record.steps) {
      if (!step || typeof step !== "object") continue;
      const entry = step as Record<string, unknown>;
      if (entry.type !== "model_output") continue;
      if (typeof entry.text === "string" && entry.text.trim()) {
        parts.push(entry.text.trim());
      } else if (Array.isArray(entry.content)) {
        for (const block of entry.content) {
          if (block && typeof block === "object") {
            const b = block as Record<string, unknown>;
            if (b.type === "text" && typeof b.text === "string" && b.text.trim()) {
              parts.push(b.text.trim());
            } else if (!b.type && typeof b.text === "string" && b.text.trim()) {
              parts.push(b.text.trim());
            }
          }
        }
      }
    }
    if (parts.length > 0) return parts.join("\n");
  }

  if (Array.isArray(record.outputs)) {
    const parts: string[] = [];
    for (const item of record.outputs) {
      if (!item || typeof item !== "object") continue;
      const entry = item as Record<string, unknown>;
      if (typeof entry.text === "string" && entry.text.trim()) {
        parts.push(entry.text.trim());
      } else if (Array.isArray(entry.content)) {
        for (const block of entry.content) {
          if (block && typeof block === "object") {
            const b = block as Record<string, unknown>;
            if (typeof b.text === "string" && b.text.trim()) parts.push(b.text.trim());
          }
        }
      }
    }
    if (parts.length > 0) return parts.join("\n");
  }

  if (Array.isArray(record.candidates)) {
    const first = record.candidates[0] as Record<string, unknown> | undefined;
    const content = first?.content as Record<string, unknown> | undefined;
    if (Array.isArray(content?.parts)) {
      const parts = content.parts
        .map((p) => (p && typeof p === "object" && typeof (p as Record<string, unknown>).text === "string" ? ((p as Record<string, unknown>).text as string).trim() : ""))
        .filter(Boolean);
      if (parts.length > 0) return parts.join("\n");
    }
  }

  return null;
}

async function detectImageMimeType(file: File): Promise<string> {
  if (file.type && /^image\/(jpeg|png|gif|webp)$/i.test(file.type)) return file.type;
  const bytes = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  const starts = (values: number[]) => values.every((value, index) => bytes[index] === value);
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts([0x47, 0x49, 0x46, 0x38])) return "image/gif";
  if (starts([0x52, 0x49, 0x46, 0x46]) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "image/webp";
  return "image/jpeg";
}

async function analyzeWithGeminiInteractions(endpoint: string, apiKey: string, task: VisionTask, file: File): Promise<VisionSuccess | VisionFailure> {
  const primaryModel = process.env.LUMORA_VISION_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const modelsToTry = [primaryModel, ...FALLBACK_GEMINI_MODELS.filter((m) => m !== primaryModel)];
  const mimeType = await detectImageMimeType(file);
  const buffer = Buffer.from(await file.arrayBuffer());
  const base64Data = buffer.toString("base64");
  const requestInput = [
    { type: "text", text: geminiPrompts[task] },
    { type: "image", data: base64Data, mime_type: mimeType },
  ];

  let lastStatus = 502;
  for (const model of modelsToTry) {
    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({ model, input: requestInput }),
        signal: AbortSignal.timeout(60_000),
        cache: "no-store",
      });
    } catch (err) {
      const reason = err instanceof Error ? err.name : "unknown";
      console.error(`[vision] Gemini API network/timeout error: model=${model} reason=${reason}`);
      lastStatus = 504;
      continue;
    }

    if (!response.ok) {
      lastStatus = response.status;
      console.error(`[vision] Gemini API error: status=${response.status} model=${model}`);
      if (response.status === 503 || response.status === 429 || response.status === 404) {
        continue;
      }
      return { error: `The vision provider rejected the request (HTTP ${response.status}).`, status: 502 };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      return { error: "The vision provider returned an invalid response.", status: 502 };
    }

    const text = extractGeminiText(payload);
    if (!text) return { error: "The vision provider returned no usable result.", status: 502 };
    return { data: { task, text, ...(task === "medicine" ? { informationalOnly: true } : {}) }, status: 200 };
  }

  if (lastStatus === 504) {
    return { error: "The vision provider timed out or is unavailable.", status: 504 };
  }
  return { error: `The vision provider is temporarily unavailable (HTTP ${lastStatus}). Please try again shortly.`, status: 503 };
}

export async function analyzeImage(task: VisionTask, file: File): Promise<VisionSuccess | VisionFailure> {
  const endpoint = process.env.LUMORA_VISION_API_URL?.trim();
  const apiKey = process.env.LUMORA_VISION_API_KEY?.trim();
  if (!endpoint || !apiKey) return { error: "Vision provider is not configured.", status: 503 };

  if (isGeminiInteractionsEndpoint(endpoint)) {
    return analyzeWithGeminiInteractions(endpoint, apiKey, task, file);
  }

  const body = new FormData();
  body.append("task", task);
  body.append("image", file, file.name || "lumora-image");

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body,
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
  } catch {
    return { error: "The vision provider timed out or is unavailable.", status: 504 };
  }

  if (!response.ok) {
    console.error(`[vision] Provider API error: status=${response.status}`);
    return { error: `The vision provider rejected the request (HTTP ${response.status}).`, status: 502 };
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { error: "The vision provider returned an invalid response.", status: 502 };
  }

  const normalized = normalizeProviderResult(task, payload);
  if (!normalized) return { error: "The vision provider returned no usable result.", status: 502 };
  return { data: normalized, status: 200 };
}

export async function validateImage(file: File): Promise<string | null> {
  const bytes = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  const starts = (values: number[]) => values.every((value, index) => bytes[index] === value);
  const isJpeg = starts([0xff, 0xd8, 0xff]);
  const isPng = starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const isGif = starts([0x47, 0x49, 0x46, 0x38]);
  const isWebp = starts([0x52, 0x49, 0x46, 0x46]) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  if (!isJpeg && !isPng && !isGif && !isWebp) return "The file does not contain a supported image signature.";
  return null;
}
