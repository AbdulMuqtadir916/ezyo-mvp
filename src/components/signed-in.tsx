"use client";

import { CircleAlert, User } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Profile } from "@/lib/auth/complete-login";

type SignedInProps = {
  /** Says why logging in helps here. */
  why: string;
  children: (profile: Profile) => ReactNode;
};

/** Shows customer content after login, and the way to log in before it. */
export function SignedIn({ why, children }: SignedInProps) {
  const { status, profile, retry } = useAuth();

  switch (status) {
    case "loading":
      return <LoadingCards />;
    case "error":
      return (
        <LoadFailed title="We could not load your profile" retry={retry} />
      );
    case "signed-out":
      return (
        <EmptyState
          icon={User}
          title="You are not logged in"
          subtitle={why}
          action={
            <Button asChild>
              <Link href="/login">Log in</Link>
            </Button>
          }
        />
      );
    case "signed-in":
      return children(profile);
  }
}

export function LoadingCards() {
  return (
    <div aria-busy className="flex flex-col gap-3 p-4">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-20" />
      <Skeleton className="h-20" />
      <Skeleton className="h-20" />
    </div>
  );
}

type LoadFailedProps = { title: string; retry: () => void };

export function LoadFailed({ title, retry }: LoadFailedProps) {
  return (
    <EmptyState
      icon={CircleAlert}
      title={title}
      subtitle="Check your internet connection and try again."
      action={<Button onClick={retry}>Try again</Button>}
    />
  );
}
