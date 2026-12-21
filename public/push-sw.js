/* WhyNot? push service worker.
 * Firebase sends data-only messages ({ title, body, link, tag }); this worker shows them.
 * Open WhyNot? tabs are told too, so they refresh their bell. The only push not shown is a chat
 * message while the user is looking at the chat page.
 */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

function readPayload(event) {
  if (!event.data) return null;
  try {
    const json = event.data.json();
    const data = json.data || json;
    return {
      title: (json.notification && json.notification.title) || data.title || "WhyNot?",
      body: (json.notification && json.notification.body) || data.body || "",
      link: data.link || "/notifications",
      tag: data.tag || undefined,
    };
  } catch {
    return { title: "WhyNot?", body: event.data.text(), link: "/notifications" };
  }
}

self.addEventListener("push", (event) => {
  const payload = readPayload(event);
  if (!payload) return;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((tabs) => {
      tabs.forEach((tab) => tab.postMessage({ type: "whynot:push", payload }));
      const isReadingChat =
        payload.link.startsWith("/chat") &&
        tabs.some(
          (tab) => tab.focused && tab.visibilityState === "visible" && new URL(tab.url).pathname === "/chat",
        );
      if (isReadingChat) return undefined;
      return self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: "/assets/logo.png",
        badge: "/favicon.ico",
        tag: payload.tag,
        renotify: Boolean(payload.tag),
        data: { link: payload.link },
      });
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = (event.notification.data && event.notification.data.link) || "/notifications";
  const target = new URL(link, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((tabs) => {
      const sameOrigin = tabs.find((tab) => new URL(tab.url).origin === self.location.origin);
      if (sameOrigin) {
        return sameOrigin.focus().then((tab) => (tab && "navigate" in tab ? tab.navigate(target) : undefined));
      }
      return self.clients.openWindow(target);
    }),
  );
});
