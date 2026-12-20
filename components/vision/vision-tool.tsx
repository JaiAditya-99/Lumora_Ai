"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useState } from "react";
import { Camera, Copy, LoaderCircle, Volume2 } from "lucide-react";

function readableResult(value: unknown) {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const object = value as Record<string, unknown>;
    for (const key of ["text", "extracted_text", "description", "denomination", "result"]) if (typeof object[key] === "string") return object[key] as string;
  }
  return JSON.stringify(value, null, 2);
}

export function VisionTool({ task, title, description, safetyNote }: { task: string; title: string; description: string; safetyNote?: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<unknown>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);

  const preview = useMemo(() => file ? URL.createObjectURL(file) : "", [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const output = result === null ? "" : readableResult(result);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); if (!file) { setMessage("Choose an image first."); setStatus("error"); return; }
    setStatus("loading"); setMessage(""); setResult(null);
    const body = new FormData(); body.append("image", file);
    try { const response = await fetch(`/api/vision/${task}`, { method: "POST", body }); const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "Vision request failed."); setResult(data.result); setStatus("success"); } catch (error) { setStatus("error"); setMessage(error instanceof Error ? error.message : "The request failed. Please try again."); }
  }

  function speak() { if (!output) return; if (!("speechSynthesis" in window)) { setMessage("Text-to-speech is not supported by this browser."); return; } window.speechSynthesis.cancel(); window.speechSynthesis.speak(new SpeechSynthesisUtterance(output)); }
  async function copy() { if (!output) return; await navigator.clipboard?.writeText(output); setCopied(true); window.setTimeout(() => setCopied(false), 1600); }

  return <div className="grid gap-6 lg:grid-cols-[.8fr_1.2fr]"><form className="card" onSubmit={submit}><div className="flex items-start gap-4"><span className="grid h-12 w-12 place-items-center rounded-lg bg-brand-50 text-brand-700"><Camera aria-hidden="true"/></span><div><h2 className="text-xl font-bold text-navy-900">Choose an image</h2><p className="mt-2 leading-7 text-muted">{description}</p></div></div><label className="mt-6 block"><span className="label">Image from camera or device</span><input className="field mt-2" type="file" accept="image/*" capture="environment" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label>{preview && <img aria-label={`${title} image preview`} src={preview} alt="Selected image preview" className="mt-5 max-h-64 w-full rounded-lg border border-line object-contain" />}{safetyNote && <p className="mt-5 rounded-lg bg-amber-100 p-4 text-sm font-semibold text-amber-800">{safetyNote}</p>}<button className="button-primary mt-6 w-full" type="submit" disabled={status === "loading"}>{status === "loading" ? <><LoaderCircle className="animate-spin" aria-hidden="true"/>Processing…</> : "Process image"}</button>{status === "error" && <p role="alert" className="mt-4 rounded-lg bg-danger-50 p-4 font-semibold text-danger-900">{message}</p>}</form><section className="card" aria-live="polite"><div className="flex items-center justify-between gap-4"><div><p className="eyebrow">Output</p><h2 className="text-2xl font-bold text-navy-900">{status === "success" ? "Result" : "Awaiting image"}</h2></div>{status === "loading" && <LoaderCircle className="animate-spin text-brand-700" aria-label="Loading result"/>}</div>{status === "idle" && <p className="mt-6 leading-7 text-muted">No image has been processed. Lumora will never invent a recognition result.</p>}{status === "success" && <><pre className="mt-6 max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-canvas p-4 font-sans text-base leading-7 text-navy-900">{output}</pre><div className="mt-4 flex flex-wrap gap-3"><button className="button-secondary" type="button" onClick={speak}><Volume2 size={18} aria-hidden="true"/>Read aloud</button><button className="button-secondary" type="button" onClick={copy}><Copy size={18} aria-hidden="true"/>{copied ? "Copied" : "Copy"}</button></div></>}{status === "error" && <p className="mt-6 leading-7 text-muted">No result was created. Check provider configuration or try again.</p>}</section></div>;
}
