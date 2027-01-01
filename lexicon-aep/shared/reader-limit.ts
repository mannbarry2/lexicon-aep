/** Terms a reader can open before being asked to sign in. */
export const FREE_TERMS = 5;
export const READ_KEY = "lexicon-terms-read";
export const SIGNED_IN_KEY = "lexicon-signed-in";
/** Set once the reader has given an email address. */
export const READER_KEY = "lexicon-reader";

/**
 * Runs before the page is drawn. It hides a definition over the limit until the app has checked
 * whether the reader is signed in. Robots keep no storage, so they always see the text.
 */
export const LIMIT_SCRIPT = `try{var r=JSON.parse(localStorage.getItem("${READ_KEY}")||"[]"),s=decodeURIComponent(location.pathname.split("/")[2]||"");if(r.length>=${FREE_TERMS}&&r.indexOf(s)<0&&!localStorage.getItem("${SIGNED_IN_KEY}")&&!localStorage.getItem("${READER_KEY}"))document.documentElement.classList.add("over-limit")}catch(e){}`;
