import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return NextResponse.json({ error: "Emergency assistance is temporarily unavailable. No alert was sent." }, { status: 503 });
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const body = await request.json().catch(() => null) as { latitude?: number; longitude?: number; accuracy?: number } | null;
  if (body?.latitude !== undefined && (typeof body.latitude !== "number" || typeof body.longitude !== "number")) return NextResponse.json({ error: "Location data is invalid." }, { status: 400 });
  const { data: relationships, error } = await supabase.from("guardian_relationships").select("id").eq("user_id", user.id).eq("status", "active");
  if (error) return NextResponse.json({ error: "Emergency relationships could not be checked." }, { status: 500 });
  if (!relationships?.length) return NextResponse.json({ error: "No active guardian relationship is available. No alert was sent." }, { status: 409 });
  // Phase 1 deliberately has no emergency-consent capability or delivery provider.
  // Keep this endpoint non-delivering until both are added and authorized server-side.
  return NextResponse.json({ error: "Emergency delivery and emergency consent are not enabled yet. No alert was sent." }, { status: 503 });
}
