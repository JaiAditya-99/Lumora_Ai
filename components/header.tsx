"use client";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "./logo";

const links = [
  { href: "/voice", label: "Voice" },
  { href: "/live-vision", label: "Live Vision" },
  { href: "/translate", label: "Translate" },
  { href: "/emotional-support", label: "Support" },
  { href: "/assist", label: "Tools" },
  { href: "/guardian-dashboard", label: "Guardian" },
  { href: "/emergency", label: "SOS" },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const firstMenuItemRef = useRef<HTMLAnchorElement>(null);
  const path = usePathname();
  const router = useRouter();

  useEffect(() => {
    let supabase: ReturnType<typeof createClient>;
    try {
      supabase = createClient();
    } catch {
      return;
    }
    void supabase.auth.getUser().then(({ data }) => setUserEmail(data.user?.email ?? null)).catch(() => setUserEmail(null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserEmail(session?.user?.email ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  async function handleLogout() {
    try {
      await createClient().auth.signOut();
    } catch {
      // The local session will expire naturally if Supabase is unavailable.
    }
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  const accountActions = userEmail ? <><Link href="/profile" className="button ml-2 text-navy-900 hover:bg-slate-100">Profile</Link><button type="button" onClick={handleLogout} className="button-secondary">Log out</button></> : <><Link href="/login" className="button ml-2 text-navy-900 hover:bg-slate-100">Log in</Link><Link href="/sign-up" className="button-primary">Get started</Link></>;

  return <header className="sticky top-0 z-50 border-b border-line bg-white/95 backdrop-blur"><div className="container-page flex min-h-[72px] items-center justify-between gap-4"><Logo/><button ref={menuButtonRef} type="button" className="grid h-11 w-11 place-items-center rounded-lg border border-line lg:hidden" aria-expanded={open} aria-controls="mobile-navigation" onClick={() => setOpen((current) => !current)}><span className="sr-only">{open ? "Close" : "Open"} navigation</span>{open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}</button><nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">{links.map((link) => <Link key={link.href} href={link.href} aria-current={path === link.href ? "page" : undefined} className="flex min-h-11 items-center rounded-md px-3 font-semibold text-muted hover:bg-slate-100 hover:text-navy-900 aria-[current=page]:text-brand-700">{link.label}</Link>)}{accountActions}</nav></div>{open && <nav ref={(node) => { if (node) window.requestAnimationFrame(() => firstMenuItemRef.current?.focus()); }} id="mobile-navigation" aria-label="Mobile" className="border-t border-line bg-white px-5 py-4 lg:hidden">{links.map((link, index) => <Link ref={index === 0 ? firstMenuItemRef : undefined} key={link.href} href={link.href} onClick={() => { setOpen(false); menuButtonRef.current?.focus(); }} className="flex min-h-11 items-center border-b border-slate-100 font-bold text-navy-900">{link.label}</Link>)}<div className="mt-4 grid grid-cols-2 gap-3">{userEmail ? <><Link href="/profile" onClick={() => { setOpen(false); menuButtonRef.current?.focus(); }} className="button-secondary">Profile</Link><button type="button" onClick={handleLogout} className="button-primary">Log out</button></> : <><Link href="/login" onClick={() => { setOpen(false); menuButtonRef.current?.focus(); }} className="button-secondary">Log in</Link><Link href="/sign-up" onClick={() => { setOpen(false); menuButtonRef.current?.focus(); }} className="button-primary">Get started</Link></>}</div></nav>}</header>;
}
