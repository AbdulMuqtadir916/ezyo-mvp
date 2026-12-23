"use client";

import { Check, MapPin, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EmptyState } from "@/components/empty-state";
import { LoadFailed, LoadingCards, SignedIn } from "@/components/signed-in";
import { Button } from "@/components/ui/button";
import { chooseAddress, loadAddresses } from "@/lib/customer/addresses";
import { useLoad } from "@/lib/use-load";
import { cn } from "@/lib/utils";

export function Addresses() {
  return (
    <SignedIn why="Log in to save your address.">
      {(profile) => <List profileId={profile.id} />}
    </SignedIn>
  );
}

function List({ profileId }: { profileId: string }) {
  const router = useRouter();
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

  const { all, chosen } = addresses.data;
  const add = (
    <Button asChild variant={chosen ? "secondary" : "primary"}>
      <Link href="/address/new">
        <Plus aria-hidden />
        Add address
      </Link>
    </Button>
  );
  if (!chosen) {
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
              aria-current={one === chosen ? "true" : undefined}
              onClick={() => {
                chooseAddress(one.id);
                router.push("/");
              }}
              className={cn(
                "flex min-h-20 w-full items-center gap-3 rounded-lg border bg-surface-1 p-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40",
                one === chosen ? "border-primary-500" : "border-line",
              )}
            >
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-heading-sm">{one.label}</span>
                <span className="line-clamp-2 text-body-md text-fg-secondary">
                  {[one.address, one.landmark].filter(Boolean).join(", ")}
                </span>
              </span>
              {one === chosen ? (
                <Check aria-hidden className="size-6 text-primary-500" />
              ) : null}
            </button>
          </li>
        ))}
      </ul>
      {add}
    </div>
  );
}
