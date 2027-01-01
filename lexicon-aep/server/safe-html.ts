/**
 * Makes a term's HTML safe to put straight into a page.
 *
 * Anyone who signs in can add a term, and a script in the page's own HTML
 * would run. So nothing is passed through: every tag written out is built
 * here from a short list, with no attributes except a checked link or image.
 */
const ALLOWED = new Set([
  "p", "br", "hr", "strong", "b", "em", "i", "u", "sub", "sup", "span",
  "ul", "ol", "li", "h2", "h3", "h4", "h5", "h6",
  "blockquote", "code", "pre", "a", "img",
  "table", "thead", "tbody", "tr", "th", "td",
]);
const VOID = new Set(["br", "hr", "img"]);

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Escapes text that may already hold entities such as &amp; */
function escapeText(text: string): string {
  return text
    .replace(/&(?!(?:[a-z][a-z0-9]{1,30}|#\d{1,7}|#x[0-9a-f]{1,6});)/gi, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function attribute(source: string, name: string): string | undefined {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i").exec(source);
  return match ? (match[1] ?? match[2] ?? match[3]) : undefined;
}

function webAddress(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value.replace(/&amp;/gi, "&").trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function safeHtml(html: string): string {
  const source = html
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .replace(/<(script|style|iframe|object|svg|math|template|noscript|textarea|title|xmp)\b[\s\S]*?(?:<\/\1\s*>|$)/gi, "");
  const open: string[] = [];
  let out = "";
  const token = /<(\/?)([a-z][a-z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|[^<]+|</gi;
  for (const match of Array.from(source.matchAll(token))) {
    const [whole, closing, rawName, attributes] = match;
    if (!rawName) {
      out += escapeText(whole);
      continue;
    }
    let name = rawName.toLowerCase();
    if (name === "h1") name = "h2";
    if (!ALLOWED.has(name)) continue;
    if (closing) {
      const at = open.lastIndexOf(name);
      if (at < 0) continue;
      while (open.length > at) out += `</${open.pop()}>`;
    } else if (name === "img") {
      const src = webAddress(attribute(attributes, "src"));
      if (src) out += `<img src="${escapeHtml(src)}" alt="${escapeHtml(attribute(attributes, "alt") ?? "")}" loading="lazy">`;
    } else if (VOID.has(name)) {
      out += `<${name}>`;
    } else {
      const href = name === "a" ? webAddress(attribute(attributes, "href")) : undefined;
      out += href ? `<a href="${escapeHtml(href)}" rel="noopener">` : `<${name}>`;
      open.push(name);
    }
  }
  while (open.length) out += `</${open.pop()}>`;
  return out;
}
