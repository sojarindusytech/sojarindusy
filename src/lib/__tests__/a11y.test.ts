import { describe, expect, it, vi } from "vitest";
import type { KeyboardEvent } from "react";
import { pressable } from "../a11y";

const key = (k: string, fromChild = false) => {
  const el = {};
  return { key: k, target: fromChild ? {} : el, currentTarget: el, preventDefault: vi.fn() } as unknown as KeyboardEvent<HTMLElement>;
};

describe("pressable", () => {
  it("is focusable and announced as a button", () => {
    expect(pressable(() => {}, "Upload")).toMatchObject({ role: "button", tabIndex: 0, "aria-label": "Upload" });
  });

  it("Enter and Space activate it; other keys and keys from child controls do not", () => {
    const fn = vi.fn();
    const p = pressable(fn);
    p.onKeyDown(key("Enter"));
    p.onKeyDown(key(" "));
    p.onKeyDown(key("a"));
    p.onKeyDown(key("Enter", true));
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
