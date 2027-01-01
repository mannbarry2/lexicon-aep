/*!
 * Cookie notice for barrymann.com and the AEP Lexicon. Written by hand, no dependencies.
 *
 * It only tells visitors about cookies. It does not control, delay or block any tag.
 *
 * Settings come from data- attributes on the script tag, or from window.bmNoticeConfig:
 *   policy  address of the privacy policy
 *   tools   what measures visits: any of "google,adobe,cja"
 *   report  address of a public report on the site's tags (optional)
 *
 * The bm_notice cookie remembers for six months that the notice was closed, and the language.
 */
(function () {
  "use strict";
  var script = document.currentScript;
  var config = window.bmNoticeConfig || {};
  var setting = function (name) { return (script && script.getAttribute("data-" + name)) || config[name]; };
  var POLICY = setting("policy") || "/privacy";
  var TOOLS = (setting("tools") || "google").split(",");
  var REPORT = setting("report");
  var NAMES = { google: "Google Analytics", adobe: "Adobe Experience Platform", cja: "Customer Journey Analytics" };
  var SIX_MONTHS = 60 * 60 * 24 * 182;

  var TEXT = {
    en: {
      name: "English",
      title: "Cookies on this site",
      body: "This site uses cookies. They let %s measure visits and the pages read. You can block cookies in your browser settings.",
      policy: "Privacy policy",
      report: "See what runs on this site in the ObservePoint report",
      and: " and ",
      ok: "OK",
      language: "Language",
    },
    he: {
      name: "עברית",
      rtl: true,
      title: "קובצי Cookie באתר זה",
      body: "האתר משתמש בקובצי Cookie. הכלים המודדים ביקורים ואת העמודים שנקראו: %s. אפשר לחסום קובצי Cookie בהגדרות הדפדפן.",
      policy: "מדיניות פרטיות",
      report: "מה פועל באתר: הדוח של ObservePoint",
      and: " ו-",
      ok: "הבנתי",
      language: "שפה",
    },
    gd: {
      name: "Gàidhlig",
      title: "Briosgaidean air an làrach seo",
      body: "Tha an làrach seo a’ cleachdadh bhriosgaidean. Leotha, bidh %s a’ tomhas thadhalan agus nan duilleagan a thèid a leughadh. Faodaidh tu briosgaidean a bhacadh ann an roghainnean a’ bhrabhsair agad.",
      policy: "Poileasaidh prìobhaideachd",
      report: "Faic dè tha a’ ruith air an làrach seo ann an aithisg ObservePoint",
      and: " agus ",
      ok: "Ceart gu leòr",
      language: "Cànan",
    },
    vi: {
      name: "Tiếng Việt",
      title: "Cookie trên trang web này",
      body: "Trang web này sử dụng cookie. Nhờ đó, %s đo lường lượt truy cập và các trang được đọc. Bạn có thể chặn cookie trong phần cài đặt của trình duyệt.",
      policy: "Chính sách quyền riêng tư",
      report: "Xem những gì đang chạy trên trang web này trong báo cáo ObservePoint",
      and: " và ",
      ok: "Đã hiểu",
      language: "Ngôn ngữ",
    },
  };

  // Closing the notice on one site also closes it on the other, if it named the same tools
  var domain = /(^|\.)barrymann\.com$/.test(location.hostname) ? "; Domain=barrymann.com" : "";
  var tail = "; Path=/; SameSite=Lax" + domain + (location.protocol === "https:" ? "; Secure" : "");

  function closedBefore() {
    var match = document.cookie.match(/(?:^|; )bm_notice=([^;]*)/);
    if (!match) return false;
    var named = match[1].split(".");
    return TOOLS.every(function (tool) { return named.indexOf(tool) >= 0; });
  }

  function fromBrowser() {
    var wanted = navigator.languages || [navigator.language || "en"];
    for (var i = 0; i < wanted.length; i++) {
      var code = String(wanted[i]).toLowerCase().split("-")[0];
      if (code === "iw") code = "he"; // The older code for Hebrew
      if (TEXT[code]) return code;
    }
    return "en";
  }

  var CSS =
    ":host{all:initial}" +
    "*,*::before,*::after{box-sizing:border-box}" +
    "section{font:400 16px/1.5 'Open Sans',system-ui,-apple-system,'Segoe UI',sans-serif;color:#fff;background:#25282B;text-align:start;position:fixed;inset:auto 0 0 0;z-index:2147483000;border-top:3px solid #2CCBEE;box-shadow:0 -10px 34px rgba(0,0,0,.34);max-height:88vh;overflow:auto}" +
    "section[hidden]{display:none}" +
    ".in{max-width:80rem;margin:0 auto;padding:18px 32px 22px;display:flex;flex-wrap:wrap;gap:16px 44px;align-items:end}" +
    ".words{flex:1 1 440px;min-width:0}" +
    "h2{font:700 22px/1.25 Montserrat,'Open Sans',system-ui,sans-serif;margin:0 0 6px;color:#fff}" +
    "p{margin:0;color:#DDE1E4;max-width:72ch}" +
    "a{color:#2CCBEE;text-decoration:underline;text-underline-offset:3px;font-weight:600}" +
    "a:hover{color:#fff}" +
    ".report{margin-top:8px}" +
    ".langs{display:flex;flex-wrap:wrap;gap:2px 4px;flex:1 0 100%;margin:-4px -10px -6px}" +
    ".langs button{all:unset;box-sizing:border-box;cursor:pointer;padding:6px 10px;min-height:36px;font-size:15px;color:#B9BFC5;border-radius:6px}" +
    ".langs button:hover{color:#fff}" +
    ".langs button[aria-pressed=true]{color:#fff;font-weight:700;box-shadow:inset 0 -2px #2CCBEE;border-radius:0}" +
    ".btn{font:700 16px/1.2 'Open Sans',system-ui,sans-serif;min-height:48px;min-width:140px;padding:12px 28px;border-radius:8px;border:2px solid #2CCBEE;background:#2CCBEE;color:#1B1D1F;cursor:pointer}" +
    ".btn:hover{background:#fff;border-color:#fff}" +
    "button:focus-visible,a:focus-visible{outline:3px solid #fff;outline-offset:3px}" +
    "@media(max-width:900px){.in{padding:14px 20px 18px;gap:14px}.words{flex-basis:100%}}" +
    "@media(max-width:560px){h2{font-size:20px}p{font-size:15px}.btn{flex:1 0 100%}}";

  function el(tag, props, children) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (key) {
      if (key === "text") node.textContent = props[key];
      else if (key === "onclick") node.addEventListener("click", props[key]);
      else node.setAttribute(key, props[key]);
    });
    (children || []).forEach(function (child) { if (child) node.appendChild(child); });
    return node;
  }

  /** "A", "A and B", or "A, B and C" */
  function list(and) {
    var names = TOOLS.map(function (tool) { return NAMES[tool]; });
    var last = names.pop();
    return names.length ? names.join(", ") + and + last : last;
  }

  var lang = fromBrowser();
  var notice;

  // The end of the page stays reachable while the notice is showing
  function makeRoom() {
    document.body.style.paddingBottom = notice.hidden ? "" : notice.offsetHeight + "px";
  }

  function close() {
    document.cookie = "bm_notice=" + TOOLS.join(".") + "; Max-Age=" + SIX_MONTHS + tail;
    notice.hidden = true;
    makeRoom();
  }

  function draw() {
    var t = TEXT[lang];
    notice.replaceChildren(
      el("div", { class: "in" }, [
        el("div", { class: "langs", role: "group", "aria-label": t.language }, Object.keys(TEXT).map(function (code) {
          return el("button", {
            type: "button", lang: code, text: TEXT[code].name, "aria-pressed": String(code === lang), "data-lang": code,
            onclick: function () {
              lang = code;
              draw();
              notice.querySelector("[data-lang=" + code + "]").focus();
            },
          });
        })),
        el("div", { class: "words" }, [
          el("h2", { id: "bm-title", text: t.title }),
          el("p", { text: t.body.replace("%s", list(t.and)) + " " }, [el("a", { href: POLICY, text: t.policy })]),
          REPORT ? el("p", { class: "report" }, [el("a", { href: REPORT, target: "_blank", rel: "noopener", text: t.report })]) : null,
        ]),
        el("button", { type: "button", class: "btn", text: t.ok, onclick: close }),
      ])
    );
    notice.lang = lang;
    notice.dir = t.rtl ? "rtl" : "ltr";
    makeRoom();
  }

  function start() {
    document.cookie = "bm_consent=; Max-Age=0" + tail; // Left by the earlier version of this banner
    if (closedBefore()) return;
    var host = el("div", { id: "bm-cookie-notice" });
    var root = host.attachShadow({ mode: "open" });
    notice = el("section", { "aria-labelledby": "bm-title" });
    root.append(el("style", { text: CSS }), notice);
    // First in the page, so that keyboard and screen reader users meet it first
    document.body.prepend(host);
    draw();
    window.addEventListener("resize", makeRoom);
  }

  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
})();
