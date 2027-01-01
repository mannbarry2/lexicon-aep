/*!
 * Cookie consent for barrymann.com and the AEP Lexicon. Written by hand, no dependencies.
 *
 *   <script src="/consent.js" defer data-gtm="GTM-XXXXXXX" data-policy="/privacy"></script>
 *
 * - Google Tag Manager is not requested until the visitor accepts analytics.
 * - Refusing is as easy as accepting, and nothing is switched on in advance.
 * - Turning analytics off later removes its cookies and reloads the page without it.
 * - The choice is kept for six months. window.bmConsent.open() shows the settings again.
 * - The choice is also passed on in Adobe's 2.0 consent standard (Web SDK setConsent).
 */
(function () {
  "use strict";
  var script = document.currentScript;
  var GTM = script && script.getAttribute("data-gtm");
  var POLICY = (script && script.getAttribute("data-policy")) || "/privacy";
  var NAME = "bm_consent";
  var VERSION = 1; // Raise this when the purposes change, and everyone is asked again
  var SIX_MONTHS = 60 * 60 * 24 * 182;

  var TEXT = {
    en: {
      name: "English",
      title: "Cookies on this site",
      body: "This site uses storage that it needs in order to work. With your permission, it also uses Google Analytics to measure which pages are read. You can change your choice at any time.",
      accept: "Accept all",
      reject: "Reject all",
      settings: "Cookie settings",
      policy: "Privacy policy",
      necessary: "Necessary",
      necessaryText: "Needed for the site to work: sign-in, reading limits and remembering this choice.",
      always: "Always on",
      analytics: "Analytics",
      analyticsText: "Google Analytics, provided by Google, measures visits and the pages read. It sets cookies named _ga that last up to two years.",
      gpc: "Your browser sends a Global Privacy Control signal, so analytics stays off unless you turn it on here.",
      save: "Save my choice",
      close: "Close",
      language: "Language",
    },
    he: {
      name: "\u05e2\u05d1\u05e8\u05d9\u05ea",
      rtl: true,
      title: "קובצי Cookie באתר זה",
      body: "האתר משתמש באחסון הדרוש לפעולתו. באישורך, הוא משתמש גם ב-Google Analytics כדי למדוד אילו עמודים נקראים. אפשר לשנות את הבחירה בכל עת.",
      accept: "אישור הכול",
      reject: "דחיית הכול",
      settings: "הגדרות קובצי Cookie",
      policy: "מדיניות פרטיות",
      necessary: "הכרחיים",
      necessaryText: "דרושים לפעולת האתר: כניסה לחשבון, מגבלת הקריאה ושמירת הבחירה הזו.",
      always: "פעילים תמיד",
      analytics: "ניתוח נתונים",
      analyticsText: "Google Analytics, שירות של Google, מודד ביקורים ואת העמודים שנקראו. הוא שומר קובצי Cookie בשם \u2066_ga\u2069 למשך עד שנתיים.",
      gpc: "הדפדפן שולח אות Global Privacy Control, ולכן ניתוח הנתונים נשאר כבוי אלא אם מפעילים אותו כאן.",
      save: "שמירת הבחירה",
      close: "סגירה",
      language: "שפה",
    },
    gd: {
      name: "G\u00e0idhlig",
      title: "Briosgaidean air an làrach seo",
      body: "Tha an làrach seo a’ cleachdadh stòradh a tha riatanach airson a h-obrach. Le do chead, cleachdaidh i Google Analytics cuideachd gus tomhas dè na duilleagan a thathar a’ leughadh. Faodaidh tu do roghainn atharrachadh uair sam bith.",
      accept: "Gabh ris a h-\u2060uile briosgaid",
      reject: "Diùlt a h-\u2060uile briosgaid",
      settings: "Roghainnean bhriosgaidean",
      policy: "Poileasaidh prìobhaideachd",
      necessary: "Riatanach",
      necessaryText: "Feumaidh an làrach iad gus obrachadh: clàradh a-steach, crìochan leughaidh agus cuimhneachadh air an roghainn seo.",
      always: "An-còmhnaidh air",
      analytics: "Anailiseachd",
      analyticsText: "Bidh Google Analytics, seirbheis le Google, a’ tomhas thadhalan agus nan duilleagan a thèid a leughadh. Suidhichidh e briosgaidean leis an ainm _ga a mhaireas suas ri dà bhliadhna.",
      gpc: "Tha am brabhsair agad a’ cur comharra Global Privacy Control, agus mar sin fuirichidh anailiseachd dheth mura cuir thu air an-seo i.",
      save: "Sàbhail mo roghainn",
      close: "Dùin",
      language: "Cànan",
    },
    vi: {
      name: "Ti\u1ebfng Vi\u1ec7t",
      title: "Cookie trên trang web này",
      body: "Trang web này sử dụng bộ nhớ cần thiết để hoạt động. Nếu bạn cho phép, trang cũng dùng Google Analytics để đo lường những trang nào được đọc. Bạn có thể thay đổi lựa chọn bất cứ lúc nào.",
      accept: "Chấp nhận tất cả",
      reject: "Từ chối tất cả",
      settings: "Cài đặt cookie",
      policy: "Chính sách quyền riêng tư",
      necessary: "Cần thiết",
      necessaryText: "Cần để trang web hoạt động: đăng nhập, giới hạn số mục được đọc và ghi nhớ lựa chọn này.",
      always: "Luôn bật",
      analytics: "Phân tích",
      analyticsText: "Google Analytics, do Google cung cấp, đo lường lượt truy cập và các trang được đọc. Dịch vụ này đặt cookie có tên _ga, lưu tối đa hai năm.",
      gpc: "Trình duyệt của bạn gửi tín hiệu Global Privacy Control, nên phân tích sẽ tắt trừ khi bạn bật tại đây.",
      save: "Lưu lựa chọn",
      close: "Đóng",
      language: "Ngôn ngữ",
    },
  };

  /* ---------- The stored choice ---------- */

  // One choice covers barrymann.com and its subdomains
  var domain = /(^|\.)barrymann\.com$/.test(location.hostname) ? "; Domain=barrymann.com" : "";
  var secure = location.protocol === "https:" ? "; Secure" : "";

  function read() {
    var match = document.cookie.match(new RegExp("(?:^|; )" + NAME + "=([^;]*)"));
    if (!match) return null;
    try {
      var saved = JSON.parse(decodeURIComponent(match[1]));
      return saved && saved.v === VERSION ? saved : null;
    } catch (e) {
      return null;
    }
  }

  function write(analytics) {
    var record = { v: VERSION, analytics: analytics, time: new Date().toISOString(), lang: lang };
    document.cookie =
      NAME + "=" + encodeURIComponent(JSON.stringify(record)) +
      "; Path=/; Max-Age=" + SIX_MONTHS + "; SameSite=Lax" + domain + secure;
    return record;
  }

  function removeAnalyticsCookies() {
    var parts = location.hostname.split(".");
    document.cookie.split("; ").forEach(function (pair) {
      var name = pair.split("=")[0];
      if (!/^(_ga|_gid|_gat)/.test(name)) return;
      var gone = name + "=; Path=/; Max-Age=0";
      document.cookie = gone;
      for (var i = 0; i < parts.length - 1; i++) document.cookie = gone + "; Domain=" + parts.slice(i).join(".");
    });
  }

  /* ---------- What the choice controls ---------- */

  var running = false;

  function startAnalytics() {
    // Only on the live sites, so that test copies are not counted
    if (running || !GTM || !domain) return;
    running = true;
    window.dataLayer = window.dataLayer || [];
    var gtag = function () { window.dataLayer.push(arguments); };
    gtag("consent", "default", {
      ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied",
    });
    gtag("consent", "update", { analytics_storage: "granted" });
    window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    var tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(GTM);
    document.head.appendChild(tag);
  }

  // Adobe's 2.0 standard: experienceleague.adobe.com, Web SDK, setConsent
  function tellAdobe(record) {
    var consent = [{
      standard: "Adobe",
      version: "2.0",
      value: { collect: { val: record.analytics ? "y" : "n" }, metadata: { time: record.time } },
    }];
    window.adobeDataLayer = window.adobeDataLayer || [];
    window.adobeDataLayer.push({ event: "consentUpdated", consent: consent });
    if (typeof window.alloy === "function") window.alloy("setConsent", { consent: consent });
  }

  function apply(record) {
    tellAdobe(record);
    if (record.analytics) startAnalytics();
  }

  function choose(analytics) {
    var record = write(analytics);
    hideBanner();
    if (dialog.open) dialog.close();
    if (!analytics) {
      removeAnalyticsCookies();
      // A script that is already running can only be stopped by loading the page again
      if (running) return location.reload();
    }
    apply(record);
  }

  /* ---------- What the visitor sees ---------- */

  var saved = read();
  var lang = (saved && TEXT[saved.lang] && saved.lang) || fromBrowser();
  var host, root, banner, dialog, opener;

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
    "section,dialog{font:400 16px/1.5 'Open Sans',system-ui,-apple-system,'Segoe UI',sans-serif;color:#fff;background:#25282B;text-align:start}" +
    "section{position:fixed;inset:auto 0 0 0;z-index:2147483000;border-top:3px solid #2CCBEE;box-shadow:0 -10px 34px rgba(0,0,0,.34);max-height:88vh;overflow:auto}" +
    "section[hidden]{display:none}" +
    ".in{max-width:80rem;margin:0 auto;padding:18px 32px 22px;display:flex;flex-wrap:wrap;gap:16px 44px;align-items:end}" +
    ".words{flex:1 1 440px;min-width:0}" +
    "h2{font:700 22px/1.25 Montserrat,'Open Sans',system-ui,sans-serif;margin:0 0 6px;color:#fff}" +
    "h3{font:700 18px/1.3 Montserrat,'Open Sans',system-ui,sans-serif;margin:0;color:#fff}" +
    "p{margin:0;color:#DDE1E4;max-width:68ch}" +
    "a{color:#2CCBEE;text-decoration:underline;text-underline-offset:3px;font-weight:600}" +
    "a:hover{color:#fff}" +
    ".langs{display:flex;flex-wrap:wrap;gap:2px 4px;flex:1 0 100%;margin:-4px -10px -6px}" +
    ".langs button{all:unset;box-sizing:border-box;cursor:pointer;padding:6px 10px;min-height:36px;font-size:15px;color:#B9BFC5;border-radius:6px}" +
    ".langs button:hover{color:#fff}" +
    ".langs button[aria-pressed=true]{color:#fff;font-weight:700;box-shadow:inset 0 -2px #2CCBEE;border-radius:0}" +
    ".acts{display:flex;flex-wrap:wrap;gap:12px}" +
    ".btn{font:700 16px/1.2 'Open Sans',system-ui,sans-serif;min-height:48px;padding:12px 22px;border-radius:8px;border:2px solid #2CCBEE;background:#2CCBEE;color:#1B1D1F;cursor:pointer;text-align:center}" +
    ".btn:hover{background:#fff;border-color:#fff}" +
    ".btn.plain{background:transparent;border-color:#7D858C;color:#fff}" +
    ".btn.plain:hover{border-color:#fff}" +
    "button:focus-visible,a:focus-visible,input:focus-visible+.track{outline:3px solid #fff;outline-offset:3px}" +
    "dialog{border:1px solid #4A5056;border-top:3px solid #2CCBEE;border-radius:12px;padding:0;width:min(640px,calc(100vw - 32px));max-height:min(88vh,760px);overflow:auto}" +
    "dialog::backdrop{background:rgba(27,29,31,.72)}" +
    ".box{padding:20px 28px 26px}.box .langs{margin-bottom:14px}h2:focus{outline:none}" +
    ".top{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:8px}" +
    ".x{all:unset;box-sizing:border-box;cursor:pointer;width:44px;height:44px;margin:-8px -10px 0 0;display:grid;place-items:center;color:#B9BFC5;border-radius:8px;flex:none}" +
    "[dir=rtl] .x{margin:-8px 0 0 -10px}" +
    ".x:hover{color:#fff}" +
    ".item{background:#33373B;border-radius:10px;padding:16px 18px;margin-top:14px}" +
    ".row{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:6px}" +
    ".on{color:#B9BFC5;font-weight:600;white-space:nowrap}" +
    ".sw{position:relative;display:inline-flex;align-items:center;cursor:pointer;min-height:44px}" +
    ".sw input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}" +
    ".track{width:54px;height:30px;border-radius:15px;background:#25282B;border:2px solid #9AA2A9;position:relative;transition:background .15s,border-color .15s}" +
    ".track::after{content:'';position:absolute;top:3px;inset-inline-start:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:inset-inline-start .15s,background .15s}" +
    "input:checked+.track{background:#2CCBEE;border-color:#2CCBEE}" +
    "input:checked+.track::after{inset-inline-start:27px;background:#1B1D1F}" +
    ".note{margin-top:14px;padding-inline-start:14px;border-inline-start:3px solid #FF9A3D}" +
    ".end{margin-top:20px}" +
    ".links{margin-top:16px}" +
    "@media(max-width:900px){.in{padding:14px 20px 18px;gap:14px}.words{flex-basis:100%}}" +
    "@media(max-width:560px){h2{font-size:20px}section p{font-size:15px}.acts{display:grid;flex:1 0 100%;grid-template-columns:1fr 1fr;gap:10px}.acts .btn{padding:10px 12px}.acts .wide{grid-column:1/-1}.box{padding:20px 18px}}" +
    "@media(prefers-reduced-motion:reduce){*{transition:none!important}}";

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

  function languages(redraw) {
    return el("div", { class: "langs", role: "group", "aria-label": TEXT[lang].language },
      Object.keys(TEXT).map(function (code) {
        return el("button", {
          type: "button", lang: code, text: TEXT[code].name, "aria-pressed": String(code === lang), "data-lang": code,
          onclick: function () {
            lang = code;
            redraw();
            var again = root.activeElement ? null : (dialog.open ? dialog : banner).querySelector("[data-lang=" + code + "]");
            if (again) again.focus();
          },
        });
      }));
  }

  function button(label, kind, onclick) {
    return el("button", { type: "button", class: "btn " + kind, text: label, onclick: onclick });
  }

  function drawBanner() {
    var t = TEXT[lang];
    banner.replaceChildren(
      el("div", { class: "in" }, [
        languages(drawBanner),
        el("div", { class: "words" }, [
          el("h2", { id: "bm-title", text: t.title }),
          el("p", { text: t.body + " " }, [el("a", { href: POLICY, text: t.policy })]),
        ]),
        el("div", { class: "acts" }, [
          button(t.reject, "", function () { choose(false); }),
          button(t.accept, "", function () { choose(true); }),
          button(t.settings, "plain wide", openSettings),
        ]),
      ])
    );
    banner.lang = lang;
    banner.dir = t.rtl ? "rtl" : "ltr";
    makeRoom();
  }

  function drawSettings() {
    var t = TEXT[lang];
    var before = dialog.querySelector("input");
    var now = read();
    var input = el("input", { type: "checkbox", role: "switch", "aria-labelledby": "bm-analytics", "aria-describedby": "bm-analytics-text" });
    input.checked = before ? before.checked : !!(now && now.analytics);
    dialog.replaceChildren(
      el("div", { class: "box" }, [
        languages(drawSettings),
        el("div", { class: "top" }, [
          el("h2", { id: "bm-settings", text: t.settings, tabindex: "-1" }),
          el("button", { type: "button", class: "x", "aria-label": t.close, onclick: function () { dialog.close(); } }, [cross()]),
        ]),
        el("div", { class: "item" }, [
          el("div", { class: "row" }, [el("h3", { text: t.necessary }), el("span", { class: "on", text: t.always })]),
          el("p", { text: t.necessaryText }),
        ]),
        el("div", { class: "item" }, [
          el("div", { class: "row" }, [
            el("h3", { id: "bm-analytics", text: t.analytics }),
            el("label", { class: "sw" }, [input, el("span", { class: "track", "aria-hidden": "true" })]),
          ]),
          el("p", { id: "bm-analytics-text", text: t.analyticsText }),
        ]),
        navigator.globalPrivacyControl ? el("p", { class: "note", text: t.gpc }) : null,
        el("div", { class: "acts end" }, [
          button(t.reject, "", function () { choose(false); }),
          button(t.accept, "", function () { choose(true); }),
          button(t.save, "plain wide", function () { choose(input.checked); }),
        ]),
        el("p", { class: "links" }, [el("a", { href: POLICY, text: t.policy })]),
      ])
    );
    dialog.lang = lang;
    dialog.dir = t.rtl ? "rtl" : "ltr";
  }

  function cross() {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    var path = document.createElementNS(ns, "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "22");
    svg.setAttribute("height", "22");
    svg.setAttribute("aria-hidden", "true");
    path.setAttribute("d", "M5 5l14 14M19 5L5 19");
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "2.4");
    path.setAttribute("stroke-linecap", "round");
    svg.appendChild(path);
    return svg;
  }

  function openSettings() {
    opener = document.activeElement;
    dialog.replaceChildren();
    drawSettings();
    dialog.showModal();
    // Start at the heading, so that a screen reader says where the visitor is
    dialog.querySelector("h2").focus();
  }

  // The end of the page stays reachable while the banner is showing
  function makeRoom() {
    document.body.style.paddingBottom = banner.hidden ? "" : banner.offsetHeight + "px";
  }

  function hideBanner() {
    banner.hidden = true;
    makeRoom();
  }

  function start() {
    host = el("div", { id: "bm-consent" });
    root = host.attachShadow({ mode: "open" });
    banner = el("section", { "aria-labelledby": "bm-title" });
    banner.hidden = true;
    dialog = el("dialog", { "aria-labelledby": "bm-settings" });
    dialog.addEventListener("close", function () { if (opener && opener.isConnected) opener.focus(); });
    dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    root.append(el("style", { text: CSS }), banner, dialog);
    // First in the page, so that keyboard and screen reader users meet it first
    document.body.prepend(host);
    window.bmConsent = { open: openSettings, get: read };
    if (saved) return apply(saved);
    banner.hidden = false;
    drawBanner();
    window.addEventListener("resize", makeRoom);
  }

  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
})();
