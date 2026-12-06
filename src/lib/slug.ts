/** URL slug from free text: lowercase, letters/digits/hyphens only ("4-Flute End Mill" -> "4-flute-end-mill"). */
export function toSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const MAX_SLUG_LENGTH = 120;
