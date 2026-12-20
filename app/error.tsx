"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Keep infrastructure details out of the UI; Next.js still records the boundary error.
  }, []);

  return (
    <main className="container-page flex min-h-[60vh] items-center justify-center py-16">
      <section className="card max-w-xl text-center" role="alert">
        <p className="eyebrow">Something needs attention</p>
        <h1 className="mt-3 text-3xl font-bold text-navy-900">This page could not be loaded.</h1>
        <p className="mt-4 leading-7 text-muted">Try again, or return to the Lumora home page.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button className="button-primary" type="button" onClick={() => reset()}>Try again</button>
          <Link className="button-secondary" href="/">Go to home</Link>
        </div>
      </section>
    </main>
  );
}
