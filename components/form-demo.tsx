"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getSafeNextPath } from "@/lib/auth/redirects";

function friendlyAuthError(message: string) {
  const normalized = message.toLowerCase();
  if (normalized.includes("invalid login credentials")) return "The email or password is incorrect.";
  if (normalized.includes("user already registered")) return "An account with this email already exists. Try logging in instead.";
  if (normalized.includes("password")) return "Please choose a valid password with at least 8 characters.";
  if (normalized.includes("email")) return "Please enter a valid email address.";
  return "We could not complete that request. Please try again.";
}

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const signup = mode === "signup";
  const [accountType, setAccountType] = useState<"user" | "guardian">("user");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(""); setIsSubmitting(true);
    const data = new FormData(event.currentTarget);
    const fullName = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    if (signup && !fullName) { setMessage("Please enter your full name."); setIsSubmitting(false); return; }
    if (signup && data.get("account_acknowledgement") !== "on") { setMessage("Please confirm that you understand this account uses Supabase authentication."); setIsSubmitting(false); return; }
    if (!email || !email.includes("@")) { setMessage("Please enter a valid email address."); setIsSubmitting(false); return; }
    if (password.length < 8) { setMessage("Please use a password with at least 8 characters."); setIsSubmitting(false); return; }

    try {
      const supabase = createClient();
      if (signup) {
        const destination = accountType === "guardian" ? "/guardian-dashboard" : "/profile";
        const callbackUrl = new URL("/auth/callback", window.location.origin);
        callbackUrl.searchParams.set("next", destination);
        const { data: result, error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: callbackUrl.toString(), data: { full_name: fullName, account_type: accountType } },
        });
        if (error) setMessage(friendlyAuthError(error.message));
        else if (!result.session) setMessage("Your account was created. Check your email to confirm your account before logging in.");
        else { router.push(destination); router.refresh(); }
      } else {
        const nextPath = getSafeNextPath(new URLSearchParams(window.location.search).get("next"));
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) setMessage(friendlyAuthError(error.message));
        else { router.push(nextPath); router.refresh(); }
      }
    } catch {
      setMessage("Authentication is not configured correctly yet. Please check the Supabase environment variables.");
    } finally { setIsSubmitting(false); }
  }

  return <form className="mt-8 space-y-5" onSubmit={handleSubmit} noValidate>
    {signup && <div><label className="label" htmlFor="name">Full name</label><input className="field" id="name" name="name" autoComplete="name" required /></div>}
    {signup && <fieldset><legend className="label">Account type</legend><div className="mt-2 grid gap-3 sm:grid-cols-2">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line px-4 py-3 has-[:checked]:border-brand-700 has-[:checked]:bg-brand-50"><input type="radio" name="account_type" value="user" checked={accountType === "user"} onChange={() => setAccountType("user")} /><span><span className="block font-bold text-navy-900">Lumora user</span><span className="block text-sm text-muted">Accessibility support</span></span></label>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line px-4 py-3 has-[:checked]:border-brand-700 has-[:checked]:bg-brand-50"><input type="radio" name="account_type" value="guardian" checked={accountType === "guardian"} onChange={() => setAccountType("guardian")} /><span><span className="block font-bold text-navy-900">Guardian</span><span className="block text-sm text-muted">Trusted support</span></span></label>
    </div></fieldset>}
    <div><label className="label" htmlFor="email">Email address</label><input className="field" id="email" name="email" type="email" autoComplete="email" required /></div>
    <div><div className="flex justify-between gap-4"><label className="label" htmlFor="password">Password</label>{!signup && <Link href="/contact" className="font-bold text-brand-700 underline">Need help?</Link>}</div><input className="field" id="password" name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} minLength={8} required /><p className="mt-2 text-sm text-muted">{signup ? "Use at least 8 characters." : "Your password is sent securely to Supabase Auth."}</p></div>
    {signup && <label className="flex min-h-11 items-start gap-3"><input type="checkbox" name="account_acknowledgement" className="mt-1 h-5 w-5" required /><span className="leading-6 text-muted">I understand that this account will use Supabase authentication.</span></label>}
    <button className="button-primary w-full" type="submit" disabled={isSubmitting}>{isSubmitting ? "Please wait…" : signup ? "Create account" : "Log in"}</button>
    {message && <div role="status" className="rounded-lg border border-amber-800/25 bg-amber-100 p-4 font-semibold text-amber-800">{message}</div>}
  </form>;
}

export function ContactForm(){
  const [msg,setMsg]=useState("");
  const [busy,setBusy]=useState(false);
  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault(); setBusy(true); setMsg("");
    const data=new FormData(event.currentTarget);
    try{
      const response=await fetch("/api/contact",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:data.get("contact-name"),email:data.get("contact-email"),topic:data.get("topic"),message:data.get("message"),website:data.get("website")})});
      const result=await response.json();
      setMsg(result.error ?? (result.accepted ? "Your message was accepted by the configured contact service." : "No delivery was confirmed."));
    }catch{setMsg("The contact service is unavailable. No message was confirmed as sent.");}
    finally{setBusy(false);}
  }
  return <form className="card space-y-5" onSubmit={submit}><div><label className="label" htmlFor="contact-name">Name</label><input className="field" id="contact-name" name="contact-name" autoComplete="name" required/></div><div><label className="label" htmlFor="contact-email">Email</label><input className="field" id="contact-email" name="contact-email" type="email" autoComplete="email" required/></div><div className="absolute -left-[9999px]" aria-hidden="true"><label htmlFor="website">Website</label><input id="website" name="website" tabIndex={-1} autoComplete="off" /></div><div><label className="label" htmlFor="topic">Topic</label><select className="field" id="topic" name="topic"><option>General question</option><option>Accessibility feedback</option><option>Partnership</option></select></div><div><label className="label" htmlFor="message">Message</label><textarea className="field min-h-32" id="message" name="message" required/></div><button className="button-primary" type="submit" disabled={busy}>{busy?"Sending…":"Send message"}</button>{msg&&<p role="status" className="rounded-lg bg-amber-100 p-4 font-bold text-amber-800">{msg}</p>}</form>
}
