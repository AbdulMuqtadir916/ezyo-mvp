"use client";

import { ClipboardList, Timer, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  createContext,
  use,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { useAlerts } from "@/lib/alerts";
import { useOrderChanges } from "@/lib/shop/order-changes";
import { useOrderSound } from "@/lib/shop/order-sound";
import { announce, loadWaiting, type WaitingOrder } from "@/lib/shop/orders";
import { useLoad } from "@/lib/use-load";
import { useNow } from "@/lib/use-now";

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
  const hasSound = useOrderSound(toldId, data, useAlerts() === "on");

  // public/sw.js asks before it shows a notification over the open page.
  useEffect(() => {
    if (toldId === null) return;
    function answer({ data: message, ports }: MessageEvent) {
      if (message !== "new-order") return;
      ports[0]?.postMessage("shown");
      reload();
    }
    const { serviceWorker } = navigator;
    serviceWorker?.addEventListener("message", answer);
    return () => serviceWorker?.removeEventListener("message", answer);
  }, [toldId, reload]);

  // Loading again can fail, for example without internet. Then the last answer stays.
  const [latest, setLatest] = useState({ shopId, orders: NONE });
  if (data && data !== latest.orders) setLatest({ shopId, orders: data });
  const waiting = latest.shopId === shopId ? latest.orders : NONE;

  const value = useMemo(() => ({ waiting, hasSound }), [waiting, hasSound]);
  return (
    <NewOrdersContext value={value}>
      {children}
      {toldId ? <PopUp key={toldId} waiting={waiting} /> : null}
    </NewOrdersContext>
  );
}

function PopUp({ waiting }: { waiting: WaitingOrder[] }) {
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

  const { title, text, left, button, href } = announce(news, now);
  return (
    <div
      role="alert"
      // Above the tabs, or above the BottomBar, which says how high it is.
      className="theme-navy fixed inset-x-4 bottom-[max(4.75rem+env(safe-area-inset-bottom),var(--bottom-bar,0px))] z-30 mx-auto max-w-sm rounded-xl border border-line-strong bg-surface-solid p-4 text-fg shadow-xl motion-safe:animate-pop-up md:right-6 md:bottom-[max(1.5rem,var(--bottom-bar,0px))] md:left-auto md:w-96"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-2">
          <ClipboardList aria-hidden className="size-5 text-fg-brand" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="text-heading-sm">{title}</p>
          {text ? (
            <p className="text-body-md text-fg-secondary">{text}</p>
          ) : null}
          {/* Not read out again every minute. */}
          <p
            aria-live="off"
            className="flex items-center gap-1 text-label-md text-warning"
          >
            <Timer aria-hidden className="size-4" />
            {left}
          </p>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={() => see(news)}
          className="-mt-2 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>
      <Button asChild size="md" className="mt-3 w-full">
        <Link href={href}>{button}</Link>
      </Button>
    </div>
  );
}
