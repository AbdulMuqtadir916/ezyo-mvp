"use client";

import { useSyncExternalStore } from "react";
import { readPhone, watchPhone, writePhone } from "@/lib/phone-storage";
import { SOUNDS, startSound, type SoundId } from "@/lib/sounds";

const STORAGE_KEY = "ezyo.sound.shop";
const DEFAULT: SoundId = "alarm";

/** One for the whole app: phones only allow a few. */
let audio: AudioContext | undefined;
/** How many parts of the app want to be heard now. */
let users = 0;
let playing: GainNode | undefined;
/** The last sound that someone tapped to hear it. */
let tried: GainNode | undefined;

/** The sound that was picked on this phone. */
export function chosenSound(): SoundId {
  const saved = readPhone(STORAGE_KEY);
  return saved !== null && Object.hasOwn(SOUNDS, saved)
    ? (saved as SoundId)
    : DEFAULT;
}

export const useChosenSound = () =>
  useSyncExternalStore(watchPhone, chosenSound, () => DEFAULT);

export const chooseSound = (id: SoundId) => writePhone(STORAGE_KEY, id);

function play(id: SoundId) {
  if (audio?.state !== "running") return;
  // Two at once would only be noise.
  playing?.disconnect();
  return (playing = startSound(audio, id));
}

/** Plays the chosen sound, if the browser lets the page. */
export const ring = () => play(chosenSound());

/** Plays the sound someone taps. The tap is also what lets the page make a sound at all. */
export async function tryOut(id: SoundId) {
  audio ??= new AudioContext();
  await audio.resume();
  tried = play(id);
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
    playing?.disconnect();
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
