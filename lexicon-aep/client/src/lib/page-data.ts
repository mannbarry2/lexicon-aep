import type { QueryClient, QueryKey } from "@tanstack/react-query";
import type { TermWithMetadata } from "@shared/schema";

interface PageData {
  queries?: [QueryKey, unknown][];
  firstTerms?: { terms: TermWithMetadata[]; total: number };
}

function read(): PageData {
  try {
    return JSON.parse(document.getElementById("lexicon-data")?.textContent || "{}");
  } catch {
    return {};
  }
}

/** What the server put in the page, so that it can be drawn at once (server/seo-render.ts). */
const pageData = read();

/** The newest terms, shown until the full list arrives. */
export const firstTerms = pageData.firstTerms;

/** Fills the cache before the first draw. */
export function fillFromPage(client: QueryClient) {
  for (const [key, data] of pageData.queries ?? []) client.setQueryData(key, data);
}

/** The server's copy can be a few minutes old, so this asks for the latest, such as vote counts. */
export function refreshFromServer(client: QueryClient) {
  for (const [queryKey] of pageData.queries ?? []) client.invalidateQueries({ queryKey, exact: true });
}
