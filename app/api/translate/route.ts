import { NextResponse, type NextRequest } from "next/server";

export const maxDuration = 30;

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODELS = ["gemini-4-hydrogen", "gemini-4-helium", "gemini-3.5-flash"];

function getApiKey(): string | null {
  return (
    process.env.LUMORA_GEMINI_API_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.LUMORA_VISION_API_KEY?.trim() ||
    null
  );
}

function extractText(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  if (Array.isArray(record.candidates)) {
    const first = record.candidates[0] as Record<string, unknown> | undefined;
    const content = first?.content as Record<string, unknown> | undefined;
    if (Array.isArray(content?.parts)) {
      const text = content.parts
        .map((p) => (p && typeof p === "object" && typeof (p as Record<string, unknown>).text === "string" ? (p as Record<string, unknown>).text as string : ""))
        .join(" ")
        .trim();
      if (text) return text;
    }
  }
  return null;
}

export async function POST(request: NextRequest) {
  const apiKey = getApiKey();
  if (!apiKey) {
    return NextResponse.json({ error: "Translation service is not configured." }, { status: 503 });
  }

  let body: { text?: unknown; targetLanguage?: unknown; sourceLanguage?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid translation request." }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim().slice(0, 3000) : "";
  const targetLanguage = typeof body.targetLanguage === "string" ? body.targetLanguage.trim().slice(0, 40) : "English";
  const sourceLanguage = typeof body.sourceLanguage === "string" ? body.sourceLanguage.trim().slice(0, 40) : "auto-detect";

  if (!text) {
    return NextResponse.json({ error: "Please provide text to translate." }, { status: 400 });
  }

  const prompt = `Translate the following text from ${sourceLanguage} to ${targetLanguage}. Return ONLY the natural, accurate translation with no extra commentary or markdown:\n\n"""${text}"""`;

  for (const model of Array.from(new Set([DEFAULT_MODEL, ...FALLBACK_MODELS]))) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.1, maxOutputTokens: 600 },
          }),
          signal: AbortSignal.timeout(15_000),
          cache: "no-store",
        },
      );
      if (!res.ok) continue;
      const data = await res.json();
      const translated = extractText(data);
      if (translated) {
        return NextResponse.json({ translated, targetLanguage, sourceLanguage, model });
      }
    } catch {
      continue;
    }
  }

  return NextResponse.json({ error: "Translation service is temporarily unavailable." }, { status: 503 });
}
