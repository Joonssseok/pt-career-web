"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { publicPath, trackEvent } from "@/lib/analytics";
import {
  isProfileTrafficPath,
  readShareSource,
  type TrafficSource,
} from "@/lib/traffic-sources";

type Entry = {
  path: string;
  internal: boolean;
  source?: TrafficSource;
};

export function SiteStatistics() {
  const path = usePathname();
  const entry = useRef<Entry | null>(null);
  useEffect(() => {
    if (entry.current?.path === path) return;
    const internal =
      entry.current !== null ||
      document.referrer.startsWith(`${location.origin}/`);
    const source = isProfileTrafficPath(path)
      ? (readShareSource(location.search) ??
        (internal ? "internal" : undefined))
      : undefined;
    entry.current = { path, internal, source };
    if (publicPath(path)) trackEvent("pageview", undefined, entry.current);
  }, [path]);
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const a = (e.target as Element)?.closest?.("a");
      if (!a || !isProfileTrafficPath(location.pathname)) return;
      const href = a.getAttribute("href") || "";
      if (!a.closest("[data-profile-contact]")) return;
      if (
        /^(https?:|mailto:|tel:)/.test(href) &&
        !a.hasAttribute("data-ad-campaign")
      )
        trackEvent(
          "contact",
          undefined,
          entry.current?.path === location.pathname ? entry.current : undefined,
        );
    };
    const submit = (e: SubmitEvent) => {
      const f = e.target as HTMLFormElement;
      if (f.querySelector('input[type="search"],input[name="query"]'))
        trackEvent("search");
    };
    document.addEventListener("click", click);
    document.addEventListener("submit", submit);
    return () => {
      document.removeEventListener("click", click);
      document.removeEventListener("submit", submit);
    };
  }, []);
  return null;
}
