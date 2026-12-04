/** Splits text around every case-insensitive occurrence of query; odd indexes are the matches. */
export function splitMatch(text: string, query: string | null | undefined): string[] {
  const q = (query ?? "").trim();
  if (!q) return [text];
  return text.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"));
}
