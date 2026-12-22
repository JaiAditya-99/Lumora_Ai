"use client";

import { Contrast, HeartHandshake, Type, Volume2 } from "lucide-react";
import { useVoice } from "@/components/voice/voice-provider";

export function AccessibilityBar() {
  const {
    highContrast,
    textScale,
    companionMode,
    setHighContrast,
    setTextScale,
    setCompanionMode,
    readCurrentPage,
  } = useVoice();

  function cycleTextScale() {
    const next = textScale === "normal" ? "large" : textScale === "large" ? "xlarge" : "normal";
    setTextScale(next);
  }

  return (
    <div
      role="region"
      aria-label="Accessibility quick controls"
      className="border-b border-line bg-canvas py-1.5"
    >
      <div className="container-page flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
        <span className="font-bold text-navy-900">Quick Access:</span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => readCurrentPage()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1 font-bold text-navy-900 hover:border-brand-700 hover:bg-brand-50"
          >
            <Volume2 size={15} aria-hidden="true" />
            Read page
          </button>
          <button
            type="button"
            onClick={() => setCompanionMode(!companionMode)}
            aria-pressed={companionMode}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1 font-bold ${
              companionMode
                ? "border-brand-700 bg-brand-700 text-white"
                : "border-line bg-white text-navy-900 hover:border-brand-700 hover:bg-brand-50"
            }`}
          >
            <HeartHandshake size={15} aria-hidden="true" />
            {companionMode ? "Support AI: On" : "Support AI"}
          </button>
          <button
            type="button"
            onClick={cycleTextScale}
            aria-label={`Change text size. Current size: ${textScale}`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1 font-bold text-navy-900 hover:border-brand-700 hover:bg-brand-50"
          >
            <Type size={15} aria-hidden="true" />
            {textScale === "normal" ? "Text: A" : textScale === "large" ? "Text: A+" : "Text: A++"}
          </button>
          <button
            type="button"
            onClick={() => setHighContrast(!highContrast)}
            aria-pressed={highContrast}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1 font-bold ${
              highContrast
                ? "border-brand-700 bg-navy-900 text-white"
                : "border-line bg-white text-navy-900 hover:border-brand-700 hover:bg-brand-50"
            }`}
          >
            <Contrast size={15} aria-hidden="true" />
            {highContrast ? "Contrast: High" : "Contrast"}
          </button>
        </div>
      </div>
    </div>
  );
}
