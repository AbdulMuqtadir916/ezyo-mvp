"use client";

import { ClipboardList, Timer } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, use, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/components/auth-provider";
import { PopUp } from "@/components/pop-up";
import { useAlerts } from "@/lib/alerts";
import { useOrderChanges } from "@/lib/shop/order-changes";
import { useOrderSound } from "@/lib/shop/order-sound";
import { announce, loadWaiting, type WaitingOrder } from "@/lib/shop/orders";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";
import { useWorkerMessages } from "@/lib/use-worker-messages";

const NONE: WaitingOrder[] = [];

const NewOrdersContext = createContext({ waiting: NONE, hasSound: false });

/** The orders that wait for an answer of this person's shop, and whether the page may ring. */
export const useNewOrders = () => use(NewOrdersContext);

/**
 * Tells the people of a shop about a new order on every page, also while they are shopping:
 * with a number on the tab, and for those who get notifications a pop-up and a sound. It needs
 * no permission, so it works when notifications are blocked too.
 */
export function NewOrders({ children }: { children: ReactNode }) {
  const shop = useAuth().profile?.shop;
  const shopId = shop?.can("orders.view") ? shop.id : null;
  const toldId = shop?.hasAlerts ? shopId : null;
  const { data, reload } = useLoad(shopId, async () =>
    shopId ? loadWaiting(shopId) : NONE,
  );
  useOrderChanges(shopId && `orders:${shopId}`, reload);
  const hasSound = useOrderSound("shop", toldId, data, useAlerts() === "on");

  // public/sw.js asks before it shows a notification over the open page.
  useWorkerMessages(({ data: message, ports }) => {
    if (toldId === null || message !== "new-order") return;
    ports[0]?.postMessage("shown");
    reload();
  });

  // Loading again can fail, for example without internet. Then the last answer stays.
  const [latest, setLatest] = useState({ shopId, orders: NONE });
  if (data && data !== latest.orders) setLatest({ shopId, orders: data });
  const waiting = latest.shopId === shopId ? latest.orders : NONE;

  const value = useMemo(() => ({ waiting, hasSound }), [waiting, hasSound]);
  return <NewOrdersContext value={value}>{children}</NewOrdersContext>;
}

/** About the orders that wait for an answer, for the people who get notifications of them. */
export function NewOrderPopUp() {
  const shop = useAuth().profile?.shop;
  const { waiting } = useNewOrders();
  return shop?.hasAlerts ? <Waiting key={shop.id} waiting={waiting} /> : null;
}

function Waiting({ waiting }: { waiting: WaitingOrder[] }) {
  const pathname = usePathname();
  const opened = useSearchParams().get("order");
  const now = useNow();
  const [seen, setSeen] = useState<string[]>([]);
  const see = (orders: WaitingOrder[]) =>
    setSeen([...seen, ...orders.map(({ id }) => id)]);

  // The page with the orders of the shop shows all of them, or the one that is open.
  const isOnPage = ({ id }: WaitingOrder) =>
    pathname === "/shop" && (opened === null || opened === id);
  const unseen = waiting.filter(({ id }) => !seen.includes(id));
  const shown = unseen.filter(isOnPage);
  if (shown.length > 0) see(shown);
  const news = unseen.filter((order) => !isOnPage(order));
  if (news.length === 0) return null;

  const { left, ...rest } = announce(news, now);
  return (
    <PopUp icon={ClipboardList} {...rest} onClose={() => see(news)}>
      {/* Not read out again every minute. */}
      <p
        aria-live="off"
        className="flex items-center gap-1 text-label-md text-warning"
      >
        <Timer aria-hidden className="size-4" />
        {left}
      </p>
    </PopUp>
  );
}
