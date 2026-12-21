import type { VoiceLanguage } from "./types";

export type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort?: () => void;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string; message?: string }) => void) | null;
  onend: (() => void) | null;
};

export type SpeechRecognitionEventLike = {
  resultIndex?: number;
  results: ArrayLike<{
    isFinal?: boolean;
    length: number;
    [index: number]: { transcript: string; confidence?: number };
  }>;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  const win = window as SpeechWindow;
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported(): boolean {
  if (typeof window === "undefined") return false;
  return "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

export function createSpeechRecognition(lang: VoiceLanguage): SpeechRecognitionLike | null {
  if (typeof window === "undefined") return null;
  const win = window as SpeechWindow;
  const Constructor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
  if (!Constructor) return null;
  const instance = new Constructor();
  instance.lang = lang;
  instance.continuous = false;
  instance.interimResults = true;
  instance.maxAlternatives = 3;
  return instance;
}

export function pickVoiceForLanguage(lang: VoiceLanguage): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const exact = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
  if (exact) return exact;

  const prefix = lang.split("-")[0].toLowerCase();
  const byPrefix = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (byPrefix.length) {
    const preferred = byPrefix.find((v) => /natural|google|samantha|rishi|lekha|veena|neural/i.test(v.name));
    return preferred ?? byPrefix[0];
  }

  return voices.find((v) => v.default) ?? voices[0];
}

export function explainSpeechError(errorCode: string): string {
  switch (errorCode) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was denied. Please allow microphone access in your browser settings, or type your command below.";
    case "audio-capture":
      return "No working microphone was detected. Please connect a microphone or use the text input below.";
    case "no-speech":
      return "I didn't hear anything. Please tap the microphone and speak clearly.";
    case "network":
      return "Speech recognition had a network issue. You can try again or type your command below.";
    case "aborted":
      return "Listening was cancelled.";
    default:
      return `Speech recognition stopped due to an error (${errorCode}). Please try again or type your command.`;
  }
}

export function cleanTextForSpeech(text: string): string {
  return text
    .replace(/[*_`#>~]+/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function splitIntoSpeechChunks(text: string, maxChunkLength = 340): string[] {
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) return [];
  if (cleaned.length <= maxChunkLength) return [cleaned];

  const sentences = cleaned.match(/[^.!?]+[.!?]*/g) ?? [cleaned];
  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;
    if (!current) {
      current = trimmed;
    } else if (current.length + 1 + trimmed.length <= maxChunkLength) {
      current = `${current} ${trimmed}`;
    } else {
      chunks.push(current);
      current = trimmed;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export type SpeakOptions = {
  rate?: number;
  lang?: VoiceLanguage;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
};

export function speakText(text: string, options: SpeakOptions = {}): boolean {
  if (!isSpeechSynthesisSupported()) return false;
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) return false;

  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancellation issues on some mobile browsers.
  }

  const utterance = new SpeechSynthesisUtterance(cleaned);
  const lang = options.lang ?? "en-IN";
  utterance.lang = lang;
  utterance.rate = Math.min(1.8, Math.max(0.6, options.rate ?? 1));
  utterance.pitch = 1;
  utterance.volume = 1;

  const voice = pickVoiceForLanguage(lang);
  if (voice) utterance.voice = voice;

  let finished = false;
  const finish = (cb?: () => void) => {
    if (finished) return;
    finished = true;
    cb?.();
  };

  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => finish(options.onEnd);
  utterance.onerror = () => finish(options.onError ?? options.onEnd);

  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeech(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Safe no-op.
  }
}

export function formatLocalDateTime(lang: VoiceLanguage): string {
  const now = new Date();
  const locale = lang === "hi-IN" ? "hi-IN" : lang === "te-IN" ? "te-IN" : "en-IN";
  const dateStr = now.toLocaleDateString(locale, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const timeStr = now.toLocaleTimeString(locale, {
    hour: "numeric",
    minute: "2-digit",
  });
  return `Today is ${dateStr}, and the time is ${timeStr}.`;
}
