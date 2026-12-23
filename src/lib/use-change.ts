"use client";

import * as Sentry from "@sentry/nextjs";
import { useState } from "react";
import { describeError } from "@/lib/supabase/describe-error";

/** Runs one change at a time, and keeps what went wrong in words for the person. */
export function useChange() {
  const [running, setRunning] = useState<string>();
  const [failure, setFailure] = useState<string>();

  /** The name says which button is busy. True when the change is saved. */
  async function run(name: string, change: () => Promise<unknown>) {
    if (running !== undefined) return false;
    setRunning(name);
    setFailure(undefined);
    try {
      await change();
      return true;
    } catch (reason) {
      const { message, unexpected } = describeError(reason);
      if (unexpected) Sentry.captureException(reason);
      setFailure(message);
      return false;
    } finally {
      setRunning(undefined);
    }
  }

  return { running, failure, run };
}
