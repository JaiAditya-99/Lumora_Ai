import Link from "next/link";
import { ArrowRight, Banknote, BookOpenText, Pill, ScanSearch } from "lucide-react";
import { PageHero } from "@/components/ui";

const tools = [
  {
    href: "/assist/object-recognition",
    title: "Object Detection",
    description: "Describe nearby objects and surroundings clearly from your camera or photo.",
    sayHint: "Say: “What is in front of me?”",
    icon: ScanSearch,
  },
  {
    href: "/assist/ocr",
    title: "OCR & Text Reading",
    description: "Extract and read printed text from documents, signs, and labels aloud.",
    sayHint: "Say: “Read this document”",
    icon: BookOpenText,
  },
  {
    href: "/assist/currency",
    title: "Currency Recognition",
    description: "Identify supported banknotes and hear their denomination clearly.",
    sayHint: "Say: “Identify the currency note”",
    icon: Banknote,
  },
  {
    href: "/assist/medicine",
    title: "Medicine Packaging Reader",
    description: "Read visible medicine packaging text only. Never provides dosage or treatment advice.",
    sayHint: "Say: “Identify this medicine”",
    icon: Pill,
  },
];

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Lumora tools"
        title="Accessible assistance, one clear tool at a time."
        description="Choose any tool below with a large tap target, keyboard navigation, or by holding Spacebar and speaking to Lumora Voice."
      />
      <section className="section bg-canvas">
        <div className="container-page grid gap-5 md:grid-cols-2">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link key={tool.href} href={tool.href} className="action-tile group">
                <div className="flex items-start justify-between gap-4">
                  <span className="grid h-14 w-14 place-items-center rounded-xl bg-brand-50 text-brand-700">
                    <Icon size={28} aria-hidden="true" />
                  </span>
                  <ArrowRight
                    size={22}
                    aria-hidden="true"
                    className="mt-1 text-brand-700 transition-transform group-hover:translate-x-1"
                  />
                </div>
                <div className="mt-5">
                  <h2 className="text-2xl font-bold text-navy-900 group-hover:text-brand-700">
                    {tool.title}
                  </h2>
                  <p className="mt-2 text-base leading-7 text-muted">{tool.description}</p>
                  <p className="mt-3 text-sm font-bold text-brand-700">{tool.sayHint}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </>
  );
}
