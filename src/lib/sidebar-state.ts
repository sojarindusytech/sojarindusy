/**
 * Desktop sidebar collapsed / open, kept in a cookie (not localStorage) so the server layout
 * renders the right width first and the page never flashes open-then-collapsed.
 * No React imports here: server layouts read SIDEBAR_COOKIE.
 */
export const SIDEBAR_COOKIE = {
  admin: "admin_sidebar_collapsed",
  customer: "customer_sidebar_collapsed",
} as const;

export function saveSidebarCollapsed(cookie: string, collapsed: boolean) {
  document.cookie = `${cookie}=${collapsed ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
}
