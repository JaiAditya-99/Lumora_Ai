import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  BookOpenText,
  Download,
  Keyboard,
  MapPin,
  Mic,
  Pill,
  ScanSearch,
  ShieldCheck,
  Siren,
  Volume2,
} from "lucide-react";

const primaryActions = [
  {
    href: "/voice",
    title: "Talk to Lumora",
    subtitle: "Full voice assistant. Ask anything naturally.",
    sayHint: "Say: “What is in front of me?”",
    icon: Mic,
    accent: "bg-brand-700 text-white border-brand-700 hover:bg-brand-800 hover:border-brand-800",
    mutedText: "text-brand-50",
    iconWrap: "bg-white/15 text-white",
  },
  {
    href: "/assist/object-recognition",
    title: "Object Detection",
    subtitle: "Describe objects and surroundings from camera.",
    sayHint: "Say: “Open object detection”",
    icon: ScanSearch,
    accent: "",
    mutedText: "text-muted",
    iconWrap: "bg-brand-50 text-brand-700",
  },
  {
    href: "/assist/ocr",
    title: "Read Text (OCR)",
    subtitle: "Scan printed documents, signs, and labels aloud.",
    sayHint: "Say: “Read this document”",
    icon: BookOpenText,
    accent: "",
    mutedText: "text-muted",
    iconWrap: "bg-brand-50 text-brand-700",
  },
  {
    href: "/assist/currency",
    title: "Currency Recognition",
    subtitle: "Identify Indian banknotes and hear the value.",
    sayHint: "Say: “Identify the currency note”",
    icon: Banknote,
    accent: "",
    mutedText: "text-muted",
    iconWrap: "bg-brand-50 text-brand-700",
  },
  {
    href: "/assist/medicine",
    title: "Medicine Reader",
    subtitle: "Read packaging text only. No dosage advice.",
    sayHint: "Say: “Identify this medicine”",
    icon: Pill,
    accent: "",
    mutedText: "text-muted",
    iconWrap: "bg-brand-50 text-brand-700",
  },
  {
    href: "/location",
    title: "Where Am I?",
    subtitle: "Get your current location and walking directions.",
    sayHint: "Say: “Where am I currently?”",
    icon: MapPin,
    accent: "",
    mutedText: "text-muted",
    iconWrap: "bg-brand-50 text-brand-700",
  },
  {
    href: "/emergency",
    title: "Emergency SOS",
    subtitle: "Start a confirmed emergency request to a guardian.",
    sayHint: "Say: “Send an emergency alert”",
    icon: Siren,
    accent: "border-danger-700 bg-danger-50 hover:bg-danger-50 hover:border-danger-900",
    mutedText: "text-danger-900",
    iconWrap: "bg-danger-700 text-white",
    titleClass: "text-danger-900",
  },
  {
    href: "/download",
    title: "Install Mobile App",
    subtitle: "Add Lumora AI to your Android or iPhone home screen.",
    sayHint: "Full-screen PWA · TalkBack & VoiceOver ready",
    icon: Download,
    accent: "",
    mutedText: "text-muted",
    iconWrap: "bg-navy-900 text-white",
  },
];

export default function Home() {
  return (
    <>
      {/* Voice-First Accessible Hero */}
      <section className="border-b-2 border-line bg-white py-12 sm:py-16">
        <div className="container-page">
          <div className="max-w-3xl">
            <p className="eyebrow">Voice-first accessibility platform</p>
            <h1 className="display">
              See the world. <span className="text-brand-700">Hear the possibilities.</span>
            </h1>
            <p className="lede">
              Lumora AI is built for blind and visually impaired people. Use your voice or large,
              high-contrast controls to understand your surroundings, read text, identify currency
              and medicine labels, navigate, and stay safe.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link href="/voice" className="button-primary min-h-14 px-8 text-lg">
                <Mic size={22} aria-hidden="true" />
                Start Lumora Voice
              </Link>
              <Link href="/download" className="button-secondary min-h-14 px-7 text-lg">
                <Download size={22} aria-hidden="true" />
                Install Mobile App
              </Link>
            </div>
          </div>

          {/* Instant Spoken/Keyboard Shortcut Banner */}
          <div
            role="region"
            aria-label="Voice control shortcut instructions"
            className="mt-8 flex flex-col gap-3 rounded-2xl border-2 border-brand-100 bg-brand-50 p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <Volume2 className="mt-0.5 h-6 w-6 shrink-0 text-brand-700" aria-hidden="true" />
              <p className="text-base font-bold text-brand-900">
                Say <strong className="text-navy-900">&ldquo;Hey Lumora&rdquo;</strong> (when wake word is enabled) or hold <kbd className="rounded-md border border-brand-700 bg-white px-2 py-0.5 text-sm font-bold text-navy-900">Spacebar</kbd> anywhere to speak, release to send. Press{" "}
                <kbd className="rounded-md border border-brand-700 bg-white px-2 py-0.5 text-sm font-bold text-navy-900">Escape</kbd> to stop speaking.
              </p>
            </div>
            <Link
              href="/accessibility"
              className="shrink-0 font-bold text-brand-800 underline underline-offset-4 hover:text-navy-900"
            >
              Accessibility guide →
            </Link>
          </div>
        </div>
      </section>

      {/* Primary Large-Target Action Launcher */}
      <section className="section bg-canvas" aria-labelledby="quick-actions-heading">
        <div className="container-page">
          <div className="max-w-2xl">
            <p className="eyebrow">All tools in one place</p>
            <h2 id="quick-actions-heading" className="title">
              Choose a task by tap, keyboard, or voice.
            </h2>
          </div>

          <nav aria-label="Primary Lumora tools" className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {primaryActions.map((item) => {
              const Icon = item.icon;
              const isDark = item.href === "/voice";
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`action-tile group ${item.accent}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className={`grid h-14 w-14 place-items-center rounded-xl ${item.iconWrap}`}>
                      <Icon size={28} aria-hidden="true" />
                    </span>
                    <ArrowRight
                      size={22}
                      aria-hidden="true"
                      className={`mt-1 transition-transform group-hover:translate-x-1 ${
                        isDark ? "text-white" : "text-brand-700"
                      }`}
                    />
                  </div>
                  <div className="mt-5">
                    <h3
                      className={`text-xl font-bold ${
                        item.titleClass ?? (isDark ? "text-white" : "text-navy-900")
                      }`}
                    >
                      {item.title}
                    </h3>
                    <p className={`mt-1.5 text-base leading-6 ${item.mutedText}`}>
                      {item.subtitle}
                    </p>
                    <p
                      className={`mt-3 text-sm font-bold ${
                        isDark ? "text-brand-100" : "text-brand-700"
                      }`}
                    >
                      {item.sayHint}
                    </p>
                  </div>
                </Link>
              );
            })}
          </nav>
        </div>
      </section>

      {/* Keyboard & Screen-Reader Reference */}
      <section className="section bg-navy-900 text-white" aria-labelledby="shortcuts-heading">
        <div className="container-page grid gap-8 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-100">
              Hands-free &amp; keyboard friendly
            </p>
            <h2 id="shortcuts-heading" className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Operate Lumora without looking at the screen.
            </h2>
            <p className="mt-4 text-lg leading-8 text-slate-200">
              Every page supports screen readers (TalkBack, VoiceOver, NVDA), high-contrast focus
              outlines, and direct voice commands.
            </p>
          </div>
          <dl className="grid gap-4 sm:grid-cols-2">
            {[
              ["Hold Spacebar", "Activate microphone and speak a command, then release to send."],
              ["Press Escape", "Immediately stop speaking or cancel an active request."],
              ["Alt + M", "Toggle voice listening on or off without holding a key."],
              ["Tab / Shift + Tab", "Jump cleanly between large, clearly labeled controls."],
            ].map(([key, desc]) => (
              <div key={key} className="rounded-2xl border border-white/25 bg-navy-800 p-5">
                <dt className="flex items-center gap-2 text-lg font-bold text-white">
                  <Keyboard size={20} className="text-brand-100" aria-hidden="true" />
                  {key}
                </dt>
                <dd className="mt-2 text-base leading-6 text-slate-200">{desc}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Guardian & Trust */}
      <section className="section bg-white" aria-labelledby="guardian-heading">
        <div className="container-page grid gap-8 md:grid-cols-2">
          <div className="card">
            <ShieldCheck className="h-10 w-10 text-brand-700" aria-hidden="true" />
            <h2 id="guardian-heading" className="mt-4 text-2xl font-bold text-navy-900">
              Trusted Guardian Connection
            </h2>
            <p className="mt-3 text-base leading-7 text-muted">
              Connect a trusted guardian with explicit consent controls. You decide what they can
              access and can revoke access anytime.
            </p>
            <Link href="/guardian-dashboard" className="button-secondary mt-6">
              Open Guardian Dashboard
            </Link>
          </div>

          <div className="card bg-brand-50">
            <Download className="h-10 w-10 text-brand-700" aria-hidden="true" />
            <h2 className="mt-4 text-2xl font-bold text-navy-900">
              Installable on Android &amp; iOS
            </h2>
            <p className="mt-3 text-base leading-7 text-brand-900">
              Add Lumora AI to your phone home screen for one-tap access, offline shell launch, and
              built-in shortcuts to Voice, Object Detection, OCR, and SOS.
            </p>
            <Link href="/download" className="button-primary mt-6">
              Get the Mobile App
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
