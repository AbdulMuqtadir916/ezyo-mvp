import { connection } from "next/server";
import { Suspense } from "react";

// Temporary, for issue #7. Remove before merging.
async function Broken(): Promise<null> {
  await connection();
  throw new Error("Ezyo test error from the server");
}

export default function SentryServerTestPage() {
  return (
    <Suspense>
      <Broken />
    </Suspense>
  );
}
