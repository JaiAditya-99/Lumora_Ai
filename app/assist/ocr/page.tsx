import type { Metadata } from "next"; import { VisionPage } from "@/components/vision-page";
export const metadata: Metadata = { title: "OCR & Text Reading" };
export default function Page(){return <VisionPage task="ocr" title="Read text from the world around you." description="Upload or capture an image and send it to a configured OCR provider. Extracted text is shown only when a real provider returns it."/>;}
