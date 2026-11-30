import type { KeyboardEvent } from "react";

/**
 * Props that make a clickable non-button element (a card, a row, an upload area) usable from
 * the keyboard: it can be tabbed to, is announced as a button, and Enter or Space activate it.
 * Keys pressed inside a child control (an input or button in the row) are left alone.
 */
export function pressable(onActivate: () => void, label?: string) {
  return {
    role: "button" as const,
    tabIndex: 0,
    ...(label ? { "aria-label": label } : {}),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.target !== e.currentTarget) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onActivate();
      }
    },
  };
}
