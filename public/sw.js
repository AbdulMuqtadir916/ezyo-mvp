// Shows push notifications, also when Ezyo is closed. It keeps no pages, so there is no old
// version of the app to get stuck on. The messages come from src/lib/push/send.ts.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data.json().data ?? {};
  } catch {
    // Show something all the same: an iPhone stops the notifications of an app that shows
    // nothing.
  }
  event.waitUntil(show(message));
});

async function show({
  title = "Ezyo",
  body = "Open Ezyo to see what is new.",
  url = "/",
  tag,
  popUp,
}) {
  const windows = popUp ? await self.clients.matchAll({ type: "window" }) : [];
  const page = windows.find((one) => one.visibilityState === "visible");
  // Apple's browsers want a notification every time.
  const mayStayQuiet = /Chrome|Firefox/.test(self.navigator.userAgent);
  const hasPopUp = page && mayStayQuiet && (await isOnThePage(page, popUp));
  if (!hasPopUp) {
    await self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      data: { url },
      // The newest one of an order replaces the one before, and still makes a sound.
      ...(tag ? { tag, renotify: true } : {}),
    });
  }
  if (popUp === "yes") return;
  // Or a customer hears it again: on coming back to a window in the background, or from the
  // page they look at when it answers too late. In Apple's browsers it keeps its pop-up.
  for (const one of windows) {
    if (one !== page || (mayStayQuiet && !hasPopUp))
      one.postMessage({ told: popUp });
  }
}

/**
 * Whether the page that the person is looking at says it with a pop-up: see
 * src/components/new-orders.tsx for "yes", a new order of a shop, and
 * src/components/order-updates.tsx for the id of a change that a customer hears about.
 * A page that does not answer within a second does not.
 */
function isOnThePage(page, popUp) {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    const timer = setTimeout(() => resolve(false), 1_000);
    port1.onmessage = () => {
      clearTimeout(timer);
      port1.close();
      resolve(true);
    };
    page.postMessage(popUp === "yes" ? "new-order" : { ask: popUp }, [port2]);
  });
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(
    event.notification.data?.url ?? "/",
    self.location.origin,
  );
  event.waitUntil(open(url.origin === self.location.origin ? url.href : "/"));
});

/** In the window that is there already, or else in a new one. */
async function open(url) {
  const [window] = await self.clients.matchAll({ type: "window" });
  try {
    await window.focus();
    await window.navigate(url);
  } catch {
    await self.clients.openWindow(url);
  }
}
