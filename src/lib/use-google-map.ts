"use client";

import * as Sentry from "@sentry/nextjs";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { Pin } from "@/lib/customer/new-address";
import { loadGoogleMaps, useIsRefused } from "@/lib/google-maps";

/** After this long, the page goes on without the map. */
const WAIT_MS = 15_000;

type MapSettings = {
  /** Where it starts, each time the page is shown. */
  start: () => Pin;
  /** Somebody moved it, and it is still again. Without this, nobody can move it. */
  onMoved?: (to: Pin) => void;
};

/** Google's map in this box. Every map that is drawn is on the bill, moving it is free. */
export function useGoogleMap(
  box: RefObject<HTMLDivElement | null>,
  { start, onMoved }: MapSettings,
) {
  const map = useRef<google.maps.Map | null>(null);
  /** Where it was sent, or where somebody left it. */
  const at = useRef<Pin>(undefined);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">(
    "loading",
  );
  const isRefused = useIsRefused();
  const canMove = onMoved !== undefined;

  const startAt = useEffectEvent(start);
  const rested = useEffectEvent((to: Pin) => {
    // It also comes to rest after it was drawn, and after goTo.
    if (at.current && isSame(at.current, to)) return;
    at.current = to;
    onMoved?.(to);
  });

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    let wanted = true;
    const giveUp = () => {
      wanted = false;
      setStatus("failed");
    };
    const timer = setTimeout(giveUp, WAIT_MS);

    async function draw(element: HTMLDivElement) {
      const maps = await loadGoogleMaps();
      const [core, library] = await Promise.all([
        maps.importLibrary("core"),
        maps.importLibrary("maps"),
      ]);
      if (!wanted) return;
      clearTimeout(timer);
      const { ControlPosition } = core as google.maps.CoreLibrary;
      const { Map } = library as google.maps.MapsLibrary;
      const { lat, lng, zoom } = (at.current = startAt());
      const made = new Map(element, {
        center: { lat, lng },
        zoom,
        // No Street View: it costs extra. No pop-ups of the shops on the map either.
        disableDefaultUI: true,
        clickableIcons: false,
        zoomControl: canMove,
        zoomControlOptions: { position: ControlPosition.LEFT_TOP },
        controlSize: 44,
        // One finger is enough.
        gestureHandling: canMove ? "greedy" : "none",
        keyboardShortcuts: canMove,
      });
      made.addListener("idle", () => {
        const centre = made.getCenter()?.toJSON();
        const zoom = made.getZoom();
        if (centre && zoom !== undefined) rested({ ...centre, zoom });
      });
      if (canMove) {
        // A tap is quicker than moving the map to the spot.
        made.addListener("click", ({ latLng }: google.maps.MapMouseEvent) => {
          if (latLng) made.panTo(latLng);
        });
      }
      map.current = made;
      setStatus("ready");
    }

    draw(element).catch((reason: unknown) => {
      Sentry.captureException(reason);
      clearTimeout(timer);
      if (wanted) giveUp();
    });
    return () => {
      wanted = false;
      clearTimeout(timer);
      if (map.current) google.maps.event.clearInstanceListeners(map.current);
      map.current = null;
      element.replaceChildren();
      setStatus("loading");
    };
  }, [box, canMove]);

  /** Does nothing without a map. */
  const goTo = useCallback(({ lat, lng, zoom }: Pin) => {
    at.current = { lat, lng, zoom };
    map.current?.moveCamera({ center: { lat, lng }, zoom });
  }, []);

  return { status: isRefused ? "failed" : status, goTo };
}

/** Less than a pixel apart. */
function isSame(a: Pin, b: Pin) {
  const pixel = 360 / 256 / 2 ** a.zoom;
  return (
    a.zoom === b.zoom &&
    Math.abs(a.lat - b.lat) < pixel &&
    Math.abs(a.lng - b.lng) < pixel
  );
}
