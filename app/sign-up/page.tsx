import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/form-demo";

export const metadata: Metadata = { title: "Sign Up" };

export default function Page() {
  return <section className="section bg-canvas"><div className="container-page"><div className="mx-auto max-w-lg card"><p className="eyebrow">Get started</p><h1 className="title">Create your Lumora account</h1><p className="mt-4 leading-7 text-muted">Create a secure Lumora account with Supabase authentication.</p><AuthForm mode="signup"/><p className="mt-6 text-center text-muted">Already have an account? <Link href="/login" className="font-bold text-brand-700 underline">Log in</Link></p></div></div></section>;
}
