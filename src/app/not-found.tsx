import { SearchX } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col">
      <EmptyState
        icon={SearchX}
        title="We can't find that page"
        subtitle="The link may be old or typed wrong."
        action={
          <Button asChild>
            <Link href="/">Go to Home</Link>
          </Button>
        }
      />
    </main>
  );
}
