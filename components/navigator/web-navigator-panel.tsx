"use client";

import { useState } from "react";
import { ArrowLeft, Compass, ExternalLink, Globe, Search, ShieldCheck } from "lucide-react";
import { speakText } from "@/lib/voice/speech";
import { useVoice } from "@/components/voice/voice-provider";

const QUICK_SITES = [
  { name: "Google Search", url: "https://www.google.com", desc: "Search the web quickly" },
  { name: "Wikipedia", url: "https://en.wikipedia.org", desc: "Read articles and facts" },
  { name: "YouTube", url: "https://www.youtube.com", desc: "Audio tutorials and news" },
  { name: "Google Maps", url: "https://www.google.com/maps", desc: "Explore places and routes" },
  { name: "Weather", url: "https://www.google.com/search?q=weather+today", desc: "Check local forecast" },
  { name: "India Gov Services", url: "https://www.india.gov.in", desc: "Public portal & accessibility" },
];

export function WebNavigatorPanel() {
  const { language, speechRate } = useVoice();
  const [query, setQuery] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [status, setStatus] = useState("");

  function openUrlSafely(url: string, label: string) {
    const normalized = url.startsWith("http://") || url.startsWith("https://") ? url : `https://${url}`;
    try {
      const parsed = new URL(normalized);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        setStatus("Only standard http and https links are allowed.");
        return;
      }
      const msg = `Opening ${label} in a new tab.`;
      setStatus(msg);
      speakText(msg, { lang: language, rate: speechRate });
      window.open(parsed.toString(), "_blank", "noopener,noreferrer");
    } catch {
      setStatus("That does not look like a valid website address.");
    }
  }

  function handleSearch(event: React.FormEvent) {
    event.preventDefault();
    const cleaned = query.trim();
    if (!cleaned) return;
    const url = `https://www.google.com/search?q=${encodeURIComponent(cleaned)}`;
    openUrlSafely(url, `Google search for ${cleaned}`);
  }

  function handleOpenSite(event: React.FormEvent) {
    event.preventDefault();
    const cleaned = customUrl.trim();
    if (!cleaned) return;
    openUrlSafely(cleaned, cleaned);
  }

  return (
    <div className="space-y-6">
      <section className="card space-y-5">
        <div className="flex items-start gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700">
            <Compass size={28} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-2xl font-bold text-navy-900">Accessible Web Search &amp; Launcher</h2>
            <p className="mt-1 text-base leading-7 text-muted">
              Search the web or open trusted sites cleanly with keyboard, screen reader, or voice.
            </p>
          </div>
        </div>

        <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
          <label htmlFor="web-nav-search" className="sr-only">
            Search Google
          </label>
          <input
            id="web-nav-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Google, e.g. 'nearby railway stations'"
            className="field mt-0 flex-1"
          />
          <button type="submit" className="button-primary shrink-0">
            <Search size={18} aria-hidden="true" />
            Search Web
          </button>
        </form>

        <form onSubmit={handleOpenSite} className="flex flex-col gap-3 sm:flex-row">
          <label htmlFor="web-nav-url" className="sr-only">
            Open website address
          </label>
          <input
            id="web-nav-url"
            type="text"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="Open a website, e.g. wikipedia.org"
            className="field mt-0 flex-1"
          />
          <button type="submit" className="button-secondary shrink-0">
            <Globe size={18} aria-hidden="true" />
            Open Site
          </button>
        </form>

        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => window.history.back()} className="button-secondary text-sm">
            <ArrowLeft size={16} aria-hidden="true" />
            Go Back
          </button>
        </div>

        {status && (
          <p role="status" className="rounded-xl bg-brand-50 p-4 text-sm font-bold text-brand-900">
            {status}
          </p>
        )}

        <p className="flex items-start gap-2 rounded-xl border border-brand-200 bg-canvas p-4 text-sm text-muted">
          <ShieldCheck size={18} className="mt-0.5 shrink-0 text-brand-700" aria-hidden="true" />
          <span>
            Privacy &amp; security: External websites open directly in your browser. Lumora never submits forms, makes purchases, or sends messages on external sites without your direct confirmation.
          </span>
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Quick websites">
        {QUICK_SITES.map((site) => (
          <button
            key={site.url}
            type="button"
            onClick={() => openUrlSafely(site.url, site.name)}
            className="action-tile min-h-[120px]"
          >
            <div className="flex items-center justify-between gap-2">
              <Globe size={22} className="text-brand-700" aria-hidden="true" />
              <ExternalLink size={18} className="text-brand-700" aria-hidden="true" />
            </div>
            <div className="mt-3">
              <h3 className="text-lg font-bold text-navy-900">{site.name}</h3>
              <p className="mt-1 text-sm text-muted">{site.desc}</p>
            </div>
          </button>
        ))}
      </section>
    </div>
  );
}
