// Shows push alerts, also when Ezyo is closed. It keeps no pages, so there is no old version
// of the app to get stuck on. The messages come from src/lib/push/send.ts.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data.json().data ?? {};
  } catch {
    // Show something all the same: an iPhone stops the alerts of an app that shows nothing.
  }
  const {
    title = "Ezyo",
    body = "Open Ezyo to see what is new.",
    url = "/",
    tag,
  } = message;
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      data: { url },
      // The newest alert of an order replaces the one before, and still makes a sound.
      ...(tag ? { tag, renotify: true } : {}),
    }),
  );
});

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
