import type { Metadata } from "next";
import { PageHero } from "@/components/ui";
import { InstallAppButton } from "@/components/install-app-button";

export const metadata: Metadata = { title: "Download Mobile App" };

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Mobile app · Installable PWA"
        title="Take Lumora AI everywhere."
        description="Install Lumora AI directly onto your Android or iPhone home screen. Works full-screen with TalkBack and VoiceOver, quick app shortcuts, voice controls, camera access, and offline shell support."
      />
      <section className="section">
        <div className="container-page max-w-4xl">
          <InstallAppButton />
        </div>
      </section>
    </>
  );
}
