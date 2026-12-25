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
import { SearchBar } from "@/components/ui/search-bar";
import { pinProblem, type Pin } from "@/lib/customer/new-address";
import { addressAt, searchPlaces, type Place } from "@/lib/places";
import { useLoad } from "@/lib/use-load";
import { useSettled } from "@/lib/use-settled";

// Hyderabad, where the pilot is.
const START: Pin = { lat: 17.385, lng: 78.4867, zoom: 12 };
/** The address is looked up once the map has been still for this long. */
const STILL_MS = 700;

type PinMapProps = {
  /** The map itself, so the form can move the focus to it. */
  box: RefObject<HTMLDivElement | null>;
  pin: Pin | null;
  onPin: (pin: Pin) => void;
  /** The street and area at the pin. Empty as soon as the pin moves, until they are found. */
  onAddress?: (address: string) => void;
  error?: string;
};

/** The pin stays in the middle and the map moves under it: easier with a thumb than dragging a pin. */
export function PinMap({ box, pin, onPin, onAddress, error }: PinMapProps) {
  const map = useRef<LeafletMap | null>(null);
  const lookup = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Only the newest place counts: an answer can come late. */
  const newest = useRef<Pin | null>(null);
  const messageId = useId();
  const [ready, setReady] = useState(false);
  const [locating, setLocating] = useState(false);
  const [problem, setProblem] = useState<string>();

  const startAt = useEffectEvent(() => pin ?? START);
  const moved = useEffectEvent((to: Pin) => {
    setProblem(undefined);
    onPin(to);
    clearTimeout(lookup.current);
    newest.current = to;
    // The street of the last place is wrong here, also when the look-up fails.
    onAddress?.("");
    if (!onAddress || pinProblem(to)) return;
    lookup.current = setTimeout(() => {
      addressAt(to).then(
        (address) => {
          if (address && newest.current === to) onAddress(address);
        },
        // The person can type it, so this is no reason for a message.
        () => {},
      );
    }, STILL_MS);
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
        // A tap is quicker than moving the map to the spot.
        made.on("click", ({ latlng }) => made.panTo(latlng));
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
      clearTimeout(lookup.current);
      newest.current = null;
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

  function show(place: Place) {
    map.current?.setView([place.lat, place.lng], 18, { animate: false });
    // The place that was chosen says more than the nearest street.
    clearTimeout(lookup.current);
    onAddress?.(place.address);
    // The result that had the focus is gone now.
    box.current?.focus();
  }

  const message = problem ?? error;

  return (
    <div className="flex flex-col gap-3">
      {ready ? <PlaceSearch near={pin ?? START} onChoose={show} /> : null}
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

type PlaceSearchProps = { near: Pin; onChoose: (place: Place) => void };

function PlaceSearch({ near, onChoose }: PlaceSearchProps) {
  const [text, setText] = useState("");
  const wanted = useSettled(text.trim());
  const isSearching = text.trim().length >= 3 && wanted.length >= 3;
  const places = useLoad(isSearching ? wanted : null, () =>
    searchPlaces(wanted, near),
  );

  return (
    <div className="flex flex-col gap-2">
      <SearchBar
        label="Search your area, street or building"
        value={text}
        maxLength={80}
        onChange={(event) => setText(event.target.value)}
        // It is inside the form of the address, which Enter would send.
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
        }}
      />
      {isSearching ? (
        <div aria-live="polite" className="text-body-md">
          {places.status === "loading" ? (
            <p className="px-4 py-2 text-fg-secondary">Searching…</p>
          ) : places.status === "error" ? (
            <p className="px-4 py-2 text-fg-secondary">
              Search does not work right now. Move the map instead.
            </p>
          ) : places.data.length === 0 ? (
            <p className="px-4 py-2 text-fg-secondary">
              Nothing found. Try the name of the area, or move the map.
            </p>
          ) : (
            <ul className="overflow-hidden rounded-lg border border-line">
              {places.data.map((place) => (
                <li
                  key={place.id}
                  className="border-b border-line last:border-0"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setText("");
                      onChoose(place);
                    }}
                    className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-line-primary focus-visible:ring-inset active:bg-surface-2"
                  >
                    <MapPin
                      aria-hidden
                      className="size-5 shrink-0 text-fg-brand"
                    />
                    <span className="min-w-0">
                      <span className="block text-heading-sm wrap-anywhere">
                        {place.title}
                      </span>
                      <span className="line-clamp-2 text-body-sm text-fg-secondary">
                        {place.address}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
