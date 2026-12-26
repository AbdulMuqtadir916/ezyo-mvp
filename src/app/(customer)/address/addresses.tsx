"use client";

import { BriefcaseBusiness, Check, House, MapPin, Plus } from "lucide-react";
import Link from "next/link";
import { CARD, CARD_LINK, IconCircle } from "@/components/card";
import { EmptyState } from "@/components/empty-state";
import { LoadFailed, LoadingCards, SignedIn } from "@/components/signed-in";
import { Button } from "@/components/ui/button";
import {
  chooseAddress,
  loadAddresses,
  type Address,
} from "@/lib/customer/addresses";
import { onTheWay } from "@/lib/customer/on-the-way";
import { addressInUse, usePicked } from "@/lib/customer/place";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";
import { useAfterAddress } from "./use-after-address";

export function Addresses() {
  return (
    <SignedIn why="Sign in to save your address.">
      {(profile) => <List profileId={profile.id} />}
    </SignedIn>
  );
}

function List({ profileId }: { profileId: string }) {
  const { orderAt, goOn } = useAfterAddress();
  const picked = usePicked();
  const addresses = useLoad(profileId, loadAddresses);

  if (addresses.status === "loading") return <LoadingCards />;
  if (addresses.status === "error") {
    return (
      <LoadFailed
        title="We could not load your addresses"
        retry={addresses.reload}
      />
    );
  }

  const { all } = addresses.data;
  const inUse = addressInUse(addresses.data, picked);
  const isEmpty = all.length === 0;
  const add = (
    <Button
      asChild
      variant={isEmpty ? "primary" : "secondary"}
      className={isEmpty ? undefined : "bg-app"}
    >
      <Link href={onTheWay("/address/new", orderAt)} replace={orderAt !== null}>
        <Plus aria-hidden />
        Add address
      </Link>
    </Button>
  );
  if (isEmpty) {
    return (
      <EmptyState
        icon={MapPin}
        title="No address yet"
        subtitle="Add one to see the shops that deliver to you."
        action={add}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3 p-4">
      <ul className="flex flex-col gap-3">
        {all.map((one) => (
          <li key={one.id}>
            <button
              type="button"
              aria-current={one === inUse ? "true" : undefined}
              onClick={() => {
                chooseAddress(one.id);
                goOn();
              }}
              className={cn(
                CARD,
                CARD_LINK,
                "flex w-full items-center gap-3 border text-left",
                one === inUse ? "border-primary-500" : "border-transparent",
              )}
            >
              <AddressLines address={one} isChosen={one === inUse} />
            </button>
          </li>
        ))}
      </ul>
      {add}
    </div>
  );
}

type AddressLinesProps = { address: Address; isChosen: boolean };

/** What a card says about an address. */
export function AddressLines({ address, isChosen }: AddressLinesProps) {
  const { label, address: text, landmark } = address;
  const icon = /\bhome\b/i.test(label)
    ? House
    : /\b(work|office)\b/i.test(label)
      ? BriefcaseBusiness
      : MapPin;
  return (
    <>
      <IconCircle icon={icon} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="line-clamp-2 text-heading-sm wrap-anywhere">
          {label}
        </span>
        <span className="line-clamp-2 text-body-md text-fg-secondary">
          {[text, landmark].filter(Boolean).join(", ")}
        </span>
      </span>
      {isChosen ? (
        <Check aria-hidden className="size-6 shrink-0 text-fg-brand" />
      ) : null}
    </>
  );
}
