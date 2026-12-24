"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useEffect, useEffectEvent, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";

const EVERY_MS = 60_000;
const REOPEN_AFTER_MS = 5_000;

// A topic has one channel. It can only open again once it is closed.
let lastClosed: Promise<unknown> = Promise.resolve();

/**
 * Calls back when an order is new or has changed. The topic is orders:<shop id> for a shop,
 * and customer:<profile id> for a customer. The live connection can be down without telling
 * us, so it also calls back every minute, and when the phone wakes up.
 */
export function useOrderChanges(topic: string, onChange: () => void) {
  const changed = useEffectEvent(onChange);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const supabase = getSupabase();
    let channel: RealtimeChannel | undefined;
    let reopen: ReturnType<typeof setTimeout>;
    let isLeft = false;

    async function listen() {
      await lastClosed;
      // The server only lets people in who may see the orders, so it has to know the login.
      await supabase.realtime.setAuth();
      if (isLeft) return;
      channel = supabase
        .channel(topic, { config: { private: true } })
        .on("broadcast", { event: "changed" }, () => changed())
        .subscribe((status) => {
          // Also after a lost connection: messages from that time are not sent again.
          if (status === "SUBSCRIBED") changed();
          // The server does this when the login ran out, for example while the phone slept.
          if (status === "CLOSED" && !isLeft) {
            reopen = setTimeout(
              () => setAttempt((count) => count + 1),
              REOPEN_AFTER_MS,
            );
          }
        });
    }
    void listen();
    return () => {
      isLeft = true;
      clearTimeout(reopen);
      if (channel) lastClosed = supabase.removeChannel(channel);
    };
  }, [topic, attempt]);

  useEffect(() => {
    const timer = setInterval(() => changed(), EVERY_MS);
    const wakeUp = () => {
      if (document.visibilityState === "visible") changed();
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
