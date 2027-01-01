import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "./db";
import { categories, termCategories, termImages, terms, votes } from "@shared/schema";

interface Ref {
  id: number;
  name: string;
  slug: string;
}

/** One term, in the same shape that /api/terms/slug/:slug returns. */
export interface SeoTerm extends Ref {
  definition: string;
  isLegacy: boolean | null;
  currentTermId: number | null;
  createdBy: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  categories: { id: number; name: string }[];
  upvotes: number;
  downvotes: number;
  currentTerm: Ref | null;
  legacyNames: Ref[] | null;
  images: (typeof termImages.$inferSelect)[];
}

export interface SeoData {
  /** Newest first, the same order as the list on the home page. */
  terms: SeoTerm[];
  bySlug: Map<string, SeoTerm>;
  byId: Map<number, SeoTerm>;
  categories: { id: number; name: string }[];
}

/** Reads the whole Lexicon in five small queries. Nothing is written. */
export async function loadSeoData(): Promise<SeoData> {
  const [termRows, categoryRows, linkRows, voteRows, imageRows] = await Promise.all([
    db.select().from(terms).orderBy(desc(terms.id)),
    db.select().from(categories).orderBy(asc(categories.name)),
    db
      .select({ termId: termCategories.termId, id: categories.id, name: categories.name })
      .from(termCategories)
      .innerJoin(categories, eq(categories.id, termCategories.categoryId))
      .orderBy(asc(categories.name)),
    db
      .select({
        termId: votes.termId,
        upvotes: sql<number>`count(*) filter (where ${votes.isUpvote})`.mapWith(Number),
        downvotes: sql<number>`count(*) filter (where not ${votes.isUpvote})`.mapWith(Number),
      })
      .from(votes)
      .groupBy(votes.termId),
    db.select().from(termImages).orderBy(desc(termImages.uploadedAt)),
  ]);
  return buildSeoData({ termRows, categoryRows, linkRows, voteRows, imageRows });
}

export function buildSeoData(rows: {
  termRows: (typeof terms.$inferSelect)[];
  categoryRows: { id: number; name: string }[];
  linkRows: { termId: number; id: number; name: string }[];
  voteRows: { termId: number; upvotes: number; downvotes: number }[];
  imageRows: (typeof termImages.$inferSelect)[];
}): SeoData {
  const byId = new Map<number, SeoTerm>();
  const list: SeoTerm[] = rows.termRows.map((row) => ({
    ...row,
    categories: [],
    upvotes: 0,
    downvotes: 0,
    currentTerm: null,
    legacyNames: null,
    images: [],
  }));
  for (const term of list) byId.set(term.id, term);
  for (const link of rows.linkRows) byId.get(link.termId)?.categories.push({ id: link.id, name: link.name });
  for (const vote of rows.voteRows) {
    const term = byId.get(vote.termId);
    if (term) {
      term.upvotes = vote.upvotes;
      term.downvotes = vote.downvotes;
    }
  }
  for (const image of rows.imageRows) byId.get(image.termId)?.images.push(image);
  const byName = [...list].sort((a, b) => a.name.localeCompare(b.name));
  for (const term of byName) {
    const current = term.isLegacy && term.currentTermId ? byId.get(term.currentTermId) : undefined;
    if (!current) continue;
    term.currentTerm = { id: current.id, name: current.name, slug: current.slug };
    if (!(current.isLegacy && current.currentTermId)) {
      (current.legacyNames ??= []).push({ id: term.id, name: term.name, slug: term.slug });
    }
  }
  return {
    terms: list,
    bySlug: new Map(list.map((term) => [term.slug, term])),
    byId,
    categories: rows.categoryRows,
  };
}

const FRESH_FOR = 5 * 60 * 1000;
const RETRY_AFTER = 10 * 1000;

/** Keeps the last copy, so that a page does not wait for the database each time. */
export class SeoCache {
  private data?: SeoData;
  private loadedAt = 0;
  private stale = false;
  private loading?: Promise<SeoData>;

  constructor(private readonly load: () => Promise<SeoData> = loadSeoData) {}

  private refresh(): Promise<SeoData> {
    this.loading ??= this.load()
      .then((data) => {
        this.data = data;
        this.loadedAt = Date.now();
        this.stale = false;
        return data;
      })
      .finally(() => {
        this.loading = undefined;
      });
    return this.loading;
  }

  /** Waits only when there is no copy yet. An old copy is used while a new one loads. */
  async get(): Promise<SeoData> {
    if (!this.data) return this.refresh();
    if (this.stale) return this.refresh().catch(() => this.data!);
    if (Date.now() - this.loadedAt > FRESH_FOR) {
      this.refresh().catch((error) => console.error("Could not refresh the page data:", error));
    }
    return this.data;
  }

  /** For an address that is not in the copy: it may be a term added a moment ago. */
  async getAgain(): Promise<SeoData> {
    if (this.data && Date.now() - this.loadedAt < RETRY_AFTER) return this.data;
    return this.refresh();
  }

  /** Call after someone adds, changes or deletes something. */
  markStale(): void {
    this.stale = true;
  }
}

export const seoCache = new SeoCache();
