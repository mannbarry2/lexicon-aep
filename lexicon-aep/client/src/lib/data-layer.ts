import { FREE_TERMS, READER_KEY, READ_KEY } from "@shared/reader-limit";

/**
 * The Google data layer. Google Tag Manager and Adobe Experience Platform Tags (Launch, with the
 * Google Data Layer extension) can both read it. The full specification is in DATA-LAYER.md.
 *
 * Rules:
 * - Never put a name, an email address or an account ID in here.
 * - Names are snake_case. Use Google's recommended event names where one exists.
 * - Values stay in the data layer until they are replaced. So every event sends every field,
 *   and the ones that do not apply are undefined.
 */
declare global {
  interface Window {
    dataLayer: Record<string, unknown>[];
  }
}

export type PageType = "home" | "search_results" | "term" | "about" | "privacy" | "admin" | "not_found";

export interface PageView {
  type: PageType;
  title: string;
  /** Page of the list of terms, from 1. */
  listPage?: number;
  term?: TermData;
}

export interface TermData {
  id: number;
  slug: string;
  name: string;
  status: "current" | "legacy";
  category: string | undefined;
  categories: string[];
  word_count: number;
  image_count: number;
  has_definition: boolean;
  last_updated: string;
  /** full: signed in or gave an email. free: one of the free terms. locked: asked to sign in. */
  access: "full" | "free" | "locked";
}

interface EventFields {
  content_type?: string;
  content_id?: string;
  item_id?: string;
  content_location?: string;
  search_term?: string;
  search_results?: number;
  method?: string;
  vote_type?: "up" | "down";
  filter_type?: string;
  filter_value?: string;
  link_url?: string;
  link_domain?: string;
  link_text?: string;
  link_location?: string;
}

const NO_FIELDS: Record<keyof EventFields, undefined> = {
  content_type: undefined,
  content_id: undefined,
  item_id: undefined,
  content_location: undefined,
  search_term: undefined,
  search_results: undefined,
  method: undefined,
  vote_type: undefined,
  filter_type: undefined,
  filter_value: undefined,
  link_url: undefined,
  link_domain: undefined,
  link_text: undefined,
  link_location: undefined,
};

let account: "none" | "signed_in" | "owner" = "none";

export function setAccount(signedIn: boolean, owner: boolean) {
  account = owner ? "owner" : signedIn ? "signed_in" : "none";
}

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function user() {
  let read = 0;
  try {
    const saved = JSON.parse(stored(READ_KEY) || "[]");
    read = Array.isArray(saved) ? saved.length : 0;
  } catch {
    // No count
  }
  const gaveEmail = stored(READER_KEY) === "1";
  return {
    login_status: account === "none" ? "signed_out" : "signed_in",
    user_type: account === "owner" ? "owner" : account === "signed_in" || gaveEmail ? "reader" : "visitor",
    free_terms_read: read,
    free_terms_limit: FREE_TERMS,
  };
}

/** Takes out anything that looks like an email address, in case somebody types one into the search box. */
export function withoutEmail(text: string): string {
  return text.replace(/[^\s@]+@[^\s@]+/g, "[email]");
}

function push(message: Record<string, unknown>) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(message);
}

export function track(event: string, fields: EventFields = {}) {
  push({ event, ...NO_FIELDS, ...fields, user: user() });
}

const SECTIONS: Record<PageType, string> = {
  home: "lexicon",
  search_results: "lexicon",
  term: "lexicon",
  about: "information",
  privacy: "information",
  admin: "admin",
  not_found: "error",
};

/** The address without anything that could hold personal data. */
function cleanAddress(): string {
  const url = new URL(window.location.href);
  url.hash = "";
  url.searchParams.forEach((value, name) => {
    const clean = withoutEmail(value);
    if (clean !== value) url.searchParams.set(name, clean);
  });
  return url.href;
}

let previousAddress: string | undefined;

export function trackPageView(view: PageView) {
  const address = cleanAddress();
  const url = new URL(address);
  push({
    event: "page_view",
    ...NO_FIELDS,
    page_title: view.title,
    page_location: address,
    page_referrer: withoutEmail(previousAddress ?? document.referrer),
    page: {
      type: view.type,
      section: SECTIONS[view.type],
      path: url.pathname,
      query: url.search,
      hostname: url.hostname,
      language: document.documentElement.lang || "en",
      list_page: view.listPage,
      environment: url.hostname === "lexiconaep.barrymann.com" ? "production" : "development",
      // The first page of a visit comes from the server. The others are drawn in the browser.
      load_type: previousAddress === undefined ? "initial" : "virtual",
    },
    term: view.term ?? null,
    user: user(),
  });
  previousAddress = address;
  if (view.term) {
    const fields = { content_type: "term", content_id: view.term.slug, item_id: view.term.slug };
    track("term_view", fields);
    if (view.term.access === "locked") track("term_limit_reached", fields);
  }
}

function placeOf(element: Element): string {
  if (element.closest("header")) return "header";
  if (element.closest("footer")) return "footer";
  if (element.closest(".term-definition")) return "term_definition";
  if (element.closest("[data-track-location]")) {
    return element.closest("[data-track-location]")!.getAttribute("data-track-location")!;
  }
  return "main";
}

/** Clicks on links: to another term, and to other sites. One listener covers every page. */
export function listenForLinks() {
  const onClick = (event: MouseEvent) => {
    if (event.button > 1) return;
    const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!link) return;
    let url: URL;
    try {
      url = new URL(link.href);
    } catch {
      return;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    const place = placeOf(link);
    if (url.hostname !== window.location.hostname) {
      track("outbound_click", {
        link_url: withoutEmail(url.href),
        link_domain: url.hostname,
        link_text: (link.textContent?.trim() || link.getAttribute("aria-label") || "").slice(0, 100),
        link_location: place,
      });
      return;
    }
    const slug = /^\/term\/([^/]+)$/.exec(url.pathname)?.[1];
    if (slug) selectTerm(decodeURIComponent(slug), place);
  };
  document.addEventListener("click", onClick, true);
  document.addEventListener("auxclick", onClick, true);
  return () => {
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("auxclick", onClick, true);
  };
}

export function selectTerm(slug: string, place: string, searchTerm?: string) {
  track("select_content", {
    content_type: "term",
    content_id: slug,
    item_id: slug,
    content_location: place,
    search_term: searchTerm ? withoutEmail(searchTerm) : undefined,
  });
}
