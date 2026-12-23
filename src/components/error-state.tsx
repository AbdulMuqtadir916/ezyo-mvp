"use client";

import * as Sentry from "@sentry/nextjs";
import { CircleAlert } from "lucide-react";
import { useEffect } from "react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

type ErrorStateProps = {
  error: unknown;
  retry: () => void;
};

/** Reports the error to Sentry and lets the person try again. */
export function ErrorState({ error, retry }: ErrorStateProps) {
  useEffect(() => {
    // An error with a digest came from the server, which already reported it.
    const reportedByServer = error instanceof Error && "digest" in error;
    if (!reportedByServer) Sentry.captureException(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col">
      <EmptyState
        icon={CircleAlert}
        title="Something went wrong"
        subtitle="Check your internet connection and try again."
        action={<Button onClick={() => retry()}>Try again</Button>}
      />
    </main>
  );
}
