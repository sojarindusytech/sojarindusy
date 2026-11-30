/**
 * 20261029_notification_reads: signed-in users can no longer write notifications, read state for
 * broadcasts is per user, and old notifications can be purged.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb, type Row, type TestDb } from "./test-db";

const userA = "00000000-0000-4000-8000-0000000000a1";
const userB = "00000000-0000-4000-8000-0000000000b2";
let t: TestDb;
const q = async (sql: string, params: unknown[] = []) => (await t.db.query<Row>(sql, params)).rows;

beforeEach(async () => {
  t = await createTestDb({ applyNew: true });
  for (const [id, email] of [[userA, "a@x.in"], [userB, "b@x.in"]]) {
    await q(`INSERT INTO auth.users (id, email) VALUES ($1, $2)`, [id, email]);
    await q(`INSERT INTO public.profiles (id, email) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING`, [id, email]);
  }
});

const grants = async (table: string) =>
  (await t.db.query<{ grantee: string; privilege_type: string }>(
    `SELECT grantee, privilege_type FROM information_schema.role_table_grants WHERE table_schema = 'public' AND table_name = $1`,
    [table]
  )).rows;

describe("notifications hardening", () => {
  it("signed-in users have no write access to notifications (no more rewriting titles or links)", async () => {
    const writes = (await grants("notifications")).filter(
      (g) => ["authenticated", "anon"].includes(g.grantee) && ["INSERT", "UPDATE", "DELETE"].includes(g.privilege_type)
    );
    expect(writes).toEqual([]);
    const policies = await q(`SELECT policyname FROM pg_policies WHERE tablename = 'notifications' AND cmd = 'UPDATE'`);
    expect(policies).toEqual([]);
  });

  it("broadcast read state is per user", async () => {
    const [{ id }] = await q(`INSERT INTO public.notifications (role, title, message) VALUES ('admin', 'T', 'M') RETURNING id`);
    await q(`INSERT INTO public.notification_reads (notification_id, user_id) VALUES ($1, $2)`, [id, userA]);
    expect(await q(`SELECT user_id FROM public.notification_reads WHERE notification_id = $1`, [id])).toEqual([{ user_id: userA }]);
    // The same user reading twice is one row.
    await expect(q(`INSERT INTO public.notification_reads (notification_id, user_id) VALUES ($1, $2)`, [id, userA])).rejects.toThrow();
    // Removing the notification removes its reads.
    await q(`DELETE FROM public.notifications WHERE id = $1`, [id]);
    expect(await q(`SELECT 1 FROM public.notification_reads`)).toHaveLength(0);
  });

  it("customers can't read or write the reads table", async () => {
    expect((await grants("notification_reads")).some((g) => g.grantee === "authenticated" || g.grantee === "anon")).toBe(false);
  });

  it("purge removes old read and broadcast notifications, keeps unread direct ones", async () => {
    await q(`INSERT INTO public.notifications (user_id, title, message, is_read, created_at) VALUES ($1, 'old read', 'm', true, now() - interval '120 days')`, [userA]);
    await q(`INSERT INTO public.notifications (user_id, title, message, is_read, created_at) VALUES ($1, 'old unread', 'm', false, now() - interval '120 days')`, [userB]);
    await q(`INSERT INTO public.notifications (role, title, message, created_at) VALUES ('admin', 'old broadcast', 'm', now() - interval '120 days')`);
    await q(`INSERT INTO public.notifications (user_id, title, message, is_read) VALUES ($1, 'new read', 'm', true)`, [userA]);
    const [{ n }] = await t.service<{ n: number }>(`SELECT public.purge_old_notifications(90) AS n`).then((r) => [r]);
    expect(n).toBe(2);
    expect((await q(`SELECT title FROM public.notifications ORDER BY title`)).map((r) => r.title)).toEqual(["new read", "old unread"]);
    await expect(q(`SELECT public.purge_old_notifications(1)`)).rejects.toThrow(/KEEP_AT_LEAST_7_DAYS/);
  });

  it("hiding a broadcast hides it for that user only, and the counts follow", async () => {
    const [{ id }] = await q(`INSERT INTO public.notifications (role, title, message) VALUES ('customer', 'All customers', 'm') RETURNING id`);
    await q(`INSERT INTO public.notifications (user_id, title, message) VALUES ($1, 'Only A', 'm')`, [userA]);
    const list = async (user: string) =>
      (await t.service<{ rows: { title: string }[] }>(`SELECT coalesce(json_agg(x), '[]') AS rows FROM public.notifications_for($1, ARRAY['customer'], 40) x`, [user])).rows.map((r) => r.title).sort();
    const unread = async (user: string) =>
      (await t.service<{ n: number }>(`SELECT public.notifications_unread_count($1, ARRAY['customer']) AS n`, [user])).n;

    expect(await list(userA)).toEqual(["All customers", "Only A"]);
    expect(await unread(userA)).toBe(2);
    expect(await unread(userB)).toBe(1);

    // A hides the broadcast: gone for A, still there for B.
    await q(`INSERT INTO public.notification_reads (notification_id, user_id, dismissed) VALUES ($1, $2, true)`, [id, userA]);
    expect(await list(userA)).toEqual(["Only A"]);
    expect(await unread(userA)).toBe(1);
    expect(await list(userB)).toEqual(["All customers"]);
    expect(await unread(userB)).toBe(1);
  });
});
