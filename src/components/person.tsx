"use client";

import { LogOut, Pencil, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ComponentProps } from "react";
import { QuestionSheet } from "@/app/shop/question-sheet";
import { useAuth } from "@/components/auth-provider";
import { CARD } from "@/components/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveName } from "@/lib/customer/profile";
import { cn } from "@/lib/utils";

/** Who is signed in. A wide screen has the button to sign out here too. */
export function Person() {
  const { profile } = useAuth();
  const [isEditing, setEditing] = useState(false);
  if (!profile) return null;
  const { id, name, phone } = profile;

  return (
    <section
      aria-label="You"
      className={cn(CARD, "flex items-center gap-4 p-5 md:p-6")}
    >
      <span
        aria-hidden
        className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary-500 text-heading-xl text-on-primary md:size-20 md:text-display"
      >
        {name ? (
          [...name.trim()][0]?.toUpperCase()
        ) : (
          <User className="size-7 md:size-9" />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere">
        <p className="text-heading-lg md:text-heading-xl">{name || phone}</p>
        {name ? (
          <p className="text-body-md text-fg-secondary md:text-body-lg">
            {phone}
          </p>
        ) : null}
      </div>
      <Button
        variant="secondary"
        size="icon"
        className="md:hidden"
        aria-label={name ? "Change your name" : "Add your name"}
        onClick={() => setEditing(true)}
      >
        <Pencil aria-hidden />
      </Button>
      <div className="flex gap-3 max-md:hidden">
        <Button variant="secondary" size="md" onClick={() => setEditing(true)}>
          <Pencil aria-hidden />
          {name ? "Change name" : "Add name"}
        </Button>
        <SignOutButton size="md" />
      </div>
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

type SignOutButtonProps = Pick<
  ComponentProps<typeof Button>,
  "size" | "className"
>;

/** Leads to Home: the page it is on is only for people who are signed in. */
export function SignOutButton(props: SignOutButtonProps) {
  const { logOut } = useAuth();
  const router = useRouter();

  async function signOut() {
    await logOut();
    router.replace("/");
  }

  return (
    <Button variant="secondary" onClick={() => void signOut()} {...props}>
      <LogOut aria-hidden />
      Sign out
    </Button>
  );
}
