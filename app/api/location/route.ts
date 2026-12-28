import { NextResponse, type NextRequest } from "next/server";

export const maxDuration = 15;

type NominatimAddress = {
  amenity?: string;
  building?: string;
  house_number?: string;
  road?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  city_district?: string;
  village?: string;
  town?: string;
  city?: string;
  municipality?: string;
  county?: string;
  state_district?: string;
  state?: string;
  postcode?: string;
  country?: string;
};

function buildReadableLocation(addr: NominatimAddress, displayName?: string) {
  const street = [addr.amenity || addr.building, addr.road].filter(Boolean).join(" on ");
  const locality =
    addr.neighbourhood || addr.suburb || addr.quarter || addr.city_district || addr.village || "";
  const city = addr.city || addr.town || addr.municipality || addr.state_district || addr.county || "";
  const state = addr.state || "";
  const postcode = addr.postcode || "";
  const country = addr.country || "";

  const parts = Array.from(new Set([street, locality, city, state].filter((p) => p && p.trim())));
  const shortAddress = parts.length > 0 ? parts.join(", ") : displayName || "your current area";
  const spoken =
    parts.length > 0
      ? `You are near ${shortAddress}${country ? `, ${country}` : ""}.`
      : `You are near ${shortAddress}.`;

  return {
    spoken,
    shortAddress,
    street,
    locality,
    city,
    state,
    postcode,
    country,
    displayName: displayName || shortAddress,
  };
}

export async function POST(request: NextRequest) {
  let body: { latitude?: unknown; longitude?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid location request." }, { status: 400 });
  }

  const lat = typeof body.latitude === "number" ? body.latitude : Number(body.latitude);
  const lon = typeof body.longitude === "number" ? body.longitude : Number(body.longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return NextResponse.json({ error: "Invalid coordinates provided." }, { status: 400 });
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat,
    )}&lon=${encodeURIComponent(lon)}&zoom=18&addressdetails=1`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "LumoraAI/1.0 (https://lumora-ai-jai-afa8.vercel.app; accessibility-assistant)",
        Accept: "application/json",
        "Accept-Language": "en",
      },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "Could not look up the street and city name right now." },
        { status: 502 },
      );
    }

    const data = (await res.json()) as { address?: NominatimAddress; display_name?: string };
    const readable = buildReadableLocation(data.address ?? {}, data.display_name);
    return NextResponse.json(readable);
  } catch {
    return NextResponse.json(
      { error: "Reverse geocoding service timed out. Please try again." },
      { status: 504 },
    );
  }
}
