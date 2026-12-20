import { useEffect, useState } from "react";
import { Bell, CheckCheck, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  markAllNotificationsRead,
  markNotificationRead,
  subscribeNotifications,
} from "../services/notifications";
import { storage } from "../services/storage";
import type { AppNotification, NotificationAudience } from "../types/domain";

const SEVERITY_DOT: Record<AppNotification["severity"], string> = {
  critical: "bg-red-500",
  info: "bg-sky-500",
  success: "bg-emerald-500",
};

export default function NotificationBell() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    storage.getNotifications()
  );
  const [open, setOpen] = useState(false);
  const [audienceFilter, setAudienceFilter] = useState<
    "All" | NotificationAudience
  >("All");

  useEffect(() => {
    return subscribeNotifications(() => {
      setNotifications(storage.getNotifications());
    });
  }, []);

  const isAdmin = user?.role === "Admin";
  // Role-scoped notifications: each user only sees alerts meant for their role (Admin sees all)
  const roleScoped = isAdmin
    ? notifications
    : notifications.filter((n) => n.audience === user?.role);

  const unreadCount = roleScoped.filter((n) => !n.read).length;
  const visible = isAdmin
    ? roleScoped.filter(
        (n) => audienceFilter === "All" || n.audience === audienceFilter
      )
    : roleScoped;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="relative p-2 rounded-lg hover:bg-[#e8eeea] text-[#1e3029] cursor-pointer transition-colors"
        aria-label="Open notifications"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-[#dfe7e1] shadow-xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#edf0ed]">
            <div>
              <h4 className="text-sm font-bold text-[#1e3029]">
                Live Notifications
              </h4>
              <p className="text-[11px] text-[#7c8c83]">
                {unreadCount} unread alert{unreadCount === 1 ? "" : "s"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1e6848] hover:underline cursor-pointer"
                >
                  <CheckCheck size={13} /> Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-[#7c8c83] hover:text-[#1e3029] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {isAdmin && (
            <div className="flex items-center gap-1.5 px-4 py-2 border-b border-[#f1f4f2] bg-[#f8faf8] flex-wrap">
              {(
                [
                  "All",
                  "Admin",
                  "Collection Centre",
                  "Volunteer",
                  "Shelter",
                  "Donor",
                ] as const
              ).map((aud) => (
                <button
                  key={aud}
                  type="button"
                  onClick={() => setAudienceFilter(aud)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium cursor-pointer ${
                    audienceFilter === aud
                      ? "bg-[#123c30] text-white"
                      : "text-[#566d60] hover:bg-[#e8eeea]"
                  }`}
                >
                  {aud}
                </button>
              ))}
            </div>
          )}

          <div className="max-h-80 overflow-y-auto divide-y divide-[#f1f4f2]">
            {visible.map((n) => (
              <div
                key={n.id}
                onClick={() => markNotificationRead(n.id)}
                className={`px-4 py-3 cursor-pointer transition-colors ${
                  n.read ? "bg-white" : "bg-[#f4faf6]"
                } hover:bg-[#f6f8f7]`}
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      SEVERITY_DOT[n.severity]
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-xs text-[#1e3029] truncate">
                        {n.title}
                      </strong>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#eef3ef] text-[#4a6054] shrink-0">
                        {n.audience}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#566d60] mt-0.5 leading-snug">
                      {n.message}
                    </p>
                    <span className="text-[10px] text-[#9ba8a0] mt-1 block">
                      {new Date(n.createdAt).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>
              </div>
            ))}

            {visible.length === 0 && (
              <div className="py-8 text-center text-xs text-[#7c8c83]">
                No notifications for this filter.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
