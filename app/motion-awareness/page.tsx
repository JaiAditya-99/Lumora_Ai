import type { Metadata } from "next";
import { PageHero } from "@/components/ui";
import { MotionPanel } from "@/components/motion/motion-panel";

export const metadata: Metadata = { title: "Motion Awareness" };

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Environmental awareness"
        title="Motion & Scene Awareness."
        description="On-device camera motion monitoring alerts you when significant movement appears on your left, ahead, or on your right—without uploading any video to the cloud."
      />
      <section className="section bg-canvas">
        <div className="container-page max-w-4xl">
          <MotionPanel />
        </div>
      </section>
    </>
  );
}
