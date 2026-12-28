"use client";

import { useState } from "react";
import { LoaderCircle, LocateFixed, MapPinOff, Volume2 } from "lucide-react";
import { speakText } from "@/lib/voice/speech";
import { useVoice } from "@/components/voice/voice-provider";

type LocationState = "idle" | "loading" | "success" | "denied" | "unavailable" | "error";

type ReadableLocation = {
  spoken: string;
  shortAddress: string;
  street?: string;
  locality?: string;
  city?: string;
  state?: string;
  postcode?: string;
  country?: string;
  displayName?: string;
};

export function LocationPanel() {
  const { language, speechRate } = useVoice();
  const [state, setState] = useState<LocationState>("idle");
  const [place, setPlace] = useState<ReadableLocation | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [message, setMessage] = useState("");

  function locate() {
    if (!navigator.geolocation) {
      setState("unavailable");
      const msg = "This browser does not provide geolocation.";
      setMessage(msg);
      speakText(msg, { lang: language, rate: speechRate });
      return;
    }

    setState("loading");
    setMessage("Finding your locality and city…");
    setPlace(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const coords = position.coords;
        setAccuracy(Math.round(coords.accuracy));
        try {
          const res = await fetch("/api/location", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ latitude: coords.latitude, longitude: coords.longitude }),
          });
          const data = (await res.json().catch(() => ({}))) as ReadableLocation & { error?: string };
          if (!res.ok || !data.spoken) {
            setState("error");
            const errMsg = data.error || "Could not look up your locality and city name right now.";
            setMessage(errMsg);
            speakText(errMsg, { lang: language, rate: speechRate });
            return;
          }
          setPlace(data);
          setState("success");
          setMessage("");
          speakText(`${data.spoken} Accuracy is about ${Math.round(coords.accuracy)} meters.`, {
            lang: language,
            rate: speechRate,
          });
        } catch {
          setState("error");
          const errMsg = "Could not connect to the address lookup service. Please try again.";
          setMessage(errMsg);
          speakText(errMsg, { lang: language, rate: speechRate });
        }
      },
      (error) => {
        let errMsg = "The location request timed out. Please try again.";
        if (error.code === error.PERMISSION_DENIED) {
          setState("denied");
          errMsg = "Location permission was denied. Please enable it in browser settings and try again.";
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          setState("unavailable");
          errMsg = "Your current location is unavailable right now.";
        } else {
          setState("error");
        }
        setMessage(errMsg);
        speakText(errMsg, { lang: language, rate: speechRate });
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 15_000 },
    );
  }

  return (
    <div className="card space-y-5">
      <div className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
          <LocateFixed aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-xl font-bold text-navy-900">Your Current Area</h2>
          <p className="mt-1 leading-7 text-muted">
            Get your exact street, locality, city, and state read aloud clearly—no confusing numbers or coordinates. Nothing is shared with a guardian by this page.
          </p>
        </div>
      </div>

      <button
        className="button-primary"
        type="button"
        onClick={locate}
        disabled={state === "loading"}
      >
        {state === "loading" ? (
          <>
            <LoaderCircle className="animate-spin" aria-hidden="true" />
            Finding your location…
          </>
        ) : (
          "Tell me where I am"
        )}
      </button>

      {state === "success" && place && (
        <div role="status" className="rounded-2xl border border-brand-200 bg-brand-50 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-brand-700">
                Detected Location
              </p>
              <p className="mt-1 text-2xl font-bold text-navy-900">{place.shortAddress}</p>
            </div>
            <button
              type="button"
              onClick={() => speakText(place.spoken, { lang: language, rate: speechRate })}
              className="button-secondary min-h-10 px-4 text-sm"
            >
              <Volume2 size={16} aria-hidden="true" />
              Read aloud
            </button>
          </div>

          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {place.locality && (
              <div>
                <dt className="text-muted">Locality / Area</dt>
                <dd className="font-bold text-navy-900">{place.locality}</dd>
              </div>
            )}
            {place.city && (
              <div>
                <dt className="text-muted">City / Town</dt>
                <dd className="font-bold text-navy-900">{place.city}</dd>
              </div>
            )}
            {place.state && (
              <div>
                <dt className="text-muted">State</dt>
                <dd className="font-bold text-navy-900">{place.state}</dd>
              </div>
            )}
            {place.postcode && (
              <div>
                <dt className="text-muted">PIN / Postal Code</dt>
                <dd className="font-bold text-navy-900">{place.postcode}</dd>
              </div>
            )}
            {accuracy !== null && (
              <div>
                <dt className="text-muted">GPS Accuracy</dt>
                <dd className="font-bold text-navy-900">Within about {accuracy} meters</dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {["denied", "unavailable", "error"].includes(state) && (
        <div role="alert" className="rounded-xl border border-amber-800/30 bg-amber-100 p-4 font-semibold text-amber-800">
          <MapPinOff className="mb-2" aria-hidden="true" />
          {message}
        </div>
      )}
    </div>
  );
}
