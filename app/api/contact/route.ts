import { NextResponse, type NextRequest } from "next/server";

const MAX_BODY_BYTES = 20 * 1024;
const MAX_NAME_LENGTH = 120;
const MAX_EMAIL_LENGTH = 254;
const MAX_TOPIC_LENGTH = 80;
const MAX_MESSAGE_LENGTH = 4000;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type ContactPayload = {
  name?: unknown;
  email?: unknown;
  topic?: unknown;
  message?: unknown;
  website?: unknown;
};

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Please keep the message under 4,000 characters." }, { status: 413 });
  }

  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Please keep the message under 4,000 characters." }, { status: 413 });
  }

  let body: ContactPayload;
  try {
    body = JSON.parse(raw) as ContactPayload;
  } catch {
    return NextResponse.json({ error: "The contact form data is invalid." }, { status: 400 });
  }

  // Quiet honeypot: bots that fill this field receive a harmless success response.
  if (text(body.website)) return NextResponse.json({ ok: true, accepted: true });

  const name = text(body.name);
  const email = text(body.email);
  const topic = text(body.topic) || "General question";
  const message = text(body.message);

  if (!name || name.length > MAX_NAME_LENGTH) {
    return NextResponse.json({ error: "Enter a name no longer than 120 characters." }, { status: 400 });
  }
  if (!email || email.length > MAX_EMAIL_LENGTH || !emailPattern.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (topic.length > MAX_TOPIC_LENGTH) {
    return NextResponse.json({ error: "Choose a shorter contact topic." }, { status: 400 });
  }
  if (!message || message.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json({ error: "Enter a message no longer than 4,000 characters." }, { status: 400 });
  }

  const endpoint = process.env.LUMORA_CONTACT_WEBHOOK_URL?.trim();
  const apiKey = process.env.LUMORA_CONTACT_API_KEY?.trim();
  if (!endpoint || !apiKey) {
    return NextResponse.json({ error: "Contact delivery is not configured yet. No message was sent." }, { status: 503 });
  }

  let isResend = false;
  try {
    const parsed = new URL(endpoint);
    isResend = parsed.hostname === "api.resend.com" && parsed.pathname.includes("/emails");
  } catch {
    return NextResponse.json({ error: "Contact delivery URL is invalid. No message was sent." }, { status: 503 });
  }

  const payload = isResend
    ? {
        from: process.env.LUMORA_CONTACT_FROM_EMAIL?.trim() || "Lumora AI <onboarding@resend.dev>",
        to: [process.env.LUMORA_CONTACT_TO_EMAIL?.trim() || "vjaiaditya694@gmail.com"],
        reply_to: email,
        subject: `[Lumora Contact] ${topic} - ${name}`,
        text: `Name: ${name}\nEmail: ${email}\nTopic: ${topic}\n\nMessage:\n${message}`,
      }
    : { name, email, topic, message };

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (!response.ok) {
      console.error(`[contact] Provider API error: status=${response.status} resend=${isResend}`);
      return NextResponse.json({ error: `The configured contact service could not accept the message (HTTP ${response.status}).` }, { status: 502 });
    }
    return NextResponse.json({ ok: true, accepted: true, message: "Your message was accepted by the configured contact service." });
  } catch {
    return NextResponse.json({ error: "The contact service is unavailable. No message was confirmed as accepted." }, { status: 502 });
  }
}
