"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthContext, isAdminRole, type AuthContext } from "@/lib/auth-guard";
import { selectAll } from "@/lib/server/select-all";
import { safeInternalLink } from "@/lib/notification-link";
import type { AppNotification } from "@/types/database.types";

// Creating notifications is server-only: see src/lib/server/notifications.ts.
//
// Everything here runs with the service client and checks ownership itself; signed-in users have
// no write access to the tables (20261029_notification_reads). A notification is either sent to
// one user (read state: notifications.is_read) or broadcast to a role (read state per user:
// notification_reads), so one admin opening a broadcast no longer marks it read for every admin.

/** The broadcast roles a user receives. */
const rolesFor = (ctx: AuthContext): string[] =>
  isAdminRole(ctx.role) ? ["admin", "platform_owner"] : [ctx.role ?? "customer"];

/** PostgREST filter: sent to me, or broadcast to one of my roles. */
const visibleTo = (ctx: AuthContext) => `user_id.eq.${ctx.userId},role.in.(${rolesFor(ctx).join(",")})`;

const db = () => createAdminClient();

type Rpc = (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
const rpc: Rpc = (fn, args) => {
  const c = db();
  return (c.rpc.bind(c) as unknown as Rpc)(fn, args);
};

export async function getUserNotifications(limit: number = 40): Promise<{
  data: AppNotification[];
  unreadCount: number;
  error?: string | null;
}> {
  const ctx = await getAuthContext();
  if (!ctx) return { data: [], unreadCount: 0, error: null };
  const roles = rolesFor(ctx);

  try {
    // One query each, in the database: hidden items left out, read state per user (20261030).
    const [list, count] = await Promise.all([
      rpc("notifications_for", { p_user: ctx.userId, p_roles: roles, p_limit: limit }),
      rpc("notifications_unread_count", { p_user: ctx.userId, p_roles: roles }),
    ]);
    if (list.error) throw new Error(list.error.message);
    const data = ((list.data ?? []) as AppNotification[]).map((n) => ({ ...n, link: safeInternalLink(n.link) }));
    return { data, unreadCount: Number(count.data) || 0, error: null };
  } catch (err) {
    console.error("[getUserNotifications]", err);
    return { data: [], unreadCount: 0, error: "Notifications could not be loaded." };
  }
}

/** Marks one notification read for the current user only. */
export async function markNotificationAsRead(id: string): Promise<{ success: boolean; error?: string }> {
  const ctx = await getAuthContext();
  if (!ctx) return { success: false, error: "Not authenticated" };

  const { data } = await db().from("notifications" as never).select("id, user_id, role").eq("id", id).or(visibleTo(ctx)).maybeSingle();
  const n = data as { id: string; user_id: string | null; role: string | null } | null;
  if (!n) return { success: false, error: "Notification not found." };

  const { error } = n.user_id
    ? await db().from("notifications" as never).update({ is_read: true, updated_at: new Date().toISOString() } as never).eq("id", n.id).eq("user_id", ctx.userId)
    : await db().from("notification_reads" as never).upsert({ notification_id: n.id, user_id: ctx.userId } as never, { onConflict: "notification_id,user_id", ignoreDuplicates: true });
  if (error) return { success: false, error: "Could not mark it as read." };
  return { success: true };
}

/** Marks everything the current user can see as read, for them only. */
export async function markAllNotificationsAsRead(): Promise<{ success: boolean; error?: string }> {
  const ctx = await getAuthContext();
  if (!ctx) return { success: false, error: "Not authenticated" };

  try {
    const { error: directErr } = await db()
      .from("notifications" as never)
      .update({ is_read: true, updated_at: new Date().toISOString() } as never)
      .eq("user_id", ctx.userId)
      .eq("is_read", false);
    if (directErr) throw new Error(directErr.message);

    // Broadcasts: record a read for each one this user hasn't read yet.
    const [broadcasts, reads] = await Promise.all([
      selectAll<{ id: string }>((f, t) => db().from("notifications" as never).select("id").in("role", rolesFor(ctx)).order("id").range(f, t)),
      selectAll<{ notification_id: string }>((f, t) => db().from("notification_reads" as never).select("notification_id").eq("user_id", ctx.userId).order("notification_id").range(f, t)),
    ]);
    const already = new Set(reads.map((r) => r.notification_id));
    const rows = broadcasts.filter((b) => !already.has(b.id)).map((b) => ({ notification_id: b.id, user_id: ctx.userId }));
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await db()
        .from("notification_reads" as never)
        .upsert(rows.slice(i, i + 500) as never, { onConflict: "notification_id,user_id", ignoreDuplicates: true });
      if (error) throw new Error(error.message);
    }
    return { success: true };
  } catch (err) {
    console.error("[markAllNotificationsAsRead]", err);
    return { success: false, error: "Could not mark all as read." };
  }
}

/**
 * Removes a notification from the user's bell. One sent to them is deleted; one broadcast to
 * their role is shared, so it is hidden for them only (everyone else still sees it).
 */
export async function removeNotification(id: string): Promise<{ success: boolean; error?: string }> {
  const ctx = await getAuthContext();
  if (!ctx) return { success: false, error: "Not authenticated" };

  const { data } = await db().from("notifications" as never).select("id, user_id").eq("id", id).or(visibleTo(ctx)).maybeSingle();
  const n = data as { id: string; user_id: string | null } | null;
  if (!n) return { success: true }; // already gone

  const { error } = n.user_id
    ? await db().from("notifications" as never).delete().eq("id", n.id).eq("user_id", ctx.userId)
    : await db().from("notification_reads" as never).upsert({ notification_id: n.id, user_id: ctx.userId, dismissed: true } as never, { onConflict: "notification_id,user_id" });
  if (error) return { success: false, error: "Could not remove the notification." };
  return { success: true };
}

/** Kept for existing callers: same as removeNotification. */
export async function deleteNotification(id: string) {
  return removeNotification(id);
}

/** Removes every notification the user has already read. Unread ones stay. */
export async function clearReadNotifications(): Promise<{ success: boolean; error?: string }> {
  const ctx = await getAuthContext();
  if (!ctx) return { success: false, error: "Not authenticated" };
  const [direct, shared] = await Promise.all([
    db().from("notifications" as never).delete().eq("user_id", ctx.userId).eq("is_read", true),
    // A broadcast counts as read once it has a read row; hide all of those for this user.
    db().from("notification_reads" as never).update({ dismissed: true } as never).eq("user_id", ctx.userId).eq("dismissed", false),
  ]);
  if (direct.error || shared.error) {
    console.error("[clearReadNotifications]", direct.error?.message, shared.error?.message);
    return { success: false, error: "Could not clear read notifications." };
  }
  return { success: true };
}

/** Removes everything from the user's bell, read or not. */
export async function clearAllNotifications(): Promise<{ success: boolean; error?: string }> {
  const ctx = await getAuthContext();
  if (!ctx) return { success: false, error: "Not authenticated" };
  try {
    const { error: directErr } = await db().from("notifications" as never).delete().eq("user_id", ctx.userId);
    if (directErr) throw new Error(directErr.message);
    const broadcasts = await selectAll<{ id: string }>((f, t) =>
      db().from("notifications" as never).select("id").in("role", rolesFor(ctx)).order("id").range(f, t)
    );
    const rows = broadcasts.map((b) => ({ notification_id: b.id, user_id: ctx.userId, dismissed: true }));
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await db().from("notification_reads" as never).upsert(rows.slice(i, i + 500) as never, { onConflict: "notification_id,user_id" });
      if (error) throw new Error(error.message);
    }
    return { success: true };
  } catch (err) {
    console.error("[clearAllNotifications]", err);
    return { success: false, error: "Could not clear notifications." };
  }
}
