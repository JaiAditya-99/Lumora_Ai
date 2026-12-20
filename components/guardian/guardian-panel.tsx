"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, Link2, RefreshCw, ShieldCheck, UserRound, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Role = "user" | "guardian";
type Relationship = { id: string; user_id: string; guardian_id: string; status: "pending" | "active" | "revoked"; created_at: string; activated_at: string | null; revoked_at: string | null; name?: string; accountType?: Role; consent?: { can_view_profile: boolean; status: "active" | "revoked" } };

function formatDate(value: string | null) { return value ? new Date(value).toLocaleString() : "Not available"; }

export function GuardianPanel() {
  const supabase = useMemo(() => createClient(), []);
  const [role, setRole] = useState<Role | null>(null);
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [pairingCode, setPairingCode] = useState("");
  const [pairingExpiry, setPairingExpiry] = useState("");
  const [enteredCode, setEnteredCode] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadRelationships = useCallback(async () => {
    setLoading(true); setError("");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }
    const profileResult = await supabase.from("profiles").select("account_type").eq("id", user.id).single();
    const currentRole = (profileResult.data?.account_type ?? user.user_metadata?.account_type) as Role;
    setRole(currentRole);
    const column = currentRole === "guardian" ? "guardian_id" : "user_id";
    const { data: rows, error: relationshipError } = await supabase.from("guardian_relationships").select("id,user_id,guardian_id,status,created_at,activated_at,revoked_at").eq(column, user.id).order("created_at", { ascending: false });
    if (relationshipError) { setError("We could not load guardian relationships."); setLoading(false); return; }
    const raw = (rows ?? []) as Relationship[];
    const otherIds = raw.map((row) => currentRole === "guardian" ? row.user_id : row.guardian_id);
    const profiles = otherIds.length ? await supabase.from("profiles").select("id,full_name,account_type").in("id", otherIds) : { data: [] };
    const guardians = currentRole === "user" && otherIds.length ? await supabase.from("guardians").select("profile_id,relationship_label").in("profile_id", otherIds) : { data: [] };
    const consentRows = raw.length ? await supabase.from("consents").select("relationship_id,can_view_profile,status").in("relationship_id", raw.map((row) => row.id)) : { data: [] };
    const profileMap = new Map((profiles.data ?? []).map((item: { id: string; full_name: string; account_type: Role }) => [item.id, item]));
    const guardianMap = new Map((guardians.data ?? []).map((item: { profile_id: string; relationship_label: string | null }) => [item.profile_id, item]));
    const consentMap = new Map((consentRows.data ?? []).map((item: { relationship_id: string; can_view_profile: boolean; status: "active" | "revoked" }) => [item.relationship_id, item]));
    setRelationships(raw.map((row) => { const otherId = currentRole === "guardian" ? row.user_id : row.guardian_id; const profile = profileMap.get(otherId); return { ...row, name: profile?.full_name ?? (guardianMap.get(otherId)?.relationship_label ?? "Connected account"), accountType: profile?.account_type, consent: consentMap.get(row.id) }; }));
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadRelationships(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadRelationships]);

  async function createPairingCode() {
    setBusy(true); setError(""); setMessage("");
    const { data, error: rpcError } = await supabase.rpc("create_pairing_request");
    if (rpcError) setError(rpcError.message.toLowerCase().includes("function") ? "Pairing is not available because the Phase 1 pairing function is missing. Check that the approved Phase 1 migration is applied." : "We could not create a pairing code. Please check your session and try again.");
    else { const result = Array.isArray(data) ? data[0] : data; setPairingCode(result?.pairing_code ?? ""); setPairingExpiry(result?.expires_at ?? ""); setMessage("Pairing code created. Share it privately with your guardian."); }
    setBusy(false);
  }

  async function redeemPairingCode(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    const { error: rpcError } = await supabase.rpc("redeem_pairing_code", { p_entered_code: enteredCode.trim() });
    if (rpcError) setError("That pairing code is invalid, expired, or already used.");
    else { setEnteredCode(""); setMessage("Pairing request received. The user must approve access before any profile data is available."); await loadRelationships(); }
    setBusy(false);
  }

  async function approve(id: string, allowProfile: boolean) { setBusy(true); setError(""); const { error: rpcError } = await supabase.rpc("approve_guardian_relationship", { p_relationship_id: id, p_allow_profile_access: allowProfile }); if (rpcError) setError("We could not approve this guardian request."); else { setMessage("Guardian approved. Consent has been recorded."); await loadRelationships(); } setBusy(false); }
  async function toggleConsent(id: string, allowProfile: boolean) { setBusy(true); setError(""); const { error: rpcError } = await supabase.rpc("update_guardian_profile_consent", { p_relationship_id: id, p_allow_profile_access: allowProfile }); if (rpcError) setError(rpcError.message.toLowerCase().includes("function") || rpcError.message.toLowerCase().includes("column") ? "Profile consent persistence is unavailable because migration 002 is not applied." : "We could not update profile consent. Please check your session and try again."); else { setMessage(allowProfile ? "Profile access granted." : "Profile access revoked."); await loadRelationships(); } setBusy(false); }
  async function revoke(id: string) { if (!window.confirm("Revoke this guardian relationship? A new pairing process will be required to reconnect.")) return; setBusy(true); setError(""); const { error: rpcError } = await supabase.rpc("revoke_guardian_relationship", { p_relationship_id: id }); if (rpcError) setError("We could not revoke this relationship."); else { setMessage("Guardian access revoked. A new pairing is required to reconnect."); await loadRelationships(); } setBusy(false); }

  if (loading) return <div role="status" className="card flex items-center gap-3"><RefreshCw className="animate-spin text-brand-700" aria-hidden="true" />Loading guardian relationships…</div>;
  if (!role) return <div role="alert" className="card text-danger-700">Your account profile could not be loaded.</div>;

  return <div className="space-y-6">
    {message && <div role="status" className="rounded-lg border border-brand-100 bg-brand-50 p-4 font-semibold text-brand-900">{message}</div>}
    {error && <div role="alert" className="rounded-lg border border-danger-700 bg-danger-50 p-4 font-semibold text-danger-900">{error}</div>}
    {role === "user" ? <section className="card"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="eyebrow">User controls</p><h2 className="text-2xl font-bold text-navy-900">Connect a trusted guardian</h2><p className="mt-2 max-w-2xl leading-7 text-muted">A pairing code creates a pending request only. No profile access is granted until you approve it.</p></div><button className="button-primary" type="button" onClick={createPairingCode} disabled={busy}><Link2 size={20} aria-hidden="true" />Generate code</button></div>{pairingCode && <div className="mt-6 rounded-xl bg-navy-900 p-6 text-white"><p className="text-sm font-bold uppercase tracking-[.16em] text-teal-200">Share privately</p><p className="mt-3 text-4xl font-bold tracking-[.2em]">{pairingCode}</p><p className="mt-3 text-sm text-slate-300">Expires: {formatDate(pairingExpiry)}</p><button className="button mt-4 bg-white text-navy-900" type="button" onClick={() => navigator.clipboard?.writeText(pairingCode)}><Copy size={18} aria-hidden="true" />Copy code</button></div>}</section> : <section className="card"><p className="eyebrow">Guardian controls</p><h2 className="text-2xl font-bold text-navy-900">Enter a pairing code</h2><p className="mt-2 leading-7 text-muted">The user must approve your request before their profile becomes available.</p><form className="mt-5 flex flex-col gap-3 sm:flex-row" onSubmit={redeemPairingCode}><label className="sr-only" htmlFor="pairing-code">Pairing code</label><input className="field mt-0 uppercase tracking-[.2em]" id="pairing-code" value={enteredCode} onChange={(event) => setEnteredCode(event.target.value)} placeholder="Enter pairing code" required /><button className="button-primary shrink-0" type="submit" disabled={busy}>Connect</button></form></section>}
    <section><div className="flex items-center justify-between gap-4"><div><p className="eyebrow">Relationships</p><h2 className="title">Your guardian connections</h2></div><button type="button" className="button-secondary" onClick={() => void loadRelationships()}><RefreshCw size={18} aria-hidden="true" />Refresh</button></div>{relationships.length === 0 ? <div className="card mt-6 text-center"><UserRound className="mx-auto text-brand-700" aria-hidden="true"/><h3 className="mt-4 text-lg font-bold text-navy-900">No guardian relationships yet</h3><p className="mt-2 text-muted">{role === "user" ? "Generate a code when you are ready to connect with someone you trust." : "Enter a code shared by a Lumora user."}</p></div> : <div className="mt-6 grid gap-5 md:grid-cols-2">{relationships.map((relationship) => <article key={relationship.id} className="card"><div className="flex items-start justify-between gap-4"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-full bg-brand-50 text-brand-700"><ShieldCheck aria-hidden="true" /></span><div><h3 className="font-bold text-navy-900">{relationship.name}</h3><p className="text-sm text-muted">{relationship.accountType === "guardian" ? "Guardian" : "Lumora user"}</p></div></div><span className="status border-line bg-canvas text-muted">{relationship.status}</span></div><dl className="mt-5 space-y-2 text-sm"><div className="flex justify-between gap-4"><dt className="text-muted">Created</dt><dd className="font-semibold text-navy-900">{formatDate(relationship.created_at)}</dd></div>{relationship.status === "active" && <div className="flex justify-between gap-4"><dt className="text-muted">Profile access</dt><dd className="font-semibold text-navy-900">{relationship.consent?.can_view_profile ? "Allowed" : "Not allowed"}</dd></div>}</dl>{role === "user" && relationship.status === "pending" && <div className="mt-5 flex flex-wrap gap-3"><button className="button-primary" type="button" onClick={() => void approve(relationship.id, true)} disabled={busy}><Check size={18} aria-hidden="true" />Approve with profile access</button><button className="button-secondary" type="button" onClick={() => void revoke(relationship.id)} disabled={busy}><X size={18} aria-hidden="true" />Reject</button></div>}{role === "user" && relationship.status === "active" && <div className="mt-5 flex flex-wrap gap-3"><button className="button-secondary" type="button" onClick={() => void toggleConsent(relationship.id, !relationship.consent?.can_view_profile)} disabled={busy}>{relationship.consent?.can_view_profile ? "Revoke profile access" : "Grant profile access"}</button><button className="button-secondary" type="button" onClick={() => void revoke(relationship.id)} disabled={busy}>Revoke relationship</button></div>}{relationship.status === "revoked" && <p className="mt-5 rounded-lg bg-canvas p-3 text-sm font-semibold text-muted">Access is revoked. A new pairing process is required to reconnect.</p>}</article>)}</div>}</section>
  </div>;
}
