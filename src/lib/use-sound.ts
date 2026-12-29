"use client";

import { useSyncExternalStore } from "react";
import { readPhone, watchPhone, writePhone } from "@/lib/phone-storage";
import {
  loadSound,
  startSound,
  type Playing,
  type SoundId,
} from "@/lib/sounds";

/** A shop hears about new orders, and a customer about changes of their own. */
export type Side = "shop" | "customer";

/** What each side can pick from. It starts with the first. */
export const SOUNDS_FOR: Record<Side, SoundId[]> = {
  shop: ["alarm", "siren", "ezyo", "bell", "door", "wood"],
  customer: ["ezyo", "bell", "door", "wood"],
};
const storageKey = (side: Side) => `ezyo.sound.${side}`;

/** One for the whole app: phones only allow a few. */
let audio: AudioContext | undefined;
/** How many parts of the app want to be heard now. */
let users = 0;
/** The last sound of a real order, for each side. */
let ringing: Partial<Record<Side, Playing>> = {};
/** When the last of them started, on the clock of the context. */
let rangAt = 0;
/** The last sound that someone tapped to hear it. */
let tried: Playing | undefined;
/** Goes up when that one has to end, so that it does not start late either. */
let tries = 0;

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

const play = (id: SoundId, earliest?: number) =>
  audio?.state === "running" ? startSound(audio, id, earliest) : undefined;

/** Gets the file of the chosen sound, if it has one. Without it, the alarm rings instead. */
function prepare(side: Side) {
  if (audio) loadSound(audio, chosenSound(side)).catch(() => {});
}

/** Plays the chosen sound from the start, if the browser lets the page. */
export function ring(side: Side) {
  // A real order goes first. The alarm of a shop goes on for a customer's sound.
  stopTrying();
  ringing[side]?.end();
  ringing[side] = play(chosenSound(side));
  rangAt = audio?.currentTime ?? 0;
  // For the next one, if there was no connection before.
  prepare(side);
}

/** Ends what rings for real orders. */
function stopRinging() {
  Object.values(ringing).forEach((sound) => sound?.end());
  ringing = {};
}

/**
 * Plays the sound someone taps, after one for a real order that still rings. The tap is also
 * what lets the page make a sound at all. Fails when the file of the sound can't be loaded.
 */
export async function tryOut(id: SoundId) {
  stopTrying();
  const mine = tries;
  audio ??= new AudioContext();
  await Promise.all([audio.resume(), loadSound(audio, id)]);
  // Not when another one was tapped by now, an order came in, or the sheet has closed.
  if (mine !== tries) return;
  const ends = Object.values(ringing).map((sound) => sound?.until ?? 0);
  tried = play(id, Math.max(0, ...ends));
}

/** Ends the sound that was tried. One for a real order goes on. */
export function stopTrying() {
  tries++;
  tried?.end();
  tried = undefined;
}

/** Browsers keep a page silent until the person has tapped it. Exported for the tests. */
export function turnOn(changed: () => void) {
  const context = (audio ??= new AudioContext());
  const start = () => void context.resume();
  const tap = () => {
    start();
    // Whoever taps has noticed. Not in the first second: that tap was meant for something else.
    if (context.currentTime > rangAt + 1) stopRinging();
  };
  users++;
  if (users === 1) prepare("shop");
  start();
  context.addEventListener("statechange", changed);
  document.addEventListener("click", tap);
  return () => {
    users--;
    context.removeEventListener("statechange", changed);
    document.removeEventListener("click", tap);
    if (users > 0) return;
    // Or the rest of it is heard the next time.
    stopRinging();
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
