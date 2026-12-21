/* Ticketwalk — engine. Created by Dean Baker. © 2026 Dean Baker. All rights reserved.
   Built on the Breachwalk / Packetwalk engine. Tickets live in data/tickets*.js,
   the ticket lifecycle stages and the glossary in data/glossary.js. */
(function () {
"use strict";
/* ============================================================
   CONSTANTS + STATE
   ============================================================ */
const ATT = window.TICKETS || [];
/* failover: if the scenario files didn't arrive (offline, blocked, half-deployed), say so with a Refresh
   button instead of leaving a blank screen */
if (!ATT.length) {
  const d = document.createElement("div");
  d.setAttribute("role", "alert");
  d.style.cssText = "position:fixed;inset:auto 16px 16px;margin:0 auto;max-width:440px;z-index:999;padding:18px 20px;border-radius:14px;" +
    "background:var(--panel,#111a30);color:var(--text,#d9e4f5);border:1px solid var(--line,#2e3f66);font:500 15px/1.5 'IBM Plex Sans',system-ui,sans-serif;box-shadow:0 20px 50px rgba(0,0,0,.5)";
  d.innerHTML = "<b style='display:block;font-size:17px;margin-bottom:4px'>This walk didn't load properly.</b>" +
    "Check your connection, then try again.<br><button type='button' style='margin-top:12px;font:inherit;font-weight:600;padding:9px 16px;border-radius:9px;border:0;background:#6ea8ff;color:#061226;cursor:pointer'>Refresh</button>";
  d.querySelector("button").addEventListener("click", () => location.reload());
  document.body.appendChild(d);
  return;
}
const PKT = window.PACKETS || {};
const JR = window.JOURNEY || [];
/* one bad glossary pattern shouldn't take the whole walk down: skip it instead */
const GLOSS = (window.GLOSSARY || []).flatMap(g => { try { return [[g[0], new RegExp(g[1], "i"), g[2]]]; } catch (e) { return []; } });
const PH = JR.map(j => j.name);
const CATS = [["all", "All"], ["accounts", "Accounts"], ["security", "Security"], ["mail", "Mail"], ["printing", "Printing"]];
const SPEEDS = [0.5, 1, 1.5, 2];
const THEMES = [["dark", "Dark", "#0a1020"], ["light", "Light", "#eef2f8"]];  // pixel arcade retired in December 2026 (an old pixel save shows dark)
const RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
const FRAMED = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const SVGNS = "http://www.w3.org/2000/svg";
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const store = {
  /* a saved value is only used if it's the same kind of thing as the default (number, text, list, object…),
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
const K = {theme: "ticketwalk:theme", prog: "ticketwalk:progress:v1", defs: "ticketwalk:fixes:v1", xp: "ticketwalk:xp", view: "ticketwalk:view", speed: "ticketwalk:speed", last: "ticketwalk:last", ana: "ticketwalk:diagnose", tech: "ticketwalk:tech", cmd: "ticketwalk:cmdtab"};
/* Prepare each scenario: node lookup, packet evidence, and the two runs (broken and fixed) */
ATT.forEach(a => {
  a.nodeMap = {}; a.nodes.forEach(n => a.nodeMap[n.id] = n);
  const fillEv = e => { if (e && e.pkt && PKT[e.pkt]) Object.assign(e, PKT[e.pkt]); return e; };
  a.steps.forEach(s => (s.evidence || []).forEach(fillEv));
  a.fixes.forEach(f => fillEv(f.ev));
  a.broken = a.steps;
  a.fixedSteps = (a.fixed || []).map(s => {
    if (typeof s === "number") return a.broken[s];
    if (s.use !== undefined) { const o = a.broken[s.use]; return Object.assign({}, o, {evidence: (o.evidence || []).map((e, k) => Object.assign({}, e, s.times && s.times[k] ? {t: s.times[k]} : {}))}); }
    (s.evidence || []).forEach(fillEv); return s;
  });
});

const S = {
  theme: store.get("walkingit:theme", store.get(K.theme, "dark")),  // one theme across Walking IT (falls back to this walk's old setting) view: store.get(K.view, "net"), speed: store.get(K.speed, 1),
  cat: "all", A: null, step: -1, msgI: 0, phase: "overview", playing: false, token: 0, busy: false,
  evRows: [], seqRows: [], comp: new Set(), insp: -1, timers: [],
  defs: store.get(K.defs, {}), prog: store.get(K.prog, {}), xp: store.get(K.xp, 0), hudXp: store.get(K.xp, 0), vb: null, camTok: 0,
  mode: "explore", kase: null, lastExplore: null, curHash: "", ctab: store.get(K.cmd, "win"), copen: false, techOpen: store.get(K.tech, false)
};
if (!THEMES.some(t => t[0] === S.theme)) S.theme = "dark";
if (!SPEEDS.includes(S.speed)) S.speed = 1;
if (S.view !== "net" && S.view !== "seq") S.view = "net";
if (!Number.isFinite(S.xp) || S.xp < 0) S.xp = S.hudXp = 0;
const later = (fn, ms) => { const id = setTimeout(fn, ms); S.timers.push(id); return id; };
const dur = ms => RM ? 0 : ms / S.speed;
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const catName = a => (CATS.find(c => c[0] === a.cat) || ["", a.cat])[1];

/* ============================================================
   ICONS — isometric line art
   ============================================================ */
const P = (X, Y, Z) => [(X - Y) * 0.866, (X + Y) * 0.5 - Z];
const pts = a => a.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
function box(w, d, h, ox, oy, oz, extra) {
  ox = ox || 0; oy = oy || 0; oz = oz || 0;
  const o = (X, Y, Z) => P(X + ox, Y + oy, Z + oz);
  return `<polygon class="f-r" points="${pts([o(w, 0, 0), o(w, d, 0), o(w, d, h), o(w, 0, h)])}"/>` +
         `<polygon class="f-l" points="${pts([o(0, d, 0), o(w, d, 0), o(w, d, h), o(0, d, h)])}"/>` +
         `<polygon class="f-top" points="${pts([o(0, 0, h), o(w, 0, h), o(w, d, h), o(0, d, h)])}"/>` + (extra || "");
}
/* ---- isometric icons: shaded faces (gradients in buildStage's <defs>), hardware detail, glow ---- */
const q = (a, cls) => `<polygon class="${cls}" points="${pts(a)}"/>`;
const pathOf = quads => quads.map(a => "M" + a.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join("L") + "Z").join("");
function shadowFor(kind) {
  const r = {user: [22, 8], agent: [22, 8], caller: [22, 8], switch: [46, 15], printer: [36, 13], fw: [40, 12], laptop: [40, 13], attacker: [40, 13], router: [36, 12], vpn: [36, 12], ap: [32, 11], cloud: [44, 12], idp: [44, 12], db: [30, 11], mail: [30, 11], phone: [16, 6], usb: [16, 7]}[kind] || [30, 11];
  return `<ellipse class="cshadow" cx="0" cy="3" rx="${r[0]}" ry="${r[1]}"/>`;
}
function isoIcon(kind) {
  let s = shadowFor(kind);
  switch (kind) {
    case "server": case "web": case "dns": case "dc": case "build": {
      const h = kind === "dc" ? 72 : kind === "dns" ? 50 : 60, w = 30, d = 30, ox = -15, oy = -15;
      const o = (X, Y, Z) => P(X + ox, Y + oy, Z);
      s += box(w, d, h, ox, oy, 0);
      // drive bays on the right face, each with a status LED
      const bays = [], leds = [];
      for (let z = h - 10; z > 8; z -= 12) {
        bays.push([o(w, 4, z - 4), o(w, d - 9, z - 4), o(w, d - 9, z + 3), o(w, 4, z + 3)]);
        leds.push(o(w, d - 5, z - .5));
      }
      s += `<path class="bay" d="${pathOf(bays)}"/>`;
      leds.forEach((p, i) => s += `<circle class="led" style="animation-delay:-${(i * .37 + kind.length * .11).toFixed(2)}s" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="1.7"/>`);
      // vent slits on the left face
      const vents = [];
      for (let z = h - 9; z > 8; z -= 5) vents.push([o(6, d, z), o(w - 6, d, z)]);
      s += `<path class="vent" d="${vents.map(v => `M${v[0][0].toFixed(1)},${v[0][1].toFixed(1)}L${v[1][0].toFixed(1)},${v[1][1].toFixed(1)}`).join("")}"/>`;
      s += `<polyline class="rim" points="${pts([o(0, d, h), o(0, 0, h), o(w, 0, h)])}"/><polyline class="edge" points="${pts([o(0, d, h), o(w, d, h), o(w, 0, h)])}"/><line class="edge" x1="${o(w, d, h)[0].toFixed(1)}" y1="${o(w, d, h)[1].toFixed(1)}" x2="${o(w, d, 0)[0].toFixed(1)}" y2="${o(w, d, 0)[1].toFixed(1)}"/>`;
      const top = P(0, 0, h);
      if (kind === "web") s += `<g class="emb" transform="translate(${top[0]},${top[1] - 2})"><ellipse class="glyph" rx="9" ry="4.5"/><ellipse class="glyph" rx="3.5" ry="4.5"/><line class="glyph" x1="-9" y1="0" x2="9" y2="0"/></g>`;
      if (kind === "dc") s += `<path class="glyph emb crown" d="M${top[0] - 8},${top[1]} l3,-7 3,4 2,-6 2,6 3,-4 3,7z"/>`;
      if (kind === "dns") s += `<text class="emb" x="${top[0]}" y="${top[1] + 3}" text-anchor="middle" style="font:700 8px var(--mono);fill:var(--node)">DNS</text>`;
      if (kind === "build") s += `<g class="emb" transform="translate(${top[0]},${top[1]})"><circle class="glyph" r="5"/><circle class="glyph" r="1.5"/><path class="glyph" d="M0,-7v2M0,5v2M-7,0h2M5,0h2"/></g>`;
      return s;
    }
    case "db": {
      const rx = 24, ry = 12, h = 46;
      s += `<path class="cyl" d="M${-rx},${-h} L${-rx},0 A${rx},${ry} 0 0 0 ${rx},0 L${rx},${-h}"/>`;
      s += `<path class="band" d="M${-rx},${-h + 16} A${rx},${ry} 0 0 0 ${rx},${-h + 16}"/><path class="band" d="M${-rx},${-h + 31} A${rx},${ry} 0 0 0 ${rx},${-h + 31}"/>`;
      s += `<path class="cyledge" d="M${-rx},${-h} L${-rx},0 A${rx},${ry} 0 0 0 ${rx},0 L${rx},${-h}"/>`;
      s += `<ellipse class="f-top" cx="0" cy="${-h}" rx="${rx}" ry="${ry}"/><ellipse class="rimring" cx="0" cy="${-h}" rx="${rx - 5}" ry="${ry - 2.5}"/>`;
      [[-h + 23, -.2], [-h + 38, -.9]].forEach(([y, dl], i) => s += `<circle class="led" style="animation-delay:${dl}s" cx="${10 - i}" cy="${y + 9}" r="1.7"/>`);
      return s;
    }
    case "laptop": case "attacker": {
      const w = 46, d = 32, ox = -23, oy = -16;
      const o = (X, Y, Z) => P(X + ox, Y + oy, Z);
      s += box(w, d, 3, ox, oy, 0);
      // keyboard and trackpad on the base
      const keys = [];
      for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { const x = 4.5 + i * 4.2, y = 4 + j * 4; keys.push([o(x, y, 3), o(x + 3.2, y, 3), o(x + 3.2, y + 3, 3), o(x, y + 3, 3)]); }
      s += `<path class="keys" d="${pathOf(keys)}"/>`;
      s += q([o(17, 21.5, 3), o(29, 21.5, 3), o(29, 29, 3), o(17, 29, 3)], "pad");
      // lid with a glowing screen
      s += q([o(0, 0, 3), o(w, 0, 3), o(w, -9, 36), o(0, -9, 36)], "f-s lid");
      s += q([o(3, -.6, 7), o(w - 3, -.6, 7), o(w - 3, -8.2, 33), o(3, -8.2, 33)], "screen");
      const line = (x0, x1, z) => `M${o(x0, -.6 - (z - 7) * .29, z)[0].toFixed(1)},${o(x0, -.6 - (z - 7) * .29, z)[1].toFixed(1)}L${o(x1, -.6 - (z - 7) * .29, z)[0].toFixed(1)},${o(x1, -.6 - (z - 7) * .29, z)[1].toFixed(1)}`;
      s += `<path class="code" d="${[line(7, 30, 28), line(7, 22, 24), line(11, 36, 20), line(11, 27, 16), line(7, 18, 12)].join("")}"/>`;
      s += q([o(3, -.6, 7), o(14, -.6, 7), o(30, -8.2, 33), o(19, -8.2, 33)], "sheen");
      s += `<polyline class="rim" points="${pts([o(0, -9, 36), o(w, -9, 36)])}"/>`;
      if (kind === "attacker") { const t = o(w / 2, -9, 36); s += `<g class="warn"><path class="glyph" d="M${t[0] - 7},${t[1] - 6} l7,-12 7,12z"/><line class="glyph" x1="${t[0]}" y1="${t[1] - 14}" x2="${t[0]}" y2="${t[1] - 10}"/><circle class="wdot" cx="${t[0]}" cy="${t[1] - 8}" r=".9"/></g>`; }
      return s;
    }
    case "phone": {
      const ox = -8, oy = -3;
      const o = (X, Y, Z) => P(X + ox, Y + oy, Z);
      s += box(16, 6, 34, ox, oy, 0);
      s += q([o(2, 6, 5), o(14, 6, 5), o(14, 6, 30), o(2, 6, 30)], "screen");
      s += q([o(2, 6, 5), o(6, 6, 5), o(12, 6, 30), o(8, 6, 30)], "sheen");
      const c = o(8, 6, 2.6); s += `<circle class="led" cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="1.1"/>`;
      return s;
    }
    case "router": case "vpn": {
      const w = 46, d = 30, ox = -23, oy = -15;
      const o = (X, Y, Z) => P(X + ox, Y + oy, Z);
      s += box(w, d, 12, ox, oy, 0);
      const a1 = [P(8 + ox, 4 + oy, 12), P(8 + ox, 4 + oy, 34)], a2 = [P(38 + ox, 4 + oy, 12), P(38 + ox, 4 + oy, 30)];
      s += `<path class="ant" d="M${a1[0][0]},${a1[0][1]}L${a1[1][0]},${a1[1][1]}M${a2[0][0]},${a2[0][1]}L${a2[1][0]},${a2[1][1]}"/>`;
      s += `<circle class="tip" cx="${a1[1][0].toFixed(1)}" cy="${a1[1][1].toFixed(1)}" r="1.8"/><circle class="tip" cx="${a2[1][0].toFixed(1)}" cy="${a2[1][1].toFixed(1)}" r="1.8"/>`;
      // port strip on the front-left face
      s += q([o(5, d, 3), o(w - 5, d, 3), o(w - 5, d, 9), o(5, d, 9)], "bay");
      for (let i = 0; i < 5; i++) { const p = o(9 + i * 7, d, 6); s += `<circle class="led" style="animation-delay:-${(i * .29).toFixed(2)}s" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="1.6"/>`; }
      s += `<polyline class="rim" points="${pts([o(0, d, 12), o(0, 0, 12), o(w, 0, 12)])}"/>`;
      if (kind === "vpn") { const t = P(0, 0, 14); s += `<g class="emb" transform="translate(${t[0]},${t[1] - 12})"><rect class="f-s" x="-6" y="-2" width="12" height="9" rx="1.5"/><path class="glyph" d="M-3.5,-2 v-3 a3.5,3.5 0 0 1 7,0 v3"/><circle class="wdot" cx="0" cy="2.4" r="1.3"/></g>`; }
      return s;
    }
    case "ap": {
      s += box(40, 26, 10, -20, -13, 0);
      const t = P(0, 0, 12);
      s += `<g class="emb waves" transform="translate(${t[0]},${t[1] - 8})"><path class="glyph w3" d="M-14,-8 a20,20 0 0 1 28,0"/><path class="glyph w2" d="M-8,-2 a11,11 0 0 1 16,0"/><circle class="tip" cx="0" cy="4" r="2.4"/></g>`;
      const p = P(-20 + 20, -13 + 26, 5); s += `<circle class="led" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="1.6"/>`;
      return s;
    }
    case "usb": {
      s += box(16, 30, 8, -8, -12, 0) + `<g class="metal">${box(10, 9, 5, -5, -21, 1.5)}</g>`;
      const p = P(0, 16, 4); s += `<circle class="led" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="1.4"/>`;
      return s;
    }
    case "switch": {
      const w = 66, d = 26, ox = -33, oy = -13;
      const o = (X, Y, Z) => P(X + ox, Y + oy, Z);
      s += box(w, d, 9, ox, oy, 0);
      const ports = [];
      for (let i = 0; i < 8; i++) { const x = 5 + i * 7.5; ports.push([o(x, d, 2), o(x + 5, d, 2), o(x + 5, d, 6.5), o(x, d, 6.5)]); }
      s += `<path class="bay" d="${pathOf(ports)}"/>`;
      for (let i = 0; i < 8; i++) { const p = o(7.5 + i * 7.5, d, 7.6); s += `<circle class="led sm" style="animation-delay:-${(i * .21).toFixed(2)}s" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="1"/>`; }
      s += `<polyline class="rim" points="${pts([o(0, d, 9), o(0, 0, 9), o(w, 0, 9)])}"/>`;
      return s;
    }
    case "printer": {
      const w = 44, d = 32, ox = -22, oy = -16;
      const o = (X, Y, Z) => P(X + ox, Y + oy, Z);
      s += box(w, d, 22, ox, oy, 0);
      // paper feeding out of the top, output slot and status LED on the front
      s += q([o(9, 5, 22), o(w - 9, 5, 22), o(w - 9, 5, 36), o(9, 5, 36)], "paper");
      s += `<path class="code" d="M${o(13, 5, 32)[0].toFixed(1)},${o(13, 5, 32)[1].toFixed(1)}L${o(29, 5, 32)[0].toFixed(1)},${o(29, 5, 32)[1].toFixed(1)}M${o(13, 5, 28.5)[0].toFixed(1)},${o(13, 5, 28.5)[1].toFixed(1)}L${o(24, 5, 28.5)[0].toFixed(1)},${o(24, 5, 28.5)[1].toFixed(1)}"/>`;
      s += q([o(8, d, 7), o(w - 8, d, 7), o(w - 8, d, 13), o(8, d, 13)], "bay");
      s += `<polyline class="rim" points="${pts([o(0, d, 22), o(0, 0, 22), o(w, 0, 22)])}"/>`;
      const l = o(w - 5, d, 18); s += `<circle class="led" cx="${l[0].toFixed(1)}" cy="${l[1].toFixed(1)}" r="1.6"/>`;
      return s;
    }
    case "fw": {
      const w = 52, d = 18, h = 36, ox = -26, oy = -9;
      const o = (X, Y, Z) => P(X + ox, Y + oy, Z);
      s += box(w, d, h, ox, oy, 0);
      // brick courses on the front face
      let mortar = "";
      for (let z = 9; z < h; z += 9) mortar += `M${o(0, d, z)[0].toFixed(1)},${o(0, d, z)[1].toFixed(1)}L${o(w, d, z)[0].toFixed(1)},${o(w, d, z)[1].toFixed(1)}`;
      for (let r = 0; r < 4; r++) { const zb = r * 9; for (let x = r % 2 ? 7 : 13; x < w; x += 13) mortar += `M${o(x, d, zb)[0].toFixed(1)},${o(x, d, zb)[1].toFixed(1)}L${o(x, d, zb + 9)[0].toFixed(1)},${o(x, d, zb + 9)[1].toFixed(1)}`; }
      s += `<path class="mortar" d="${mortar}"/>`;
      s += `<polyline class="rim" points="${pts([o(0, d, h), o(0, 0, h), o(w, 0, h)])}"/>`;
      const t = P(0, 0, h); s += `<g class="emb" transform="translate(${t[0]},${t[1] - 1})"><path class="glyph flame" d="M0,-8 c4,4 5,7 2,10 c1,-3 -2,-4 -2,-6 c-2,3 -5,4 -3,7 c-4,-3 -2,-8 3,-11z"/></g>`;
      return s;
    }
    case "user": case "agent": case "caller": {
      // a person: shaded shoulders and head, with a lanyard (user), a headset (agent) or a warning sign (caller)
      s += `<path class="f-l body" d="M-17,0 L-17,-20 Q-17,-33 0,-34 Q17,-33 17,-20 L17,0 Z"/>`;
      s += `<path class="f-r body" d="M0,-34 Q17,-33 17,-20 L17,0 L0,0 Z"/>`;
      s += `<path class="rim" d="M-14,-24 Q-12,-31 -2,-32.5"/>`;
      s += `<ellipse class="f-top head" cx="0" cy="-46" rx="10" ry="10.5"/><path class="cloudhl" d="M-7,-51 a8,8 0 0 1 7,-4.5"/>`;
      if (kind === "user") s += `<path class="glyph" d="M-6,-33 L0,-21 L6,-33"/><rect class="tag" x="-3.5" y="-21" width="7" height="9" rx="1.5"/>`;
      if (kind === "agent") s += `<path class="glyph" d="M-11.5,-47 a11.5,12 0 0 1 23,0"/><rect class="hsp" x="-14.5" y="-51" width="5" height="10" rx="2"/><rect class="hsp" x="9.5" y="-51" width="5" height="10" rx="2"/><path class="glyph" d="M12,-41 q0,8 -9,8.5"/><circle class="tip" cx="-2" cy="-32.5" r="1.8"/>`;
      if (kind === "caller") s += `<rect class="hsp" x="8" y="-54" width="6" height="13" rx="2"/><g class="warn"><path class="glyph" d="M-7,-62 l7,-12 7,12z"/><line class="glyph" x1="0" y1="-70" x2="0" y2="-66"/><circle class="wdot" cx="0" cy="-64" r=".9"/></g>`;
      return `<g transform="scale(1.2)">${s}</g>`;
    }
    case "mail": {
      const w = 36, d = 28, ox = -18, oy = -14;
      const o = (X, Y, Z) => P(X + ox, Y + oy, Z);
      s += box(w, d, 40, ox, oy, 0);
      s += q([o(5, d, 10), o(w - 5, d, 10), o(w - 5, d, 30), o(5, d, 30)], "screen");
      s += `<polyline class="glyph" points="${pts([o(5, d, 30), o(w / 2, d, 20), o(w - 5, d, 30)])}"/>`;
      s += `<polyline class="rim" points="${pts([o(0, d, 40), o(0, 0, 40), o(w, 0, 40)])}"/>`;
      const p = o(w - 4, d, 35); s += `<circle class="led" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="1.6"/>`;
      return s;
    }
    case "cloud": case "idp": {
      const d = "M-38,-6 a14,14 0 0 1 4,-27 a19,19 0 0 1 34,-10 a16,16 0 0 1 30,8 a13,13 0 0 1 8,29 z";
      s += `<path class="cloudback" transform="translate(4,5)" d="${d}"/><path class="cloud" d="${d}"/><path class="cloudhl" d="M-31,-22 a19,19 0 0 1 31,-17"/>`;
      if (kind === "idp") s += `<g class="emb" transform="translate(-2,-22)"><circle class="glyph" cx="-7" cy="0" r="5"/><path class="glyph" d="M-2,0 h14 m-4,0 v4 m-4,-4 v3"/></g>`;
      else s += `<g class="emb" transform="translate(0,-21)"><circle class="glyph" r="9"/><ellipse class="glyph" rx="3.6" ry="9"/><line class="glyph" x1="-9" y1="0" x2="9" y2="0"/></g>`;
      return s;
    }
  }
  return s + box(30, 30, 30, -15, -15, 0);
}
/* Shared <defs> for the shaded icons: one gradient set per colour family (b = normal, r = hostile/compromised) */
function stageDefs() {
  const fam = (k, c) => `
    <linearGradient id="g-top-${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:${c};stop-opacity:.62"/><stop offset="1" style="stop-color:${c};stop-opacity:.34"/></linearGradient>
    <linearGradient id="g-l-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${c};stop-opacity:.4"/><stop offset="1" style="stop-color:${c};stop-opacity:.12"/></linearGradient>
    <linearGradient id="g-r-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${c};stop-opacity:.24"/><stop offset="1" style="stop-color:${c};stop-opacity:.05"/></linearGradient>
    <linearGradient id="g-scr-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${c};stop-opacity:.85"/><stop offset="1" style="stop-color:${c};stop-opacity:.35"/></linearGradient>
    <linearGradient id="g-cyl-${k}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" style="stop-color:${c};stop-opacity:.16"/><stop offset=".38" style="stop-color:${c};stop-opacity:.46"/><stop offset=".62" style="stop-color:${c};stop-opacity:.3"/><stop offset="1" style="stop-color:${c};stop-opacity:.08"/></linearGradient>
    <linearGradient id="g-cloud-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${c};stop-opacity:.6"/><stop offset="1" style="stop-color:${c};stop-opacity:.18"/></linearGradient>
    <radialGradient id="g-halo-${k}"><stop offset="0" style="stop-color:${c};stop-opacity:.5"/><stop offset=".55" style="stop-color:${c};stop-opacity:.16"/><stop offset="1" style="stop-color:${c};stop-opacity:0"/></radialGradient>`;
  return `<defs>${fam("b", "var(--node)")}${fam("r", "var(--red)")}
    <linearGradient id="g-sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7dffc4"/><stop offset="1" stop-color="#16a86b"/></linearGradient>
    <linearGradient id="g-lost" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8c9a"/><stop offset="1" stop-color="#d9324a"/></linearGradient>
    <linearGradient id="g-sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <radialGradient id="g-shadow"><stop offset="0" style="stop-color:var(--shadowC)" stop-opacity=".55"/><stop offset=".6" style="stop-color:var(--shadowC)" stop-opacity=".18"/><stop offset="1" style="stop-color:var(--shadowC)" stop-opacity="0"/></radialGradient>
    ${[["bad", "var(--red)"], ["normal", "var(--node)"], ["data", "var(--amber)"], ["fix", "var(--green)"]].map(([k, c]) => `<radialGradient id="g-pkt-${k}"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".22" style="stop-color:${c}" stop-opacity=".85"/><stop offset=".5" style="stop-color:${c}" stop-opacity=".28"/><stop offset="1" style="stop-color:${c}" stop-opacity="0"/></radialGradient>`).join("")}
  </defs>`;
}
/* Highest point of each icon above the node's base, so badges and callouts sit just above it */
const ISO_TOP = {user: -70, agent: -71, caller: -91, server: -75, web: -75, dns: -65, dc: -87, build: -75, db: -58, laptop: -60, attacker: -67, phone: -40, router: -47, vpn: -47, ap: -34, usb: -20, switch: -32, mail: -56, cloud: -52, idp: -52, printer: -48, fw: -53};
function iconTop(n) {
  return ISO_TOP[n.kind] || -60;
}
function icon(n) {
  return isoIcon(n.kind);
}


/* ============================================================
   HELPERS
   ============================================================ */
function el(tag, attrs, html) { const e = document.createElementNS(SVGNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (html) e.innerHTML = html; return e; }
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function tween(ms, step, done, tok) {
  if (ms <= 0) { step(1, 0); done && done(); return; }
  const t0 = performance.now();
  const f = now => { if (tok !== undefined && tok !== S.token) return; const t = Math.min(1, (now - t0) / ms); step(t, now); if (t < 1) requestAnimationFrame(f); else done && done(); };
  requestAnimationFrame(f);
}
function toast(msg) { const d = document.createElement("div"); d.className = "toast"; d.textContent = msg; $("#toasts").appendChild(d); setTimeout(() => d.remove(), 2700); }
function award(n, why, at) {
  S.xp += n; store.set(K.xp, S.xp); renderHud();
}
function prog(a) {
  const p = S.prog[a.id];
  if (p && typeof p === "object" && !Array.isArray(p)) { if (!p.blocks || typeof p.blocks !== "object") p.blocks = {}; return p; }
  return (S.prog[a.id] = {max: 0, done: false, solved: false, blocks: {}});
}
function saveProg() { store.set(K.prog, S.prog); }
const defsOn = a => a.fixes.filter(d => S.defs[a.id] && S.defs[a.id][d.id]);
const fixOn = a => defsOn(a).find(d => d.kind === "fix") || null;
const isFixed = a => !!fixOn(a);
/* notes shown at step i: the fix (in the fixed run) or any red herrings tried (in the broken run) */
const notesAt = (a, i) => { const fx = fixOn(a); return fx ? (fx.at === i + 1 ? [fx] : []) : defsOn(a).filter(d => d.kind === "herring" && d.at === i + 1); };
function applyRun(a) { a.steps = isFixed(a) ? a.fixedSteps : a.broken; }
const nodePos = id => { const n = S.A && S.A.nodeMap[id]; return n ? [n.x, n.y + iconTop(n)] : null; };
const copyText = (txt, ok) => { try { navigator.clipboard.writeText(txt).then(() => toast(ok || "Copied"), () => toast("Copying isn't available here")); } catch (e) { toast("Copying isn't available here"); } };

/* ---- fun: particles, floating text, flashes, attacker moods ---- */
function burst(x, y, n, cols, spread) {
  if (RM || !G.fx) return;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * 2 * i / n + Math.random() * .7, d = spread * (.45 + Math.random() * .75);
    const s = (2 + Math.random() * 2.5);
    const p = el("circle", {cx: x, cy: y, r: s.toFixed(1)});
    p.setAttribute("class", "part"); p.style.fill = cols[i % cols.length];
    p.style.setProperty("--dx", (Math.cos(a) * d).toFixed(1) + "px"); p.style.setProperty("--dy", (Math.sin(a) * d).toFixed(1) + "px");
    p.style.animationDuration = (650 + Math.random() * 450) + "ms";
    G.fx.appendChild(p); setTimeout(() => p.remove(), 1200);
  }
}
function confetti() {
  if (RM || !G.fx || !S.vb) return;
  const [vx, vy, vw, vh] = S.vb, cols = ["#7dff3a", "#29e7ff", "#ffe14a", "#ff3ea5", "#ffffff"], n = 34;
  for (let i = 0; i < n; i++) {
    const x = vx + Math.random() * vw, y = vy + Math.random() * vh * .25, s = 5;
    const p = el("rect", {x: x.toFixed(1), y: y.toFixed(1), width: s, height: (s * 1.8), rx: 1});
    p.setAttribute("class", "conf"); p.style.fill = cols[i % cols.length];
    p.style.setProperty("--dx", ((Math.random() - .5) * 120).toFixed(1) + "px"); p.style.setProperty("--dy", (vh * (.55 + Math.random() * .4)).toFixed(1) + "px");
    p.style.setProperty("--r", ((Math.random() - .5) * 720).toFixed(0) + "deg"); p.style.setProperty("--t", (1.3 + Math.random() * 1.1).toFixed(2) + "s");
    p.style.animationDelay = (Math.random() * .4).toFixed(2) + "s";
    G.fx.appendChild(p); setTimeout(() => p.remove(), 3000);
  }
}
function flash() {
  if (RM) return;
  const f = document.createElement("div"); f.className = "flash"; $("#canvas").appendChild(f); setTimeout(() => f.remove(), 1200);
  const c = $("#canvas"); c.classList.remove("shake"); void c.offsetWidth; c.classList.add("shake");
}
let moodTimer = null;
function setMood(mood, ms) {
  clearTimeout(moodTimer);
  document.querySelectorAll("#net .node.atk").forEach(g => { g.classList.remove("happy", "dizzy"); if (mood) g.classList.add(mood); });
  if (mood && ms) moodTimer = setTimeout(() => setMood(null), ms);
}

/* ============================================================
   RENDER: top bar, sidebar, journey tiles, hud
   ============================================================ */
function renderTheme() {
  document.body.setAttribute("data-theme", S.theme);
  $("#sideTitle").textContent = "Tickets";
  $("#evTitle").textContent = "Evidence";
  $("#defLbl").textContent = "Fixes";
  $("#anaLbl").textContent = S.mode === "analyst" ? "Exit diagnose" : "Diagnose";
  $("#anaBtn").classList.toggle("on", S.mode === "analyst");
  renderHud();
}
let hudRaf = 0;
function renderHud() {
  const a = S.A, n = a ? a.steps.length : 0;
  const done = ATT.filter(x => S.prog[x.id] && S.prog[x.id].solved).length;
  const stage = S.mode === "analyst" && S.kase ? `CASE <b>#${String(S.kase.n).padStart(3, "0")}</b>` : `STAGE <b>${a && S.step >= 0 ? Math.min(S.step + 1, n) : 0}/${n}</b>`;
  $("#hud").innerHTML = `<span>SCORE <b id="hudScore">${String(Math.round(S.hudXp)).padStart(6, "0")}</b></span><span>${stage}</span><span>RESOLVED <b>${done}/${ATT.length}</b></span>`;
  if (S.hudXp !== S.xp) {
    cancelAnimationFrame(hudRaf);
    const from = S.hudXp, to = S.xp, t0 = performance.now(), ms = RM ? 0 : 700;
    const f = now => { const t = ms ? Math.min(1, (now - t0) / ms) : 1; S.hudXp = from + (to - from) * t; const b = document.getElementById("hudScore"); if (b) { b.textContent = String(Math.round(S.hudXp)).padStart(6, "0"); b.classList.add("bump"); } if (t < 1) hudRaf = requestAnimationFrame(f); else if (b) setTimeout(() => b.classList.remove("bump"), 200); };
    hudRaf = requestAnimationFrame(f);
  }
}
function renderTiles() {
  const a = S.A, seen = new Set();
  let cur = 0, bad = 0;
  if (S.mode === "analyst") {
    $("#tiles").innerHTML = PH.map((p, i) => `<div class="tile" title="${i + 1}. ${esc(p)}">?</div>`).join("");
    $("#kcName").textContent = "Unknown";
    return;
  }
  if (a && S.phase !== "overview") {
    const last = S.phase === "done" ? a.steps.length - 1 : S.step;
    for (let i = 0; i <= Math.min(last, a.steps.length - 1); i++) seen.add(a.steps[i].ph);
    if (S.phase !== "done") cur = a.steps[S.step].ph;
    else if (!isFixed(a)) bad = a.stage;
  }
  $("#tiles").innerHTML = PH.map((p, i) => `<div class="tile ${bad === i + 1 ? "bad" : cur === i + 1 ? "on" : seen.has(i + 1) ? "seen" : ""}" title="${i + 1}. ${esc(p)} · ${esc(JR[i].tech)}">${i + 1}</div>`).join("");
  $("#kcName").textContent = cur ? PH[cur - 1] : S.phase === "done" ? (bad ? "Went wrong at: " + PH[bad - 1] : "Resolved") : "—";
}
function renderSide() {
  const counts = {}; ATT.forEach(a => counts[a.cat] = (counts[a.cat] || 0) + 1);
  $("#ctabs").innerHTML = CATS.filter(([k]) => k === "all" || counts[k]).map(([k, l]) => `<button class="ctab ${S.cat === k ? "on" : ""}" data-cat="${k}">${l}<b>${k === "all" ? ATT.length : counts[k] || 0}</b></button>`).join("");
  const list = ATT.filter(a => S.cat === "all" || a.cat === S.cat);
  const explore = S.mode === "explore";
  const anim = explore && S.A && S.sideAnim !== S.A.id; if (explore && S.A) S.sideAnim = S.A.id;
  $("#alist").innerHTML = list.map(a => {
    const p = S.prog[a.id], sel = explore && S.A && S.A.id === a.id;
    const dot = p && p.solved ? "done" : p && p.max > 0 ? "part" : "";
    let steps = "";
    if (sel) {
      const broken = !isFixed(a), lastI = a.steps.length - 1;
      steps = `<ul class="steps${anim ? " anim" : ""}">${a.steps.map((s, i) => {
        let cls = "";
        if (S.phase === "done") cls = broken && i === lastI ? "fail" : "done";
        else if (S.phase === "step") cls = i < S.step ? "done" : i === S.step ? "cur" : "";
        const n = cls === "done" ? "✓" : cls === "fail" ? "✕" : i + 1;
        if (cls === "done" && S.phase === "step" && i === S.step - 1) cls += " just";
        return `<li class="${cls}" data-step="${i}"><span class="n">${n}</span><span><span class="t">${esc(s.title)}</span><span class="s">${esc(s.sub)}</span></span></li>`;
      }).join("")}</ul>`;
    }
    return `<div class="aitem ${sel ? "sel" : ""}"><button class="ahead" data-a="${a.id}"><span class="dot ${dot}"></span><span><span class="nm">${esc(a.name)}</span><span class="sb">${esc(a.sub)}</span></span><span class="chev">›</span></button>${steps}</div>`;
  }).join("");
}

/* ============================================================
   STAGE: network view
   ============================================================ */
const svg = $("#net");
let G = {};
function buildStage() {
  const a = S.A;
  svg.innerHTML = stageDefs();
  G.links = el("g", {}); G.trails = el("g", {}); G.nodes = el("g", {}); G.fx = el("g", {}); G.call = el("g", {});
  [G.links, G.trails, G.nodes, G.fx, G.call].forEach(g => svg.appendChild(g));
  a.links.forEach(([x, y]) => {
    const A1 = a.nodeMap[x], B1 = a.nodeMap[y];
    const at = {x1: A1.x, y1: A1.y - 22, x2: B1.x, y2: B1.y - 22};
    G.links.appendChild(el("line", Object.assign({class: "linkglow", "data-l": x + "|" + y}, at)));
    G.links.appendChild(el("line", Object.assign({class: "link", "data-l": x + "|" + y}, at)));
  });
  a.nodes.forEach((n, i) => {
    const hostile = n.kind === "attacker" || n.kind === "caller" || n.hostile;
    const g = el("g", {class: "node" + (hostile ? " hostile" : "") + (n.ghost ? " ghost" : "") + (n.kind === "attacker" ? " atk" : ""), id: "n-" + n.id, transform: `translate(${n.x},${n.y})`});
    const halo = `<ellipse class="pool" rx="70" ry="25" cy="4"/><ellipse class="ring" rx="54" ry="18" cy="4"/><ellipse class="ring r2" rx="64" ry="22" cy="4"/>`;
    g.innerHTML = `<g class="nin" style="animation-delay:${RM ? 0 : i * 70}ms">
      <g class="halo">${halo}</g>
      <g class="ico">${icon(n)}</g>
      <g class="compbadge" transform="translate(0,${iconTop(n) - 15})"><rect x="-30" y="-9.5" width="60" height="17" rx="8.5"/><circle class="bdot" cx="-20" cy="-1" r="2.2"/><text x="5" y="2.6">FAULT</text></g>
      <text class="nl" y="36">${esc(n.label)}</text><text class="ns" y="52">${esc(n.sub)}</text></g>`;
    G.nodes.appendChild(g);
  });
  S.vb = null;
}
function nodeStates(focus) {
  const a = S.A;
  a.nodes.forEach(n => {
    const g = document.getElementById("n-" + n.id); if (!g) return;
    g.classList.toggle("comp", S.comp.has(n.id));
    g.classList.toggle("focus", !!focus && focus.has(n.id));
    g.classList.toggle("dim", !!focus && focus.size > 0 && !focus.has(n.id) && !S.comp.has(n.id) && S.phase === "step");
  });
  svg.querySelectorAll(".link,.linkglow").forEach(l => {
    const [x, y] = l.dataset.l.split("|");
    const live = focus && focus.has(x) && focus.has(y) && S.phase === "step";
    l.classList.toggle("live", !!live);
    l.classList.toggle("hot", !!live && (S.comp.has(x) || S.comp.has(y) || !!a.nodeMap[x].ghost || !!a.nodeMap[y].ghost || a.nodeMap[x].kind === "caller" || a.nodeMap[y].kind === "caller"));
  });
}
function focusSet(step) {
  const f = new Set();
  if (!step) return f;
  (step.msgs || []).forEach(m => { f.add(m.from); f.add(m.to); });
  (step.compromise || []).forEach(id => f.add(id));
  (step.focus || []).forEach(id => f.add(id));
  return f;
}
function fitBox(ids) {
  const a = S.A, ns = ids.length ? ids.map(id => a.nodeMap[id]) : a.nodes;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  ns.forEach(n => { x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y); });
  // extra headroom above the top row so the result banner never sits on a node's badge
  let w = Math.max(x1 - x0 + 300, 700), h = Math.max(y1 - y0 + 330, 500);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 - 36;
  const r = svg.getBoundingClientRect(); const ar = r.width > 10 && r.height > 10 ? r.width / r.height : 1.6;
  if (w / h < ar) w = h * ar; else h = w / ar;
  return [cx - w / 2, cy - h / 2, w, h];
}
function camera(ids, instant) {
  if (!S.A) return;
  const target = fitBox(ids), from = S.vb || target, tok = ++S.camTok;
  const set = v => { S.vb = v; svg.setAttribute("viewBox", v.map(x => x.toFixed(1)).join(" ")); };
  if (S.camAnim) { try { S.camAnim.cancel(); } catch (e) {} S.camAnim = null; if (S.camTo) set(S.camTo); }
  const box = svg.getBoundingClientRect();
  if (instant || !S.vb || RM || box.width < 10 || !svg.animate) return set(target);
  // Smooth pan: animate a GPU transform from the old view to the new one, then commit the new viewBox once.
  const W = box.width, H = box.height, sc = v => Math.min(W / v[2], H / v[3]);
  const cur = S.vb, sF = sc(cur), sT = sc(target), k = sT / sF;
  const oF = [(W - cur[2] * sF) / 2 - cur[0] * sF, (H - cur[3] * sF) / 2 - cur[1] * sF];
  const oT = [(W - target[2] * sT) / 2 - target[0] * sT, (H - target[3] * sT) / 2 - target[1] * sT];
  const e = oT[0] - k * oF[0], f = oT[1] - k * oF[1];
  if (Math.abs(k - 1) < 1e-3 && Math.abs(e) < .5 && Math.abs(f) < .5) return set(target);
  S.camTo = target;
  const anim = svg.animate([{transform: "matrix(1,0,0,1,0,0)"}, {transform: `matrix(${k},0,0,${k},${e},${f})`}], {duration: 750, easing: "cubic-bezier(.65,0,.35,1)"});
  S.camAnim = anim;
  // commit the new view as soon as the pan finishes; anything waiting on the camera waits on this
  const commit = () => { if (S.camAnim !== anim) return; S.camAnim = null; S.camTo = null; S.camCommit = null; set(target); anim.cancel(); };
  S.camCommit = commit;
  anim.finished.then(commit, () => {});
}
function clearFx() { document.querySelectorAll(".wi-pk").forEach(e => e.remove()); if (G.fx) { G.fx.innerHTML = ""; G.trails.innerHTML = ""; G.call.innerHTML = ""; } }
function anchor(id) { const n = S.A.nodeMap[id]; return [n.x, n.y - 34]; }
/* ============================================================
   WALKING IT: smooth messages. Each message is an HTML layer above the map,
   moved by the browser's compositor (Web Animations API), so it glides even when the page is busy.
   ============================================================ */
function wiPkLayer() {
  let l = document.getElementById("wiPk");
  if (!l) { l = document.createElement("div"); l.id = "wiPk"; l.className = "wi-pk-layer"; l.setAttribute("aria-hidden", "true"); $("#canvas").appendChild(l); }
  return l;
}
function wiFly(ms, step, done, tok, o) {
  const box = svg.getBoundingClientRect();
  if (ms <= 0 || box.width < 10 || !document.body.animate) return tween(ms, step, done, tok);
  if (S.camAnim) {
    // wait for the camera to finish its pan first; never loop (the camera commits before we retry)
    const a = S.camAnim, again = () => { if (tok !== S.token) return; if (S.camAnim === a && S.camCommit) S.camCommit(); if ((o.tries = (o.tries || 0) + 1) > 3) return tween(ms, step, done, tok); wiFly(ms, step, done, tok, o); };
    if (a.playState === "finished") again(); else a.finished.then(again, again);
    return;
  }
  o.g.style.display = "none";
  const vb = S.vb, W = box.width, H = box.height, s = Math.min(W / vb[2], H / vb[3]);
  const ox = (W - vb[2] * s) / 2 - vb[0] * s, oy = (H - vb[3] * s) / 2 - vb[1] * s;
  const el = document.createElement("div");
  el.className = "wi-pk k-" + o.m.kind;
  el.innerHTML = `<i class="gl"></i><i class="dt"></i><i class="co"></i><span class="lb"></span>`;
  el.querySelector(".lb").textContent = o.m.label;
  wiPkLayer().appendChild(el);
  const N = 72, kf = [], lk = [], tk = [], stopEarly = o.stopAt < 1;
  for (let i = 0; i <= N; i++) {
    const t = i / N, e = ease(t) * o.stopAt, p = o.bez(e);
    kf.push({transform: `translate(${(ox + p[0] * s).toFixed(2)}px,${(oy + p[1] * s).toFixed(2)}px) scale(${s.toFixed(4)})`});
    lk.push({opacity: Math.max(0, Math.min(1, (t - .06) / .12, stopEarly ? 1 : (.8 - t) / .12))});
    tk.push({strokeDashoffset: (1 - e).toFixed(4)});
  }
  const run = el.animate(kf, {duration: ms, fill: "forwards"});
  el.querySelector(".lb").animate(lk, {duration: ms, fill: "forwards"});
  o.trail.querySelectorAll("path").forEach(p => p.animate(tk, {duration: ms, fill: "forwards"}));
  const end = () => {
    if (tok !== undefined && tok !== S.token) { el.remove(); return; }
    done && done();
    el.style.transition = `opacity ${stopEarly ? .5 : .45}s`; el.style.opacity = "0";
    setTimeout(() => el.remove(), 560);
  };
  run.finished.then(end, () => el.remove());
}
function animateMsg(m, cb) {
  const tok = S.token;
  const p0 = anchor(m.from), p1 = anchor(m.to);
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L, bend = Math.min(70, L * .16) * (m.kind === "bad" ? 1 : -1);
  const c = [(p0[0] + p1[0]) / 2 + nx * bend, (p0[1] + p1[1]) / 2 + ny * bend];
  const bez = t => [(1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0], (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]];
  const trailD = `M${p0[0]},${p0[1]} Q${c[0]},${c[1]} ${p1[0]},${p1[1]}`;
  const trail = el("g", {class: "trailg"});
  trail.innerHTML = `<path class="trail glow k-${m.kind}" d="${trailD}" pathLength="1"/><path class="trail k-${m.kind}" d="${trailD}" pathLength="1"/>`;
  G.trails.appendChild(trail);
  const g = el("g", {class: "pkt k-" + m.kind});
  g.innerHTML = `<circle class="pglow" r="16" fill="url(#g-pkt-${m.kind})"/><circle class="dotp" r="4"/><circle class="pcore" r="1.8"/>` + `<g class="lbl"><rect class="card"/><text></text></g>`;
  G.fx.appendChild(g);
  const txt = g.querySelector("text"), lbl = g.querySelector(".lbl"); txt.textContent = m.label; lbl.style.opacity = 0;
  let tw = 120; try { tw = txt.getComputedTextLength(); } catch (e) {}
  const rw = tw + 18, rh = 22;
  const rect = g.querySelector("rect.card");
  rect.setAttribute("x", -rw / 2); rect.setAttribute("y", -rh - 12); rect.setAttribute("width", rw); rect.setAttribute("height", rh);
  txt.setAttribute("y", -12 - rh / 2 + 1);
  const stopAt = m.lost ? .74 : 1;
  $("#stage").classList.add("flying");
  (RM ? tween : wiFly)(dur(1950), (t, now) => {
    const e = ease(t) * stopAt;
    let [x, y] = bez(e);
    g.setAttribute("transform", `translate(${x.toFixed(1)},${y.toFixed(1)})`);
    // label fades in once the packet has left its node, and out just before it lands, so it never sits on an icon
    lbl.style.opacity = Math.max(0, Math.min(1, (t - .06) / .12, m.lost ? 1 : (.8 - t) / .12)).toFixed(2);
    trail.querySelectorAll("path").forEach(pa => pa.style.strokeDashoffset = (1 - e).toFixed(3));
  }, () => {
    $("#stage").classList.remove("flying");
    if (tok !== S.token) return;
    const end = bez(stopAt);
    if (m.lost) {
      const sh = el("g", {transform: `translate(${end[0].toFixed(1)},${end[1].toFixed(1)})`});
      sh.innerHTML = `<g class="lostx"><circle class="burstx" r="16"/><circle class="lxglow" r="24"/><circle class="lx-bg" r="12"/><path d="M-5,-5 L5,5 M5,-5 L-5,5"/><text y="31">${esc(m.lost)}</text></g>`;
      G.fx.appendChild(sh);
      burst(end[0], end[1], 8, ["#ff5a6e", "#ff9a2e", "#ffffff"], 36);
      g.style.transition = "opacity .5s"; g.style.opacity = "0";
    } else {
      const n = S.A.nodeMap[m.to];
      const rp = el("g", {class: "rippleg"});
      rp.innerHTML = `<ellipse class="ripple k-${m.kind}" cx="${n.x}" cy="${n.y + 4}" rx="46" ry="16"/><ellipse class="ripple r2 k-${m.kind}" cx="${n.x}" cy="${n.y + 4}" rx="46" ry="16"/><circle class="ripple r3 k-${m.kind}" cx="${n.x}" cy="${n.y - 30}" r="30"/>`;
      G.fx.appendChild(rp); setTimeout(() => rp.remove(), 1300);
      const ng = document.getElementById("n-" + m.to); if (ng) { ng.classList.remove("bump"); void ng.getBBox(); ng.classList.add("bump"); }
      g.style.transition = "opacity .45s"; g.style.opacity = "0";
      setTimeout(() => g.remove(), 500);
    }
    setTimeout(() => trail.classList.add("fade"), 350);
    cb && cb();
  }, tok, {g, trail, bez, stopAt, m});
}
function showCallout(text, nodeId, cls) {
  const n = S.A.nodeMap[nodeId] || S.A.nodes[0];
  const g = el("g", {transform: `translate(${n.x},${n.y + iconTop(n) - 50})`});
  g.innerHTML = `<g class="callout${cls === true ? " good" : cls ? " " + cls : ""}"><rect class="cbg"/><path class="cptr" d="M-6,13.4 L0,20 L6,13.4"/><circle class="cbar" r="3.2"/><text></text></g>`;
  G.call.appendChild(g);
  const t = g.querySelector("text"); t.textContent = text;
  let w = 140; try { w = t.getComputedTextLength() + 34; } catch (e) {}
  const r = g.querySelector("rect.cbg"); r.setAttribute("x", -w / 2); r.setAttribute("y", -14); r.setAttribute("width", w); r.setAttribute("height", 28);
  const b = g.querySelector(".cbar"); b.setAttribute("cx", -w / 2 + 13); b.setAttribute("cy", 0); t.setAttribute("x", 6);
}

/* ============================================================
   STAGE: sequence view
   ============================================================ */
function renderSeq(animateLast) {
  if (S.mode !== "explore") return;
  const a = S.A, box2 = $("#seq");
  const lanes = a.lanes, pad = 10, minLw = 90;
  const W = Math.max(box2.clientWidth || 800, lanes.length * minLw + pad * 2);
  const lw = (W - pad * 2) / lanes.length;
  const lx = id => pad + (lanes.indexOf(id) + .5) * lw;
  const cw = 6.7;                       // rough character width for wrapping
  const cut = (t, n) => (t = t || "", t.length > n ? t.slice(0, Math.max(3, n - 1)) + "…" : t);
  const wrap2 = (t, n) => {                         // word-wrap into at most two lines
    const w = String(t || "").split(" "), L = [""];
    w.forEach(x => { const cur = L[L.length - 1]; if (!cur.length || (cur + " " + x).length <= n) L[L.length - 1] = cur ? cur + " " + x : x; else L.push(x); });
    return L.length > 2 ? [L[0], cut(L.slice(1).join(" "), n)] : L.map(l => cut(l, n));
  };
  const hn = Math.max(6, Math.floor((lw - 18) / cw));

  /* header: one card per lane (sticky) */
  const HH = 58;
  const head = lanes.map(id => {
    const n = a.nodeMap[id], bad = n.ghost, hos = n.kind === "caller" || n.hostile, x = lx(id), bw = lw - 12;
    const L = wrap2(n.label, hn), lh = 13, y0 = L.length > 1 ? 21 : 27;
    return `<g class="lhead ${bad ? "ghost" : hos ? "bad" : ""}"><title>${esc(n.label)} · ${esc(n.sub)}</title>
      <rect x="${x - bw / 2}" y="6" width="${bw}" height="${HH - 10}" rx="8"/>
      ${L.map((l, i) => `<text class="lanehd" x="${x}" y="${y0 + i * lh}">${esc(l)}</text>`).join("")}
      <text class="lanesub" x="${x}" y="${y0 + L.length * lh + 1}">${esc(cut(n.sub, hn + 2))}</text></g>`;
  }).join("");

  /* body */
  let y = 8, body = "", lastStep = -1;
  const span = (x1, x2) => Math.abs(x2 - x1);
  S.seqRows.forEach((r, i) => {
    const isLast = animateLast && i === S.seqRows.length - 1, dr = isLast ? "draw" : "";
    if (r.step !== lastStep) {
      if (lastStep >= 0) y += 8;
      const cur = r.step === S.step, st = a.steps[r.step];
      const tt = `Step ${r.step + 1}`, sub = st.title;
      body += `<g class="sband ${cur ? "cur" : ""}"><rect x="${pad}" y="${y}" width="${W - pad * 2}" height="26" rx="6"/>
        <text class="sstep" x="${pad + 12}" y="${y + 17}">${esc(tt.toUpperCase())}</text>
        <text class="sstitle" x="${pad + 12 + 62}" y="${y + 17}">${esc(cut(sub, Math.floor((W - 110) / cw)))}</text></g>`;
      y += 26 + 12; lastStep = r.step;
    }
    if (r.type === "msg") {
      const m = r.m, x1 = lx(m.from), x2 = lx(m.to);
      const ay = y + 22;
      if (m.from === m.to) {                         // message to itself: small loop
        const d = `M${x1},${ay - 8} h28 v14 h-24`;
        body += isLast ? `<path class="sarrow s-${m.kind} draw" style="--d:${(dur(1560) / 1000).toFixed(2)}s" pathLength="1" d="${d}"/><path class="sarrow s-${m.kind} headin" style="--d:${(dur(1560) / 1000).toFixed(2)}s" d="${d}" marker-end="url(#ar-${m.kind})"/>`
                       : `<path class="sarrow s-${m.kind}" d="${d}" marker-end="url(#ar-${m.kind})"/>`;
        body += `<text class="slabel s-${m.kind} ${dr}" x="${x1 + 36}" y="${ay}" style="text-anchor:start">${esc(m.label)}</text>`;
        y += 40;
      } else {
        const dir = x2 > x1 ? 1 : -1, xs = x1 + dir * 4, xe = m.lost ? x1 + (x2 - x1) * .55 : x2 - dir * 6;
        body += `<circle class="sdot s-${m.kind}" cx="${x1}" cy="${ay}" r="3.2"/>`;
        const dd = (dur(1720) / 1000).toFixed(2), pth = `M${xs},${ay} L${xe},${ay}`, mk = m.lost ? "" : `marker-end="url(#ar-${m.kind})"`;
        // while drawing, the arrowhead waits until the line arrives so it never floats ahead of it
        body += isLast ? `<path class="sarrow s-${m.kind} draw" style="--d:${dd}s" pathLength="1" d="${pth}"/><path class="sarrow s-${m.kind} headin" style="--d:${dd}s" d="${pth}" ${mk}/>`
                       : `<path class="sarrow s-${m.kind}" d="${pth}" ${mk}/>`;
        // label sits above the arrow, centred on it, kept inside the canvas
        const room = Math.max(span(x1, xe) + lw * .5, lw * 1.8), lab = cut(m.label, Math.floor(room / cw));
        let lxp = (x1 + xe) / 2; const half = lab.length * cw / 2 + 6;
        if (m.lost) lxp = dir > 0 ? Math.min(lxp, xe - half) : Math.max(lxp, xe + half);
        lxp = Math.min(Math.max(lxp, pad + half), W - pad - half);
        body += `<text class="slabel s-${m.kind} ${dr}" x="${lxp}" y="${ay - 7}"><title>${esc(m.label)}</title>${esc(lab)}</text>`;
        if (m.lost) body += `<g class="sblock lost ${dr}"><circle cx="${xe + dir * 11}" cy="${ay}" r="8"/><text x="${xe + dir * 11}" y="${ay + 4}">✕</text></g><text class="slabel s-bad ${dr}" x="${xe + dir * 11}" y="${ay + 24}">${esc(m.lost)}</text>`;
        y += m.lost ? 54 : 42;
      }
    } else if (r.type === "call") {
      const cx = W / 2, w = Math.min(r.text.length * cw + 32, W - pad * 2 - 20);
      body += `<g class="scall ${r.cls || (r.good ? "good" : "")} ${isLast ? "callout" : ""}"><rect x="${cx - w / 2}" y="${y + 6}" width="${w}" height="26" rx="13"/><text x="${cx}" y="${y + 19.5}">${esc(cut(r.text, Math.floor((w - 24) / cw)))}</text></g>`;
      y += 42;
    }
  });
  const H = Math.max(y + 24, (box2.clientHeight || 300) - HH);
  const lanesSvg = lanes.map(id => `<line class="lane ${a.nodeMap[id].ghost ? "ghost" : a.nodeMap[id].kind === "caller" ? "bad" : ""}" x1="${lx(id)}" y1="0" x2="${lx(id)}" y2="${H}"/>`).join("");
  const markers = ["bad", "normal", "data", "fix"].map(k => `<marker id="ar-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="s-${k}"/></marker>`).join("");
  const sdefs = `<defs><linearGradient id="seqCard" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2a4a"/><stop offset="1" stop-color="#131d36"/></linearGradient><linearGradient id="seqCardBad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a1a2a"/><stop offset="1" stop-color="#1c1526"/></linearGradient><linearGradient id="seqBand" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#52d6ff" stop-opacity=".18"/><stop offset="1" stop-color="#52d6ff" stop-opacity=".03"/></linearGradient></defs>`;
  box2.innerHTML = `<div class="seqhead"><svg width="${W}" height="${HH}" viewBox="0 0 ${W} ${HH}">${sdefs}${lanes.map(id => `<line class="lane" x1="${lx(id)}" y1="${HH - 4}" x2="${lx(id)}" y2="${HH}"/>`).join("")}${head}</svg></div>
    <svg class="seqbody" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${markers}</defs>${lanesSvg}${body}</svg>`;
  if (!S.seqRows.length) box2.insertAdjacentHTML("beforeend", `<div class="empty seqempty">Press Play and each message will appear here, top to bottom, in the order it happens.</div>`);
  if (animateLast) box2.scrollTo({top: box2.scrollHeight, behavior: RM ? "auto" : "smooth"});
}

/* ============================================================
   INFO PANEL
   ============================================================ */
function impactChip(a) { return `<span class="chip high" title="Who's affected">${esc(a.impact)}</span>`; }
function defsHTML(a) {
  const tried = prog(a).blocks || {};
  return `<div class="defs">${a.fixes.map(d => {
    const on = S.defs[a.id] && S.defs[a.id][d.id], seen = tried[d.id];
    const tag = seen ? (d.kind === "fix" ? "✔ This one works" : "✖ Tried: didn't help") : "Not tried yet";
    return `<button class="def ${on ? "on" : ""} ${seen ? (d.kind === "fix" ? "ok" : "no") : ""}" data-def="${d.id}"><span class="tg"></span><span><span class="dn">${esc(d.name)}</span><span class="dd2">${esc(d.desc)}</span><span class="dat">${tag}</span></span></button>`;
  }).join("")}</div>`;
}
function linkBtn() { return FRAMED ? "" : `<button class="back" data-act="copylink" title="Copy a link to this exact view">🔗 Link</button>`; }
function cmdsHTML(s) {
  const c = s && s.cmds; if (!c) return "";
  const tab = S.ctab === "nix" && c.nix ? "nix" : "win";
  return `<details class="qbox"${S.copen ? " open" : ""}><summary>⌨ Try it yourself <span class="muted">(examples)</span></summary>
    <div class="qtabs">${[["win", "PowerShell"], ["nix", "Where to click"]].filter(([k]) => c[k]).map(([k, l]) => `<button class="qtab ${k === tab ? "on" : ""}" data-qtab="${k}">${l}</button>`).join("")}<button class="qcopy" data-act="qcopy">Copy</button></div>
    <pre class="q" id="qtext">${esc(c[tab])}</pre>
    <div class="qnote">${tab === "win" ? "PowerShell with the ActiveDirectory, ExchangeOnlineManagement or Microsoft Graph modules. Lines starting with # are notes. Examples only: test them before you rely on them." : "Where to click. Admin centre menus move around between updates, so treat this as a guide rather than gospel."}</div></details>`;
}
function ticketHTML(a) { return `<div class="ticket"><div class="tk-h"><b>${esc(a.ticket.ref)}</b><span>${esc(a.ticket.from)}${a.ticket.via ? " · " + esc(a.ticket.via) : ""}</span></div><p>“${esc(a.ticket.text)}”</p></div>`; }
function glossHTML(text, max) {
  const hits = GLOSS.filter(g => g[1].test(text)).slice(0, max || 4);
  if (!hits.length) return "";
  return `<div class="gloss"><b class="h2">📖 Words to know</b><dl>${hits.map(g => `<dt>${esc(g[0])}</dt><dd>${esc(g[2])}</dd>`).join("")}</dl></div>`;
}
function techHTML(inner) {
  return `<details class="tech"${S.techOpen ? " open" : ""}><summary>🛠 Technical detail <span class="muted">(for engineers)</span></summary><div class="tech-in">${inner}</div></details>`;
}
function noteBox(d) {
  return d.kind === "fix"
    ? `<div class="box good"><b class="h2">🔧 Fix applied: ${esc(d.name)}</b>${esc(d.result)}</div>`
    : `<div class="box warn"><b class="h2">🔁 You tried: ${esc(d.name)}</b>${esc(d.result)}</div>`;
}
const MK = {normal: "Normal", data: "Reply", bad: "Problem", fix: "Fix"};
function refreshC() { const b = document.querySelector("#info .qbox"); if (b && S.phase === "step") b.outerHTML = cmdsHTML(S.A.steps[S.step]); }
function listHTML(xs) { return `<ul class="ul">${xs.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`; }
function renderInfo() {
  queueMicrotask(() => wiN("render"));
  if (S.mode === "analyst") return renderCaseInfo();
  const a = S.A, box2 = $("#info");
  let head = "", body = "";
  if (S.phase === "overview") {
    const fx = fixOn(a);
    head = `<span class="h">The ticket</span><span style="display:flex;gap:6px;align-items:center">${linkBtn()}${impactChip(a)}</span>`;
    body = `<div class="kick">${esc(catName(a))} · ${a.broken.length} steps</div>
      <div class="ttl">${esc(a.name)}</div><div class="subt">${esc(a.sub)}</div>
      ${ticketHTML(a)}
      ${fx ? `<div class="box good"><b class="h2">🔧 Fix switched on</b>${esc(fx.name)}. Press Play to see what changes.</div>` : ""}
      <div class="row" style="margin:12px 0 4px"><button class="btn pri" data-act="play">▶ ${fx ? "Play with the fix" : "Play the ticket"}</button><button class="btn" data-act="card">📄 Revision card</button></div>
      ${callsHTML(a)}
      ${techHTML(`<p class="para">${esc(a.summary)}</p>
        <div class="kv">${a.facts.map(f => `<span>${esc(f[0])}</span><span>${esc(f[1])}</span>`).join("")}</div>
        <div class="box see"><b class="h2">Systems involved</b><ul class="mitre">${a.systems.map(l => `<li><b>›</b>${esc(l)}</li>`).join("")}</ul></div>`)}
      <div class="kick" style="margin-top:14px">Try a fix: switch one on, then press Play</div>
      <p class="muted small" style="margin:4px 0 0">Only one of these actually fixes it. The others are things people often try first.</p>
      ${defsHTML(a)}`;
  } else if (S.phase === "step") {
    const s = a.steps[S.step], notes = notesAt(a, S.step);
    head = `<span class="h">Step details</span><span style="display:flex;gap:6px">${linkBtn()}<button class="back" data-act="overview">‹ Overview</button></span>`;
    const mcards = s.msgs.map((m, i) => `<div class="mcard ${i >= S.msgI ? "pending" : ""}"><span class="mt k-${m.kind}">${MK[m.kind] || m.kind}</span><span class="ml">${esc(m.label)}<small>${esc(a.nodeMap[m.from].label)} → ${esc(a.nodeMap[m.to].label)}${m.lost ? " · " + esc(m.lost) : ""}</small></span></div>`).join("");
    body = `<div class="kick">Step ${S.step + 1} of ${a.steps.length} · ${esc(PH[s.ph - 1])}${isFixed(a) ? " · with the fix" : ""}</div>
      <div class="ttl">${esc(s.title)}</div><div class="subt">${esc(s.sub)}</div>
      ${s.msgs.length ? `<div class="kick" style="margin:12px 0 6px">What moves</div>${mcards}` : ""}
      <div class="box see"><b class="h2">🔍 How you'd check it</b>${esc(s.check)}</div>
      ${notes.map(noteBox).join("")}
      ${glossHTML(s.what + " " + s.check)}
      ${cmdsHTML(s)}
      ${techHTML(`<div class="kick">Ticket stage: ${s.ph}. ${esc(PH[s.ph - 1])}</div><p class="para mono-s">${esc(JR[s.ph - 1].tech)}</p>
        ${s.facts ? `<div class="kv">${s.facts.map(f => `<span>${esc(f[0])}</span><span>${esc(f[1])}</span>`).join("")}</div>` : ""}`)}`;
  } else {
    const fx = fixOn(a), hs = defsOn(a).filter(d => d.kind === "herring");
    head = `<span class="h">Debrief</span><span style="display:flex;gap:6px">${linkBtn()}<button class="back" data-act="overview">‹ Overview</button></span>`;
    const outcome = fx
      ? `<div class="box good"><b class="h2">Fixed</b><b>${esc(fx.name)}.</b> ${esc(fx.result)}</div>`
      : `<div class="box bad"><b class="h2">Not resolved</b>${esc(a.fail)}. It went wrong at <b>${esc(PH[a.stage - 1])}</b>. ${hs.length ? "The fixes you tried didn't touch the real cause." : "Switch on a fix and press Replay to see if it works."}</div>${hs.map(h => `<div class="box warn"><b class="h2">🔁 ${esc(h.name)}</b>${esc(h.result)}</div>`).join("")}`;
    const tried = Object.keys(prog(a).blocks || {}).length;
    const answer = `<div class="box see"><b class="h2">Root cause</b>${esc(a.cause)}.</div>
      <div class="kick" style="margin-top:12px">How to fix it</div>${listHTML(a.debrief.fix)}
      <div class="kick" style="margin-top:12px">How to stop it happening again</div>${listHTML(a.debrief.prevent)}`;
    body = `<div class="kick">${esc(a.name)}</div><div class="ttl">Debrief</div>
      ${outcome}
      <div class="kick" style="margin-top:12px">How to check it</div>${listHTML(a.debrief.check)}
      ${fx ? answer : `<details class="answer"><summary>💡 Stuck? Show the answer</summary>${answer}</details>`}
      ${fx ? noteQHTML(a) : `<p class="muted small" style="margin-top:12px">📝 Find the fix that works to unlock the last job: writing the closing note.</p>`}
      <div class="kick" style="margin-top:14px">Fixes (${tried}/${a.fixes.length} tried)</div>
      ${defsHTML(a)}
      <div class="row"><button class="btn pri" data-act="replay">↺ Replay</button><button class="btn" data-act="card">📄 Revision card</button><button class="btn" data-act="nextAttack">Next ticket ▶</button></div>`;
  }
  box2.innerHTML = `<div class="ph">${head}</div><div class="ib2 fx-in">${body}</div>`;
  box2.scrollTop = 0;
}
/* ============================================================
   YOUR CALL — verify, triage and the closing note
   ============================================================ */
const CALLQ = {
  verify: ["🪪", "Verify", "VERIFY", "how do you know it's really them?", "WHO IS IT REALLY?"],
  triage: ["🚦", "Triage", "TRIAGE", "what priority, and who owns it?", "HOW URGENT?"],
  notes: ["📝", "Closing note", "NOTE", "which note goes on the ticket?", "PICK THE BEST NOTE"]
};
const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const order = (a, q) => a[q].map((o, i) => i).sort((x, y) => hashStr(a.id + q + x) - hashStr(a.id + q + y));
const bestOf = xs => xs.find(o => o.ok) || xs[0];
function callQ(a, q) {
  const p = prog(a), ans = (p.calls || {})[q], c = CALLQ[q];
  const opts = order(a, q).map(i => {
    const o = a[q][i]; let cls = "";
    if (ans !== undefined) { if (o.ok) cls = "ok"; else if (i === ans) cls = "bad"; }
    return `<button class="qopt ${cls}${q === "notes" ? " note" : ""}" data-call="${q}|${i}" ${ans !== undefined ? "disabled" : ""}>${esc(o.t)}</button>`;
  }).join("");
  let after = "";
  if (ans !== undefined) {
    const pick = a[q][ans], best = bestOf(a[q]);
    after = `<div class="box ${pick.ok ? "good" : "bad"}"><b class="h2">${pick.ok ? "Good call" : "Not the best call"}</b>${esc(best.why)}${pick.ok ? "" : `<div class="why"><b>Why not yours?</b> ${esc(pick.why)}</div>`}</div><button class="back" data-call="${q}|reset">↺ Try again</button>`;
  }
  return `<div class="qsec call"><div class="kick">${c[0]} ${c[1]}: ${c[3]}</div>${opts}${after}</div>`;
}
function callsHTML(a) {
  return `<div class="calls"><div class="kick" style="margin-top:14px">🎧 Your call</div><p class="muted small" style="margin:4px 0 0">Before you dig in: how would you handle this ticket?</p>${callQ(a, "verify")}${callQ(a, "triage")}</div>`;
}
function noteQHTML(a) {
  return `<div class="calls"><div class="kick" style="margin-top:16px">📝 Close it out</div><p class="muted small" style="margin:4px 0 0">The next person to read this ticket might be you, in six months. Pick the note that would help them.</p>${callQ(a, "notes")}</div>`;
}
function answerCall(q, i) {
  const a = S.A; if (!a || !a[q] || S.mode !== "explore") return;
  const p = prog(a); p.calls = p.calls || {}; p.callPts = p.callPts || {};
  if (i === "reset") { delete p.calls[q]; saveProg(); return refreshCalls(); }
  if (p.calls[q] !== undefined || !a[q][i]) return;
  p.calls[q] = i; saveProg();
  const ok = !!a[q][i].ok;
  if (ok && !p.callPts[q]) { p.callPts[q] = 1; saveProg(); award(50, q === "notes" ? "NOTE" : q === "verify" ? "VERIFIED" : "TRIAGED"); }
  refreshCalls();
}
function refreshCalls() { const box2 = $("#info"), top = box2.scrollTop; renderInfo(); const b = box2.querySelector(".ib2"); if (b) b.classList.remove("fx-in"); box2.scrollTop = top; }
function updateMsgCards() {
  document.querySelectorAll("#info .mcard").forEach((c, i) => c.classList.toggle("pending", i >= S.msgI));
}

/* ============================================================
   EVIDENCE TABLE + INSPECTOR
   ============================================================ */
const SEVL = {err: "Error", warn: "Warning", clue: "Clue", info: "Info", ok: "OK"};
function renderEv(newFrom) {
  const rows = S.evRows;
  if (!rows.length) {
    const msg = S.mode === "analyst" ? "Waiting for the first clue…" : S.phase === "overview" ? "Evidence appears here as the ticket plays: ticket notes, logs, admin centre screens and PowerShell output, just as the service desk would see them." : "No evidence yet. Not every step leaves a trace.";
    $("#etable").innerHTML = `<div class="empty">${msg}</div>`; return;
  }
  $("#etable").innerHTML = `<table class="et"><thead><tr><th>#</th><th>Time</th><th>Source</th><th>Event</th><th>Severity</th></tr></thead><tbody>${rows.map((r, i) => {
    const isNew = newFrom !== undefined && i >= newFrom;
    return `<tr class="sev-${r.sev} ${isNew ? "new" : ""}" data-ev="${i}" style="${isNew ? `animation-delay:${(i - newFrom) * 120}ms` : ""}"><td class="sn">${i + 1}</td><td>${esc(r.t)}</td><td>${esc(r.src)}</td><td class="ev-t">${esc(r.title)}</td><td><span class="badge">${SEVL[r.sev] || r.sev}</span></td></tr>`; }).join("")}</tbody></table>`;
  if (newFrom !== undefined) { const t = $("#etable"); t.scrollTo({top: t.scrollHeight, behavior: RM ? "auto" : "smooth"}); }
}
function openInsp(i) {
  if (i < 0 || i >= S.evRows.length) return;
  S.insp = i;
  const r = S.evRows[i];
  let left = "", right = "";
  if (r.kind === "packet") {
    const total = r.layers.reduce((s, l) => s + l[1], 0);
    const cols = ["var(--node)", "var(--violet)", "var(--amber)", "var(--green)"];
    left += `<div class="layers">${r.layers.map((l, j) => `<div style="width:${l[1] / total * 100}%;background:${cols[j % 4]}"><span>${esc(l[0])}</span><span>${l[1]}</span></div>`).join("")}</div>`;
    left += r.groups.map(gp => `<div class="grp"><div class="gh">${esc(gp.name)}<span>${esc(gp.sum)}</span></div>${gp.fields.map(f => fieldHTML(f)).join("")}</div>`).join("");
    const bytes = r.hex.split(" ");
    let hx = "";
    for (let o = 0; o < bytes.length; o += 8) {
      const ch = bytes.slice(o, o + 8);
      hx += `<span class="o">${o.toString(16).padStart(4, "0")}</span><span>${ch.join(" ")}</span><span class="a">${ch.map(b => { const c = parseInt(b, 16); return c >= 32 && c < 127 ? esc(String.fromCharCode(c)) : "."; }).join("")}</span>`;
    }
    right = `<div class="where">BYTES · ${bytes.length} in this frame</div><div class="hex">${hx}</div>`;
  } else {
    left = `<div class="where">Where you'd see this: ${esc(r.src)}</div><div class="grp">${r.fields.map(f => fieldHTML(f)).join("")}</div>`;
    right = `<div class="where">Raw</div><pre class="raw">${esc(r.raw)}</pre>`;
  }
  $("#insp").innerHTML = `<div class="insp sev-${r.sev}"><div class="ih"><span class="badge">Evidence ${i + 1} · ${SEVL[r.sev]}</span><div class="it"><b title="${esc(r.title)}">${esc(r.title)}</b><span>${esc(r.t)} · ${esc(r.src)}</span></div>
    <button class="iconbtn" data-act="ip" title="Previous (←)" ${i === 0 ? "disabled" : ""}>‹</button><button class="iconbtn" data-act="in" title="Next (→)" ${i === S.evRows.length - 1 ? "disabled" : ""}>›</button><button class="iconbtn" data-act="ix" title="Close (Esc)">✕</button></div>
    <div class="ib"><div>${left}</div><div>${right}</div></div></div>`;
}
function fieldHTML(f) { return `<div class="fld"><span class="fn">${esc(f[0])}</span><span class="fv">${esc(f[1])}</span>${f[2] ? `<span class="fm">${esc(f[2])}</span>` : ""}</div>`; }
function closeInsp() { S.insp = -1; $("#insp").innerHTML = ""; }

/* ============================================================
   PLAYBACK ENGINE
   ============================================================ */
function stepMsgs() { return S.A.steps[S.step].msgs || []; }
function cancelAnim() { $("#stage").classList.remove("flying"); S.token++; S.busy = false; S.timers.forEach(clearTimeout); S.timers = []; clearFx(); }
const noteText = d => d.kind === "fix" ? "🔧 " + d.short + " applied" : "🔁 " + d.short + ": no change";
function rowsForStep(j) {
  const a = S.A, s = a.steps[j], rows = {seq: [], ev: []};
  s.msgs.forEach(m => rows.seq.push({type: "msg", step: j, m}));
  if (s.callout) rows.seq.push({type: "call", step: j, text: s.callout, cls: s.fault ? "" : "info"});
  const ns = notesAt(a, j);
  ns.filter(d => d.kind === "fix").forEach(d => d.ev && rows.ev.push(d.ev));          // the fix happened before its effect
  (s.evidence || []).forEach(e => rows.ev.push(e));
  ns.filter(d => d.kind !== "fix").forEach(d => d.ev && rows.ev.push(d.ev));          // red herrings are tried afterwards
  ns.forEach(d => rows.seq.push({type: "call", step: j, text: noteText(d), cls: d.kind === "fix" ? "good" : "warn"}));
  return rows;
}
function faultAfter(j) {
  const set = new Set(), fx = fixOn(S.A);
  for (let i = 0; i <= j && i < S.A.steps.length; i++) {
    if (fx && i === fx.at - 1) set.clear();        // the real fix clears the faults found so far
    (S.A.steps[i].fault || []).forEach(id => set.add(id));
  }
  return set;
}
function setHash(h) {
  S.curHash = h;
  try { if (location.hash !== "#" + h) location.replace("#" + h); } catch (e) {}
}
function toOverview(keepPlaying) {
  cancelAnim(); closeInsp(); setMood(null);
  S.phase = "overview"; S.step = -1; S.msgI = 0; S.evRows = []; S.seqRows = []; S.comp = new Set();
  if (!keepPlaying) S.playing = false;
  $("#banner").innerHTML = "";
  setHash(S.A.id);
  renderSide(); renderTiles(); renderInfo(); renderEv(); renderSeq(false); renderHud(); nodeStates(null); updateControls();
  camera([], false);
}
function goStep(i, opts) {
  opts = opts || {};
  if (S.mode !== "explore") return;
  const a = S.A; cancelAnim(); closeInsp(); setMood(null);
  $("#banner").innerHTML = "";
  if (i < 0) return toOverview(true);
  if (i >= a.steps.length) return finish();
  S.step = i; S.phase = "step"; S.msgI = 0;
  S.evRows = []; S.seqRows = [];
  for (let j = 0; j < i; j++) { const r = rowsForStep(j); S.seqRows.push(...r.seq); S.evRows.push(...r.ev); }
  S.comp = i > 0 ? faultAfter(i - 1) : new Set();
  setHash(a.id + "-" + (i + 1));
  const f = focusSet(a.steps[i]);
  renderSide(); renderTiles(); renderInfo(); renderEv(); renderSeq(false); renderHud(); nodeStates(f); updateControls();
  camera([...f], false);
  const p = prog(a); if (i + 1 > p.max) { const gained = i + 1 - p.max; p.max = i + 1; saveProg(); later(() => award(10 * gained, "XP", nodePos([...f][0])), dur(500)); }
  if (opts.animate === false) { S.msgI = stepMsgs().length; stepDone(S.token, true); return; }
  later(() => runMsgs(!!opts.single), Math.max(dur(450), RM ? 0 : 800));  // let the camera settle first
}
function runMsgs(single) {
  const tok = S.token; S.busy = true; updateControls();
  const list = stepMsgs(), a = S.A, s = a.steps[S.step];
  if (!list.length) {
    const where = (s.focus || [])[0] || (s.fault || [])[0] || a.lanes[0];
    if (s.callout) { showCallout(s.callout, where, (s.fault || []).length ? "" : "info"); S.seqRows.push({type: "call", step: S.step, text: s.callout, cls: s.fault ? "" : "info"}); renderSeq(true); }
    later(() => { if (tok === S.token) stepDone(tok); }, dur(1300));
    return;
  }
  const next = () => {
    if (tok !== S.token) return;
    if (S.msgI >= list.length) { stepDone(tok); return; }
    const m = list[S.msgI];
    wiN("msg");
    S.seqRows.push({type: "msg", step: S.step, m}); renderSeq(true);
    animateMsg(m, () => {
      if (tok !== S.token) return;
      S.msgI++; updateMsgCards(); wiN("msgDone");
      if (single && S.msgI < list.length) { S.busy = false; updateControls(); return; }
      later(next, dur(280));
    });
  };
  next();
}
function stepDone(tok, instant) {
  if (tok !== S.token) return;
  const a = S.A, s = a.steps[S.step], before = S.evRows.length;
  S.busy = false;
  if (instant) { s.msgs.forEach(m => S.seqRows.push({type: "msg", step: S.step, m})); if (s.callout) S.seqRows.push({type: "call", step: S.step, text: s.callout, cls: s.fault ? "" : "info"}); }
  else if (s.callout && s.msgs.length) { S.seqRows.push({type: "call", step: S.step, text: s.callout, cls: s.fault ? "" : "info"}); }
  if (s.callout && s.msgs.length) showCallout(s.callout, (s.focus || [])[0] || (s.fault || [])[0] || s.msgs[s.msgs.length - 1].to, s.fault ? "" : "info");
  const ns = notesAt(a, S.step);
  ns.filter(d => d.kind === "fix").forEach(d => d.ev && S.evRows.push(d.ev));
  (s.evidence || []).forEach(e => S.evRows.push(e));
  ns.filter(d => d.kind !== "fix").forEach(d => d.ev && S.evRows.push(d.ev));
  ns.forEach((d, k) => {
    S.seqRows.push({type: "call", step: S.step, text: noteText(d), cls: d.kind === "fix" ? "good" : "warn"});
    const where = (s.fault || [])[0] || (s.focus || [])[0] || (s.msgs.length ? s.msgs[0].from : a.lanes[0]);
    if (k === 0) showCallout(noteText(d), where, d.kind === "fix" ? "good" : "warn");
    const pp = nodePos(where);
    if (pp && !instant) burst(pp[0], pp[1] - 30, 10, d.kind === "fix" ? ["#3ddc97", "#29e7ff"] : ["#ffb547", "#ffe14a"], 50);
    const p = prog(a); if (!p.blocks[d.id]) { p.blocks[d.id] = 1; saveProg(); award(d.kind === "fix" ? 150 : 20, d.kind === "fix" ? "FIXED" : "TRIED", pp); }
  });
  const newFault = (s.fault || []).filter(id => !S.comp.has(id));
  S.comp = faultAfter(S.step);
  if (newFault.length && !instant) {
    newFault.forEach(id => { const p = nodePos(id); if (!p) return; burst(p[0], p[1] + 20, 12, ["#ff3b4e", "#ff9a2e", "#ffe14a"], 48);  });
  }
  nodeStates(focusSet(s));
  renderEv(before); renderSeq(!instant); renderSide(); updateControls();
  if (S.playing) { if (window.WIG && WIG.guided()) { S.playing = false; updateControls(); } else later(() => { if (tok === S.token && S.playing) goStep(S.step + 1); }, dur(2400)); }
  wiN("stepDone");
}
function finish() {
  const a = S.A; cancelAnim(); closeInsp();
  const fx = fixOn(a);
  S.phase = "done"; S.playing = false;
  S.evRows = []; S.seqRows = [];
  for (let j = 0; j < a.steps.length; j++) { const r = rowsForStep(j); S.seqRows.push(...r.seq); S.evRows.push(...r.ev); }
  S.comp = faultAfter(a.steps.length - 1);
  setHash(a.id);
  $("#banner").innerHTML = fx
    ? `<div class="banner good">${("✔ Resolved: " + esc(fx.short))}</div>`
    : `<div class="banner bad">${("✖ " + esc(a.fail) + ": try a fix")}</div>`;
  renderSide(); renderTiles(); renderInfo(); renderEv(); renderSeq(false); renderHud(); nodeStates(null); updateControls();
  camera([], false);
  const p = prog(a), mid = S.vb ? [S.vb[0] + S.vb[2] / 2, S.vb[1] + S.vb[3] / 2] : null;
  if (!p.done) { p.done = true; saveProg(); award(50, "CLEAR", mid); }
  if (fx && !p.solved) { p.solved = true; saveProg(); award(100, "SOLVED", mid); }
  later(() => { if (fx) confetti(); else flash(); }, RM ? 0 : 450);
}
function updateControls() {
  queueMicrotask(() => wiN("controls"));
  const pb = $("#playBtn");
  if (S.mode === "analyst") {
    const k = S.kase, all = k && k.shown >= k.rows.length;
    pb.innerHTML = all ? `↺ New case` : S.playing ? `❚❚ Pause clues` : `▶ Resume clues`;
    $("#prevBtn").disabled = true; $("#nextBtn").disabled = !!all; $("#stepBtn").disabled = !!all;
    $("#spdBtn").textContent = S.speed + "×";
    return;
  }
  pb.innerHTML = S.phase === "done" ? `↺ Replay` : S.playing ? `❚❚ Pause` : `▶ ${S.phase === "overview" ? "Play" : "Play"}`;
  $("#prevBtn").disabled = S.phase === "overview";
  $("#nextBtn").disabled = S.phase === "done";
  $("#stepBtn").disabled = S.phase === "done" || S.busy;
  $("#spdBtn").textContent = S.speed + "×";
  $("#defCount").textContent = S.A ? defsOn(S.A).length : 0;
}
/* controls */
function playPause() {
  if (S.mode === "analyst") { const k = S.kase; if (k && k.shown >= k.rows.length) return startCase(); S.playing = !S.playing; updateControls(); if (S.playing) later(nextClue, dur(300)); else { S.timers.forEach(clearTimeout); S.timers = []; } return; }
  if (S.phase === "done") { S.playing = true; toOverview(true); later(() => goStep(0), dur(400)); updateControls(); return; }
  if (S.playing) { S.playing = false; updateControls(); return; }
  S.playing = true; updateControls();
  if (S.phase === "overview") return goStep(0);
  if (S.busy) return;
  if (S.msgI < stepMsgs().length) runMsgs(false);
  else goStep(S.step + 1);
}
function nextStep() {
  if (S.mode === "analyst") return nextClue(true);
  if (S.phase === "overview") return goStep(0);
  if (S.phase === "done") return;
  goStep(S.step + 1);
}
function prevStep() {
  if (S.mode === "analyst") return;
  if (S.phase === "overview") return;
  if (S.phase === "done") return goStep(S.A.steps.length - 1);
  if (S.step <= 0) return toOverview(false);
  goStep(S.step - 1);
}
function singleStep() {
  if (S.mode === "analyst") return nextClue(true);
  S.playing = false; updateControls();
  if (S.busy || S.phase === "done") return;
  if (S.phase === "overview") return goStep(0, {single: true});
  if (S.msgI < stepMsgs().length) return runMsgs(true);
  goStep(S.step + 1, {single: true});
}
function loadAttack(id, opts) {
  opts = opts || {};
  if (S.mode === "analyst") leaveAnalyst();
  const a = ATT.find(x => x.id === id) || ATT[0];
  S.A = a; applyRun(a); store.set(K.last, a.id);
  cancelAnim(); buildStage();
  toOverview(false);
  camera([], true);
  if (opts.closeDrawer) $("#side").classList.remove("open");
  if (opts.step !== undefined) goStep(opts.step);
}

/* ============================================================
   DIAGNOSE MODE — solve a ticket from the evidence alone
   ============================================================ */
function buildQuestions(a) {
  const others = shuffle(ATT.filter(x => x.id !== a.id)).slice(0, 3);
  const q1 = shuffle([a, ...others]).map(x => ({id: x.id, label: x.cause, ok: x.id === a.id}));
  const q2 = shuffle(a.triage.map((o, i) => ({id: String(i), label: o.t, ok: !!o.ok, why: o.why})));
  const q3 = shuffle(a.fixes).map(d => ({id: d.id, label: d.name, ok: d.kind === "fix", d}));
  return [q1, q2, q3];
}
function startCase() {
  if (S.mode === "explore") S.lastExplore = S.A ? S.A.id : null;
  cancelAnim(); closeInsp(); closeMenus(); setMood(null);
  const prev = S.kase ? S.kase.a.id : (S.A ? S.A.id : "");
  // deal cases from a shuffled deck so every ticket comes up before any repeats
  if (!S.caseBag || !S.caseBag.length) { S.caseBag = shuffle(ATT.map(x => x.id)); if (S.caseBag.length > 1 && S.caseBag[S.caseBag.length - 1] === prev) S.caseBag.unshift(S.caseBag.pop()); }
  const nextId = S.caseBag.pop(), a = ATT.find(x => x.id === nextId) || ATT[0];
  const rows = a.broken.flatMap(s => s.evidence || []);
  const stats = store.get(K.ana, {played: 0, solved: 0, best: 0});
  S.mode = "analyst"; S.A = a; S.playing = true; S.phase = "case"; S.step = -1;
  S.kase = {a, rows, shown: 0, n: stats.played + 1, ans: {}, pts: 0, q: buildQuestions(a), done: false, blips: []};
  S.evRows = [];
  $("#app").classList.add("ana"); $("#banner").innerHTML = "";
  renderTheme(); renderSide(); renderTiles(); renderHud(); renderInfo(); renderEv(); updateControls(); renderCase();
  later(() => nextClue(false), dur(700));
}
function nextClue(manual) {
  const k = S.kase; if (!k || S.mode !== "analyst") return;
  if (manual) { S.timers.forEach(clearTimeout); S.timers = []; }
  if (k.shown >= k.rows.length) return;
  const before = k.shown; k.shown++;
  k.blips.push([18 + Math.random() * 64, 18 + Math.random() * 64]);
  S.evRows = k.rows.slice(0, k.shown);
  renderEv(before); renderCase(true);  updateControls(); refreshCaseHeader();
  if (S.playing && k.shown < k.rows.length && k.ans[0] === undefined) later(() => nextClue(false), dur(4200));
}
function revealAll() {
  const k = S.kase; const before = k.shown;
  while (k.shown < k.rows.length) { k.shown++; k.blips.push([18 + Math.random() * 64, 18 + Math.random() * 64]); }
  S.evRows = k.rows.slice(); if (k.shown > before) { renderEv(before); renderCase(true); }
  S.timers.forEach(clearTimeout); S.timers = []; updateControls();
}
function answer(qi, id) {
  const k = S.kase; if (!k || k.ans[qi] !== undefined || (qi > 0 && k.ans[0] === undefined)) return;
  const opt = k.q[qi].find(o => o.id === id); if (!opt) return;
  k.ans[qi] = id;
  let pts = 0;
  if (opt.ok) pts = qi === 0 ? 100 + 40 * (k.rows.length - k.shown) : 100;
  k.pts += pts;
  if (pts) award(pts, qi === 0 ? "SOLVED" : "CORRECT");
  if (qi === 0) { k.ansShown0 = k.shown; revealAll(); }
  if (Object.keys(k.ans).length === 3 && !k.done) {
    k.done = true;
    const stats = store.get(K.ana, {played: 0, solved: 0, best: 0});
    stats.played++; if (k.q[0].find(o => o.id === k.ans[0]).ok) stats.solved++; stats.best = Math.max(stats.best, k.pts);
    store.set(K.ana, stats); updateControls();
  }
  renderCaseInfo(true); refreshCaseHeader();
}
function leaveAnalyst() {
  cancelAnim(); closeInsp();
  S.mode = "explore"; S.kase = null; S.playing = false;
  $("#app").classList.remove("ana"); $("#case").innerHTML = "";
  renderTheme();
}
function exitAnalyst(toId) {
  const id = toId || S.lastExplore || store.get(K.last, ATT[0].id);
  leaveAnalyst();
  loadAttack(id);
}
function caseHeader() {
  const k = S.kase, stats = store.get(K.ana, {played: 0, solved: 0, best: 0});
  return `<span class="h">Ticket #${String(k.n).padStart(3, "0")}</span><span class="tag">New ticket · Contoso service desk</span><span class="sp"></span><span class="tag">Solved ${stats.solved}/${stats.played} · best ${stats.best}</span><button class="back" data-act="exitAna">✕ Exit</button>`;
}
function refreshCaseHeader() { const h = document.querySelector("#case .case-h"); if (h) h.innerHTML = caseHeader(); const f = document.querySelector("#case .case-f"); if (f) f.innerHTML = caseFooter(); }
function caseFooter() {
  const k = S.kase, all = k.shown >= k.rows.length;
  return `<span>Clues <b>${k.shown}/${k.rows.length}</b></span><span class="sp"></span>${k.ans[0] === undefined ? `<span class="muted">Answer early for bonus points: +${40 * (k.rows.length - k.shown)}</span>` : ""}${all ? "" : `<button class="btn" data-act="clue">Next clue now ▶</button>`}`;
}
function renderCase(newClue) {
  const k = S.kase; if (!k) return;
  const feed = k.rows.slice(0, k.shown).map((r, i) => ({r, i})).reverse().map(({r, i}) => `<button class="clue sev-${r.sev} ${newClue && i === k.shown - 1 ? "new" : ""}" data-ev="${i}"><span class="badge">${SEVL[r.sev]}</span><span class="ct">${esc(r.title)}</span><span class="cs">${esc(r.t)} · ${esc(r.src)}</span></button>`).join("");
  const blips = k.blips.map((b, i) => { const r = k.rows[i]; return `<span class="blip sev-${r ? r.sev : "info"}" style="left:${b[0]}%;top:${b[1]}%"></span>`; }).join("");
  $("#case").innerHTML = `<div class="case">
    <div class="case-h">${caseHeader()}</div>
    <div class="case-b"><div class="radar-wrap"><div class="radar">${blips}</div><div class="radar-cap">Click a clue to inspect it</div></div>
      <div class="feed">${feed || `<div class="empty">Gathering the first clue…</div>`}</div></div>
    <div class="case-f">${caseFooter()}</div></div>`;
}
/* plain-English feedback for Diagnose answers */
function anaExplain(k, qi, ans, ok) {
  const a = k.a;
  const why = (h, body) => `<div class="why"><b>${h}</b> ${body}</div>`;
  if (qi === 0) {
    let h = `<b class="h2">${ok ? "Correct" : "Not this time"}${ok ? ` · +${100 + 40 * (k.rows.length - k.ansShown0)}` : ""}</b>It was <b>${esc(a.name)}</b>: ${esc(a.cause)}.`;
    h += why("The giveaways:", esc(a.tell));
    if (!ok) { const p = ATT.find(x => x.id === ans); if (p) h += why(`If it had been “${esc(p.cause)}”, you'd expect:`, esc(p.tell)); }
    return h;
  }
  if (qi === 1) {
    const best = k.q[1].find(o => o.ok), pk = k.q[1].find(o => o.id === ans);
    let h = `<b class="h2">${ok ? "Correct · +100" : "Not quite"}</b>Best call: <b>${esc(best.label)}</b>`;
    h += why("Why:", esc(best.why));
    if (!ok) h += why(`Why not “${esc(pk.label)}”?`, esc(pk.why));
    return h;
  }
  const best = k.q[2].find(o => o.ok), pickD = k.q[2].find(o => o.id === ans).d;
  let h = `<b class="h2">${ok ? "Correct · +100" : "Not quite"}</b>The fix: <b>${esc(best.label)}</b>.`;
  h += why("Why it works:", esc(best.d.result));
  if (!ok) h += why(`Why not “${esc(pickD.name)}”?`, esc(pickD.result));
  return h;
}
function renderCaseInfo(keepScroll) {
  const k = S.kase, box2 = $("#info"), top = box2.scrollTop;
  const qs = [
    ["What's the root cause?", "Answer before all the clues are in for bonus points."],
    ["How would you triage it?", "Priority = impact (how many people) × urgency (how badly it stops them working)."],
    ["Which fix actually works?", "The others are things people often try first."]
  ];
  const qHTML = (qi) => {
    const ans = k.ans[qi], locked = qi > 0 && k.ans[0] === undefined;
    const opts = k.q[qi].map(o => {
      let cls = "";
      if (ans !== undefined) { if (o.ok) cls = "ok"; else if (o.id === ans) cls = "bad"; }
      return `<button class="qopt ${cls}" data-ans="${qi}|${esc(o.id)}" ${ans !== undefined || locked ? "disabled" : ""}>${esc(o.label)}${o.sub ? `<small>${esc(o.sub)}</small>` : ""}</button>`;
    }).join("");
    let after = "";
    if (ans !== undefined) {
      const ok = k.q[qi].find(o => o.id === ans).ok;
      after = `<div class="box ${ok ? "good" : "bad"}">${anaExplain(k, qi, ans, ok)}</div>`;
    }
    return `<div class="qsec ${locked ? "locked" : ""}"><div class="kick">${qi + 1}. ${qs[qi][0]}</div><div class="muted qhint">${qs[qi][1]}</div>${opts}${after}</div>`;
  };
  const done = k.done ? `<div class="box good"><b class="h2">Ticket closed</b>You scored <b>${k.pts}</b> points on this ticket.</div>
      <div class="row"><button class="btn pri" data-act="watch">▶ Watch the replay</button><button class="btn" data-act="newcase">Next ticket ▶</button></div>` : "";
  box2.innerHTML = `<div class="ph"><span class="h">Diagnose mode</span><button class="back" data-act="exitAna">✕ Exit</button></div>
    <div class="ib2 ${keepScroll ? "" : "fx-in"}"><p class="para">A new ticket has come in. The clues arrive one at a time: ticket notes, logs and admin screens. Work out what's wrong from the evidence alone.</p>
    <div class="ticket"><div class="tk-h"><b>${esc(k.a.ticket.ref)}</b><span>${esc(k.a.ticket.from)}</span></div><p>“${esc(k.a.ticket.text)}”</p></div>
    ${qHTML(0)}${qHTML(1)}${qHTML(2)}${done}</div>`;
  box2.scrollTop = keepScroll ? top : 0;
}

/* ============================================================
   REVISION CARD + ABOUT
   ============================================================ */
function cardData(a) {
  const keyEv = a.broken.flatMap(s => s.evidence || []).filter(e => e.sev === "err" || e.sev === "clue").slice(0, 4);
  return {keyEv, fix: a.fixes.find(d => d.kind === "fix"), herrings: a.fixes.filter(d => d.kind === "herring")};
}
function openCard() {
  const a = S.A; if (!a) return;
  const {keyEv, fix, herrings} = cardData(a);
  $("#modal").innerHTML = `<div class="scrim" data-act="closeModal"><div class="modal wide"><div class="mh"><span class="h">Revision card</span><button class="iconbtn" data-act="closeModal">✕</button></div>
    <div class="rcard" id="rcard">
      <div class="rc-top"><div><div class="rc-kick">${esc(catName(a))} · ${esc(a.impact)}</div><div class="rc-title">${esc(a.name)}</div><div class="rc-sub">${esc(a.sub)}</div></div><div class="rc-brand">TICKETWALK · BY DEAN BAKER</div></div>
      <p class="rc-sum"><b>The ticket:</b> “${esc(a.ticket.text)}”<br><b>Root cause:</b> ${esc(a.cause)}.<br><b>Verify:</b> ${esc(bestOf(a.verify).t)}</p>
      <div class="rc-grid">
        <div><h4>What happens</h4><ol>${a.broken.map(s => `<li><b>${esc(s.title)}</b> <span>${esc(PH[s.ph - 1])}</span></li>`).join("")}</ol></div>
        <div><h4>Clues to look for</h4><ul>${keyEv.map(e => `<li>${esc(e.title)} <span>(${esc(e.src)})</span></li>`).join("")}</ul></div>
        <div><h4>How to check it</h4><ul>${a.debrief.check.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
        <div><h4>The fix</h4><ul><li><b>${esc(fix.name)}</b></li>${a.debrief.prevent.map(x => `<li>${esc(x)}</li>`).join("")}</ul><h4 style="margin-top:10px">Red herrings</h4><ul>${herrings.map(h => `<li>${esc(h.name)}</li>`).join("")}</ul></div>
      </div>
      <div class="rc-note"><h4>A good closing note</h4><p>${esc(bestOf(a.notes).t)}</p></div>
      <div class="rc-foot"><span><b>Priority:</b> ${esc(bestOf(a.triage).t)}</span><span><b>Systems:</b> ${a.systems.map(esc).join(", ")}</span></div>
    </div>
    <div class="rc-actions"><button class="btn pri" data-act="print" ${FRAMED ? "disabled" : ""}>🖨 Print / save as PDF</button><button class="btn" data-act="copycard">📋 Copy as text</button>${FRAMED ? `<span class="muted small">Printing works on your hosted copy; copying works everywhere.</span>` : ""}</div>
  </div></div>`;
}
function cardText(a) {
  const {keyEv, fix, herrings} = cardData(a);
  const L = [`${a.name.toUpperCase()}: ${a.sub}`, `${catName(a)} · ${a.impact}`, "", `Ticket: "${a.ticket.text}"`, `Root cause: ${a.cause}.`, `Verify: ${bestOf(a.verify).t}`, `Priority: ${bestOf(a.triage).t}`, "", "WHAT HAPPENS"];
  a.broken.forEach((s, i) => L.push(`${i + 1}. ${s.title} (${PH[s.ph - 1]})`));
  L.push("", "CLUES TO LOOK FOR"); keyEv.forEach(e => L.push(`- ${e.title} (${e.src})`));
  L.push("", "HOW TO CHECK IT"); a.debrief.check.forEach(x => L.push(`- ${x}`));
  L.push("", "THE FIX", `- ${fix.name}`); a.debrief.prevent.forEach(x => L.push(`- ${x}`));
  L.push("", "RED HERRINGS"); herrings.forEach(h => L.push(`- ${h.name}`));
  L.push("", "A GOOD CLOSING NOTE", bestOf(a.notes).t, "", `Systems: ${a.systems.join(", ")}`, "", "Ticketwalk by Dean Baker · © 2026 Dean Baker");
  return L.join("\n");
}
function printCard() {
  if (FRAMED) return toast("Printing works on your hosted copy");
  document.body.classList.add("printing");
  const off = () => { document.body.classList.remove("printing"); window.removeEventListener("afterprint", off); };
  window.addEventListener("afterprint", off);
  try { window.print(); } catch (e) { toast("Printing isn't available here"); }
  setTimeout(off, 1500);
}
function openAbout() {
  const nF = ATT.reduce((s, a) => s + a.fixes.length, 0), nE = ATT.reduce((s, a) => s + a.broken.reduce((t, x) => t + (x.evidence || []).length, 0), 0);
  $("#modal").innerHTML = `<div class="scrim" data-act="closeModal"><div class="modal"><div class="mh"><span class="h">About</span><button class="iconbtn" data-act="closeModal">✕</button></div>
    <div class="about"><img class="ab-logo" src="../shared/brand/ticketwalk-logo-640.webp" alt="Ticketwalk logo: a magnifying glass looking over a busy service desk" width="240" height="240"><div class="ab-by">Made by Dean Baker</div>
      <p>Work real service desk tickets step by step. See what's actually going on behind the "it's not working", read the evidence the desk would see, try the fixes (including the ones people wrongly try first) and learn which one actually works.</p>
      <ul><li><b>${ATT.length}</b> tickets with <b>${nF}</b> fixes to try, and only one right answer each</li>
        <li><b>${nE}</b> pieces of evidence: ticket notes, sign-in and audit logs, admin centre screens and PowerShell output</li>
        <li><b>Your call:</b> verify the caller and set the priority before you dig in, then pick the closing note that helps the next person</li>
        <li><b>Diagnose mode:</b> work out the cause and the priority from the clues alone</li>
        <li>The seven stages of a ticket, from logged to closed</li>
        <li>Plain-English explanations for every step, with the technical detail one click away</li>
        <li>Two looks: dark and light</li></ul>
      <p class="muted small">Part of Walking <i class="itr">IT</i>, alongside Cloudwalk, Packetwalk and Breachwalk. Free, no sign-up, no cookies, no tracking: your progress stays in your browser. Every company, person, device, IP address and domain in the tickets is made up, using private and documentation address ranges. Priorities follow a common impact × urgency matrix; your service desk's own matrix and SLAs come first. Commands and admin centre paths reflect Microsoft 365 and Windows Server as of late 2026, but they change, so check against your own systems. © 2026 Dean Baker. All rights reserved. Not affiliated with Microsoft or any other vendor mentioned.</p>
      <div class="row"><button class="btn pri" data-act="closeModal">Got it</button><button class="btn" data-act="keysFromAbout">⌨ Shortcuts</button></div></div></div></div>`;
}

/* ============================================================
   MENUS, PALETTE, SHORTCUTS
   ============================================================ */
function closeMenus() { ["#themeMenu", "#defMenu", "#spdMenu"].forEach(s => $(s).innerHTML = ""); }
function themeMenu() {
  if ($("#themeMenu").innerHTML) return closeMenus();
  closeMenus();
  $("#themeMenu").innerHTML = `<div class="menu">${THEMES.map(([k, l, c]) => `<button data-theme-set="${k}" class="${S.theme === k ? "on" : ""}"><span class="sw" style="background:${c}"></span>${l}${S.theme === k ? " ✓" : ""}</button>`).join("")}</div>`;
}
function setTheme(k) {
  S.theme = k; store.set(K.theme, k); store.set("walkingit:theme", k); closeMenus(); renderTheme();
  if (S.mode === "analyst") { renderCase(); renderInfo(); renderEv(); renderSide(); renderTiles(); updateControls(); return; }
  const keep = {phase: S.phase, step: S.step};
  buildStage();
  if (keep.phase === "overview") toOverview(false);
  else if (keep.phase === "done") finish();
  else goStep(keep.step, {animate: false});
  camera(keep.phase === "step" ? [...focusSet(S.A.steps[S.step])] : [], true);
}
function defMenu() {
  if (S.mode !== "explore") return;
  if ($("#defMenu").innerHTML) return closeMenus();
  closeMenus();
  $("#defMenu").innerHTML = `<div class="menu" style="width:340px;left:auto;right:0"><div class="kick" style="padding:4px 6px 0">Switch one on, then replay. Only one works.</div>${defsHTML(S.A)}</div>`;
}
function spdMenu() {
  if ($("#spdMenu").innerHTML) return closeMenus();
  closeMenus();
  $("#spdMenu").innerHTML = `<div class="menu" style="min-width:120px;bottom:calc(100% + 6px);top:auto">${SPEEDS.map(s => `<button data-spd="${s}" class="${S.speed === s ? "on" : ""}">${s}×</button>`).join("")}</div>`;
}
function toggleDef(id) {
  const a = S.A; if (!S.defs[a.id] || typeof S.defs[a.id] !== "object") S.defs[a.id] = {};
  S.defs[a.id][id] = !S.defs[a.id][id]; store.set(K.defs, S.defs);
  const d = a.fixes.find(x => x.id === id);
  applyRun(a);
  const on = S.defs[a.id][id];
  toast(on ? `${d.short} switched on. Press Play to try it` : `${d.short} off`);
  const menuOpen = !!$("#defMenu").innerHTML;
  toOverview(false);
  if (menuOpen) { $("#defMenu").innerHTML = ""; defMenu(); }
}
function setSpeed(s) { S.speed = s; store.set(K.speed, s); closeMenus(); updateControls(); }
function cycleSpeed(dir) { const i = SPEEDS.indexOf(S.speed); setSpeed(SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, i + dir))]); }
function setView(v) {
  S.view = v; store.set(K.view, v);
  $("#stage").classList.toggle("seqv", v === "seq");
  $("#vNet").classList.toggle("on", v === "net"); $("#vSeq").classList.toggle("on", v === "seq");
  if (!S.A || S.mode !== "explore") return;
  if (v === "seq") renderSeq(false); else camera(S.phase === "step" ? [...focusSet(S.A.steps[S.step])] : [], true);
}
let palSel = 0, palItems = [];
function openPalette() {
  $("#modal").innerHTML = `<div class="scrim" data-act="closeModal"><div class="modal pal"><input id="palIn" placeholder="Search tickets, steps or commands…" autocomplete="off"><div class="pres" id="pres"></div></div></div>`;
  const inp = $("#palIn"); inp.focus(); palSel = 0; palSearch("");
  inp.oninput = () => { palSel = 0; palSearch(inp.value); };
}
function palSearch(q) {
  q = q.trim().toLowerCase(); palItems = [];
  if (!q || "diagnose mode detective case".includes(q)) palItems.push({ana: true, k: "Diagnose mode", t: "Solve a ticket from the clues", d: "Evidence only"});
  ATT.forEach(a => {
    const hay = (a.name + " " + a.sub + " " + a.systems.join(" ") + " " + a.cause + " " + a.ticket.text + " " + a.summary).toLowerCase();
    if (!q || hay.includes(q)) palItems.push({a: a.id, step: -1, k: a.name, t: a.sub, d: catName(a)});
    if (q) a.broken.forEach((s, i) => { if ((s.title + " " + s.sub + " " + s.what + " " + s.tech + " " + (s.cmds ? s.cmds.win + " " + (s.cmds.nix || "") : "")).toLowerCase().includes(q)) palItems.push({a: a.id, step: i, k: a.name + " · " + (i + 1), t: s.title, d: s.sub}); });
  });
  palItems = palItems.slice(0, 40);
  $("#pres").innerHTML = palItems.length ? palItems.map((p, i) => `<button class="${i === palSel ? "on" : ""}" data-pi="${i}"><span class="pk">${esc(p.k)}</span><span><span class="pt">${esc(p.t)}</span> <span class="pd">— ${esc(p.d)}</span></span></button>`).join("") : `<div class="empty">No matches.</div>`;
  const on = $("#pres .on"); if (on) on.scrollIntoView({block: "nearest"});
}
function palGo(i) {
  const p = palItems[i]; if (!p) return;
  closeModal();
  if (p.ana) return startCase();
  if (S.mode !== "explore" || !S.A || S.A.id !== p.a) loadAttack(p.a, {closeDrawer: true});
  if (p.step >= 0) { if (isFixed(S.A)) { S.defs[S.A.id] = {}; store.set(K.defs, S.defs); applyRun(S.A); toOverview(false); } goStep(p.step); }
}
function openKeys() {
  const rows = (h, list) => `<h4>${h}</h4>` + list.map(([k, d]) => `<div><span>${d}</span><span>${k.split(" ").map(x => `<kbd>${x}</kbd>`).join(" ")}</span></div>`).join("");
  $("#modal").innerHTML = `<div class="scrim" data-act="closeModal"><div class="modal"><div class="mh"><span class="h">Keyboard shortcuts</span><button class="iconbtn" data-act="closeModal">✕</button></div><div class="keys">
    <div style="display:block">${rows("Playback", [["Space", "Play or pause"], ["→", "Next step / next clue"], ["←", "Previous step"], ["S", "One message at a time"], ["1 – 9", "Go to step"], ["[ ]", "Slower / faster"], ["Esc", "Back to overview"]])}${rows("Modes", [["A", "Diagnose mode"], ["B", "Fixes"]])}</div>
    <div style="display:block">${rows("View", [["V", "Network / sequence"], ["D", "Diagram only"], ["L", "Show / hide the list"], ["F", "Fullscreen"], ["T", "Change theme"]])}${rows("Find", [["Ctrl K", "Search"], ["N P", "Next / previous ticket"], ["?", "These shortcuts"]])}${rows("Evidence inspector", [["← →", "Previous / next item"], ["Esc", "Close it"]])}</div>
  </div></div></div>`;
}
function closeModal() { $("#modal").innerHTML = ""; }
function reframe() { setTimeout(() => { if (!S.A || S.mode !== "explore") return; camera(S.phase === "step" ? [...focusSet(S.A.steps[S.step])] : [], false); if (S.view === "seq") renderSeq(false); }, 60); }
function toggleList() {
  if (window.innerWidth <= 1050) { $("#side").classList.toggle("open"); return; }
  $("#app").classList.toggle("nolist"); $("#menuBtn").classList.toggle("on", !$("#app").classList.contains("nolist"));
  reframe();
}
function toggleDia() { $("#app").classList.toggle("dia"); $("#diaBtn").classList.toggle("on", $("#app").classList.contains("dia")); reframe(); }
function fullscreen() { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => toast("Fullscreen isn't available here")); } catch (e) { toast("Fullscreen isn't available here"); } }
function toggleAnalyst() { if (S.mode === "analyst") exitAnalyst(); else startCase(); }

/* ============================================================
   EVENTS
   ============================================================ */
document.addEventListener("click", e => {
  const t = e.target.closest("[data-act],[data-a],[data-cat],[data-step],[data-def],[data-theme-set],[data-spd],[data-pi],[data-ev],[data-ans],[data-qtab],[data-call]");
  if (!e.target.closest(".dd")) closeMenus();
  if ($("#side").classList.contains("open") && !e.target.closest("#side") && !e.target.closest("#menuBtn")) $("#side").classList.remove("open");
  if (!t) return;
  if (t.dataset.a) return loadAttack(t.dataset.a, {closeDrawer: true});
  if (t.dataset.cat) { S.cat = t.dataset.cat; return renderSide(); }
  if (t.dataset.step !== undefined && t.closest(".steps")) return goStep(+t.dataset.step);
  if (t.dataset.def) return toggleDef(t.dataset.def);
  if (t.dataset.themeSet) return setTheme(t.dataset.themeSet);
  if (t.dataset.spd) return setSpeed(+t.dataset.spd);
  if (t.dataset.pi !== undefined) return palGo(+t.dataset.pi);
  if (t.dataset.ev !== undefined) return openInsp(+t.dataset.ev);
  if (t.dataset.ans) { const [qi, ...rest] = t.dataset.ans.split("|"); return answer(+qi, rest.join("|")); }
  if (t.dataset.call) { const [cq, ci] = t.dataset.call.split("|"); return answerCall(cq, ci === "reset" ? "reset" : +ci); }
  if (t.dataset.qtab) { S.ctab = t.dataset.qtab; store.set(K.cmd, S.ctab); S.copen = true; return refreshC(); }
  const act = t.dataset.act;
  if (act === "closeModal") { if (e.target === t || t.classList.contains("iconbtn") || t.classList.contains("btn")) closeModal(); return; }
  if (act === "play") { S.playing = true; updateControls(); return goStep(0); }
  if (act === "overview") return toOverview(false);
  if (act === "next") return nextStep();
  if (act === "replay") return playPause();
  if (act === "nextAttack") { const i = ATT.indexOf(S.A); return loadAttack(ATT[(i + 1) % ATT.length].id); }
  if (act === "ip") return openInsp(S.insp - 1);
  if (act === "in") return openInsp(S.insp + 1);
  if (act === "ix") return closeInsp();
  if (act === "exitAna") return exitAnalyst();
  if (act === "newcase") return startCase();
  if (act === "watch") { const id = S.kase.a.id; exitAnalyst(id); S.playing = true; updateControls(); return goStep(0); }
  if (act === "clue") return nextClue(true);
  if (act === "card") return openCard();
  if (act === "print") return printCard();
  if (act === "copycard") return copyText(cardText(S.A), "Revision card copied");
  if (act === "qcopy") { const q = $("#qtext"); return q && copyText(q.textContent, "Query copied"); }
  if (act === "copylink") return copyText(location.href, "Link copied");
  if (act === "keysFromAbout") return openKeys();
});
document.addEventListener("toggle", e => { if (!e.target.classList) return; if (e.target.classList.contains("qbox")) S.copen = e.target.open; if (e.target.classList.contains("tech")) { S.techOpen = e.target.open; store.set(K.tech, S.techOpen); } }, true);
$("#playBtn").onclick = playPause; $("#nextBtn").onclick = nextStep; $("#prevBtn").onclick = prevStep; $("#stepBtn").onclick = singleStep;
$("#resetBtn").onclick = () => S.mode === "analyst" ? startCase() : toOverview(false);
$("#spdBtn").onclick = spdMenu; $("#themeBtn").onclick = themeMenu; $("#defBtn").onclick = defMenu;
$("#vNet").onclick = () => setView("net"); $("#vSeq").onclick = () => setView("seq");
$("#searchBtn").onclick = openPalette; $("#keysBtn").onclick = openKeys; $("#menuBtn").onclick = toggleList;
$("#diaBtn").onclick = toggleDia; $("#fsBtn").onclick = fullscreen; $("#anaBtn").onclick = toggleAnalyst; $("#aboutBtn").onclick = openAbout;
document.addEventListener("keydown", e => {
  const tg = (e.target.tagName || "").toUpperCase();
  if ($("#modal").innerHTML) {
    if (e.key === "Escape") return closeModal();
    if ($("#palIn")) {
      if (e.key === "ArrowDown") { e.preventDefault(); palSel = Math.min(palItems.length - 1, palSel + 1); palSearch($("#palIn").value); }
      else if (e.key === "ArrowUp") { e.preventDefault(); palSel = Math.max(0, palSel - 1); palSearch($("#palIn").value); }
      else if (e.key === "Enter") { e.preventDefault(); palGo(palSel); }
    }
    return;
  }
  if (tg === "INPUT" || tg === "TEXTAREA" || e.altKey) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); return openPalette(); }
  if (e.ctrlKey || e.metaKey) return;
  const k = e.key, l = k.toLowerCase();
  if (S.insp >= 0) {
    if (k === "Escape") return closeInsp();
    if (k === "ArrowLeft") return openInsp(S.insp - 1);
    if (k === "ArrowRight") return openInsp(S.insp + 1);
  }
  if (k === " ") { e.preventDefault(); return playPause(); }
  if (k === "ArrowRight") { e.preventDefault(); return nextStep(); }
  if (k === "ArrowLeft") { e.preventDefault(); return prevStep(); }
  if (k === "Escape") { closeMenus(); $("#side").classList.remove("open"); return S.mode === "analyst" ? null : toOverview(false); }
  if (l === "a") return toggleAnalyst();
  if (l === "s") return singleStep();
  if (/^[1-9]$/.test(k)) { const i = +k - 1; if (S.mode === "explore" && S.A && i < S.A.steps.length) goStep(i); return; }
  if (k === "[") return cycleSpeed(-1);
  if (k === "]") return cycleSpeed(1);
  if (l === "v") return setView(S.view === "net" ? "seq" : "net");
  if (l === "d") return toggleDia();
  if (l === "l") return toggleList();
  if (l === "f") return fullscreen();
  if (l === "t") { const i = THEMES.findIndex(x => x[0] === S.theme); return setTheme(THEMES[(i + 1) % THEMES.length][0]); }
  if (l === "b") return defMenu();
  if (l === "n" || l === "p") { const i = Math.max(0, ATT.indexOf(S.A)); return loadAttack(ATT[(i + (l === "n" ? 1 : ATT.length - 1)) % ATT.length].id); }
  if (k === "?" || k === "/") { e.preventDefault(); return k === "/" ? openPalette() : openKeys(); }
});
let rsz;
window.addEventListener("resize", () => { clearTimeout(rsz); rsz = setTimeout(() => { if (!S.A || S.mode !== "explore") return; camera(S.phase === "step" ? [...focusSet(S.A.steps[S.step])] : [], true); if (S.view === "seq") renderSeq(false); }, 120); });

/* ============================================================
   ROUTING: #lockout opens a ticket, #lockout-3 opens step 3
   ============================================================ */
function parseHash(h) {
  const m = (h || "").match(/^#([a-z0-9-]+)$/); if (!m) return null;
  if (ATT.some(a => a.id === m[1])) return {id: m[1]};
  const s = m[1].match(/^(.+)-(\d{1,2})$/);
  if (s) { const a = ATT.find(x => x.id === s[1]); if (a && +s[2] >= 1 && +s[2] <= a.steps.length) return {id: a.id, step: +s[2] - 1}; }
  return null;
}
function route() {
  const r = parseHash(location.hash);
  if (!r) return false;
  loadAttack(r.id, r.step !== undefined ? {step: r.step} : {});
  return true;
}
window.addEventListener("hashchange", () => { if (location.hash.slice(1) === S.curHash) return; route(); });

/* ============================================================
   BOOT
   ============================================================ */
window.TICKETWALK = Object.freeze({name: "Ticketwalk", author: "Dean Baker", copyright: "© 2026 Dean Baker. All rights reserved."});
try { console.log("%cTICKET%cWALK%c  by Dean Baker · © 2026", "font:700 14px monospace;color:#6ea8ff", "font:italic 700 14px monospace;color:#ff5a6e", "font:12px monospace;color:#8193b2"); } catch (e) {}

/* ============================================================
   WALKING IT: hooks for the shared "What's happening" box (shared/guide.js)
   ============================================================ */
function wiN(t) { try { if (window.WIG) window.WIG.on(t); } catch (e) { console.error(e); } }
window.WI_ENGINE = {
  walk: "ticketwalk", S,
  intro: a => a.intro,
  story: (a, i) => a.steps[i].what,
  more: (a, i) => a.steps[i].tech,
  msgs: () => S.phase === "step" && S.A ? stepMsgs() : [],
  node: id => S.A && S.A.nodeMap[id],
  notes: (a, i) => notesAt(a, i).map(d => ({kind: d.kind, name: d.name, short: d.short, result: d.result})),
  blocked: () => null,
  gKey: (a, i) => { if (!isFixed(a)) return {set: "steps", i}; const src = (a.fixed || [])[i]; if (typeof src === "number") return {set: "steps", i: src}; if (src && src.use !== undefined) return {set: "steps", i: src.use}; return {set: "fixed", i}; },
  runLabel: a => isFixed(a) ? " · with the fix" : "",
  anaName: () => "Diagnose mode",
  fixInfo: a => { const on = defsOn(a); if (!on.length) return null; const fx = fixOn(a); return {icon: "🔧", label: fx ? "Fix switched on" : "Tried so far", text: on.map(d => d.name).join(", ") + ". " + "Press Start to see what changes."}; },
  outcome: a => { const fx = fixOn(a), hs = defsOn(a).filter(d => d.kind === "herring"); return fx
    ? {title: "Fixed", text: `${fx.name}. ${fx.result}`, grand: "Sorted. Like finding the switch that had been knocked off and flicking it back on: everything works again, and now you know where to look next time.", next: "The debrief on the right shows how to check it and how to stop it happening again."}
    : {title: "Still broken", text: `It breaks at the "${PH[a.stage - 1]}" stage.` + (hs.length ? " The fixes you tried didn't touch the real cause." : ""), grand: "Still not working. Like a telly with no picture: until you find what's actually unplugged, pressing more buttons won't help.", next: "Switch on a fix (the Fixes button above the map), then Replay. Only one of them is the real fix."}; },
  cont() { if (S.mode !== "explore") return; if (S.phase === "done") return playPause(); if (S.phase === "overview") { S.playing = true; updateControls(); return goStep(0); } if (S.busy) return; S.playing = true; updateControls(); if (S.msgI < stepMsgs().length) return runMsgs(false); nextStep(); },
  replay() { if (S.phase === "done") playPause(); },
  pause() { S.playing = false; updateControls(); }
};

window.__tw = {S, ATT, answerCall, bestOf, renderInfo, applyRun, isFixed, fixOn, goStep, finish, toOverview, loadAttack, setTheme, toggleDef, playPause, openInsp, setView, singleStep, nextStep,
  startCase, answer, nextClue, exitAnalyst, openCard, openAbout, cardText, route, parseHash};
renderTheme();
setView(S.view);
if (!route()) loadAttack(store.get(K.last, ATT[0].id));
})();
