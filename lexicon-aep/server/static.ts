import express, { type Express } from "express";
import fs from "fs";
import path from "path";
import { registerPages } from "./seo-pages";
import { seoCache } from "./seo-data";

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}

export function serveStatic(app: Express) {
  const distPath = path.resolve(import.meta.dirname, "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }
  // Files in /assets have a hash in their name, so they never change.
  app.use(
    "/assets",
    express.static(path.join(distPath, "assets"), { immutable: true, maxAge: "1y" }),
    // A missing file must be a 404. Sending index.html here leaves the page
    // stuck on its loading screen.
    (_req, res) => {
      res.status(404).end();
    },
  );
  // The built file is only a template: pages are made in seo-pages.ts
  app.get("/index.html", (_req, res) => res.redirect(301, "/"));
  // barrymann.com uses the same cookie notice, and its editor fetches the file from here
  app.use("/cookie-notice.js",(_req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    next();
  });
  app.use(express.static(distPath, { index: false }));

  const template = fs.readFileSync(path.join(distPath, "index.html"), "utf8");
  registerPages(app, template, seoCache);
}
