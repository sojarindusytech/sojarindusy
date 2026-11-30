/**
 * A notification's link, only if it points inside this site ("/admin/orders", "/dashboard?x=1").
 * Anything else (another site, "//host", "javascript:", backslash tricks) becomes null, so the
 * bell can never send someone off-site, whatever ends up stored in the row.
 */
export function safeInternalLink(link: string | null | undefined): string | null {
  const v = (link ?? "").trim();
  if (!v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\") || /[\s\u0000-\u001f]/.test(v)) return null;
  return v;
}
