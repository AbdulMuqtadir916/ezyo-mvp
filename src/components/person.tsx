"use client";

import { LogOut, Pencil, User } from "lucide-react";
import { useState } from "react";
import { QuestionSheet } from "@/app/shop/question-sheet";
import { useAuth } from "@/components/auth-provider";
import { CARD } from "@/components/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveName } from "@/lib/customer/profile";
import { cn } from "@/lib/utils";

/** Who is logged in. Someone who is more than a customer reads it under the name. */
export function Person() {
  const { profile } = useAuth();
  const [isEditing, setEditing] = useState(false);
  if (!profile) return null;
  const { id, name, phone, is_super_admin, job } = profile;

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
      <div className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere">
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
      <Button
        variant="secondary"
        size="icon"
        aria-label={name ? "Change your name" : "Add your name"}
        onClick={() => setEditing(true)}
      >
        <Pencil aria-hidden />
      </Button>
      {isEditing ? (
        <NameSheet
          profileId={id}
          start={name ?? ""}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </section>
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
