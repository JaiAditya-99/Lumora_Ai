"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Activity, Square } from "lucide-react";
import { speakText } from "@/lib/voice/speech";
import { useVoice } from "@/components/voice/voice-provider";

export function MotionPanel() {
  const { language, speechRate } = useVoice();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);
  const lastAlertRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  const [active, setActive] = useState(false);
  const [motionLevel, setMotionLevel] = useState(0);
  const [direction, setDirection] = useState("Still");
  const [alertText, setAlertText] = useState("Motion awareness is off.");
  const [sensitivity, setSensitivity] = useState(28);
  const [error, setError] = useState("");

  const stop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    prevFrameRef.current = null;
    setActive(false);
    setMotionLevel(0);
    setDirection("Still");
    setAlertText("Motion awareness stopped.");
  }, []);

  useEffect(() => () => stop(), [stop]);

  async function start() {
    setError("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Camera access is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: 320, height: 180 },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setActive(true);
      setAlertText("Monitoring local camera motion. No video leaves your device.");
      speakText("Motion awareness started. Monitoring locally on your device.", {
        lang: language,
        rate: speechRate,
      });

      const analyze = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || !streamRef.current) return;
        const w = 96;
        const h = 54;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, w, h);
        const frame = ctx.getImageData(0, 0, w, h).data;

        if (prevFrameRef.current) {
          let left = 0;
          let center = 0;
          let right = 0;
          let total = 0;
          const prev = prevFrameRef.current;
          for (let y = 0; y < h; y += 2) {
            for (let x = 0; x < w; x += 2) {
              const i = (y * w + x) * 4;
              const diff =
                (Math.abs(frame[i] - prev[i]) +
                  Math.abs(frame[i + 1] - prev[i + 1]) +
                  Math.abs(frame[i + 2] - prev[i + 2])) /
                3;
              if (diff > sensitivity) {
                total += 1;
                if (x < w / 3) left += 1;
                else if (x < (w * 2) / 3) center += 1;
                else right += 1;
              }
            }
          }
          const maxSamples = (w / 2) * (h / 2);
          const pct = Math.min(100, Math.round((total / maxSamples) * 100));
          setMotionLevel(pct);

          if (pct >= 12) {
            const zone =
              left > center && left > right
                ? "on your left"
                : right > center && right > left
                  ? "on your right"
                  : "ahead of you";
            setDirection(`Movement ${zone}`);
            const now = Date.now();
            if (now - lastAlertRef.current > 4500) {
              lastAlertRef.current = now;
              const msg = `Movement detected ${zone}.`;
              setAlertText(msg);
              speakText(msg, { lang: language, rate: speechRate });
            }
          } else {
            setDirection("Calm / Minimal motion");
          }
        }
        prevFrameRef.current = new Uint8ClampedArray(frame);
        rafRef.current = window.requestAnimationFrame(analyze);
      };
      rafRef.current = window.requestAnimationFrame(analyze);
    } catch {
      setError("Camera permission was denied. Please allow camera access in browser settings.");
    }
  }

  return (
    <div className="card space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">100% On-device processing</p>
          <h2 className="text-2xl font-bold text-navy-900">Directional Motion Monitor</h2>
        </div>
        <span className={`status ${active ? "border-brand-600 bg-brand-50 text-brand-800" : "border-line bg-canvas text-muted"}`}>
          {active ? `${direction} (${motionLevel}%)` : "Inactive"}
        </span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-navy-900">
        <video ref={videoRef} playsInline muted className="aspect-video w-full object-cover" aria-label="Local motion camera preview" />
        <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
      </div>

      <div className="flex flex-wrap items-center gap-4">
        {!active ? (
          <button type="button" onClick={() => void start()} className="button-primary">
            <Activity size={20} aria-hidden="true" />
            Start Motion Awareness
          </button>
        ) : (
          <button type="button" onClick={stop} className="button bg-danger-700 text-white hover:bg-danger-900">
            <Square size={18} aria-hidden="true" />
            Stop Monitoring
          </button>
        )}
        <label className="flex items-center gap-3 text-sm font-bold text-navy-900">
          <span>Threshold: {sensitivity}</span>
          <input
            type="range"
            min="15"
            max="55"
            value={sensitivity}
            onChange={(e) => setSensitivity(Number(e.target.value))}
            className="accent-brand-700"
          />
        </label>
      </div>

      <p role="status" aria-live="polite" className="rounded-xl bg-brand-50 p-4 font-semibold text-brand-900">
        {alertText}
      </p>

      {error && (
        <p role="alert" className="rounded-xl border border-danger-700 bg-danger-50 p-4 font-semibold text-danger-900">
          {error}
        </p>
      )}

      <p className="rounded-xl border border-amber-800/30 bg-amber-100 p-4 text-sm font-semibold text-amber-800">
        Assistive awareness only: local motion detection is not guaranteed obstacle avoidance or collision prevention. Always use primary mobility aids (e.g., white cane or guide dog).
      </p>
    </div>
  );
}
