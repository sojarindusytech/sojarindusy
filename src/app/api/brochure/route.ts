import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { BROCHURE_LINK_HOURS, BROCHURE_MESSAGE, hoursAgo } from "@/lib/brochure";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Outside public/, so it can't be opened without a request (shipped by outputFileTracingIncludes).
const FILE = path.join(process.cwd(), "src", "assets", "docs", "sojar-brochure.pdf");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The brochure PDF, only for a recent request stored by requestBrochure(). */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!(await isRecentRequest(id))) return NextResponse.redirect(new URL("/#brochure", req.url));

  const { size } = await stat(FILE);
  // Streamed: the file is larger than a normal serverless response may be.
  return new Response(Readable.toWeb(createReadStream(FILE)) as ReadableStream, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(size),
      "Content-Disposition": 'attachment; filename="Sojar-Solutions-Brochure.pdf"',
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

async function isRecentRequest(id: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  const { data } = await createAdminClient()
    .from("contact_submissions")
    .select("id")
    .eq("id", id)
    .like("message", `${BROCHURE_MESSAGE}%`)
    .gte("created_at", hoursAgo(BROCHURE_LINK_HOURS))
    .maybeSingle();
  return !!data;
}
