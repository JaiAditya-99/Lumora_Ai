import type { Metadata } from "next";
import { PageHero } from "@/components/ui";
import { TranslatePanel } from "@/components/translate/translate-panel";

export const metadata: Metadata = { title: "Live Translation" };

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Multilingual support"
        title="Live Translation."
        description="Translate speech or text into English, Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, Marathi, or Gujarati with automatic language detection and spoken playback."
      />
      <section className="section bg-canvas">
        <div className="container-page max-w-4xl">
          <TranslatePanel />
        </div>
      </section>
    </>
  );
}
