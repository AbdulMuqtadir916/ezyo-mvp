"use client";

import { ErrorState } from "@/components/error-state";

export default function ErrorPage(props: {
  error: unknown;
  retry: () => void;
}) {
  return <ErrorState {...props} />;
}
