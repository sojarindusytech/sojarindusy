"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthContext } from "@/lib/auth-guard";
import { getSessionProfile } from "@/lib/server/session";
import { createNotification } from "@/lib/server/notifications";
import { normalizeMobile, validateInquiry, type CleanInquiry } from "@/lib/contact";
import { BROCHURE_MESSAGE, BROCHURE_REUSE_HOURS, hoursAgo } from "@/lib/brochure";
import type { Profile } from "@/types/database.types";

export interface BrochureDetails {
  fullName: string;
  email: string;
  mobile: string;
  company?: string;
  privacyAccepted: boolean;
  /** Honeypot: a hidden field people never fill in. */
  website?: string;
}

export type BrochureResult =
  | { success: true; url: string }
  | { success: false; needsDetails: true }
  | { success: false; needsDetails?: false; error: string };

const GENERIC_ERROR = "We could not prepare the download right now. Please try again in a few minutes.";

/**
 * Records who wants the brochure and returns a download link. Signed-in users are recorded from
 * their profile (anything the browser sends is ignored); visitors must give their details first.
 * No record, no link: /api/brochure only serves the file for a stored request.
 */
export async function requestBrochure(details?: BrochureDetails): Promise<BrochureResult> {
  try {
    const ctx = await getAuthContext();
    let contact: CleanInquiry;

    if (ctx) {
      const profile = (await getSessionProfile(ctx.userId)) as Profile | null;
      const email = ctx.email.toLowerCase();
      const name = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ").trim();
      contact = {
        full_name: (name || email).slice(0, 100),
        email,
        mobile: normalizeMobile(profile?.mobile ?? ""),
        message: brochureMessage("registered user", profile?.company_name),
      };
    } else {
      if (!details) return { success: false, needsDetails: true };
      if (typeof details.website === "string" && details.website.trim()) return { success: false, error: GENERIC_ERROR };
      if (typeof details.mobile !== "string" || !details.mobile.trim()) {
        return { success: false, error: "Please enter your mobile number." };
      }
      const checked = validateInquiry({ ...details, message: brochureMessage("website visitor", details.company) });
      if ("error" in checked) return { success: false, error: checked.error };
      contact = checked.data;
    }

    const db = createAdminClient();
    const { data: recent, error: recentError } = await db
      .from("contact_submissions")
      .select("id")
      .eq("email", contact.email)
      .like("message", `${BROCHURE_MESSAGE}%`)
      .gte("created_at", hoursAgo(BROCHURE_REUSE_HOURS))
      .limit(1);
    if (recentError) throw recentError;
    const existing = (recent as { id: string }[] | null)?.[0];
    if (existing) return { success: true, url: `/api/brochure?id=${existing.id}` };

    const { data, error } = await db
      .from("contact_submissions")
      // Visitors tick the consent box; signed-in users only see the notice under the button.
      .insert({ ...contact, status: "unread", privacy_accepted: !ctx, admin_notes: null } as never)
      .select("id")
      .single();
    if (error) throw error;

    await createNotification({
      role: "admin",
      title: "Brochure downloaded",
      message: `${contact.full_name} (${contact.email}) requested the brochure.`,
      type: "info",
      link: "/admin/inquiries",
    }).catch((err) => console.warn("[requestBrochure] admin notification skipped:", err));

    return { success: true, url: `/api/brochure?id=${(data as { id: string }).id}` };
  } catch (err) {
    console.error("[requestBrochure]", err);
    return { success: false, error: GENERIC_ERROR };
  }
}

function brochureMessage(who: string, company: unknown): string {
  const name = typeof company === "string" ? company.trim().slice(0, 150) : "";
  return `${BROCHURE_MESSAGE} (${who})${name ? `. Company: ${name}` : ""}`;
}
