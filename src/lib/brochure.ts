/** Brochure requests are stored as website inquiries; their message starts with this. */
export const BROCHURE_MESSAGE = "Brochure download";
/** A repeat request within this time reuses the earlier entry instead of filling the inbox. */
export const BROCHURE_REUSE_HOURS = 24;
/** How long a download link works. Longer than the reuse time, so a reused entry always still works. */
export const BROCHURE_LINK_HOURS = 48;

export const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
