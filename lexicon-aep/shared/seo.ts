/** Titles and descriptions used by both the server and the browser, so that they always match. */

export const SITE_URL = "https://lexiconaep.barrymann.com";
export const SITE_NAME = "AEP Lexicon";
export const SOCIAL_IMAGE = `${SITE_URL}/logo-social.png`;

export const HOME_TITLE = "AEP Lexicon: Adobe Experience Platform terminology guide";
export const HOME_DESCRIPTION =
  "Definitions of Adobe Experience Platform terms and abbreviations, including Real-Time CDP, Journey Optimizer, Customer Journey Analytics and Adobe Analytics.";

export const PAGE_META: Record<string, { title: string; description: string }> = {
  "/about": {
    title: "About | AEP Lexicon",
    description:
      "About the AEP Lexicon, a curated reference for the terminology of Adobe Experience Platform, maintained by Barry Mann.",
  },
  "/privacy": {
    title: "Privacy policy | AEP Lexicon",
    description: "How the AEP Lexicon handles personal data and cookies.",
  },
};

export const ABOUT_MISSION =
  "To build a comprehensive, accurate, and approachable reference for Adobe Experience Platform \u2014 one that helps practitioners, developers, and newcomers navigate an extensive product ecosystem with confidence. Each entry is individually written and curated, with current and legacy terminology clearly distinguished.";

/** Merchandising eVars and ACS Data Collection, shown as the words of the week. */
export const FEATURED_TERM_IDS = [83, 81];

/** Terms on each page of the list on larger screens. */
export const PAGE_SIZE = 12;

/** The plain words of an HTML definition. */
export function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** Emoji and the small ring some entries use as a bullet. */
const SYMBOLS = new RegExp("[\\u2E30\\uFE0F\\u200D]|\\p{Extended_Pictographic}", "gu");

/** True for an entry with no real definition yet. Search engines are asked to leave these out. */
export function isPlaceholder(term: { name: string; definition: string }): boolean {
  const text = plainText(term.definition);
  return (
    text.split(" ").filter(Boolean).length < 4 ||
    text.toLowerCase() === term.name.trim().toLowerCase()
  );
}

export function termTitle(name: string): string {
  return `${name}: definition | ${SITE_NAME}`;
}

/** About 155 characters, which is as much as a search result shows. */
export function termDescription(term: { name: string; definition: string }): string {
  const name = term.name.trim();
  let text = plainText(term.definition)
    .replace(SYMBOLS, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Many entries repeat the term as a heading before the first sentence
  const rest = text.slice(name.length).trim();
  if (text.toLowerCase().startsWith(name.toLowerCase()) && rest.length > 40 && /^[A-Z]/.test(rest)) {
    text = rest;
  }
  const suffix = `Definition of ${name} in the ${SITE_NAME}, a reference guide to Adobe Experience Platform terminology.`;
  if (isPlaceholder(term)) return suffix;
  if (text.length < 50) return `${text.replace(/[\s.]+$/, "")}. ${suffix}`;
  if (text.length <= 155) return text;
  return `${text.slice(0, 154).replace(/\s+\S*$/, "").replace(/[\s,;:.]+$/, "")}\u2026`;
}
