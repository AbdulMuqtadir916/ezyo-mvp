"use client";

import { useRouter } from "next/navigation";
import { checkoutOf, orderFrom } from "@/lib/customer/on-the-way";
import { goBack } from "@/lib/go-back";
import { usePageUrl } from "@/lib/use-page-url";

/** Where the address pages lead: on to the order that needs an address, or back. */
export function useAfterAddress() {
  const router = useRouter();
  const orderAt = orderFrom(usePageUrl().search);
  return {
    /** The shop, when this is a step of an order. */
    orderAt,
    goOn() {
      if (orderAt) router.replace(checkoutOf(orderAt));
      else if (!goBack("/address", "/location")) router.replace("/");
    },
  };
}
