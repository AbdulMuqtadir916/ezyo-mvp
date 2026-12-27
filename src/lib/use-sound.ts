"use client";

import { useSyncExternalStore } from "react";
import { readPhone, watchPhone, writePhone } from "@/lib/phone-storage";
import { SOUNDS, startSound, type Playing, type SoundId } from "@/lib/sounds";

const STORAGE_KEY = "ezyo.sound.shop";
const DEFAULT: SoundId = "alarm";

/** One for the whole app: phones only allow a few. */
let audio: AudioContext | undefined;
/** How many parts of the app want to be heard now. */
let users = 0;
/** The sound of a real order. */
let ringing: Playing | undefined;
/** The last sound that someone tapped to hear it. */
let tried: Playing | undefined;
/** Goes up when that one has to end, so that it does not start late either. */
let tries = 0;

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

const play = (id: SoundId, earliest?: number) =>
  audio?.state === "running" ? startSound(audio, id, earliest) : undefined;

/** Plays the chosen sound from the start, if the browser lets the page. */
export function ring() {
  // A real order goes first.
  stopTrying();
  ringing?.end();
  ringing = play(chosenSound());
}

/**
 * Plays the sound someone taps, after one for a real order that still rings. The tap is also
 * what lets the page make a sound at all.
 */
export async function tryOut(id: SoundId) {
  stopTrying();
  const mine = tries;
  audio ??= new AudioContext();
  await audio.resume();
  // Not when another one was tapped by now, an order came in, or the sheet has closed.
  if (mine === tries) tried = play(id, ringing?.until);
}

/** Ends the sound that was tried. One for a real order goes on. */
export function stopTrying() {
  tries++;
  tried?.end();
  tried = undefined;
}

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
    ringing?.end();
    ringing = undefined;
    stopTrying();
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
