import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Banknote,
  BookOpenText,
  Camera,
  Compass,
  Download,
  HeartHandshake,
  Keyboard,
  Languages,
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
    title: "Lumora Voice",
    subtitle: "Your central AI assistant. Control everything naturally.",
    sayHint: "Say: “Hey Lumora” or hold Spacebar",
    icon: Mic,
    featured: true,
  },
  {
    href: "/live-vision",
    title: "Live Camera Vision",
    subtitle: "Hands-free camera streaming for surroundings & scenes.",
    sayHint: "Say: “Open live camera”",
    icon: Camera,
  },
  {
    href: "/assist/object-recognition",
    title: "Object Detection",
    subtitle: "Identify nearby objects and hear clear descriptions.",
    sayHint: "Say: “What is in front of me?”",
    icon: ScanSearch,
  },
  {
    href: "/assist/ocr",
    title: "OCR & Document Reader",
    subtitle: "Read printed text, signs, and labels aloud.",
    sayHint: "Say: “Read this document”",
    icon: BookOpenText,
  },
  {
    href: "/assist/currency",
    title: "Indian Currency",
    subtitle: "Identify banknotes and hear their denomination.",
    sayHint: "Say: “Identify this currency”",
    icon: Banknote,
  },
  {
    href: "/assist/medicine",
    title: "Medicine Reader",
    subtitle: "Read packaging text only. No dosage advice.",
    sayHint: "Say: “Identify this medicine”",
    icon: Pill,
  },
  {
    href: "/translate",
    title: "Live Translation",
    subtitle: "Speech & text translation across 9+ languages.",
    sayHint: "Say: “Open translator”",
    icon: Languages,
  },
  {
    href: "/motion-awareness",
    title: "Motion Awareness",
    subtitle: "On-device directional motion alerts (left / ahead / right).",
    sayHint: "Say: “Open motion awareness”",
    icon: Activity,
  },
  {
    href: "/emotional-support",
    title: "Emotional Support AI",
    subtitle: "Calm, empathetic companion, breathing & private journal.",
    sayHint: "Say: “I need emotional support”",
    icon: HeartHandshake,
  },
  {
    href: "/location",
    title: "Navigation & Location",
    subtitle: "Current location and walking direction handoff.",
    sayHint: "Say: “Where am I currently?”",
    icon: MapPin,
  },
  {
    href: "/web-navigator",
    title: "Website Navigator",
    subtitle: "Search the web and open sites with voice.",
    sayHint: "Say: “Open Google”",
    icon: Compass,
  },
  {
    href: "/emergency",
    title: "Emergency SOS",
    subtitle: "Confirmed emergency request to trusted guardians.",
    sayHint: "Say: “Send an emergency alert”",
    icon: Siren,
    danger: true,
  },
];

export default function Home() {
  return (
    <>
      {/* Lumora Blue Voice-First Hero */}
      <section className="border-b border-line bg-gradient-to-br from-[#F7FBFF] via-white to-[#E6F1FF] py-14 sm:py-18">
        <div className="container-page">
          <div className="grid gap-10 lg:grid-cols-[1.2fr_.8fr] lg:items-center">
            <div>
              <p className="eyebrow">Voice-first AI accessibility ecosystem</p>
              <h1 className="display">
                See the world.{" "}
                <span className="bg-gradient-to-r from-brand-700 to-electric bg-clip-text text-transparent">
                  Hear the possibilities.
                </span>
              </h1>
              <p className="lede">
                Designed for blind and visually impaired individuals to independently understand
                their surroundings, read text, translate languages, navigate, browse websites,
                connect with guardians, and receive calm emotional support.
              </p>

              <div className="mt-8 flex flex-wrap gap-4">
                <Link href="/voice" className="button-primary min-h-14 px-8 text-lg">
                  <Mic size={22} aria-hidden="true" />
                  Start Lumora Voice
                </Link>
                <Link href="/download" className="button-secondary min-h-14 px-7 text-lg">
                  <Download size={22} aria-hidden="true" />
                  Download Android APK
                </Link>
              </div>
            </div>

            <div className="mx-auto w-full max-w-sm rounded-3xl border border-brand-200 bg-white p-8 text-center shadow-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/lumora-logo.jpg"
                alt="Official Lumora AI logo"
                className="mx-auto h-36 w-36 rounded-3xl border border-line object-cover shadow-glow"
              />
              <p className="mt-5 text-sm font-bold uppercase tracking-[0.16em] text-brand-700">
                Always Ready
              </p>
              <p className="mt-2 text-lg font-bold text-navy-900">
                Say &ldquo;Hey Lumora&rdquo; or hold Spacebar
              </p>
              <p className="mt-1 text-sm text-muted">
                Operate every feature without looking at the screen.
              </p>
            </div>
          </div>

          <div
            role="region"
            aria-label="Voice control shortcut instructions"
            className="mt-10 flex flex-col gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <Volume2 className="mt-0.5 h-6 w-6 shrink-0 text-brand-700" aria-hidden="true" />
              <p className="text-base font-bold text-brand-900">
                Say <strong className="text-navy-900">&ldquo;Hey Lumora&rdquo;</strong> (wake word) or hold{" "}
                <kbd className="rounded-md border border-brand-600 bg-white px-2 py-0.5 text-sm font-bold text-navy-900">
                  Spacebar
                </kbd>{" "}
                anywhere to speak, release to send. Press{" "}
                <kbd className="rounded-md border border-brand-600 bg-white px-2 py-0.5 text-sm font-bold text-navy-900">
                  Escape
                </kbd>{" "}
                to interrupt.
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

      {/* Complete Ecosystem Action Grid */}
      <section className="section bg-canvas" aria-labelledby="ecosystem-heading">
        <div className="container-page">
          <div className="max-w-2xl">
            <p className="eyebrow">All 12 assistive capabilities</p>
            <h2 id="ecosystem-heading" className="title">
              One voice assistant. Every module.
            </h2>
          </div>

          <nav aria-label="Lumora AI modules" className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {primaryActions.map((item) => {
              const Icon = item.icon;
              if (item.featured) {
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="action-tile group border-brand-700 bg-gradient-to-br from-brand-700 to-brand-600 text-white hover:from-brand-800 hover:to-brand-700"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="grid h-14 w-14 place-items-center rounded-xl bg-white/20 text-white">
                        <Icon size={28} aria-hidden="true" />
                      </span>
                      <ArrowRight size={22} aria-hidden="true" className="mt-1 text-white" />
                    </div>
                    <div className="mt-5">
                      <h3 className="text-xl font-bold text-white">{item.title}</h3>
                      <p className="mt-1.5 text-base leading-6 text-brand-50">{item.subtitle}</p>
                      <p className="mt-3 text-sm font-bold text-brand-100">{item.sayHint}</p>
                    </div>
                  </Link>
                );
              }
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`action-tile group ${
                    item.danger ? "border-danger-700 bg-danger-50 hover:border-danger-900" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={`grid h-14 w-14 place-items-center rounded-xl ${
                        item.danger
                          ? "bg-danger-700 text-white"
                          : "bg-brand-50 text-brand-700"
                      }`}
                    >
                      <Icon size={28} aria-hidden="true" />
                    </span>
                    <ArrowRight
                      size={22}
                      aria-hidden="true"
                      className={`mt-1 transition-transform group-hover:translate-x-1 ${
                        item.danger ? "text-danger-700" : "text-brand-700"
                      }`}
                    />
                  </div>
                  <div className="mt-5">
                    <h3
                      className={`text-xl font-bold ${
                        item.danger ? "text-danger-900" : "text-navy-900"
                      }`}
                    >
                      {item.title}
                    </h3>
                    <p
                      className={`mt-1.5 text-base leading-6 ${
                        item.danger ? "text-danger-900" : "text-muted"
                      }`}
                    >
                      {item.subtitle}
                    </p>
                    <p
                      className={`mt-3 text-sm font-bold ${
                        item.danger ? "text-danger-700" : "text-brand-700"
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
      <section className="section bg-gradient-to-r from-[#071830] via-[#0A254A] to-[#0E3266] text-white" aria-labelledby="shortcuts-heading">
        <div className="container-page grid gap-8 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-200">
              Built for independence
            </p>
            <h2 id="shortcuts-heading" className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Operate Lumora without looking at the screen.
            </h2>
            <p className="mt-4 text-lg leading-8 text-brand-100">
              Full TalkBack, VoiceOver, and NVDA compatibility, adjustable text size, dark mode,
              high-contrast mode, and natural voice control.
            </p>
          </div>
          <dl className="grid gap-4 sm:grid-cols-2">
            {[
              ["“Hey Lumora”", "Hands-free wake word activation when enabled in Voice settings."],
              ["Hold Spacebar", "Push-to-talk from any page. Release to send your command."],
              ["Press Escape", "Immediately stop speaking or cancel an active request."],
              ["Alt + M", "Toggle voice listening on or off without holding a key."],
            ].map(([key, desc]) => (
              <div key={key} className="rounded-2xl border border-white/20 bg-white/10 p-5">
                <dt className="flex items-center gap-2 text-lg font-bold text-white">
                  <Keyboard size={20} className="text-brand-200" aria-hidden="true" />
                  {key}
                </dt>
                <dd className="mt-2 text-base leading-6 text-brand-100">{desc}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Guardian & Mobile */}
      <section className="section bg-white">
        <div className="container-page grid gap-8 md:grid-cols-2">
          <div className="card">
            <ShieldCheck className="h-10 w-10 text-brand-700" aria-hidden="true" />
            <h2 className="mt-4 text-2xl font-bold text-navy-900">Guardian &amp; Safety Dashboard</h2>
            <p className="mt-3 text-base leading-7 text-muted">
              Consent-based guardian pairing, access controls, location sharing, and emergency
              workflows. Private emotional conversations are never shared automatically.
            </p>
            <Link href="/guardian-dashboard" className="button-secondary mt-6">
              Open Guardian Dashboard
            </Link>
          </div>

          <div className="card bg-brand-50">
            <Download className="h-10 w-10 text-brand-700" aria-hidden="true" />
            <h2 className="mt-4 text-2xl font-bold text-navy-900">Android APK &amp; Mobile App</h2>
            <p className="mt-3 text-base leading-7 text-brand-900">
              Build and download the real Capacitor Android APK via GitHub Actions, or install the
              progressive mobile app straight from your browser.
            </p>
            <Link href="/download" className="button-primary mt-6">
              Get Android APK
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
