import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/** Which of these SKU codes are already in the catalogue (archived SKUs included: the code stays taken). */
export async function findExistingSkus(skus: string[]): Promise<Set<string>> {
  const wanted = [...new Set(skus.map((s) => s.trim()).filter(Boolean))];
  const found = new Set<string>();
  const db = createAdminClient();
  // Chunked so a large CSV doesn't exceed the URL length of one request.
  for (let i = 0; i < wanted.length; i += 200) {
    const { data, error } = await db.from("product_variants").select("sku").in("sku", wanted.slice(i, i + 200));
    if (error) throw new Error(`Could not check existing SKUs: ${error.message}`);
    for (const r of (data ?? []) as { sku: string }[]) found.add(r.sku);
  }
  return found;
}
