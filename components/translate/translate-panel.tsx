"use client";

import { useState } from "react";
import { Languages, LoaderCircle, Mic, Trash2, Volume2 } from "lucide-react";
import { createSpeechRecognition, isSpeechRecognitionSupported, speakText } from "@/lib/voice/speech";
import { useVoice } from "@/components/voice/voice-provider";

const LANGUAGES = [
  "English",
  "Hindi",
  "Telugu",
  "Tamil",
  "Kannada",
  "Malayalam",
  "Bengali",
  "Marathi",
  "Gujarati",
];

type HistoryItem = {
  id: string;
  source: string;
  target: string;
  targetLanguage: string;
};

export function TranslatePanel() {
  const { speechRate } = useVoice();
  const [sourceText, setSourceText] = useState("");
  const [targetLanguage, setTargetLanguage] = useState("English");
  const [translated, setTranslated] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);

  async function translate(textOverride?: string) {
    const input = (textOverride ?? sourceText).trim();
    if (!input) {
      setError("Please type or speak text to translate.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: input, targetLanguage }),
      });
      const data = (await res.json().catch(() => ({}))) as { translated?: string; error?: string };
      if (!res.ok || !data.translated) {
        setError(data.error || "Translation failed.");
        return;
      }
      setTranslated(data.translated);
      setHistory((prev) => [
        { id: `${Date.now()}`, source: input, target: data.translated as string, targetLanguage },
        ...prev.slice(0, 14),
      ]);
      const langCode =
        targetLanguage === "Hindi" ? "hi-IN" : targetLanguage === "Telugu" ? "te-IN" : "en-IN";
      speakText(data.translated, { lang: langCode, rate: speechRate });
    } catch {
      setError("Network error while translating.");
    } finally {
      setBusy(false);
    }
  }

  function startSpeech() {
    if (!isSpeechRecognitionSupported()) {
      setError("Speech recognition is not supported in this browser. Please type the text below.");
      return;
    }
    const rec = createSpeechRecognition("en-IN");
    if (!rec) return;
    setListening(true);
    setError("");
    rec.onresult = (event) => {
      const piece = event.results[0]?.[0]?.transcript ?? "";
      if (piece) {
        setSourceText(piece);
        void translate(piece);
      }
    };
    rec.onerror = () => {
      setListening(false);
      setError("Could not capture speech. Please try again.");
    };
    rec.onend = () => setListening(false);
    rec.start();
  }

  return (
    <div className="space-y-6">
      <div className="card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <Languages aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-xl font-bold text-navy-900">Speech &amp; Text Translator</h2>
              <p className="text-sm text-muted">Auto-detects input language and reads translations aloud.</p>
            </div>
          </div>
          <select
            aria-label="Target language"
            value={targetLanguage}
            onChange={(e) => setTargetLanguage(e.target.value)}
            className="field mt-0 w-auto min-w-44"
          >
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                To: {l}
              </option>
            ))}
          </select>
        </div>

        <label className="block">
          <span className="label">Text to translate</span>
          <textarea
            className="field min-h-28"
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Speak or type text in any language…"
          />
        </label>

        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => void translate()} disabled={busy} className="button-primary">
            {busy ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <Languages size={18} aria-hidden="true" />}
            {busy ? "Translating…" : "Translate & Speak"}
          </button>
          <button type="button" onClick={startSpeech} disabled={listening} className="button-secondary">
            <Mic size={18} aria-hidden="true" />
            {listening ? "Listening…" : "Speak to Translate"}
          </button>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-danger-700 bg-danger-50 p-4 font-semibold text-danger-900">
            {error}
          </p>
        )}

        {translated && (
          <div role="status" className="rounded-2xl border border-brand-200 bg-brand-50 p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-bold uppercase tracking-wider text-brand-700">
                Translation ({targetLanguage})
              </p>
              <button
                type="button"
                onClick={() => speakText(translated, { rate: speechRate })}
                className="button-secondary min-h-10 px-4 text-sm"
              >
                <Volume2 size={16} aria-hidden="true" />
                Speak
              </button>
            </div>
            <p className="mt-3 text-xl font-bold leading-8 text-navy-900">{translated}</p>
          </div>
        )}
      </div>

      {history.length > 0 && (
        <section className="card">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-navy-900">Session History</h3>
            <button
              type="button"
              onClick={() => setHistory([])}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-bold text-muted"
            >
              <Trash2 size={15} aria-hidden="true" />
              Clear history
            </button>
          </div>
          <ul className="mt-4 space-y-3">
            {history.map((item) => (
              <li key={item.id} className="rounded-xl border border-line bg-canvas p-4">
                <p className="text-sm text-muted">{item.source}</p>
                <p className="mt-1 font-bold text-navy-900">
                  [{item.targetLanguage}] {item.target}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
