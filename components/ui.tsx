import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export function PageHero({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="border-b border-line bg-gradient-to-br from-[#F7FBFF] via-white to-[#EAF4FF]">
      <div className="container-page py-14 sm:py-16">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="display max-w-4xl">{title}</h1>
        <p className="lede">{description}</p>
        {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}

export function FeatureCard({
  icon: Icon,
  name,
  description,
  status = "Active",
}: {
  icon: LucideIcon;
  name: string;
  description: string;
  status?: string;
}) {
  return (
    <article className="card flex h-full flex-col">
      <div className="flex items-start justify-between gap-4">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-50 text-brand-700">
          <Icon aria-hidden="true" />
        </span>
        <span className="status border-brand-200 bg-brand-50 text-brand-800">{status}</span>
      </div>
      <h2 className="mt-6 text-xl font-bold text-navy-900">{name}</h2>
      <p className="mt-3 leading-7 text-muted">{description}</p>
    </article>
  );
}

export function CTA() {
  return (
    <section className="section">
      <div className="container-page">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-r from-[#071830] via-[#0A254A] to-[#0052BA] px-6 py-12 text-white shadow-soft sm:px-10 lg:flex lg:items-center lg:justify-between lg:px-14">
          <div>
            <p className="text-sm font-bold uppercase tracking-[.16em] text-brand-200">
              Voice-first accessibility
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Independence, with support when it matters.
            </h2>
            <p className="mt-4 max-w-2xl text-lg leading-8 text-brand-100">
              Say &ldquo;Hey Lumora&rdquo; or hold Spacebar anywhere to see, read, translate, navigate, and connect with trusted guardians.
            </p>
          </div>
          <Link
            href="/voice"
            className="button mt-8 bg-white text-navy-900 hover:bg-brand-50 lg:mt-0 lg:shrink-0"
          >
            Open Lumora Voice
          </Link>
        </div>
      </div>
    </section>
  );
}
