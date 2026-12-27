"use client";

import { CircleAlert, User } from "lucide-react";
import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Profile } from "@/lib/auth/complete-login";

/** Goes around the messages, on a page that only has its top bar once it is loaded. */
export type FrameComponent = ComponentType<{ children: ReactNode }>;

type SignedInProps = {
  /** Says why signing in helps here. */
  why: string;
  frame?: FrameComponent;
  children: (profile: Profile) => ReactNode;
};

/** Shows customer content to people who are signed in, and everyone else how to do that. */
export function SignedIn({
  why,
  frame: Frame = NoFrame,
  children,
}: SignedInProps) {
  const { status, profile, retry } = useAuth();

  switch (status) {
    case "loading":
      return (
        <Frame>
          <LoadingCards />
        </Frame>
      );
    case "error":
      return (
        <Frame>
          <LoadFailed title="We could not load your profile" retry={retry} />
        </Frame>
      );
    case "signed-out":
      return (
        <Frame>
          <EmptyState
            icon={User}
            title="You are not signed in"
            subtitle={why}
            action={
              <Button asChild>
                <Link href="/login">Sign in</Link>
              </Button>
            }
          />
        </Frame>
      );
    case "signed-in":
      return children(profile);
  }
}

export function NoFrame({ children }: { children: ReactNode }) {
  return children;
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
