"use client";

import { Plus, ShieldCheck, Store } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AlertsCard } from "@/components/alerts-card";
import { CARD, CARD_LINK } from "@/components/card";
import { InstallCard } from "@/components/install-card";
import { LinkCard } from "@/components/link-list";
import { NotUpToDate } from "@/components/not-up-to-date";
import { Person, SignOutButton } from "@/components/person";
import { Section } from "@/components/section";
import { SignedIn } from "@/components/signed-in";
import { SoundSetting } from "@/components/sound-setting";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Profile } from "@/lib/auth/complete-login";
import { loadAddresses } from "@/lib/customer/addresses";
import { loadOrders } from "@/lib/customer/orders";
import { addressInUse, usePicked } from "@/lib/customer/place";
import { useLiveOrders } from "@/lib/customer/use-live-orders";
import { loadOpeningHours } from "@/lib/shop/delivery-settings";
import type { MyShop } from "@/lib/shop/my-shop";
import { openingNow } from "@/lib/shop/opening-hours";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { AddressLines } from "../address/addresses";
import { OrderCard } from "../orders/orders";

export function CustomerAccount() {
  return (
    <SignedIn why="Sign in to order, and to see your orders and addresses.">
      {(profile) => <Account profile={profile} />}
    </SignedIn>
  );
}

/** Everything on Profile. It is the same page while shopping and in My shop. */
export function Account({ profile }: { profile: Profile }) {
  const { id, shop, is_super_admin } = profile;
  // Someone who also works with Ezyo has more on this page, so less of each.
  const hasWork = shop !== null || is_super_admin;
  const most = hasWork ? 1 : 2;
  const alerts = (
    <AlertsCard
      why={
        shop?.hasAlerts
          ? "We tell you when your shop gets an order, and about the orders you placed."
          : "We tell you when something happens with your orders."
      }
    />
  );

  return (
    <div className="flex flex-col gap-5 p-4">
      <Person />
      <div className="grid items-start gap-5 md:grid-cols-2 md:gap-x-6">
        {shop ? (
          <Section title="Your shop">
            <ShopCard shop={shop} />
          </Section>
        ) : null}
        {is_super_admin ? (
          <Section title="Ezyo team">
            <LinkCard
              href="/admin"
              title="Admin"
              subtitle="Shops, activity and settings"
              icon={ShieldCheck}
            />
          </Section>
        ) : null}
        <LastOrders
          title={shop ? "Orders you placed" : "Your orders"}
          customerId={id}
          most={most}
        />
        <LastAddresses profileId={id} most={most} />
        <Section title="Notifications">
          {alerts}
          {shop?.hasAlerts ? (
            <SoundSetting side="shop" title="Sound for shop orders" />
          ) : null}
          <SoundSetting
            side="customer"
            title={
              shop?.hasAlerts
                ? "Sound for your own orders"
                : "Notification sound"
            }
          />
        </Section>
      </div>
      <InstallCard isPermanent hasAlertsCard why="Open Ezyo with one tap." />
      <SignOutButton className="bg-app md:hidden" />
    </div>
  );
}

function ShopCard({ shop }: { shop: MyShop }) {
  const hours = useLoad(shop.id, () => loadOpeningHours(shop.id));
  const now = useNow();
  const { isOpen, text } = openingNow(hours.data ?? {}, now);
  return (
    <LinkCard
      href="/shop"
      title={shop.name}
      icon={Store}
      subtitle={
        hours.status === "loading" ? (
          <Skeleton className="block h-5.5 w-32 rounded-sm" />
        ) : hours.status === "error" ? (
          "Orders, products and settings"
        ) : (
          <span className="flex flex-wrap items-center gap-2 text-body-sm">
            <Badge variant={isOpen ? "open" : "closed"}>
              {isOpen ? "Open" : "Closed"}
            </Badge>
            {text}
          </span>
        )
      }
    />
  );
}

type LastOrdersProps = { title: string; customerId: string; most: number };

function LastOrders({ title, customerId, most }: LastOrdersProps) {
  const { latest, status, reload } = useLiveOrders(
    customerId,
    `${customerId} ${most}`,
    () => loadOrders(customerId, most),
  );
  const now = useNow();

  let content: ReactNode;
  if (!latest) {
    content =
      status === "error" ? (
        <NotUpToDate problem="We could not load your orders." retry={reload} />
      ) : (
        <Skeleton className="h-28 rounded-xl" />
      );
  } else if (latest.data.total === 0) {
    content = (
      <Nothing
        text="You have not ordered anything yet."
        href="/"
        button="See shops near you"
      />
    );
  } else {
    content = latest.data.orders.map((order) => (
      <OrderCard key={order.id} order={order} now={now} />
    ));
  }

  const total = latest?.data.total ?? 0;
  return (
    <Section
      title={title}
      more={
        total > most
          ? { href: "/orders", label: `View all ${total}` }
          : undefined
      }
    >
      {content}
    </Section>
  );
}

type LastAddressesProps = { profileId: string; most: number };

/** The one to deliver to comes first. */
function LastAddresses({ profileId, most }: LastAddressesProps) {
  const { data, status, reload } = useLoad(profileId, loadAddresses);
  const picked = usePicked();
  const hasSome = data !== undefined && data.all.length > 0;

  let content: ReactNode;
  if (status === "loading") {
    content = <Skeleton className="h-21 rounded-xl" />;
  } else if (status === "error") {
    content = (
      <NotUpToDate problem="We could not load your addresses." retry={reload} />
    );
  } else if (!hasSome) {
    content = (
      <Nothing
        text="Add one to see the shops that deliver to you."
        href="/address/new"
        button={
          <>
            <Plus aria-hidden />
            Add address
          </>
        }
      />
    );
  } else {
    const inUse = addressInUse(data, picked);
    content = data.all
      .toSorted((a, b) => Number(b === inUse) - Number(a === inUse))
      .slice(0, most)
      .map((one) => (
        <Link
          key={one.id}
          href="/address"
          className={cn(CARD, CARD_LINK, "flex items-center gap-3")}
        >
          <AddressLines address={one} isChosen={one === inUse} />
        </Link>
      ));
  }

  return (
    <Section
      title="Your addresses"
      more={hasSome ? { href: "/address", label: "View all" } : undefined}
    >
      {content}
    </Section>
  );
}

type NothingProps = { text: string; href: string; button: ReactNode };

function Nothing({ text, href, button }: NothingProps) {
  return (
    <div className={cn(CARD, "flex flex-col items-start gap-3")}>
      <p className="text-body-md text-fg-secondary">{text}</p>
      <Button asChild size="md" variant="secondary">
        <Link href={href}>{button}</Link>
      </Button>
    </div>
  );
}
