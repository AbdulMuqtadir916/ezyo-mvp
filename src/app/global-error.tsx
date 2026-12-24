"use client";

import { ErrorState } from "@/components/error-state";
import "./globals.css";

/** Shown when the root layout itself fails, so it brings its own html and body. */
export default function GlobalError(props: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="en">
      <body className="theme-light">
        <title>Something went wrong | Ezyo</title>
        <ErrorState {...props} />
      </body>
    </html>
  );
}
