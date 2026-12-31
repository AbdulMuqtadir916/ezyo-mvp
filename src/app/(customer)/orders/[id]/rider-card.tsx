import { Bike } from "lucide-react";
import { CARD, IconCircle } from "@/components/card";
import { RiderContact } from "@/components/rider-contact";
import type { Order } from "@/lib/customer/orders";
import { describeRider } from "@/lib/customer/rider";
import { cn } from "@/lib/utils";

/** The rider of a delivery partner, from the way to the shop until the order is there. */
export function RiderCard({ order }: { order: Order }) {
  const told = describeRider(order);
  if (!told) return null;
  const { name, phone, tracking_url: trackingUrl } = order.rider ?? {};

  return (
    <section
      aria-label="Rider"
      className={cn(CARD, "flex flex-col gap-3 text-body-md")}
    >
      {/* It changes by itself while the customer watches. */}
      <div role="status" className="flex items-center gap-3">
        <IconCircle icon={Bike} />
        <div className="min-w-0 wrap-anywhere">
          <h3 className="text-heading-md">{told.title}</h3>
          {told.text ? <p className="text-fg-secondary">{told.text}</p> : null}
        </div>
      </div>
      {phone ? (
        <RiderContact name={name} phone={phone} trackingUrl={trackingUrl} />
      ) : null}
    </section>
  );
}
