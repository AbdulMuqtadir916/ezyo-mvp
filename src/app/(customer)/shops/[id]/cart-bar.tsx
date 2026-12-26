"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { BAR, BarText } from "@/components/bottom-bar";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/customer/cart";
import { placeKey, type DeliveryPlace } from "@/lib/customer/place";
import { loadQuote } from "@/lib/customer/quote";
import { formatPaise } from "@/lib/money";
import { useLoad } from "@/lib/use-load";
import { useSettled } from "@/lib/use-settled";

type CartBarProps = { shopId: string; place: DeliveryPlace };

/** What is in the cart, and the way to it. Goes in a BottomBar, and is gone when it is empty. */
export function CartBar({ shopId, place }: CartBarProps) {
  const { lines } = useCart(shopId);
  const cart = JSON.stringify(lines);
  const settled = useSettled(cart);
  const quote = useLoad(
    lines.length > 0 && settled === cart ? `${placeKey(place)} ${cart}` : null,
    () => loadQuote(shopId, place, lines),
  );
  if (lines.length === 0) return null;
  return (
    <div className={BAR}>
      <BarText
        title={`${lines.length} ${lines.length === 1 ? "item" : "items"}`}
        // The cart page says it when the price cannot be loaded.
        note={quote.data ? formatPaise(quote.data.items_total) : "In your cart"}
      />
      <Button asChild>
        <Link href={`/shops/${shopId}/cart`}>
          View cart
          <ArrowRight aria-hidden />
        </Link>
      </Button>
    </div>
  );
}
