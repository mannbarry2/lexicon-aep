# lexicon-aep
A crowd sourced dictionary/lexicon for Adobe AEP users to communicate better.

Designed with replit and ported across to vs code.

barrymann.com

## Cookie banner

`client/public/cookie-notice.js` is written by hand and has no dependencies. It is in English, Hebrew, Scottish Gaelic and Vietnamese.

- It only informs visitors. It does not control, delay or block any tag.
- Google Tag Manager is in `client/src/components/layout.tsx` and loads on every visit.
- The `bm_notice` cookie remembers for six months that the notice was closed, on `barrymann.com` and its subdomains.
- barrymann.com uses the same file, pasted into a WPCode snippet with `window.bmNoticeConfig`. After a change here, paste it there again.
- After a change to the file, raise `?v=` in `client/index.html`.

## Free terms

A reader can open five terms (`shared/reader-limit.ts`) and is then asked for an email address, or to sign in with Google. The count is kept in the reader's browser, so search engines always see every definition. The owner can see and download the list of readers on the Admin page.

## The book

`server/book.ts` makes the whole Lexicon into a 6 x 9 inch PDF with a cover, contents and page numbers. The owner can download it from the Admin page. The cover, photo and fonts are in `server/book-assets`. Open Sans, Montserrat and JetBrains Mono have the SIL Open Font License.
