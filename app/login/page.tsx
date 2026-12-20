import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/form-demo";

export const metadata: Metadata = { title: "Login" };

export default function Page() {
  return <section className="section bg-canvas"><div className="container-page"><div className="mx-auto max-w-lg card"><p className="eyebrow">Welcome back</p><h1 className="title">Log in to Lumora</h1><p className="mt-4 leading-7 text-muted">Use your Lumora account to continue.</p><AuthForm mode="login"/><p className="mt-6 text-center text-muted">New to Lumora? <Link href="/sign-up" className="font-bold text-brand-700 underline">Create an account</Link></p></div></div></section>;
}
