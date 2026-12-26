"use client";

import { useSyncExternalStore } from "react";
import { readPhone, watchPhone, writePhone } from "@/lib/phone-storage";
import { startSound, type SoundId } from "@/lib/sounds";

/** A shop hears about new orders, and a customer about changes of their own. */
export type Side = "shop" | "customer";

/** What each side can pick from. It starts with the first. */
export const SOUNDS_FOR: Record<Side, SoundId[]> = {
  shop: ["alarm", "ezyo", "bell", "door", "wood"],
  customer: ["ezyo", "bell", "door", "wood"],
};
const storageKey = (side: Side) => `ezyo.sound.${side}`;

/** One for the whole app: phones only allow a few. */
let audio: AudioContext | undefined;
/** How many parts of the app want to be heard now. */
let users = 0;
const playing: Partial<Record<Side, GainNode>> = {};
/** The last sound that someone tapped to hear it. */
let tried: GainNode | undefined;

/** The sound that was picked on this phone. */
export function chosenSound(side: Side): SoundId {
  const saved = readPhone(storageKey(side));
  const sounds = SOUNDS_FOR[side];
  return sounds.find((id) => id === saved) ?? sounds[0];
}

export const useChosenSound = (side: Side) =>
  useSyncExternalStore(
    watchPhone,
    () => chosenSound(side),
    () => SOUNDS_FOR[side][0],
  );

export const chooseSound = (side: Side, id: SoundId) =>
  writePhone(storageKey(side), id);

function play(side: Side, id: SoundId) {
  if (audio?.state !== "running") return;
  // Starts again instead of twice at once. The alarm of a shop goes on for a customer's sound.
  playing[side]?.disconnect();
  return (playing[side] = startSound(audio, id));
}

/** Plays the chosen sound, if the browser lets the page. */
export const ring = (side: Side) => play(side, chosenSound(side));

/** Plays the sound someone taps. The tap is also what lets the page make a sound at all. */
export async function tryOut(side: Side, id: SoundId) {
  audio ??= new AudioContext();
  await audio.resume();
  tried = play(side, id);
}

/** Ends the sound that was tried. One for a real order goes on. */
export const stopTrying = () => tried?.disconnect();

/** Browsers keep a page silent until the person has tapped it. */
function turnOn(changed: () => void) {
  const context = (audio ??= new AudioContext());
  const start = () => void context.resume();
  users++;
  start();
  context.addEventListener("statechange", changed);
  document.addEventListener("click", start);
  return () => {
    users--;
    context.removeEventListener("statechange", changed);
    document.removeEventListener("click", start);
    if (users > 0) return;
    // Or the rest of it is heard the next time.
    Object.values(playing).forEach((sound) => sound.disconnect());
    void context.suspend();
  };
}
const stayOff = () => () => {};

/**
 * Keeps the page ready to ring. Returns whether the browser lets it, which it does once the
 * person has tapped the page.
 */
export const useCanRing = (isWanted: boolean) =>
  useSyncExternalStore(
    isWanted ? turnOn : stayOff,
    () => isWanted && audio?.state === "running",
    () => false,
  );
