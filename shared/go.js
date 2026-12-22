/* Walking IT: something to look at while the next page is on its way. Created by Dean Baker. © 2026 Dean Baker. All rights reserved.
   1. Click a link to another Walking IT page and, if it hasn't opened within a blink, a bar and an "Opening…" note appear.
   2. Point at a link (or tab to it, or touch it) and that page starts downloading, so the click has less to wait for.
   Same-site pages only, nothing is stored or sent, and the head start is skipped when the visitor has data saver on. */
(function () {
  "use strict";
  var NAMES = {"": "Walking IT", "ticketwalk": "Ticketwalk", "cloudwalk": "Cloudwalk", "packetwalk": "Packetwalk", "breachwalk": "Breachwalk",
    "packetwalk/server-room": "Server Room", "it-office": "IT Office", "hack": "Hump Day Hack"};
  var ROOMS = {"packetwalk/server-room": 1, "it-office": 1};
  var DELAY = 120, SLOW = 6000, GIVE_UP = 30000;
  var box = null, timers = [], warmed = {};

  function key(u) { return u.pathname.replace(/index\.html$/, "").replace(/^\/|\/$/g, ""); }
  // the address of another page on this site, or null (outside links, new tabs, downloads and jumps within this page)
  function target(a) {
    if (!a || !a.href || a.hasAttribute("download") || (a.target && a.target !== "_self")) return null;
    var u; try { u = new URL(a.href, location.href); } catch (e) { return null; }
    if (u.origin !== location.origin || !Object.prototype.hasOwnProperty.call(NAMES, key(u)) || key(u) === key(location)) return null;
    return u;
  }
  function link(e) { return e.target && e.target.closest ? target(e.target.closest("a[href]")) : null; }

  function clear() { timers.forEach(clearTimeout); timers = []; if (box) { box.remove(); box = null; } }
  function draw(name) {
    box = document.createElement("div"); box.className = "wi-go"; box.setAttribute("role", "status");
    var css = document.createElement("style");
    css.textContent = ".wi-go{position:fixed;inset:0;z-index:2147483000;pointer-events:none;display:grid;place-items:center}" +
      ".wi-go .b{position:absolute;left:0;top:0;height:3px;width:100%;overflow:hidden;background:rgba(110,168,255,.25)}" +
      ".wi-go .b::after{content:'';position:absolute;inset:0;width:40%;background:linear-gradient(90deg,#4f8cff,#ff5a6e);animation:wigob 1.1s ease-in-out infinite}" +
      ".wi-go .n{display:flex;align-items:center;gap:14px;max-width:min(88vw,420px);padding:16px 24px 16px 18px;border-radius:14px;background:#131d36;color:#e8eefb;border:1px solid #3a4f7e;" +
      "box-shadow:0 18px 50px rgba(0,0,0,.45);font:600 16px/1.35 'IBM Plex Sans',system-ui,sans-serif}" +
      ".wi-go .s{flex:none;width:26px;height:26px;border-radius:50%;border:3px solid rgba(110,168,255,.28);border-top-color:#6ea8ff;animation:wigos .8s linear infinite}" +
      ".wi-go small{display:block;font-weight:400;font-size:13px;color:#a9b8d6}.wi-go i{font-style:normal;color:#ff5a6e}" +
      "@keyframes wigos{to{transform:rotate(360deg)}}@keyframes wigob{from{transform:translateX(-100%)}to{transform:translateX(250%)}}" +
      "@media (prefers-reduced-motion:reduce){.wi-go .s,.wi-go .b::after{animation:none!important}.wi-go .b::after{width:100%}}";
    var bar = document.createElement("div"), n = document.createElement("div"), s = document.createElement("span"), t = document.createElement("span");
    bar.className = "b"; n.className = "n"; s.className = "s"; s.setAttribute("aria-hidden", "true");
    t.appendChild(document.createTextNode("Opening " + (name === "Walking IT" ? "Walking " : name)));
    if (name === "Walking IT") { var it = document.createElement("i"); it.textContent = "IT"; t.appendChild(it); }
    t.appendChild(document.createTextNode("…"));
    n.appendChild(s); n.appendChild(t); box.appendChild(css); box.appendChild(bar); box.appendChild(n); document.body.appendChild(box);
    timers.push(setTimeout(function () { var m = document.createElement("small"); m.textContent = "Still going. It's a slow connection, not you."; t.appendChild(m); }, SLOW));
  }
  function show(u) {
    clear();
    timers.push(setTimeout(function () { draw(NAMES[key(u)]); }, DELAY));
    timers.push(setTimeout(clear, GIVE_UP));
  }

  function get(url) { if (warmed[url]) return; warmed[url] = 1; try { fetch(url, {priority: "low"}).catch(function () { delete warmed[url]; }); } catch (e) {} }
  function warm(u, all) {
    var c = navigator.connection;
    if (!u || (c && (c.saveData || /2g/.test(c.effectiveType || "")))) return;
    var page = u.origin + u.pathname;
    get(page);
    if (all && ROOMS[key(u)]) get(new URL("app.js", page).href);  // a room's code is most of its download
  }

  var dwell = 0;
  addEventListener("pointerover", function (e) { clearTimeout(dwell); var u = link(e); if (u) dwell = setTimeout(function () { warm(u, true); }, 60); }, {passive: true});
  addEventListener("pointerdown", function (e) { warm(link(e), true); }, {passive: true});
  addEventListener("focusin", function (e) { warm(link(e), true); });
  addEventListener("click", function (e) {
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    var u = link(e); if (!u) return;
    setTimeout(function () { if (!e.defaultPrevented) show(u); }, 0);  // the page may have handled the click itself
  }, true);
  addEventListener("pageshow", function (e) { if (e.persisted) clear(); });  // came back with the Back button

  // the hub's number keys open pages without a link
  window.WIGO = {open: function (url) { var u = new URL(url, location.href); if (Object.prototype.hasOwnProperty.call(NAMES, key(u))) show(u); location.href = u.href; }};
})();
