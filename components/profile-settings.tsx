"use client";

import { useEffect, useState } from "react";
import { Bell, Eye, LockKeyhole, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function ProfileSettings({ email, fullName, userId }: { email: string; fullName: string; userId: string }) {
  const [name, setName] = useState(fullName);
  const [preferences, setPreferences] = useState({ highContrast: true, reducedMotion: true, conciseSpeech: false, productUpdates: false });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    void supabase.from("profiles").select("accessibility_preferences").eq("id", userId).maybeSingle().then(({ data, error }) => {
      if (error) {
        setMsg(error.message.includes("accessibility_preferences") ? "Preference persistence requires migration 002. Your profile remains available." : "Saved preferences could not be loaded. Your profile remains available.");
        return;
      }
      if (data?.accessibility_preferences && typeof data.accessibility_preferences === "object") setPreferences((current) => ({ ...current, ...(data.accessibility_preferences as Partial<typeof current>) }));
    });
  }, [userId]);

  async function save(event: React.FormEvent) {
    event.preventDefault(); setMsg(""); setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.from("profiles").update({ full_name: name.trim(), accessibility_preferences: preferences }).eq("id", userId);
    if (error?.message.includes("accessibility_preferences")) {
      const fallback = await supabase.from("profiles").update({ full_name: name.trim() }).eq("id", userId);
      setMsg(fallback.error ? "We could not save your profile. Please try again." : "Your name was saved. Apply migration 002 to persist accessibility preferences.");
    } else if (error) setMsg("We could not save your profile. Please try again.");
    else setMsg("Your profile and accessibility preferences were saved.");
    setBusy(false);
  }

  return <section className="section"><div className="container-page grid gap-6 lg:grid-cols-[280px_1fr]"><nav aria-label="Settings sections" className="card h-fit p-3"><a href="#personal" className="flex min-h-11 items-center gap-3 rounded-lg bg-brand-50 px-3 font-bold text-brand-800"><UserRound size={20}/>Personal details</a><a href="#access" className="flex min-h-11 items-center gap-3 rounded-lg px-3 font-bold text-muted"><Eye size={20}/>Accessibility</a><a href="#alerts" className="flex min-h-11 items-center gap-3 rounded-lg px-3 font-bold text-muted"><Bell size={20}/>Notifications</a><a href="#privacy" className="flex min-h-11 items-center gap-3 rounded-lg px-3 font-bold text-muted"><LockKeyhole size={20}/>Privacy</a></nav><form className="card" onSubmit={save}><section id="personal"><h2 className="text-2xl font-bold text-navy-900">Personal details</h2><div className="mt-6 grid gap-5 sm:grid-cols-2"><div><label className="label" htmlFor="profile-name">Full name</label><input className="field" id="profile-name" value={name} onChange={(event) => setName(event.target.value)} required/></div><div><label className="label" htmlFor="profile-email">Email</label><input className="field" id="profile-email" type="email" value={email} readOnly/></div></div></section><section id="access" className="mt-10 border-t border-line pt-8"><h2 className="text-2xl font-bold text-navy-900">Accessibility</h2><fieldset className="mt-6 space-y-3"><legend className="label">Reading preferences</legend>{[["highContrast","Use strong contrast by default"],["reducedMotion","Use reduced motion"],["conciseSpeech","Prefer concise spoken responses"]].map(([key,label])=><label className="flex min-h-11 items-center gap-3" key={key}><input type="checkbox" className="h-5 w-5" checked={preferences[key as keyof typeof preferences] as boolean} onChange={(event) => setPreferences((current) => ({ ...current, [key]: event.target.checked }))}/><span>{label}</span></label>)}</fieldset></section><section id="alerts" className="mt-10 border-t border-line pt-8"><h2 className="text-2xl font-bold text-navy-900">Notifications</h2><label className="mt-5 flex min-h-11 items-center gap-3"><input type="checkbox" className="h-5 w-5" checked={preferences.productUpdates} onChange={(event) => setPreferences((current) => ({ ...current, productUpdates: event.target.checked }))}/><span>Product updates</span></label><p className="mt-2 text-sm text-muted">Notification delivery is not implemented yet.</p></section><section id="privacy" className="mt-10 border-t border-line pt-8"><h2 className="text-2xl font-bold text-navy-900">Privacy</h2><p className="mt-3 leading-7 text-muted">Your profile is protected by Supabase authentication and Row-Level Security. Guardian access is controlled separately through consent.</p></section><button className="button-primary mt-8" type="submit" disabled={busy}>{busy ? "Saving…" : "Save preferences"}</button>{msg&&<p role="status" className="mt-4 rounded-lg bg-brand-50 p-4 font-bold text-brand-900">{msg}</p>}</form></div></section>;
}
