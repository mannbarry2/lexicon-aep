/**
 * The Lexicon as a 6 x 9 inch book, the most common paperback size on Amazon.
 *
 * Order: cover, title page, a blank page, the dedication, copyright page, abbreviations, contents,
 * one section for each letter, the author.
 * Entries with no definition yet are left out, and so are emoji.
 * Product names are written out once, on the abbreviations page. The entries use the short forms.
 */
import fs from "fs";
import path from "path";
import PDFDocument from "pdfkit";
import { SITE_URL, isPlaceholder } from "@shared/seo";
import { loadSeoData, type SeoTerm } from "./seo-data";
import { safeHtml } from "./safe-html";

const ASSETS = path.join(import.meta.dirname, "book-assets");
const INCH = 72;
const PAGE: [number, number] = [6 * INCH, 9 * INCH];
const SIDE = 0.75 * INCH;
const TOP = 0.95 * INCH;
const BOTTOM = 0.85 * INCH;
const WIDTH = PAGE[0] - SIDE * 2;
const FLOOR = PAGE[1] - BOTTOM;

const INK = "#1B1D1F";
/** A term's name is black, and everything under it is this blue. */
const NAME = "#000000";
const TEXT = "#1F4E79";
const SOFT = "#4A5056";
const LINE = "#D5DADE";
const PALE = "#F3F5F6";
const TURQUOISE = "#00708A";
const ORANGE = "#B35200";

const BODY = 10.5;
const LINE_GAP = 2.6;

/* ---------- Abbreviations ---------- */

/** The short forms the book uses, in the order of the table at the front. */
const ABBREVIATIONS: { short: string; name: string; pattern: string }[] = [
  { short: "AA", name: "Adobe Analytics", pattern: "Adobe Analytics" },
  { short: "AEP", name: "Adobe Experience Platform", pattern: "(?:Adobe )?Experience Platform" },
  { short: "AJO", name: "Adobe Journey Optimizer", pattern: "(?:Adobe )?Journey Optimizer" },
  { short: "CJA", name: "Customer Journey Analytics", pattern: "(?:Adobe )?Customer Journey Analytics" },
  { short: "RT-CDP", name: "Real-Time Customer Data Platform", pattern: "(?:Adobe )?Real-[Tt]ime (?:CDP|Customer Data Platform)|\\bRTCDP\\b" },
];

const TAGS = "(?:</?[a-z][^>]*>)*";
const SHORTENERS = ABBREVIATIONS.map(({ short, pattern }) => ({
  short,
  // The name, with "a" or "an" before it and "(AEP)" after it if they are there
  find: new RegExp(
    `(\\b[Aa]n? ${TAGS})?(?:${pattern.replace(/ /g, "(?: |&nbsp;|\\s)+")})(?![a-z]|, also known as)(['\u2019]s)?(?:(${TAGS})(?:\\s|&nbsp;)*(${TAGS})\\(${short.replace("RT-CDP", "RT-?CDP")}\\))?`,
    "g",
  ),
  article: /^[AR]/.test(short) ? "an" : "a",
}));

/** Puts AEP, AJO and so on in place of the full names. Code, and the titles of Adobe's own pages, stay as they are. */
export function abbreviate(html: string): string {
  return html
    .split(/(<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>|Experience League: [^<]*)/i)
    .map((part, index) =>
      index % 2
        ? part
        : SHORTENERS.reduce(
            (text, { short, find, article }) =>
              text.replace(find, (_whole, before = "", owner = "", tags = "", moreTags = "") => {
                const start = before.replace(/^([Aa])n?/, (_a: string, a: string) => a + article.slice(1));
                return start + short + owner + tags + moreTags;
              }),
            part,
          ),
    )
    .join("");
}

/* ---------- From a definition's HTML to plain blocks ---------- */

type Style = "regular" | "bold" | "italic" | "boldItalic" | "code" | "symbol";
interface Run {
  text: string;
  style: Style;
}
interface Block {
  kind: "paragraph" | "heading" | "item" | "quote" | "code";
  runs: Run[];
  /** For a list item: how deep it is, and its number or a bullet. */
  depth?: number;
  marker?: string;
}

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "\u2013", mdash: "\u2014",
  lsquo: "\u2018", rsquo: "\u2019", ldquo: "\u201C", rdquo: "\u201D", hellip: "\u2026", bull: "\u2022",
  copy: "\u00A9", reg: "\u00AE", trade: "\u2122", rarr: "\u2192", larr: "\u2190", middot: "\u00B7", times: "\u00D7",
};

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (whole, name: string) => {
    if (name[0] === "#") {
      const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

// Written as strings, because this project's settings do not allow the "u" flag in a pattern
const NOT_PRINTABLE = new RegExp(
  "[^\\u0020-\\u024F\\u2010-\\u2027\\u2030-\\u205E\\u20A0-\\u20BF\\u2122\\u2190\\u2192\\u2212\\u2260\\u2264\\u2265\\n]",
  "gu",
);
const LETTER_OR_NUMBER = new RegExp("[\\p{L}\\p{N}]", "u");
const NOT_LETTERS_OR_NUMBERS = new RegExp("[^\\p{L}\\p{N}]+", "gu");

/** Keeps what the book's fonts can print. Emoji and other symbols go. */
export function printable(text: string): string {
  return text
    .replace(/[\u2610-\u2612\u2713-\u2718]/g, "")
    .replace(/[\u25AA\u25CF\u25E6\u2E30\u2043]/g, "\u2022")
    .replace(/[\u2011\u00AD]/g, (c) => (c === "\u2011" ? "-" : ""))
    .replace(/[\u00A0\u2000-\u200A\u202F]/g, " ")
    .replace(NOT_PRINTABLE, "");
}

export function toBlocks(html: string): Block[] {
  const blocks: Block[] = [];
  const lists: { ordered: boolean; count: number }[] = [];
  let bold = 0;
  let italic = 0;
  let code = 0;
  let pre = 0;
  let quote = 0;
  let heading = 0;
  let current: Block | undefined;

  const close = () => {
    current = undefined;
  };
  const start = (): Block => {
    if (!current) {
      current = { kind: pre ? "code" : heading ? "heading" : quote ? "quote" : "paragraph", runs: [] };
      blocks.push(current);
    }
    return current;
  };
  const add = (raw: string) => {
    let text = printable(decode(raw));
    if (!pre) {
      text = text.replace(/\s+/g, " ");
      if (text === " " && !current?.runs.length) return;
    }
    if (!text) return;
    const style: Style = code || pre ? "code" : bold && italic ? "boldItalic" : bold ? "bold" : italic ? "italic" : "regular";
    // Some entries have Markdown backticks around their code as well
    if (style === "code" && !pre) text = text.replace(/`/g, "");
    // The text font has no arrows, so they are set in another one
    for (const part of text.split(/([\u2190\u2192])/)) {
      if (part) start().runs.push({ text: part, style: style !== "code" && /^[\u2190\u2192]$/.test(part) ? "symbol" : style });
    }
  };

  const token = /<(\/?)([a-z][a-z0-9]*)[^>]*>|[^<]+/gi;
  for (const [whole, closing, rawName] of Array.from(safeHtml(html).matchAll(token))) {
    if (!rawName) {
      add(whole);
      continue;
    }
    const name = rawName.toLowerCase();
    const step = closing ? -1 : 1;
    if (name === "strong" || name === "b") bold += step;
    else if (name === "em" || name === "i") italic += step;
    else if (name === "code") code += step;
    else if (name === "br") pre ? add("\n") : close();
    else if (name === "pre") close(), (pre += step);
    else if (name === "blockquote") close(), (quote += step);
    else if (/^h[1-6]$/.test(name)) close(), (heading += step);
    else if (name === "ul" || name === "ol") {
      close();
      if (closing) lists.pop();
      else lists.push({ ordered: name === "ol", count: 0 });
    } else if (name === "li") {
      close();
      const list = lists[lists.length - 1];
      if (!closing && list) {
        list.count += 1;
        current = { kind: "item", runs: [], depth: lists.length - 1, marker: list.ordered ? `${list.count}.` : "\u2022" };
        blocks.push(current);
      }
    } else if (name === "p" || name === "tr" || name === "hr" || name === "table") {
      // A paragraph inside a list item belongs to that item
      if (!(current?.kind === "item" && !current.runs.length)) close();
    } else if ((name === "td" || name === "th") && !closing && current?.runs.length) add(" \u2013 ");
  }
  return blocks.map(tidy).filter((block) => block.runs.length > 0);
}

/** Takes the space off both ends, and the gaps that removed emoji leave behind. */
function tidy(block: Block): Block {
  if (block.kind === "code") return block.runs.some((run) => run.text.trim()) ? block : { ...block, runs: [] };
  const runs: Run[] = [];
  for (const run of block.runs) {
    const before = runs[runs.length - 1];
    let text = run.text.replace(/ {2,}/g, " ");
    if (!before || before.text.endsWith(" ")) text = text.replace(/^ +/, "");
    if (!text) continue;
    if (before && before.style === run.style) before.text += text;
    else runs.push({ ...run, text });
  }
  while (runs.length && !runs[runs.length - 1].text.trim()) runs.pop();
  if (runs.length) {
    runs[0].text = runs[0].text.replace(/^[\s\u2022\uFE0F]+/, "");
    runs[runs.length - 1].text = runs[runs.length - 1].text.replace(/\s+$/, "");
  }
  // " . " is left where an emoji stood between a word and a full stop
  for (const run of runs) run.text = run.text.replace(/ +([.,;:!?)])(?=\s|$)/g, "$1").replace(/([.!?]) +\.(?=\s|$)/g, "$1").replace(/([\u201C\u2018([]) +/g, "$1");
  return { ...block, runs: LETTER_OR_NUMBER.test(runs.map((run) => run.text).join("")) ? runs : [] };
}

/** Many entries start by repeating their own name as a heading. The book already prints it. */
function withoutRepeatedName(blocks: Block[], name: string): Block[] {
  const plain = (text: string) => text.toLowerCase().replace(NOT_LETTERS_OR_NUMBERS, "");
  const first = blocks[0];
  const repeated = first && blocks.length > 1 && [plain(name), plain(abbreviate(name))].includes(plain(first.runs.map((run) => run.text).join("")));
  return repeated ? blocks.slice(1) : blocks;
}

/* ---------- Pictures ---------- */

/** pdfkit can place only these two kinds. Anything else is left out. */
function isJpegOrPng(data: Buffer): boolean {
  return data.length > 100 && ((data[0] === 0xff && data[1] === 0xd8) || data.readUInt32BE(0) === 0x89504e47);
}

async function loadPictures(terms: SeoTerm[]): Promise<Map<number, Buffer>> {
  const pictures = new Map<number, Buffer>();
  const queue = terms.filter((term) => term.images[0]?.firebaseUrl);
  const worker = async () => {
    for (let term = queue.shift(); term; term = queue.shift()) {
      try {
        const response = await fetch(term.images[0].firebaseUrl!, { signal: AbortSignal.timeout(8000) });
        if (!response.ok) throw new Error(`status ${response.status}`);
        const data = Buffer.from(await response.arrayBuffer());
        if (isJpegOrPng(data)) pictures.set(term.id, data);
      } catch (error) {
        console.error(`The book leaves out the picture for "${term.name}":`, error);
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return pictures;
}

/* ---------- Pages ---------- */

const letterOf = (name: string) => {
  const letter = name.trim().normalize("NFD").charAt(0).toUpperCase();
  return /[A-Z]/.test(letter) ? letter : "0\u20139";
};

export async function makeBook(date = new Date()): Promise<Buffer> {
  const { terms } = await loadSeoData();
  const entries = terms
    .filter((term) => !isPlaceholder(term) && !/^\s*(<[^>]+>\s*)*No definition provided/i.test(term.definition))
    .map((term) => ({ term, name: printable(term.name).replace(/\s+/g, " ").trim() || term.name }))
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base", numeric: true }));
  const inBook = new Set(entries.map((entry) => entry.term.id));
  const pictures = await loadPictures(entries.map((entry) => entry.term));

  const doc = new PDFDocument({
    size: PAGE,
    margins: { top: TOP, bottom: BOTTOM, left: SIDE, right: SIDE },
    bufferPages: true,
    autoFirstPage: false,
    info: {
      Title: "AEP Lexicon: a reference guide to Adobe Experience Platform terminology",
      Author: "Barry Mann",
      Subject: "Adobe Experience Platform terminology",
    },
  });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const font = (file: string) => path.join(ASSETS, `${file}.ttf`);
  doc.registerFont("regular", font("OpenSans-Regular"));
  doc.registerFont("bold", font("OpenSans-Bold"));
  doc.registerFont("italic", font("OpenSans-Italic"));
  doc.registerFont("boldItalic", font("OpenSans-BoldItalic"));
  doc.registerFont("heading", font("Montserrat-Bold"));
  doc.registerFont("symbol", font("Montserrat-Bold"));
  doc.registerFont("code", font("JetBrainsMono-Medium"));

  let pages = 0;
  /** The first and last term on each page, for the top of the page, as in a dictionary. */
  const guide = new Map<number, [string, string]>();
  const note = (name: string, page: number) => {
    const words = guide.get(page);
    guide.set(page, words ? [words[0], name] : [name, name]);
  };
  let writing: string | undefined;
  doc.on("pageAdded", () => {
    pages += 1;
    // An entry that runs on to another page
    if (writing) note(writing, pages);
  });
  const room = () => FLOOR - doc.y;
  const need = (height: number) => {
    if (room() < height) doc.addPage();
  };

  // Cover
  doc.addPage({ size: PAGE, margins: { top: 0, bottom: 0, left: 0, right: 0 } });
  doc.image(fs.readFileSync(path.join(ASSETS, "cover.jpg")), 0, 0, { width: PAGE[0], height: PAGE[1] });

  // Title page
  doc.addPage();
  doc.font("heading").fontSize(38).fillColor(SOFT).text("AEP", SIDE, 190, { continued: true }).fillColor(INK).text(" Lexicon");
  // The product's name stays on one line
  doc.moveDown(0.4).font("regular").fontSize(14).fillColor(INK).text("A reference guide to", { lineGap: 3 });
  doc.font("bold").text("Adobe Experience Platform", { continued: true }).font("regular").text(" terminology");
  doc.font("heading").fontSize(18).fillColor(ORANGE).text("Barry Mann", SIDE, FLOOR - 40);

  // A blank page, so that the dedication is on a right-hand page
  doc.addPage();

  // Dedication
  doc.addPage();
  doc.font("italic").fontSize(14).fillColor(INK).text("Dedicated to", SIDE, 232, { width: WIDTH, align: "center" });
  doc.y += 8;
  doc.font("heading").fontSize(22).text("Maureen Mann", SIDE, doc.y, { width: WIDTH, align: "center" });
  doc.y += 8;
  doc.font("regular").fontSize(14).text("1943\u20132022", SIDE, doc.y, { width: WIDTH, align: "center" });

  // Copyright page
  const day = date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });
  doc.addPage();
  doc.font("regular").fontSize(9.5).fillColor(INK);
  const small = (text: string) => doc.text(text, { lineGap: 2.5 }).moveDown(0.9);
  doc.y = 250;
  small(`Copyright \u00A9 ${date.getFullYear()} Barry Mann. All rights reserved.`);
  small("No part of this publication may be reproduced or distributed without the written permission of the author, except for brief quotations with a reference to the source.");
  small("THIS PUBLICATION IS NOT AUTHORIZED, ENDORSED OR SPONSORED BY ADOBE, PUBLISHER OF ADOBE EXPERIENCE PLATFORM.");
  small("Adobe, Adobe Analytics, Adobe Experience Platform and Adobe Journey Optimizer are either registered trademarks or trademarks of Adobe in the United States and/or other countries. All other trademarks are the property of their respective owners.");
  small("Product names and features change. The definitions are the author\u2019s own and were current on the date below. Adobe\u2019s documentation is the authority on its products.");
  small(`Edition of ${day}. ${entries.length} terms.`);
  doc.fillColor(TURQUOISE).text(SITE_URL.replace("https://", ""), { link: SITE_URL });

  // Abbreviations
  doc.addPage();
  const abbreviationsPage = pages;
  doc.addNamedDestination("abbreviations");
  doc.font("heading").fontSize(24).fillColor(NAME).text("Abbreviations", SIDE, TOP - 8);
  doc.y += 8;
  doc.font("regular").fontSize(BODY).fillColor(TEXT).text("This book uses these short forms throughout.", SIDE, doc.y, { width: WIDTH });
  doc.y += 16;
  for (const { short, name } of ABBREVIATIONS) {
    const y = doc.y;
    doc.font("heading").fontSize(12).fillColor(NAME).text(short, SIDE, y, { lineBreak: false });
    doc.font("regular").fontSize(11).fillColor(TEXT).text(name, SIDE + 76, y, { width: WIDTH - 76 });
    const ruleY = y + 22;
    doc.moveTo(SIDE, ruleY).lineTo(SIDE + WIDTH, ruleY).lineWidth(0.5).strokeColor(LINE).stroke();
    doc.y = ruleY + 9;
  }

  // Contents: filled in at the end, when the page numbers are known
  doc.addPage();
  const contentsPage = pages - 1;

  // The terms
  const letters: { letter: string; page: number; count: number }[] = [];
  const destination = (term: { id: number }) => `term-${term.id}`;

  const write = (runs: Run[], x: number, width: number, options: { size?: number; color?: string } = {}) => {
    const size = options.size ?? BODY;
    runs.forEach((run, index) => {
      const last = index === runs.length - 1;
      doc.font(run.style).fontSize(run.style === "code" ? size - 1 : size).fillColor(options.color ?? TEXT);
      if (index === 0) doc.text(run.text, x, doc.y, { width, lineGap: LINE_GAP, continued: !last });
      else doc.text(run.text, { width, lineGap: LINE_GAP, continued: !last });
    });
    doc.x = SIDE;
  };

  for (const { term, name } of entries) {
    const letter = letterOf(name);
    if (letters[letters.length - 1]?.letter !== letter) {
      doc.addPage();
      letters.push({ letter, page: pages, count: 0 });
      doc.addNamedDestination(`letter-${letter}`);
      doc.font("heading").fontSize(44).fillColor(TURQUOISE).text(letter, SIDE, TOP - 12);
      doc.moveTo(SIDE, doc.y + 2).lineTo(SIDE + WIDTH, doc.y + 2).lineWidth(1.5).strokeColor(TURQUOISE).stroke();
      doc.y += 18;
    }
    letters[letters.length - 1].count += 1;

    // A name never stands alone at the foot of a page
    doc.font("heading").fontSize(14);
    need(doc.heightOfString(name, { width: WIDTH }) + 62);
    doc.addNamedDestination(destination(term));
    note(name, pages);
    writing = name;
    doc.fillColor(NAME).text(name, SIDE, doc.y, { width: WIDTH, lineGap: 1 });
    doc.y += 3;

    if (term.isLegacy && term.currentTerm) {
      const current = printable(term.currentTerm.name);
      doc.font("bold").fontSize(9.5).fillColor(ORANGE).text("Previous name. ", SIDE, doc.y, { continued: true, width: WIDTH });
      doc.font("regular").fillColor(TEXT).text("Now called ", { continued: true });
      doc.font("bold").fillColor(TURQUOISE).text(current, inBook.has(term.currentTerm.id) ? { goTo: destination(term.currentTerm) } : {});
      doc.y += 4;
    } else if (term.isLegacy) {
      doc.font("bold").fontSize(9.5).fillColor(ORANGE).text("Previous name", SIDE, doc.y, { width: WIDTH });
      doc.y += 4;
    } else if (term.legacyNames?.length) {
      doc.font("regular").fontSize(9.5).fillColor(SOFT);
      doc.text(`Previously known as ${term.legacyNames.map((legacy) => printable(legacy.name)).join(", ")}`, SIDE, doc.y, { width: WIDTH });
      doc.y += 4;
    }

    let previous: Block["kind"] | undefined;
    for (const block of withoutRepeatedName(toBlocks(abbreviate(term.definition)), name)) {
      if (previous === "item" && block.kind !== "item") doc.y += 4;
      previous = block.kind;
      if (block.kind === "heading") {
        need(62);
        doc.y += 4;
        write(block.runs.map((run) => ({ text: run.text, style: "bold" as const })), SIDE, WIDTH, { size: BODY + 0.5 });
        doc.y += 3;
      } else if (block.kind === "item") {
        const indent = 14 + 14 * Math.min(block.depth ?? 0, 3);
        need(28);
        const y = doc.y;
        const page = pages;
        doc.font("bold").fontSize(BODY).fillColor(TURQUOISE).text(block.marker!, SIDE + indent - 14, y, { lineBreak: false });
        if (pages === page) doc.y = y;
        write(block.runs, SIDE + indent, WIDTH - indent);
        doc.y += 2.5;
      } else if (block.kind === "code") {
        const text = block.runs.map((run) => run.text).join("").replace(/\t/g, "  ").replace(/^\n+|\s+$/g, "");
        for (const part of splitCode(doc, text, room() - 24)) {
          doc.font("code").fontSize(8.5);
          const height = doc.heightOfString(part, { width: WIDTH - 20, lineGap: 2 });
          need(Math.min(height + 18, FLOOR - TOP));
          doc.roundedRect(SIDE, doc.y, WIDTH, height + 14, 4).fill(PALE);
          const bottom = doc.y + height + 14;
          doc.fillColor(INK).text(part, SIDE + 10, doc.y + 7, { width: WIDTH - 20, lineGap: 2 });
          doc.y = bottom + 7;
        }
      } else if (block.kind === "quote") {
        need(32);
        const y = doc.y;
        const page = pages;
        write(block.runs, SIDE + 14, WIDTH - 14, { color: SOFT });
        if (pages === page) doc.rect(SIDE, y + 1, 2.5, doc.y - y - 3).fill(LINE);
        doc.y += 4;
      } else {
        need(30);
        write(block.runs, SIDE, WIDTH);
        doc.y += 4.5;
      }
    }

    const picture = pictures.get(term.id);
    if (picture) {
      try {
        // In pdfkit, but missing from its types
        const image = (doc as any).openImage(picture);
        const scale = Math.min(WIDTH / image.width, 250 / image.height, 0.6);
        const height = image.height * scale;
        need(height + 12);
        doc.image(image, SIDE, doc.y + 4, { width: image.width * scale });
        doc.y += height + 12;
      } catch (error) {
        console.error(`The book leaves out the picture for "${term.name}":`, error);
      }
    }

    writing = undefined;
    doc.y += 13;
  }

  // The author
  doc.addPage();
  const authorPage = pages;
  doc.addNamedDestination("author");
  doc.save().circle(SIDE + 55, TOP + 55, 53).clip();
  doc.image(fs.readFileSync(path.join(ASSETS, "barry-mann.jpg")), SIDE + 2, TOP + 2, { width: 106 });
  doc.restore();
  doc.circle(SIDE + 55, TOP + 55, 53).lineWidth(4).strokeColor("#2CCBEE").stroke();
  doc.font("heading").fontSize(24).fillColor(NAME).text("About the author", SIDE, TOP + 136);
  doc.moveDown(0.5).font("regular").fontSize(11).fillColor(TEXT);
  doc.text("Barry Mann has been an Adobe Experience Consultant since 2010. He is an independent specialist in AEP, AJO and CJA, and is based in London.", { lineGap: 3.5, width: WIDTH });
  doc.moveDown(0.8).text("The AEP Lexicon is his reference for the terms used across AEP. The current edition is online.", { lineGap: 3.5, width: WIDTH });
  doc.moveDown(0.8).font("bold").fillColor(TURQUOISE);
  for (const address of ["barrymann.com", SITE_URL.replace("https://", ""), "linkedin.com/in/barrymann"]) {
    doc.text(address, { link: `https://${address}`, lineGap: 5 });
  }

  // Now the page numbers are known
  const printed = (page: number) => page - 1; // The cover is not counted
  doc.switchToPage(contentsPage);
  doc.font("heading").fontSize(24).fillColor(NAME).text("Contents", SIDE, TOP - 8);
  doc.y += 12;
  const lines = [
    { label: "Abbreviations", detail: "", page: abbreviationsPage, to: "abbreviations" },
    ...letters.map((l) => ({ label: l.letter, detail: `${l.count} ${l.count === 1 ? "term" : "terms"}`, page: l.page, to: `letter-${l.letter}` })),
    { label: "About the author", detail: "", page: authorPage, to: "author" },
  ];
  const height = Math.min(19, (FLOOR - doc.y) / lines.length);
  const firstY = doc.y;
  lines.forEach((line, index) => {
    const y = firstY + index * height;
    const number = String(printed(line.page));
    doc.font("heading").fontSize(11).fillColor(TURQUOISE).text(line.label, SIDE, y, { lineBreak: false });
    doc.font("regular").fontSize(10).fillColor(SOFT).text(line.detail, SIDE + 46, y + 0.5, { lineBreak: false });
    doc.font("regular").fontSize(10.5).fillColor(INK).text(number, SIDE + WIDTH - doc.widthOfString(number), y, { lineBreak: false });
    doc.goTo(SIDE, y, WIDTH, height - 3, line.to);
    const ruleY = y + height - 3.5;
    if (index < lines.length - 1) doc.moveTo(SIDE, ruleY).lineTo(SIDE + WIDTH, ruleY).lineWidth(0.5).strokeColor(LINE).stroke();
  });

  for (let page = contentsPage + 1; page <= pages; page += 1) {
    doc.switchToPage(page - 1);
    // Writing below the margin would otherwise start a new page
    const margins = doc.page.margins;
    doc.page.margins = { top: 0, bottom: 0, left: 0, right: 0 };
    const number = String(printed(page));
    doc.font("regular").fontSize(9).fillColor(SOFT);
    doc.text(number, (PAGE[0] - doc.widthOfString(number)) / 2, PAGE[1] - 42, { lineBreak: false });
    const words = guide.get(page);
    const startsLetter = letters.some((l) => l.page === page);
    if (words && !startsLetter) {
      const text = words[0] === words[1] ? words[0] : `${words[0]} \u2013 ${words[1]}`;
      doc.font("bold").fontSize(8.5);
      const shown = fitWords(doc, text, WIDTH);
      doc.text(shown, SIDE + WIDTH - doc.widthOfString(shown), 38, { lineBreak: false });
    }
    doc.page.margins = margins;
  }

  doc.end();
  return finished;
}

function fitWords(doc: PDFKit.PDFDocument, text: string, width: number): string {
  if (doc.widthOfString(text) <= width) return text;
  let end = text.length;
  while (end > 1 && doc.widthOfString(`${text.slice(0, end)}\u2026`) > width) end -= 1;
  return `${text.slice(0, end).trimEnd()}\u2026`;
}

/** Cuts a long code sample into parts that each fit on a page. */
function splitCode(doc: PDFKit.PDFDocument, text: string, firstRoom: number): string[] {
  doc.font("code").fontSize(8.5);
  const parts: string[] = [];
  let part = "";
  const full = FLOOR - TOP - 24;
  const tall = (lines: string) => doc.heightOfString(lines, { width: WIDTH - 20, lineGap: 2 });
  // Start on this page only if the sample is too long for the next one, or fits here
  let limit = tall(text) > full && firstRoom > 90 ? firstRoom : full;
  for (const line of text.split("\n")) {
    const longer = part ? `${part}\n${line}` : line;
    if (part && tall(longer) > limit) {
      parts.push(part);
      part = line;
      limit = full;
    } else part = longer;
  }
  return part ? [...parts, part] : parts;
}
