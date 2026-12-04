import { describe, expect, it } from "vitest";
import { splitMatch } from "../highlight";

describe("splitMatch", () => {
  it("puts every case-insensitive match at an odd index", () => {
    expect(splitMatch("SIH65-sih", "sih")).toEqual(["", "SIH", "65-", "sih", ""]);
  });
  it("treats the query as plain text, not a pattern", () => {
    expect(splitMatch("R0.5 x R015", "0.5")).toEqual(["R", "0.5", " x R015"]);
    expect(splitMatch("A(1)", "(")).toEqual(["A", "(", "1)"]);
  });
  it("leaves text whole without a query or match", () => {
    expect(splitMatch("SIH65", "  ")).toEqual(["SIH65"]);
    expect(splitMatch("SIH65", "zz")).toEqual(["SIH65"]);
  });
});
