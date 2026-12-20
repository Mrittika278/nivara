import type { AppNotification, NotificationAudience } from "../types/domain";
import { storage } from "./storage";

const NOTIFICATIONS_EVENT = "blanket-run:notifications-updated";

export function pushNotification(input: {
  audience: NotificationAudience;
  title: string;
  message: string;
  severity?: "critical" | "info" | "success";
}): AppNotification {
  const notification: AppNotification = {
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    audience: input.audience,
    title: input.title,
    message: input.message,
    severity: input.severity ?? "info",
    read: false,
    createdAt: new Date().toISOString(),
  };

  const current = storage.getNotifications();
  storage.saveNotifications([notification, ...current].slice(0, 50));
  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_EVENT));
  return notification;
}

export function markNotificationRead(id: string): void {
  const updated = storage
    .getNotifications()
    .map((n) => (n.id === id ? { ...n, read: true } : n));
  storage.saveNotifications(updated);
  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_EVENT));
}

export function markAllNotificationsRead(): void {
  const updated = storage
    .getNotifications()
    .map((n) => ({ ...n, read: true }));
  storage.saveNotifications(updated);
  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_EVENT));
}

export function subscribeNotifications(onChange: () => void): () => void {
  window.addEventListener(NOTIFICATIONS_EVENT, onChange);
  return () => window.removeEventListener(NOTIFICATIONS_EVENT, onChange);
}
