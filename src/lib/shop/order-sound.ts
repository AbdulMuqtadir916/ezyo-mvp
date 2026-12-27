"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

let audio: AudioContext | undefined;

/** Two short notes. */
function ring() {
  if (audio?.state !== "running") return;
  [880, 1175].forEach((pitch, index) => {
    const start = audio!.currentTime + index * 0.25;
    const tone = new OscillatorNode(audio!, { frequency: pitch });
    const volume = new GainNode(audio!, { gain: 0 });
    volume.gain.setValueAtTime(0.4, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.6);
    tone.connect(volume).connect(audio!.destination);
    tone.start(start);
    tone.stop(start + 0.6);
  });
}

/** Browsers keep a page silent until the person has tapped it. */
function turnOn(changed: () => void) {
  const context = (audio ??= new AudioContext());
  const start = () => void context.resume();
  start();
  context.addEventListener("statechange", changed);
  document.addEventListener("click", start);
  return () => {
    context.removeEventListener("statechange", changed);
    document.removeEventListener("click", start);
    void context.suspend();
  };
}
const stayOff = () => () => {};

/**
 * Rings when an order comes in for this shop while Ezyo is open; a null shop stays silent.
 * In the background it leaves that to the notification, if this phone gets them.
 * Returns whether the browser lets it, which it does once the person has tapped the page.
 */
export function useOrderSound(
  shopId: string | null,
  waiting: { id: string }[] | undefined,
  hasNotifications: boolean,
) {
  const isOn = useSyncExternalStore(
    shopId === null ? stayOff : turnOn,
    () => audio?.state === "running",
    () => false,
  );

  const known = useRef<{ shopId: string; ids: Set<string> }>(undefined);
  useEffect(() => {
    if (shopId === null || !waiting) return;
    const before =
      known.current?.shopId === shopId ? known.current.ids : undefined;
    known.current = { shopId, ids: new Set(waiting.map(({ id }) => id)) };
    if (document.hidden && hasNotifications) return;
    if (before && waiting.some(({ id }) => !before.has(id))) ring();
  }, [shopId, waiting, hasNotifications]);

  return isOn;
}
