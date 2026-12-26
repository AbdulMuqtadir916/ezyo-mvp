"use client";

import { useEffect, useRef, useState } from "react";
import { MapLoading, PinInTheMiddle } from "@/components/pin-map";
import type { Pin } from "@/lib/customer/new-address";
import { circleView } from "@/lib/map-scale";
import { useGoogleMap } from "@/lib/use-google-map";

/** In pixels. The circle leaves Google's name at the bottom of the map free. */
const WIDEST = 190;

type DeliveryAreaProps = {
  pin: Pin;
  /** How far the shop delivers. Null while what was typed is not a distance. */
  km: number | null;
};

/** Shows on a map how far the shop delivers. Nobody can move it. */
export function DeliveryArea({ pin: { lat, lng }, km }: DeliveryAreaProps) {
  const box = useRef<HTMLDivElement>(null);
  /** While somebody types, the map stays as it was. */
  const [lastKm, setLastKm] = useState(km ?? 1);
  if (km !== null && km !== lastKm) setLastKm(km);
  const { zoom, width } = circleView(lastKm, WIDEST, lat);
  const { status, goTo } = useGoogleMap(box, {
    start: () => ({ lat, lng, zoom }),
  });

  useEffect(() => goTo({ lat, lng, zoom }), [goTo, lat, lng, zoom]);

  if (status === "failed") {
    return (
      <p className="text-body-md text-fg-secondary">
        The map of your delivery area does not work right now.
      </p>
    );
  }
  return (
    // isolate: Google uses high z-indexes, which would cover the top bar.
    <div className="relative isolate h-56 overflow-hidden rounded-lg border border-line">
      <div
        ref={box}
        role="region"
        aria-busy={status === "loading"}
        aria-label={
          km === null
            ? "Map of your shop"
            : `Map of your delivery area, ${km} km around your shop`
        }
        className="size-full bg-surface-1"
      />
      {status === "loading" ? (
        <MapLoading />
      ) : (
        <>
          {km === null ? null : (
            <div
              aria-hidden
              style={{ width }}
              className="pointer-events-none absolute top-1/2 left-1/2 z-10 aspect-square -translate-1/2 rounded-full border-2 border-line-primary bg-primary-500/20"
            />
          )}
          <PinInTheMiddle />
        </>
      )}
    </div>
  );
}
