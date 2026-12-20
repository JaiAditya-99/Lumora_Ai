import type { Metadata } from "next"; import { VisionPage } from "@/components/vision-page";
export const metadata: Metadata = { title: "Medicine Information" };
export default function Page(){return <VisionPage task="medicine" title="Read medicine packaging carefully." description="Process package imagery through a configured provider. Results are informational only and must not be treated as medical advice." safetyNote="Never take, stop, or change medication based only on an AI result. Confirm medicine information with a pharmacist or clinician."/>;}
