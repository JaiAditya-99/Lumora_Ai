import type { Metadata } from "next";
import "./globals.css";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { VoiceProvider } from "@/components/voice/voice-provider";
import { VoiceDock } from "@/components/voice/voice-dock";

export const metadata: Metadata = {
  title: { default: "Lumora AI — See the world. Hear the possibilities.", template: "%s | Lumora AI" },
  description: "AI-powered accessibility designed to help blind and visually impaired people understand, navigate and live more independently."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <VoiceProvider>
          <a
            href="#main-content"
            className="fixed left-4 top-3 z-[100] -translate-y-20 rounded-md bg-navy-900 px-4 py-3 font-bold text-white focus:translate-y-0"
          >
            Skip to main content
          </a>
          <Header />
          <main id="main-content" tabIndex={-1}>
            {children}
          </main>
          <Footer />
          <VoiceDock />
        </VoiceProvider>
      </body>
    </html>
  );
}
