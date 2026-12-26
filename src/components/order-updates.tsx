"use client";

import { ReceiptText } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { PopUp } from "@/components/pop-up";
import { useAlerts } from "@/lib/alerts";
import {
  announceNews,
  loadLastChanges,
  newsIn,
  type News,
} from "@/lib/customer/order-news";
import { useLiveOrders } from "@/lib/customer/use-live-orders";
import { useOrderSound } from "@/lib/shop/order-sound";
import { FINISHED } from "@/lib/shop/orders";
import { useWorkerMessages } from "@/lib/use-worker-messages";

/**
 * Tells customers on every page that the shop did something with their order, with a pop-up
 * and a sound. On the page of that order the new status is enough.
 */
export function OrderUpdates() {
  const id = useAuth().profile?.id;
  return id ? <Updates key={id} customerId={id} /> : null;
}

function Updates({ customerId }: { customerId: string }) {
  const pathname = usePathname();
  const { latest, reload } = useLiveOrders(customerId, customerId, () =>
    loadLastChanges(customerId),
  );
  const changes = latest?.data;

  // What happened before Ezyo was opened is no news.
  const [before, setBefore] = useState<string[]>();
  if (changes && !before) setBefore(changes.map(({ id }) => id));
  const [told, setTold] = useState<string[]>([]);
  const tell = (news: News[]) =>
    setTold([...told, ...news.map(({ id }) => id)]);

  const unknown =
    changes && before ? newsIn(changes, [...before, ...told]) : undefined;
  const isOnPage = ({ order_id }: News) => pathname === `/orders/${order_id}`;
  const shown = unknown?.filter(isOnPage) ?? [];
  if (shown.length > 0) tell(shown);
  const news = unknown?.filter((one) => !isOnPage(one));

  // Someone without an open order needs no sound, and their phone can leave it off.
  const isWaiting = changes?.some(
    ({ to_status }) => !FINISHED.includes(to_status),
  );
  useOrderSound(
    "customer",
    isWaiting || news?.length ? customerId : null,
    news,
    useAlerts() === "on",
  );

  // public/sw.js asks before it shows a notification over the open page, and says which
  // changes it has told: while Ezyo was in the background, or when this page was too slow.
  useWorkerMessages(({ data, ports }) => {
    const message = Object(data) as { ask?: string; told?: string };
    const { ask, told: id } = message;
    if (id) setTold((ids) => [...ids, id]);
    // One from before has no pop-up here, so it still needs the notification.
    if (ask && before && !before.includes(ask)) {
      ports[0]?.postMessage("shown");
      reload();
    }
  });

  if (!news?.length) return null;
  return (
    <PopUp
      icon={ReceiptText}
      {...announceNews(news)}
      onOpen={() => tell(news)}
      onClose={() => tell(news)}
    />
  );
}
