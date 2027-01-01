# lexicon-aep
A crowd sourced dictionary/lexicon for Adobe AEP users to communicate better.

Designed with replit and ported across to vs code.

barrymann.com

## Cookie banner

`client/public/consent.js` is written by hand and has no dependencies. It is in English, Hebrew, Scottish Gaelic and Vietnamese.

- Google Tag Manager is not requested until the visitor accepts analytics. Turning analytics off later removes its cookies.
- The choice is kept for six months in the `bm_consent` cookie, on `barrymann.com` and its subdomains.
- barrymann.com uses the same file, pasted into a WPCode snippet with `window.bmConsentConfig`. After a change here, paste it there again.
- Scripts that must wait for a yes go in the `window.bmOnAnalytics` queue.
- The choice is also sent to the Adobe Web SDK, if it is on the page, with `setConsent` and the Adobe 2.0 standard.
- After a change to the file, raise `?v=` in `client/index.html`. After a change of purpose, raise `VERSION` in the file, so that everyone is asked again.

## Free terms

A reader can open five terms (`shared/reader-limit.ts`) and is then asked for an email address, or to sign in with Google. The count is kept in the reader's browser, so search engines always see every definition. The owner can see and download the list of readers on the Admin page.

## The book

`server/book.ts` makes the whole Lexicon into a 6 x 9 inch PDF with a cover, contents and page numbers. The owner can download it from the Admin page. The cover, photo and fonts are in `server/book-assets`. Open Sans, Montserrat and JetBrains Mono have the SIL Open Font License.
