"use client";

import { useEffect, useRef } from "react";
import type { VoiceState } from "@/lib/voice/types";

const BAR_COUNT = 20;

export function AudioWaveform({
  active,
  state,
}: {
  active: boolean;
  state: VoiceState;
}) {
  const barsRef = useRef<Array<HTMLSpanElement | null>>([]);
  const rafRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const isReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function resetBars() {
      barsRef.current.forEach((bar, index) => {
        if (!bar) return;
        const base = active ? 22 + ((index * 17) % 30) : 14;
        bar.style.height = `${base}%`;
      });
    }

    if (!active || isReducedMotion || state !== "listening") {
      resetBars();
      return;
    }

    let cancelled = false;

    async function startAnalyser() {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        const render = () => {
          if (cancelled) return;
          analyser.getByteFrequencyData(data);
          barsRef.current.forEach((bar, i) => {
            if (!bar) return;
            const bin = Math.min(data.length - 1, Math.floor((i / BAR_COUNT) * data.length));
            const value = data[bin] ?? 0;
            const height = Math.max(14, Math.min(100, Math.round((value / 255) * 100)));
            bar.style.height = `${height}%`;
          });
          rafRef.current = window.requestAnimationFrame(render);
        };
        render();
      } catch {
        // Fallback gently if mic stream is blocked or busy (SpeechRecognition may hold it).
      }
    }

    void startAnalyser();

    return () => {
      cancelled = true;
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      void audioCtxRef.current?.close().catch(() => {});
      audioCtxRef.current = null;
    };
  }, [active, state]);

  const barColor =
    state === "listening"
      ? "bg-brand-600"
      : state === "speaking"
        ? "bg-navy-800"
        : state === "processing" || state === "executing"
          ? "bg-amber-800"
          : state === "interrupted" || state === "awaiting_confirmation" || state === "error"
            ? "bg-danger-600"
            : "bg-slate-300";

  return (
    <div
      aria-hidden="true"
      className="flex h-12 items-center justify-center gap-1"
      role="presentation"
    >
      {Array.from({ length: BAR_COUNT }).map((_, i) => (
        <span
          key={i}
          ref={(el) => {
            barsRef.current[i] = el;
          }}
          style={{
            height: `${state === "speaking" ? 28 + ((i * 19) % 52) : state === "listening" ? 24 + ((i * 13) % 36) : 16}%`,
          }}
          className={`w-1.5 rounded-full transition-[height] duration-150 ${barColor} ${
            state === "speaking" ? "animate-pulse" : ""
          }`}
        />
      ))}
    </div>
  );
}
