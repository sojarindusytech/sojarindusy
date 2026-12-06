"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};
/** True after hydration (portals need document.body), without a setState-in-effect re-render. */
export const useIsClient = () => useSyncExternalStore(noopSubscribe, () => true, () => false);
