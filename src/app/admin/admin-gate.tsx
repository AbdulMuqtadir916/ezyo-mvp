"use client";

import { CircleAlert, Lock } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";
import { TopBar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Shows the admin screens to the Super Admin only. This is for the person using the
 * app; the database refuses everyone else by itself.
 */
export function AdminGate({ children }: { children: ReactNode }) {
  const { status, profile, retry } = useAuth();
  if (profile?.is_super_admin) return children;

  let state: ReactNode;
  if (status === "loading") {
    state = (
      <div aria-busy className="flex flex-col gap-3 p-4">
        <p role="status" className="sr-only">
          Loading
        </p>
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
    );
  } else if (status === "error") {
    state = (
      <EmptyState
        icon={CircleAlert}
        title="We could not load your profile"
        subtitle="Check your internet connection and try again."
        action={<Button onClick={retry}>Try again</Button>}
      />
    );
  } else if (status === "signed-out") {
    state = (
      <EmptyState
        icon={Lock}
        title="You are not logged in"
        subtitle="Log in with a Super Admin number."
        action={
          <Button asChild>
            <Link href="/login">Log in</Link>
          </Button>
        }
      />
    );
  } else {
    state = (
      <EmptyState
        icon={Lock}
        title="You can't open this"
        subtitle="Only the Ezyo team can use these screens."
        action={
          <Button asChild>
            <Link href="/">Go to Home</Link>
          </Button>
        }
      />
    );
  }

  return (
    <>
      <TopBar title="Admin" backHref="/" />
      <main className="flex flex-1 flex-col">{state}</main>
    </>
  );
}
