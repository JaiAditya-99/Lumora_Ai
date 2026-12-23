"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { HeartHandshake, Mic, ShieldAlert, Sparkles, Trash2, Volume2 } from "lucide-react";
import { useVoice } from "@/components/voice/voice-provider";
import { speakText } from "@/lib/voice/speech";

const JOURNAL_KEY = "lumora.support.journal";

const AFFIRMATIONS = [
  "You are capable of taking things one calm step at a time.",
  "Your feelings are valid, and it is okay to ask for support.",
  "Small progress still counts as meaningful progress today.",
  "You deserve patience, kindness, and steady encouragement.",
];

const MOODS = ["Calm", "Happy", "Tired", "Stressed", "Lonely", "Overwhelmed"] as const;

type JournalEntry = {
  id: string;
  mood: string;
  note: string;
  date: string;
};

export function EmotionalSupportPanel() {
  const {
    companionMode,
    setCompanionMode,
    startBreathingExercise,
    submitCommand,
    language,
    speechRate,
  } = useVoice();

  const [mood, setMood] = useState<string>("Calm");
  const [note, setNote] = useState("");
  const [consentStore, setConsentStore] = useState(false);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [affirmationIdx, setAffirmationIdx] = useState(0);
  const [status, setStatus] = useState("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(JOURNAL_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as JournalEntry[];
        if (Array.isArray(parsed)) setEntries(parsed);
      }
    } catch {
      // Safe ignore.
    }
  }, []);

  function saveEntry(event: React.FormEvent) {
    event.preventDefault();
    if (!consentStore) {
      setStatus("Please confirm consent before saving a private journal note on this device.");
      return;
    }
    if (!note.trim()) {
      setStatus("Write or dictate a short note first.");
      return;
    }
    const next: JournalEntry[] = [
      {
        id: `${Date.now()}`,
        mood,
        note: note.trim(),
        date: new Date().toLocaleString(),
      },
      ...entries,
    ];
    setEntries(next);
    setNote("");
    try {
      window.localStorage.setItem(JOURNAL_KEY, JSON.stringify(next));
      setStatus("Private entry saved locally on your device only.");
      speakText("Your private journal note has been saved on this device.", {
        lang: language,
        rate: speechRate,
      });
    } catch {
      setStatus("Could not save to local storage.");
    }
  }

  function deleteAllEntries() {
    setEntries([]);
    try {
      window.localStorage.removeItem(JOURNAL_KEY);
    } catch {
      // Safe ignore.
    }
    setStatus("All local journal entries were deleted.");
    speakText("All journal entries have been deleted.", { lang: language, rate: speechRate });
  }

  const affirmation = AFFIRMATIONS[affirmationIdx];

  return (
    <div className="space-y-6">
      {/* Main Companion Controls */}
      <section className="card space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700">
              <HeartHandshake size={28} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-2xl font-bold text-navy-900">Your Calm AI Companion</h2>
              <p className="mt-1 max-w-2xl text-base leading-7 text-muted">
                Talk warmly without judgment whenever you feel lonely, stressed, tired, or need
                encouragement. Your private conversations are not shared with guardians.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCompanionMode(!companionMode)}
            aria-pressed={companionMode}
            className={companionMode ? "button-primary" : "button-secondary"}
          >
            {companionMode ? "Companion Mode: On" : "Enable Companion Mode"}
          </button>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void submitCommand("I need emotional support right now.")}
            className="button-primary"
          >
            <Mic size={18} aria-hidden="true" />
            Start Supportive Chat
          </button>
          <button type="button" onClick={startBreathingExercise} className="button-secondary">
            <Sparkles size={18} aria-hidden="true" />
            Guided Breathing (4-4-6)
          </button>
          <button
            type="button"
            onClick={() => {
              const next = (affirmationIdx + 1) % AFFIRMATIONS.length;
              setAffirmationIdx(next);
              speakText(AFFIRMATIONS[next], { lang: language, rate: speechRate });
            }}
            className="button-secondary"
          >
            <Volume2 size={18} aria-hidden="true" />
            Daily Affirmation
          </button>
        </div>

        <blockquote className="rounded-2xl border border-brand-200 bg-brand-50 p-5 text-lg font-bold text-brand-900">
          “{affirmation}”
        </blockquote>
      </section>

      {/* Crisis & Boundaries Notice */}
      <section className="card border-amber-800/40 bg-amber-100" aria-labelledby="support-safety-heading">
        <div className="flex items-start gap-3">
          <ShieldAlert size={24} className="mt-0.5 shrink-0 text-amber-800" aria-hidden="true" />
          <div className="text-amber-800">
            <h2 id="support-safety-heading" className="text-lg font-bold">
              Important care boundary
            </h2>
            <p className="mt-1 text-sm font-semibold leading-6">
              Lumora is an AI companion—not a therapist, doctor, or emergency service. It does not
              diagnose conditions. If you are in crisis or feel unsafe, please reach out immediately
              to a trusted person, local crisis helpline, or{" "}
              <Link href="/emergency" className="underline">
                Emergency Assistance
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      {/* Consent-Based Private Voice Journal */}
      <section className="card" aria-labelledby="journal-heading">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="journal-heading" className="text-xl font-bold text-navy-900">
            Daily Check-in &amp; Private Journal (Device-Only)
          </h2>
          {entries.length > 0 && (
            <button
              type="button"
              onClick={deleteAllEntries}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-danger-700 bg-danger-50 px-3 text-sm font-bold text-danger-900"
            >
              <Trash2 size={15} aria-hidden="true" />
              Delete all entries
            </button>
          )}
        </div>

        <form onSubmit={saveEntry} className="mt-5 space-y-4">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="How are you feeling?">
            {MOODS.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mood === m}
                onClick={() => setMood(m)}
                className={`button min-h-10 px-4 py-2 text-sm ${
                  mood === m ? "bg-brand-700 text-white" : "border border-line bg-canvas text-navy-900"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <label className="block">
            <span className="label">How has your day been?</span>
            <textarea
              className="field min-h-24"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Write or dictate a private reflection…"
            />
          </label>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-navy-900">
            <input
              type="checkbox"
              checked={consentStore}
              onChange={(e) => setConsentStore(e.target.checked)}
              className="h-5 w-5 accent-brand-700"
            />
            <span>I consent to storing this private note only in my browser on this device.</span>
          </label>

          <button type="submit" className="button-primary">
            Save Private Check-in
          </button>
          {status && (
            <p role="status" className="text-sm font-bold text-brand-800">
              {status}
            </p>
          )}
        </form>

        {entries.length > 0 && (
          <ul className="mt-6 space-y-3 border-t border-line pt-5">
            {entries.map((entry) => (
              <li key={entry.id} className="rounded-xl border border-line bg-canvas p-4">
                <p className="text-xs font-bold text-brand-700">
                  {entry.mood} · {entry.date}
                </p>
                <p className="mt-1 text-base leading-6 text-navy-900">{entry.note}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
