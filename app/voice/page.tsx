import type { Metadata } from "next";
import { PageHero } from "@/components/ui";
import { VoicePanel } from "@/components/voice/voice-panel";

export const metadata: Metadata = { title: "Lumora Voice" };

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Voice-first AI assistant"
        title="Control all of Lumora with your voice."
        description="Speak naturally to detect objects, read documents, identify currency or medicine packaging, check your location, navigate, or move around the app—with full spoken feedback and offline fallbacks."
      />
      <section className="section">
        <div className="container-page max-w-4xl">
          <VoicePanel />
        </div>
      </section>
    </>
  );
}
