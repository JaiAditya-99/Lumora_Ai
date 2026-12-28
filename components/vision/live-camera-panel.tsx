"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, LoaderCircle, Pause, Play, Square, Volume2 } from "lucide-react";
import { isSpeechSynthesisSupported, speakText, stopSpeech } from "@/lib/voice/speech";
import { useVoice } from "@/components/voice/voice-provider";

type VisionMode = "object-recognition" | "ocr" | "currency" | "medicine";

const MODE_LABELS: Record<VisionMode, string> = {
  "object-recognition": "Objects & Scene",
  ocr: "Read Text (OCR)",
  currency: "Currency Note",
  medicine: "Medicine Packaging",
};

function computeFrameSignature(video: HTMLVideoElement): Uint8Array | null {
  if (video.videoWidth === 0 || video.videoHeight === 0) return null;
  const w = 32;
  const h = 18;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const lum = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i += 1) {
    const p = i * 4;
    lum[i] = Math.round((data[p] + data[p + 1] + data[p + 2]) / 3);
  }
  return lum;
}

function sceneChanged(prev: Uint8Array | null, next: Uint8Array, threshold = 10): boolean {
  if (!prev || prev.length !== next.length) return true;
  let diffSum = 0;
  for (let i = 0; i < next.length; i += 1) {
    diffSum += Math.abs(next[i] - prev[i]);
  }
  return diffSum / next.length >= threshold;
}

function normalizeText(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim();
}

export function LiveCameraPanel() {
  const { language, speechRate } = useVoice();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nextTimerRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const prevSigRef = useRef<Uint8Array | null>(null);
  const lastSpokenRef = useRef("");
  const activeRef = useRef(false);
  const pausedRef = useRef(false);
  const autoScanRef = useRef(true);
  const speakingRef = useRef(false);
  const busyRef = useRef(false);
  const modeRef = useRef<VisionMode>("object-recognition");

  const [mode, setMode] = useState<VisionMode>("object-recognition");
  const [active, setActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [autoScan, setAutoScan] = useState(true);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Camera is off. Press Start Live Camera to begin.");

  useEffect(() => { activeRef.current = active; }, [active]);
  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => { autoScanRef.current = autoScan; }, [autoScan]);
  useEffect(() => { modeRef.current = mode; }, [mode]);

  const clearScheduled = useCallback(() => {
    if (nextTimerRef.current !== null) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
  }, []);

  const speakSequentially = useCallback(
    (text: string): Promise<void> =>
      new Promise((resolve) => {
        if (!isSpeechSynthesisSupported() || !text.trim()) {
          resolve();
          return;
        }
        speakingRef.current = true;
        setSpeaking(true);
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          speakingRef.current = false;
          setSpeaking(false);
          resolve();
        };
        const started = speakText(text, {
          lang: language,
          rate: speechRate,
          onEnd: finish,
          onError: finish,
        });
        if (!started) {
          finish();
          return;
        }
        // Safety ceiling so a stalled browser TTS callback never freezes the loop.
        const maxWait = Math.min(20_000, Math.max(4_000, text.length * 85));
        window.setTimeout(finish, maxWait);
      }),
    [language, speechRate],
  );

  const stopCamera = useCallback(() => {
    clearScheduled();
    abortRef.current?.abort();
    abortRef.current = null;
    stopSpeech();
    speakingRef.current = false;
    setSpeaking(false);
    busyRef.current = false;
    setBusy(false);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    prevSigRef.current = null;
    lastSpokenRef.current = "";
    if (videoRef.current) videoRef.current.srcObject = null;
    activeRef.current = false;
    setActive(false);
    pausedRef.current = false;
    setPaused(false);
    setStatus("Camera stopped.");
    speakText("Camera stopped.", { lang: language, rate: speechRate });
  }, [clearScheduled, language, speechRate]);

  useEffect(() => () => {
    clearScheduled();
    abortRef.current?.abort();
    streamRef.current?.getTracks().forEach((t) => t.stop());
  }, [clearScheduled]);

  const scheduleNextScanRef = useRef<(delayMs: number) => void>(() => {});

  const analyzeFrame = useCallback(
    async (force = false) => {
      const video = videoRef.current;
      if (!video || !streamRef.current || !activeRef.current || pausedRef.current) return;
      // Strict concurrency guard: never overlap API requests OR ongoing speech!
      if (busyRef.current || speakingRef.current) {
        if (autoScanRef.current) scheduleNextScanRef.current(600);
        return;
      }

      const sig = computeFrameSignature(video);
      if (!force && sig && !sceneChanged(prevSigRef.current, sig, 10)) {
        setStatus("Scene unchanged — holding quiet until view changes.");
        if (autoScanRef.current) scheduleNextScanRef.current(1500);
        return;
      }

      busyRef.current = true;
      setBusy(true);
      setError("");
      const currentMode = modeRef.current;
      setStatus(`Analyzing ${MODE_LABELS[currentMode]}…`);

      // Smaller, fast-upload frame for quicker Gemini response times.
      const maxW = 640;
      const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round((video.videoWidth || 640) * scale));
      canvas.height = Math.max(1, Math.round((video.videoHeight || 360) * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        busyRef.current = false;
        setBusy(false);
        return;
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.68),
      );
      if (!blob || !activeRef.current) {
        busyRef.current = false;
        setBusy(false);
        return;
      }

      const formData = new FormData();
      formData.append("image", new File([blob], `live-${currentMode}.jpg`, { type: "image/jpeg" }));

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch(`/api/vision/${currentMode}`, {
          method: "POST",
          body: formData,
          signal: controller.signal,
        });
        if (controller.signal.aborted || !activeRef.current) return;

        const data = (await res.json().catch(() => ({}))) as { error?: string; result?: { text?: string } };
        if (res.status === 401) {
          const msg = "Please sign in first to use Live Vision analysis.";
          setError(msg);
          autoScanRef.current = false;
          setAutoScan(false);
          await speakSequentially(msg);
          return;
        }
        if (!res.ok || !data.result?.text) {
          setError(data.error || "Could not analyze this frame.");
          if (autoScanRef.current) scheduleNextScanRef.current(3000);
          return;
        }

        if (sig) prevSigRef.current = sig;
        const text = data.result.text.trim();
        setResult(text);

        // Only speak if content meaningfully changed, OR if user forced a manual scan.
        const norm = normalizeText(text);
        if (force || norm !== normalizeText(lastSpokenRef.current)) {
          lastSpokenRef.current = text;
          setStatus("Speaking result… next scan waits until speech finishes.");
          busyRef.current = false;
          setBusy(false);
          await speakSequentially(text);
          if (activeRef.current && !pausedRef.current && autoScanRef.current) {
            setStatus("Ready — watching for scene changes…");
            scheduleNextScanRef.current(1500);
          }
          return;
        }

        setStatus("Same view — staying quiet.");
        if (activeRef.current && !pausedRef.current && autoScanRef.current) {
          scheduleNextScanRef.current(2200);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError("Network error while analyzing camera frame.");
        if (autoScanRef.current) scheduleNextScanRef.current(3000);
      } finally {
        busyRef.current = false;
        setBusy(false);
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    [speakSequentially],
  );

  useEffect(() => {
    scheduleNextScanRef.current = (delayMs: number) => {
      clearScheduled();
      if (!activeRef.current || pausedRef.current || !autoScanRef.current) return;
      nextTimerRef.current = window.setTimeout(() => {
        void analyzeFrame(false);
      }, delayMs);
    };
  }, [analyzeFrame, clearScheduled]);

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
        video: { facingMode: { ideal: "environment" }, width: { ideal: 960 }, height: { ideal: 540 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      prevSigRef.current = null;
      lastSpokenRef.current = "";
      activeRef.current = true;
      setActive(true);
      pausedRef.current = false;
      setPaused(false);
      setStatus(`Live camera active in ${MODE_LABELS[mode]} mode. Scanning first frame…`);
      // Trigger first scan promptly with zero voice overlap.
      scheduleNextScanRef.current(500);
    } catch {
      const msg = "Camera permission was denied or unavailable. Please allow camera access in your browser settings.";
      setError(msg);
      speakText(msg, { lang: language, rate: speechRate });
    }
  }

  return (
    <div className="space-y-6">
      <div className="card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow mb-1">Serialized voice · Change detection</p>
            <h2 className="text-2xl font-bold text-navy-900">Hands-Free Visual Assistant</h2>
          </div>
          <span
            className={`status ${
              speaking
                ? "border-brand-700 bg-brand-50 text-brand-800"
                : active && !paused
                  ? "border-success-700 bg-success-50 text-success-700"
                  : "border-line bg-canvas text-muted"
            }`}
          >
            {speaking
              ? "Speaking (Scan paused)"
              : busy
                ? "Analyzing…"
                : active
                  ? paused
                    ? "Paused"
                    : "Camera On"
                  : "Camera Off"}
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
              onClick={() => {
                setMode(item);
                modeRef.current = item;
                prevSigRef.current = null;
                lastSpokenRef.current = "";
              }}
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
                onClick={() => {
                  clearScheduled();
                  stopSpeech();
                  speakingRef.current = false;
                  setSpeaking(false);
                  void analyzeFrame(true);
                }}
                disabled={busy || paused}
                className="button-primary disabled:opacity-50"
              >
                {busy ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <Camera size={18} aria-hidden="true" />}
                {busy ? "Analyzing…" : "Scan Now"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !autoScan;
                  autoScanRef.current = next;
                  setAutoScan(next);
                  if (next && activeRef.current && !pausedRef.current) {
                    scheduleNextScanRef.current(600);
                  } else {
                    clearScheduled();
                  }
                }}
                className={`button ${autoScan ? "bg-brand-800 text-white" : "button-secondary"}`}
              >
                {autoScan ? "Auto-Scan: On (smart)" : "Auto-Scan: Off"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !paused;
                  pausedRef.current = next;
                  setPaused(next);
                  if (next) {
                    clearScheduled();
                    stopSpeech();
                    speakingRef.current = false;
                    setSpeaking(false);
                    setStatus("Paused.");
                  } else if (autoScanRef.current) {
                    setStatus("Resumed — watching for scene changes…");
                    scheduleNextScanRef.current(400);
                  }
                }}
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
          Safety note: Live Vision waits until each spoken description finishes before scanning again, and provides assistive awareness only. Never assume an object or path is safe based solely on camera recognition.
        </p>
      </div>

      {result && (
        <section className="card" aria-live="polite">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-xl font-bold text-navy-900">Latest Result</h3>
            <button
              type="button"
              onClick={() => void speakSequentially(result)}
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
