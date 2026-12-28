import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { analyzeImage, isVisionTask, validateImage } from "@/lib/vision/provider";

export const maxDuration = 60;

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

export async function POST(request: NextRequest, { params }: { params: Promise<{ task: string }> }) {
  const { task } = await params;
  if (!isVisionTask(task)) return NextResponse.json({ error: "Unsupported vision task." }, { status: 404 });

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return NextResponse.json({ error: "Vision assistance is temporarily unavailable." }, { status: 503 });
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "The image upload could not be read." }, { status: 400 });
  }
  const file = formData.get("image");
  if (!(file instanceof File) || !file.type.startsWith("image/")) return NextResponse.json({ error: "Please provide an image file." }, { status: 400 });
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: "Please choose an image between 1 byte and 8 MB." }, { status: 413 });
  const signatureError = await validateImage(file);
  if (signatureError) return NextResponse.json({ error: signatureError }, { status: 400 });

  const result = await analyzeImage(task, file);
  if ("error" in result) return NextResponse.json({ error: result.error, code: "vision_unavailable" }, { status: result.status });
  return NextResponse.json({ task, result: result.data });
}
