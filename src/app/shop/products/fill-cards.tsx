"use client";

import { ListChecks, Tag } from "lucide-react";
import { LinkCard } from "@/components/link-list";
import {
  loadFilling,
  type Filling,
  type FillLinks,
} from "@/lib/shop/ezyo-list";
import { useLoad } from "@/lib/use-load";

type FillCardsProps = {
  shopId: string;
  links: FillLinks;
  /** Leads to the list only while the shop has nothing yet. */
  onlyWhenEmpty?: boolean;
  className?: string;
};

/**
 * The ways to Ezyo's list and to the items without a price. It is an extra: nothing shows when
 * there is nothing to do, or when it can't be loaded.
 */
export function FillCards({
  shopId,
  links,
  onlyWhenEmpty = false,
  className,
}: FillCardsProps) {
  const { data } = useLoad(shopId, () => loadFilling(shopId));
  if (!data) return null;
  const { canChoose, isEmpty, waiting } = data;
  const showsList = canChoose && (isEmpty || !onlyWhenEmpty);
  if (!showsList && waiting === 0) return null;

  return (
    <div className={className}>
      {waiting > 0 ? (
        <LinkCard
          href={links.prices}
          title={`${waiting} ${waiting === 1 ? "item needs" : "items need"} a price`}
          subtitle="Customers don’t see them until then."
          icon={Tag}
        />
      ) : null}
      {showsList ? <ListCard isEmpty={isEmpty} href={links.choose} /> : null}
    </div>
  );
}

/** The way to Ezyo's list. */
export function ListCard({
  isEmpty,
  href,
}: Pick<Filling, "isEmpty"> & { href: string }) {
  return (
    <LinkCard
      href={href}
      title={isEmpty ? "Start with Ezyo’s list" : "Add from Ezyo’s list"}
      subtitle={
        isEmpty
          ? "Choose what the shop sells, and fill in the prices."
          : "Ready-made items for this kind of shop."
      }
      icon={ListChecks}
    />
  );
}
