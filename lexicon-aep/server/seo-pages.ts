import type { Express, RequestHandler, Response } from "express";
import { PAGE_META } from "@shared/seo";
import type { SeoData } from "./seo-data";
import {
  ROBOTS, homePage, notFoundPage, privatePage, renderPage, sitePage, sitemap, termPage, termUrl, unavailablePage,
  type Page,
} from "./seo-render";

interface DataSource {
  get(): Promise<SeoData>;
  getAgain(): Promise<SeoData>;
  markStale(): void;
}

const PRIVATE_PATHS = ["/manage-categories", "/add-word", "/edit-meaning", "/images", "/admin"];
/** Longer than a sleeping database takes to wake up. */
const PATIENCE = 8000;

function within<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer from the database in ${ms} ms`)), ms);
  });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

/** Goes in before the API routes. */
export function seoMiddleware(data: DataSource): RequestHandler {
  return (req, res, next) => {
    if (/^\/(api|linkedin-test|debug-image|social-preview)(\/|$)/.test(req.path)) {
      res.setHeader("X-Robots-Tag", "noindex");
    }
    if (req.path.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      res.on("finish", () => {
        if (res.statusCode < 400) data.markStale();
      });
    }
    next();
  };
}

/**
 * Sends every visitor and every robot the same page, with its real text in it.
 * Goes in after the static files, in place of a plain index.html.
 */
export function registerPages(app: Express, template: string, data: DataSource): void {
  const send = (res: Response, page: Page) => {
    // Never let a browser reuse an old page: after a deploy it asks for files that are gone
    res.status(page.status).setHeader("Cache-Control", "no-store, must-revalidate");
    if (page.noindex) res.setHeader("X-Robots-Tag", "noindex");
    if (page.status === 503) res.setHeader("Retry-After", "60");
    res.type("html").send(renderPage(template, page));
  };
  const withData =
    (build: (data: SeoData, req: Parameters<RequestHandler>[0], res: Response) => Promise<Page | undefined> | Page | undefined): RequestHandler =>
    async (req, res) => {
      try {
        const page = await build(await within(data.get(), PATIENCE), req, res);
        if (page) send(res, page);
      } catch (error) {
        console.error(`Could not fill in ${req.path}:`, error);
        send(res, unavailablePage());
      }
    };

  app.get("/robots.txt", (_req, res) => {
    res.type("text/plain").send(ROBOTS);
  });
  app.get("/sitemap.xml", async (_req, res) => {
    try {
      const xml = sitemap(await within(data.get(), PATIENCE));
      res.type("application/xml").setHeader("Cache-Control", "public, max-age=3600");
      res.send(xml);
    } catch (error) {
      console.error("Could not build the sitemap:", error);
      res.status(503).setHeader("Retry-After", "60");
      res.type("text/plain").send("Not available just now");
    }
  });

  app.get(["/", "/categories"], withData((d, req) => homePage(d, parseInt(String(req.query.page ?? "1"), 10) || 1)));

  app.get(
    "/term/id/:id",
    withData((d, req, res) => {
      const term = d.byId.get(Number(req.params.id));
      if (!term) return notFoundPage("Term");
      res.redirect(301, termUrl(term.slug));
      return undefined;
    }),
  );
  app.get(
    "/term/:slug",
    withData(async (d, req) => {
      const term = d.bySlug.get(req.params.slug) ?? (await within(data.getAgain(), PATIENCE)).bySlug.get(req.params.slug);
      return term ? termPage(term) : notFoundPage("Term");
    }),
  );

  app.get(Object.keys(PAGE_META), (req, res) => send(res, sitePage(req.path.replace(/\/+$/, ""))));
  app.get(PRIVATE_PATHS, (_req, res) => send(res, privatePage()));
  app.use("*", (_req, res) => send(res, notFoundPage("Page")));

  // Wake the database now rather than when the first visitor arrives
  data.get().catch((error) => console.error("Could not load the page data at start-up:", error));
}

