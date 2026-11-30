"use client";

import { useEffect, useMemo, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * App-wide "something is loading" counter behind the thin bar at the top of the screen
 * (TopProgressBar). Anything can start it; it shows while at least one job is running.
 */
let active = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Starts one job; call the returned function when it ends (safe to call twice). */
export function startProgress(): () => void {
  active += 1;
  emit();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    active = Math.max(0, active - 1);
    emit();
  };
}

/** Ends every job, e.g. once a navigation has landed. */
export function resetProgress() {
  if (active === 0) return;
  active = 0;
  emit();
}

export function useProgressActive(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => active > 0,
    () => false
  );
}

/** Shows the top bar while `pending` is true (e.g. a useTransition flag). */
export function useProgressWhile(pending: boolean) {
  useEffect(() => {
    if (!pending) return;
    return startProgress();
  }, [pending]);
}

/**
 * Drop-in for next/navigation's useRouter: refresh / push / replace run in a transition and light
 * the top bar until the new data has arrived, so a list reloading after an action is visible.
 */
export function useProgressRouter() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  useProgressWhile(pending);
  return useMemo(
    () => ({
      ...router,
      refresh: () => startTransition(() => router.refresh()),
      push: (href: string, options?: Parameters<typeof router.push>[1]) => startTransition(() => router.push(href, options)),
      replace: (href: string, options?: Parameters<typeof router.replace>[1]) => startTransition(() => router.replace(href, options)),
    }),
    [router]
  );
}
