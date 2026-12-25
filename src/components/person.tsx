"use client";

import { LogOut, User } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { CARD } from "@/components/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Who is logged in. Someone who is more than a customer reads it under the name. */
export function Person() {
  const { profile } = useAuth();
  if (!profile) return null;
  const { name, phone, is_super_admin, job } = profile;

  return (
    <section
      aria-label="You"
      className={cn(CARD, "flex items-center gap-4 p-5")}
    >
      <span
        aria-hidden
        className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary-500 text-heading-xl text-on-primary"
      >
        {name ? (
          [...name.trim()][0]?.toUpperCase()
        ) : (
          <User className="size-7" />
        )}
      </span>
      <div className="flex min-w-0 flex-col gap-1 wrap-anywhere">
        <p className="text-heading-lg">{name || phone}</p>
        {[is_super_admin ? "Super Admin" : null, job].map((role) =>
          role ? (
            <p key={role} className="text-label-lg text-fg-brand">
              {role}
            </p>
          ) : null,
        )}
        {name ? (
          <p className="text-body-md text-fg-secondary">{phone}</p>
        ) : null}
      </div>
    </section>
  );
}

export function LogOutButton() {
  const { logOut } = useAuth();

  return (
    <Button
      variant="secondary"
      className="bg-app"
      onClick={() => void logOut()}
    >
      <LogOut aria-hidden />
      Log out
    </Button>
  );
}
