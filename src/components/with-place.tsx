"use client";

import { MapPin } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";
import {
  LoadFailed,
  LoadingCards,
  NoFrame,
  type FrameComponent,
} from "@/components/signed-in";
import { Button } from "@/components/ui/button";
import { loadAddresses, useChosenId } from "@/lib/customer/addresses";
import { usePicked, whereTo, type DeliveryPlace } from "@/lib/customer/place";
import { useLoad } from "@/lib/use-load";

const NO_ADDRESSES = { all: [], chosen: null };

type WithPlaceProps = {
  frame?: FrameComponent;
  /** Shows until there is a place, instead of the question for one. */
  start?: ReactNode;
  children: (place: DeliveryPlace) => ReactNode;
};

/** For screens that depend on where to deliver. Nobody has to sign in to see them. */
export function WithPlace({
  frame: Frame = NoFrame,
  start,
  children,
}: WithPlaceProps) {
  const { status, profile, retry } = useAuth();
  const picked = usePicked();
  const chosenId = useChosenId();
  // Another address starts over, so that nothing shows for the one from before.
  const addresses = useLoad(
    profile && `${profile.id} ${chosenId}`,
    loadAddresses,
  );

  if (status === "error") {
    return (
      <Frame>
        <LoadFailed title="We could not load your profile" retry={retry} />
      </Frame>
    );
  }
  if (addresses.status === "error") {
    return (
      <Frame>
        <LoadFailed
          title="We could not load your addresses"
          retry={addresses.reload}
        />
      </Frame>
    );
  }
  if (status === "loading" || (profile && !addresses.data)) {
    return (
      <Frame>
        <LoadingCards />
      </Frame>
    );
  }

  const place = whereTo(addresses.data ?? NO_ADDRESSES, picked);
  if (place) return children(place);
  return (
    start ?? (
      <Frame>
        <EmptyState
          icon={MapPin}
          title="Where should shops deliver?"
          subtitle="Choose the place to see if this shop delivers there."
          action={
            <Button asChild>
              <Link href="/location">Choose location</Link>
            </Button>
          }
        />
      </Frame>
    )
  );
}
