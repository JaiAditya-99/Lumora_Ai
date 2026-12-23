"use client";

import { useEffect, useState } from "react";
import { Contrast, HeartHandshake, Moon, Sun, Type, Volume2 } from "lucide-react";
import { useVoice } from "@/components/voice/voice-provider";

const DARK_KEY = "lumora.a11y.darkMode";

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
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(DARK_KEY) === "true") {
        setDarkMode(true);
        document.documentElement.classList.add("dark");
      }
    } catch {
      // Safe ignore.
    }
  }, []);

  function toggleDarkMode() {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      window.localStorage.setItem(DARK_KEY, String(next));
    } catch {
      // Safe ignore.
    }
  }

  function cycleTextScale() {
    const next = textScale === "normal" ? "large" : textScale === "large" ? "xlarge" : "normal";
    setTextScale(next);
  }

  return (
    <div
      role="region"
      aria-label="Accessibility quick controls"
      className="border-b border-line bg-canvas/90 py-1.5"
    >
      <div className="container-page flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
        <span className="font-bold text-navy-900">Quick Access:</span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => readCurrentPage()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1 font-bold text-navy-900 hover:border-brand-600 hover:bg-brand-50"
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
                : "border-line bg-white text-navy-900 hover:border-brand-600 hover:bg-brand-50"
            }`}
          >
            <HeartHandshake size={15} aria-hidden="true" />
            {companionMode ? "Support AI: On" : "Support AI"}
          </button>
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-pressed={darkMode}
            aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1 font-bold text-navy-900 hover:border-brand-600 hover:bg-brand-50"
          >
            {darkMode ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
            {darkMode ? "Light" : "Dark"}
          </button>
          <button
            type="button"
            onClick={cycleTextScale}
            aria-label={`Change text size. Current size: ${textScale}`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1 font-bold text-navy-900 hover:border-brand-600 hover:bg-brand-50"
          >
            <Type size={15} aria-hidden="true" />
            {textScale === "normal" ? "A" : textScale === "large" ? "A+" : "A++"}
          </button>
          <button
            type="button"
            onClick={() => setHighContrast(!highContrast)}
            aria-pressed={highContrast}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1 font-bold ${
              highContrast
                ? "border-brand-600 bg-navy-900 text-white"
                : "border-line bg-white text-navy-900 hover:border-brand-600 hover:bg-brand-50"
            }`}
          >
            <Contrast size={15} aria-hidden="true" />
            Contrast
          </button>
        </div>
      </div>
    </div>
  );
}
