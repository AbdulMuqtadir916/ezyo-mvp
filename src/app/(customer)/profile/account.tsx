"use client";

import {
  ChevronRight,
  CircleAlert,
  LogOut,
  MapPin,
  Pencil,
  ReceiptText,
  ShieldCheck,
  Store,
  User,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { QuestionSheet } from "@/app/shop/question-sheet";
import { AlertsCard } from "@/components/alerts-card";
import { useAuth } from "@/components/auth-provider";
import { CARD, CARD_LINK, IconCircle } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { InstallCard } from "@/components/install-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { Profile } from "@/lib/auth/complete-login";
import { saveName } from "@/lib/customer/profile";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";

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
        <div className="flex flex-col gap-4 p-4">
          <Person profile={profile} />
          <Links profile={profile} />
          <AlertsCard why="We tell you when something happens with your orders." />
          <InstallCard
            isPermanent
            hasAlertsCard
            why="Open Ezyo with one tap."
          />
          <Button
            variant="secondary"
            className="bg-app"
            onClick={() => void logOut()}
          >
            <LogOut aria-hidden />
            Log out
          </Button>
        </div>
      );
  }
}

function Person({ profile }: { profile: Profile }) {
  const { id, name, phone } = profile;
  const [isEditing, setEditing] = useState(false);
  return (
    <>
      <div className="theme-navy flex items-center gap-4 rounded-xl bg-app p-5">
        <span
          aria-hidden
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary-500 text-heading-xl text-on-primary"
        >
          {name ? (
            [...name.trim()][0]?.toUpperCase()
          ) : (
            <User className="size-6" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-heading-lg wrap-anywhere">
            {name ?? "Add your name"}
          </p>
          <p className="text-body-md text-fg-secondary">{formatPhone(phone)}</p>
        </div>
        <Button
          variant="secondary"
          size="icon"
          aria-label="Change your name"
          onClick={() => setEditing(true)}
        >
          <Pencil aria-hidden />
        </Button>
      </div>
      {isEditing ? (
        <NameSheet
          profileId={id}
          start={name ?? ""}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </>
  );
}

type NameSheetProps = {
  profileId: string;
  start: string;
  onClose: () => void;
};

function NameSheet({ profileId, start, onClose }: NameSheetProps) {
  const { setName } = useAuth();
  const [text, setText] = useState(start);
  const name = text.trim();
  return (
    <QuestionSheet
      title="Your name"
      button="Save"
      save={
        name
          ? async () => {
              await saveName(profileId, name);
              setName(name);
            }
          : undefined
      }
      onClose={onClose}
    >
      {(isChecked) => (
        <Input
          label="Name, as shops see it"
          autoComplete="name"
          maxLength={60}
          value={text}
          onChange={(event) => setText(event.target.value)}
          error={isChecked && !name ? "Enter your name." : undefined}
        />
      )}
    </QuestionSheet>
  );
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
