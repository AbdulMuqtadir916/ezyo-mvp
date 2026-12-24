"use client";

import { CircleAlert, Lock, Store } from "lucide-react";
import Link from "next/link";
import { createContext, use, type ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";
import { TopBar } from "@/components/top-bar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  loadMyShop,
  type MyShop,
  type ShopPermission,
} from "@/lib/shop/my-shop";
import { useLoad, type Loaded } from "@/lib/use-load";

const ShopContext = createContext<Loaded<MyShop | null> | null>(null);

/** Finds the shop of the person logged in, once for all seller screens. */
export function ShopProvider({ children }: { children: ReactNode }) {
  const profileId = useAuth().profile?.id ?? null;
  const shop = useLoad(profileId, async () =>
    profileId ? loadMyShop(profileId) : null,
  );

  return <ShopContext value={shop}>{children}</ShopContext>;
}

type ShopGateProps = {
  title: string;
  backHref: string;
  /** The screen opens for people who have one of these, or only for the owner. */
  needs: ShopPermission[] | "owner";
  children: (shop: MyShop) => ReactNode;
};

/** Shows a seller screen to people who may use it, and says why to everyone else. */
export function ShopGate({ title, backHref, needs, children }: ShopGateProps) {
  const auth = useAuth();
  const shop = use(ShopContext);
  if (!shop) throw new Error("ShopGate needs ShopProvider above it");

  if (
    auth.status === "signed-in" &&
    shop.data &&
    (needs === "owner" ? shop.data.isOwner : needs.some(shop.data.can))
  ) {
    return children(shop.data);
  }

  let state: ReactNode;
  if (auth.status === "signed-out") {
    state = (
      <EmptyState
        icon={Store}
        title="You are not logged in"
        subtitle="Log in with the mobile number of your shop."
        action={
          <Button asChild>
            <Link href="/login">Log in</Link>
          </Button>
        }
      />
    );
  } else if (auth.status === "error" || shop.status === "error") {
    state = (
      <LoadFailed
        title="We could not load your shop"
        retry={auth.status === "error" ? auth.retry : shop.reload}
      />
    );
  } else if (auth.status === "loading" || shop.status === "loading") {
    state = <LoadingRows />;
  } else if (!shop.data) {
    state = (
      <EmptyState
        icon={Store}
        title="No shop on this number"
        subtitle="Ask the owner of your shop to add you, or contact Ezyo."
      />
    );
  } else {
    state = (
      <EmptyState
        icon={Lock}
        title="You can't open this"
        subtitle={
          needs === "owner"
            ? `Only the owner of ${shop.data.name} can.`
            : `Ask the owner of ${shop.data.name} to give you access.`
        }
      />
    );
  }

  return (
    <>
      <TopBar title={title} backHref={backHref} />
      <main className="flex flex-1 flex-col">{state}</main>
    </>
  );
}

export function LoadingRows() {
  return (
    <div aria-busy className="flex flex-col gap-3 p-4">
      <p role="status" className="sr-only">
        Loading
      </p>
      <Skeleton className="h-20" />
      <Skeleton className="h-20" />
      <Skeleton className="h-20" />
    </div>
  );
}

export function LoadFailed({
  title,
  retry,
}: {
  title: string;
  retry: () => void;
}) {
  return (
    <EmptyState
      icon={CircleAlert}
      title={title}
      subtitle="Check your internet connection and try again."
      action={<Button onClick={retry}>Try again</Button>}
    />
  );
}
