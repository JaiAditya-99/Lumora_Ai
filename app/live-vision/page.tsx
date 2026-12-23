import type { Metadata } from "next";
import { PageHero } from "@/components/ui";
import { LiveCameraPanel } from "@/components/vision/live-camera-panel";

export const metadata: Metadata = { title: "Live Vision Camera" };

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Hands-free vision"
        title="Live Camera Assistance."
        description="Continuously stream your camera and hear spoken descriptions of objects, printed text, currency notes, or medicine packaging. Pause or stop immediately anytime."
      />
      <section className="section bg-canvas">
        <div className="container-page max-w-4xl">
          <LiveCameraPanel />
        </div>
      </section>
    </>
  );
}
