import type { Metadata } from "next";
import { PageHero } from "@/components/ui";
import { WebNavigatorPanel } from "@/components/navigator/web-navigator-panel";

export const metadata: Metadata = { title: "Website Navigator" };

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Voice-controlled browsing"
        title="Website Navigator."
        description="Open websites and search the internet effortlessly through voice, keyboard, or screen reader."
      />
      <section className="section bg-canvas">
        <div className="container-page max-w-4xl">
          <WebNavigatorPanel />
        </div>
      </section>
    </>
  );
}
