"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { sendPageView } from "./pageView";

/**
 * Counts one visit each time a page is opened: on a full load, and on every
 * move to another page. Filters, sorting and paging only change the query
 * string, so they don't count as new visits.
 */
export default function PageViewTracker() {
  const pathname = usePathname();
  // React runs effects twice in development; count the page once.
  const lastCounted = useRef<string | null>(null);

  useEffect(() => {
    if (lastCounted.current === pathname) return;
    lastCounted.current = pathname;
    sendPageView(pathname);
  }, [pathname]);

  return null;
}
