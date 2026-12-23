import type { Metadata } from "next";
import { PageHero } from "@/components/ui";
import { EmotionalSupportPanel } from "@/components/support/emotional-support-panel";

export const metadata: Metadata = { title: "Emotional Support AI" };

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Empathetic AI companion"
        title="You are not alone."
        description="A calm, supportive, non-judgmental space to talk, breathe, reflect, and receive encouragement—privately and with full user consent."
      />
      <section className="section bg-canvas">
        <div className="container-page max-w-4xl">
          <EmotionalSupportPanel />
        </div>
      </section>
    </>
  );
}
