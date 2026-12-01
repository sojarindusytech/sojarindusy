import { describe, expect, it } from "vitest";
import { compareProductSeries, parseSeriesNo } from "../series-order";

describe("compareProductSeries", () => {
  it("lowest series first, unnumbered after (newest first), numeric strings from the database work", () => {
    const list = [
      { t: "no-old", series_no: null, created_at: "2026-01-01" },
      { t: "s3", series_no: 3, created_at: "2026-01-01" },
      { t: "s10", series_no: "10", created_at: "2026-01-01" },
      { t: "no-new", series_no: null, created_at: "2026-06-01" },
      { t: "s1.5", series_no: "1.5", created_at: "2026-01-01" },
    ];
    expect([...list].sort(compareProductSeries).map((p) => p.t)).toEqual(["s1.5", "s3", "s10", "no-new", "no-old"]);
  });
});

describe("parseSeriesNo", () => {
  it("blank is none; numbers kept; negatives and text refused", () => {
    expect(parseSeriesNo("")).toEqual({ value: null });
    expect(parseSeriesNo("  12 ")).toEqual({ value: 12 });
    expect(parseSeriesNo(10.5)).toEqual({ value: 10.5 });
    expect(parseSeriesNo("-1")).toHaveProperty("error");
    expect(parseSeriesNo("abc")).toHaveProperty("error");
  });
});
