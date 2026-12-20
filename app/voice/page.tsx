import type { Metadata } from "next"; import { PageHero } from "@/components/ui"; import { VoicePanel } from "@/components/voice/voice-panel";
export const metadata: Metadata = { title: "Voice" };
export default function Page(){return <><PageHero eyebrow="Voice-first interaction" title="Speak when that is easier." description="Use browser speech recognition where supported, or type and read text aloud. Lumora clearly reports unsupported or denied browser capabilities."/><section className="section"><div className="container-page max-w-3xl"><VoicePanel/></div></section></>}
