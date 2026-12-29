"use client";

import { useEffect, useEffectEvent } from "react";

/** Calls back when public/sw.js asks or says something. */
export function useWorkerMessages(onMessage: (event: MessageEvent) => void) {
  const receive = useEffectEvent(onMessage);
  useEffect(() => {
    const { serviceWorker } = navigator;
    const listen = (event: MessageEvent) => receive(event);
    serviceWorker?.addEventListener("message", listen);
    return () => serviceWorker?.removeEventListener("message", listen);
  }, []);
}
