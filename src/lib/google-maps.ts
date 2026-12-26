import * as Sentry from "@sentry/nextjs";
import { useSyncExternalStore } from "react";

/**
 * Google's map, search and addresses. It loads in the browser, once, when something first
 * needs it. Google gets the words typed or the place of the pin, and never who is asking.
 */
const SCRIPT = "https://maps.googleapis.com/maps/api/js";

declare global {
  interface Window {
    ezyoMapsReady?: () => void;
    /** Google calls this when it refuses the key. The name is Google's. */
    gm_authFailure?: () => void;
  }
}

type GoogleMaps = typeof google.maps;

let loading: Promise<GoogleMaps> | undefined;

/** After a failure, whoever needs it next tries again. */
export function loadGoogleMaps(): Promise<GoogleMaps> {
  loading ??= load().catch((reason: unknown) => {
    loading = undefined;
    throw reason;
  });
  return loading;
}

function load() {
  return new Promise<GoogleMaps>((resolve, reject) => {
    const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;
    if (!key) throw new Error("NEXT_PUBLIC_GOOGLE_MAPS_KEY is not set");

    window.ezyoMapsReady = () => resolve(google.maps);
    window.gm_authFailure = refuse;
    const script = document.createElement("script");
    script.src = `${SCRIPT}?${new URLSearchParams({
      key,
      v: "weekly",
      loading: "async",
      callback: "ezyoMapsReady",
      language: "en",
      region: "IN",
      // Only the address of the site, not the page somebody is on.
      auth_referrer_policy: "origin",
    })}`;
    script.onerror = () => {
      script.remove();
      reject(new Error("Google Maps did not load"));
    };
    document.head.append(script);
  });
}

let isRefused = false;
const watchers = new Set<() => void>();

function refuse() {
  if (isRefused) return;
  isRefused = true;
  Sentry.captureMessage("Google Maps refused the key", "error");
  for (const changed of watchers) changed();
}

function watch(changed: () => void) {
  watchers.add(changed);
  return () => void watchers.delete(changed);
}

/** Whether Google refused our key. It says so only after a map was drawn. */
export const useIsRefused = () =>
  useSyncExternalStore(
    watch,
    () => isRefused,
    () => false,
  );
