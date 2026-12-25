"use client";

import { CircleAlert, Lock, Store } from "lucide-react";
import Link from "next/link";
import { createContext, use, type ComponentType, type ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { EmptyState } from "@/components/empty-state";
import { ListPage } from "@/components/list-page";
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

export function useMyShop() {
  const shop = use(ShopContext);
  if (!shop) throw new Error("The seller screens need ShopProvider above them");
  return shop;
}

type FrameProps = { title: string; backHref: string; children: ReactNode };

type ShopGateProps = Omit<FrameProps, "children"> & {
  /** Goes around the messages, so nothing moves when the screen itself is there. */
  frame?: ComponentType<FrameProps>;
  /** Who may open it: people who have one of these, the owner, or everyone in the shop. */
  needs: ShopPermission[] | "owner" | "everyone";
  children: (shop: MyShop) => ReactNode;
};

/** Shows a seller screen to people who may use it, and says why to everyone else. */
export function ShopGate({
  frame: Frame = ListPage,
  title,
  backHref,
  needs,
  children,
}: ShopGateProps) {
  const auth = useAuth();
  const shop = useMyShop();

  if (
    auth.status === "signed-in" &&
    shop.data &&
    (needs === "everyone" ||
      (needs === "owner" ? shop.data.isOwner : needs.some(shop.data.can)))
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
    <Frame title={title} backHref={backHref}>
      {state}
    </Frame>
  );
}

/** Beside each other where the cards will be too: on a wide page, not in one column. */
export function LoadingRows() {
  return (
    <div aria-busy className="@container p-4">
      <p role="status" className="sr-only">
        Loading
      </p>
      <div className="grid gap-3 @min-[44rem]:grid-cols-2 @min-[60rem]:grid-cols-3">
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
      </div>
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
