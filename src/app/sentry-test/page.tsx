"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";

// Temporary, for issue #7. Remove before merging.
export default function SentryTestPage() {
  const [broken, setBroken] = useState(false);
  if (broken) throw new Error("Ezyo test error from the browser");

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4">
      <Button onClick={() => setBroken(true)}>Browser error</Button>
      <Button asChild variant="secondary">
        <Link href="/sentry-test/server" prefetch={false}>
          Server error
        </Link>
      </Button>
    </main>
  );
}
