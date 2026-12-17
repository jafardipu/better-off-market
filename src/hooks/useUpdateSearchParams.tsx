"use client";

import { useEffect, useReducer, useTransition } from "react";
import { useSearchParams, useRouter } from "next/navigation";

type ParamValue = string | null;
type ParamsUpdate = Record<string, ParamValue>;

export function useUpdateSearchParams(targetId?: string) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [, retry] = useReducer((count: number) => count + 1, 0);

  // About 1 in 200 filter clicks stalled: the new data arrived, but the page
  // kept the old list and count until something else re-rendered (Next 16.2.9).
  // Any re-render makes React finish the navigation, so nudge it while pending.
  useEffect(() => {
    if (!isPending) return;
    const timer = setInterval(retry, 500);
    return () => clearInterval(timer);
  }, [isPending]);

  return (updates: ParamsUpdate) => {
    const params = new URLSearchParams(searchParams.toString());

    // Apply all updates while preserving existing params
    Object.entries(updates).forEach(([key, value]) => {
      if (value === null) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
    });

    const url = `?${params.toString()}`;
    startTransition(() => router.push(url, { scroll: false }));

    // Smooth scroll to target section after navigation
    if (targetId) {
      setTimeout(() => {
        document
          .getElementById(targetId)
          ?.scrollIntoView({ behavior: "smooth" });
      }, 50);
    }
  };
}