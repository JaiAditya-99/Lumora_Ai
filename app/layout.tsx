import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { VoiceProvider } from "@/components/voice/voice-provider";
import { VoiceDock } from "@/components/voice/voice-dock";
import { PwaRegister } from "@/components/pwa-register";
import { AccessibilityBar } from "@/components/accessibility-bar";

export const viewport: Viewport = {
  themeColor: "#056357",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: { default: "Lumora AI — See the world. Hear the possibilities.", template: "%s | Lumora AI" },
  description:
    "Voice-first AI accessibility platform helping blind and visually impaired people see, read, navigate, and stay safe.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Lumora AI",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <PwaRegister />
        <VoiceProvider>
          <a
            href="#main-content"
            className="fixed left-4 top-3 z-[100] -translate-y-24 rounded-lg bg-navy-900 px-5 py-3.5 text-base font-bold text-white focus:translate-y-0"
          >
            Skip to main content
          </a>
          <Header />
          <AccessibilityBar />
          <main id="main-content" tabIndex={-1} className="pb-20 sm:pb-10">
            {children}
          </main>
          <Footer />
          <VoiceDock />
        </VoiceProvider>
      </body>
    </html>
  );
}
