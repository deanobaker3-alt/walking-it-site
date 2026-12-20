/* Walking IT: the home of the -walk series. Created by Dean Baker. © 2026 Dean Baker. All rights reserved.
   The page itself is plain HTML (index.html), so it draws straight away. This script adds the moving parts:
   themes, the live log, this week's Hump Day Hack case, what's new, "Where do you sit?", keyboard shortcuts and the menu. */
(function () {
"use strict";
const WALKS = window.WALKS || [];
const ROLES = window.ROLES || [];
const THEMES = [["dark", "Simple · dark", "#0a1020"], ["light", "Simple · light", "#f4f2e9"], ["pixel", "Pixel arcade", "#ff3ea5"]];
const RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const store = {
  /* a saved value is only used if it's the same kind of thing as the default (number, text, true/false…),
     so an old, damaged or tampered save falls back to the default instead of breaking the page */
  get(k, d) {
    try {
      const v = localStorage.getItem(k); if (!v) return d;
      const x = JSON.parse(v), kind = y => y === null ? "null" : Array.isArray(y) ? "array" : typeof y;
      return d == null || kind(x) === kind(d) ? x : d;
    } catch (e) { return d; }
  },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const K = {theme: "walkingit:theme", role: "walkingit:role", keys: "walkingit:keys"};
const S = {theme: store.get(K.theme, "dark"), role: store.get(K.role, null), keys: store.get(K.keys, true)};
if (!THEMES.some(t => t[0] === S.theme)) S.theme = "dark";
if (!ROLES.some(r => r.id === S.role)) S.role = null;
const isPixel = () => S.theme === "pixel";
const T = (simple, pixel) => isPixel() ? pixel : simple;
const walkName = w => w.name.charAt(0) + w.name.slice(1).toLowerCase() + "walk";

/* ============================================================
   THEME: the page carries both wordings; pixel arcade swaps in its own (data-px)
   ============================================================ */
function swapWords() {
  $$("[data-px]").forEach(el => {
    if (el.dataset.simple === undefined) el.dataset.simple = el.innerHTML;
    const want = isPixel() ? el.dataset.px : el.dataset.simple;
    if (el.innerHTML !== want) el.innerHTML = want;
  });
  $$("#chips .chip").forEach(c => { const r = ROLES.find(x => x.id === c.dataset.role); if (r) c.textContent = T(r.label, r.px); });
}
function renderTheme() {
  document.body.setAttribute("data-theme", S.theme);
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", S.theme === "light" ? "#f4f2e9" : S.theme === "pixel" ? "#0d0620" : "#0a1020");
  swapWords(); renderStatus(); renderTip(); renderHdh(); renderNews(); renderShift();
}

/* status pill: how many walks and scenarios, and when the site last changed (the newest "What's new" line) */
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ""); return m ? `${+m[3]} ${MON[+m[2] - 1]}` : ""; };
function renderStatus() {
  const box = $("#statusX"); if (!box || !WALKS.length) return;
  const scen = WALKS.reduce((n, w) => n + (parseInt(w.count, 10) || 0), 0);
  const last = day(((window.WI_NEWS || [])[0] || {}).date);
  const txt = T(`${WALKS.length} walks · ${scen} scenarios${last ? " · updated " + last : ""}`, `${WALKS.length} GAMES · ${scen} LEVELS`);
  if (box.textContent !== txt) box.textContent = txt;
}
/* which shift you're on, by your own clock */
function renderShift() {
  const h = new Date().getHours();
  const t = h >= 5 && h < 12 ? "Morning shift" : h >= 12 && h < 17 ? "Afternoon shift" : h >= 17 && h < 23 ? "Late shift" : "On call";
  $("#shiftT").textContent = T(t, t.toUpperCase());
  $("#shift").hidden = false;
}

/* ============================================================
   THE LIVE LOG: real lines from the walks, typed out one at a time.
   Pauses when you hover it, when the tab is hidden, or with its button. Holds still for reduced motion.
   ============================================================ */
const LOG = [
  ["08:58:10", "Service desk · ticket", "INC-31872 logged: locked out, 3rd time this week", "ticket"],
  ["10:02:40", "Graph PowerShell", "Aisha's only Authenticator method is on an 'iPhone 13'", "cloud"],
  ["09:02:10", "Floor 2 switch · log", "Gi1/0/14 changed state to up", "packet"],
  ["08:49:22", "M365 · unified audit log", "New-InboxRule forwarding all mail to an external address", "breach"],
  ["09:45:00", "PRINT01 · PowerShell", "FL2-Mono still offline, now 41 jobs queued", "ticket"],
  ["11:40:22", "Graph PowerShell", "Intune: iPhone enrolled, compliant", "cloud"],
  ["10:14:02", "Packet capture · Jo's laptop", "TCP SYN to 10.20.0.30:8443: no reply", "packet"],
  ["11:02:14", "Packet capture (SPAN port)", "ARP reply: 192.168.1.1 is at 00:00:5e:00:53:66 (unsolicited)", "breach"]
];
const TK = {i: 0, c: LOG[0][2].length, hold: 0, paused: false, hover: false};
function tickShow() {
  const L = LOG[TK.i], w = WALKS.find(x => x.id === L[3]);
  $("#tickT").textContent = L[0]; $("#tickS").textContent = L[1];
  $("#tickW").textContent = w ? walkName(w) : ""; $("#tickW").dataset.k = L[3];
}
function tickStep() {
  if (TK.paused || TK.hover || document.hidden) return;
  const L = LOG[TK.i];
  if (TK.c < L[2].length) { TK.c++; $("#tickM").textContent = L[2].slice(0, TK.c); $("#tick").classList.add("held"); return; }
  $("#tick").classList.remove("held");
  if (++TK.hold < 90) return;
  TK.hold = 0; TK.c = 0; TK.i = (TK.i + 1) % LOG.length;
  tickShow(); $("#tickM").textContent = "";
}
function tickPause(on) {
  TK.paused = on;
  const b = $("#tickBtn");
  b.setAttribute("aria-pressed", String(on));
  $("#tickBtnT").textContent = on ? "Play the log" : "Pause the log";
  $("#tickIc").innerHTML = on ? '<path d="M3 1.5l7.5 4.5L3 10.5z"/>' : '<rect x="2" y="1.5" width="3" height="9"/><rect x="7" y="1.5" width="3" height="9"/>';
  if (on) { const L = LOG[TK.i]; TK.c = L[2].length; $("#tickM").textContent = L[2]; }
}
function tickStart() {
  if (RM) return;  // reduced motion: the first line just stays put
  const b = $("#tickBtn"); b.hidden = false;
  b.addEventListener("click", () => tickPause(!TK.paused));
  const t = $("#tick");
  t.addEventListener("mouseenter", () => TK.hover = true);
  t.addEventListener("mouseleave", () => TK.hover = false);
  setInterval(tickStep, 34);
}

/* ============================================================
   HUMP DAY HACK: this week's case, from shared/hdh-schedule.js (titles only, never answers)
   ============================================================ */
function renderHdh() {
  const box = $("#hdh"), SCH = window.HDH_SCHEDULE, TM = window.HDH_TIME;
  if (!box) return;
  const sec = box.closest("section");
  if (!SCH || !TM) { if (sec) sec.hidden = true; return; }
  const now = Date.now(), max = SCH.cases.length, cur = Math.min(TM.current(now), max);
  const live = cur && !TM.isOut(cur + 1, now) ? cur : 0;
  const area = n => (SCH.areas[SCH.cases[n - 1].area] || {}).name || "";
  let rec = null; try { rec = (JSON.parse(localStorage.getItem("hdh:v1") || "null") || {cases: {}}).cases || {}; } catch (e) { rec = {}; }
  if (!rec || typeof rec !== "object") rec = {};
  let h, p, cta, href = "hack/";
  if (!cur) {
    h = T("A new IT case to crack, every Wednesday", "NEW CASE EVERY WEDNESDAY");
    p = `${T("Case #1 drops", "CASE #1 DROPS")} <b>${esc(TM.niceRelease(1))}</b>.`;
    cta = T("How it works", "INFO");
  } else if (live) {
    const r = rec[live] || {};
    const you = r.at ? (r.won ? `<span class="won">${T("You cracked it", "CRACKED!")}</span>` : `<span class="lost">${T("Gone cold this week", "GAME OVER")}</span>`) : "";
    h = `#${live} · ${esc(SCH.cases[live - 1].title)}`;
    p = `<span class="live">${T("Live now", "LIVE")}</span> · ${esc(area(live))}${you ? " · " + you : ""}`;
    cta = r.at ? T("See your result", "RESULT") : T("Crack this week's case", "PLAY");
  } else {
    h = T("Season 1 is a wrap", "SEASON 1 CLEAR!");
    p = T(`All ${max} cases are in the archive, each with a full walkthrough.`, `ALL ${max} CASES IN THE ARCHIVE.`);
    cta = T("Open the archive", "ARCHIVE"); href = "hack/#archive";
  }
  if (sec) sec.hidden = false;
  const html = `<div class="wm">HUMP DAY <i>HACK</i></div><h3>${h}</h3><p>${p}</p>
    <a class="btn pri full" href="${href}">${cta} <span class="arr" aria-hidden="true">›</span></a>`;
  if (box.dataset.was !== html) { box.innerHTML = html; box.dataset.was = html; }
}

/* What's new: the top three lines of data/news.js */
function renderNews() {
  const box = $("#news"), items = (window.WI_NEWS || []).slice(0, 3);
  if (!box) return;
  if (!items.length) { box.hidden = true; return; }
  const safe = h => /^[a-z0-9][a-z0-9/#._-]*$/i.test(h || "") && !/^(javascript|data):/i.test(h);
  box.hidden = false;
  box.innerHTML = `<h2 id="newsH">${T("What's new", "NEW!")}</h2><ul>${items.map(x => {
    const t = esc(x.text || "");
    return `<li><time datetime="${esc(x.date || "")}">${esc(day(x.date))}</time>${safe(x.href) ? `<a href="${esc(x.href)}">${t}</a>` : `<span>${t}</span>`}</li>`;
  }).join("")}</ul>`;
}

/* ============================================================
   WHERE DO YOU SIT? Picking a role lights up the walks for it
   ============================================================ */
function renderTip() {
  const r = ROLES.find(x => x.id === S.role);
  $("#tip").innerHTML = r ? esc(r.tip).replace(/(Ticketwalk|Cloudwalk|Packetwalk|Breachwalk)/g, "<b>$1</b>")
    : esc(T("Pick one and we'll point you at the right walk. Not sure? Start with Ticketwalk.", "PICK A PLAYER TO SEE WHERE TO START."));
  $$("#chips .chip").forEach(c => c.setAttribute("aria-pressed", String(c.dataset.role === S.role)));
  markPick();
}
function markPick() {
  const picked = WALKS.filter(w => S.role && (w.roles || []).includes(S.role)).map(w => w.id);
  $$(".feat[data-id], .tile[data-id]").forEach(c => {
    c.classList.toggle("pick", picked.includes(c.dataset.id));
    c.classList.toggle("mute", picked.length > 0 && !picked.includes(c.dataset.id));
  });
}
function setRole(id) {
  S.role = S.role === id ? null : id; store.set(K.role, S.role);
  renderTip();
  if (S.role && window.innerWidth <= 1099) { const c = $(".feat.pick, .tile.pick"); if (c) c.scrollIntoView({behavior: RM ? "auto" : "smooth", block: "center"}); }
}

/* ============================================================
   CONTROLS: theme menu, about, shortcuts, the menu on smaller screens
   ============================================================ */
function toast(msg) { const d = document.createElement("div"); d.className = "toast"; d.setAttribute("role", "status"); d.textContent = msg; $("#toasts").appendChild(d); setTimeout(() => d.remove(), 2700); }
function closeMenus() {
  if ($("#themeMenu").innerHTML) { $("#themeMenu").innerHTML = ""; $("#themeBtn").setAttribute("aria-expanded", "false"); }
  if ($("#keysBox").innerHTML) { $("#keysBox").innerHTML = ""; $("#keysBtn").setAttribute("aria-expanded", "false"); $("#keysBtn").classList.remove("on"); }
}
function themeMenu() {
  if ($("#themeMenu").innerHTML) return closeMenus();
  closeMenus();
  $("#themeMenu").innerHTML = `<div class="menu" role="menu">${THEMES.map(([k, l, c]) => `<button role="menuitemradio" aria-checked="${S.theme === k}" data-theme-set="${k}"><span class="sw" style="background:${c}"></span>${l}${S.theme === k ? " ✓" : ""}</button>`).join("")}</div>`;
  $("#themeBtn").setAttribute("aria-expanded", "true");
  const on = $('#themeMenu [aria-checked="true"]'); if (on) on.focus();
}
function setTheme(k, quiet) {
  if (!THEMES.some(t => t[0] === k)) return;
  S.theme = k; store.set(K.theme, k); closeMenus(); renderTheme();
  if (k === "pixel" && !quiet) toast("INSERT COIN · PIXEL MODE");
}
function keysPanel() {
  if ($("#keysBox").innerHTML) return closeMenus();
  closeMenus();
  const row = (keys, what) => `<li><span>${keys.map(k => `<kbd>${k}</kbd>`).join("")}</span>${what}</li>`;
  $("#keysBox").innerHTML = `<div class="keys" role="region" aria-labelledby="keysH"><h2 id="keysH">${T("Keyboard shortcuts", "CONTROLS")}</h2>
    <ul>${row(["1", "4"], T("Open a walk (1 to 4, in order)", "PICK A GAME"))}${row(["H"], T("Hump Day Hack", "HUMP DAY HACK"))}${row(["T"], T("Switch theme", "SWITCH THEME"))}${row(["?"], T("Show these shortcuts", "SHOW CONTROLS"))}</ul>
    <button class="sw2" role="switch" aria-checked="${S.keys}" id="keysOn">${T("Single-key shortcuts", "SHORTCUTS")}<span class="tg" aria-hidden="true"></span></button></div>`;
  $("#keysBtn").setAttribute("aria-expanded", "true"); $("#keysBtn").classList.add("on");
  $("#keysOn").focus();
}
function openAbout() {
  closeMenus();
  const list = WALKS.map(w => `<li><b>${esc(walkName(w))}</b>: ${esc(w.tagline)} <span class="small">(${esc(w.count)})</span></li>`).join("");
  $("#modal").innerHTML = `<div class="scrim" data-act="close"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="abT"><div class="mh"><span id="abT">${T("About", "INFO")}</span><button class="iconbtn" data-act="close" aria-label="Close">✕</button></div>
    <div class="about"><img class="ab-logo" src="shared/brand/walkingit-logo-640.webp" alt="Walking IT logo: a magnifying glass looking down a corridor of helpdesk, network, cloud and security kit" width="240" height="240"><div class="ab-by">Made by Dean Baker</div>
      <p>Walking <i class="itr">IT</i> is a family of free, interactive training sites for people starting out in IT. Each one walks you through real-world problems step by step, in plain English, and shows you what a real engineer or analyst would see along the way.</p>
      <ul>${list}</ul>
      <p>Every walk follows the same pattern: plain English first, the technical detail one click away, the real evidence (logs, tickets, command output, admin screens), and a fix or defence you can switch on to see how the story changes. There are three looks: simple dark, simple light and pixel arcade.</p>
      <p class="small">Every company, person, IP address and domain in the scenarios is made up, using documentation IP ranges and example domains. Commands and queries are examples to learn from, not production scripts. Not affiliated with Microsoft, CrowdStrike, MITRE or any other vendor mentioned. © 2026 Dean Baker. All rights reserved.</p>
      <div class="row"><button class="btn pri" data-act="close">${T("Got it", "OK!")}</button></div></div></div></div>`;
  const b = $("#modal .modal .btn.pri"); if (b) b.focus({preventScroll: true});
}
function closeModal() { if (!$("#modal").innerHTML) return; $("#modal").innerHTML = ""; $("#aboutBtn").focus(); }

/* the sidebar becomes a slide-in menu below 1100px wide */
const small = () => window.matchMedia("(max-width:1099px)").matches;
function navOpen() { return $("#side").classList.contains("open"); }
function openNav() {
  const side = $("#side"); side.classList.add("open");
  $("#menuBtn").setAttribute("aria-expanded", "true");
  const sc = document.createElement("div"); sc.className = "navscrim"; sc.id = "navScrim"; sc.addEventListener("click", () => closeNav(true));
  document.body.appendChild(sc);
  const first = side.querySelector("a"); if (first) first.focus();
}
function closeNav(focus) {
  if (!navOpen()) return;
  $("#side").classList.remove("open"); $("#menuBtn").setAttribute("aria-expanded", "false");
  const sc = $("#navScrim"); if (sc) sc.remove();
  if (focus) $("#menuBtn").focus();
}
$("#side").addEventListener("click", e => { if (small() && e.target.closest("a")) closeNav(false); });
window.addEventListener("resize", () => { if (!small()) closeNav(false); });

document.addEventListener("click", e => {
  if (!e.target.closest(".dd")) closeMenus();
  const t = e.target.closest("[data-role],[data-theme-set],[data-act],#keysOn");
  if (!t) return;
  if (t.id === "keysOn") { S.keys = !S.keys; store.set(K.keys, S.keys); t.setAttribute("aria-checked", String(S.keys)); return; }
  if (t.dataset.role) return setRole(t.dataset.role);
  if (t.dataset.themeSet) { setTheme(t.dataset.themeSet); $("#themeBtn").focus(); return; }
  if (t.dataset.act === "close" && (e.target === t || t.tagName === "BUTTON")) return closeModal();
});
$("#themeBtn").onclick = themeMenu;
$("#aboutBtn").onclick = openAbout;
$("#keysBtn").onclick = keysPanel;
$("#menuBtn").onclick = () => navOpen() ? closeNav(true) : openNav();

document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    if ($("#modal").innerHTML) return closeModal();
    if ($("#keysBox").innerHTML) { closeMenus(); $("#keysBtn").focus(); return; }
    if ($("#themeMenu").innerHTML) { closeMenus(); $("#themeBtn").focus(); return; }
    if (navOpen()) return closeNav(true);
    return;
  }
  if ($("#themeMenu").innerHTML && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
    e.preventDefault();
    const items = $$("#themeMenu button"), i = items.indexOf(document.activeElement);
    items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length].focus();
    return;
  }
  if ($("#modal").innerHTML) {
    if (e.key === "Tab") { const f = $$("#modal button"); if (f.length) { const i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); } }
    return;
  }
  if (navOpen() && e.key === "Tab") {  // keep Tab inside the open menu
    const f = $$("#side a"), i = f.indexOf(document.activeElement);
    if (f.length) { e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1) + f.length) % f.length].focus(); }
    return;
  }
  const t = e.target, tg = (t.tagName || "").toUpperCase();
  if (tg === "INPUT" || tg === "TEXTAREA" || tg === "SELECT" || t.isContentEditable || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!S.keys) return;  // single-key shortcuts switched off in the shortcuts panel
  const k = e.key;
  if (/^[1-9]$/.test(k) && WALKS[+k - 1]) { location.href = WALKS[+k - 1].url; return; }
  if (k === "h" || k === "H") { location.href = "hack/"; return; }
  if (k === "t" || k === "T") { const i = THEMES.findIndex(x => x[0] === S.theme); setTheme(THEMES[(i + 1) % THEMES.length][0]); return; }
  if (k === "?") { e.preventDefault(); keysPanel(); }
});

/* ============================================================
   BOOT
   ============================================================ */
setInterval(() => { if (!document.hidden) { renderHdh(); renderShift(); } }, 60000);
window.WALKINGIT = Object.freeze({name: "Walking IT", author: "Dean Baker", copyright: "© 2026 Dean Baker. All rights reserved."});
try { console.log("%cWALKING %cIT%c  by Dean Baker · © 2026", "font:700 14px monospace;color:#6ea8ff", "font:italic 700 14px monospace;color:#ff5a6e", "font:12px monospace;color:#8193b2"); } catch (e) {}
window.__wi = {S, WALKS, ROLES, setTheme, setRole, openAbout, keysPanel, openNav, closeNav, tick: TK};
tickShow();
renderTheme();
tickStart();
})();
