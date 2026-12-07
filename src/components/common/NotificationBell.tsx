"use client";
import { safeInternalLink } from "@/lib/notification-link";
import { pressable } from "@/lib/a11y";

import { useState, useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, Boxes, CreditCard, FileText, Package, Truck, UserCheck, X, type LucideIcon } from "lucide-react";
import {
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  removeNotification,
  clearReadNotifications,
  clearAllNotifications,
} from "@/actions/notification";
import { AppNotification } from "@/types/database.types";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

interface NotificationBellProps {
  className?: string;
  align?: "left" | "right";
}

const ICONS: Record<string, LucideIcon> = {
  order: Package,
  purchase_order: Truck,
  inventory: Boxes,
  account: UserCheck,
  rfq: FileText,
  payment: CreditCard,
};

function formatTimeAgo(isoDate: string): string {
  try {
    const diffSeconds = Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000);
    if (diffSeconds < 60) return "Just now";
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Date(isoDate).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    });
  } catch {
    return "";
  }
}

export function NotificationBell({
  className,
  align = "right",
}: NotificationBellProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"all" | "unread">("all");
  const [isPending, startTransition] = useTransition();

  const router = useRouter();
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fetch notifications
  const loadNotifications = async () => {
    try {
      const res = await getUserNotifications();
      if (!res.error && res.data) {
        setNotifications(res.data);
        setUnreadCount(res.unreadCount);
      }
    } catch (err) {
      console.error("Failed to load notifications:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();

    // Live updates only for notifications sent to THIS user. (Listening to the whole table made
    // every open tab reload whenever anyone, anywhere, got a notification.) The user id comes
    // from the local session, no network call; row access is still enforced by the database.
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      const uid = data.session?.user.id;
      if (!uid || cancelled) return;
      channel = supabase
        .channel(`notifications:${uid}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${uid}` }, () => {
          loadNotifications();
        })
        .subscribe();
    });

    // Role-wide broadcasts are picked up by a light check every 60 s, only while the tab is
    // visible, plus straight away when the user comes back to it.
    const tick = () => {
      if (document.visibilityState === "visible") loadNotifications();
    };
    const interval = window.setInterval(tick, 60000);
    document.addEventListener("visibilitychange", tick);

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  // Handle click outside to close dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen]);

  const handleMarkAsRead = async (n: AppNotification) => {
    if (!n.is_read) {
      // Optimistic update
      setNotifications((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, is_read: true } : item))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));

      await markNotificationAsRead(n.id);
    }

    // Only in-site links are followed, whatever is stored in the row.
    const link = safeInternalLink(n.link);
    if (link) {
      setIsOpen(false);
      router.push(link);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;

    // Optimistic update
    setNotifications((prev) => prev.map((item) => ({ ...item, is_read: true })));
    setUnreadCount(0);

    startTransition(async () => {
      await markAllNotificationsAsRead();
    });
  };

  // Remove one: gone from the list at once, put back if the server refuses.
  const handleRemove = async (n: AppNotification) => {
    const before = notifications;
    setNotifications((prev) => prev.filter((x) => x.id !== n.id));
    if (!n.is_read) setUnreadCount((c) => Math.max(0, c - 1));
    const res = await removeNotification(n.id);
    if (!res.success) {
      setNotifications(before);
      loadNotifications();
    }
  };

  // "Clear all" asks once more (the button turns red for 4 s) instead of opening a dialog over the menu.
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const clearAllTimer = useRef<number | null>(null);
  useEffect(() => () => { if (clearAllTimer.current) window.clearTimeout(clearAllTimer.current); }, []);

  const handleClearRead = () => {
    setNotifications((prev) => prev.filter((x) => !x.is_read));
    startTransition(async () => {
      const res = await clearReadNotifications();
      if (!res.success) loadNotifications();
    });
  };

  const handleClearAll = () => {
    if (!confirmClearAll) {
      setConfirmClearAll(true);
      if (clearAllTimer.current) window.clearTimeout(clearAllTimer.current);
      clearAllTimer.current = window.setTimeout(() => setConfirmClearAll(false), 4000);
      return;
    }
    setConfirmClearAll(false);
    setNotifications([]);
    setUnreadCount(0);
    startTransition(async () => {
      const res = await clearAllNotifications();
      if (!res.success) loadNotifications();
    });
  };

  const readCount = notifications.filter((n) => n.is_read).length;

  const displayedNotifications =
    activeTab === "unread"
      ? notifications.filter((n) => !n.is_read)
      : notifications;

  return (
    <div className={cn("relative inline-block", className)} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative cursor-pointer rounded-full p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#024AE5]"
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#024AE5] px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Notifications"
          className={cn(
            // Phones: across the screen under the header, since the bell isn't at the edge. From sm up: under the bell.
            "header-popover fixed inset-x-3 top-[4.5rem] z-50 flex max-h-[calc(100dvh-5.5rem)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-xl animate-in fade-in-50",
            "sm:absolute sm:inset-x-auto sm:top-full sm:mt-2 sm:max-h-[min(34rem,calc(100dvh-6rem))] sm:w-[25rem]",
            align === "right" ? "sm:right-0" : "sm:left-0"
          )}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-3 pt-4">
            <h2 className="text-lg font-bold text-slate-900">Notifications</h2>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={isPending}
                  className="cursor-pointer text-xs font-semibold text-[#024AE5] hover:underline disabled:opacity-50"
                >
                  Mark all as read
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close notifications"
                className="-mr-1 cursor-pointer rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 sm:hidden"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="flex shrink-0 gap-2 border-b border-slate-200 px-4 pb-3">
            {([["all", "All", notifications.length], ["unread", "Unread", unreadCount]] as const).map(([tab, label, count]) => (
              <button
                key={tab}
                type="button"
                aria-pressed={activeTab === tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                  activeTab === tab ? "bg-[#024AE5] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                )}
              >
                {label}
                {count > 0 && ` (${count})`}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto overscroll-contain">
            {loading ? (
              <div role="status" aria-label="Loading notifications">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex gap-3 px-4 py-3.5">
                    <Skeleton className="h-9 w-9 shrink-0 rounded-full bg-slate-100" />
                    <div className="flex-1 space-y-2 pt-0.5">
                      <Skeleton className="h-4 w-1/2" />
                      <Skeleton className="h-3 w-full bg-slate-100" />
                    </div>
                  </div>
                ))}
              </div>
            ) : displayedNotifications.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <Bell className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-slate-900">
                  {activeTab === "unread" ? "You're all caught up" : "No notifications yet"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {activeTab === "unread" ? "There is nothing new to read." : "Updates about your orders and account will appear here."}
                </p>
              </div>
            ) : (
              displayedNotifications.map((n) => {
                const Icon = ICONS[n.type] ?? Bell;
                return (
                  <div
                    key={n.id}
                    onClick={() => handleMarkAsRead(n)}
                    {...pressable(() => handleMarkAsRead(n))}
                    className={cn(
                      "group flex cursor-pointer items-start gap-3 px-4 py-3.5 transition-colors",
                      n.is_read ? "hover:bg-slate-50" : "bg-blue-50/50 hover:bg-blue-50"
                    )}
                  >
                    <div
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                        n.is_read ? "bg-slate-100 text-slate-500" : "bg-[#024AE5]/10 text-[#024AE5]"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={cn("break-words text-sm leading-snug", n.is_read ? "font-medium text-slate-700" : "font-semibold text-slate-900")}>
                        {n.title}
                        {!n.is_read && <span className="sr-only"> (unread)</span>}
                      </p>
                      <p className="mt-0.5 line-clamp-3 break-words text-xs leading-relaxed text-slate-600">{n.message}</p>
                      <p className="mt-1 text-xs text-slate-400">{formatTimeAgo(n.created_at)}</p>
                    </div>
                    {/* Shows on hover / keyboard focus; always visible on phones. */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemove(n);
                      }}
                      onKeyDown={(e) => e.stopPropagation()}
                      aria-label={`Remove notification: ${n.title}`}
                      className="-mr-1.5 -mt-0.5 shrink-0 cursor-pointer rounded-md p-1.5 text-slate-400 transition-opacity hover:bg-slate-200/70 hover:text-slate-700 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {notifications.length > 0 && (
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-200 px-2 py-2">
              <button
                type="button"
                onClick={handleClearRead}
                disabled={isPending || readCount === 0}
                className="cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:pointer-events-none disabled:opacity-40"
              >
                Clear read{readCount > 0 ? ` (${readCount})` : ""}
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                disabled={isPending}
                aria-live="polite"
                className={cn(
                  "cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium transition-colors disabled:opacity-40",
                  confirmClearAll ? "bg-rose-600 text-white hover:bg-rose-700" : "text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                )}
              >
                {confirmClearAll ? "Tap again to clear all" : "Clear all"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
