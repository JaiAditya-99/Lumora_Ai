import type { Metadata } from "next"; import { VisionPage } from "@/components/vision-page";
export const metadata: Metadata = { title: "Object Recognition" };
export default function Page(){return <VisionPage task="object-recognition" title="Understand objects and scenes." description="Submit an image to a configured object-recognition provider. Lumora does not create a result when the provider is unavailable."/>;}
