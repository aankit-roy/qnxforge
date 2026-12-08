"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";

export function useRouteTransitionIndicator() {
  const pathname = usePathname();
  const [pendingFromPath, setPendingFromPath] = useState<string | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const currentPathRef = useRef(pathname);

  useEffect(() => {
    currentPathRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) {
        return;
      }

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("http")) {
        return;
      }

      let nextUrl: URL;
      try {
        nextUrl = new URL(anchor.href, window.location.origin);
      } catch {
        return;
      }

      if (nextUrl.origin !== window.location.origin) {
        return;
      }

      if (nextUrl.pathname === currentPathRef.current) {
        return;
      }

      const startedAtPath = currentPathRef.current;
      setPendingFromPath(startedAtPath);

      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = window.setTimeout(() => {
        setPendingFromPath((prev) => (prev === startedAtPath ? null : prev));
      }, 4000);
    };

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const isNavigating =
    pendingFromPath !== null && pendingFromPath === pathname;

  return isNavigating;
}

export function TopNavigationBarLoader({ active }: { active: boolean }) {
  if (!active) {
    return null;
  }

  return (
    <div
      role="progressbar"
      aria-label="Loading page"
      aria-busy="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden bg-accent/20"
    >
      <div className="qnx-progress-bar h-full w-1/2 rounded-full bg-gradient-to-r from-accent via-accent-secondary to-accent" />
    </div>
  );
}

export function HeaderTransitionPill({ active }: { active: boolean }) {
  if (!active) {
    return null;
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/12 px-2.5 py-1 text-xs font-medium text-accent">
      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
      <span className="hidden sm:inline">Loading view...</span>
    </span>
  );
}
