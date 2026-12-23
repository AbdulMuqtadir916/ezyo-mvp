"use client";

import { useEffect, useEffectEvent } from "react";

const EVERY_MS = 60_000;

/** Calls back every minute, and when the phone wakes up or is online again. */
export function useRegularly(callBack: () => void) {
  const run = useEffectEvent(callBack);

  useEffect(() => {
    const timer = setInterval(() => run(), EVERY_MS);
    const wakeUp = () => {
      if (document.visibilityState === "visible") run();
    };
    document.addEventListener("visibilitychange", wakeUp);
    window.addEventListener("online", wakeUp);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", wakeUp);
      window.removeEventListener("online", wakeUp);
    };
  }, []);
}
