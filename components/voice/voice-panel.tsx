"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpenText,
  Camera,
  ExternalLink,
  Globe,
  HeartHandshake,
  HelpCircle,
  LoaderCircle,
  MapPin,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
} from "lucide-react";
import { TOOL_LABELS } from "@/lib/voice/tools";
import { VOICE_LANGUAGES, type VoiceLanguage, type VoiceState } from "@/lib/voice/types";
import { AudioWaveform } from "./audio-waveform";
import { useVoice } from "./voice-provider";

const STATE_CONFIG: Record<VoiceState, { label: string; badgeClass: string }> = {
  idle: { label: "Idle · Ready", badgeClass: "border-brand-100 bg-brand-50 text-brand-800" },
  listening: { label: "Listening", badgeClass: "border-brand-600 bg-brand-50 text-brand-900" },
  processing: { label: "Processing", badgeClass: "border-amber-800 bg-amber-100 text-amber-800" },
  executing: { label: "Executing", badgeClass: "border-amber-800 bg-amber-100 text-amber-800" },
  speaking: { label: "Speaking", badgeClass: "border-navy-800 bg-slate-100 text-navy-900" },
  interrupted: { label: "Interrupted", badgeClass: "border-danger-700 bg-danger-50 text-danger-900" },
  awaiting_confirmation: { label: "Confirmation Needed", badgeClass: "border-danger-700 bg-danger-50 text-danger-900" },
  awaiting_image: { label: "Waiting for Camera", badgeClass: "border-brand-600 bg-brand-50 text-brand-900" },
  error: { label: "Error", badgeClass: "border-danger-700 bg-danger-50 text-danger-900" },
};

const QUICK_PROMPTS = [
  "What is in front of me?",
  "Read this document.",
  "Identify the currency note.",
  "Identify this medicine.",
  "Where am I currently?",
  "What is today's date?",
  "Take me to the nearest hospital.",
  "Open object detection.",
];

export function VoicePanel() {
  const {
    state,
    statusMessage,
    interimTranscript,
    messages,
    lastAssistantText,
    language,
    speechRate,
    handsFree,
    wakeWordEnabled,
    wakeWordActive,
    companionMode,
    isOnline,
    recognitionSupported,
    remainingTextAvailable,
    pendingAction,
    toggleListening,
    interrupt,
    stopSpeakingNow,
    repeatLastResponse,
    readRemainingText,
    submitCommand,
    setLanguage,
    setSpeechRate,
    setHandsFree,
    setWakeWordEnabled,
    setCompanionMode,
    readCurrentPage,
    startBreathingExercise,
    confirmPendingAction,
    cancelPendingAction,
    clearConversation,
    openCameraForTask,
  } = useVoice();

  const [typedCommand, setTypedCommand] = useState("");
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, interimTranscript]);

  async function handleTextSubmit(event: React.FormEvent) {
    event.preventDefault();
    const text = typedCommand.trim();
    if (!text) return;
    setTypedCommand("");
    await submitCommand(text);
  }

  const badge = STATE_CONFIG[state];
  const isListening = state === "listening";
  const isBusy = state === "processing" || state === "executing";
  const isSpeaking = state === "speaking";

  return (
    <div className="space-y-6">
      {!isOnline && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-amber-800 bg-amber-100 p-4 font-semibold text-amber-800"
        >
          <WifiOff size={20} className="shrink-0" aria-hidden="true" />
          <span>
            You are offline. Essential commands (navigation, go back, repeat, date &amp; time, speech speed) still work.
          </span>
        </div>
      )}

      {pendingAction?.type === "emergency" && (
        <section
          role="alertdialog"
          aria-labelledby="voice-emergency-confirm-heading"
          className="rounded-2xl border-2 border-danger-700 bg-danger-50 p-6"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert size={24} className="mt-0.5 shrink-0 text-danger-700" aria-hidden="true" />
            <div>
              <h2 id="voice-emergency-confirm-heading" className="text-xl font-bold text-danger-900">
                Confirm Emergency Request
              </h2>
              <p className="mt-2 leading-7 text-danger-900">
                Do you want to start an emergency alert request to your trusted guardian? Say{" "}
                <strong>&ldquo;yes&rdquo;</strong> to confirm or <strong>&ldquo;no&rdquo;</strong> to cancel.
                Note: emergency delivery depends on verified backend setup.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void confirmPendingAction()}
                  className="button bg-danger-700 text-white hover:bg-danger-900"
                >
                  Confirm &amp; Check Emergency
                </button>
                <button
                  type="button"
                  onClick={cancelPendingAction}
                  className="button-secondary"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Primary Control Center */}
      <section className="card text-center" aria-labelledby="voice-control-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="voice-control-heading" className="text-xl font-bold text-navy-900">
            Lumora Voice Assistant
          </h2>
          <span className={`status ${badge.badgeClass}`}>
            {isBusy && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
            <span>{badge.label}</span>
          </span>
        </div>

        {/* Prominent Microphone Control */}
        <div className="mt-8 flex flex-col items-center">
          <button
            type="button"
            onClick={toggleListening}
            aria-pressed={isListening}
            aria-label={isListening ? "Stop listening" : "Start listening to your voice command (Alt+M)"}
            className={`relative grid h-36 w-36 place-items-center rounded-full border-8 text-white shadow-soft transition-transform focus-visible:scale-105 ${
              isListening
                ? "border-brand-100 bg-danger-700 hover:bg-danger-900"
                : isBusy
                  ? "border-amber-100 bg-navy-800 hover:bg-navy-900"
                  : "border-brand-50 bg-brand-700 hover:bg-brand-800"
            }`}
          >
            {isListening ? (
              <MicOff size={44} aria-hidden="true" />
            ) : isBusy ? (
              <LoaderCircle size={44} className="animate-spin" aria-hidden="true" />
            ) : (
              <Mic size={44} aria-hidden="true" />
            )}
          </button>

          <p className="mt-4 text-base font-bold text-navy-900">
            {isListening
              ? "Listening… release Spacebar or tap to process"
              : isSpeaking
                ? "Speaking… press Spacebar or Escape to interrupt"
                : isBusy
                  ? "Processing… press Spacebar or Escape to cancel"
                  : "Hold Spacebar to speak, or tap microphone (Alt+M)"}
          </p>

          <div className="mt-4 w-full max-w-md rounded-xl bg-canvas px-4 py-2">
            <AudioWaveform active={isListening || isSpeaking} state={state} />
          </div>

          <p role="status" aria-live="polite" className="mt-4 max-w-xl text-sm leading-6 text-muted">
            {interimTranscript ? `Hearing: “${interimTranscript}”` : statusMessage}
          </p>
        </div>

        {/* Core Playback & Accessibility Controls */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={isBusy ? interrupt : stopSpeakingNow}
            disabled={!isSpeaking && !isBusy}
            className="button-secondary disabled:opacity-50"
          >
            <VolumeX size={18} aria-hidden="true" />
            {isBusy ? "Cancel request" : "Stop speaking"}
          </button>
          <button
            type="button"
            onClick={repeatLastResponse}
            disabled={!lastAssistantText}
            className="button-secondary disabled:opacity-50"
          >
            <RotateCcw size={18} aria-hidden="true" />
            Repeat response
          </button>
          {remainingTextAvailable && (
            <button type="button" onClick={readRemainingText} className="button-primary">
              <Volume2 size={18} aria-hidden="true" />
              Read remaining text
            </button>
          )}
        </div>

        {/* Settings Bar */}
        <div className="mt-8 grid gap-4 border-t border-line pt-6 text-left sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="voice-language" className="flex items-center gap-2 text-sm font-bold text-navy-900">
              <Globe size={16} aria-hidden="true" />
              Language
            </label>
            <select
              id="voice-language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as VoiceLanguage)}
              className="field mt-1.5 py-2.5 text-sm"
            >
              {VOICE_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label} ({lang.nativeLabel})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="voice-rate" className="flex items-center justify-between text-sm font-bold text-navy-900">
              <span>Speech speed</span>
              <span className="text-brand-700">{speechRate.toFixed(1)}×</span>
            </label>
            <input
              id="voice-rate"
              type="range"
              min="0.6"
              max="1.8"
              step="0.1"
              value={speechRate}
              onChange={(e) => setSpeechRate(Number(e.target.value))}
              className="mt-3 w-full accent-brand-700"
            />
          </div>

          <div className="flex items-end">
            <label className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg border border-line bg-canvas px-4 py-2 text-sm font-bold text-navy-900">
              <input
                type="checkbox"
                checked={handsFree}
                onChange={(e) => setHandsFree(e.target.checked)}
                className="h-5 w-5 accent-brand-700"
              />
              <span>Hands-free conversation</span>
            </label>
          </div>

          <div className="flex items-end">
            <label className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg border border-line bg-canvas px-4 py-2 text-sm font-bold text-navy-900">
              <input
                type="checkbox"
                checked={wakeWordEnabled}
                onChange={(e) => setWakeWordEnabled(e.target.checked)}
                className="h-5 w-5 accent-brand-700"
              />
              <span>
                “Hey Lumora” wake word
                {wakeWordEnabled && (
                  <span className="block text-xs font-semibold text-brand-700">
                    {wakeWordActive ? "Listening for “Hey Lumora”" : "Paused while busy"}
                  </span>
                )}
              </span>
            </label>
          </div>
        </div>

        {!recognitionSupported && (
          <div role="note" className="mt-5 flex items-start gap-2 rounded-lg bg-amber-100 p-4 text-left text-sm font-semibold text-amber-800">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              Voice input is not supported in this browser. Type your natural-language requests below and Lumora will still respond with spoken audio.
            </span>
          </div>
        )}
      </section>

      {/* Direct Tool Triggers */}
      <section className="card" aria-labelledby="voice-quick-tools-heading">
        <h2 id="voice-quick-tools-heading" className="text-lg font-bold text-navy-900">
          Quick voice actions
        </h2>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openCameraForTask("object-recognition")}
            className="button-secondary text-sm"
          >
            <Camera size={16} aria-hidden="true" />
            Scan objects
          </button>
          <button
            type="button"
            onClick={() => openCameraForTask("ocr")}
            className="button-secondary text-sm"
          >
            <BookOpenText size={16} aria-hidden="true" />
            Read text
          </button>
          <button
            type="button"
            onClick={() => void submitCommand("Where am I currently?")}
            className="button-secondary text-sm"
          >
            <MapPin size={16} aria-hidden="true" />
            My location
          </button>
          <button
            type="button"
            onClick={() => setCompanionMode(!companionMode)}
            aria-pressed={companionMode}
            className={`button text-sm ${
              companionMode
                ? "bg-brand-700 text-white hover:bg-brand-800"
                : "border-2 border-navy-900 bg-white text-navy-900 hover:bg-slate-100"
            }`}
          >
            <HeartHandshake size={16} aria-hidden="true" />
            {companionMode ? "Emotional Support: On" : "Emotional Support AI"}
          </button>
          <button
            type="button"
            onClick={startBreathingExercise}
            className="button-secondary text-sm"
          >
            <Sparkles size={16} aria-hidden="true" />
            Breathing exercise
          </button>
          <button
            type="button"
            onClick={readCurrentPage}
            className="button-secondary text-sm"
          >
            <Volume2 size={16} aria-hidden="true" />
            Read this page
          </button>
          <button
            type="button"
            onClick={() => void submitCommand("What can you do?")}
            className="button-secondary text-sm"
          >
            <HelpCircle size={16} aria-hidden="true" />
            List all commands
          </button>
        </div>

        <p className="mt-5 text-sm font-semibold text-muted">Try asking:</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => void submitCommand(prompt)}
              className="rounded-full border border-line bg-canvas px-3.5 py-2 text-sm font-semibold text-navy-900 hover:border-brand-700 hover:bg-brand-50"
            >
              “{prompt}”
            </button>
          ))}
        </div>
      </section>

      {/* Conversation Transcript & Text Fallback */}
      <section className="card" aria-labelledby="voice-transcript-heading">
        <div className="flex items-center justify-between gap-4">
          <h2 id="voice-transcript-heading" className="text-lg font-bold text-navy-900">
            Conversation transcript
          </h2>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={clearConversation}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-bold text-muted hover:bg-slate-50"
            >
              <Trash2 size={15} aria-hidden="true" />
              Clear
            </button>
          )}
        </div>

        <div
          role="log"
          aria-live="polite"
          className="mt-4 max-h-96 space-y-3 overflow-y-auto rounded-xl border border-line bg-canvas p-4"
        >
          {messages.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">
              No conversation yet. Tap the microphone or type a request below to begin.
            </p>
          ) : (
            messages.map((msg) => (
              <article
                key={msg.id}
                className={`rounded-xl p-4 ${
                  msg.role === "user"
                    ? "ml-auto max-w-[85%] bg-navy-900 text-white"
                    : msg.status === "error"
                      ? "mr-auto max-w-[90%] border border-danger-700 bg-danger-50 text-danger-900"
                      : msg.status === "warning"
                        ? "mr-auto max-w-[90%] border border-amber-800 bg-amber-100 text-amber-800"
                        : "mr-auto max-w-[90%] border border-line bg-white text-ink"
                }`}
              >
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs font-bold opacity-80">
                  <span>{msg.role === "user" ? "You" : "Lumora Voice"}</span>
                  <span>· {msg.timestamp}</span>
                  {msg.toolName && (
                    <span className="rounded-full bg-brand-50 px-2 py-0.5 text-brand-800">
                      {TOOL_LABELS[msg.toolName]}
                    </span>
                  )}
                </div>
                <p className="leading-6">{msg.text}</p>
                {msg.actionUrl && msg.actionLabel && (
                  msg.actionUrl.startsWith("http") ? (
                    <a
                      href={msg.actionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand-700 px-4 py-2 text-sm font-bold text-white hover:bg-brand-800"
                    >
                      {msg.actionLabel}
                      <ExternalLink size={15} aria-hidden="true" />
                    </a>
                  ) : (
                    <Link
                      href={msg.actionUrl}
                      className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand-700 px-4 py-2 text-sm font-bold text-white hover:bg-brand-800"
                    >
                      {msg.actionLabel}
                    </Link>
                  )
                )}
              </article>
            ))
          )}
          <div ref={transcriptEndRef} />
        </div>

        <form onSubmit={handleTextSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <label htmlFor="voice-text-command" className="sr-only">
            Type a command for Lumora Voice
          </label>
          <input
            id="voice-text-command"
            type="text"
            value={typedCommand}
            onChange={(e) => setTypedCommand(e.target.value)}
            placeholder="Or type a command, e.g. 'Where am I?' or 'Open object detection'"
            className="field mt-0 flex-1"
          />
          <button type="submit" disabled={!typedCommand.trim() || isBusy} className="button-primary shrink-0 disabled:opacity-50">
            <Send size={18} aria-hidden="true" />
            Send
          </button>
        </form>
      </section>
    </div>
  );
}
