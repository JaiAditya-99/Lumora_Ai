import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { GuardianPanel } from "@/components/guardian/guardian-panel";

export const metadata: Metadata = { title: "Guardian Dashboard" };

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/guardian-dashboard");

  return <><section className="border-b border-line bg-canvas"><div className="container-page py-12"><p className="eyebrow">Secure relationship space</p><h1 className="title">Guardian dashboard</h1><p className="mt-3 max-w-2xl leading-7 text-muted">Pair with a trusted account and manage profile access through explicit consent. Location, emergency and notification features are not enabled.</p></div></section><section className="section"><div className="container-page"><GuardianPanel /></div></section></>;
}
