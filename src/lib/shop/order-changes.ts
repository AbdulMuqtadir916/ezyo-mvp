"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useEffect, useEffectEvent } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useRegularly } from "@/lib/use-regularly";

const REOPEN_AFTER_MS = 5_000;

type Line = { listeners: Set<() => void>; close: () => void };

/** The live connections by topic. A topic has only one, however many parts of a page listen. */
const lines = new Map<string, Line>();
// It can only open again once it is closed.
let lastClosed: Promise<unknown> = Promise.resolve();

/** Calls the listener when something changed, until the function it returns is called. */
export function listenTo(topic: string, listener: () => void) {
  const line = lines.get(topic) ?? openLine(topic);
  lines.set(topic, line);
  line.listeners.add(listener);
  return () => {
    line.listeners.delete(listener);
    if (line.listeners.size > 0) return;
    lines.delete(topic);
    line.close();
  };
}

function openLine(topic: string): Line {
  const supabase = getSupabase();
  const listeners: Line["listeners"] = new Set();
  const changed = () => listeners.forEach((listener) => listener());
  let channel: RealtimeChannel | undefined;
  let reopen: ReturnType<typeof setTimeout>;
  let isClosed = false;

  async function open() {
    await lastClosed;
    // The server only lets people in who may see the orders, so it has to know the login.
    await supabase.realtime.setAuth();
    if (isClosed) return;
    const next = supabase.channel(topic, { config: { private: true } });
    channel = next;
    next.on("broadcast", { event: "changed" }, changed).subscribe((status) => {
      if (channel !== next) return;
      // Also after a lost connection: messages from that time are not sent again.
      if (status === "SUBSCRIBED") changed();
      // The server does this when the login ran out, for example while the phone slept.
      if (status === "CLOSED") {
        reopen = setTimeout(() => {
          leave();
          void open();
        }, REOPEN_AFTER_MS);
      }
    });
  }

  function leave() {
    const old = channel;
    channel = undefined;
    if (old) lastClosed = supabase.removeChannel(old);
  }

  void open();
  return {
    listeners,
    close: () => {
      isClosed = true;
      clearTimeout(reopen);
      leave();
    },
  };
}

/**
 * Calls back when an order is new or has changed. The topic is orders:<shop id> for a shop,
 * and customer:<profile id> for a customer; null waits. The live connection can be down
 * without telling us, so it also calls back every minute, and when the phone wakes up.
 */
export function useOrderChanges(topic: string | null, onChange: () => void) {
  const changed = useEffectEvent(onChange);
  useEffect(() => {
    if (topic !== null) return listenTo(topic, () => changed());
  }, [topic]);

  useRegularly(() => {
    if (topic !== null) onChange();
  });
}
