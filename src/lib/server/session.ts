import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * The signed-in user and their profile row, looked up once per request.
 *
 * A page used to ask three times (header, layout guard, page loader), each a network round
 * trip to Supabase Auth plus a profile query. React's cache() shares the answer for the rest
 * of the same request (server render or server action) and is never reused across requests,
 * so one user's session can't leak to another.
 *
 * auth.getUser() (not getSession) still verifies the JWT with the Auth server.
 */
export const getSessionUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});

/** The profile row ("*" so a not-yet-migrated column never makes the lookup fail). */
export const getSessionProfile = cache(async (userId: string) => {
  const { data } = await createAdminClient().from("profiles").select("*").eq("id", userId).maybeSingle();
  return (data as Record<string, unknown> | null) ?? null;
});
