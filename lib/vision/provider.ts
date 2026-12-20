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

export async function analyzeImage(task: VisionTask, file: File): Promise<VisionSuccess | VisionFailure> {
  const endpoint = process.env.LUMORA_VISION_API_URL;
  const apiKey = process.env.LUMORA_VISION_API_KEY;
  if (!endpoint || !apiKey) return { error: "Vision provider is not configured.", status: 503 };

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

  if (!response.ok) return { error: "The vision provider rejected the request.", status: 502 };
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
