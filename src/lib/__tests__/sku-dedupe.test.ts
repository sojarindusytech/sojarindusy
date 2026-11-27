import { describe, expect, it } from "vitest";
import { describeSkipped, splitDuplicateSkus } from "../sku-dedupe";

describe("splitDuplicateSkus", () => {
  it("keeps the first of a repeated SKU and skips later copies and existing ones", () => {
    const rows = [
      { sku: "A1", price: 1 },
      { sku: " B2 ", price: 2 },
      { sku: "A1", price: 3 },
      { sku: "C3", price: 4 },
      { sku: "", price: 5 },
      { sku: "C3", price: 6 },
    ];
    const { keep, skipped } = splitDuplicateSkus(rows, ["C3"]);
    expect(keep).toEqual([{ sku: "A1", price: 1 }, { sku: "B2", price: 2 }]);
    expect(skipped).toEqual([
      { sku: "A1", reason: "duplicate_in_file" },
      { sku: "C3", reason: "already_exists" },
      { sku: "", reason: "blank" },
      { sku: "C3", reason: "duplicate_in_file" },
    ]);
  });

  it("compares codes exactly (case matters, like the database)", () => {
    expect(splitDuplicateSkus([{ sku: "ab" }, { sku: "AB" }], []).keep).toHaveLength(2);
  });

  it("describes what was skipped", () => {
    expect(describeSkipped([])).toBe("");
    expect(describeSkipped([{ sku: "A1", reason: "already_exists" }])).toBe("Skipped 1 SKU: A1 (already exists).");
    const many = Array.from({ length: 7 }, (_, i) => ({ sku: `S${i}`, reason: "duplicate_in_file" as const }));
    expect(describeSkipped(many)).toMatch(/^Skipped 7 SKUs: .* and 2 more\.$/);
  });
});
