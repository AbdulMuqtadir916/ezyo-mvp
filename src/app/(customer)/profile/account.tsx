"use client";

import {
  ChevronRight,
  CircleAlert,
  MapPin,
  ReceiptText,
  ShieldCheck,
  Store,
  User,
} from "lucide-react";
import Link from "next/link";
import { AlertsCard } from "@/components/alerts-card";
import { useAuth } from "@/components/auth-provider";
import { CARD, CARD_LINK, IconCircle } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { InstallCard } from "@/components/install-card";
import { LogOutButton, Person } from "@/components/person";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Profile } from "@/lib/auth/complete-login";
import { cn } from "@/lib/utils";

export function Account() {
  const { status, profile, retry } = useAuth();

  switch (status) {
    case "loading":
      return (
        <div className="flex flex-col gap-4 p-4">
          <p role="status" className="sr-only">
            Loading
          </p>
          <Skeleton className="h-26" />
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
        <div className="flex flex-col gap-4 p-4">
          <Person />
          <Links profile={profile} />
          <AlertsCard why="We tell you when something happens with your orders." />
          <InstallCard
            isPermanent
            hasAlertsCard
            why="Open Ezyo with one tap."
          />
          <LogOutButton />
        </div>
      );
  }
}

function Links({ profile }: { profile: Profile }) {
  const links = [
    { href: "/orders", label: "Your orders", icon: ReceiptText },
    { href: "/address", label: "Your addresses", icon: MapPin },
    ...(profile.has_shop
      ? [{ href: "/shop", label: "My shop", icon: Store }]
      : []),
    ...(profile.is_super_admin
      ? [{ href: "/admin", label: "Admin", icon: ShieldCheck }]
      : []),
  ];
  return (
    <ul className={cn(CARD, "flex flex-col py-1")}>
      {links.map(({ href, label, icon }) => (
        <li key={href} className="border-b border-line last:border-0">
          <Link
            href={href}
            className={cn(
              CARD_LINK,
              "flex min-h-17 items-center gap-3 rounded-md",
            )}
          >
            <IconCircle icon={icon} />
            <span className="flex-1 text-heading-sm">{label}</span>
            <ChevronRight aria-hidden className="size-5 text-fg-secondary" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
