"use client";

import { CircleAlert, User } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/components/auth-provider";
import { AlertsCard } from "@/components/alerts-card";
import { EmptyState } from "@/components/empty-state";
import { InstallCard } from "@/components/install-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function Account() {
  const { status, profile, retry, logOut } = useAuth();

  switch (status) {
    case "loading":
      return (
        <div className="flex flex-col gap-4 p-4">
          <p role="status" className="sr-only">
            Loading
          </p>
          <Skeleton className="h-20" />
          <Skeleton className="h-13" />
        </div>
      );
    case "error":
      return (
        <EmptyState
          icon={CircleAlert}
          title="We could not load your profile"
          subtitle="Check your internet connection and try again."
          action={<Button onClick={retry}>Try again</Button>}
        />
      );
    case "signed-out":
      return (
        <EmptyState
          icon={User}
          title="You are not logged in"
          subtitle="Log in with your mobile number to order."
          action={
            <Button asChild>
              <Link href="/login">Log in</Link>
            </Button>
          }
        />
      );
    case "signed-in":
      return (
        <div className="flex flex-col gap-6 p-4">
          <div className="rounded-lg border border-line bg-surface-1 p-4">
            {profile.name ? (
              <p className="text-heading-md">{profile.name}</p>
            ) : null}
            <p className="text-body-lg">{profile.phone}</p>
          </div>
          <AlertsCard why="We tell you when something happens with your orders.">
            <InstallCard isPermanent why="Open Ezyo with one tap." />
          </AlertsCard>
          <Button variant="secondary" onClick={() => void logOut()}>
            Log out
          </Button>
        </div>
      );
  }
}
