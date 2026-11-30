import { describe, expect, it } from "vitest";
import { safeInternalLink } from "../notification-link";

describe("safeInternalLink", () => {
  it("keeps in-site paths", () => {
    expect(safeInternalLink("/admin/orders")).toBe("/admin/orders");
    expect(safeInternalLink(" /dashboard?tab=1 ")).toBe("/dashboard?tab=1");
  });

  it("drops anything that could leave the site", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "dashboard", "/a\nb", "", null, undefined]) {
      expect(safeInternalLink(bad as string | null | undefined)).toBeNull();
    }
  });
});
