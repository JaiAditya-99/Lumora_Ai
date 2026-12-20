import { ScanSearch, BookOpenText, AudioLines, Pill, Banknote, Navigation, Siren, ShieldCheck } from "lucide-react";

export const features = [
  { name: "Object Recognition", description: "Identify everyday objects and describe nearby scenes through clear spoken feedback.", icon: ScanSearch },
  { name: "OCR & Text Reading", description: "Turn printed text, labels and documents into accessible spoken information.", icon: BookOpenText },
  { name: "Voice Assistant", description: "Use natural voice commands for hands-free, accessible interaction.", icon: AudioLines },
  { name: "Medicine Information", description: "Read package text and help identify medicine information with safety prompts.", icon: Pill },
  { name: "Currency Recognition", description: "Recognize supported banknotes and hear their denomination aloud.", icon: Banknote },
  { name: "Navigation Assistance", description: "Receive accessible route guidance and useful location context.", icon: Navigation },
  { name: "SOS Assistance", description: "Start a clear emergency flow and contact a trusted guardian when connected.", icon: Siren },
  { name: "Guardian Monitoring", description: "Keep trusted guardians informed through consent-based safety tools.", icon: ShieldCheck }
];
