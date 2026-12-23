"use client";

import * as Sentry from "@sentry/nextjs";
import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { describeError } from "@/lib/supabase/describe-error";

type Answer<T> = { key: string; data: T } | { key: string; failed: true };

export type Loaded<T> = { reload: () => void } & (
  | { status: "loading"; data?: undefined }
  | { status: "error"; data?: undefined }
  | { status: "ready"; data: T }
);

/**
 * Loads what a screen shows. It loads again when the key changes, after reload(), and when
 * the person comes back to the screen: Next.js keeps a screen we leave (cacheComponents),
 * but runs its effects again. Until the new answer is there, the old one stays on screen.
 * A null key waits.
 */
export function useLoad<T>(
  key: string | null,
  load: () => Promise<T>,
): Loaded<T> {
  const [answer, setAnswer] = useState<Answer<T>>();
  const [attempt, setAttempt] = useState(0);
  const start = useEffectEvent(load);

  useEffect(() => {
    if (key === null) return;
    let wanted = true;
    start().then(
      (data) => {
        if (wanted) setAnswer({ key, data });
      },
      (error) => {
        if (!wanted) return;
        if (describeError(error).unexpected) Sentry.captureException(error);
        setAnswer({ key, failed: true });
      },
    );
    return () => {
      wanted = false;
    };
  }, [key, attempt]);

  const reload = useCallback(() => {
    setAnswer((old) => (old && "failed" in old ? undefined : old));
    setAttempt((count) => count + 1);
  }, []);

  if (key === null || answer?.key !== key) return { status: "loading", reload };
  if ("failed" in answer) return { status: "error", reload };
  return { status: "ready", data: answer.data, reload };
}
