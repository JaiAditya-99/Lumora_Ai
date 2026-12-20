import type { Metadata } from "next"; import { VisionPage } from "@/components/vision-page";
export const metadata: Metadata = { title: "Currency Recognition" };
export default function Page(){return <VisionPage task="currency" title="Currency recognition with clear uncertainty." description="Use a real provider to process a banknote image. Always verify important financial information independently."/>;}
