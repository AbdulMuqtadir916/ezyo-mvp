"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Order } from "./orders";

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
 * Rings when an order comes in while this screen is open. Returns whether the browser lets
 * it, which it does once the person has tapped the page.
 */
export function useOrderSound(open: Order[] | undefined, wanted: boolean) {
  const isOn = useSyncExternalStore(
    wanted ? turnOn : stayOff,
    () => audio?.state === "running",
    () => false,
  );

  const known = useRef<Set<string>>(undefined);
  useEffect(() => {
    if (!open) return;
    const before = known.current;
    known.current = new Set(open.map(({ id }) => id));
    const isNews = open.some(
      ({ id, status }) => status === "new" && !before?.has(id),
    );
    if (wanted && before && isNews) ring();
  }, [open, wanted]);

  return isOn;
}
