"use client";

import { useSyncExternalStore } from "react";
import { readPhone, writePhone } from "@/lib/phone-storage";

/** Chrome and Samsung Internet send this when the app can be installed. */
type InstallEvent = Event & { prompt: () => Promise<unknown> };

const DISMISSED_KEY = "ezyo.install-dismissed";
let installEvent: InstallEvent | undefined;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

/** Runs before React starts, because the browser sends the event only once. */
export function listenForInstall() {
  window.addEventListener("beforeinstallprompt", (event) => {
    // Without this, the browser shows its own bar at a moment of its choice.
    event.preventDefault();
    installEvent = event as InstallEvent;
    changed();
  });
  window.addEventListener("appinstalled", () => {
    installEvent = undefined;
    changed();
  });
}

/** An iPad says that it is a Mac, but a Mac has no touch screen. */
export const isApplePhone = ({
  userAgent,
  maxTouchPoints,
}: Pick<Navigator, "userAgent" | "maxTouchPoints">) =>
  /iPhone|iPad|iPod/.test(userAgent) ||
  (/Macintosh/.test(userAgent) && maxTouchPoints > 1);

/** Opened from the home screen, so it is installed already. */
export const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as { standalone?: boolean }).standalone === true;

/**
 * How this phone installs the app: "button" when the browser can ask, "steps" on an iPhone,
 * where only the person can do it. Null when it is installed, or cannot be.
 */
function wayToInstall(): "button" | "steps" | null {
  if (isInstalled()) return null;
  if (installEvent) return "button";
  return isApplePhone(navigator) ? "steps" : null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useInstall() {
  const way = useSyncExternalStore(subscribe, wayToInstall, () => null);
  const isDismissed = useSyncExternalStore(
    subscribe,
    () => readPhone(DISMISSED_KEY) !== null,
    () => true,
  );
  return { way, isDismissed };
}

export async function install() {
  const event = installEvent;
  // The browser allows one question for each event.
  installEvent = undefined;
  await event?.prompt();
  changed();
}

export function dismissInstall() {
  writePhone(DISMISSED_KEY, "yes");
  changed();
}
