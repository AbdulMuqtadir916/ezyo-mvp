"use client";

import * as Sentry from "@sentry/nextjs";
import { useState } from "react";
import { CARD } from "@/components/card";
import { RiderContact } from "@/components/rider-contact";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Skeleton } from "@/components/ui/skeleton";
import { Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import { formatPaise } from "@/lib/money";
import type { RideOffer } from "@/lib/riders/partner";
import { FINISHED, type Order } from "@/lib/shop/orders";
import {
  bookRide,
  canCancel,
  cancelRide,
  describeRide,
  guessWeight,
  hasRider,
  HEAVIEST_KG,
  isOpen,
  loadRideOffers,
  rideOf,
  whyNoRider,
} from "@/lib/shop/rides";
import { describeError } from "@/lib/supabase/describe-error";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { useSettled } from "@/lib/use-settled";
import { cn } from "@/lib/utils";
import { QuestionSheet } from "./question-sheet";

type Save = (change: () => PromiseLike<unknown>, done: string) => Promise<void>;

type RiderCardProps = {
  order: Order;
  /** Whether riders are switched on for this shop. */
  canBookRiders: boolean;
  /** Whether this person may change orders. */
  canUpdate: boolean;
  onSave: Save;
};

/** How the order gets to the customer: the rider of a delivery partner, or the way to book one. */
export function RiderCard({
  order,
  canBookRiders,
  canUpdate,
  onSave,
}: RiderCardProps) {
  const now = useNow();
  const [question, setQuestion] = useState<"book" | "cancel">();
  const ride = rideOf(order);
  const isInShop = order.status === "accepted" || order.status === "preparing";
  const needsRide = isInShop && canUpdate && canBookRiders && !isOpen(ride);
  if (!ride && !needsRide) return null;

  const why = whyNoRider(order);
  const { title, text } = ride
    ? describeRide(ride, now, FINISHED.includes(order.status))
    : {
        title: "Delivery",
        text: why ?? "Deliver this order yourself, or book a rider.",
      };
  const close = () => setQuestion(undefined);

  return (
    <section aria-label="Rider" className={cn(CARD, "flex flex-col gap-3")}>
      <div>
        {/* It changes by itself while the seller watches. The text counts minutes down, and
            nobody wants to hear each of them. */}
        <div role="status">
          <h3 className="text-heading-md">{title}</h3>
        </div>
        <p className="text-body-md text-fg-secondary">{text}</p>
      </div>
      {ride?.rider_phone ? (
        <RiderContact
          name={ride.rider_name}
          phone={ride.rider_phone}
          trackingUrl={isOpen(ride) ? ride.tracking_url : null}
        />
      ) : null}
      {ride && canUpdate && canCancel(ride) ? (
        <Button
          variant="tertiary"
          size="md"
          className="-my-2 -ml-4 self-start px-4"
          onClick={() => setQuestion("cancel")}
        >
          Cancel rider
        </Button>
      ) : null}
      {needsRide && !why ? (
        <Button
          variant="secondary"
          size="md"
          onClick={() => setQuestion("book")}
        >
          {ride ? "Book again" : "Book a rider"}
        </Button>
      ) : null}

      {question === "book" ? (
        <BookSheet order={order} onSave={onSave} onClose={close} />
      ) : null}
      {question === "cancel" ? (
        <QuestionSheet
          title="Cancel the rider?"
          button="Cancel rider"
          cancel="Keep rider"
          isDestructive
          save={() =>
            onSave(() => cancelRide(order.id), "Cancelling the rider")
          }
          onClose={close}
        >
          {() => (
            <p className="text-body-md text-fg-secondary">
              {ride && hasRider(ride)
                ? "A rider has accepted already, so this can cost extra."
                : "Nobody has accepted yet, so this costs nothing."}{" "}
              The order stays as it is.
            </p>
          )}
        </QuestionSheet>
      ) : null}
    </section>
  );
}

type BookSheetProps = { order: Order; onSave: Save; onClose: () => void };

/** Asks for the weight, shows what a rider costs now, and books one. */
function BookSheet({ order, onSave, onClose }: BookSheetProps) {
  const [weight, setWeight] = useState(() => guessWeight(order));
  const [picked, setPicked] = useState<string>();
  /** What the seller has confirmed. Another amount has to be confirmed again. */
  const [paid, setPaid] = useState(order.rider_booking.at(0)?.paid);
  const [agreedFee, setAgreedFee] = useState<number>();
  // While the seller taps along, only the last weight needs a price.
  const isSettled = useSettled(String(weight)) === String(weight);
  const prices = useLoad(isSettled ? String(weight) : null, () =>
    loadPrices(order.id, weight),
  );
  const { offers = [], failure } = prices.data ?? {};
  const offer = offers.find(({ partner }) => partner === picked) ?? offers[0];

  const customerPays = offer?.paid_by === "customer";
  const fee = offer && formatPaise(offer.fee);
  const ownFee = formatPaise(order.delivery_fee);
  const total = customerPays ? order.items_total : order.grand_total;
  const isPaid = paid === total;
  const isAgreed = !customerPays || agreedFee === offer.fee;

  async function book(seen: RideOffer) {
    try {
      await onSave(
        () => bookRide(order.id, weight, seen, total),
        "Looking for a rider",
      );
    } catch (error) {
      // Perhaps because it has changed.
      prices.reload();
      throw error;
    }
  }

  return (
    <QuestionSheet
      title="Book a rider"
      button="Book rider"
      save={offer && isPaid && isAgreed ? () => book(offer) : undefined}
      onClose={onClose}
    >
      {(isChecked) => (
        <>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-label-lg">Weight of the order</p>
              <p className="text-body-sm text-fg-secondary">
                Round up. A rider takes at most {HEAVIEST_KG} kg.
              </p>
            </div>
            <Stepper
              label="Weight"
              value={
                <span className="px-1 whitespace-nowrap">{weight} kg</span>
              }
              tone="grey"
              onLess={weight > 1 ? () => setWeight(weight - 1) : undefined}
              onMore={
                weight < HEAVIEST_KG ? () => setWeight(weight + 1) : undefined
              }
            />
          </div>

          {offers.length > 1 ? (
            <ChipGroup label="Delivery service">
              {offers.map(({ partner, name, fee }) => (
                <Chip
                  key={partner}
                  type="radio"
                  name="partner"
                  checked={partner === offer?.partner}
                  onChange={() => setPicked(partner)}
                >
                  {name}, {formatPaise(fee)}
                </Chip>
              ))}
            </ChipGroup>
          ) : null}

          {failure ? (
            <div className="flex flex-col items-start gap-3">
              <p role="alert" className="text-body-md text-error">
                {failure}
              </p>
              <Button variant="secondary" size="md" onClick={prices.reload}>
                Try again
              </Button>
            </div>
          ) : (
            <dl
              aria-live="polite"
              className="grid grid-cols-[1fr_auto] items-center gap-y-2 text-body-md"
            >
              <dt>
                {customerPays
                  ? "The customer pays the rider"
                  : "You pay the rider"}
              </dt>
              <dd className="text-right text-heading-sm">
                {fee ?? (
                  <>
                    <Skeleton className="h-5 w-14" />
                    <span className="sr-only">Asking for the price</span>
                  </>
                )}
              </dd>
              <dt>
                {customerPays
                  ? "The customer pays you, without delivery"
                  : "The customer pays you for delivery"}
              </dt>
              <dd className="text-right">
                {customerPays ? formatPaise(total) : ownFee}
              </dd>
            </dl>
          )}
          {offer?.is_practice ? (
            <Badge variant="waiting" className="self-start">
              Practice only: no rider will come
            </Badge>
          ) : null}

          <p className="text-body-md text-fg-secondary">
            {customerPays
              ? `Call the customer first: they pay the rider at the door, so your delivery fee of ${ownFee} comes off the order. If no rider comes, it goes back on.`
              : "Pay in cash when the rider picks up the order. Pack it first: only the first 15 minutes of waiting are free."}{" "}
            Riders don&apos;t take alcohol, tobacco, knives, animals or anything
            that burns easily.
          </p>
          {failure ? null : (
            <div className="flex flex-col gap-2">
              {customerPays ? (
                <Switch
                  label={`The customer agrees to pay the rider ${fee}`}
                  checked={isAgreed}
                  onChange={({ target }) =>
                    setAgreedFee(target.checked ? offer.fee : undefined)
                  }
                  error={
                    isChecked && !isAgreed
                      ? "Call the customer first."
                      : undefined
                  }
                />
              ) : null}
              <Switch
                label={`The customer has paid you ${formatPaise(total)} by UPI`}
                // The amount can still change with the price.
                disabled={!offer}
                checked={isPaid}
                onChange={({ target }) =>
                  setPaid(target.checked ? total : undefined)
                }
                error={
                  isChecked && offer && !isPaid
                    ? "Look into your UPI app first. Riders don't take cash for you."
                    : undefined
                }
              />
            </div>
          )}
        </>
      )}
    </QuestionSheet>
  );
}

type Prices = { offers?: RideOffer[]; failure?: string };

/** The prices, or in words why there are none. */
async function loadPrices(orderId: string, weight: number): Promise<Prices> {
  try {
    return { offers: await loadRideOffers(orderId, weight) };
  } catch (error) {
    const { message, unexpected } = describeError(error);
    if (unexpected) Sentry.captureException(error);
    return { failure: message };
  }
}
