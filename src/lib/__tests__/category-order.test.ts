import { describe, expect, it } from "vitest";
import { compareCategories } from "../category-order";

const names = (list: { name: string; display_order?: number }[]) => [...list].sort(compareCategories).map((c) => c.name);

describe("compareCategories", () => {
  it("reads numbers in names as numbers", () => {
    expect(names([{ name: "10 Flutes" }, { name: "2 Flutes" }, { name: "1 Flutes" }, { name: "6 Flutes" }, { name: "3 Flutes" }]))
      .toEqual(["1 Flutes", "2 Flutes", "3 Flutes", "6 Flutes", "10 Flutes"]);
    expect(names([{ name: "M12" }, { name: "M3" }, { name: "M10" }])).toEqual(["M3", "M10", "M12"]);
  });

  it("puts Display Order first, then name, ignoring case", () => {
    expect(names([
      { name: "zeta", display_order: 1 },
      { name: "Alpha", display_order: 2 },
      { name: "beta", display_order: 1 },
    ])).toEqual(["beta", "zeta", "Alpha"]);
  });
});
