"use client";

import "leaflet/dist/leaflet.css";
import * as Sentry from "@sentry/nextjs";
import type { Map as LeafletMap } from "leaflet";
import { LocateFixed, MapPin } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type RefObject,
} from "react";
import { Button } from "@/components/ui/button";
import type { Pin } from "@/lib/customer/new-address";

// Hyderabad, where the pilot is.
const START: Pin = { lat: 17.385, lng: 78.4867, zoom: 12 };

type PinMapProps = {
  /** The map itself, so the form can move the focus to it. */
  box: RefObject<HTMLDivElement | null>;
  pin: Pin | null;
  onPin: (pin: Pin) => void;
  error?: string;
};

/** The pin stays in the middle and the map moves under it: easier with a thumb than dragging a pin. */
export function PinMap({ box, pin, onPin, error }: PinMapProps) {
  const map = useRef<LeafletMap | null>(null);
  const messageId = useId();
  const [ready, setReady] = useState(false);
  const [locating, setLocating] = useState(false);
  const [problem, setProblem] = useState<string>();

  const startAt = useEffectEvent(() => pin ?? START);
  const moved = useEffectEvent((to: Pin) => {
    setProblem(undefined);
    onPin(to);
  });

  useEffect(() => {
    let wanted = true;
    // Leaflet needs a browser, so it cannot load on the server.
    import("leaflet").then(
      ({ default: L }) => {
        if (!wanted || !box.current) return;
        const { lat, lng, zoom } = startAt();
        const made = L.map(box.current).setView([lat, lng], zoom);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(made);
        made.on("moveend", () => {
          const centre = made.getCenter().wrap();
          moved({ lat: centre.lat, lng: centre.lng, zoom: made.getZoom() });
        });
        map.current = made;
        setReady(true);
      },
      (reason) => {
        Sentry.captureException(reason);
        if (wanted) setProblem("The map could not load. Open this page again.");
      },
    );
    return () => {
      wanted = false;
      map.current?.remove();
      map.current = null;
      setReady(false);
    };
  }, [box]);

  function locate() {
    setLocating(true);
    setProblem(undefined);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        map.current?.setView([coords.latitude, coords.longitude], 18);
      },
      (reason) => {
        setLocating(false);
        setProblem(
          reason.code === reason.PERMISSION_DENIED
            ? "Location is blocked for this site. Move the map instead."
            : "We could not find your location. Move the map instead.",
        );
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  const message = problem ?? error;

  return (
    <div className="flex flex-col gap-3">
      {/* isolate: Leaflet uses high z-indexes, which would cover the top bar. */}
      <div className="relative isolate h-72 overflow-hidden rounded-lg border border-line has-focus-visible:ring-2 has-focus-visible:ring-primary-500/40">
        <div
          ref={box}
          role="region"
          tabIndex={-1}
          aria-describedby={message ? messageId : undefined}
          aria-label="Map. Move it until the pin is on your building."
          className="size-full bg-surface-1 outline-none"
        />
        <MapPin
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-1/2 z-[1000] size-10 -translate-x-1/2 -translate-y-[92%] fill-primary-500 text-app"
        />
      </div>
      {message ? (
        <p id={messageId} role="alert" className="text-label-sm text-error">
          {message}
        </p>
      ) : null}
      <Button
        variant="secondary"
        // Without the map there is nowhere to show the location.
        disabled={!ready}
        loading={locating}
        onClick={locate}
      >
        <LocateFixed aria-hidden />
        Use my current location
      </Button>
    </div>
  );
}
