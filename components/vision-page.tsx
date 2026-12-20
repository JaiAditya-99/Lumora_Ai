import { PageHero } from "@/components/ui";
import { VisionTool } from "@/components/vision/vision-tool";

export function VisionPage({ task, title, description, safetyNote }: { task: string; title: string; description: string; safetyNote?: string }) {
  return <><PageHero eyebrow="Connected capability" title={title} description={description}/><section className="section"><div className="container-page"><VisionTool task={task} title={title} description="Select a clear image. Camera capture is available where the browser supports it; image upload is the fallback." safetyNote={safetyNote}/></div></section></>;
}
