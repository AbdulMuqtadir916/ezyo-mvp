"use client";

import { MapPin } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/empty-state";
import {
  LoadFailed,
  LoadingCards,
  NoFrame,
  SignedIn,
  type FrameComponent,
} from "@/components/signed-in";
import { Button } from "@/components/ui/button";
import { loadAddresses, type Address } from "@/lib/customer/addresses";
import { useLoad } from "@/lib/use-load";

type WithAddressProps = {
  frame?: FrameComponent;
  children: (address: Address) => ReactNode;
};

/** For screens that depend on where to deliver: asks for a login and an address first. */
export function WithAddress({ frame, children }: WithAddressProps) {
  return (
    <SignedIn
      why="Sign in with your mobile number to see the shops near you."
      frame={frame}
    >
      {(profile) => (
        <Chosen profileId={profile.id} frame={frame}>
          {children}
        </Chosen>
      )}
    </SignedIn>
  );
}

function Chosen({
  profileId,
  frame: Frame = NoFrame,
  children,
}: WithAddressProps & { profileId: string }) {
  const addresses = useLoad(profileId, loadAddresses);

  if (addresses.status === "loading") {
    return (
      <Frame>
        <LoadingCards />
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

  const { chosen } = addresses.data;
  if (chosen) return children(chosen);
  return (
    <Frame>
      <EmptyState
        icon={MapPin}
        title="Where should shops deliver?"
        subtitle="Add your address to see the shops that deliver to you."
        action={
          <Button asChild>
            <Link href="/address/new">Add address</Link>
          </Button>
        }
      />
    </Frame>
  );
}
