import { NextResponse, type NextRequest } from "next/server";

export const maxDuration = 20;

const MAX_BYTES = 1_500_000;

function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().trim();
  if (
    h === "localhost" ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h === "[::1]" ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h.endsWith(".localhost")
  ) {
    return true;
  }
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

function decodeEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, h) => String.fromCharCode(parseInt(h, 16)));
}

function stripTags(html: string): string {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );
}

function extractReadablePage(html: string, baseUrl: string) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) : baseUrl;

  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ");

  const blocks: Array<{ type: "heading" | "text"; text: string }> = [];
  const blockRegex = /<(h[1-3]|p|li)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(cleaned)) !== null && blocks.length < 80) {
    const tag = match[1].toLowerCase();
    const text = stripTags(match[2]);
    if (text.length < 3) continue;
    if (tag.startsWith("h")) {
      blocks.push({ type: "heading", text: text.slice(0, 220) });
    } else if (text.length >= 18 || blocks.length < 6) {
      blocks.push({ type: "text", text: text.slice(0, 800) });
    }
  }

  const seenLinks = new Set<string>();
  const links: Array<{ text: string; href: string }> = [];
  const linkRegex = /<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  while ((match = linkRegex.exec(cleaned)) !== null && links.length < 35) {
    const rawHref = decodeEntities(match[1]).trim();
    const label = stripTags(match[2]).slice(0, 120);
    if (!label || label.length < 2) continue;
    if (/^(javascript:|mailto:|tel:)/i.test(rawHref)) continue;
    try {
      const resolved = new URL(rawHref, baseUrl);
      if (resolved.protocol !== "https:" && resolved.protocol !== "http:") continue;
      if (isBlockedHostname(resolved.hostname)) continue;
      const href = resolved.toString();
      if (seenLinks.has(href)) continue;
      seenLinks.add(href);
      links.push({ text: label, href });
    } catch {
      // Skip malformed URLs.
    }
  }

  return { title, url: baseUrl, blocks, links };
}

function parseDuckDuckGoResults(html: string) {
  const results: Array<{ title: string; href: string; snippet: string }> = [];
  const resultRegex =
    /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>|<div[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/div>)?/gi;

  let match: RegExpExecArray | null;
  while ((match = resultRegex.exec(html)) !== null && results.length < 12) {
    let href = decodeEntities(match[1]).trim();
    try {
      const parsed = new URL(href, "https://duckduckgo.com");
      const uddg = parsed.searchParams.get("uddg");
      if (uddg) href = uddg;
    } catch {
      // Keep raw href if URL fails.
    }
    if (!href.startsWith("http://") && !href.startsWith("https://")) continue;
    try {
      if (isBlockedHostname(new URL(href).hostname)) continue;
    } catch {
      continue;
    }
    const title = stripTags(match[2]);
    const snippet = stripTags(match[3] || match[4] || "");
    if (!title) continue;
    results.push({ title, href, snippet });
  }
  return results;
}

export async function POST(request: NextRequest) {
  let body: { url?: unknown; query?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const query = typeof body.query === "string" ? body.query.trim().slice(0, 200) : "";
  const rawUrl = typeof body.url === "string" ? body.url.trim().slice(0, 500) : "";

  if (!query && !rawUrl) {
    return NextResponse.json({ error: "Provide a search query or website URL." }, { status: 400 });
  }

  if (query) {
    const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    try {
      const res = await fetch(searchUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; LumoraAI-Reader/1.0)",
          Accept: "text/html",
        },
        signal: AbortSignal.timeout(10_000),
        cache: "no-store",
      });
      if (!res.ok) {
        return NextResponse.json({ error: `Search service returned HTTP ${res.status}.` }, { status: 502 });
      }
      const html = (await res.text()).slice(0, MAX_BYTES);
      const results = parseDuckDuckGoResults(html);
      return NextResponse.json({
        mode: "search",
        query,
        title: `Search results for "${query}"`,
        url: searchUrl,
        results,
      });
    } catch {
      return NextResponse.json({ error: "Could not reach the search service. Please try again." }, { status: 502 });
    }
  }

  const normalized =
    rawUrl.startsWith("http://") || rawUrl.startsWith("https://") ? rawUrl : `https://${rawUrl}`;
  let targetUrl: URL;
  try {
    targetUrl = new URL(normalized);
  } catch {
    return NextResponse.json({ error: "That does not look like a valid website address." }, { status: 400 });
  }
  if (targetUrl.protocol !== "https:" && targetUrl.protocol !== "http:") {
    return NextResponse.json({ error: "Only http and https websites are allowed." }, { status: 400 });
  }
  if (isBlockedHostname(targetUrl.hostname)) {
    return NextResponse.json({ error: "Private or local network addresses cannot be opened." }, { status: 403 });
  }

  try {
    const res = await fetch(targetUrl.toString(), {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; LumoraAI-Reader/1.0)",
        Accept: "text/html,application/xhtml+xml,text/plain",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `The website returned HTTP ${res.status}. Some sites block automated readers.` },
        { status: 502 },
      );
    }
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("text/plain") && !contentType.includes("xml")) {
      return NextResponse.json(
        { error: "This address is not a readable webpage (for example, a file download or video stream)." },
        { status: 415 },
      );
    }
    const rawHtml = (await res.text()).slice(0, MAX_BYTES);
    const finalUrl = res.url && !isBlockedHostname(new URL(res.url).hostname) ? res.url : targetUrl.toString();
    const page = extractReadablePage(rawHtml, finalUrl);
    return NextResponse.json({ mode: "page", ...page });
  } catch {
    return NextResponse.json(
      { error: "Could not load that webpage right now. It may be unreachable or block readers." },
      { status: 502 },
    );
  }
}
