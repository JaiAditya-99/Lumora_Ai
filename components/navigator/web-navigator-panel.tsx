"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  ExternalLink,
  Globe,
  LoaderCircle,
  Search,
  ShieldCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import { speakText, stopSpeech } from "@/lib/voice/speech";
import { useVoice } from "@/components/voice/voice-provider";

const QUICK_SITES = [
  { name: "Wikipedia", url: "https://en.wikipedia.org/wiki/Main_Page", desc: "Free encyclopedia reader" },
  { name: "BBC News", url: "https://www.bbc.com/news", desc: "Top world headlines" },
  { name: "India Gov", url: "https://www.india.gov.in", desc: "Public portal & services" },
  { name: "MDN Web Docs", url: "https://developer.mozilla.org/en-US/", desc: "Accessible web guides" },
  { name: "W3C Accessibility", url: "https://www.w3.org/WAI/", desc: "Accessibility standards" },
  { name: "Simple Wikipedia", url: "https://simple.wikipedia.org/wiki/Main_Page", desc: "Easy-to-read articles" },
];

type BrowseResponse =
  | {
      mode: "search";
      query: string;
      title: string;
      url: string;
      results: Array<{ title: string; href: string; snippet: string }>;
    }
  | {
      mode: "page";
      title: string;
      url: string;
      blocks: Array<{ type: "heading" | "text"; text: string }>;
      links: Array<{ text: string; href: string }>;
    };

export function WebNavigatorPanel() {
  const { language, speechRate } = useVoice();
  const [query, setQuery] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("Search or pick a website below to browse directly inside Lumora AI.");
  const [history, setHistory] = useState<BrowseResponse[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const current = historyIdx >= 0 ? history[historyIdx] : null;

  function speak(text: string) {
    stopSpeech();
    setIsSpeaking(true);
    const ok = speakText(text, {
      lang: language,
      rate: speechRate,
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
    if (!ok) setIsSpeaking(false);
  }

  function pushHistory(entry: BrowseResponse) {
    setHistory((prev) => [...prev.slice(0, historyIdx + 1), entry]);
    setHistoryIdx((prev) => prev + 1);
  }

  async function browse(payload: { url?: string; query?: string }, label: string) {
    stopSpeech();
    setIsSpeaking(false);
    setBusy(true);
    setError("");
    setStatus(`Loading ${label} inside Lumora…`);

    try {
      const res = await fetch("/api/browse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as BrowseResponse & { error?: string };
      if (!res.ok) {
        const msg = data.error || "Could not load that page inside Lumora.";
        setError(msg);
        speak(msg);
        return;
      }
      pushHistory(data);
      const summary =
        data.mode === "search"
          ? `Found ${data.results.length} results for ${data.query}. First result: ${data.results[0]?.title ?? "none"}.`
          : `Opened ${data.title}. ${data.blocks.slice(0, 2).map((b) => b.text).join(" ").slice(0, 260)}`;
      setStatus(`Loaded: ${data.title}`);
      speak(summary);
    } catch {
      const msg = "Network error while loading the page.";
      setError(msg);
      speak(msg);
    } finally {
      setBusy(false);
    }
  }

  function readCurrentAloud() {
    if (!current) return;
    if (current.mode === "search") {
      const text =
        current.results.length === 0
          ? `No search results found for ${current.query}.`
          : `${current.title}. ` +
            current.results
              .slice(0, 6)
              .map((r, i) => `Result ${i + 1}: ${r.title}. ${r.snippet}`)
              .join(" ");
      speak(text);
    } else {
      const text = `${current.title}. ` + current.blocks.slice(0, 12).map((b) => b.text).join(" ");
      speak(text);
    }
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <Compass size={24} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-xl font-bold text-navy-900">In-App Accessible Web Reader</h2>
              <p className="text-sm text-muted">
                Websites and search results load cleanly right inside Lumora AI—with no clutter or extra tabs.
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setHistoryIdx((i) => Math.max(0, i - 1))}
              disabled={historyIdx <= 0}
              aria-label="Back in web navigator"
              className="button-secondary min-h-10 px-3 disabled:opacity-40"
            >
              <ArrowLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setHistoryIdx((i) => Math.min(history.length - 1, i + 1))}
              disabled={historyIdx >= history.length - 1}
              aria-label="Forward in web navigator"
              className="button-secondary min-h-10 px-3 disabled:opacity-40"
            >
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!query.trim()) return;
            void browse({ query: query.trim() }, `search for ${query.trim()}`);
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <label htmlFor="web-nav-search" className="sr-only">
            Search the web inside Lumora
          </label>
          <input
            id="web-nav-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search the web inside Lumora, e.g. 'accessibility tips'"
            className="field mt-0 flex-1"
          />
          <button type="submit" disabled={busy} className="button-primary shrink-0">
            {busy ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}
            Search
          </button>
        </form>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!customUrl.trim()) return;
            void browse({ url: customUrl.trim() }, customUrl.trim());
          }}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <label htmlFor="web-nav-url" className="sr-only">
            Open website URL inside Lumora
          </label>
          <input
            id="web-nav-url"
            type="text"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="Open URL inside Lumora, e.g. wikipedia.org"
            className="field mt-0 flex-1"
          />
          <button type="submit" disabled={busy} className="button-secondary shrink-0">
            <Globe size={18} aria-hidden="true" />
            Open in App
          </button>
        </form>

        <p role="status" aria-live="polite" className="rounded-xl bg-brand-50 p-3 text-sm font-semibold text-brand-900">
          {status}
        </p>

        {error && (
          <p role="alert" className="rounded-xl border border-danger-700 bg-danger-50 p-4 font-semibold text-danger-900">
            {error}
          </p>
        )}
      </section>

      {/* In-App Rendered Content */}
      {current && (
        <section className="card space-y-5" aria-live="polite">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-700">
                {current.mode === "search" ? "In-App Search Results" : "In-App Reader View"}
              </p>
              <h3 className="mt-1 text-2xl font-bold text-navy-900">{current.title}</h3>
              <p className="mt-1 truncate text-xs text-muted">{current.url}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={readCurrentAloud}
                className="button-primary min-h-10 px-4 text-sm"
              >
                <Volume2 size={16} aria-hidden="true" />
                Read aloud
              </button>
              {isSpeaking && (
                <button
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    setIsSpeaking(false);
                  }}
                  className="button-secondary min-h-10 px-4 text-sm"
                >
                  <VolumeX size={16} aria-hidden="true" />
                  Stop
                </button>
              )}
              {current.mode === "page" && (
                <a
                  href={current.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button-secondary min-h-10 px-4 text-sm"
                >
                  External
                  <ExternalLink size={15} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          {current.mode === "search" ? (
            current.results.length === 0 ? (
              <p className="text-muted">No readable results were found. Try another search phrase.</p>
            ) : (
              <ol className="space-y-3">
                {current.results.map((r, i) => (
                  <li key={`${r.href}-${i}`} className="rounded-xl border border-line bg-canvas p-4">
                    <button
                      type="button"
                      onClick={() => void browse({ url: r.href }, r.title)}
                      className="text-left text-lg font-bold text-brand-700 underline-offset-4 hover:underline"
                    >
                      {i + 1}. {r.title}
                    </button>
                    {r.snippet && <p className="mt-1.5 text-sm leading-6 text-ink">{r.snippet}</p>}
                    <p className="mt-1 truncate text-xs text-muted">{r.href}</p>
                  </li>
                ))}
              </ol>
            )
          ) : (
            <div className="space-y-6">
              <div className="max-h-[420px] space-y-3 overflow-y-auto rounded-xl bg-canvas p-5">
                {current.blocks.length === 0 ? (
                  <p className="text-muted">This page had very little readable text.</p>
                ) : (
                  current.blocks.map((block, idx) =>
                    block.type === "heading" ? (
                      <h4 key={idx} className="pt-2 text-lg font-bold text-navy-900">
                        {block.text}
                      </h4>
                    ) : (
                      <p key={idx} className="text-base leading-7 text-ink">
                        {block.text}
                      </p>
                    ),
                  )
                )}
              </div>

              {current.links.length > 0 && (
                <div>
                  <h4 className="text-base font-bold text-navy-900">Links on this page (open inside Lumora)</h4>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {current.links.slice(0, 18).map((link, idx) => (
                      <button
                        key={`${link.href}-${idx}`}
                        type="button"
                        onClick={() => void browse({ url: link.href }, link.text)}
                        className="rounded-full border border-line bg-white px-3.5 py-2 text-sm font-semibold text-brand-800 hover:border-brand-600 hover:bg-brand-50"
                      >
                        {link.text}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Quick In-App Sites */}
      <section aria-label="Quick websites">
        <h3 className="mb-3 text-base font-bold text-navy-900">Quick-open inside Lumora</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_SITES.map((site) => (
            <button
              key={site.url}
              type="button"
              onClick={() => void browse({ url: site.url }, site.name)}
              className="action-tile min-h-[110px]"
            >
              <div className="flex items-center justify-between gap-2">
                <Globe size={22} className="text-brand-700" aria-hidden="true" />
                <ArrowRight size={18} className="text-brand-700" aria-hidden="true" />
              </div>
              <div className="mt-3">
                <h4 className="text-lg font-bold text-navy-900">{site.name}</h4>
                <p className="mt-1 text-sm text-muted">{site.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      <p className="flex items-start gap-2 rounded-xl border border-brand-200 bg-canvas p-4 text-sm text-muted">
        <ShieldCheck size={18} className="mt-0.5 shrink-0 text-brand-700" aria-hidden="true" />
        <span>
          Privacy &amp; security: Scripts, trackers, and private/local network addresses are stripped and blocked. Lumora never submits forms or performs purchases on external websites.
        </span>
      </p>
    </div>
  );
}
