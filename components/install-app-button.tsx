"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Download, Share2, Smartphone } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [status, setStatus] = useState("");
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    setIsIOS(/iphone|ipad|ipod/i.test(window.navigator.userAgent));

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      setStatus("Lumora AI is ready to install on this device.");
    };
    const onAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setStatus("Lumora AI has been installed on your home screen.");
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  async function handleInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setInstalled(true);
      setStatus("Lumora AI installed successfully.");
    } else {
      setStatus("Installation dismissed. You can install anytime from your browser menu.");
    }
    setDeferredPrompt(null);
  }

  return (
    <div className="space-y-6">
      <div className="card bg-white text-center">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-2xl bg-brand-700 text-white shadow-soft">
          {installed ? (
            <CheckCircle2 className="h-10 w-10" aria-hidden="true" />
          ) : (
            <Smartphone className="h-10 w-10" aria-hidden="true" />
          )}
        </span>

        <h2 className="mt-6 text-2xl font-bold text-navy-900">
          {installed ? "Lumora AI is installed" : "Install Lumora AI on your phone"}
        </h2>
        <p className="mx-auto mt-3 max-w-md text-lg leading-7 text-muted">
          {installed
            ? "You are using the standalone Lumora AI app with full-screen access and offline shell support."
            : "Install directly from your browser as a lightweight, full-screen mobile app with voice shortcuts, camera access, and offline fallback—no app store needed."}
        </p>

        <div className="mt-6 flex flex-col items-center gap-3">
          {!installed && deferredPrompt && (
            <button
              type="button"
              onClick={() => void handleInstall()}
              className="button-primary min-h-14 w-full max-w-sm text-lg"
            >
              <Download size={22} aria-hidden="true" />
              Install Lumora AI App
            </button>
          )}
          {!installed && !deferredPrompt && (
            <p className="rounded-xl border border-brand-100 bg-brand-50 px-5 py-4 text-base font-semibold text-brand-900">
              {isIOS
                ? "On iPhone/iPad: tap Share in Safari, then choose “Add to Home Screen”."
                : "In Chrome or Edge: open the browser menu (⋮) and tap “Install app” or “Add to Home screen”."}
            </p>
          )}
        </div>

        {status && (
          <p role="status" className="mt-4 font-bold text-brand-800">
            {status}
          </p>
        )}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="card" aria-labelledby="install-android-heading">
          <h3 id="install-android-heading" className="flex items-center gap-2 text-xl font-bold text-navy-900">
            <Download size={20} className="text-brand-700" aria-hidden="true" />
            Android (Chrome / Edge)
          </h3>
          <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-base leading-7 text-muted">
            <li>Open this site in <strong className="text-navy-900">Google Chrome</strong>.</li>
            <li>Tap <strong className="text-navy-900">Install Lumora AI App</strong> above, or tap the menu (three dots).</li>
            <li>Select <strong className="text-navy-900">Install app</strong> or <strong className="text-navy-900">Add to Home screen</strong>.</li>
            <li>Launch <strong className="text-navy-900">Lumora AI</strong> from your home screen with TalkBack support.</li>
          </ol>
        </section>

        <section className="card" aria-labelledby="install-ios-heading">
          <h3 id="install-ios-heading" className="flex items-center gap-2 text-xl font-bold text-navy-900">
            <Share2 size={20} className="text-brand-700" aria-hidden="true" />
            iPhone / iPad (Safari)
          </h3>
          <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-base leading-7 text-muted">
            <li>Open this site in <strong className="text-navy-900">Safari</strong>.</li>
            <li>Tap the <strong className="text-navy-900">Share</strong> button at the bottom of the screen.</li>
            <li>Scroll down and tap <strong className="text-navy-900">Add to Home Screen</strong>.</li>
            <li>Tap <strong className="text-navy-900">Add</strong>, then open Lumora AI with VoiceOver support.</li>
          </ol>
        </section>
      </div>
    </div>
  );
}
