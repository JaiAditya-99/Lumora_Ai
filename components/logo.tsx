/* eslint-disable @next/next/no-img-element */
import Link from "next/link";

export function Logo() {
  return (
    <Link
      href="/"
      className="inline-flex min-h-11 items-center gap-3 rounded-xl focus-visible:outline-offset-4"
      aria-label="Lumora AI home"
    >
      <img
        src="/lumora-logo.jpg"
        alt="Lumora AI official logo"
        className="h-10 w-10 rounded-xl border border-line object-cover shadow-soft"
      />
      <span className="text-xl font-bold tracking-tight text-navy-900">
        Lumora <span className="text-brand-700">AI</span>
      </span>
    </Link>
  );
}
