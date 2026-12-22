"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mic, MicOff, RotateCcw, VolumeX } from "lucide-react";
import { useVoice } from "./voice-provider";

const STATE_LABELS: Record<string, string> = {
  idle: "Ready · Hold Space",
  listening: "Listening…",
  processing: "Thinking…",
  executing: "Running…",
  speaking: "Speaking",
  interrupted: "Stopped",
  awaiting_confirmation: "Confirm",
  awaiting_image: "Camera open",
  error: "Error",
};

export function VoiceDock() {
  const pathname = usePathname();
  const {
    state,
    statusMessage,
    wakeWordEnabled,
    wakeWordActive,
    toggleListening,
    stopSpeakingNow,
    repeatLastResponse,
    lastAssistantText,
  } = useVoice();

  // The full console lives on /voice, so keep that view uncluttered.
  if (pathname === "/voice") return null;

  const isListening = state === "listening";
  const isSpeaking = state === "speaking";

  return (
    <aside
      aria-label="Lumora Voice quick controller"
      className="fixed bottom-4 right-4 z-[80] flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full border border-line bg-white/95 p-2 shadow-soft backdrop-blur"
    >
      <button
        type="button"
        onClick={toggleListening}
        aria-label={isListening ? "Stop Lumora Voice listening" : "Activate Lumora Voice microphone (Hold Spacebar or press Alt+M)"}
        aria-pressed={isListening}
        className={`grid h-12 w-12 shrink-0 place-items-center rounded-full text-white transition-colors ${
          isListening
            ? "bg-danger-700 hover:bg-danger-900"
            : "bg-brand-700 hover:bg-brand-800"
        }`}
      >
        {isListening ? <MicOff size={20} aria-hidden="true" /> : <Mic size={20} aria-hidden="true" />}
      </button>

      <Link
        href="/voice"
        className="hidden min-w-0 max-w-44 flex-col px-2 text-left sm:flex"
      >
        <span className="text-xs font-bold uppercase tracking-wider text-brand-700">
          Lumora Voice · {wakeWordEnabled && wakeWordActive && state === "idle" ? "Say “Hey Lumora”" : STATE_LABELS[state] ?? "Ready"}
        </span>
        <span className="truncate text-xs text-muted">{statusMessage}</span>
      </Link>

      {isSpeaking && (
        <button
          type="button"
          onClick={stopSpeakingNow}
          aria-label="Stop speaking"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-navy-900 bg-white text-navy-900 hover:bg-slate-100"
        >
          <VolumeX size={18} aria-hidden="true" />
        </button>
      )}

      {!isSpeaking && lastAssistantText && (
        <button
          type="button"
          onClick={repeatLastResponse}
          aria-label="Repeat last response"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-white text-navy-900 hover:bg-slate-100"
        >
          <RotateCcw size={18} aria-hidden="true" />
        </button>
      )}
    </aside>
  );
}
