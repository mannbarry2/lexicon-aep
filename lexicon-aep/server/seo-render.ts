import {
  ABOUT_MISSION, FEATURED_TERM_IDS, HOME_DESCRIPTION, HOME_TITLE, PAGE_META, PAGE_SIZE,
  SITE_NAME, SITE_URL, SOCIAL_IMAGE, isPlaceholder, plainText, termDescription, termTitle,
} from "@shared/seo";
import type { SeoData, SeoTerm } from "./seo-data";
import { escapeHtml, safeHtml } from "./safe-html";
import { LIMIT_SCRIPT } from "@shared/reader-limit";

/** What changes from page to page. The rest comes from index.html. */
export interface Page {
  status: number;
  title: string;
  description: string;
  canonical?: string;
  image?: string;
  type?: "website" | "article";
  noindex?: boolean;
  /** One of the terms that count towards the free limit. */
  limited?: boolean;
  structuredData?: unknown;
  body?: string;
  /** Data for the browser app, so that it can draw the page without asking for it again. */
  preload?: unknown;
}

/** JSON that cannot close the script element it sits in. */
function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

const PERSON_ID = "https://barrymann.com/#barry-mann";
const PERSON = {
  "@type": "Person",
  "@id": PERSON_ID,
  name: "Barry Mann",
  url: "https://barrymann.com/",
  jobTitle: "Adobe Experience Consultant",
  sameAs: [
    "https://www.linkedin.com/in/barrymann/",
    "https://www.youtube.com/@barrymann-b4i",
    "https://github.com/mannbarry2",
    "https://barrymann2.medium.com/",
  ],
};
const TERM_SET_ID = `${SITE_URL}/#lexicon`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const TERM_SET = {
  "@type": "DefinedTermSet",
  "@id": TERM_SET_ID,
  name: SITE_NAME,
  description: HOME_DESCRIPTION,
  url: `${SITE_URL}/`,
  inLanguage: "en",
  creator: { "@id": PERSON_ID },
};
const WEBSITE = {
  "@type": "WebSite",
  "@id": WEBSITE_ID,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  inLanguage: "en",
  publisher: { "@id": PERSON_ID },
};

export function termUrl(slug: string): string {
  return `${SITE_URL}/term/${encodeURIComponent(slug)}`;
}

function iso(date: Date | null): string | undefined {
  return date ? new Date(date).toISOString() : undefined;
}

// The class names below are the ones the React pages use, so the page does
// not jump when the app takes over.

const tag = (legacy: boolean | null) =>
  `<span class="shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-sm font-bold leading-none ${
    legacy ? "bg-[#FFE9D2] text-[#8A3F00]" : "bg-[#D8F4FB] text-[#00556A]"
  }">${legacy ? "Legacy" : "Current"}</span>`;

const band = (inner: string, narrow = false) =>
  `<div class="bg-charcoal py-10 text-white sm:py-12"><div class="mx-auto px-4 sm:px-6 lg:px-8 ${
    narrow ? "max-w-4xl" : "max-w-7xl"
  }">${inner}</div></div>`;

const categoryNames = (term: SeoTerm) => escapeHtml(term.categories.map((c) => c.name).join(", "));

function author(campaign: string): string {
  return `<div class="bg-muted py-9"><div class="mx-auto flex max-w-4xl flex-wrap items-center gap-x-6 gap-y-4 px-4 sm:px-6 lg:px-8"><img src="/barry-mann.jpg" alt="Barry Mann, Adobe Experience Platform specialist" width="100" height="100" loading="lazy" class="h-[100px] w-[100px] rounded-full border-[5px] border-turquoise object-cover"><div class="min-w-[240px] flex-1"><p class="font-display text-xl font-bold">The AEP Lexicon is a project by Barry Mann</p><p class="mt-1">Independent AEP specialist. I'm a London-based practitioner and can support EST as well.</p></div><a href="https://barrymann.com?utm_source=aep_lexicon&amp;utm_medium=${campaign}&amp;utm_campaign=portfolio" class="font-bold underline">barrymann.com</a></div></div>`;
}

const FOOTER = `<div class="bg-ink py-9 text-white"><div class="mx-auto flex max-w-7xl flex-wrap gap-x-8 gap-y-3 px-4 sm:px-6 lg:px-8"><span>&copy; Barry Mann</span><a href="/" class="text-white">AEP Lexicon</a><a href="/about" class="text-white">About</a><a href="/privacy" class="text-white">Privacy policy</a><a href="https://www.linkedin.com/in/barrymann/" class="text-white">LinkedIn</a><a href="https://www.youtube.com/@barrymann-b4i" class="text-white">YouTube</a></div></div>`;

function card(term: SeoTerm): string {
  const related =
    term.isLegacy && term.currentTerm
      ? `<p class="mt-4 pt-4 border-t border-border text-sm">Current name: <a href="/term/${escapeHtml(term.currentTerm.slug)}" class="font-semibold">${escapeHtml(term.currentTerm.name)}</a></p>`
      : "";
  return `<div class="card-business flex h-full flex-col rounded-[10px] p-0"><div class="flex flex-1 flex-col p-6"><div class="flex items-start justify-between gap-3"><h3 class="min-w-0 break-words text-xl md:text-[22px]"><a href="/term/${escapeHtml(term.slug)}" class="text-foreground hover:text-primary">${escapeHtml(term.name)}</a></h3>${tag(term.isLegacy)}</div><div class="mt-3 flex-1"><p class="text-base text-foreground truncate-3-lines">${escapeHtml(plainText(term.definition))}</p></div><p class="mt-4 text-sm text-muted-foreground">${categoryNames(term)}&nbsp;</p>${related}</div></div>`;
}

export function homePage(data: SeoData, requested: number): Page {
  const pageCount = Math.max(1, Math.ceil(data.terms.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, requested), pageCount);
  const shown = data.terms.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const featured = FEATURED_TERM_IDS.map((id) => data.byId.get(id)).filter((t): t is SeoTerm => !!t);
  const address = (n: number) => (n === 1 ? "/" : `/?page=${n}`);
  const link = (n: number, rel: string, label: string) =>
    n < 1 || n > pageCount
      ? ""
      : `<a href="${address(n)}" rel="${rel}" class="flex min-h-[44px] items-center rounded-lg border border-input px-4 text-base font-semibold text-foreground">${label}</a>`;
  const words =
    page === 1 && featured.length
      ? `<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-12"><h2 class="mb-5 text-2xl md:text-[1.95rem]">Words of the week</h2><div class="grid grid-cols-1 md:grid-cols-2 gap-6">${featured.map(card).join("")}</div></div>`
      : "";
  const body = `${band(
    `<h1 class="text-balance text-[1.75rem] text-mist sm:text-4xl md:text-4xl lg:text-[2.875rem] lg:leading-[1.14]">The definitive terminology guide <span class="text-white sm:block">for Adobe Experience Platform</span></h1>`,
  )}<div class="pb-6 pt-10 md:pt-12">${words}<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><h2 class="mb-5 text-2xl md:text-[1.95rem]">Browse by category</h2><div class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">${shown
    .map(card)
    .join("")}</div><nav aria-label="Pages of terms" class="mt-7 flex items-center justify-center gap-4">${link(page - 1, "prev", "Previous")}<span class="whitespace-nowrap text-base">Page ${page} of ${pageCount}</span>${link(page + 1, "next", "Next")}</nav></div></div>${FOOTER}`;
  return {
    status: 200,
    title: page === 1 ? HOME_TITLE : `${HOME_TITLE}, page ${page}`,
    description: HOME_DESCRIPTION,
    canonical: page === 1 ? `${SITE_URL}/` : `${SITE_URL}/?page=${page}`,
    structuredData: { "@context": "https://schema.org", "@graph": [WEBSITE, TERM_SET, PERSON] },
    body,
    preload: {
      queries: [
        [["/api/categories"], data.categories],
        ...(featured.length === FEATURED_TERM_IDS.length
          ? [[["/api/terms/by-ids", { ids: FEATURED_TERM_IDS }], featured]]
          : []),
      ],
      firstTerms: page === 1 ? { terms: shown, total: data.terms.length } : undefined,
    },
  };
}

export function termPage(term: SeoTerm): Page {
  const url = termUrl(term.slug);
  const description = termDescription(term);
  const first = term.images[0];
  const image = first?.firebaseUrl || (first?.filename ? `${SITE_URL}/uploads/${encodeURIComponent(first.filename)}` : SOCIAL_IMAGE);
  const title = termTitle(term.name);
  const names = term.legacyNames ?? [];
  const pill = (t: { name: string; slug: string }) =>
    `<a href="/term/${escapeHtml(t.slug)}" class="inline-flex min-h-[44px] items-center rounded-lg border border-border bg-white px-4 py-2 font-semibold text-foreground hover:text-primary">${escapeHtml(t.name)}</a>`;
  const related =
    term.isLegacy && term.currentTerm
      ? `<div class="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[10px] border border-border bg-muted p-6"><div><p class="text-base text-muted-foreground">Current name</p><p class="font-display text-2xl font-bold">${escapeHtml(term.currentTerm.name)}</p></div><a href="/term/${escapeHtml(term.currentTerm.slug)}" class="inline-flex min-h-[44px] items-center rounded-lg bg-ink px-5 py-2.5 font-bold text-white hover:bg-panel hover:text-white">See the current term</a></div>`
      : !term.isLegacy && names.length
        ? `<div class="mt-8 rounded-[10px] border border-border bg-muted p-6"><p class="text-base text-muted-foreground">Previously known as</p><div class="mt-3 flex flex-wrap gap-3">${names.map(pill).join("")}</div></div>`
        : "";
  const body = `<article>${band(
    `<a href="/" class="mb-4 inline-flex min-h-[44px] items-center font-semibold text-turquoise hover:text-white">All terms</a><h1 class="break-words text-[2rem] text-white md:text-5xl">${escapeHtml(term.name)}</h1><div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">${tag(term.isLegacy)}${
      term.categories.length ? `<span class="text-lg text-mist">${categoryNames(term)}</span>` : ""
    }</div>`,
    true,
  )}<div class="pb-2 pt-10"><div class="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8"><div class="prose prose-lg max-w-none"><div class="term-definition text-foreground">${safeHtml(
    term.definition,
  )}</div></div>${related}</div></div></article><div class="mt-12">${author("term")}</div>${FOOTER}`;
  const placeholder = isPlaceholder(term);
  return {
    status: 200,
    title,
    description,
    canonical: url,
    image,
    type: "article",
    noindex: placeholder,
    structuredData: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "DefinedTerm",
          "@id": `${url}#term`,
          name: term.name,
          alternateName: names.length ? names.map((n) => n.name) : undefined,
          description: plainText(term.definition).slice(0, 1000),
          url,
          inDefinedTermSet: { "@id": TERM_SET_ID },
        },
        {
          "@type": "WebPage",
          "@id": url,
          url,
          name: title,
          description,
          inLanguage: "en",
          datePublished: iso(term.createdAt),
          dateModified: iso(term.updatedAt),
          isPartOf: { "@id": WEBSITE_ID },
          mainEntity: { "@id": `${url}#term` },
          // Readers are asked to sign in after a few terms. This tells search engines so.
          isAccessibleForFree: placeholder ? undefined : false,
          hasPart: placeholder
            ? undefined
            : { "@type": "WebPageElement", isAccessibleForFree: false, cssSelector: ".term-definition" },
          publisher: { "@id": PERSON_ID },
          breadcrumb: { "@id": `${url}#breadcrumb` },
        },
        {
          "@type": "BreadcrumbList",
          "@id": `${url}#breadcrumb`,
          itemListElement: [
            { "@type": "ListItem", position: 1, name: SITE_NAME, item: `${SITE_URL}/` },
            { "@type": "ListItem", position: 2, name: term.name, item: url },
          ],
        },
        WEBSITE,
        TERM_SET,
        PERSON,
      ],
    },
    limited: !placeholder,
    body,
    preload: { queries: [[[`/api/terms/slug/${term.slug}`], term]] },
  };
}

export function sitePage(path: string): Page {
  const meta = PAGE_META[path];
  const heading =
    path === "/about"
      ? `<h1 class="text-[2rem] text-mist md:text-5xl">About the <span class="text-white">AEP Lexicon</span></h1>`
      : `<h1 class="text-[2rem] text-white md:text-5xl">Privacy policy</h1>`;
  const text =
    path === "/about"
      ? `<p class="text-xl text-muted-foreground leading-relaxed mb-12">A curated reference for the terminology of Adobe Experience Platform &mdash; maintained as a project of <a href="https://barrymann.com?utm_source=aep_lexicon&amp;utm_medium=about&amp;utm_campaign=portfolio" class="text-primary">Barry Mann</a>.</p><h2 class="font-display text-2xl md:text-3xl text-foreground mb-4">Mission</h2><p class="text-lg text-foreground leading-relaxed">${escapeHtml(ABOUT_MISSION)}</p>`
      : `<p class="text-lg">${escapeHtml(meta.description)}</p>`;
  return {
    status: 200,
    ...meta,
    canonical: `${SITE_URL}${path}`,
    structuredData:
      path === "/about"
        ? {
            "@context": "https://schema.org",
            "@graph": [{ "@type": "AboutPage", url: `${SITE_URL}/about`, name: meta.title, about: { "@id": TERM_SET_ID }, isPartOf: { "@id": WEBSITE_ID } }, WEBSITE, TERM_SET, PERSON],
          }
        : undefined,
    body: `${band(heading, true)}<div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">${text}</div>${FOOTER}`,
  };
}

/** Sign-in pages and tools: the app draws them, and search engines leave them out. */
export function privatePage(): Page {
  return { status: 200, title: SITE_NAME, description: HOME_DESCRIPTION, noindex: true };
}

/** The app still loads and draws the page, but no search engine should keep this answer. */
export function unavailablePage(): Page {
  return { status: 503, title: SITE_NAME, description: HOME_DESCRIPTION };
}

export function notFoundPage(what: "Term" | "Page"): Page {
  return {
    status: 404,
    title: `${what} not found | ${SITE_NAME}`,
    description: HOME_DESCRIPTION,
    noindex: true,
    body: `${band(`<h1 class="text-[2rem] text-white md:text-5xl">${what} not found</h1>`, true)}<div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12"><p class="text-lg">This ${what.toLowerCase()} does not exist or has been removed. <a href="/" class="text-primary">Browse all terms</a></p></div>${FOOTER}`,
  };
}

/** Puts a page's own parts into the built index.html. */
export function renderPage(template: string, page: Page): string {
  // react-helmet replaces tags that carry this attribute, so none end up doubled
  const meta = (kind: "name" | "property", name: string, content: string | undefined) =>
    content ? `<meta ${kind}="${name}" content="${escapeHtml(content)}" data-react-helmet="true">` : "";
  const image = page.image ?? SOCIAL_IMAGE;
  const ownImage = image !== SOCIAL_IMAGE;
  const head = [
    page.limited ? `<script>${LIMIT_SCRIPT}</script><style>.over-limit .term-definition{visibility:hidden}</style>` : "",
    `<title>${escapeHtml(page.title)}</title>`,
    meta("name", "description", page.description),
    page.canonical ? `<link rel="canonical" href="${escapeHtml(page.canonical)}" data-react-helmet="true">` : "",
    page.noindex ? meta("name", "robots", "noindex") : "",
    meta("property", "og:site_name", SITE_NAME),
    meta("property", "og:title", page.title),
    meta("property", "og:description", page.description),
    meta("property", "og:type", page.type ?? "website"),
    meta("property", "og:url", page.canonical),
    meta("property", "og:image", image),
    ownImage ? "" : meta("property", "og:image:width", "1200") + meta("property", "og:image:height", "630"),
    meta("property", "og:image:alt", page.title),
    meta("name", "twitter:card", "summary_large_image"),
    meta("name", "twitter:title", page.title),
    meta("name", "twitter:description", page.description),
    meta("name", "twitter:image", image),
    page.structuredData ? `<script type="application/ld+json">${scriptJson(page.structuredData)}</script>` : "",
  ]
    .filter(Boolean)
    .join("\n    ");
  const data = page.preload ? `<script type="application/json" id="lexicon-data">${scriptJson(page.preload)}</script>` : "";
  // Functions, because a "$" in a definition means something in a plain replacement
  let html = template.replace(/<!--page-head-->[\s\S]*?<!--\/page-head-->/, () => head);
  if (page.body) html = html.replace(/<!--page-body-->[\s\S]*?<!--\/page-body-->/, () => page.body!);
  return html.replace("<!--page-data-->", () => data);
}

export function sitemap(data: SeoData): string {
  const entry = (loc: string, date?: string) =>
    `<url><loc>${escapeHtml(loc)}</loc>${date ? `<lastmod>${date.slice(0, 10)}</lastmod>` : ""}</url>`;
  const listed = data.terms.filter((term) => !isPlaceholder(term));
  const newest = listed.map((t) => iso(t.updatedAt) ?? "").sort().pop();
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[
    entry(`${SITE_URL}/`, newest),
    entry(`${SITE_URL}/about`),
    ...listed.map((term) => entry(termUrl(term.slug), iso(term.updatedAt))),
  ].join("\n")}\n</urlset>\n`;
}

export const ROBOTS = `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
