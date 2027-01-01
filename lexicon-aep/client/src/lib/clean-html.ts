import DOMPurify from "dompurify";

/**
 * Removes anything that could run from a term's HTML before it is drawn:
 * scripts, event handlers, unsafe links, forms and embedded pages.
 * Layout, highlights, links and images stay as they are.
 */
export function cleanHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form", "input", "button", "textarea", "select", "option"],
  });
}
