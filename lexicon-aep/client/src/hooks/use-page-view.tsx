import { useEffect, useRef, useState } from "react";
import { useLocation, useSearch as useAddressSearch } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useSearch } from "@/hooks/use-search";
import { listenForLinks, PageType, PageView, setAccount, trackPageView } from "@/lib/data-layer";

/** True once it is known whether the visitor is signed in, or after three seconds without an answer. */
export function useAccountKnown(): boolean {
  const { isLoading, isLoggedIn, isAdmin } = useAuth();
  const [waited, setWaited] = useState(false);
  setAccount(isLoggedIn, isAdmin);
  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), 3000);
    return () => clearTimeout(timer);
  }, []);
  return !isLoading || waited;
}

/** Sends one page_view for each new key. Pass undefined while the page is still loading. */
export function usePageView(key: string | undefined, view: () => PageView | undefined) {
  const known = useAccountKnown();
  const sent = useRef<string>();
  useEffect(() => {
    if (!known || key === undefined || sent.current === key) return;
    sent.current = key;
    const page = view();
    if (page) trackPageView(page);
  });
}

const TYPES: Record<string, PageType> = {
  "/": "home",
  "/categories": "home",
  "/about": "about",
  "/privacy": "privacy",
  "/admin": "admin",
  "/add-word": "admin",
  "/edit-meaning": "admin",
  "/images": "admin",
  "/manage-categories": "admin",
};

/** Page views for every page except a term, which sends its own once the term has loaded. */
export function PageViews({ title }: { title: string }) {
  const [location] = useLocation();
  const address = new URLSearchParams(useAddressSearch());
  const { searchQuery } = useSearch();
  useEffect(listenForLinks, []);

  let type: PageType = TYPES[location] ?? "not_found";
  const listPage = type === "home" ? Number(address.get("page")) || 1 : undefined;
  const query = type === "home" ? searchQuery.trim() : "";
  if (query) type = "search_results";
  const isTerm = /^\/term\/[^/]+$/.test(location) || /^\/term\/id\/[^/]+$/.test(location);

  usePageView(isTerm ? `term:${location}` : `${location}|${listPage}|${query}`, () =>
    isTerm
      ? undefined
      : { type, title: type === "not_found" ? "Page not found | AEP Lexicon" : title, listPage },
  );
  return null;
}
