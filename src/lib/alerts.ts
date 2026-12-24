"use client";

import * as Sentry from "@sentry/nextjs";
import { useSyncExternalStore } from "react";
import { getFirebaseApp } from "@/lib/firebase/client";
import { isApplePhone, isInstalled } from "@/lib/install";
import { readPhone, writePhone } from "@/lib/phone-storage";
import { getSupabase } from "@/lib/supabase/client";

const VAPID_KEY = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
/** The push token of this phone, once the database has it for the person logged in. */
const TOKEN_KEY = "ezyo.device-token";
/** Logging out does not wait longer than this for the internet. */
const FORGET_MS = 3_000;

/**
 * "install": an iPhone only has alerts for an app on the home screen. "blocked": only the
 * person can allow them again, in the settings of the browser.
 */
export type Alerts = "install" | "ask" | "blocked" | "on";

let saving: Promise<void> | undefined;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

const isPossible = () =>
  Boolean(VAPID_KEY) &&
  "Notification" in window &&
  "serviceWorker" in navigator &&
  "PushManager" in window;

/** Null while it is not known, and where alerts are not possible. */
function current(): Alerts | null {
  if (!VAPID_KEY) return null;
  if (isApplePhone(navigator) && !isInstalled()) return "install";
  if (!isPossible()) return null;
  if (Notification.permission === "denied") return "blocked";
  if (Notification.permission === "default") return "ask";
  if (readPhone(TOKEN_KEY)) return "on";
  return saving ? null : "ask";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // The person may come back from the settings.
  document.addEventListener("visibilitychange", listener);
  return () => {
    listeners.delete(listener);
    document.removeEventListener("visibilitychange", listener);
  };
}

export const useAlerts = () =>
  useSyncExternalStore(subscribe, current, () => null);

/** Asks the person, and saves this phone. Call it from a tap, or an iPhone does not ask. */
export async function turnOnAlerts() {
  const permission = await Notification.requestPermission();
  if (permission === "granted") await saveDevice();
  changed();
}

/** After login: the token can have changed, or someone else has logged in. */
export async function keepAlerts() {
  if (!isPossible() || Notification.permission !== "granted") return;
  try {
    await saveDevice();
  } catch (error) {
    // The card offers to try again.
    Sentry.captureException(error);
  }
}

function saveDevice() {
  saving ??= (async () => {
    await navigator.serviceWorker.register("/sw.js");
    const { getMessaging, getToken } = await import("firebase/messaging");
    const token = await getToken(getMessaging(getFirebaseApp()), {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: await navigator.serviceWorker.ready,
    });
    await getSupabase().rpc("register_device", { token }).throwOnError();
    const old = readPhone(TOKEN_KEY);
    writePhone(TOKEN_KEY, token);
    // One row for each phone.
    if (old && old !== token) await removeRow(old);
  })().finally(() => {
    saving = undefined;
    changed();
  });
  return saving;
}

const removeRow = async (token: string) => {
  await getSupabase().from("device").delete().eq("fcm_token", token);
};

/** Before logging out, so the alerts of this person do not show up on this phone any more. */
export async function forgetDevice() {
  const forget = async () => {
    await saving?.catch(() => {});
    const token = readPhone(TOKEN_KEY);
    if (!token) return;
    writePhone(TOKEN_KEY, null);
    // This part works without internet. The row then goes at the next alert.
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    await Promise.all([subscription?.unsubscribe(), removeRow(token)]);
  };
  await Promise.race([
    forget().catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, FORGET_MS)),
  ]);
  changed();
}
