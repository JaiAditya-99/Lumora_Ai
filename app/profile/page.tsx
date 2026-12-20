import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProfileSettings } from "@/components/profile-settings";

export const metadata: Metadata = { title: "Profile & Settings" };

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/profile");
  const profile = await supabase.from("profiles").select("full_name,account_type").eq("id", user.id).maybeSingle();
  return <><section className="border-b border-line bg-canvas"><div className="container-page py-12"><p className="eyebrow">Authenticated account</p><h1 className="title">Profile &amp; settings</h1><p className="mt-3 leading-7 text-muted">Manage your persistent profile information and accessibility preferences.</p></div></section><ProfileSettings email={user.email ?? ""} fullName={profile.data?.full_name ?? String(user.user_metadata?.full_name ?? "")} userId={user.id} /></>;
}
