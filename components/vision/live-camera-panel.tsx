"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, LoaderCircle, Pause, Play, Square, Volume2 } from "lucide-react";
import { speakText, stopSpeech } from "@/lib/voice/speech";
import { useVoice } from "@/components/voice/voice-provider";

type VisionMode = "object-recognition" | "ocr" | "currency" | "medicine";

const MODE_LABELS: Record<VisionMode, string> = {
  "object-recognition": "Objects & Scene",
  ocr: "Read Text (OCR)",
  currency: "Currency Note",
  medicine: "Medicine Packaging",
};

export function LiveCameraPanel() {
  const { language, speechRate } = useVoice();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<number | null>(null);

  const [mode, setMode] = useState<VisionMode>("object-recognition");
  const [active, setActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [autoScan, setAutoScan] = useState(false);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Camera is off. Press Start Live Camera to begin.");

  const stopCamera = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
    setPaused(false);
    setAutoScan(false);
    setStatus("Camera stopped.");
    stopSpeech();
    speakText("Camera stopped.", { lang: language, rate: speechRate });
  }, [language, speechRate]);

  useEffect(() => () => {
    if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
  }, []);

  const analyzeFrame = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !streamRef.current || paused || busy) return;
    setBusy(true);
    setError("");
    setStatus(`Analyzing frame for ${MODE_LABELS[mode]}…`);

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 960;
    canvas.height = video.videoHeight || 540;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setBusy(false);
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.8),
    );
    if (!blob) {
      setBusy(false);
      return;
    }

    const formData = new FormData();
    formData.append("image", new File([blob], `live-${mode}.jpg`, { type: "image/jpeg" }));

    try {
      const res = await fetch(`/api/vision/${mode}`, { method: "POST", body: formData });
      const data = (await res.json().catch(() => ({}))) as { error?: string; result?: { text?: string } };
      if (res.status === 401) {
        const msg = "Please sign in first to use Live Vision analysis.";
        setError(msg);
        setAutoScan(false);
        speakText(msg, { lang: language, rate: speechRate });
        return;
      }
      if (!res.ok || !data.result?.text) {
        const msg = data.error || "Could not analyze this frame.";
        setError(msg);
        return;
      }
      const text = data.result.text.trim();
      setResult(text);
      setStatus("Result ready.");
      speakText(text, { lang: language, rate: speechRate });
    } catch {
      setError("Network error while analyzing camera frame.");
    } finally {
      setBusy(false);
    }
  }, [busy, language, mode, paused, speechRate]);

  async function startCamera() {
    setError("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      const msg = "Camera streaming is not supported in this browser.";
      setError(msg);
      speakText(msg, { lang: language, rate: speechRate });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setActive(true);
      setPaused(false);
      const msg = `Live camera active in ${MODE_LABELS[mode]} mode. Tap Scan Now or enable Auto-Scan.`;
      setStatus(msg);
      speakText(msg, { lang: language, rate: speechRate });
    } catch {
      const msg = "Camera permission was denied or unavailable. Please allow camera access in your browser settings.";
      setError(msg);
      speakText(msg, { lang: language, rate: speechRate });
    }
  }

  useEffect(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (active && autoScan && !paused) {
      intervalRef.current = window.setInterval(() => {
        void analyzeFrame();
      }, 6500);
    }
    return () => {
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
    };
  }, [active, autoScan, paused, analyzeFrame]);

  return (
    <div className="space-y-6">
      <div className="card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow mb-1">Live camera stream</p>
            <h2 className="text-2xl font-bold text-navy-900">Hands-Free Visual Assistant</h2>
          </div>
          <span
            className={`status ${
              active && !paused
                ? "border-success-700 bg-success-50 text-success-700"
                : "border-line bg-canvas text-muted"
            }`}
          >
            {active ? (paused ? "Paused" : "Camera On · Recording View") : "Camera Off"}
          </span>
        </div>

        {/* Mode selector */}
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Vision mode">
          {(Object.keys(MODE_LABELS) as VisionMode[]).map((item) => (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={mode === item}
              onClick={() => setMode(item)}
              className={`button text-sm ${
                mode === item
                  ? "bg-brand-700 text-white"
                  : "border border-line bg-canvas text-navy-900 hover:border-brand-600"
              }`}
            >
              {MODE_LABELS[item]}
            </button>
          ))}
        </div>

        <div className="overflow-hidden rounded-2xl border border-line bg-navy-900">
          <video
            ref={videoRef}
            playsInline
            muted
            className="aspect-video w-full object-cover"
            aria-label="Live camera preview"
          />
        </div>

        <div className="flex flex-wrap gap-3">
          {!active ? (
            <button type="button" onClick={() => void startCamera()} className="button-primary">
              <Camera size={20} aria-hidden="true" />
              Start Live Camera
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void analyzeFrame()}
                disabled={busy || paused}
                className="button-primary disabled:opacity-50"
              >
                {busy ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <Camera size={18} aria-hidden="true" />}
                {busy ? "Analyzing…" : "Scan Now"}
              </button>
              <button
                type="button"
                onClick={() => setAutoScan((v) => !v)}
                className={`button ${autoScan ? "bg-brand-800 text-white" : "button-secondary"}`}
              >
                {autoScan ? "Auto-Scan: On (6.5s)" : "Enable Auto-Scan"}
              </button>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="button-secondary"
              >
                {paused ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
                {paused ? "Resume" : "Pause"}
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="button bg-danger-700 text-white hover:bg-danger-900"
              >
                <Square size={18} aria-hidden="true" />
                Stop Camera
              </button>
            </>
          )}
        </div>

        <p role="status" aria-live="polite" className="rounded-xl bg-brand-50 p-4 text-sm font-semibold text-brand-900">
          {status}
        </p>

        {error && (
          <p role="alert" className="rounded-xl border border-danger-700 bg-danger-50 p-4 font-semibold text-danger-900">
            {error}
          </p>
        )}

        <p className="rounded-xl border border-amber-800/30 bg-amber-100 p-4 text-sm font-semibold text-amber-800">
          Safety note: Live Vision provides assistive awareness only. Never assume an object or path is safe to approach based solely on camera recognition.
        </p>
      </div>

      {result && (
        <section className="card" aria-live="polite">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-xl font-bold text-navy-900">Latest Result</h3>
            <button
              type="button"
              onClick={() => speakText(result, { lang: language, rate: speechRate })}
              className="button-secondary text-sm"
            >
              <Volume2 size={16} aria-hidden="true" />
              Read aloud
            </button>
          </div>
          <p className="mt-4 whitespace-pre-wrap text-lg leading-8 text-ink">{result}</p>
        </section>
      )}
    </div>
  );
}
