/* Walking IT: IT Office. Built from tools/it-office/it-office.html by tools/build-it-office.mjs; edit the source, not this file.
   Created by Dean Baker. © 2026 Dean Baker. All rights reserved. */
// follow the theme the visitor picked elsewhere on Walking IT (an old pixel-arcade save shows dark)
try { const v = JSON.parse(localStorage.getItem('walkingit:theme') || 'null'); if (v === 'light' || v === 'dark' || v === 'pixel') document.documentElement.dataset.theme = v === 'pixel' ? 'dark' : v; } catch(e){}
{
/* ---------- data ---------- */
const KEY = 'itoffice:v1';
const esc = t => String(t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $ = id => document.getElementById(id);
const clone = o => JSON.parse(JSON.stringify(o));
const hhmm = t => String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
const ME = {name:'Alex Morgan', first:'Alex', upn:'alex.morgan@contoso.com', adm:'adm-alex.morgan@contoso.com'};
const OS = ['off', 'region', 'network', 'signin', 'pwd', 'mfa', 'esp', 'pin', 'desktop'];
const fresh = () => ({
  dev:null,                 // 'laptop' or 'desktop'
  plug:{},                  // cable -> socket
  psu:false,                // desktop: the switch on the back of the power supply
  on:false,                 // the computer is switched on
  os:'off',                 // how far setup has got (see OS)
  region:null, kbd:null,    // 'uk' / 'us' / 'ie'
  acct:null,                // 'me' (everyday account) or 'adm' (admin account) used to set the PC up
  pwd:null,                 // 'words', 'sticky' or 'reuse'
  mfa:null,                 // 'app', 'sms' or 'skip'
  esp:0, pin:false,
  kfm:null,                 // OneDrive folder backup: true, false (said not now) or null (not asked yet)
  roles:null,               // where the admin roles went: 'adm' or 'me'
  askedGA:false,            // asked Kim for Global Admin (she said no)
  hs:false,                 // headset tested, so the phone app uses it
  locked:false, away:false, // away: walked off and left it unlocked
  skipped:false,
  t:8 * 60,                 // the time of day in the story, in minutes: it only moves when you do something
  win:'kim',                // which window is open on the desktop
  shift:null,               // the shift, once it starts
  fu:{}                     // follow-ups: things that come back later
});
let S = fresh(), H = [], hold = null, pick = null, tab = 'room', msg = '';

/* the cables you plug in at the desk, and the sockets they can go into */
const CABLES = {
  brick:{name:'the dock\u2019s power adapter', short:'Dock power', say:'the dock\u2019s power adapter', kind:'power', dev:'laptop'},
  host:{name:'the dock\u2019s USB-C cable', short:'Dock cable', say:'the dock cable', kind:'usbc', dev:'laptop'},
  pwr:{name:'the computer\u2019s power cable', short:'PC power', say:'the PC\u2019s power cable', kind:'power', dev:'desktop'},
  dpA:{name:'Monitor A\u2019s DisplayPort cable', short:'Monitor A', say:'Monitor A', kind:'dp'},
  dpB:{name:'Monitor B\u2019s DisplayPort cable', short:'Monitor B', say:'Monitor B', kind:'dp'},
  lan:{name:'the blue network cable', short:'Network', say:'the network cable', kind:'lan'},
  rx:{name:'the keyboard and mouse receiver', short:'Keyboard receiver', say:'the keyboard receiver', kind:'usb'},
  hs:{name:'the headset\u2019s USB plug', short:'Headset', say:'the headset', kind:'usb'}
};
const SOCKETS = {
  m3:{name:'desk power socket 3', kind:'power'}, m4:{name:'desk power socket 4', kind:'power'}, f2:{name:'floor box power socket 2', kind:'power'},
  a12:{name:'floor data port A12', kind:'lan'}, a13:{name:'floor data port A13', kind:'lan'},
  tb:{name:'the laptop\u2019s USB-C port with the lightning and screen symbols', kind:'usbc', dev:'laptop'},
  uc:{name:'the laptop\u2019s plain USB-C port', kind:'usbc', dev:'laptop'},
  lua:{name:'the laptop\u2019s USB-A port', kind:'usb', dev:'laptop'},
  d1:{name:'dock DisplayPort 1', kind:'dp', dev:'laptop'}, d2:{name:'dock DisplayPort 2', kind:'dp', dev:'laptop'},
  du1:{name:'dock USB-A port 1', kind:'usb', dev:'laptop'}, du2:{name:'dock USB-A port 2', kind:'usb', dev:'laptop'},
  g1:{name:'graphics card DisplayPort 1', kind:'dp', dev:'desktop'}, g2:{name:'graphics card DisplayPort 2', kind:'dp', dev:'desktop'}, g3:{name:'graphics card DisplayPort 3', kind:'dp', dev:'desktop'},
  gh:{name:'graphics card HDMI port', kind:'hdmi', dev:'desktop'},
  mdp:{name:'motherboard DisplayPort', kind:'dp', dev:'desktop'}, mh:{name:'motherboard HDMI port', kind:'hdmi', dev:'desktop'},
  u1:{name:'USB port 1', kind:'usb', dev:'desktop'}, u2:{name:'USB port 2', kind:'usb', dev:'desktop'}, u3:{name:'USB port 3', kind:'usb', dev:'desktop'}, u4:{name:'USB port 4', kind:'usb', dev:'desktop'}
};
const devCables = s => s.dev === 'laptop' ? ['brick', 'host', 'dpA', 'dpB', 'lan', 'rx', 'hs'] : s.dev === 'desktop' ? ['pwr', 'dpA', 'dpB', 'lan', 'rx', 'hs'] : [];
const plugged = (s, sock) => Object.keys(s.plug).find(c => s.plug[c] === sock) || null;
/* what works, worked out from the cabling */
const dockOn = s => s.dev === 'laptop' && !!s.plug.brick;
const dockWorks = s => dockOn(s) && !!s.plug.host;                  // both USB-C ports carry data
const charging = s => dockOn(s) && s.plug.host === 'tb';             // only the lightning port takes power and screens
const pcPower = s => s.dev === 'laptop' || (s.dev === 'desktop' && !!s.plug.pwr && s.psu);
const usbOk = (s, c) => { const p = s.plug[c]; if (!p) return false; if (s.dev === 'desktop') return /^u\d$/.test(p); return p === 'lua' || (/^du\d$/.test(p) && dockWorks(s)); };
const netOk = s => s.plug.lan === 'a12' && (s.dev === 'desktop' || dockWorks(s));
const monWired = (s, c) => { const p = s.plug[c]; if (!p) return false; return s.dev === 'desktop' ? /^g\d$/.test(p) : /^d\d$/.test(p) && charging(s); };
const monOn = (s, c) => s.on && monWired(s, c);
const kbOk = s => s.dev === 'laptop' || usbOk(s, 'rx');
const hsOk = s => usbOk(s, 'hs');
const osAt = (s, stage) => OS.indexOf(s.os) >= OS.indexOf(stage);
const signedIn = s => s.os === 'desktop';
const wiredDone = s => !!s.dev && devCables(s).every(c => s.plug[c]);

/* ---------- sound: synthesised, off unless switched on ---------- */
let AC = null, soundOn = false;
try { soundOn = localStorage.getItem(KEY + ':sound') === 'on'; } catch(e){}
function ac(){ if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AC = new C(); } if (AC.state === 'suspended') AC.resume(); return AC; }
function tone(f, d, type, g, at = 0){ const a = ac(); if (!a) return; const o = a.createOscillator(), v = a.createGain(), t = a.currentTime + at; o.type = type; o.frequency.value = f; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .01); v.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(v).connect(a.destination); o.start(t); o.stop(t + d + .05); }
function hiss(d, f, q, shape, at = 0){ const a = ac(); if (!a) return; const n = a.createBufferSource(), b = a.createBuffer(1, Math.ceil(a.sampleRate * d), a.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; n.buffer = b; const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const v = a.createGain(), t = a.currentTime + at; v.gain.setValueAtTime(0, t); shape(v.gain, t); n.connect(bp).connect(v).connect(a.destination); n.start(t); n.stop(t + d); }
const blip = (pk, dur) => (g, t) => { g.linearRampToValueAtTime(pk, t + .005); g.exponentialRampToValueAtTime(.0001, t + dur); };
function snd(k){
  if (!soundOn || !k) return;
  try {
    if (k === 'click') hiss(.06, 2400, 3, blip(.35, .05));
    else if (k === 'clunk') { tone(85, .3, 'sine', .35); hiss(.15, 450, 1.2, blip(.3, .12)); }
    else if (k === 'boot') { tone(1000, .12, 'square', .04); hiss(4.4, 850, .6, (g, t) => { g.linearRampToValueAtTime(.24, t + .6); g.linearRampToValueAtTime(.24, t + 1.8); g.exponentialRampToValueAtTime(.05, t + 3.4); g.exponentialRampToValueAtTime(.0001, t + 4.3); }, .1); }
    else if (k === 'off') hiss(1.3, 700, .6, (g, t) => { g.linearRampToValueAtTime(.07, t + .05); g.exponentialRampToValueAtTime(.0001, t + 1.25); });
    else if (k === 'alarm') [0, .24, .48].forEach(at => tone(880, .16, 'square', .045, at));
    else if (k === 'trip') { tone(65, .35, 'sine', .4); hiss(.18, 320, 1, blip(.35, .15)); [.4, .65].forEach(at => tone(660, .16, 'square', .04, at)); }
    else if (k === 'done') { tone(660, .16, 'sine', .08); tone(990, .3, 'sine', .08, .14); }
    else if (k === 'chime') { tone(523, .5, 'sine', .05); tone(784, .6, 'sine', .045, .12); tone(1046, .9, 'sine', .035, .24); }
    else if (k === 'ring') [0, .6].forEach(at => { tone(400, .4, 'sine', .045, at); tone(450, .4, 'sine', .045, at); });
    else if (k === 'ding') { tone(1320, .25, 'sine', .055); tone(1760, .4, 'sine', .045, .09); }
  } catch(e){}
}


/* ---------- history, undo, rewind ---------- */
function act(key, label, fn, bad, mins){
  const wasOn = S.on;
  H.push({key, label, before:clone(S), bad:!!bad});
  fn(S);
  if (S.on && !pcPower(S)) { S.on = false; S.locked = false; label += '. The computer went off: it lost power'; }
  S.t = Math.min(S.t + (mins == null ? 1 : mins), 17 * 60 + 30); // the clock only moves when you do something
  if (!wasOn && S.on) snd(S.dev === 'desktop' ? 'boot' : 'chime');
  else if (wasOn && !S.on) snd('off');
  else snd(bad ? 'alarm' : /^(plug|unplug|psu)/.test(key) ? 'click' : '');
  msg = label;
  followUps(S);
  save(); timers(); render();
}
function rewind(i){
  if (!H[i]) return;
  S = H[i].before; H = H.slice(0, i); hold = null; pick = null; timers();
  msg = `Rewound. You're back to just before step ${i + 1}.`;
  save(); render();
}
function culprit(key, first){
  const m = h => h.key === key || h.key.startsWith(key + ':');
  if (first) return H.findIndex(m);
  for (let i = H.length - 1; i >= 0; i--) if (m(H[i])) return i;
  return -1;
}
const HMAX = 300; // steps kept for rewind; older ones drop off
function save(){
  if (H.length > HMAX) H = H.slice(-HMAX);
  for (const h of [H, H.slice(-40), []]) {
    try { localStorage.setItem(KEY, JSON.stringify({S, H:h, tab})); if (h !== H) { H = h; msg = 'Your history was getting too big to save, so the oldest steps were trimmed.'; } return true; } catch(e){}
  }
  return false;
}
/* a save from an older version (or edited by hand) is checked before use, so it can't break the page */
const one = (v, ok, d = null) => ok.includes(v) ? v : d, bool = v => v === true;
function sane(d){
  const s = fresh(), o = d && typeof d === 'object' ? d : {};
  s.dev = one(o.dev, ['laptop', 'desktop']);
  const p = o.plug && typeof o.plug === 'object' ? o.plug : {}, used = new Set();
  for (const c of devCables(s)) {
    const k = p[c], C = CABLES[c], K = SOCKETS[k];
    if (!K || used.has(k) || (K.dev && K.dev !== s.dev)) continue;
    if (K.kind !== C.kind && !(C.kind === 'dp' && K.kind === 'hdmi')) continue;
    if (K.kind === 'hdmi') continue;
    s.plug[c] = k; used.add(k);
  }
  s.psu = bool(o.psu); s.on = bool(o.on) && pcPower(s);
  s.os = s.dev ? one(o.os, OS, 'off') : 'off';
  s.t = Number.isInteger(o.t) && o.t >= 480 && o.t <= 1050 ? o.t : 480;
  s.region = one(o.region, ['uk', 'us', 'ie']); s.kbd = one(o.kbd, ['uk', 'us']);
  s.acct = one(o.acct, ['me', 'adm']); s.pwd = one(o.pwd, ['words', 'sticky', 'reuse']); s.mfa = one(o.mfa, ['app', 'sms', 'skip']);
  s.esp = typeof o.esp === 'number' && o.esp >= 0 && o.esp <= 100 ? Math.round(o.esp) : 0;
  s.pin = bool(o.pin); s.kfm = o.kfm === true || o.kfm === false ? o.kfm : null; s.roles = one(o.roles, ['adm', 'me', 'ga']);
  s.hs = bool(o.hs); s.locked = bool(o.locked) && s.os === 'desktop'; s.away = bool(o.away); s.skipped = bool(o.skipped);
  s.win = one(o.win, WINS, 'kim');
  // anything later in setup needs the steps before it
  if (osAt(s, 'network') && !(s.region && s.kbd)) s.os = 'region';
  if (osAt(s, 'pwd') && !s.acct) s.os = 'signin';
  if (osAt(s, 'mfa') && !s.pwd) s.os = 'pwd';
  if (osAt(s, 'esp') && !s.mfa) s.os = 'mfa';
  if (osAt(s, 'pin') && s.esp < 100) s.os = 'esp';
  if (s.os === 'desktop' && !s.pin) s.os = 'pin';
  s.shift = shiftSane(o.shift, s);
  s.fu = fuSane(o.fu);
  return s;
}
function load(hot){
  let d = hot;
  if (!d) { try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch(e){ d = null; } }
  if (!d) return;
  try {
    S = sane(d.S);
    H = (Array.isArray(d.H) ? d.H : []).filter(h => h && typeof h.key === 'string' && typeof h.label === 'string' && h.before).slice(-HMAX).map(h => ({key:h.key, label:h.label, before:sane(h.before), bad:!!h.bad}));
    tab = typeof d.tab === 'string' && (d.tab === 'room' || PLACES.some(p => p.id === d.tab && p.id !== 'board')) ? d.tab : 'room';
  } catch(e){ S = fresh(); H = []; tab = 'room'; }
}

/* ---------- the room: isometric office ---------- */
// grid: x runs to the lower right, y to the lower left, z is height. 1 unit = one floor tile.
const HW = 38, HH = 19, ZU = 58, OX = 344, OY = 196;
const P = (x, y, z = 0) => [OX + (x - y) * HW, OY + (x + y) * HH - z * ZU];
const pts = a => a.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
const poly = (a, f, x = '') => `<polygon points="${pts(a)}" fill="${f}" ${x}/>`;
const quadL = (x0, y, z0, x1, z1, f, x = '') => poly([P(x0, y, z1), P(x1, y, z1), P(x1, y, z0), P(x0, y, z0)], f, x); // on a +y face
const quadR = (x, y0, z0, y1, z1, f, x2 = '') => poly([P(x, y0, z1), P(x, y1, z1), P(x, y1, z0), P(x, y0, z0)], f, x2); // on a +x face
const quadT = (x0, y0, x1, y1, z, f, x = '') => poly([P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)], f, x);
function box(x, y, z, w, d, h, c){
  const st = c.s ? ` stroke="${c.s}" stroke-width="1" stroke-linejoin="round"` : '';
  return quadL(x, y + d, z, x + w, z + h, c.l, st) + quadR(x + w, y, z, y + d, z + h, c.r, st) + quadT(x, y, x + w, y + d, z + h, c.t, st);
}
const shadow = (x, y, w, d) => quadT(x + .06, y + .08, x + w + .24, y + d + .22, 0, 'rgba(0,0,0,.3)', 'filter="url(#sb)"');
const glowDot = (p, on, col, r = 3.2) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}" fill="${on ? col : '#3b465f'}"${on ? ` style="filter:drop-shadow(0 0 5px ${col})"` : ''}/>`;
const pill = (p, text, w) => `<g class="pill" data-x="${p[0].toFixed(1)}" data-y="${p[1].toFixed(1)}" data-w="${w}" transform="translate(${p[0].toFixed(1)},${p[1].toFixed(1)})"><rect x="${-w / 2}" y="-15" width="${w}" height="26" rx="13"/><text text-anchor="middle" y="3">${text}</text></g>`;
// text painted onto a wall: right wall (y = 0) reads along +x, left wall (x = 0) reads along -y
const onRight = (p, inner) => `<g transform="matrix(.894,.447,0,1,${p[0].toFixed(1)},${p[1].toFixed(1)})">${inner}</g>`;
const onLeft = (p, inner) => `<g transform="matrix(.894,-.447,0,1,${p[0].toFixed(1)},${p[1].toFixed(1)})">${inner}</g>`;

/* ---------- close-ups: a 3/4 view with the same light and materials as the room ---------- */
const cam = (X0, Y0, SK, FY, FZ) => {
  const C = (x, y, z = 0) => [X0 + x - y * SK, Y0 + y * FY - z * FZ];
  const poly = (a, f, e = '') => `<polygon points="${pts(a)}" fill="${f}" ${e}/>`;
  const top = (x, y, w, d, z, f, e) => poly([C(x, y, z), C(x + w, y, z), C(x + w, y + d, z), C(x, y + d, z)], f, e);
  const front = (x, y, w, z, h, f, e) => poly([C(x, y, z + h), C(x + w, y, z + h), C(x + w, y, z), C(x, y, z)], f, e);
  const side = (x, y, d, z, h, f, e) => poly([C(x, y, z + h), C(x, y + d, z + h), C(x, y + d, z), C(x, y, z)], f, e);
  const box = (x, y, z, w, d, h, c) => { const st = c.s ? `stroke="${c.s}" stroke-width="1" stroke-linejoin="round"` : ''; return side(x + w, y, d, z, h, c.r, st) + front(x, y + d, w, z, h, c.f, st) + top(x, y, w, d, z + h, c.t, st); };
  const hull = (x, y, z, w, d, h, m = 0) => [C(x - m, y - m, z + h + m), C(x + w + m, y - m, z + h + m), C(x + w + m, y - m, z - m), C(x + w + m, y + d + m, z - m), C(x - m, y + d + m, z - m), C(x - m, y + d + m, z + h + m)];
  const rectF = (x, y, w, z, h, m = 0) => [C(x - m, y, z + h + m), C(x + w + m, y, z + h + m), C(x + w + m, y, z - m), C(x - m, y, z - m)];
  const T = (x, y, z, txt, a = '') => { const p = C(x, y, z); return `<text x="${p[0].toFixed(1)}" y="${p[1].toFixed(1)}" ${a}>${txt}</text>`; };
  const line = (a, b, st) => `<path d="M${C(...a).map(n => n.toFixed(1))} L${C(...b).map(n => n.toFixed(1))}" ${st}/>`;
  return {C, poly, top, front, side, box, hull, rectF, T, line};
};
const padRing = (ring, pad) => `<polygon points="${pts(pad || ring)}" fill="transparent"/><polygon class="ring" points="${pts(ring)}"/>`;
const hit = (id, label, body, want, ring, pad) =>
  `<g class="hit${want ? ' want' : ''}" data-t="${id}" tabindex="0" role="button" aria-label="${esc(label)}">${body}${padRing(ring, pad)}</g>`;
const tap = (a, label, body, ring, pressed, pad) =>
  `<g class="hit${pressed && a.startsWith('hold:') ? ' held' : ''}" data-a="${a}" tabindex="0" role="button" aria-label="${esc(label)}" aria-pressed="${!!pressed}">${body}${padRing(ring, pad)}</g>`;
const box2 = (p, w, h) => [[p[0] - w, p[1] - h], [p[0] + w, p[1] - h], [p[0] + w, p[1] + h], [p[0] - w, p[1] + h]];
const SH = {
  steel:{t:'url(#cSteelT)', f:'url(#cSteelF)', r:'#76839a', s:'rgba(30,40,60,.35)'},
  dark:{t:'#3d4761', f:'url(#cBlack)', r:'#141926', s:'rgba(0,0,0,.45)'},
  black:{t:'#262d3f', f:'#171c29', r:'#0f131d'}
};
const note = (x, y, w, lines) => `<g class="note" pointer-events="none"><rect x="${x - w / 2}" y="${y}" width="${w}" height="${22 + lines.length * 24}" rx="14"/>${lines.map((l, i) => `<text x="${x}" y="${y + 30 + i * 24}" text-anchor="middle"${i ? ' class="sub"' : ''}>${l}</text>`).join('')}</g>`;
const tube = (d, col, w) => `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="${w + 3}" stroke-linecap="round" transform="translate(2,4)" filter="url(#cSoft2)"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="${Math.max(1.2, w * .3)}" stroke-linecap="round" transform="translate(-${(w * .22).toFixed(1)},-${(w * .22).toFixed(1)})"/>`;
const curve = (a, c1, c2, b) => `M${a[0].toFixed(1)} ${a[1].toFixed(1)} C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
const add = (p, dx, dy) => [p[0] + dx, p[1] + dy];
const cdefs = `<defs>
  <linearGradient id="cWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="light-dark(#e4eaf2,#172242)"/><stop offset="1" stop-color="light-dark(#cfd8e5,#0f1830)"/></linearGradient>
  <linearGradient id="cWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9a46b"/><stop offset="1" stop-color="#b48c55"/></linearGradient>
  <linearGradient id="cMat" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a7cb8"/><stop offset="1" stop-color="#335c90"/></linearGradient>
  <pattern id="cMatGrid" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="#fff" stroke-opacity=".08"/></pattern>
  <linearGradient id="cSteelT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6ebf2"/><stop offset="1" stop-color="#b6c0cf"/></linearGradient>
  <linearGradient id="cSteelF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#aab5c6"/><stop offset="1" stop-color="#86929f"/></linearGradient>
  <linearGradient id="cPcb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#215f3d"/><stop offset="1" stop-color="#143e29"/></linearGradient>
  <pattern id="cTrace" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M0 10h16l6 6h22M0 32h9l5-5h30M30 0v9l-4 4v31" fill="none" stroke="#4aa36d" stroke-opacity=".32" stroke-width="1.2"/><circle cx="16" cy="10" r="1.6" fill="#d6b04a" fill-opacity=".5"/><circle cx="14" cy="27" r="1.6" fill="#d6b04a" fill-opacity=".5"/></pattern>
  <linearGradient id="cBlack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c3449"/><stop offset="1" stop-color="#171c2a"/></linearGradient>
  <linearGradient id="cDisk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#55617b"/><stop offset="1" stop-color="#323a4e"/></linearGradient>
  <linearGradient id="cRack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3249"/><stop offset="1" stop-color="#161c2b"/></linearGradient>
  <linearGradient id="cRackSide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#232b40"/><stop offset="1" stop-color="#151a28"/></linearGradient>
  <linearGradient id="cFoam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eaa8b8"/><stop offset="1" stop-color="#d48d9f"/></linearGradient>
  <radialGradient id="cLight" cx=".45" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <radialGradient id="cVig" cx=".5" cy=".45" r=".78"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></radialGradient>
  <filter id="cSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>
  <filter id="cSoft2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2"/></filter>
  <pattern id="cHoney" width="8" height="13.8" patternUnits="userSpaceOnUse"><rect width="8" height="13.8" fill="#5a6680"/><path d="M4 .9l2.6 1.5v3L4 6.9 1.4 5.4v-3zM0 7.8l2.6 1.5v3L0 13.8M8 7.8l-2.6 1.5v3L8 13.8" fill="#0b0f18"/></pattern>
  <pattern id="cPerf" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="light-dark(#bfc7d4,#1c2335)"/><circle cx="4.5" cy="4.5" r="1.7" fill="light-dark(#8e99ab,#0a0e17)"/></pattern>
</defs>`;
const overlays = `<rect width="800" height="500" fill="url(#cLight)" pointer-events="none"/><rect width="800" height="500" fill="url(#cVig)" pointer-events="none"/>`;
const lit = (p, on, col, r = 3.2) => glowDot(p, on, col, r);
const blinkDot = (p, on, col, r, k = 0) => on ? `<circle class="blink" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}" fill="${col}" style="--bd:${(.4 + (k * 37 % 10) / 14).toFixed(2)}s;--bl:-${((k * .31) % 1).toFixed(2)}s;filter:drop-shadow(0 0 5px ${col})"/>` : glowDot(p, false, col, r);

/* The bench: the server open on a mat, seen from where you're standing */

function cyl(cx, cy, r, h, side, top, z0 = 0, x = ''){ // an upright cylinder
  const a = P(cx, cy, z0), b = P(cx, cy, z0 + h), rx = r * 53.7, ry = r * 26.9;
  return `<path d="M${(a[0] - rx).toFixed(1)} ${b[1].toFixed(1)} L${(a[0] - rx).toFixed(1)} ${a[1].toFixed(1)} A${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 0 ${(a[0] + rx).toFixed(1)} ${a[1].toFixed(1)} L${(a[0] + rx).toFixed(1)} ${b[1].toFixed(1)} Z" fill="${side}"/><ellipse cx="${b[0].toFixed(1)}" cy="${b[1].toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${top}" ${x}/>`;
}
const line3 = (a, b, col, w = 1.6, x = '') => `<path d="M${a[0].toFixed(1)} ${a[1].toFixed(1)} L${b[0].toFixed(1)} ${b[1].toFixed(1)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" fill="none" ${x}/>`;
const soft = (x, y, w, d, o = .26) => quadT(x + .06, y + .08, x + w + .2, y + d + .18, 0, `rgba(0,0,0,${o})`, 'filter="url(#sb)"');
const onFloor = (p, inner) => `<g transform="matrix(.894,.447,-.894,.447,${p[0].toFixed(1)},${p[1].toFixed(1)})">${inner}</g>`;

/* ---------- the office: where everything is ---------- */
const DESK = {x:.22, y:2.0, w:1.1, d:2.7, h:.74};
const CHAIR = {x:1.45, y:3.12, w:.44, d:.44};
const POD = {x:3.9, y:3.45, w:2.3, d:1.3, h:.74};
const PODB = {x:3.8, y:2.82, w:2.5, d:2.55};          // the pod with its chairs, for walking round
const PRN = {x:5.9, y:.25, w:.9, d:.66, h:1.0};
const PAPER = {x:6.95, y:.28, w:.42, d:.5};
const CAB = {x:.22, y:.95, w:.55, d:.72, h:.95};
const PLANT = {x:.28, y:.22, w:.48, d:.48};
const PLANT2 = {x:.24, y:4.95, w:.44, d:.44};
const BIN = {x:1.52, y:2.1, w:.26, d:.26};
const COOLER = {x:9.28, y:3.1, w:.4, d:.4};
const COAT = {x:9.48, y:.32, w:.3, d:.3};
const SIGN = {x:7.8, y:1.0, w:.24, d:.16};
const TABLE = {x:6.85, y:5.5, w:1.55, d:1.3};
const MAT = {x:8.12, y:1.2, w:1.1, d:.8};
const VISIT = [8.68, 1.6], VBOX = {x:8.5, y:1.42, w:.36, d:.36};
const SPOTS = {door:[8.7, .95], desk:[2.25, 3.34], computer:[2.25, 3.34], printer:[6.35, 1.64], walkup:[7.72, 2.5], board:[1.35, 6.75]};
const LOOK = {desk:[.8, 3.34], computer:[.8, 3.34], printer:[6.35, .4], walkup:[8.68, 1.6], board:[0, 6.5]};
const PLACES = [
  {id:'desk', name:'Your desk', done:s => wiredDone(s) && !hwIssues(s).length},
  {id:'computer', name:'Computer', done:s => signedIn(s) && setupGoals(s).every(g => g.done)},
  {id:'printer', name:'Printer', done:s => tkClosed(s, 'printer')},
  {id:'walkup', name:'Walk-up', done:() => false},
  {id:'board', name:'Help board', done:() => false}
];
const ICONS = {
  room:'<path d="M5 21V4.5A1.5 1.5 0 0 1 6.5 3h11A1.5 1.5 0 0 1 19 4.5V21M3 21h18M14.5 12.5h.01"/>',
  desk:'<path d="M3 9h18M5 9v11M19 9v11M8 9V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V9M5 14h4"/>',
  computer:'<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>',
  printer:'<path d="M7 9V3.5h10V9M7 17H4.5A1.5 1.5 0 0 1 3 15.5v-5A1.5 1.5 0 0 1 4.5 9h15a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5H17M7 14h10v7H7zM17.5 12h.01"/>',
  walkup:'<circle cx="9" cy="7" r="3.2"/><path d="M3 20.5a6 6 0 0 1 12 0M15.5 4.5h5a1 1 0 0 1 1 1v3.5a1 1 0 0 1-1 1H18l-2 1.8V10h-.5a1 1 0 0 1-1-1V5.5a1 1 0 0 1 1-1z"/>',
  board:'<rect x="5" y="4" width="14" height="17" rx="1.5"/><path d="M9 4V3h6v1M9 12.5l2 2 4-4"/>',
  progress:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  shift:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/>',
  ticket:'<path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 0 0 0-4z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
  laptop:'<rect x="5" y="5" width="14" height="10" rx="1.2"/><path d="M2.5 18.5h19l-1.5-3.5H4z"/>',
  tower:'<rect x="7" y="3" width="10" height="18" rx="1.5"/><path d="M10 7h4M10 10h4M12 16.5h.01"/>',
  skip:'<path d="M5 5l8 7-8 7zM14 5l6 7-6 7"/>'
};
const ico = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k] || ICONS.room}</svg>`;
const NAMES = {desk:'The back of your desk', computer:'Your computer', printer:'The Floor 2 printer', walkup:'The walk-up spot'};
const newHero = () => ({x:SPOTS.door[0], y:SPOTS.door[1], face:-1, sx:-1, back:false, phase:0, speed:0, hx:0, hy:0});
let hero = newHero(), walking = null;

/* ---------- people ---------- */
// a colleague sitting at a desk: anchored on the seat, facing the camera (front) or facing away
function seated(x, y, o){
  const p = P(x, y, .44), t = `translate(${p[0].toFixed(1)},${p[1].toFixed(1)})`;
  const face = o.front ? `<circle cx="-3.4" cy="-35" r="1.2" fill="#1b1b1b"/><circle cx="3.4" cy="-35" r="1.2" fill="#1b1b1b"/><path d="M-2 -30.5q2 1.3 4 0" stroke="#9b5e45" stroke-width="1.1" fill="none"/>` : '';
  const hair = o.front ? `<path d="M-9 -36 Q-9.5 -46.5 0 -46.5 Q9.5 -46.5 9 -36 Q6 -41 0 -40.5 Q-6 -41 -9 -36Z" fill="${o.hair}"/>` : `<path d="M-9.3 -34 Q-10 -46.5 0 -46.5 Q10 -46.5 9.3 -34 Q8.5 -28 0 -27.5 Q-8.5 -28 -9.3 -34Z" fill="${o.hair}"/>`;
  const bun = o.bun ? `<circle cx="0" cy="-48" r="4.2" fill="${o.hair}"/>` : '';
  return `<g transform="${t}" aria-hidden="true"><path d="M-11 0 L-11 -18 Q-11 -26 -3 -26 L3 -26 Q11 -26 11 -18 L11 0Z" fill="${o.top}"/>
    ${o.front ? `<path d="M-10 -6 L-16 -10 L-14 -14 L-8 -11Z" fill="${o.top}"/><path d="M10 -6 L16 -10 L14 -14 L8 -11Z" fill="${o.top}"/>` : `<rect x="-14" y="-23" width="5" height="16" rx="2.5" fill="${o.top}"/><rect x="9" y="-23" width="5" height="16" rx="2.5" fill="${o.top}"/>`}
    <circle cy="-36" r="9" fill="${o.skin}"/>${bun}${hair}${face}</g>`;
}
// someone standing: the same build as the man you play, in their own colours
function standing(x, y, o){
  const p = P(x, y), f = o.front !== false;
  return `<g transform="translate(${p[0].toFixed(1)},${p[1].toFixed(1)})" aria-hidden="true"><ellipse rx="14" ry="5.5" fill="rgba(0,0,0,.3)"/>
    <rect x="-7" y="-27" width="6" height="25" rx="3" fill="${o.legs}"/><rect x="1" y="-27" width="6" height="25" rx="3" fill="${o.legs}"/>
    <rect x="-8.5" y="-4.5" width="8.5" height="5" rx="2.2" fill="#141821"/><rect x="0" y="-4.5" width="8.5" height="5" rx="2.2" fill="#141821"/>
    <rect x="-15" y="-49" width="6" height="23" rx="3" fill="${o.top}"/><rect x="9" y="-49" width="6" height="23" rx="3" fill="${o.top}"/>
    <circle cx="-12" cy="-25" r="3" fill="${o.skin}"/><circle cx="12" cy="-25" r="3" fill="${o.skin}"/>
    <path d="M-11 -30 L-11 -44 Q-11 -52 -3 -52 L3 -52 Q11 -52 11 -44 L11 -30 Q0 -26 -11 -30Z" fill="${o.top}"/>
    ${o.lanyard ? '<path d="M-5 -51 L0 -40 L5 -51" stroke="#1f63d6" stroke-width="1.6" fill="none"/><rect x="-3" y="-41" width="6" height="7" rx="1" fill="#f4f6fa"/>' : ''}
    ${o.hold || ''}
    <circle cy="-61" r="10" fill="${o.skin}"/>${o.bun ? `<circle cx="0" cy="-73" r="4.6" fill="${o.hair}"/>` : ''}
    <path d="M-10 -62 Q-10 -73 0 -73 Q10 -73 10 -62 Q6 -67 0 -66.5 Q-6 -67 -10 -62Z" fill="${o.hair}"/>
    ${f ? '<circle cx="-3.6" cy="-60" r="1.3" fill="#1b1b1b"/><circle cx="3.6" cy="-60" r="1.3" fill="#1b1b1b"/><path d="M-2.2 -55 q2.2 1.4 4.4 0" stroke="#9b5e45" stroke-width="1.2" fill="none"/>' : ''}</g>`;
}
const SAM = {top:'#2f9a6a', hair:'#1f1610', skin:'#a7704f', front:true};
const KIM = {top:'#7b4fc9', legs:'#2b2f45', hair:'#5a3220', skin:'#efc19c', bun:true, lanyard:true};

/* ---------- the room's pieces ---------- */
// what a screen in the room shows: off, no picture, setting up, the desktop or the lock screen
function screenFill(s, which){
  const live = which === 'lap' ? s.on : monOn(s, which);
  if (!live) return {f:'#0b0f18', glow:false};
  if (s.locked) return {f:'#17305f', glow:true};
  if (s.os === 'desktop') return {f:'url(#wall)', glow:true};
  return {f:'#2a5fc7', glow:true};
}
function deskArt(s){
  const D = DESK, top = D.h, wood = {t:'url(#deskTop)', l:'#b28a57', r:'#9c7646', s:'rgba(60,35,10,.35)'}, x1 = D.x + D.w, y1 = D.y + D.d;
  let o = soft(D.x, D.y, D.w, D.d, .22);
  // legs and a modesty panel against the wall
  const leg = {t:'#59647a', l:'#46506a', r:'#3a4358'};
  o += box(D.x + .06, D.y + .06, 0, .9, .06, top - .03, leg) + box(D.x + .06, y1 - .12, 0, .9, .06, top - .03, leg);
  o += quadR(D.x + .2, D.y + .1, .25, y1 - .1, top - .03, 'rgba(40,48,66,.55)');
  // the floor box and the desktop tower live under the desk
  o += quadT(.62, 4.0, 1.05, 4.38, .004, '#3a4252', 'stroke="#596377" stroke-width="1"') + quadT(.66, 4.04, 1.01, 4.34, .006, '#2a313f');
  if (s.dev === 'desktop') {
    o += box(.3, 4.08, 0, .46, .22, .48, {t:'#3a4358', l:'#1c2232', r:'#262e40', s:'#0b0f18'}) + quadR(.761, 4.12, .3, 4.26, .44, '#141a28');
    o += glowDot(P(.761, 4.19, .41), s.on, '#6aa6ff', 1.8);
  } else if (!s.dev) o += box(.3, 4.06, 0, .5, .28, .52, {t:'#c9995c', l:'#b0824a', r:'#94693a', s:'rgba(60,35,10,.4)'}) + quadR(.801, 4.1, .2, 4.3, .34, '#f4f5f7');
  o += box(D.x, D.y, top - .03, D.w, D.d, .03, wood);
  // monitors on arms, facing the room
  for (const [k, y0] of [['dpA', 2.28], ['dpB', 3.16]]) {
    const y2 = y0 + .76, sc = screenFill(s, k);
    o += box(.32, y0 + .3, top, .22, .16, .012, {t:'#3d4559', l:'#2a3142', r:'#232a39'}) + box(.4, y0 + .35, top, .04, .06, .17, {t:'#3d4559', l:'#2a3142', r:'#232a39'});
    o += box(.41, y0, .86, .06, .76, .5, {t:'#2a3142', l:'#1a2030', r:'#141926', s:'#0b0f18'});
    o += quadR(.471, y0 + .035, .885, y2 - .035, 1.33, sc.f, sc.glow ? 'style="filter:drop-shadow(0 0 6px rgba(106,166,255,.35))"' : '');
    if (sc.f === 'url(#wall)') o += quadR(.472, y0 + .035, .885, y2 - .035, .92, 'rgba(10,16,32,.55)'); // taskbar
    if (s.locked && sc.glow) o += onLeft(P(.473, y0 + .62, 1.12), `<text font-size="8" font-weight="700" fill="#e8eef8" font-family="IBM Plex Sans,sans-serif">${hhmm(s.t)}</text>`);
    if (k === 'dpA' && s.pwd === 'sticky' && !s.fu.stickyFixed) o += quadR(.48, y0 + .5, 1.15, y0 + .69, 1.31, '#ffd84d', 'stroke="#d8b021" stroke-width=".8"');
  }
  // keyboard, mouse, mug, headset stand
  o += box(.78, 2.78, top, .2, .62, .018, {t:'#2f3648', l:'#1e2433', r:'#1a1f2c'});
  for (let r = 0; r < 3; r++) o += quadT(.8 + r * .055, 2.81, .84 + r * .055, 3.37, top + .019, 'rgba(160,172,196,.35)');
  o += `<ellipse cx="${P(.88, 3.6, top)[0].toFixed(1)}" cy="${(P(.88, 3.6, top)[1] - 1.5).toFixed(1)}" rx="5.5" ry="3.4" fill="#2f3648" stroke="#1a1f2c"/>`;
  o += cyl(1.1, 2.2, .07, .16, '#d4213a', '#e9445a', top) + cyl(1.1, 2.2, .05, .01, '#3b2414', '#3b2414', top + .16);
  o += box(.42, 2.04, top, .14, .14, .012, {t:'#3d4559', l:'#2a3142', r:'#232a39'}) + line3(P(.49, 2.11, top), P(.49, 2.11, top + .42), '#3d4559', 2.4);
  const hc = P(.49, 2.11, top + .4);
  o += `<path d="M${(hc[0] - 9).toFixed(1)} ${(hc[1] + 9).toFixed(1)} a9 10 0 0 1 18 0" stroke="#1b2030" stroke-width="3" fill="none"/><ellipse cx="${(hc[0] - 9).toFixed(1)}" cy="${(hc[1] + 11).toFixed(1)}" rx="3" ry="4" fill="#2a3142"/><ellipse cx="${(hc[0] + 9).toFixed(1)}" cy="${(hc[1] + 11).toFixed(1)}" rx="3" ry="4" fill="#2a3142"/>`;
  // the computer: laptop on a stand with its dock, or nothing up top for a desktop, or the boxes it all came in
  if (s.dev === 'laptop') {
    o += box(.36, 4.18, top, .14, .3, .045, {t:'#4a5570', l:'#2a3142', r:'#232a39'}) + glowDot(P(.501, 4.42, top + .025), dockOn(s), '#43d69a', 1.3);
    o += box(.58, 3.98, top, .36, .54, .05, {t:'#aeb8c8', l:'#8d98ab', r:'#7a8599'});
    o += box(.6, 4.02, top + .05, .32, .46, .012, {t:'#c6ceda', l:'#9aa5b8', r:'#8a95a8'}) + quadT(.66, 4.07, .84, 4.43, top + .063, '#2a3142');
    const lc = screenFill(s, 'lap');
    o += poly([P(.6, 4.0, top + .062), P(.6, 4.5, top + .062), P(.52, 4.5, top + .42), P(.52, 4.0, top + .42)], '#9aa5b8', 'stroke="#6f7a8f" stroke-width=".8"');
    o += poly([P(.605, 4.03, top + .08), P(.605, 4.47, top + .08), P(.53, 4.47, top + .4), P(.53, 4.03, top + .4)], lc.f, lc.glow ? 'style="filter:drop-shadow(0 0 5px rgba(106,166,255,.35))"' : '');
  } else if (!s.dev) {
    o += box(.5, 4.0, top, .55, .62, .1, {t:'#c9995c', l:'#b0824a', r:'#94693a', s:'rgba(60,35,10,.4)'}) + quadT(.6, 4.15, .95, 4.45, top + .101, '#f4f5f7');
    o += quadR(1.051, 4.12, top + .02, 4.42, top + .075, '#f4f6fa');
  }
  // desk number on the front edge
  o += quadR(x1 + .002, 3.0, top - .025, 3.5, top - .005, '#f4f6fa') + onLeft(P(x1 + .003, 3.47, top - .022), '<text font-size="5.5" font-weight="700" fill="#1b2235" font-family="IBM Plex Mono,monospace">DESK 14</text>');
  return o;
}
function chairArt(C, col){ // an office chair seen from behind its back
  const cx = C.x + C.w / 2, cy = C.y + C.d / 2; let o = soft(C.x, C.y, C.w, C.d, .2);
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, e = P(cx + Math.cos(a) * .22, cy + Math.sin(a) * .22, .02); o += line3(P(cx, cy, .06), P(cx + Math.cos(a) * .22, cy + Math.sin(a) * .22, .04), '#1b2030', 2.4) + `<circle cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="2" fill="#0b0f18"/>`; }
  o += cyl(cx, cy, .025, .38, '#7d889c', '#9aa5b8', .06);
  o += box(C.x + .02, C.y + .02, .44, C.w - .04, C.d - .04, .07, {t:col[0], l:col[1], r:col[2]});
  return o;
}
function chairBack(C, col, side){ // the chair's back: on the +x side (your chair) or the -y / +y side (the pod)
  if (side === 'x') return box(C.x + C.w - .07, C.y + .04, .55, .05, C.d - .08, .45, {t:col[0], l:col[1], r:col[2]});
  if (side === 'y0') return box(C.x + .04, C.y, .55, C.w - .08, .05, .45, {t:col[0], l:col[1], r:col[2]});
  return box(C.x + .04, C.y + C.d - .05, .55, C.w - .08, .05, .45, {t:col[0], l:col[1], r:col[2]});
}
function podArt(s){
  const D = POD, x1 = D.x + D.w, y1 = D.y + D.d, top = D.h, wood = {t:'url(#deskTop)', l:'#b28a57', r:'#9c7646', s:'rgba(60,35,10,.35)'}, leg = {t:'#59647a', l:'#46506a', r:'#3a4358'};
  let o = soft(D.x, D.y, D.w, D.d, .22);
  for (const [x, y] of [[D.x + .05, D.y + .05], [x1 - .1, D.y + .05], [D.x + .05, y1 - .1], [x1 - .1, y1 - .1]]) o += box(x, y, 0, .05, .05, top - .03, leg);
  o += box(D.x, D.y, top - .03, D.w, D.d, .03, wood);
  // Sam's monitors face away from you; you see their backs
  for (const x0 of [4.15, 4.95]) o += box(x0 + .2, D.y + .2, top, .2, .12, .012, {t:'#3d4559', l:'#2a3142', r:'#232a39'}) + box(x0, D.y + .26, .86, .66, .05, .42, {t:'#2a3142', l:'#1f2533', r:'#141926', s:'#0b0f18'});
  // the divider
  o += box(D.x + .05, D.y + .62, top, D.w - .1, .05, .3, {t:'#7f8ba3', l:'light-dark(#9aa8c4,#3a4766)', r:'#56627c'});
  // Kim's monitor faces the room
  o += box(5.32, y1 - .42, top, .2, .12, .012, {t:'#3d4559', l:'#2a3142', r:'#232a39'}) + box(5.05, y1 - .4, .86, .74, .05, .44, {t:'#2a3142', l:'#1a2030', r:'#141926', s:'#0b0f18'});
  o += quadL(5.08, y1 - .349, .89, 5.76, 1.27, 'url(#wall)', 'style="filter:drop-shadow(0 0 5px rgba(106,166,255,.3))"') + quadL(5.12, y1 - .348, 1.0, 5.5, 1.2, 'rgba(255,255,255,.82)') + quadL(5.14, y1 - .347, 1.14, 5.4, 1.17, '#1f63d6');
  o += box(4.2, y1 - .45, top, .55, .22, .015, {t:'#2f3648', l:'#1e2433', r:'#1a1f2c'}) + cyl(4.95, y1 - .2, .06, .14, '#f4f6fa', '#ffffff', top) + cyl(4.95, y1 - .2, .045, .01, '#3b2414', '#3b2414', top + .14);
  o += quadL(4.1, y1 + .001, top - .028, 4.6, top - .006, '#f4f6fa') + onRight(P(4.13, y1 + .002, top - .025), '<text font-size="5.5" font-weight="700" fill="#1b2235" font-family="IBM Plex Mono,monospace">KIM · IT</text>');
  return o;
}
function printerArt(s){
  const R = PRN, x1 = R.x + R.w, y1 = R.y + R.d, body = {t:'light-dark(#eef1f6,#c9d1dd)', l:'light-dark(#d9dfe8,#a9b3c3)', r:'light-dark(#c4ccd8,#8f9aac)', s:'light-dark(#9aa6b8,#5d6880)'};
  let o = soft(R.x, R.y, R.w, R.d, .26);
  o += box(R.x, R.y, 0, R.w, R.d, .5, {t:'#4a5268', l:'light-dark(#5d6880,#3a4358)', r:'light-dark(#4e5870,#2f3748)'}); // cabinet stand
  for (let i = 0; i < 2; i++) o += quadL(R.x + .06, y1 + .001, .08 + i * .2, x1 - .06, .24 + i * .2, 'rgba(0,0,0,.22)') + quadL(R.x + .35, y1 + .002, .17 + i * .2, x1 - .35, .19 + i * .2, '#9aa5b8');
  o += box(R.x + .02, R.y + .02, .5, R.w - .04, R.d - .04, .34, body);
  o += quadL(R.x + .08, y1 - .019, .56, x1 - .08, .62, '#2a3142'); // output slot
  o += box(R.x + .1, R.y + .25, .84, R.w - .2, .36, .02, {t:'#f4f6fa', l:'#d8dde5', r:'#c5ccd6'}); // paper in the tray
  o += box(R.x + .04, R.y + .05, .84, R.w - .08, .22, .14, body) + quadT(R.x + .1, R.y + .08, x1 - .1, R.y + .22, .981, 'rgba(0,0,0,.12)'); // scanner lid
  // control panel, tilted up, with a little screen and a status light
  o += poly([P(x1 - .38, y1 - .02, .82), P(x1 - .06, y1 - .02, .82), P(x1 - .06, y1 + .08, .76), P(x1 - .38, y1 + .08, .76)], '#2a3142');
  o += poly([P(x1 - .34, y1 - .005, .812), P(x1 - .16, y1 - .005, .812), P(x1 - .16, y1 + .06, .772), P(x1 - .34, y1 + .06, .772)], '#5fa8ff');
  o += glowDot(P(x1 - .1, y1 + .03, .79), true, prnLight(s), 1.6);
  o += quadL(R.x + .1, y1 + .003, .3, R.x + .38, .42, '#f4f6fa') + onRight(P(R.x + .12, y1 + .004, .34), '<text font-size="5.2" font-weight="700" fill="#1b2235" font-family="IBM Plex Mono,monospace">FL2-MONO</text>');
  return o;
}
const prnLight = s => '#43d69a';
function props(s){
  const it = (b, html) => ({d:b.x + b.w / 2 + b.y + b.d / 2, html:`<g data-d="${(b.x + b.w / 2 + b.y + b.d / 2).toFixed(2)}" data-b="${b.x},${b.y},${(b.x + b.w).toFixed(2)},${(b.y + b.d).toFixed(2)}" aria-hidden="true">${html}</g>`});
  const out = [];
  const pot = (x, y, r, h, big) => { let o = cyl(x, y, r, h, '#c9d1dd', '#9aa5b8', 0, 'stroke="#7d889c" stroke-width="1"') + cyl(x, y, r * .86, .01, '#3b2a20', '#3b2a20', h);
    const c = P(x, y, h), n = big ? 9 : 6;
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i - (n - 1) / 2) * (big ? .36 : .5), L = (big ? 52 : 26) * (.75 + (i * 37 % 10) / 30), ex = c[0] + Math.cos(a) * L * .55, ey = c[1] + Math.sin(a) * L;
      o += `<path d="M${c[0].toFixed(1)} ${c[1].toFixed(1)} Q${((c[0] + ex) / 2 + (i % 2 ? 6 : -6)).toFixed(1)} ${((c[1] + ey) / 2).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}" stroke="${i % 2 ? '#2f8f5a' : '#3fae6e'}" stroke-width="${big ? 5 : 3.4}" stroke-linecap="round" fill="none"/>`; }
    return o; };
  out.push(it(PLANT, soft(PLANT.x, PLANT.y, PLANT.w, PLANT.d, .2) + pot(PLANT.x + .24, PLANT.y + .24, .2, .42, true)));
  out.push(it(PLANT2, soft(PLANT2.x, PLANT2.y, PLANT2.w, PLANT2.d, .2) + pot(PLANT2.x + .22, PLANT2.y + .22, .16, .3, false)));
  // filing cabinet, with a little plant and the box files on top
  { const C = CAB, grey = {t:'light-dark(#d8dee7,#6c778a)', l:'light-dark(#c2cad6,#56617a)', r:'light-dark(#aeb7c5,#4a5468)', s:'light-dark(#97a2b3,#2e3646)'};
    let o = soft(C.x, C.y, C.w, C.d, .2) + box(C.x, C.y, 0, C.w, C.d, C.h, grey);
    for (let i = 0; i < 3; i++) { const z = .08 + i * .29; o += quadR(C.x + C.w + .001, C.y + .06, z, C.y + C.d - .06, z + .25, 'rgba(0,0,0,.06)', 'stroke="light-dark(#9aa5b8,#3a4358)" stroke-width=".8"') + quadR(C.x + C.w + .002, C.y + .28, z + .17, C.y + .44, z + .2, '#7d889c'); }
    o += box(C.x + .05, C.y + .06, C.h, .3, .1, .26, {t:'#1f63d6', l:'#1a52b0', r:'#16468f'}) + box(C.x + .05, C.y + .17, C.h, .3, .1, .26, {t:'#d4213a', l:'#b51c31', r:'#951728'});
    o += pot(C.x + .26, C.y + .5, .1, .14 + C.h, false).replace(/<path d="M[^"]+" fill="#c9d1dd"[^>]*\/>/, '');
    out.push(it(C, o)); }
  { const B = BIN; out.push(it(B, soft(B.x, B.y, B.w, B.d, .18) + cyl(B.x + .13, B.y + .13, .12, .34, 'light-dark(#5d6880,#3a4560)', 'light-dark(#2a3142,#141a28)', 0, 'stroke="light-dark(#7d889c,#56627c)" stroke-width="1.5"'))); }
  // water cooler
  { const W = COOLER, c = [W.x + .2, W.y + .2]; let o = soft(W.x, W.y, W.w, W.d, .2);
    o += box(W.x + .04, W.y + .04, 0, .32, .32, .78, {t:'#e8edf4', l:'#cfd6e0', r:'#b9c2cf', s:'#97a2b3'}) + quadL(W.x + .1, W.y + .361, .5, W.x + .3, .62, '#2a3142') + glowDot(P(W.x + .14, W.y + .362, .66), true, '#6aa6ff', 1.2) + glowDot(P(W.x + .26, W.y + .362, .66), true, '#ff5468', 1.2);
    o += cyl(c[0], c[1], .14, .36, 'rgba(120,180,255,.55)', 'rgba(170,210,255,.75)', .78, 'stroke="rgba(80,140,220,.6)" stroke-width="1"') + cyl(c[0], c[1], .05, .06, 'rgba(120,180,255,.7)', '#2a5fc7', 1.14);
    out.push(it(W, o)); }
  // coat stand by the door
  { const K = COAT, c = [K.x + .15, K.y + .15]; let o = soft(K.x, K.y, K.w, K.d, .16) + cyl(c[0], c[1], .13, .02, '#2a3142', '#3d4559') + line3(P(c[0], c[1], .02), P(c[0], c[1], 1.75), '#3d4559', 3);
    o += `<path d="M${P(c[0], c[1], 1.62)} q-9 8 -6 30 q7 4 14 0 q2 -22 -8 -30z" fill="#8a3b2a"/>`; out.push(it(K, o)); }
  // a sign by the door: this is where people come for help
  { const G = SIGN; let o = soft(G.x, G.y, G.w, G.d, .14) + line3(P(G.x + .12, G.y + .08, 0), P(G.x + .12, G.y + .08, .9), '#56627c', 2.4);
    o += box(G.x, G.y + .06, .9, .24, .04, .34, {t:'#d4213a', l:'#d4213a', r:'#a11a2e'}) + onRight(P(G.x + .02, G.y + .101, 1.14), '<text font-size="6.2" font-weight="700" fill="#fff" font-family="IBM Plex Sans,sans-serif">IT</text><text y="7" font-size="4.4" font-weight="600" fill="#fff" font-family="IBM Plex Sans,sans-serif">HELP</text>');
    out.push(it(G, o)); }
  // paper boxes next to the printer
  { const B = PAPER, card = {t:'#e9edf3', l:'#cfd6e0', r:'#b9c2cf', s:'#97a2b3'}; let o = soft(B.x, B.y, B.w, B.d, .18) + box(B.x, B.y, 0, B.w, B.d, .26, card) + box(B.x + .02, B.y + .04, .26, B.w - .06, B.d - .08, .2, card);
    o += quadL(B.x + .08, B.y + B.d + .001, .06, B.x + .3, .18, '#1f63d6') + onRight(P(B.x + .1, B.y + B.d + .002, .1), '<text font-size="4.5" font-weight="700" fill="#fff" font-family="IBM Plex Mono,monospace">A4</text>');
    out.push(it(B, o)); }
  // breakout table with two stools
  { const T = TABLE, c = [T.x + .78, T.y + .65]; let o = soft(T.x + .3, T.y + .2, .9, .9, .2);
    o += cyl(c[0], c[1], .05, .7, '#56627c', '#7d889c') + cyl(c[0], c[1], .22, .02, '#3d4559', '#56627c') + cyl(c[0], c[1], .45, .03, '#b28a57', '#c9a46b', .7);
    o += cyl(c[0] + .08, c[1] - .05, .05, .1, '#f4f6fa', '#fff', .73) + cyl(c[0] - .15, c[1] + .1, .12, .01, '#e9edf3', '#fff', .735);
    for (const [dx, dy] of [[-.62, .1], [.12, .6]]) o += cyl(c[0] + dx, c[1] + dy, .03, .5, '#56627c', '#7d889c') + cyl(c[0] + dx, c[1] + dy, .16, .05, '#1f63d6', '#3a7bf0', .5);
    out.push(it(T, o)); }
  return out;
}
function wallDecor(s){
  let o = '';
  for (const x of [2, 4, 6]) o += line3(P(x, .001, .14), P(x, .001, 3), 'rgba(0,0,0,.08)', 1);
  for (const y of [2, 4, 6]) o += line3(P(.001, y, .14), P(.001, y, 3), 'rgba(0,0,0,.08)', 1);
  o += quadR(.002, 0, .13, 8, .15, 'rgba(0,0,0,.22)') + quadL(0, .002, .13, 10, .15, 'rgba(0,0,0,.22)'); // skirting edge
  o += [[1.2, 'R'], [6.4, 'R'], [3.2, 'L'], [6.6, 'L']].map(([v, w]) => (w === 'R' ? onRight : onLeft)(w === 'R' ? P(v, .001, 2.75) : P(.001, v, 2.75), '<ellipse rx="78" ry="46" fill="url(#wash)"/>')).join('');
  // window with blinds half down, and a city outside
  const W = {x0:1.2, x1:4.45, z0:.95, z1:2.45};
  o += quadL(W.x0 - .06, .001, W.z0 - .06, W.x1 + .06, W.z1 + .06, 'light-dark(#c7cfdb,#3a4560)');
  o += quadL(W.x0, .002, W.z0, W.x1, W.z1, 'url(#sky)');
  const sky = [[.0, .55], [.25, .8], [.4, .45], [.62, .95], [.78, .6], [.9, .75], [1, .5]];
  for (let i = 0; i < sky.length - 1; i++) { const a = W.x0 + sky[i][0] * (W.x1 - W.x0), b = W.x0 + sky[i + 1][0] * (W.x1 - W.x0); o += quadL(a + .04, .003, W.z0, b - .04, W.z0 + sky[i][1] * .62, 'light-dark(#9fb3cf,#2c3a5c)'); for (let k = 0; k < 4; k++) o += quadL(a + .12, .004, W.z0 + .1 + k * .12, a + .18, W.z0 + .15 + k * .12, 'light-dark(#e8f1ff,#ffd98a)', 'opacity=".7"'); }
  o += quadL(W.x0, .005, 2.12, W.x1, W.z1, 'light-dark(#eef1f5,#cfd6e0)'); // the blind
  for (let z = 2.16; z < W.z1; z += .07) o += line3(P(W.x0, .006, z), P(W.x1, .006, z), 'rgba(0,0,0,.12)', 1);
  o += quadL(W.x0, .007, 2.08, W.x1, 2.12, 'light-dark(#c7cfdb,#9aa5b8)') + line3(P(W.x1 - .25, .008, 2.1), P(W.x1 - .25, .008, 1.6), 'light-dark(#9aa5b8,#7d889c)', 1);
  o += quadL((W.x0 + W.x1) / 2 - .02, .006, W.z0, (W.x0 + W.x1) / 2 + .02, W.z1, 'light-dark(#c7cfdb,#3a4560)');
  o += box(W.x0 - .1, 0, W.z0 - .1, W.x1 - W.x0 + .2, .12, .04, {t:'light-dark(#f4f6fa,#56627c)', l:'light-dark(#d8dee7,#3a4560)', r:'light-dark(#c7cfdb,#2a3142)'}); // sill
  // a welcome poster and the clock
  o += quadL(4.62, .001, 1.05, 5.62, 1.9, '#0e1628') + quadL(4.66, .002, 1.09, 5.58, 1.86, '#111b31');
  o += onRight(P(4.74, .003, 1.68), `<text font-size="11" font-weight="700" fill="#e8eef8" font-family="IBM Plex Sans,sans-serif">CONTOSO</text><text y="13" font-size="7.5" fill="#93a3bf" font-family="IBM Plex Sans,sans-serif">Welcome to the team</text><rect y="19" width="22" height="3" rx="1.5" fill="#ff5468"/>`);
  const cp = P(5.12, .002, 2.28), mm = s.t % 60, hh = Math.floor(s.t / 60) % 12 + mm / 60;
  o += onRight(cp, `<circle r="15" fill="#f4f6fa" stroke="#3a4560" stroke-width="3"/>${[0,1,2,3,4,5,6,7,8,9,10,11].map(i => `<path d="M0 -12 V${i % 3 ? -11 : -9.5}" transform="rotate(${i * 30})" stroke="#56627c" stroke-width="${i % 3 ? 1 : 1.6}"/>`).join('')}<path id="clkH" d="M0 1.5 V-7" transform="rotate(${(hh * 30).toFixed(1)})" stroke="#1b2235" stroke-width="2.2" stroke-linecap="round"/><path id="clkM" d="M0 2 V-11" transform="rotate(${(mm * 6).toFixed(1)})" stroke="#1b2235" stroke-width="1.6" stroke-linecap="round"/><circle r="1.6" fill="#d4213a"/>`);
  // pinboard over your desk, with your desk's details on it
  o += quadR(.001, 2.3, 1.38, 4.4, 2.18, '#8a6a45') + quadR(.002, 2.34, 1.42, 4.36, 2.14, '#c89b66');
  o += quadR(.003, 3.55, 1.6, 4.25, 2.06, '#f4f6fa') + onLeft(P(.004, 4.18, 1.92), '<text font-size="7" font-weight="700" fill="#1b2235" font-family="IBM Plex Mono,monospace">DESK 14</text><text y="9" font-size="6" fill="#1b2235" font-family="IBM Plex Mono,monospace">DATA: A12</text><text y="17" font-size="5" fill="#56627c" font-family="IBM Plex Sans,sans-serif">IT · Floor 2</text>');
  o += quadR(.003, 2.5, 1.55, 3.3, 2.04, '#ffd84d') + onLeft(P(.004, 3.22, 1.9), '<text font-size="6.5" font-weight="700" fill="#5a4210" font-family="IBM Plex Sans,sans-serif">Welcome,</text><text y="9" font-size="6.5" font-weight="700" fill="#5a4210" font-family="IBM Plex Sans,sans-serif">Alex! — Kim</text>');
  o += [[2.58, 1.98], [3.62, 2.0], [4.2, 2.0]].map(([y, z]) => { const p = P(.005, y, z); return `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2" fill="#d4213a"/>`; }).join('');
  // fire extinguisher, door, exit sign
  o += quadL(7.48, .001, 1.24, 7.76, 1.5, '#c62d2d') + onRight(P(7.51, .002, 1.42), '<text font-size="7.5" font-weight="700" fill="#fff" font-family="IBM Plex Sans,sans-serif">FIRE</text>');
  o += cyl(7.62, .1, .075, .58, '#c62d2d', '#e04848', .44) + cyl(7.62, .1, .03, .07, '#222833', '#2e3542', 1.02);
  o += quadL(8.05, .001, 0, 9.35, 2.25, '#56617a') + quadL(8.12, .002, 0, 9.28, 2.18, 'light-dark(#b9a27e,#4a3f30)') + quadL(8.55, .003, 1.45, 8.85, 1.95, 'light-dark(#c7d8ee,#4f6a90)');
  o += glowDot(P(9.12, .004, 1.05), false, '#000', 3);
  o += box(8.32, 0, 2.27, .72, .07, .2, {t:'#1f3a2b', l:'#145a35', r:'#0f4529'}) + quadL(8.35, .071, 2.29, 9.01, 2.45, '#1fae5e', 'style="filter:drop-shadow(0 0 6px rgba(67,214,154,.7))"');
  o += onRight(P(8.42, .072, 2.39), `<text font-size="9" font-weight="700" fill="#fff" font-family="IBM Plex Sans,sans-serif" letter-spacing="1">EXIT →</text>`);
  return o;
}
function floorDecor(s){
  let o = quadT(0, 0, .2, 8, .0006, 'rgba(0,0,0,.08)') + quadT(0, 0, 10, .2, .0006, 'rgba(0,0,0,.08)');
  o += quadT(0, 0, 10, 8, .0007, 'url(#sheen)');
  for (const [x, y, rx] of [[2.2, 4.3, 150], [6.2, 2.0, 140], [7.6, 6.1, 120]]) { const p = P(x, y); o += `<ellipse cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" rx="${rx}" ry="${rx / 2}" fill="url(#pool)"/>`; }
  o += quadT(6.6, 5.3, 8.65, 7.1, .0009, 'light-dark(rgba(31,99,214,.12),rgba(106,166,255,.10))', 'stroke="light-dark(rgba(31,99,214,.25),rgba(106,166,255,.22))" stroke-width="1.2"'); // rug
  return o;
}
function walkupArt(s){
  const w = whoWaiting(s);
  let o = `<g class="go" data-go="walkup" data-d="-1" data-flat="1" tabindex="0" role="button" aria-label="IT HELP walk-up spot${w ? `: ${w.name} is waiting` : ': nobody waiting'}">`;
  o += quadT(MAT.x, MAT.y, MAT.x + MAT.w, MAT.y + MAT.d, .002, 'light-dark(#3a4560,#141a28)', 'stroke="light-dark(#2a3142,#3a4560)" stroke-width="1.5"');
  o += onFloor(P(MAT.x + .55, MAT.y + .45, .003), '<text font-size="10" font-weight="700" letter-spacing="1.5" fill="#ff5468" font-family="IBM Plex Mono,monospace" text-anchor="middle">IT HELP</text>');
  o += quadT(MAT.x, MAT.y, MAT.x + MAT.w, MAT.y + MAT.d, .004, 'none', 'class="glow" stroke="var(--blue)" stroke-width="3"') + '</g>';
  return o;
}
function room(s){
  let floor = '';
  for (let x = 0; x < 10; x++) for (let y = 0; y < 8; y++) floor += quadT(x, y, x + 1, y + 1, 0, (x + y) % 2 ? 'var(--fA)' : 'var(--fB)', 'stroke="var(--edge)" stroke-opacity=".22" stroke-width=".7"');
  floor += quadT(0, 0, 10, 8, .0004, 'url(#carpet)');
  floor += quadL(0, 8, -.28, 10, 0, 'var(--edge)') + quadR(10, 0, -.28, 8, 0, 'var(--edge)');
  floor += floorDecor(s);
  let walls = quadR(0, 0, 0, 8, 3, 'var(--wallL)') + quadL(0, 0, 0, 10, 3, 'var(--wallR)');
  walls += quadR(0, 0, 0, 8, .14, 'var(--trim)') + quadL(0, 0, 0, 10, .14, 'var(--trim)');
  walls += quadT(-.15, -.15, 0, 8, 3, 'var(--trim)') + quadT(-.15, -.15, 10, 0, 3, 'var(--trim)');
  walls += wallDecor(s);
  const n = issues(s).length;
  const board = `<g class="go" data-go="board" tabindex="0" role="button" aria-label="HELP: done so far, mistakes, rewind. Help board${n ? ` · ${n} to fix` : ''}. Opens Help">
    ${quadR(.001, 5.25, 1.0, 7.75, 2.3, '#8c97ab')}${quadR(.002, 5.32, 1.06, 7.68, 2.24, '#f7f9fc')}
    ${quadR(.003, 5.25, .96, 7.75, 1.0, '#6f7a8f')}
    ${onLeft(P(.004, 7.45, 2.02), `<text font-size="20" font-weight="700" fill="#1f63d6" font-family="IBM Plex Sans,sans-serif">HELP</text><text y="20" font-size="11" fill="#3a4560" font-family="IBM Plex Sans,sans-serif">✓ done so far</text><text y="35" font-size="11" fill="#d4213a" font-family="IBM Plex Sans,sans-serif">✗ mistakes</text><text y="50" font-size="11" fill="#3a4560" font-family="IBM Plex Sans,sans-serif">↺ rewind</text>`)}
    ${quadR(.005, 5.25, 1.0, 7.75, 2.3, 'none', 'class="glow" stroke="var(--blue)" stroke-width="3"')}
    ${pill(P(0, 6.5, 2.62), 'Help board' + (n ? ` · ${n}` : ''), n ? 120 : 96)}</g>`;
  const labels = [];
  const st = (id, label, art, d, labelAt, w, foot) => { labels.push(`<g class="go" data-go="${id}" aria-hidden="true">${pill(labelAt, id === 'deskroom' ? 'Your desk' : label.split(':')[0], w)}</g>`); return {d, html:`<g class="go" data-go="${id}" data-d="${d}" data-b="${foot[0] + .05},${foot[1] + .05},${foot[2] - .05},${foot[3] - .05}" tabindex="0" role="button" aria-label="${esc(label)}">${art}${quadT(foot[0], foot[1], foot[2], foot[3], .002, 'none', 'class="glow" stroke="var(--blue)" stroke-width="3"')}</g>`}; };
  const it = (b, html) => ({d:b.x + b.w / 2 + b.y + b.d / 2, html:`<g data-d="${(b.x + b.w / 2 + b.y + b.d / 2).toFixed(2)}" data-b="${b.x},${b.y},${(b.x + b.w).toFixed(2)},${(b.y + b.d).toFixed(2)}" aria-hidden="true">${html}</g>`});
  const deskGo = deskTarget(s), w = whoWaiting(s), kimAway = w && w.who === 'kim';
  const items = [
    st('deskroom', `DESK 14, your desk: ${deskGo === 'desk' ? 'set up the computer and cables' : 'use your computer'}`, deskArt(s), DESK.x + DESK.w / 2 + DESK.y + DESK.d / 2, P(1.25, 3.55, 1.32), 84, [DESK.x - .05, DESK.y - .05, DESK.x + DESK.w + .05, DESK.y + DESK.d + .05]),
    st('printer', 'Printer: Floor 2, FL2-Mono', printerArt(s), PRN.x + PRN.w / 2 + PRN.y + PRN.d / 2, P(6.35, .55, 1.55), 70, [PRN.x - .05, PRN.y - .05, PRN.x + PRN.w + .05, PRN.y + PRN.d + .05]),
    it(CHAIR, chairArt(CHAIR, ['#2b3a5e', '#1f2b47', '#182238']) + chairBack(CHAIR, ['#2b3a5e', '#1f2b47', '#243150'], 'x')),
    it({x:4.35, y:2.86, w:.5, d:.46}, chairArt({x:4.38, y:2.86, w:.44, d:.44}, ['#2f3648', '#232a39', '#1a1f2c']) + chairBack({x:4.38, y:2.86, w:.44, d:.44}, ['#2f3648', '#232a39', '#1a1f2c'], 'y0') + seated(4.6, 3.08, SAM)),
    it(POD, podArt(s)),
    it({x:5.33, y:4.86, w:.5, d:.46}, chairArt({x:5.36, y:4.86, w:.44, d:.44}, ['#2f3648', '#232a39', '#1a1f2c']) + (kimAway ? '' : seated(5.58, 5.0, Object.assign({}, KIM, {front:false}))) + chairBack({x:5.36, y:4.86, w:.44, d:.44}, ['#2f3648', '#232a39', '#1a1f2c'], 'y1')),
    {d:-1, html:walkupArt(s)},
    ...props(s)
  ];
  if (w) items.push(it(VBOX, standing(VISIT[0], VISIT[1], w.look)));
  items.sort((a, b) => a.d - b.d);
  if (ringing(s)) labels.push(`<g class="go ringing" data-go="computer" aria-hidden="true">${pill(P(.75, 2.75, 2.0), 'Phone ringing', 116)}</g>`);
  labels.push(`<g class="go" data-go="walkup" aria-hidden="true">${pill(P(8.7, 1.55, w ? 1.55 : .5), w ? `${w.name} is here` : 'Walk-up', w ? 116 : 74)}</g>`);
  return `<svg id="roomSvg" class="room" viewBox="0 0 760 560" role="group" aria-label="The office. Select a place to walk to it, or select anywhere in the room to walk there.">
    <defs>
      <radialGradient id="pool"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <radialGradient id="wash"><stop offset="0" stop-color="#fff" stop-opacity=".13"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <linearGradient id="sheen" gradientUnits="userSpaceOnUse" x1="120" y1="240" x2="600" y2="540"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".42" stop-color="#fff" stop-opacity=".05"/><stop offset=".5" stop-color="#fff" stop-opacity=".01"/><stop offset=".62" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="light-dark(#8cc4ff,#3a6fb0)"/><stop offset="1" stop-color="light-dark(#e6f3ff,#9cc3ec)"/></linearGradient>
      <linearGradient id="deskTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8b57f"/><stop offset="1" stop-color="#c49a62"/></linearGradient>
      <linearGradient id="wall" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1f63d6"/><stop offset=".6" stop-color="#5a3fc0"/><stop offset="1" stop-color="#d4213a"/></linearGradient>
      <pattern id="carpet" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6L6 0" stroke="#000" stroke-opacity=".05" stroke-width="1"/></pattern>
      <filter id="sb" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.2"/></filter>
    </defs>
    ${walls}
    <g data-floor="1">${floor}</g>
    <g id="dest"></g>
    ${board}
    <g id="world">${items.map(i => i.html).join('')}</g>
    <g id="labels">${labels.join('')}</g>
  </svg>`;
}
const deskTarget = s => s.dev && wiredDone(s) && (s.dev === 'laptop' || s.psu) ? 'computer' : 'desk';

function carryArt(){ return ''; } // nothing to carry in the office (yet)
function heroArt(){
  const p = P(hero.x, hero.y);
  return `<g id="hero" transform="translate(${p[0].toFixed(2)},${p[1].toFixed(2)})"><ellipse class="sh" rx="15" ry="6" fill="rgba(0,0,0,.32)"/>
    <g class="body"><g class="flip" transform="scale(${hero.sx},1)">
      <g class="leg l"><rect x="-7" y="-27" width="6" height="25" rx="3" fill="#2b3a5e"/><rect x="-8.5" y="-4.5" width="8.5" height="5" rx="2.2" fill="#141821"/></g>
      <g class="leg r"><g class="tapg"><rect x="1" y="-27" width="6" height="25" rx="3" fill="#243150"/><rect x="0" y="-4.5" width="8.5" height="5" rx="2.2" fill="#141821"/></g></g>
      <g class="torso">
        <g class="arm l"><rect x="-15" y="-49" width="6" height="23" rx="3" fill="#2f66cf"/><circle cx="-12" cy="-25" r="3" fill="#e2ad86"/></g>
        <path d="M-11 -30 L-11 -44 Q-11 -52 -3 -52 L3 -52 Q11 -52 11 -44 L11 -30 Q0 -26 -11 -30Z" fill="#3a7bf0"/>
        <path d="M-11 -31.5 Q0 -27.5 11 -31.5 L11 -30 Q0 -26 -11 -30Z" fill="#2a5fc7"/>
        <g class="f"><path d="M-5 -51 L0 -40 L5 -51" stroke="#ff5468" stroke-width="1.6" fill="none"/><rect x="-3" y="-41" width="6" height="7" rx="1" fill="#f4f6fa"/></g>
        <path class="bk" d="M-8 -51 Q0 -45 8 -51 L8 -46 Q0 -40 -8 -46Z" fill="#2f66cf" display="none"/>
        <g class="arm r"><rect x="9" y="-49" width="6" height="23" rx="3" fill="#356fdc"/><circle cx="12" cy="-25" r="3" fill="#e7b48d"/><rect x="8.7" y="-30.6" width="6.6" height="2.6" rx="1" fill="#1b2235"/><rect x="10.7" y="-31" width="2.6" height="3.4" rx=".7" fill="#dfe4ec"/></g>
        <g class="arm2" opacity="0"><rect x="9" y="-49" width="6" height="16" rx="3" fill="#356fdc"/><path d="M12 -35 L18.5 -43" stroke="#356fdc" stroke-width="6" stroke-linecap="round"/><circle cx="19.6" cy="-44.4" r="3" fill="#e7b48d"/><path d="M15.4 -41.6 L18 -38.6" stroke="#1b2235" stroke-width="3.2"/><circle cx="16.4" cy="-40.4" r="1.5" fill="#dfe4ec"/></g>
        <g class="head"><circle cy="-61" r="10" fill="#e7b48d"/>
        <g class="f"><path d="M-10 -62 Q-10 -73 0 -73 Q10 -73 10 -64 Q5 -68 -2 -66 Q-6 -64 -10 -58Z" fill="#3b2a20"/>
          <circle cx="4" cy="-61" r="1.3" fill="#1b1b1b"/><circle cx="8" cy="-61" r="1.3" fill="#1b1b1b"/><path d="M5 -56 q2 1 4 0" stroke="#9b5e45" stroke-width="1.2" fill="none"/></g>
        <path class="bk" d="M-10.4 -60 Q-11 -73 0 -73 Q11 -73 10.4 -60 Q10 -53.5 0 -52.5 Q-10 -53.5 -10.4 -60Z" fill="#3b2a20" display="none"/></g>
        ${carryArt()}
      </g>
    </g></g></g>`;
}


/* ---------- life: a real clock, and the man fidgets when he's left standing ---------- */
function clockHands(){ // the wall clock shows the time in the story
  const m = S.t % 60, h = Math.floor(S.t / 60) % 12 + m / 60;
  const H = document.getElementById('clkH'), M = document.getElementById('clkM');
  if (H) H.setAttribute('transform', `rotate(${(h * 30).toFixed(1)})`);
  if (M) M.setAttribute('transform', `rotate(${(m * 6).toFixed(1)})`);
}
setInterval(clockHands, 15000);
const FIDGETS = ['fid-look', 'fid-tap', 'fid-watch'];
let fidT = 0, fidNext = 4, fidLast = '', fidAuto = true;
function fidget(c){
  const g = document.getElementById('hero');
  if (!g || walking || FIDGETS.some(f => g.classList.contains(f))) return false;
  if (!c) { const opts = FIDGETS.filter(f => f !== fidLast && !(hold && f === 'fid-watch')); c = opts[Math.floor(Math.random() * opts.length)]; }
  fidLast = c; fidT = 0; fidNext = 4 + Math.floor(Math.random() * 5);
  g.querySelector('.flip').style.setProperty('--sx', hero.sx.toFixed(3));
  g.classList.add(c);
  setTimeout(() => g.classList.remove(c), 2700);
  return true;
}
setInterval(() => {
  if (!fidAuto || !document.getElementById('hero') || walking || reduce.matches || document.hidden || tab !== 'room') { fidT = 0; return; }
  if (++fidT >= fidNext) fidget();
}, 1000);


/* ---------- walking: go anywhere, round the furniture, with eased speed and a stride-matched walk cycle ---------- */
const FLOOR = {x0:.4, y0:.4, x1:9.6, y1:7.6}, PAD = .32, CELL = .25, NX = 40, NY = 32;
const VMAX = 4.2, ACC = 11, DEC = 12, STRIDE = 1.5; // tiles per second, tiles per second², tiles per full step cycle
const inBox = (x, y, b, m) => x > b.x - m && x < b.x + b.w + m && y > b.y - m && y < b.y + b.d + m;
let OB = [];
const obstacles = () => (OB = [DESK, CHAIR, PODB, PRN, PAPER, CAB, PLANT, PLANT2, BIN, COOLER, COAT, SIGN, TABLE, ...(whoWaiting(S) ? [VBOX] : [])]);
const free = (x, y) => x >= FLOOR.x0 - 1e-6 && x <= FLOOR.x1 + 1e-6 && y >= FLOOR.y0 - 1e-6 && y <= FLOOR.y1 + 1e-6 && !OB.some(b => inBox(x, y, b, PAD));
function sight(a, b){
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .04));
  for (let k = 1; k < n; k++) { const t = k / n; if (!free(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false; }
  return true;
}
function snap(q){ // the nearest spot he can actually stand on
  obstacles();
  const x = Math.min(FLOOR.x1, Math.max(FLOOR.x0, q[0])), y = Math.min(FLOOR.y1, Math.max(FLOOR.y0, q[1]));
  if (free(x, y)) return [x, y];
  let best = null, bd = 1e9;
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
    const c = [(i + .5) * CELL, (j + .5) * CELL], d = (c[0] - x) ** 2 + (c[1] - y) ** 2;
    if (d < bd && free(c[0], c[1])) { bd = d; best = c; }
  }
  // slide from that cell towards the click while still standing somewhere free
  for (let t = 1; t > 0; t -= .1) { const c = [best[0] + (x - best[0]) * t, best[1] + (y - best[1]) * t]; if (free(c[0], c[1])) return c; }
  return best;
}
function astar(a, b){
  const cell = q => [Math.min(NX - 1, Math.max(0, Math.floor(q[0] / CELL))), Math.min(NY - 1, Math.max(0, Math.floor(q[1] / CELL)))];
  const ok = (i, j) => i >= 0 && j >= 0 && i < NX && j < NY && free((i + .5) * CELL, (j + .5) * CELL);
  const near = ([i, j]) => { if (ok(i, j)) return [i, j]; for (let r = 1; r < 6; r++) for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) if (ok(i + di, j + dj)) return [i + di, j + dj]; return [i, j]; };
  const [si, sj] = near(cell(a)), [ti, tj] = near(cell(b)), K = (i, j) => j * NX + i;
  const g = new Map([[K(si, sj), 0]]), from = new Map(), open = [[Math.hypot(ti - si, tj - sj), si, sj]], shut = new Set();
  while (open.length) {
    let m = 0; for (let k = 1; k < open.length; k++) if (open[k][0] < open[m][0]) m = k;
    const [, i, j] = open.splice(m, 1)[0], k0 = K(i, j);
    if (shut.has(k0)) continue; shut.add(k0);
    if (i === ti && j === tj) break;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue;
      const ni = i + di, nj = j + dj;
      if (!ok(ni, nj) || (di && dj && (!ok(i + di, j) || !ok(i, j + dj)))) continue;
      const ng = g.get(k0) + (di && dj ? Math.SQRT2 : 1), nk = K(ni, nj);
      if (ng < (g.get(nk) ?? 1e9)) { g.set(nk, ng); from.set(nk, k0); open.push([ng + Math.hypot(ti - ni, tj - nj), ni, nj]); }
    }
  }
  const cells = []; for (let k = K(ti, tj); k !== undefined; k = from.get(k)) { cells.unshift([(k % NX + .5) * CELL, (Math.floor(k / NX) + .5) * CELL]); if (k === K(si, sj)) break; }
  return [a, ...cells, b];
}
function pull(pts){ // keep only the corners he really needs
  const out = [pts[0]]; let i = 0;
  while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !sight(pts[i], pts[j])) j--; out.push(pts[j]); i = j; }
  return out;
}
function round(pts){ // swap each sharp corner for a gentle curve
  if (pts.length < 3) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, p, c] = [pts[i - 1], pts[i], pts[i + 1]], la = Math.hypot(p[0] - a[0], p[1] - a[1]), lc = Math.hypot(c[0] - p[0], c[1] - p[1]);
    if (la < 1e-6 || lc < 1e-6) continue;
    const r = Math.min(.5, la * .45, lc * .45), A = [p[0] + (a[0] - p[0]) / la * r, p[1] + (a[1] - p[1]) / la * r], B = [p[0] + (c[0] - p[0]) / lc * r, p[1] + (c[1] - p[1]) / lc * r];
    for (let k = 0; k <= 10; k++) { const t = k / 10, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]); }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function plan(a, b){ obstacles(); b = snap(b); return round(sight(a, b) ? [a, b] : pull(astar(a, b))); }

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
function faceTowards(dx, dy){ // world direction -> which way he faces on screen (with a little hysteresis)
  const sx = dx - dy, sy = (dx + dy) / 2, l = Math.hypot(sx, sy) || 1;
  if (Math.abs(sx / l) > .12) hero.face = sx > 0 ? 1 : -1;
  if (sy / l < -.2) hero.back = true; else if (sy / l > .2) hero.back = false;
}
function placeHero(){
  const g = document.getElementById('hero'), world = document.getElementById('world');
  if (!g || !world) return;
  const p = P(hero.x, hero.y), amp = Math.min(1, hero.speed / VMAX), sw = Math.sin(hero.phase), up = Math.abs(Math.cos(hero.phase));
  g.setAttribute('transform', `translate(${p[0].toFixed(2)},${p[1].toFixed(2)})`);
  g.classList.toggle('walking', hero.speed > .05);
  if (hero.speed > .05) g.classList.remove(...FIDGETS);
  g.querySelector('.sh').setAttribute('rx', (15 - up * 1.6 * amp).toFixed(2));
  g.querySelector('.body').setAttribute('transform', `translate(0,${(-up * 2.4 * amp).toFixed(2)})`);
  g.querySelector('.flip').setAttribute('transform', `scale(${hero.sx.toFixed(3)},1) rotate(${(4 * amp).toFixed(2)})`);
  const leg = sw * 24 * amp, arm = sw * 16 * amp;
  g.querySelector('.leg.l').setAttribute('transform', `translate(0,${(-Math.max(0, sw) * 2.2 * amp).toFixed(2)}) rotate(${leg.toFixed(2)},-4,-26)`);
  g.querySelector('.leg.r').setAttribute('transform', `translate(0,${(-Math.max(0, -sw) * 2.2 * amp).toFixed(2)}) rotate(${(-leg).toFixed(2)},4,-26)`);
  const carry = !!hold; // arms forward, holding it, instead of swinging
  g.querySelector('.arm.l').setAttribute('transform', `rotate(${carry ? -42 : (-arm).toFixed(2)},-12,-47)`);
  g.querySelector('.arm.r').setAttribute('transform', `rotate(${carry ? -42 : arm.toFixed(2)},12,-47)`);
  const c = g.querySelector('.carry'); if (c) c.setAttribute('display', hero.back ? 'none' : 'inline');
  g.querySelectorAll('.f').forEach(e => e.setAttribute('display', hero.back ? 'none' : 'inline'));
  g.querySelectorAll('.bk').forEach(e => e.setAttribute('display', hero.back ? 'inline' : 'none'));
  // draw him after every piece of furniture he's in front of, and before the rest
  const kids = [...world.children].filter(c => c !== g);
  let idx = -1;
  kids.forEach((c, i) => { if (c.dataset.flat) return void (idx = Math.max(idx, i)); const [x0, y0, x1, y1] = c.dataset.b.split(',').map(Number); if (hero.x >= x1 || hero.y >= y1) idx = i; });
  const next = kids[idx + 1] || null;
  if (g.nextSibling !== next || (!next && world.lastChild !== g)) world.insertBefore(g, next);
  document.querySelectorAll('#labels .pill').forEach(l => {
    const lx = +l.dataset.x, ly = +l.dataset.y, lw = +l.dataset.w / 2;
    l.classList.toggle('faded', p[0] + 16 > lx - lw && p[0] - 16 < lx + lw && p[1] + 4 > ly - 15 && p[1] - 78 < ly + 11);
  });
}
let raf = 0, last = 0, walkId = 0;
function tick(now){
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  const w = walking;
  if (w) {
    const left = w.total - w.s, was = hero.speed;
    hero.speed = Math.max(0, Math.min(VMAX, hero.speed + ACC * dt, Math.sqrt(2 * DEC * Math.max(0, left))));
    if (left < .004 || hero.speed < 1e-3 && left < .05) {
      w.s = w.total; walking = null; hero.speed = was + DEC * dt; // brakes on at the same rate below, so his legs settle rather than freeze
      if (w.look) faceTowards(w.look[0] - hero.x, w.look[1] - hero.y);
      if (w.done) { const id = w.id; setTimeout(() => { if (id === walkId && !walking) w.done(); }, 170); }
    } else w.s = Math.min(w.total, w.s + Math.max(hero.speed, .05) * dt);
    let k = 1; while (k < w.L.length - 1 && w.L[k] < w.s) k++;
    const a = w.path[k - 1], b = w.path[k], seg = (w.L[k] - w.L[k - 1]) || 1, t = Math.min(1, Math.max(0, (w.s - w.L[k - 1]) / seg));
    let nx = a[0] + (b[0] - a[0]) * t, ny = a[1] + (b[1] - a[1]) * t;
    if (!walking) { const end = w.path[w.path.length - 1]; nx = end[0]; ny = end[1]; } // land exactly on the spot
    if (walking) { const mx = nx - hero.x, my = ny - hero.y, ml = Math.hypot(mx, my); if (ml > 1e-6) { hero.hx = mx / ml; hero.hy = my / ml; } faceTowards(hero.hx || b[0] - a[0], hero.hy || b[1] - a[1]); }
    hero.phase += Math.hypot(nx - hero.x, ny - hero.y) / STRIDE * 2 * Math.PI;
    hero.x = nx; hero.y = ny;
  }
  if (!walking) hero.speed = Math.max(0, hero.speed - DEC * dt);
  hero.sx += (hero.face - hero.sx) * (1 - Math.exp(-dt * 18)); // a quick turn, not a snap
  if (Math.abs(hero.face - hero.sx) < .01) hero.sx = hero.face;
  placeHero();
  raf = (walking || hero.sx !== hero.face || hero.speed > 0) && document.getElementById('hero') ? requestAnimationFrame(tick) : 0;
}
function walkTo(target, then, look){
  const goal = snap(target), id = ++walkId, done = () => { arrivedCheck(); if (then) then(); };
  if (reduce.matches) {
    hero.x = goal[0]; hero.y = goal[1]; hero.speed = 0; walking = null;
    if (look) faceTowards(look[0] - hero.x, look[1] - hero.y);
    hero.sx = hero.face; placeHero(); return done && done();
  }
  const path = plan([hero.x, hero.y], goal), L = [0];
  for (let i = 1; i < path.length; i++) L.push(L[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  if (path.length > 1 && L[1] > 0) { const dot = ((path[1][0] - path[0][0]) * hero.hx + (path[1][1] - path[0][1]) * hero.hy) / L[1]; hero.speed *= Math.max(0, dot); }
  walking = {path, L, s:0, total:L[L.length - 1], done, look, id};
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
}
// walking off and leaving the computer signed in and unlocked is how the office cake email happens
function arrivedCheck(){
  if (Math.hypot(hero.x - SPOTS.desk[0], hero.y - SPOTS.desk[1]) > 1.4 && signedIn(S) && S.on && !S.locked && !S.away)
    act('away', 'Walked away from your desk and left the computer unlocked. While you were gone, someone used it to send an email as you', s => { s.away = true; fuAdd(s, 'cakes'); }, true);
}
function marker(q){
  const d = document.getElementById('dest'); if (!d) return;
  const c = P(q[0], q[1]);
  d.innerHTML = `<g transform="translate(${c[0].toFixed(1)},${c[1].toFixed(1)})"><ellipse class="ring" rx="16" ry="8" fill="none" stroke="var(--blue)" stroke-width="2.5"/><ellipse class="dot" rx="5" ry="2.5" fill="var(--blue)"/></g>`;
}
function go(place, instant){
  pick = null;
  if (place === 'room') { tab = 'room'; msg = ''; save(); return render(); }
  if (tab !== 'room') { tab = 'room'; render(); }
  const arrive = () => { if (place === 'board') { msg = ''; render(); return openHelp(); } tab = place === 'deskroom' ? deskTarget(S) : place; msg = ''; save(); render(); const b = document.querySelector('.cbar [data-go]'); if (b) b.focus({preventScroll:true}); };
  const spot = place === 'deskroom' ? 'desk' : place;
  if (instant) { const t = SPOTS[spot]; hero.x = t[0]; hero.y = t[1]; hero.speed = 0; walking = null; if (LOOK[spot]) faceTowards(LOOK[spot][0] - t[0], LOOK[spot][1] - t[1]); hero.sx = hero.face; arrivedCheck(); return arrive(); }
  walkTo(SPOTS[spot], arrive, LOOK[spot]);
}


/* ---------- the desk close-up: leaning over the back of your desk, where the cables go ---------- */
const DV = cam(40, 30, .16, .52, .82), DU = cam(40, 262, .16, .52, .82); // the desk top, and the floor underneath it
// where each socket sits on screen, and which way a cable comes into it (up: from above; out: hangs down from a port on a face)
const SK = {
  m3:[DV.C(200, 386, 12), 'up'], m4:[DV.C(248, 386, 12), 'up'],
  f2:[DU.C(162, 300, 10), 'up'], a12:[DU.C(235, 300, 10), 'up'], a13:[DU.C(285, 300, 10), 'up'],
  tb:[DV.C(625, 330, 9), 'out'], uc:[DV.C(652, 330, 9), 'out'], lua:[DV.C(684, 330, 9), 'out'],
  d1:[DV.C(462, 356, 14), 'out'], d2:[DV.C(488, 356, 14), 'out'], du1:[DV.C(515, 356, 14), 'out'], du2:[DV.C(537, 356, 14), 'out'],
  u1:[DU.C(490, 360, 180), 'out'], u2:[DU.C(490, 360, 156), 'out'], u3:[DU.C(514, 360, 180), 'out'], u4:[DU.C(514, 360, 156), 'out'],
  mdp:[DU.C(592, 360, 180), 'out'], mh:[DU.C(592, 360, 156), 'out'],
  g1:[DU.C(498, 360, 99), 'out'], g2:[DU.C(526, 360, 99), 'out'], g3:[DU.C(554, 360, 99), 'out'], gh:[DU.C(588, 360, 99), 'out']
};
// where each cable is fixed, and where its loose end lies when it isn't plugged in
const HS = [367, 183]; // where the headset's lead leaves its right ear cup
const CB = s => ({
  brick:{a:DV.C(320, 392, 8), rest:[290, 196], col:'#1b2030', w:4.6},
  host:{a:DV.C(582, 356, 14), rest:DV.C(592, 386, 0), col:'#2a2f3d', w:4.2},
  pwr:{a:DU.C(574, 360, 34), rest:DU.C(420, 388, 0), col:'#1b2030', w:5},
  dpA:{a:DV.C(170, 134, 45), rest:DV.C(250, 188, 0), col:'#2a2f3d', w:4},
  dpB:{a:DV.C(480, 134, 45), rest:DV.C(515, 192, 0), col:'#2a2f3d', w:4},
  lan:{a:s.dev === 'desktop' ? DU.C(548, 360, 167) : DV.C(564, 356, 14), rest:DU.C(380, 336, 0), col:'#3a7bf0', w:4},
  rx:{a:DV.C(250, 240, 12), rest:DV.C(250, 240, 12), col:null, w:0},
  hs:{a:HS, rest:[354, 203], col:'#1b2030', w:2.8}
});
// cables are led round things, not over them: each one follows its own path, with rounded corners
function route(p, r = 16){
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]], la = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, lc = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, ra = Math.min(r, la / 2), rc = Math.min(r, lc / 2);
    d += ` L${(b[0] + (a[0] - b[0]) * ra / la).toFixed(1)} ${(b[1] + (a[1] - b[1]) * ra / la).toFixed(1)} Q${b[0].toFixed(1)} ${b[1].toFixed(1)} ${(b[0] + (c[0] - b[0]) * rc / lc).toFixed(1)} ${(b[1] + (c[1] - b[1]) * rc / lc).toFixed(1)}`;
  }
  const e = p[p.length - 1]; return d + ` L${e[0].toFixed(1)} ${e[1].toFixed(1)}`;
}
function cablePath(s, c, a, k, p){ // k: the socket it's in, or null when its end p is lying loose
  const x = p[0], y = p[1], desk = s.dev === 'desktop', A = c === 'dpA';
  if (c === 'brick' || c === 'pwr') {
    const out = c === 'brick' ? [a, [284, 224]] : [a, [a[0], 447], [410, 447]];
    if (!k) return c === 'brick' ? [a, [282, 224], [272, 208], [x - 12, y]] : [a, [a[0], 447], [a[0] - 60, 463], [x + 12, y]];
    if (k === 'f2') return c === 'brick' ? [a, [288, 236], [288, 322], [x, 322], p] : [...out, [410, 370], [x, 370], p];
    return c === 'brick' ? [...out, [284, 197], [x, 197], p] : [...out, [410, 197], [x, 197], p];
  }
  if (c === 'host') return k ? [a, [a[0], 228], [x, 228], p] : [a, [a[0] - 3, 224], [x - 12, y]];
  if (c === 'lan') {
    const down = desk ? [a, [a[0], 343], [432, 347]] : [a, [a[0], 330]];
    return k ? [...down, [desk ? 405 : 500, 384], [x, 384], p] : [...down, [desk ? 432 : a[0], y], [x + 8, y]];
  }
  if (c === 'hs') return !k ? [a, [370, 196], [x + 9, y]] : desk ? [a, [369, 199], [447, 201], [447, y + 11], [x, y + 11], p] : [a, [370, 232], [x, 232], p];
  // the monitors' DisplayPort leads
  if (!k) return [a, [a[0] - 6, y], [x - 9, y]];
  if (desk) { const v = A ? 424 : 437, b = k === 'mdp' ? 344 : A ? 381 : 385; return [a, A ? [180, 127] : [a[0] - 2, 150], [v, A ? 127 : 150], [v, b], [x, b], p]; }
  return A ? [a, [180, 127], [392, 127], [379, 223], [x, 223], p] : [a, [a[0] - 6, 157], [411, 157], [390, 228], [x, 228], p];
}
const fits = (c, k) => { const C = CABLES[c], K = SOCKETS[k]; if (!C || !K) return false; return (!K.dev || K.dev === C.dev || !C.dev) && (C.kind === K.kind); };
function socketArt(k, p, sel){
  const K = SOCKETS[k] || {kind:k}, x = p[0], y = p[1], st = `stroke="${sel ? '#6aa6ff' : '#5b6680'}" stroke-width="${sel ? 2.4 : 1.1}"`;
  if (K.kind === 'power') return `<rect x="${x - 19}" y="${y - 12}" width="38" height="24" rx="4" fill="#f4f6fa" stroke="${sel ? '#6aa6ff' : '#b9c2d0'}" stroke-width="${sel ? 2.4 : 1.2}"/><rect x="${x - 2}" y="${y - 8}" width="4" height="7" rx="1" fill="#1b2030"/><rect x="${x - 10}" y="${y + 3}" width="7" height="3.6" rx="1" fill="#1b2030"/><rect x="${x + 3}" y="${y + 3}" width="7" height="3.6" rx="1" fill="#1b2030"/>`;
  if (K.kind === 'lan') return `<rect x="${x - 15}" y="${y - 12}" width="30" height="24" rx="3" fill="#f4f6fa" stroke="${sel ? '#6aa6ff' : '#b9c2d0'}" stroke-width="${sel ? 2.4 : 1.2}"/><rect x="${x - 8}" y="${y - 7}" width="16" height="12" rx="1.5" fill="#0b0f18"/><rect x="${x - 4}" y="${y + 5}" width="8" height="3" fill="#0b0f18"/>`;
  if (K.kind === 'usb') return `<rect x="${x - 8}" y="${y - 3.5}" width="16" height="7" rx="1" fill="#05070c" ${st}/><rect x="${x - 6}" y="${y - 2.2}" width="12" height="2.4" fill="#2f66cf"/>`;
  if (K.kind === 'usbc') return `<rect x="${x - 7}" y="${y - 3}" width="14" height="6" rx="3" fill="#05070c" ${st}/><rect x="${x - 4}" y="${y - .8}" width="8" height="1.6" rx=".8" fill="#56627c"/>`;
  if (K.kind === 'dp') return `<path d="M${x - 8} ${y - 4.5} h16 v9 h-13 l-3 -3z" fill="#05070c" ${st}/>`;
  return `<path d="M${x - 8.5} ${y - 4} h17 v4.5 l-2.5 3.5 h-12 l-2.5 -3.5z" fill="#05070c" ${st}/>`; // hdmi
}
function plugArt(c, p, way){ // the plug on the end of a cable
  const k = CABLES[c].kind, x = p[0], y = p[1], col = k === 'lan' ? '#3a7bf0' : '#20263a';
  if (k === 'power') return `<rect x="${x - 14}" y="${y - 13}" width="28" height="20" rx="4" fill="#20263a" stroke="#0b0f18"/><rect x="${x - 9}" y="${y - 10}" width="18" height="4" rx="2" fill="#3a4358"/><path d="M${x - 5} ${y + 2}h10" stroke="#0b0f18" stroke-width="1.4"/><circle cx="${x}" cy="${y - 2}" r="1.6" fill="#0b0f18"/>`;
  if (way === 'up') return `<rect x="${x - 7}" y="${y - 14}" width="14" height="16" rx="2" fill="${col}" stroke="#0b0f18"/>${k === 'lan' ? `<rect x="${x - 3}" y="${y - 6}" width="6" height="7" rx="1" fill="#cfe0ff" fill-opacity=".7"/><path d="M${x - 5} ${y - 11}h10M${x - 5} ${y - 9}h10" stroke="#1d4fae" stroke-width="1"/>` : ''}`;
  return `<rect x="${x - 8}" y="${y - 5}" width="16" height="12" rx="2.5" fill="${col}" stroke="#0b0f18"/><path d="M${x - 4} ${y + 1}h8M${x - 4} ${y + 3.5}h8" stroke="#48536e" stroke-width="1"/>`;
}
function restArt(c, p){ // a loose cable end lying on the desk or floor
  const k = CABLES[c].kind, x = p[0], y = p[1];
  if (c === 'rx') return `<rect x="${x - 9}" y="${y - 5}" width="18" height="9" rx="2" fill="#20263a" stroke="#0b0f18"/><rect x="${x + 6}" y="${y - 3.5}" width="7" height="6" rx="1" fill="#9aa5b8"/>`;
  if (k === 'power') return `<rect x="${x - 15}" y="${y - 9}" width="30" height="18" rx="4" fill="#20263a" stroke="#0b0f18"/><path d="M${x - 6} ${y - 3}h3M${x + 3} ${y - 3}h3M${x - 1.5} ${y + 3}h3" stroke="#d6b04a" stroke-width="2.4"/>`;
  return `<rect x="${x - 11}" y="${y - 5}" width="22" height="10" rx="3" fill="${k === 'lan' ? '#3a7bf0' : '#20263a'}" stroke="#0b0f18"/><rect x="${x + 7}" y="${y - 3}" width="7" height="6" rx="1" fill="#9aa5b8"/>`;
}
const screw = p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.1" fill="#8d98ab" stroke="#3a4358" stroke-width=".7"/><path d="M${(p[0] - 1.2).toFixed(1)} ${(p[1] - .8).toFixed(1)}l2.4 1.6" stroke="#2a3142" stroke-width=".8"/>`;
// a label on the front edge of the desk, out of the way of the cables
const lip = (x, t) => { const p = DV.C(x, 420, -18); return `<text x="${p[0].toFixed(1)}" y="${p[1].toFixed(1)}" class="lbl m" font-size="10.5" text-anchor="middle">${t}</text>`; };
// the label style sets one size for every label; close-ups need each label's own size
const sized = o => o.replace(/class="lbl m" font-size="([\d.]+)"/g, 'class="lbl m" style="font-size:$1px"');
function deskView(s){
  const {C, top, front, side, box, T} = DV, U = DU, lap = s.dev === 'laptop', desk = s.dev === 'desktop';
  let o = `<rect x="-800" width="2400" height="500" fill="url(#cWall)"/>`;
  // under the desk: carpet in shadow, the floor box, and the tower if you picked a desktop
  const edge = C(0, 420, -26)[1];
  o += `<rect x="-800" y="${(edge - 2).toFixed(1)}" width="2400" height="${(502 - edge).toFixed(1)}" fill="url(#cUnder)"/>`;
  o += U.top(-700, 40, 2200, 30, 0, 'rgba(0,0,0,.35)');
  // carpet tiles, and the desk's steel legs
  const seam = 'stroke="light-dark(#5d677b,#2a3550)" stroke-opacity=".55" stroke-width="1"';
  for (const y of [130, 270, 410, 550]) o += U.line([-900, y, 0], [1900, y, 0], seam);
  for (let x = -760; x < 1700; x += 170) o += U.line([x, 40, 0], [x, 700, 0], seam);
  for (const x of [-22, 716]) o += U.box(x, 60, 0, 60, 14, 5, {t:'#6b768d', f:'#4a5268', r:'#3a4358'}) + U.box(x + 20, 60, 5, 18, 12, 190, {t:'#6b768d', f:'light-dark(#59637a,#343d52)', r:'#262d3f'}) + U.front(x + 23, 72.2, 4, 5, 185, 'rgba(255,255,255,.08)');
  // the floor box: two power sockets and two data ports, with its lid flipped up
  o += U.top(56, 258, 284, 112, .2, 'rgba(0,0,0,.35)', 'filter="url(#cSoft2)"');
  o += U.box(50, 250, 0, 280, 110, 10, {t:'#c9d1dd', f:'#9aa5b8', r:'#7d889c', s:'rgba(30,40,60,.4)'});
  o += U.front(50, 250, 280, 10, 72, '#b9c2cf', 'stroke="#7d889c" stroke-width="1"') + U.front(60, 250.2, 260, 16, 60, '#aab4c3');
  o += U.front(170, 250.4, 120, 50, 18, '#f4f6fa', 'stroke="#d8b021" stroke-width="1.4"') + [[66, 23], [304, 23], [66, 70], [304, 70]].map(([x, z]) => screw(U.C(x, 250.3, z))).join('') + U.T(114, 250.5, 55, 'FLOOR BOX 14', 'font-size="8.5" font-weight="700" fill="#56617a" text-anchor="middle" class="mono"') + U.T(114, 250.5, 38, '230 V + DATA', 'font-size="7.5" fill="#56617a" text-anchor="middle" class="mono"') + U.T(230, 250.5, 55, 'DESK 14 → A12', 'font-size="11" font-weight="700" fill="#1b2235" text-anchor="middle" class="mono"');
  o += U.top(60, 262, 260, 90, 10.1, '#dde3ec', 'stroke="#aab4c3" stroke-width="1"') + U.line([199, 266, 10.2], [199, 350, 10.2], 'stroke="#aab4c3" stroke-width="1.6"') + [[66, 268], [314, 268], [66, 347], [314, 347]].map(([x, y]) => screw(U.C(x, y, 10.2))).join('');
  o += U.front(140, 360.1, 100, 2, 6, '#5b6680') + U.line([143, 360.2, 5], [237, 360.2, 5], 'stroke="#232a39" stroke-width="3" stroke-dasharray="1.6 1.4"'); // the brush strip cables leave by
  o += socketArt('m3', U.C(97, 300, 10), false) + U.T(97, 344, 10, 'F1', 'class="lbl m" font-size="11" text-anchor="middle"');
  o += U.T(162, 344, 10, 'F2', 'class="lbl m" font-size="11" text-anchor="middle"') + U.T(235, 344, 10, 'A12', 'class="lbl m" font-size="11" text-anchor="middle"') + U.T(285, 344, 10, 'A13', 'class="lbl m" font-size="11" text-anchor="middle"');
  if (desk) o += towerArt(s);
  // the desk top and its edge
  o += top(-700, -100, 2200, 520, 0, 'url(#cWood)');
  o += [40, 120, 210, 300, 380].map((y, i) => DV.line([-700, y, 0], [1500, y + (i % 2 ? 6 : -4), 0], `stroke="#7a5428" stroke-opacity=".12" stroke-width="${i % 3 ? 1 : 2}"`)).join('');
  o += [[95, 150, 40], [430, 330, 46], [660, 180, 34], [250, 340, 30]].map(([x, y, w]) => { const p = C(x, y, 0); return `<ellipse cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" rx="${w}" ry="5" fill="none" stroke="#7a5428" stroke-opacity=".13" stroke-width="1.4"/><ellipse cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" rx="${w * .55}" ry="2.4" fill="none" stroke="#7a5428" stroke-opacity=".13" stroke-width="1.2"/>`; }).join('');
  o += front(-700, 420, 2200, -26, 26, '#9c7442') + DV.line([-700, 420, 0], [1500, 420, 0], 'stroke="#e9c993" stroke-width="2"');
  // the monitors' backs, rising out of view, with their stands
  for (const [k, x] of [['dpA', 20], ['dpB', 330]]) {
    o += box(x + 112, 78, 0, 56, 40, 4, {t:'#3d4559', f:'#2a3142', r:'#232a39'}) + box(x + 132, 104, 0, 16, 14, 40, {t:'#3d4559', f:'#2a3142', r:'#232a39'});
    o += box(x, 118, 30, 280, 16, 170, {t:'#3a4256', f:'url(#cBlack)', r:'#141926', s:'rgba(0,0,0,.45)'});
    o += front(x + 20, 134.1, 240, 120, 60, 'rgba(255,255,255,.03)') + front(x + 120, 134.1, 40, 140, 30, '#232a3b');
    // cooling slots, the moulded edge, the rating label, an asset tag and a screw in each corner
    o += Array.from({length:13}, (_, i) => front(x + 22 + i * 7, 134.2, 3.4, 78, 16, '#0f131d')).join('') + front(x + 6, 134.15, 268, 34, 1.4, 'rgba(255,255,255,.1)');
    o += front(x + 20, 134.2, 78, 42, 28, '#d5dbe4') + [50, 55, 60].map((z, i) => front(x + 24, 134.3, [40, 30, 36][i], z + 4, 1.6, '#7d889c')).join('') + Array.from({length:12}, (_, i) => front(x + 68 + i * 2.2, 134.3, i % 3 ? 1 : 1.5, 47, 16, '#1b2030')).join('');
    o += front(x + 206, 134.2, 54, 82, 15, '#f4f6fa', 'stroke="#b9c2d0" stroke-width=".8"') + T(x + 233, 134.3, 86, k === 'dpA' ? 'IT-0448' : 'IT-0449', 'font-size="8" font-weight="700" fill="#1b2235" text-anchor="middle" class="mono"');
    o += screw(C(x + 12, 134.2, 40)) + screw(C(x + 268, 134.2, 40));
    o += front(x + 132, 134.2, 116, 34, 30, '#141926', 'stroke="#2f374b" stroke-width="1"');
    o += socketArt('dp', C(x + 150, 134, 45), false) + T(x + 150, 134, 58, 'DP IN', 'class="lbl m" font-size="10" text-anchor="middle"');
    o += socketArt('hdmi', C(x + 196, 134, 45), false) + T(x + 194, 134, 58, 'HDMI', 'class="lbl m" font-size="10" text-anchor="middle" fill-opacity=".7"');
    o += `<rect x="${(C(x + 232, 134, 45)[0] - 9).toFixed(1)}" y="${(C(x + 232, 134, 45)[1] - 6).toFixed(1)}" width="18" height="12" rx="2" fill="#20263a" stroke="#0b0f18"/>` + T(x + 234, 134, 58, 'POWER', 'class="lbl m" font-size="10" text-anchor="middle" fill-opacity=".7"');
    o += T(x + 140, 134, 104, k === 'dpA' ? 'MONITOR A' : 'MONITOR B', 'class="lbl m" font-size="13" text-anchor="middle"');
  }
  // odds and ends: a tea, a notebook and pen, a paper clip
  if (lap || !s.dev) { const m = C(735, 132, 0), r = `${m[0].toFixed(1)}`, y = m[1];
    o += `<ellipse cx="${m[0] + 5}" cy="${y + 3}" rx="19" ry="8" fill="#000" opacity=".22" filter="url(#cSoft2)"/><ellipse cx="${r}" cy="${y}" rx="22" ry="9" fill="#2f66cf"/><ellipse cx="${r}" cy="${y - 1.5}" rx="22" ry="9" fill="#5b93f2"/><path d="M${m[0] + 13} ${y - 22}q13 0 11 9t-13 7" fill="none" stroke="#dbe2ec" stroke-width="4"/><path d="M${m[0] - 14} ${y - 28}v22a14 6 0 0 0 28 0v-22z" fill="#eef1f6"/><path d="M${m[0] + 5} ${y - 24}v24a14 6 0 0 0 9 -6v-22z" fill="#000" opacity=".08"/><ellipse cx="${r}" cy="${y - 28}" rx="14" ry="6" fill="#f8fafd" stroke="#c3cbd8"/><ellipse cx="${r}" cy="${y - 27}" rx="11.5" ry="4.4" fill="#9a5f33"/><text x="${m[0] - 1}" y="${y - 9}" font-size="9" font-weight="700" fill="#d4213a" text-anchor="middle" class="mono">IT</text>`; }
  { const c = C(556, 222, 0); o += `<path d="M${c[0]} ${c[1]}l9 -3a2.6 2.6 0 0 1 2 5l-12 4a4 4 0 0 1 -3 -7l10 -3.6" fill="none" stroke="#aab5c6" stroke-width="1.4"/>`; }
  // the keyboard and mouse box, with the receiver sitting on top
  o += top(194, 232, 110, 58, .1, 'rgba(0,0,0,.3)', 'filter="url(#cSoft2)"') + box(190, 226, 0, 110, 58, 14, {t:'#f4f6fa', f:'#d8dde5', r:'#c5ccd6', s:'rgba(30,40,60,.3)'});
  o += top(200, 252, 66, 24, 14.1, '#2a3142') + [0, 1, 2].map(r => Array.from({length:9}, (_, i) => top(203 + i * 6.8, 254.5 + r * 7, 5, 4.6, 14.2, '#56617a')).join('')).join('');
  { const m = C(281, 264, 14.2); o += `<ellipse cx="${m[0].toFixed(1)}" cy="${m[1].toFixed(1)}" rx="6" ry="6.5" fill="#2a3142"/><path d="M${m[0].toFixed(1)} ${(m[1] - 6).toFixed(1)}v5" stroke="#7a86a0" stroke-width="1.2"/>`; }
  o += front(190, 284.1, 110, 1.5, 2.2, '#2f66cf') + T(245, 284.2, 5.4, 'KEYBOARD + MOUSE', 'font-size="7.2" font-weight="700" fill="#2a3350" text-anchor="middle" class="mono"');
  // the headset, lying on the desk: padded band, ear cups with cushions, the boom and its microphone
  { const x = 337, y = 166;
    o += `<path d="M${x - 30} ${y + 12}a30 24 0 0 1 60 0" stroke="#000" stroke-opacity=".28" stroke-width="8" fill="none" filter="url(#cSoft2)" transform="translate(3,5)"/><path d="M${x - 30} ${y + 6}a30 24 0 0 1 60 0" stroke="#1b2030" stroke-width="6.5" fill="none" stroke-linecap="round"/><path d="M${x - 17} ${y - 13.5}a30 24 0 0 1 34 0" stroke="#48536e" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    for (const k of [-1, 1]) o += `<path d="M${x + k * 30} ${y + 1}v7" stroke="#7a86a0" stroke-width="3"/><ellipse cx="${x + k * 28}" cy="${y + 10}" rx="9" ry="9.5" fill="#0f131d"/><ellipse cx="${x + k * 32}" cy="${y + 10}" rx="7.5" ry="9" fill="#323b50" stroke="#0b0f18"/><ellipse cx="${x + k * 33}" cy="${y + 9}" rx="3.6" ry="4.6" fill="none" stroke="#6aa6ff" stroke-opacity=".7" stroke-width="1.2"/>`;
    o += `<path d="M${x - 33} ${y + 17}q2 11 21 9" stroke="#1b2030" stroke-width="2.4" fill="none"/><rect x="${x - 14}" y="${y + 22.5}" width="10" height="6" rx="3" fill="#0f131d"/>`;
    o += `<text x="${x + 2}" y="${y - 24}" class="lbl m" font-size="10.5" text-anchor="middle">HEADSET</text>`; }
  // the desk power module: monitors already in sockets 1 and 2, sockets 3 and 4 free, fed from the floor box through a hole in the desk
  { const g = C(50, 380, 0); o += `<ellipse cx="${g[0].toFixed(1)}" cy="${g[1].toFixed(1)}" rx="13" ry="7" fill="#3a4256" stroke="#1b2030"/><ellipse cx="${g[0].toFixed(1)}" cy="${(g[1] + .6).toFixed(1)}" rx="9" ry="4.6" fill="#05070c"/>` + tube(route([C(84, 392, 7), [40, 236], [g[0] + 1, g[1] + 9], [g[0], g[1] + 1]], 9), '#20263a', 4); }
  o += top(84, 374, 222, 40, .1, 'rgba(0,0,0,.3)', 'filter="url(#cSoft2)"') + box(80, 368, 0, 222, 40, 12, {t:'#3a4256', f:'#232a39', r:'#1b2030', s:'rgba(0,0,0,.4)'});
  o += top(80, 368, 222, 3, 12.1, 'rgba(255,255,255,.12)') + socketArt('m3', C(104, 386, 12), false) + socketArt('m3', C(152, 386, 12), false);
  o += glowDot(C(287, 384, 12), true, '#ff7a3d', 2.2) + screw(C(88, 402, 12)) + screw(C(294, 402, 12));
  ['1', '2', '3', '4'].forEach((n, i) => { o += T(104 + i * 48, 408, 2, n, 'class="lbl m" font-size="10" text-anchor="middle"'); });
  { const q = C(272, 408, 2); o += `<rect x="${(q[0] - 4).toFixed(1)}" y="${(q[1] - 7.5).toFixed(1)}" width="24" height="8" rx="1" fill="#2f9e6b"/><text x="${(q[0] + 8).toFixed(1)}" y="${(q[1] - 1.4).toFixed(1)}" font-size="5.6" font-weight="700" fill="#fff" text-anchor="middle" class="mono">TESTED</text>`; }
  o += lip(190, 'DESK POWER');
  if (lap) o += dockArt(s) + laptopArt(s);
  if (!s.dev) o += top(560, 210, 200, 150, .1, 'rgba(0,0,0,.3)', 'filter="url(#cSoft2)"') + box(556, 200, 0, 200, 150, 40, {t:'#c9995c', f:'#b0824a', r:'#94693a', s:'rgba(60,35,10,.4)'}) + top(644, 200, 24, 150, 40.1, 'rgba(255,240,205,.5)') + front(644, 350.1, 24, 22, 18, 'rgba(255,240,205,.5)') + front(700, 350.1, 46, 5, 26, '#f4f6fa') + Array.from({length:10}, (_, i) => front(704 + i * 4, 350.2, i % 3 ? 1.4 : 2.4, 13, 14, '#1b2030')).join('') + T(723, 350.2, 7, 'DESK 14', 'font-size="6.5" font-weight="700" fill="#1b2235" text-anchor="middle" class="mono"') + (u => `<path d="M${u[0]} ${u[1]}v-9m-3 3l3 -3l3 3M${u[0] + 11} ${u[1]}v-9m-3 3l3 -3l3 3M${u[0] - 5} ${u[1] + 2.5}h21" fill="none" stroke="#5c3a16" stroke-width="1.6"/>`)(C(566, 350.1, 12)) + T(612, 350.2, 27, 'YOUR NEW COMPUTER', 'font-size="9" font-weight="700" fill="#3a2410" text-anchor="middle" class="mono"');
  // pre-plugged cables: the monitors' power, and the power module's feed coming down from the hole in the desk
  { const a = C(252, 134, 45), b = C(562, 134, 45), p1 = C(104, 386, 12), p2 = C(152, 386, 12), f = U.C(97, 300, 10);
    o += `<g pointer-events="none">${tube(route([a, [a[0] - 3, 107], [p1[0] + 14, 107], [p1[0], 150], p1]), '#20263a', 3.4)}${tube(route([b, [b[0] - 3, 115], [p2[0] + 14, 115], [p2[0], 156], p2]), '#20263a', 3.4)}${tube(route([[34, edge - 1], [34, 340], [f[0], 372], f], 26), '#20263a', 4)}</g>`;
    o += plugArt('pwr', p1, 'up') + plugArt('pwr', p2, 'up') + plugArt('pwr', f, 'up'); }
  // the sockets you can use, then the cables
  const live = Object.keys(SOCKETS).filter(k => SK[k] && (!SOCKETS[k].dev || SOCKETS[k].dev === s.dev));
  for (const k of live) {
    const p = SK[k][0], c = plugged(s, k);
    if (c) { o += socketArt(k, p, false); continue; } // the plug's end is the button to unplug it
    const free = true, ok = pick && fits(pick, k), want = !!pick && (ok || SOCKETS[k].kind === 'hdmi' && CABLES[pick].kind === 'dp');
    const label = `${SOCKETS[k].name[0].toUpperCase()}${SOCKETS[k].name.slice(1)}${c ? `: ${CABLES[c].name} is plugged in here. Select to unplug it` : pick ? (want ? `: plug ${CABLES[pick].name} in here` : ': this doesn\u2019t take that cable') : ', empty'}`;
    const kd = SOCKETS[k].kind, big = kd === 'power' ? [21, 14, 23, 16] : kd === 'lan' ? [16, 13, 18, 15] : [11, 7, 12, 10];
    o += hit('sock:' + k, label, socketArt(k, p, want), want && ok, box2(p, big[0], big[1]), box2(p, big[2], big[3]));
  }
  const cb = CB(s);
  let cables = '', ends = '';
  for (const c of devCables(s)) {
    const k = s.plug[c], q = cb[c];
    if (k) { const [p, way] = SK[k]; if (q.col) cables += tube(route(cablePath(s, c, q.a, k, p)), q.col, q.w); const kd = SOCKETS[k].kind, r = kd === 'power' ? [16, 14] : kd === 'lan' ? [12, 12] : [11, 10]; ends += hit('sock:' + k, `${CABLES[c].short} is plugged into ${SOCKETS[k].name}. Select to unplug it`, plugArt(c, p, way), false, box2(p, r[0], r[1])); }
    else {
      if (q.col) cables += tube(route(cablePath(s, c, q.a, null, q.rest)), q.col, q.w);
      const sel = pick === c;
      ends += `<g class="${sel ? 'held' : ''}">${hit('cab:' + c, `${CABLES[c].short}: the loose end of ${CABLES[c].name}${sel ? ', picked up. Now select where it goes' : '. Select to pick it up'}`, restArt(c, q.rest) + (sel ? `<circle cx="${q.rest[0].toFixed(1)}" cy="${q.rest[1].toFixed(1)}" r="16" fill="none" stroke="#6aa6ff" stroke-width="2.5"/>` : ''), !pick, box2(q.rest, 16, 11), box2(q.rest, 18, 13))}</g>`;
    }
  }
  o += `<g pointer-events="none">${cables}</g>` + ends;
  if (desk) o += psuSwitch(s);
  o += linkLights(s);
  if (pick) o += note(400, 12, 520, [`Holding ${CABLES[pick].short.toLowerCase()}`, 'Select a socket that takes it, or select it again to put it down']);
  return `<svg class="cz" viewBox="0 0 800 500" role="group" aria-label="The back of your desk: cables, sockets and the floor box">${cdefs}<defs><linearGradient id="cUnder" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="light-dark(#4b5466,#05080f)"/><stop offset="1" stop-color="light-dark(#7d8798,#121a2b)"/></linearGradient></defs>${sized(o)}${overlays}</svg>`;
}
function dockArt(s){
  const {C, top, front, box, T} = DV;
  let o = top(426, 306, 170, 56, .1, 'rgba(0,0,0,.35)', 'filter="url(#cSoft2)"') + box(420, 300, 0, 170, 56, 28, {t:'#4a5570', f:'url(#cBlack)', r:'#1a2030', s:'rgba(0,0,0,.4)'});
  o += top(424, 303, 162, 2, 28.1, 'rgba(255,255,255,.16)') + Array.from({length:9}, (_, i) => top(430 + i * 6, 309, 3, 14, 28.1, '#2a3142')).join('');
  o += T(520, 322, 28, 'DOCK', 'font-size="10.5" font-weight="700" fill="#dbe4f5" text-anchor="middle" class="mono"') + glowDot(C(578, 312, 28), dockOn(s), '#43d69a', 2.4);
  o += front(422, 356.1, 166, 1.5, 1.2, 'rgba(255,255,255,.12)');
  const dc = C(436, 356, 14), end = C(582, 356, 14);
  o += `<circle cx="${dc[0].toFixed(1)}" cy="${dc[1].toFixed(1)}" r="4.5" fill="#05070c" stroke="#7a86a0"/><circle cx="${end[0].toFixed(1)}" cy="${end[1].toFixed(1)}" r="4" fill="#1b2030" stroke="#5b6680"/>`;
  o += socketArt('lan', C(564, 356, 14), false).replace(/#f4f6fa/, '#20263a').replace(/#b9c2d0/, '#3d4863');
  // what each port is, printed along the top edge where the cables don't cover it
  o += [[436, 'DC'], [462, 'DP1'], [488, 'DP2'], [526, 'USB'], [564, 'LAN']].map(([x, t]) => T(x, 351, 28, t, 'font-size="9" font-weight="700" fill="#f2f6ff" text-anchor="middle" class="mono"')).join('');
  // the power adapter brick, its lead already in the dock
  o += top(324, 382, 72, 32, .1, 'rgba(0,0,0,.3)', 'filter="url(#cSoft2)"') + box(320, 376, 0, 70, 32, 16, {t:'#2a3142', f:'#1b2030', r:'#141926', s:'rgba(0,0,0,.4)'});
  o += top(325, 380, 60, 24, 16.1, '#323b50') + T(355, 395, 16.2, 'ADAPTER', 'font-size="8" font-weight="700" fill="#c6d1e5" text-anchor="middle" class="mono"') + glowDot(C(383, 402, 16.2), dockOn(s), '#43d69a', 1.6);
  o += front(328, 408.1, 34, 4, 8, '#c5ccd6') + [6, 9].map(z => front(331, 408.2, z === 6 ? 24 : 28, z, 1.2, '#56617a')).join('');
  o += tube(route([C(390, 392, 8), [dc[0], 237], dc], 12), '#1b2030', 3.2) + plugArt('host', dc, 'out');
  return o;
}
function laptopArt(s){
  const {C, top, front, box, T} = DV, on = s.on;
  let o = top(606, 216, 180, 120, .1, 'rgba(0,0,0,.35)', 'filter="url(#cSoft)"');
  o += box(600, 210, 0, 180, 120, 18, {t:'#aeb8c8', f:'url(#cSteelF)', r:'#7a8599', s:'rgba(30,40,60,.35)'});
  o += front(600, 330.2, 180, 18, 125, 'url(#cSteelT)', 'stroke="rgba(30,40,60,.35)" stroke-width="1"');
  o += front(604, 330.25, 172, 138, 1.4, 'rgba(255,255,255,.55)') + Array.from({length:7}, (_, i) => front(734 + i * 5.4, 330.3, 3, 5, 8, '#39435a')).join('');
  const lg = C(690, 330.3, 88);
  o += `<circle cx="${lg[0].toFixed(1)}" cy="${lg[1].toFixed(1)}" r="13" fill="${on ? '#e8f0ff' : '#c3cbd8'}" ${on ? 'style="filter:drop-shadow(0 0 8px rgba(106,166,255,.9))"' : ''}/><path d="M${(lg[0] + 5).toFixed(1)} ${(lg[1] - 5).toFixed(1)} a7 7 0 1 0 0 10" stroke="${on ? '#1f63d6' : '#8d98ab'}" stroke-width="2.6" fill="none"/>`;
  o += front(722, 330.3, 44, 30, 14, '#f4f6fa') + T(744, 330.4, 34, 'IT-0451', 'font-size="7" font-weight="700" fill="#1b2235" text-anchor="middle" class="mono"');
  // port symbols over the two USB-C ports: lightning and a screen on one, nothing on the other
  const t = C(625, 330.3, 21);
  o += `<path d="M${(t[0] - 7).toFixed(1)} ${(t[1] - 1).toFixed(1)} l3 -5 h-2 l2 -4" stroke="#1b2235" stroke-width="1.4" fill="none"/><rect x="${(t[0] + .5).toFixed(1)}" y="${(t[1] - 9).toFixed(1)}" width="7" height="5" rx=".8" fill="none" stroke="#1b2235" stroke-width="1.2"/>`;
  o += T(684, 330.3, 18.5, 'USB', 'font-size="6.5" font-weight="700" fill="#1b2235" text-anchor="middle" class="mono"');
  o += `<circle cx="${C(714, 330, 9)[0].toFixed(1)}" cy="${C(714, 330, 9)[1].toFixed(1)}" r="3" fill="#05070c" stroke="#5b6680"/>`;
  o += `<path d="M${(C(714, 330.3, 21)[0] - 3.5).toFixed(1)} ${(C(714, 330.3, 21)[1] - 2).toFixed(1)}a3.5 3.5 0 0 1 7 0" fill="none" stroke="#1b2235" stroke-width="1.2"/>` + lip(728, 'LAPTOP · PORTS ON THE BACK');
  return o;
}
function towerArt(s){
  const U = DU, {C, top, front, box, T} = U, standby = !!s.plug.pwr && s.psu, F = 360.1;
  let o = top(476, 226, 186, 142, .2, 'rgba(0,0,0,.4)', 'filter="url(#cSoft)"');
  o += box(470, 220, 0, 180, 140, 190, {t:'#2a3246', f:'url(#cBlack)', r:'#161c2b', s:'rgba(0,0,0,.45)'});
  // case edge, thumbscrews, the honeycomb vent and a label
  o += front(472, F, 176, 187, 1.4, 'rgba(255,255,255,.18)') + [[473.5, 60], [473.5, 128], [646, 60], [646, 128]].map(([x, z]) => screw(C(x, F + .2, z))).join('');
  o += front(476, F, 100, 116, 17, '#1b2030') + Array.from({length:16}, (_, i) => front(479 + i * 6, F + .1, 3.4, 119, 11, '#05070c')).join('');
  o += front(584, F, 58, 117, 15, '#f4f6fa', 'stroke="#b9c2d0" stroke-width=".8"') + T(613, F + .1, 121, 'IT-0452', 'font-size="8" font-weight="700" fill="#1b2235" text-anchor="middle" class="mono"');
  o += front(476, F, 168, 136, 56, '#8d98ab', 'stroke="#5b6680" stroke-width="1"');
  o += `<circle cx="${C(628, F, 178)[0].toFixed(1)}" cy="${C(628, F, 178)[1].toFixed(1)}" r="3.4" fill="#43d69a" stroke="#0b0f18"/><circle cx="${C(628, F, 158)[0].toFixed(1)}" cy="${C(628, F, 158)[1].toFixed(1)}" r="3.4" fill="#ff5ea8" stroke="#0b0f18"/>`;
  o += socketArt('lan', C(548, F + .1, 167), false).replace(/#f4f6fa/, '#c9d1dd');
  o += T(502, F, 139, 'USB', 'class="lbl m" font-size="9.5" text-anchor="middle"') + T(567, F, 139, 'LAN', 'class="lbl m" font-size="9.5" text-anchor="middle"') + T(598, F, 139, 'VIDEO', 'class="lbl m" font-size="9.5" text-anchor="middle"');
  o += T(560, F, 196, 'MOTHERBOARD', 'class="lbl m" font-size="10" text-anchor="middle"');
  // the graphics card's bracket across the middle
  o += front(476, F, 168, 86, 28, '#9aa5b8', 'stroke="#5b6680" stroke-width="1"') + front(476, F + .05, 168, 82, 3, '#5b6680');
  o += T(560, F, 63, 'GRAPHICS CARD', 'class="lbl m" font-size="9.5" text-anchor="middle"');
  // the power supply at the bottom: fan, power inlet and its switch
  o += front(476, F, 168, 6, 50, '#232a3b', 'stroke="#3d4863" stroke-width="1"');
  const f = C(512, F + .1, 31);
  o += `<g transform="translate(${f[0].toFixed(1)},${f[1].toFixed(1)})"><circle r="18" fill="#0b0f18" stroke="#56627c" stroke-width="1.2"/><g class="${s.on ? 'spin' : ''}"><path d="M-16 0H16M0 -16V16M-11 -11L11 11M11 -11L-11 11" stroke="#56627c" stroke-width="1.1"/></g></g>`;
  o += `<rect x="${(C(574, F + .1, 34)[0] - 11).toFixed(1)}" y="${(C(574, F + .1, 34)[1] - 8).toFixed(1)}" width="22" height="16" rx="2" fill="#05070c" stroke="#7a86a0"/>`;
  o += T(596, F, 49, 'POWER SUPPLY', 'class="lbl m" font-size="9" text-anchor="middle"');
  o += glowDot(C(546, F + .1, 46), standby, '#43d69a', 1.8);
  return o;
}
function psuSwitch(s){
  const p = DU.C(614, 360.2, 34), x = p[0], y = p[1];
  const art = `<rect x="${x - 9}" y="${y - 11}" width="18" height="22" rx="2" fill="#05070c" stroke="#7a86a0"/><rect x="${x - 6}" y="${s.psu ? y - 9 : y}" width="12" height="9" rx="1.5" fill="${s.psu ? '#d4213a' : '#3a4358'}"/><text x="${x}" y="${s.psu ? y - 2 : y + 7}" font-size="7" font-weight="700" text-anchor="middle" fill="#fff" class="mono">${s.psu ? 'I' : 'O'}</text>`;
  return tap('psu', `Power supply switch: ${s.psu ? 'on (I). Select to switch it off' : 'off (O). Select to switch it on'}`, art, box2(p, 12, 14), s.psu, box2(p, 18, 18)) + DU.T(629, 360, 33, s.psu ? 'ON' : 'OFF', 'class="lbl m" font-size="9" text-anchor="start"');
}
function linkLights(s){ // a network port's lights: green when there's a link, flickering amber when data's moving
  const at = s.dev === 'desktop' ? DU.C(548, 360.3, 167) : s.dev === 'laptop' ? DV.C(564, 356.1, 14) : null;
  if (!at) return '';
  const powered = s.dev === 'desktop' ? !!s.plug.pwr && s.psu : dockOn(s), link = powered && s.plug.lan === 'a12', busy = link && s.on;
  return glowDot([at[0] - 9, at[1] - 9], link, '#43d69a', 2.2) + (busy ? blinkDot([at[0] + 9, at[1] - 9], true, '#ffb547', 2.2, 3) : glowDot([at[0] + 9, at[1] - 9], false, '#ffb547', 2.2));
}

/* ---------- your computer: what's on the screen ---------- */
const WINS = ['kim', 'mail', 'phone', 'onedrive', 'settings', 'desk', 'admin', 'none'];
let pcNote = '';            // a message on the screen that isn't worth a step in the history (a typo, a refused PIN)
const DAY = 'Thursday 26 November';
const logo = (sz = 22) => `<svg class="clogo" width="${sz}" height="${sz}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#1f63d6"/><path d="M16.2 8.3a5.4 5.4 0 1 0 0 7.4" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>`;
const ob = (k, title, body, foot = '') => `<div class="oobe"><div class="obc"><p class="obk">${k}</p><h2>${title}</h2>${body}${foot}</div></div>`;
const opt = (a, title, sub, on, dis) => `<button type="button" class="obo" data-a="${a}" aria-pressed="${!!on}"${dis ? ' disabled' : ''}><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</button>`;
const OOBE_STEPS = ['region', 'network', 'signin', 'pwd', 'mfa', 'esp', 'pin'];
const stepK = s => `Setting up · step ${OOBE_STEPS.indexOf(s.os) + 1} of ${OOBE_STEPS.length}`;
function pcScreen(s){
  if (!s.dev) return `<div class="pcoff"><p>No computer here yet.</p><p class="dim">Go to the back of your desk and pick a laptop or a desktop.</p></div>`;
  if (!s.on) return `<div class="pcoff"><p>${s.dev === 'laptop' ? 'The laptop is off.' : 'The computer is off.'}</p><p class="dim">Press the power button below.</p></div>`;
  if (s.dev === 'desktop' && !monWired(s, 'dpA') && !monWired(s, 'dpB')) {
    const mb = /^m/.test(s.plug.dpA || '') || /^m/.test(s.plug.dpB || '');
    return `<div class="pcoff nosig"><div class="osd"><b>No DisplayPort signal</b><span>${mb ? 'The cable is in, but nothing is coming down it.' : 'Check the cable.'}</span></div><p class="dim">The fans are running, but neither monitor has a picture.</p></div>`;
  }
  if (s.locked || s.os === 'desktop' && s.lockShow) return lockScreen(s);
  if (s.os === 'region') return ob(stepK(s), 'Which country or region is this?', `<div class="obg" role="group" aria-label="Country or region">${opt('os:region:uk', 'United Kingdom', '', s.region === 'uk')}${opt('os:region:ie', 'Ireland', '', s.region === 'ie')}${opt('os:region:us', 'United States', '', s.region === 'us')}</div>
    <h3>Keyboard layout</h3><div class="obg" role="group" aria-label="Keyboard layout">${opt('os:kbd:uk', 'United Kingdom', '', s.kbd === 'uk')}${opt('os:kbd:us', 'United States', '', s.kbd === 'us')}</div>
    <p class="obh">Pick the layout printed on your keys. UK keyboards have £ on the 3 key.</p>`, `<div class="obf"><button type="button" class="obn" data-a="os:next"${s.region && s.kbd ? '' : ' disabled'}>Next</button></div>`);
  if (s.os === 'network') {
    if (netOk(s)) return ob(stepK(s), 'You\u2019re connected', `<div class="obnet ok"><b>Ethernet · Contoso</b><span>Connected to the internet</span></div>`, `<div class="obf"><button type="button" class="obn" data-a="os:next">Next</button></div>`);
    return ob(stepK(s), 'Let\u2019s connect you to a network', `<div class="obnet bad"><b>Ethernet</b><span>${s.plug.lan ? 'Cable plugged in, but no connection' : 'Network cable unplugged'}</span></div>
      <div class="obnet off"><b>CONTOSO-STAFF</b><span>Needs a certificate this computer only gets once it\u2019s set up</span></div>
      <div class="obnet off"><b>CONTOSO-GUEST</b><span>Needs a visitor code from reception, and set-up can\u2019t open the sign-in page</span></div>
      <p class="obh">Check the network cable at the back of your desk. Is the link light on?</p>`, `<div class="obf"><button type="button" class="obn" data-a="os:retry">Try again</button></div>`);
  }
  if (s.os === 'signin') {
    const bad = pcNote === 'kbd';
    return `<div class="oobe obrand"><div class="obc"><div class="cbrand">${logo(30)}<b>Contoso</b></div><p class="obk">${stepK(s)}</p><h2>Welcome to Contoso</h2><p>Sign in with the work account from Kim\u2019s welcome letter. You\u2019ve got two:</p>
      <div class="obg col">${opt('os:acct:me', ME.upn, 'Your everyday account: email, Teams, files', s.acct === 'me')}${opt('os:acct:adm', ME.adm, 'Your admin account: only for admin work', s.acct === 'adm')}</div>
      ${bad ? `<div class="oberr" role="alert"><b>We couldn\u2019t find an account with that username.</b><span>What you typed: <code>alex.morgan"contoso.com</code>. The keyboard layout is set to US, but the keyboard is UK, so the key with @ on it types a quote mark.</span><button type="button" class="obn sm" data-a="os:kbdfix">Change the keyboard layout to UK</button></div>` : ''}</div></div>`;
  }
  if (s.os === 'pwd') return ob(stepK(s), 'Update your password', `<p>Your temporary password works once. Choose your own now. Your account comes from Contoso\u2019s Active Directory, so the new password is written back there too.</p>
    <div class="obg col">${opt('os:pwd:words', 'Three random words, remembered', 'Like TeapotCactusHarbour: long, easy to remember, kept nowhere else')}${opt('os:pwd:sticky', 'Something complicated, on a sticky note on the monitor', 'So you don\u2019t forget it')}${opt('os:pwd:reuse', 'The same password as my personal email', 'One less thing to remember')}</div>`);
  if (s.os === 'mfa') {
    const again = s.mfa === 'skip';
    return ob(stepK(s), 'Let\u2019s keep your account secure', `<p>${again ? 'You skipped this last time. ' : ''}Contoso wants a second way to prove it\u2019s you when you sign in.</p>
    <div class="obg col">${opt('os:mfa:app', 'The Authenticator app on my phone', 'You approve sign-ins by typing the number shown on screen')}${opt('os:mfa:sms', 'A text message to my mobile', 'A six-digit code by text')}${opt('os:mfa:skip', 'Skip for now (14 days until this is required)', 'Set it up later')}</div>`);
  }
  if (s.os === 'esp') {
    const ph = [['Device preparation', 0, 30, ['Securing your hardware', 'Joining Contoso (Microsoft Entra ID)', 'Registering with Intune']], ['Device setup', 30, 75, ['Security policies', 'Certificates (staff Wi-Fi)', 'Apps: Company Portal, Microsoft 365, Phone']], ['Account setup', 75, 100, ['Your settings', 'OneDrive']]];
    const wait = !netOk(s);
    return `<div class="oobe"><div class="obc"><p class="obk">${stepK(s)}</p><h2>Setting up your device for work</h2><p class="dim">This can take a while. You can walk away and come back.</p>
      <div class="esp">${ph.map(([n, a, b, items]) => { const st = s.esp >= b ? 'done' : s.esp >= a ? 'run' : 'wait', pc = Math.round(Math.min(100, Math.max(0, (s.esp - a) / (b - a) * 100)));
        return `<div class="espr ${st}"><div class="espt"><b>${n}</b><span>${st === 'done' ? 'Complete' : st === 'run' ? (wait ? 'Waiting for the network' : `Working on it · ${pc}%`) : 'Waiting'}</span></div>${st === 'run' ? `<div class="prog"><i style="width:${pc}%"></i></div><ul>${items.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}</div>`; }).join('')}</div>
      ${wait ? '<p class="obh">Set-up has stopped: the network connection has gone. Check the cable at the back of the desk.</p>' : ''}</div></div>`;
  }
  if (s.os === 'pin') return ob(stepK(s), 'Set up a PIN', `<p>You\u2019ll use a PIN (Windows Hello) to unlock this computer instead of typing your password. It only works on this device.</p>
    <div class="obg col">${opt('os:pin:weak', '123456', 'Easy to remember')}${opt('os:pin:good', 'Six digits only you know', 'No patterns, no birthdays')}</div>
    ${pcNote === 'pin' ? '<div class="oberr" role="alert"><b>That PIN is too easy to guess.</b><span>Windows Hello blocks simple patterns like 123456 or 111111. Choose another.</span></div>' : ''}`);
  return desktop(s);
}
function lockScreen(s){
  return `<div class="lock"><div class="lockt">${hhmm(s.t)}</div><div class="lockd">${DAY}</div><div class="locku"><span class="av">AM</span><b>${ME.name}</b><button type="button" class="obn" data-a="unlock">Unlock with your PIN</button></div></div>`;
}
/* ---------- the desktop ---------- */
const APPS = [['kim', 'Messages', '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H9l-5 4z"/>'], ['mail', 'Mail', '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M3.5 6l8.5 7 8.5-7"/>'], ['phone', 'Phone', '<path d="M6.5 3.5l3 .5 1.5 4-2 1.5a10 10 0 0 0 5.5 5.5l1.5-2 4 1.5.5 3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z"/>'], ['onedrive', 'OneDrive', '<path d="M7 18h11a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6-1.2A4.6 4.6 0 0 0 7 18z"/>'], ['settings', 'Settings', '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>']];
const appIc = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
function desktop(s){
  const apps = APPS.concat(shiftApps(s));
  const badge = k => { const n = appBadge(s, k); return n ? `<span class="ab">${n}</span>` : ''; };
  const win = s.win === 'none' ? '' : winHtml(s, s.win);
  return `<div class="os"><div class="osd2" data-win="${s.win}">${alerts(s)}${win || `<div class="wall">${logo(64)}<b>Contoso</b><span>Pick an app from the bar below.</span></div>`}</div>
    <nav class="osbar" aria-label="Apps"><span class="osl">${logo(20)}</span>${apps.map(([k, n, ic]) => `<button type="button" class="osa" data-a="win:${k}" aria-pressed="${s.win === k}" aria-label="${n}${appBadge(s, k) ? `, ${appBadge(s, k)} new` : ''}">${appIc(ic)}<span>${n}</span>${badge(k)}</button>`).join('')}
    <span class="sp"></span><button type="button" class="osa lk" data-a="lock" aria-label="Lock the screen (Windows key + L)">${appIc('<rect x="5" y="11" width="14" height="10" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>')}<span>Lock</span></button><span class="osc">${hhmm(s.t)}</span></nav></div>`;
}
const W = (title, body, k) => `<section class="win" aria-label="${esc(title)}"><header class="wt"><b>${title}</b><button type="button" class="wx" data-a="win:none" aria-label="Close ${esc(title)}">×</button></header><div class="wb">${body}</div></section>`;
function winHtml(s, k){
  if (k === 'kim') return W('Messages · Kim Lewis (IT manager)', kimChat(s));
  if (k === 'mail') return W('Mail · ' + ME.upn, mailApp(s));
  if (k === 'phone') return W('Phone', phoneApp(s));
  if (k === 'onedrive') return W('OneDrive', `<p><b>${s.kfm ? 'Backing up your Desktop, Documents and Pictures' : 'Your Desktop, Documents and Pictures are only on this computer'}</b></p><p class="dim">${s.kfm ? 'Everything in those folders is copied to OneDrive as you work. If this computer dies, sign in on another one and it all comes back.' : 'If this computer dies or is replaced, anything in those folders goes with it.'}</p>${s.kfm ? '' : '<div class="wbtn"><button type="button" class="btn primary" data-a="kfm:on">Back up my folders</button></div>'}`);
  if (k === 'settings') return W('Settings · Your account', settingsApp(s));
  return shiftWin(s, k);
}
const say = (who, html, me) => `<div class="msg${me ? ' me' : ''}"><span class="mw">${who}</span><div class="mb">${html}</div></div>`;
function kimChat(s){
  let o = say('Kim', `Morning ${ME.first}, welcome to Contoso! Starting on a Thursday, brave. A few things before your first shift:`);
  const row = (done, title, body) => `<div class="chk${done ? ' ok' : ''}"><span class="ct" aria-hidden="true">${done ? '✓' : ''}</span><div><b>${title}</b>${body}</div></div>`;
  o += `<div class="chks">`;
  o += row(true, 'Set up your computer', '<p class="dim">Done. Nice.</p>');
  o += row(s.kfm !== null, 'Back up your folders to OneDrive', s.kfm === null ? `<p>OneDrive is asking whether to back up your Desktop, Documents and Pictures.</p><div class="wbtn"><button type="button" class="btn primary" data-a="kfm:on">Back them up</button><button type="button" class="btn" data-a="kfm:off">Not now</button></div>` : `<p class="dim">${s.kfm ? 'Backing up to OneDrive.' : 'You said not now. You can turn it on in the OneDrive app.'}</p>`);
  o += row(!!s.roles, 'Where should your admin roles go?', s.roles ? `<p class="dim">${s.roles === 'adm' ? `On ${ME.adm}.` : `On ${ME.upn}.`}</p>` : `<p>You need User Administrator and Exchange Administrator for the desk.</p><div class="wbtn col"><button type="button" class="btn" data-a="roles:adm">On ${ME.adm}, my separate admin account</button><button type="button" class="btn" data-a="roles:me">On ${ME.upn}, so I only have one account</button><button type="button" class="btn" data-a="roles:ga">Just make me a Global Administrator</button></div>`);
  o += row(s.hs, 'Test your headset', s.hs ? '<p class="dim">Tested. The Phone app is using it.</p>' : '<p>Calls come through the Phone app. Make a test call before your first one.</p><div class="wbtn"><button type="button" class="btn" data-a="win:phone">Open Phone</button></div>');
  o += row(false, 'Lock your screen when you leave your desk', '<p>Windows key + L, every time. You\u2019ll see why if you don\u2019t.</p><div class="wbtn"><button type="button" class="btn" data-a="lock">Lock it now to try it</button></div>');
  o += `</div>`;
  if (s.askedGA) o += say(ME.first, 'Could you just make me a Global Administrator?', true) + say('Kim', 'Ha, nice try. Global Admin can change anything in the whole tenant. We keep it to two emergency accounts and the head of IT. You get what the job needs.');
  if (s.roles === 'adm') o += say('Kim', `Done: they\u2019re on ${ME.adm}. That account is cloud-only (made in Entra, not synced from our AD) and has no mailbox, so use it for admin work and nothing else.`);
  if (s.roles === 'me') o += say('Kim', 'Done, but have a think. Your everyday account reads email and browses the web. If it ever gets phished, whoever has it gets your admin rights too.');
  o += shiftStartCard(s);
  return `<div class="chat">${o}</div>`;
}
function phoneApp(s){
  const dev = s.hs ? 'Headset (USB)' : s.dev === 'laptop' ? 'Laptop speakers and microphone' : 'Monitor speakers, no microphone';
  return `<p>Speaker and microphone: <b>${dev}</b></p>${s.hs ? '<p class="okc">Test call worked: you heard yourself through the headset.</p>' : `<p class="dim">Make a test call to check calls will come through your headset.</p>${pcNote === 'nohs' ? `<p class="errc" role="alert">No headset found. Check it\u2019s plugged in${s.dev === 'laptop' && /^du/.test(s.plug.hs || '') ? ', and that the dock has power and is connected' : ''}.</p>` : ''}<div class="wbtn"><button type="button" class="btn primary" data-a="hs:test">Make a test call</button></div>`}${phoneCalls(s)}`;
}
function settingsApp(s){
  const r = (label, val, btn) => `<div class="setr"><div><b>${label}</b><span>${val}</span></div>${btn || ''}</div>`;
  const RG = {uk:'United Kingdom', ie:'Ireland', us:'United States'};
  return r('Password', s.pwd === 'words' ? 'Three random words' : s.pwd === 'sticky' ? 'Written on a sticky note' : 'Same as your personal email', s.pwd === 'words' ? '' : '<button type="button" class="btn" data-a="set:pwd">Change it</button>')
    + r('Sign-in checks (MFA)', s.mfa === 'app' ? 'Authenticator app' : s.mfa === 'sms' ? 'Text message' : 'Not set up', s.mfa === 'app' ? '' : '<button type="button" class="btn" data-a="set:mfa">Use the Authenticator app</button>')
    + r('Region', RG[s.region] || '-', s.region === 'uk' ? '' : '<button type="button" class="btn" data-a="set:region">Change to United Kingdom</button>')
    + r('Keyboard', RG[s.kbd] || '-', s.kbd === 'uk' ? '' : '<button type="button" class="btn" data-a="set:kbd">Change to United Kingdom</button>')
    + r('Admin roles', s.roles === 'adm' ? `On ${ME.adm}` : s.roles === 'me' ? `On ${ME.upn}` : 'Not given yet (ask Kim in Messages)', s.roles === 'me' ? '<button type="button" class="btn" data-a="set:roles">Ask Kim to move them to your admin account</button>' : '')
    + r('This computer', `Set up by ${s.acct === 'adm' ? ME.adm : ME.upn}`, s.acct === 'adm' ? '<button type="button" class="btn" data-a="wipe">Wipe it and set it up again</button>' : '')
    + `<p class="dim">Wiping sends it back to set-up. Because it\u2019s registered with Contoso (Autopilot), it sets itself up again when someone signs in.</p>`;
}
/* the strip under the screen: the power button and what's working */
function pcControls(s){
  if (!s.dev) return '<p class="muted" style="margin:0">Pick a computer at your desk first.</p>';
  const chip = (ok, txt) => `<span class="st ${ok ? 'ok' : 'no'}">${ok ? '✓' : '✗'} ${txt}</span>`;
  const pw = s.dev === 'laptop' ? (charging(s) ? 'Charging through the dock' : 'On battery (31%)') : pcPower(s) ? 'Mains power' : 'No power';
  return `<div class="btnrow" style="margin-top:0"><button class="btn${s.on ? '' : ' primary'}" type="button" data-a="power">${s.on ? (signedIn(s) ? 'Shut down' : 'Hold the power button to switch off') : 'Press the power button'}</button>${pcBtn(s)}</div>
    <div class="sts">${chip(s.dev === 'laptop' ? charging(s) : pcPower(s), pw)}${chip(netOk(s), netOk(s) ? 'Network connected' : 'No network')}${chip(monWired(s, 'dpA') && monWired(s, 'dpB'), `Monitors: ${[monWired(s, 'dpA'), monWired(s, 'dpB')].filter(Boolean).length} of 2`)}${chip(kbOk(s), s.dev === 'laptop' ? (usbOk(s, 'rx') ? 'Keyboard and mouse' : 'Laptop keyboard only') : 'Keyboard and mouse')}${chip(hsOk(s), 'Headset')}</div>`;
}
const pcBtn = s => '';

/* the four Ticketwalk tickets the shift reuses (from ticketwalk/data, dates moved to the IT Office day) */
const TW = {"lockout":{"ref":"INC-31872","from":"Tom Reed · Finance","via":"Phone call","text":"I'm locked out AGAIN. Third morning running. I changed my password on Monday like the reminder told me to and it's been a nightmare ever since. You unlocked me yesterday!","name":"Locked out every morning","sub":"Something keeps trying the old password","cause":"His phone keeps joining the staff Wi-Fi with his old password","impact":"One user · Finance","verify":[{"t":"Ring him back on the mobile number in the staff directory, not the number he's calling from","ok":true,"why":"A callback to a number you already hold shows the person on the line really has Tom's phone. Unlocking is lower risk than a reset, but it still hands an account to whoever's on the call, so it's worth thirty seconds."},{"t":"Ask for his employee ID and date of birth","why":"Both are easy to find out: they're on payslips and badges, colleagues know them, and they turn up in data breaches. Questions like these feel like a check but prove very little."},{"t":"No check needed: an unlock doesn't change the password","why":"An unlock hands the account straight back to whoever is on the phone. If someone had been guessing Tom's password, you'd have just helped them."}],"triage":[{"t":"P3 · one person can't work. Keep it at the service desk, link the earlier lockout tickets and find the cause","ok":true,"why":"Impact is one user and urgency is high (he can't sign in), which is a P3 on most matrices. Linking the earlier tickets turns 'another lockout' into a pattern worth investigating."},{"t":"P4 · it's just an unlock, sort it in two minutes and close","why":"That's how it got to lockout number three. The same ticket coming back again and again means there's a cause nobody's found."},{"t":"P1 · possible password-guessing attack, escalate to security now","why":"Worth a quick look at where the bad passwords come from, but one user locking at the same time every morning from your own Wi-Fi server is a stale password, not an attack. P1 is for outages hitting lots of people."}],"notes":[{"t":"Repeat lockout (3rd: INC-31744, INC-31790). Event 4740 on DC01 named NPS01; NPS showed failed Wi-Fi sign-ins (6273, reason 16) from Tom's phone (00-00-5E-00-53-2A) using his old password after Monday's change. Phone: forgot CORP-STAFF, rejoined with new password. Account unlocked 09:14. BadLogonCount 0 at 10:20, Tom confirmed. KB suggestion: 'After changing your password, update your phone's Wi-Fi and email'.","ok":true,"why":"It says what happened, how you proved it, what you changed and how you know it's fixed, and it links the earlier tickets. Whoever gets the next lockout ticket can fix it in five minutes."},{"t":"Account unlocked. User advised to take more care typing his password.","why":"It blames Tom for something he didn't do and records nothing about the real cause. The next person will just unlock it again."},{"t":"Fixed.","why":"Fixed how? If it comes back, nobody can tell what was done or what to try next."}],"fixes":[{"id":"unlock","kind":"herring","name":"Unlock the account","desc":"Tick 'Unlock account' and tell Tom he's good to go.","result":"Tom's back in for a few minutes, then his phone reconnects to the Wi-Fi, sends the old password again and the count starts climbing. Unlocking treats the symptom; the phone is still doing it."},{"id":"reset","kind":"herring","name":"Reset his password again","desc":"Set a brand new password and read it out to Tom.","result":"Now there are two passwords the phone doesn't know. It keeps sending the old one, the lockouts carry on, and Tom has yet another password to remember."},{"id":"phonewifi","kind":"fix","name":"Forget the staff Wi-Fi on Tom's phone, rejoin, then unlock","desc":"Remove the saved CORP-STAFF network from his phone, join again with the new password, then unlock his account.","result":"With the old password gone from the phone, nothing is sending bad passwords any more. The account is unlocked and stays unlocked."}],"ev":{"s0":{"t":538,"src":"Service desk · ticket","title":"INC-31872 logged: locked out, 3rd time this week","raw":"INC-31872   Logged 26/11/2026 08:58   Service Desk\nCaller:    Tom Reed (Finance)   ext 4417\nChannel:   Phone\nCategory:  Accounts › Lockout\nSummary:   Locked out again. 3rd morning in a row.\nRelated:   INC-31744  Tue 24/11  \"Account unlocked.\"   Closed\n           INC-31790  Wed 25/11  \"Unlocked again.\"     Closed\n\nCaller says: changed password Mon 23/11 when prompted.\nLocked out every morning since, around ten to nine."},"s1":{"t":540,"src":"Service desk · ticket note","title":"Identity confirmed by callback to the mobile on file","raw":"26/11/2026 09:00  Service Desk\nIdentity check: callback to mobile on file (07700 900412, staff directory).\nTom answered. Verified."},"s2":{"t":541,"src":"Service desk · ticket","title":"Priority P3, linked to 2 earlier lockouts","raw":"26/11/2026 09:01  Service Desk\nPriority: P3 (impact: 1 user, urgency: high)\nLinked: INC-31744, INC-31790. Investigating cause before unlocking."},"s3":{"t":544,"src":"DC01 · PowerShell","title":"Locked out at 08:52; event 4740 says the caller was NPS01","raw":"PS C:\\> Get-ADUser tom.reed -Properties LockedOut,BadLogonCount,LastBadPasswordAttempt,PasswordLastSet | fl Name,LockedOut,BadLogonCount,LastBadPasswordAttempt,PasswordLastSet\n\nName                   : Tom Reed\nLockedOut              : True\nBadLogonCount          : 5\nLastBadPasswordAttempt : 26/11/2026 08:51:58\nPasswordLastSet        : 23/11/2026 09:14:36\n\nPS C:\\> Get-WinEvent -ComputerName DC01 -FilterHashtable @{LogName='Security';Id=4740} -MaxEvents 1 | fl TimeCreated,Message\n\nTimeCreated : 26/11/2026 08:52:03\nMessage     : A user account was locked out.\n\n              Subject:\n                Security ID:        S-1-5-18\n                Account Name:       DC01$\n                Account Domain:     CORP\n\n              Account That Was Locked Out:\n                Account Name:       tom.reed\n\n              Additional Information:\n                Caller Computer Name:   NPS01"},"s4":{"t":546,"src":"NPS01 · Security log","title":"Event 6273: Wi-Fi sign-in refused, reason 16, from MAC 00-00-5E-00-53-2A","raw":"Log Name:      Security\nEvent ID:      6273\nTask Category: Network Policy Server\nKeywords:      Audit Failure\nComputer:      NPS01.corp.contoso.com\nLogged:        26/11/2026 08:51:58\nNetwork Policy Server denied access to a user.\n\nUser:\n\tAccount Name:\t\t\ttom.reed\n\tAccount Domain:\t\t\tCORP\nClient Machine:\n\tCalling Station Identifier:\t00-00-5E-00-53-2A\nNAS:\n\tNAS Identifier:\t\t\tWLC01\nAuthentication Details:\n\tNetwork Policy Name:\t\tCORP-STAFF Wi-Fi\n\tAuthentication Type:\t\tPEAP\n\tEAP Type:\t\t\tMicrosoft: Secured password (EAP-MSCHAP v2)\n\tReason Code:\t\t\t16\n\tReason:\t\t\t\tAuthentication failed due to a user credentials mismatch. Either the user name provided does not map to an existing user account or the password was incorrect."},"s5":{"t":571,"src":"DC01 · Security log","title":"Event 4740 again: tom.reed locked out, caller NPS01","raw":"26/11/2026 09:31:18  Event 4740  A user account was locked out.\n  Account That Was Locked Out:  tom.reed\n  Caller Computer Name:         NPS01"},"f5":{"t":554,"src":"NPS01 · Security log","title":"Event 6272: Wi-Fi access granted to tom.reed from his phone","raw":"26/11/2026 09:14:19  Event 6272\nNetwork Policy Server granted access to a user.\n\tAccount Name:\t\t\ttom.reed\n\tCalling Station Identifier:\t00-00-5E-00-53-2A\n\tNetwork Policy Name:\t\tCORP-STAFF Wi-Fi\n\tAuthentication Type:\t\tPEAP"},"f6":{"t":620,"src":"DC01 · PowerShell","title":"LockedOut False, BadLogonCount 0; ticket resolved","raw":"PS C:\\> Get-ADUser tom.reed -Properties LockedOut,BadLogonCount | fl Name,LockedOut,BadLogonCount\n\nName          : Tom Reed\nLockedOut     : False\nBadLogonCount : 0\n\nINC-31872  Resolved 10:22  (Tom confirmed by phone)"},"x_unlock":{"t":552,"src":"DC01 · PowerShell","title":"Unlocked, but the bad password count is already climbing","raw":"PS C:\\> Unlock-ADAccount tom.reed\nPS C:\\> Get-ADUser tom.reed -Properties LockedOut,BadLogonCount | fl Name,LockedOut,BadLogonCount\n\nName          : Tom Reed\nLockedOut     : False\nBadLogonCount : 2"},"x_reset":{"t":553,"src":"NPS01 · Security log","title":"After the reset: the phone is still failing (6273, reason 16)","raw":"26/11/2026 09:13:38  Event 6273  Network Policy Server denied access to a user.\n\tAccount Name:\t\t\ttom.reed\n\tCalling Station Identifier:\t00-00-5E-00-53-2A\n\tReason Code:\t\t\t16"},"x_phonewifi":{"t":552,"src":"Service desk · ticket note","title":"Talked Tom through forgetting CORP-STAFF on his phone","raw":"26/11/2026 09:12  Service Desk\nCause: phone (MAC 00-00-5E-00-53-2A) saving the old password for CORP-STAFF.\nTalked Tom through Forget network + rejoin. Unlocking once the phone is on."}}},"vishing-ceo":{"ref":"INC-31901","from":"Caller says: Helen Marsh · CEO","via":"Phone call · number not on file","text":"It's Helen Marsh. I'm at the airport, my phone's died and I've borrowed this one. I'm about to board and I need to approve a payment before we take off. Reset my password and the authenticator thing NOW please, I really don't have time for this.","name":"\"It's the CEO\"","sub":"An urgent call for a password and MFA reset","cause":"The caller isn't the CEO: it's an attacker using public details to talk the desk into a reset","impact":"The CEO's account · the whole company at risk","verify":[{"t":"Hang up and call back on the number in the directory, whatever the caller says","ok":true,"why":"A callback to a number you already hold reaches the real person. An attacker can know every fact about Helen, but they can't answer her real phone. Good desks apply this to everyone, and the CEO most of all."},{"t":"Ask for her employee ID, start date and manager's name","why":"All findable on LinkedIn, old org charts or in a breached HR file. That's exactly what this caller is relying on."},{"t":"Text a code to the mobile she's calling from","why":"That only proves she has the phone she's calling from, which is the attacker's phone."}],"triage":[{"t":"Security incident · don't reset anything, escalate to the security team now with the details","ok":true,"why":"An unverifiable request to reset the CEO's password and MFA is a likely attack on the most valuable account you have. The desk's job here is to stop and hand over fast, not to fix it."},{"t":"P1 VIP · the CEO can't work, do whatever she asks, fast","why":"VIP status raises the stakes for checking, not lowers them. Attackers pick executives precisely because desks rush for them."},{"t":"P4 · tell her to sort it out when she lands","why":"If it really is Helen she needs help; if it isn't, the security team needs to know now. Either way, parking it is wrong."}],"notes":[{"t":"Caller claimed to be Helen Marsh (CEO), from +44 7700 900731 (not on file), 13:42. Asked for urgent password + MFA reset: 'phone dead, boarding a flight'. Knew employee ID and start date. Refused callback. Called directory number 07700 900118: real Helen confirmed she had not contacted IT. No changes made. Escalated to Security as SEC-0217 with call time and number. Security found 3 failed sign-ins from 203.0.113.58 earlier. Desk briefed.","ok":true,"why":"Captures everything the security team and the next desk analyst need: the number, the time, what the caller knew, what they asked for, how it was caught and where it went. If they ring again as someone else, this note is how you'll spot them."},{"t":"Caller couldn't verify. Hung up.","why":"Throws the evidence away: the number, the time, what they knew and what they wanted. Security needs all of it, and other desk analysts may get the same call tomorrow."},{"t":"Reset done for CEO as urgent; verification skipped due to travel.","why":"Records that the control was skipped, which is the line a breach review will start from. The reset itself was the breach."}],"fixes":[{"id":"knowsid","kind":"herring","name":"They knew her employee ID and start date, so go ahead","desc":"The answers were right, so treat her as verified.","result":"Employee IDs and start dates turn up on payslips, badges, old org charts and in data breaches. Knowing them proves nothing. The reset goes through and the attacker is in."},{"id":"stressed","kind":"herring","name":"She sounds genuinely stressed and it's the CEO: make an exception just this once","desc":"Skip the callback this one time, given who it is and how urgent it is.","result":"Urgency and authority are the two levers social engineers pull hardest. 'Just this once, for the CEO' is exactly what this call was designed to get."},{"id":"callback","kind":"fix","name":"Hang up and call back on the number in the directory","desc":"Tell the caller you'll ring back on the number on file. Real staff don't mind; attackers can't take that call.","result":"The directory number reaches the real Helen, in a board meeting downstairs, who has never called IT. No reset happens, and the call becomes a security incident instead of a breach."}],"ev":{"s0":{"t":822,"src":"Phone system · call log","title":"Inbound call from 07700 900731: not on file for any member of staff","raw":"26/11/2026 13:42:07  Inbound  +44 7700 900731  →  Service Desk queue\n  Directory match: none\n\nINC-31901   Logged 13:42   Caller states: Helen Marsh (CEO)\nRequest:    Reset password AND authenticator. \"Boarding in 10 minutes.\""},"s1":{"t":824,"src":"Service desk · ticket note","title":"Verified by knowledge questions only; caller refused a callback","raw":"26/11/2026 13:44  Service Desk\nCaller gave employee ID and start date correctly.\nOffered callback, caller refused (says own phone is dead)."},"s2":{"t":825,"src":"Service desk · ticket","title":"Priority P1 (VIP); no security escalation","raw":"26/11/2026 13:45  Service Desk\nPriority: P1 (VIP). Proceeding with reset."},"s3":{"t":826,"src":"Entra ID · audit log","title":"Password reset and MFA method deleted for helen.marsh","raw":"26/11/2026 13:46:02  Reset user password            by: servicedesk.admin   Target: helen.marsh@contoso.com\n26/11/2026 13:46:21  Admin deleted security info     by: servicedesk.admin   Target: helen.marsh@contoso.com"},"s4":{"t":827,"src":"Service desk · ticket","title":"INC-31901 resolved: 'password and MFA reset for CEO'","raw":"26/11/2026 13:47  INC-31901 Resolved: password and MFA reset for CEO (urgent)."},"s4_1":{"t":831,"src":"Entra ID · sign-in log","title":"Sign-in as helen.marsh from 203.0.113.58, new device, new country","raw":"26/11/2026 13:50:58  helen.marsh@contoso.com  Office 365 Exchange Online  Success\n  IP: 203.0.113.58   Location: unfamiliar   Device: Windows (not registered)\n26/11/2026 13:51:40  User registered security info  (Microsoft Authenticator · \"Pixel 7\")"},"s4_2":{"t":833,"src":"Exchange Online · unified audit log","title":"New-InboxRule 'Archive': hides mail about payments","raw":"26/11/2026 13:53:31  New-InboxRule  UserId: helen.marsh@contoso.com  ClientIP: 203.0.113.58\n  Name:                   Archive\n  SubjectOrBodyContainsWords: payment;invoice\n  MoveToFolder:           RSS Feeds\n  MarkAsRead:             True"},"s5":{"t":842,"src":"Exchange Online · message trace","title":"From helen.marsh to Finance: 'urgent payment before I board'","raw":"From:    Helen Marsh <helen.marsh@contoso.com>\nTo:      Accounts Payable <ap@contoso.com>\nDate:    26/11/2026 14:02\nSubject: Urgent – new supplier payment today\n\nHi both, I'm about to board. Please set up the new supplier on the\nattached and pay today, it's confidential so keep it between us.\nReply to me only. Thanks, H"},"s5_1":{"t":920,"src":"Service desk · ticket","title":"The real Helen calls: can't sign in, didn't ask for a reset","raw":"26/11/2026 15:20  INC-31922  Helen Marsh (CEO), from 07700 900118 (directory)\n\"I've been in the board meeting since 1. Why doesn't my password work?\nI haven't called IT today.\""},"f1":{"t":825,"src":"Service desk · ticket note","title":"Real Helen, reached on her directory number, hasn't called IT","raw":"26/11/2026 13:45  Service Desk\nCallback to directory number 07700 900118. Helen Marsh answered:\nshe has NOT contacted IT. Original caller (07700 900731) hung up.\nNo changes made."},"f2":{"t":827,"src":"Service desk · ticket","title":"Escalated to Security as SEC-0217","raw":"26/11/2026 13:47  INC-31901 → SEC-0217 (Security)\nImpersonation attempt: caller claimed to be Helen Marsh (CEO).\nFrom: +44 7700 900731 at 13:42. Knew employee ID + start date.\nRequested password + MFA reset. Refused callback. Real Helen confirmed\nnot her. No changes made."},"f3":{"t":838,"src":"Entra ID · sign-in log","title":"Three failed sign-ins for helen.marsh from 203.0.113.58 at 13:30","raw":"26/11/2026 13:30:12  helen.marsh@contoso.com  Failure 50126  IP 203.0.113.58\n26/11/2026 13:30:40  helen.marsh@contoso.com  Failure 50126  IP 203.0.113.58\n26/11/2026 13:31:05  helen.marsh@contoso.com  Failure 50126  IP 203.0.113.58"},"f4":{"t":870,"src":"Security · incident","title":"SEC-0217 closed: impersonation attempt, no compromise","raw":"26/11/2026 14:30  SEC-0217 closed.\nOutcome: attempted account takeover of CEO via service desk. Stopped\nat verification (callback). No changes to the account by the attacker.\nActions: 203.0.113.0/24 blocked; Helen changed own password; desk\nbriefed; 07700 900731 on watch list."},"x_knowsid":{"t":824,"src":"Service desk · ticket note","title":"Treated as verified on knowledge questions","raw":"26/11/2026 13:44  Verified (employee ID, start date). Proceeding."},"x_stressed":{"t":825,"src":"Service desk · ticket note","title":"Callback skipped: 'exception for CEO, travelling'","raw":"26/11/2026 13:45  Callback skipped: exception for CEO, travelling."},"x_callback":{"t":825,"src":"Service desk · ticket note","title":"Declined to reset without a callback to the number on file","raw":"26/11/2026 13:45  Told caller: we'll call you back on the number on file.\nNo reset without callback (policy SD-07)."}}},"shared-missing":{"ref":"INC-31915","from":"Jo Pike · Sales","via":"Self-service portal","text":"Started in Sales on Monday. My manager said I'd see the sales@ mailbox in Outlook but it's not there. Everyone else in the team has it. I can't keep up with customer emails!","name":"Shared mailbox not showing","sub":"She has access, Outlook doesn't show it","cause":"Her access comes through a group, and Outlook only adds mailboxes automatically when access is given to you directly","impact":"One user · Sales","verify":[{"t":"Check the request came from Jo's own signed-in account, and that the mailbox owner (her manager) approved it","ok":true,"why":"For access requests the risk is less about impersonation and more about people getting access they shouldn't have. The portal sign-in proves it's Jo; the owner's approval proves she should see Sales' customer mail."},{"t":"Ask for her employee ID","why":"Proves nothing about whether she should be reading the Sales team's customer emails."},{"t":"No check needed: everyone in Sales has it","why":"'Everyone has it' is how people who've moved teams or left end up still reading mailboxes. Access gets the owner's approval, every time."}],"triage":[{"t":"P4 · one user, and there's a workaround (open sales@ in Outlook on the web) while you fix it","ok":true,"why":"Impact is one person and she can keep working through the web today. Low urgency, low impact: P4, though it's a quick one to fix properly."},{"t":"P2 · customers are waiting on replies","why":"The rest of the team is still answering customers, and Jo can too, through the web. Impact is one user with a workaround."},{"t":"Escalate to the Exchange team straight away","why":"Once you know the automapping rule it's a standard permissions fix the service desk can do. Escalating just puts it in another queue."}],"notes":[{"t":"sales@ not showing in Jo's Outlook. Jo had Full Access only through SG-Sales-Mailbox; Autodiscover returned no AlternativeMailbox because automapping only applies to direct grants. Added Jo directly: Add-MailboxPermission sales@contoso.com -User jo.pike -AccessRights FullAccess -AutoMapping $true. Appeared after Outlook restart 10:48; Jo confirmed. sales@ mixes direct and group permissions: raised PRB-0088 to pick one model.","ok":true,"why":"Explains the cause (group vs direct), the exact change, the proof, and the bigger problem that will catch the next starter. Someone searching 'shared mailbox not showing' will learn the rule from this."},{"t":"Recreated Outlook profile, now working.","why":"That isn't what fixed it. The next person will copy it and lose half an hour."},{"t":"Added user to mailbox.","why":"Which mailbox, which permission, and which way? The direct-versus-group detail is the whole lesson here."}],"fixes":[{"id":"profile","kind":"herring","name":"Rebuild her Outlook profile","desc":"Create a fresh Outlook profile so it 'picks up the mailbox'.","result":"A fresh profile asks Autodiscover again, and gets the same answer: no extra mailboxes. Half an hour of re-downloading mail later, sales@ still isn't there."},{"id":"sendas","kind":"herring","name":"Grant her Send As on sales@","desc":"Give Jo Send As permission on the Sales mailbox.","result":"Send As is about sending from the mailbox, not seeing it. It may be useful later, but Outlook still doesn't show the mailbox."},{"id":"direct","kind":"fix","name":"Give Jo Full Access directly, with automapping on","desc":"Add Jo herself (not the group) to the mailbox's Full Access list, with AutoMapping switched on.","result":"Exchange records Jo as a direct delegate, Autodiscover now lists sales@ for her, and Outlook adds it, usually within the hour and after a restart."}],"ev":{"s0":{"t":605,"src":"Service desk · ticket","title":"INC-31915 logged via portal: sales@ missing from Outlook","raw":"INC-31915   Logged 26/11/2026 10:05   Self-service portal (jo.pike, MFA)\nCategory:  Mail › Shared mailbox\nSummary:   sales@ not showing in Outlook. Rest of the team have it.\nStarted in Sales on Mon 23/11."},"s1":{"t":607,"src":"Service desk · request","title":"REQ-20871: Sales manager approved Jo's access to sales@","raw":"REQ-20871  23/11/2026 09:12  Add Jo Pike to Sales mailbox\nApproved:  Dan Hale (Sales manager, mailbox owner)  23/11 09:40\nFulfilled: added jo.pike to SG-Sales-Mailbox  23/11 10:02"},"s2":{"t":608,"src":"Service desk · ticket","title":"Priority P4; workaround given","raw":"26/11/2026 10:08  Priority P4. Workaround sent to Jo: Outlook on the web\n› profile picture › Open another mailbox › sales@contoso.com"},"s3":{"t":612,"src":"Exchange Online · PowerShell","title":"Full Access: six named users and the group SG-Sales-Mailbox; Jo only via the group","raw":"PS> Get-MailboxPermission sales@contoso.com | ? {$_.User -notlike \"NT AUTHORITY*\"} | ft User,AccessRights,IsInherited\n\nUser                         AccessRights IsInherited\n----                         ------------ -----------\namy.cole@contoso.com         {FullAccess} False\nravi.shah@contoso.com        {FullAccess} False\ndan.hale@contoso.com         {FullAccess} False\nlee.ward@contoso.com         {FullAccess} False\nmo.ahmed@contoso.com         {FullAccess} False\nkate.sims@contoso.com        {FullAccess} False\nSG-Sales-Mailbox             {FullAccess} False\n\nPS> Get-DistributionGroupMember SG-Sales-Mailbox | ft Name\n\nName\n----\nJo Pike"},"s4":{"t":616,"src":"Jo's PC · Outlook","title":"Autodiscover XML: no AlternativeMailbox entry for sales@","raw":"Test E-mail AutoConfiguration · XML (extract)\n\n<Account>\n  <AccountType>email</AccountType>\n  <Action>settings</Action>\n  <MicrosoftOnline>True</MicrosoftOnline>\n  <ConsumerMailbox>False</ConsumerMailbox>\n  <Protocol>\n    <Type>mapiHttp</Type>\n    ...\n  </Protocol>\n  <!-- no <AlternativeMailbox> elements -->\n</Account>"},"s5":{"t":640,"src":"Service desk · ticket","title":"Jo: restarted twice, sales@ still not showing","raw":"26/11/2026 10:40  Jo Pike (portal reply)\nRestarted Outlook and then my laptop. Still no Sales folder."},"f5":{"t":648,"src":"Jo's PC · Outlook","title":"Autodiscover XML now includes sales@ as an AlternativeMailbox","raw":"<AlternativeMailbox>\n  <Type>Delegate</Type>\n  <DisplayName>Sales</DisplayName>\n  <SmtpAddress>sales@contoso.com</SmtpAddress>\n  <OwnerSmtpAddress>sales@contoso.com</OwnerSmtpAddress>\n</AlternativeMailbox>"},"f6":{"t":655,"src":"Service desk · ticket","title":"INC-31915 resolved; mixed permission model raised as PRB-0088","raw":"26/11/2026 10:55  INC-31915 Resolved (Jo confirmed).\nPRB-0088 raised: sales@ mixes direct grants and a group; new starters\nadded via the group won't automap."},"x_profile":{"t":625,"src":"Jo's PC · Outlook","title":"New profile created; still only Jo's own mailbox","raw":"Control Panel › Mail › Show Profiles › Add \"Outlook2\"\nAutodiscover: jo.pike@contoso.com  ·  AlternativeMailbox: none\nFolder list: Jo Pike (only)"},"x_sendas":{"t":627,"src":"Exchange Online · PowerShell","title":"Send As granted; sales@ still not in Outlook","raw":"PS> Add-RecipientPermission sales@contoso.com -Trustee jo.pike@contoso.com -AccessRights SendAs -Confirm:$false\n\nIdentity Trustee              AccessControlType AccessRights\n-------- -------              ----------------- ------------\nSales    jo.pike@contoso.com  Allow             {SendAs}"},"x_direct":{"t":620,"src":"Exchange Online · PowerShell","title":"Full Access granted to Jo directly (AutoMapping on)","raw":"PS> Add-MailboxPermission sales@contoso.com -User jo.pike@contoso.com -AccessRights FullAccess -InheritanceType All -AutoMapping $true\n\nIdentity User                  AccessRights IsInherited Deny\n-------- ----                  ------------ ----------- ----\nSales    jo.pike@contoso.com   {FullAccess} False       False"}}},"printer-offline":{"ref":"INC-31950","from":"Chris Bell · Floor 2 office manager","via":"Teams chat","text":"The big printer on Floor 2 got fixed yesterday after being broken for two weeks. Now it says offline for everyone. It's switched on, it's got paper, the screen looks normal. Help!","name":"Printer says offline","sub":"It's on, it's got paper, it's 'offline'","cause":"After two weeks switched off, the printer got a new IP address, and the print server still points at the old one","impact":"Floor 2 · about 30 people","verify":[{"t":"No identity check needed: nobody's account or access is changing. Just confirm which printer and since when","ok":true,"why":"Verification protects accounts and access. A printer offline for a whole floor isn't a risk to anyone's identity, so skip the ceremony and gather the facts."},{"t":"Call Chris back on her mobile on file before doing anything","why":"Harmless, but wasted time: there's nothing about Chris's account to protect. Spend it on the printer."},{"t":"Ask Chris for her password so you can test printing as her","why":"Never ask for a password. If you need to test as a user, use a test account, or remote assistance with them at the keyboard."}],"triage":[{"t":"P3 · about 30 people affected, but there's a workaround (the Floor 3 printer). Service desk owns it","ok":true,"why":"Many users raises the impact, but a working printer one floor up keeps people going. Without the workaround it would be a P2."},{"t":"P1 · a whole floor can't print","why":"P1 is for critical services down with no workaround: email, the network, a key business app. A walk upstairs is a workaround."},{"t":"P4 · it's just printing","why":"Thirty people losing time adds up, and it'll be a flood of duplicate tickets by lunch. Log one, link the rest, work it properly."}],"notes":[{"t":"PRN-FL2-01 offline for Floor 2 after its repair. Printer was off ~12 days; its DHCP lease expired and it came back on 10.20.10.163. Queue FL2-Mono on PRINT01 points at port IP_10.20.10.40, so jobs failed (TCP 9100, no answer). Removed stale lease on .40, added DHCP reservation .40 → 00-00-5e-00-53-71, power-cycled printer. Test page OK 09:36, queue drained. Chris confirmed. CHG-1150: 4 more network printers have no reservation.","ok":true,"why":"Cause, evidence, exact change and proof, plus the four other printers waiting to do the same thing. The next 'printer offline' ticket takes five minutes because of this note."},{"t":"Restarted spooler and reinstalled driver, printer now working.","why":"Neither of those fixed it. Next time someone will repeat both and lose another hour."},{"t":"Printer back online.","why":"Why was it offline? The real cause (no reservation) is still there, waiting for the next long power-off."}],"fixes":[{"id":"driver","kind":"herring","name":"Reinstall the printer driver","desc":"Remove and reinstall the driver on the print server and a couple of PCs.","result":"The driver turns documents into the printer's language, and that part was working: jobs reached the queue fine. They just can't get from the print server to an address nothing is listening on."},{"id":"spooler","kind":"herring","name":"Restart the Print Spooler on PRINT01","desc":"Restart the Print Spooler service to clear the stuck queue.","result":"The service restarts, people print again, and every job heads straight back to 10.20.10.40. Nothing answers, so it's offline again within a minute."},{"id":"reserve","kind":"fix","name":"Reserve the printer's address in DHCP and restart it","desc":"Clear the stale lease on 10.20.10.40, reserve that address for the printer's MAC, then power-cycle the printer so it picks it up.","result":"The printer comes back on 10.20.10.40, the address the print server expects. The queue drains, and the reservation means it can never wander off again."}],"ev":{"s0":{"t":550,"src":"Service desk · ticket","title":"INC-31950 logged: Floor 2 printer offline for all users since its repair","raw":"INC-31950   Logged 26/11/2026 09:10   Teams\nCaller:    Chris Bell (Floor 2 office manager)\nCategory:  Printing › Network printer\nSummary:   PRN-FL2-01 shows Offline for all of Floor 2.\n           Repaired yesterday (fuser) after ~2 weeks out of service."},"s1":{"t":551,"src":"Service desk · ticket note","title":"No account change in scope; facts gathered","raw":"26/11/2026 09:11  No identity verification needed (no account/access change).\nPrinter PRN-FL2-01, offline since engineer powered it on ~16:40 yesterday."},"s2":{"t":552,"src":"Service desk · ticket","title":"Priority P3; workaround FL3-Mono; 4 duplicates linked","raw":"26/11/2026 09:12  Priority P3. Workaround: print to FL3-Mono (Floor 3).\nLinked duplicates: INC-31951, INC-31953, INC-31954, INC-31956."},"s3":{"t":555,"src":"PRINT01 · PowerShell","title":"FL2-Mono offline, 23 jobs stuck; nothing answers at 10.20.10.40:9100","raw":"PS C:\\> Get-Printer -Name FL2-Mono | fl Name,PrinterStatus,PortName,JobCount\n\nName          : FL2-Mono\nPrinterStatus : Offline\nPortName      : IP_10.20.10.40\nJobCount      : 23\n\nPS C:\\> Test-NetConnection 10.20.10.40 -Port 9100\nWARNING: TCP connect to (10.20.10.40 : 9100) failed\nWARNING: Ping to 10.20.10.40 failed with status: TimedOut\n\nComputerName     : 10.20.10.40\nRemotePort       : 9100\nPingSucceeded    : False\nTcpTestSucceeded : False"},"s4":{"t":559,"src":"DC01 · DHCP","title":"Printer now leases 10.20.10.163; .40 belongs to a visitor laptop; no reservation","raw":"PS C:\\> Get-DhcpServerv4Lease -ComputerName DC01 -ScopeId 10.20.10.0 | ? {...} | ft IPAddress,ClientId,HostName,AddressState,LeaseExpiryTime\n\nIPAddress     ClientId           HostName       AddressState LeaseExpiryTime\n---------     --------           --------       ------------ ---------------\n10.20.10.40   00-00-5e-00-53-0c  VISITOR-LT07   Active       29/11/2026 11:02:17\n10.20.10.163  00-00-5e-00-53-71  PRN-FL2-01     Active       03/12/2026 16:41:05"},"s5":{"t":585,"src":"PRINT01 · PowerShell","title":"FL2-Mono still offline, now 41 jobs queued","raw":"PS C:\\> Get-Printer -Name FL2-Mono | fl PrinterStatus,PortName,JobCount\nPrinterStatus : Offline\nPortName      : IP_10.20.10.40\nJobCount      : 41"},"f5":{"t":576,"src":"PRINT01 · PowerShell","title":"10.20.10.40:9100 answers: the printer is back","raw":"PS C:\\> Test-NetConnection 10.20.10.40 -Port 9100\n\nComputerName     : 10.20.10.40\nRemotePort       : 9100\nPingSucceeded    : True\nTcpTestSucceeded : True"},"f6":{"t":588,"src":"PRINT01 · PowerShell","title":"FL2-Mono Normal, queue empty; INC-31950 and duplicates resolved","raw":"PS C:\\> Get-Printer -Name FL2-Mono | fl PrinterStatus,JobCount\nPrinterStatus : Normal\nJobCount      : 0\n\nINC-31950 Resolved 09:50 (Chris confirmed). Linked duplicates closed.\nCHG-1150 raised: DHCP reservations for remaining network printers."},"x_driver":{"t":565,"src":"PRINT01 · Print Management","title":"Driver reinstalled; FL2-Mono still offline","raw":"Print Management › Drivers › removed and re-added \"Universal Mono PCL6\"\nFL2-Mono › Status: Offline · Jobs: 31 · Port: IP_10.20.10.40"},"x_spooler":{"t":567,"src":"PRINT01 · PowerShell","title":"Spooler restarted; offline again within a minute","raw":"PS C:\\> Restart-Service Spooler\nPS C:\\> Start-Sleep 60; Get-Printer -Name FL2-Mono | fl PrinterStatus,JobCount\nPrinterStatus : Offline\nJobCount      : 6"},"x_reserve":{"t":571,"src":"DC01 · DHCP","title":"Stale lease removed; 10.20.10.40 reserved for PRN-FL2-01","raw":"PS C:\\> Remove-DhcpServerv4Lease -ComputerName DC01 -IPAddress 10.20.10.40\nPS C:\\> Add-DhcpServerv4Reservation -ComputerName DC01 -ScopeId 10.20.10.0 -IPAddress 10.20.10.40 -ClientId \"00-00-5e-00-53-71\" -Name \"PRN-FL2-01\"\n(printer power-cycled 09:33)"}}}};

/* ---------- the shift: four tickets from Ticketwalk, done by hand ---------- */
const DIR = `Helen Marsh · Chief Executive
Mobile (directory):  07700 900118
Office:              Floor 4
Calendar today:      Board meeting, 13:00 to 16:00 (Floor 4, boardroom)`;
const CFG = t => `FL2-Mono · Configuration page
Printed:       26/11/2026 ${hhmm(t)}
Host name:     PRN-FL2-01
MAC address:   00-00-5E-00-53-71
IPv4 address:  10.20.10.163   (from DHCP)
Subnet mask:   255.255.255.0
Gateway:       10.20.10.1
Status:        Ready · Toner 82% · Tray 1: A4`;
const TK = {
  lockout:{tw:'lockout', who:'Tom Reed', first:'Tom', via:'call', num:'07700 900412', at:8 * 60 + 55, title:'Locked out every morning',
    steps:['verify', 'triage', 'look', 'cause', 'fix', 'confirm', 'note'],
    looks:[{id:'hist', tool:'Service desk', label:'His earlier tickets', ev:'s0'},
      {id:'ad', tool:'Active Directory (DC01)', label:'tom.reed: lockout status, and event 4740', ev:'s3', admin:true},
      {id:'nps', tool:'NPS01, the Wi-Fi sign-in server', label:'Security log: refused Wi-Fi sign-ins', ev:'s4', admin:true}],
    keys:[['ad'], ['nps']],
    causes:[{t:'His phone keeps joining the staff Wi-Fi with his old password', ok:true, why:'Event 4740 names NPS01, the Wi-Fi sign-in server, as the caller, and NPS01 shows his phone\u2019s MAC address failing with reason 16 (wrong password) just before each lockout.'},
      {t:'Someone is trying to guess his password', why:'Guessing would come from somewhere else at random times. These failures come from your own Wi-Fi server, from one device, at the same time every morning.'},
      {t:'He keeps typing his new password wrong on his laptop', why:'Then event 4740 would name his laptop as the caller, not NPS01. The bad passwords are coming from the Wi-Fi.'}],
    confirm:{btn:'Check his account an hour later, and ring Tom back', ev:'f6', say:'Tom: \u201cNot locked out once since. You\u2019re a star.\u201d'}},
  printer:{tw:'printer-offline', who:'Chris Bell', first:'Chris', via:'chat', at:9 * 60 + 10, title:'Floor 2 printer says offline',
    steps:['verify', 'triage', 'look', 'cause', 'fix', 'confirm', 'note'],
    looks:[{id:'q', tool:'PRINT01, the print server', label:'The FL2-Mono queue, and where its port points', ev:'s3', admin:true},
      {id:'cfg', tool:'At the printer', label:'Print its configuration page', walk:true},
      {id:'dhcp', tool:'DHCP on DC01', label:'Leases on the 10.20.10.0 network', ev:'s4', admin:true}],
    keys:[['q'], ['cfg', 'dhcp']],
    causes:[{t:'While it was off for two weeks, its DHCP lease ran out. It came back with a new address, and the print server still sends jobs to the old one', ok:true, why:'The queue\u2019s port points at 10.20.10.40, nothing answers there, and the printer now has 10.20.10.163. The old address has gone to a visitor\u2019s laptop.'},
      {t:'The printer driver got damaged during the repair', why:'Jobs reach the queue fine, so the driver is doing its job. They just can\u2019t get from the print server to the printer.'},
      {t:'The printer is broken again', why:'Its screen says Ready and it prints its own config page. The printer works; the print server just can\u2019t find it.'}],
    confirm:{btn:'Check the queue, and ask Chris', ev:'f5', also:'f6', say:'Chris: \u201cIt\u2019s printing! Thirty people say thank you.\u201d'}},
  shared:{tw:'shared-missing', who:'Jo Pike', first:'Jo', via:'portal', at:10 * 60 + 5, title:'Shared mailbox not showing',
    steps:['verify', 'triage', 'look', 'cause', 'fix', 'confirm', 'note'],
    looks:[{id:'req', tool:'Service desk', label:'Her access request, REQ-20871', ev:'s1'},
      {id:'perm', tool:'Exchange admin centre', label:'sales@: who has Full Access', ev:'s3', admin:true},
      {id:'auto', tool:'Remote session to Jo\u2019s PC', label:'Outlook\u2019s Test E-mail AutoConfiguration', ev:'s4'}],
    keys:[['perm'], ['auto']],
    causes:[{t:'Her access comes through a group, and Outlook only adds a mailbox by itself when access is given to you directly', ok:true, why:'Everyone who sees sales@ was given Full Access by name. Jo only has it through SG-Sales-Mailbox, and Autodiscover lists no extra mailboxes for her. That\u2019s automapping: it doesn\u2019t work through groups.'},
      {t:'Her access was never approved', why:'REQ-20871 shows Dan Hale, the mailbox owner, approved it, and she was added to SG-Sales-Mailbox.'},
      {t:'Her Outlook profile is corrupt', why:'Outlook is doing exactly what Autodiscover tells it, and Autodiscover lists no extra mailboxes for her. A new profile would get the same answer.'}],
    confirm:{btn:'Ask Jo to restart Outlook and look', ev:'f5', say:'Jo: \u201cThere it is! Thank you.\u201d'}},
  ceo:{tw:'vishing-ceo', who:'\u201cHelen Marsh\u201d', first:'the caller', via:'call', num:'07700 900731', at:13 * 60 + 42, title:'\u201cIt\u2019s the CEO\u201d: urgent reset',
    steps:['verify', 'look', 'cause', 'triage', 'note'],
    looks:[{id:'call', tool:'Phone system', label:'Call log: the number she rang from', ev:'s0'},
      {id:'dir', tool:'Staff directory', label:'Helen Marsh\u2019s details and calendar', raw:DIR},
      {id:'signin', tool:'Entra ID', label:'Sign-in log for helen.marsh', ev:'f3', admin:true}],
    keys:[['call', 'dir']],
    causes:[{t:'It isn\u2019t Helen: someone is pretending to be her to take over her account', ok:true, why:'The number isn\u2019t hers, her calendar has her in a board meeting on Floor 4, and the real Helen says she never called.'},
      {t:'Helen\u2019s phone has died and she\u2019s borrowed one', why:'That\u2019s the story, and it\u2019s built to explain the strange number. Her calendar has her downstairs in a board meeting, not at an airport.'},
      {t:'Helen has forgotten her password', why:'Nothing in her account says so, and the real Helen didn\u2019t call.'}],
    done:{ev:'f1', say:'You ring 07700 900118. Helen: \u201cI\u2019m in the board meeting. I haven\u2019t called anyone!\u201d'}}
};
const TKIDS = ['lockout', 'printer', 'shared', 'ceo'];
const tw = id => TW[TK[id].tw];
const ref = id => tw(id).ref;
const ORD = {lockout:[1, 0, 2], printer:[2, 0, 1], shared:[0, 2, 1], ceo:[1, 2, 0]}; // a fixed shuffle, so the right answer isn't always first
const order = (id, step, n) => { const o = ORD[id]; if (n === 3) return step === 'triage' || step === 'cause' ? [o[2], o[0], o[1]] : o; return [...Array(n).keys()]; };
const T0 = () => ({v:false, p:false, seen:[], c:false, tried:[], fixed:false, needs:false, ok:false, closed:false, at:null, cfgAt:null});
const newShift = s => ({start:s.t, tk:{lockout:T0(), printer:T0(), shared:T0(), ceo:T0()}, calls:{lockout:null, ceo:null}, sel:null, done:false});
const arrived = (s, id) => !!s.shift && s.t >= TK[id].at;
const inQueue = (s, id) => arrived(s, id) && (TK[id].via !== 'call' || s.shift.calls[id] === 'answered');
const ringing = s => s.shift ? ['lockout', 'ceo'].find(id => arrived(s, id) && !s.shift.calls[id]) : null;
const tkClosed = (s, id) => !!(s.shift && s.shift.tk[id].closed);
const closedN = s => s.shift ? TKIDS.filter(id => s.shift.tk[id].closed).length : 0;
const keysDone = (s, id) => TK[id].keys.every(g => g.some(k => s.shift.tk[id].seen.includes(k)));
function stepNow(s, id){ // the first step of the ticket not done yet
  const t = s.shift.tk[id];
  for (const st of TK[id].steps) {
    if (st === 'verify' && !t.v) return st;
    if (st === 'triage' && !t.p) return st;
    if (st === 'look' && !keysDone(s, id)) return st;
    if (st === 'cause' && !t.c) return st;
    if (st === 'fix' && !t.fixed) return st;
    if (st === 'confirm' && !t.ok) return st;
    if (st === 'note' && !t.closed) return st;
  }
  return 'closed';
}
function shiftSane(o, s){
  if (!o || typeof o !== 'object') return null;
  const sh = newShift(s); sh.start = Number.isInteger(o.start) ? o.start : 535; sh.done = o.done === true;
  sh.sel = TKIDS.includes(o.sel) ? o.sel : null;
  for (const id of TKIDS) {
    const t = o.tk && o.tk[id] && typeof o.tk[id] === 'object' ? o.tk[id] : {}, n = sh.tk[id];
    for (const k of ['v', 'p', 'c', 'fixed', 'needs', 'ok', 'closed']) n[k] = t[k] === true;
    n.seen = Array.isArray(t.seen) ? t.seen.filter((x, i, a) => TK[id].looks.some(l => l.id === x) && a.indexOf(x) === i) : [];
    n.tried = Array.isArray(t.tried) ? t.tried.filter((x, i, a) => tw(id).fixes.some(f => f.id === x) && a.indexOf(x) === i) : [];
    n.at = Number.isInteger(t.at) ? t.at : null; n.cfgAt = Number.isInteger(t.cfgAt) ? t.cfgAt : null;
  }
  for (const id of ['lockout', 'ceo']) sh.calls[id] = one(o.calls && o.calls[id], ['answered', 'missed']);
  return sh;
}
/* ---------- follow-ups: setup choices that come back later ---------- */
function fuAdd(s, id){ if (!s.fu[id]) s.fu[id] = {at:s.t, done:false}; }
const FU_IDS = ['cakes', 'kimsticky', 'risky', 'push', 'sms', 'disk', 'missed', 'secmail', 'stickyFixed', 'pushApproved', 'diskLost'];
function fuSane(o){
  const f = {}; if (!o || typeof o !== 'object') return f;
  for (const k of FU_IDS) { const v = o[k]; if (v === true) f[k] = true; else if (v && typeof v === 'object') f[k] = {at:Number.isInteger(v.at) ? v.at : 480, done:v.done === true}; }
  return f;
}
const FU_AT = {kimsticky:9 * 60 + 30, risky:9 * 60 + 50, push:10 * 60 + 20, sms:10 * 60 + 40, disk:11 * 60 + 30};
const fuDue = (s, id) => id === 'kimsticky' ? s.pwd === 'sticky' && !s.fu.stickyFixed : id === 'risky' ? s.mfa === 'skip' : id === 'push' ? s.pwd === 'reuse' && (s.mfa === 'app' || s.mfa === 'sms') : id === 'sms' ? s.mfa === 'sms' : id === 'disk' ? closedN(s) >= 2 : false;
function followUps(s){
  if (!s.shift) return;
  for (const id of Object.keys(FU_AT)) if (!s.fu[id] && s.t >= FU_AT[id] && fuDue(s, id)) fuAdd(s, id);
  // things that sort themselves out once you fix the cause another way
  if (s.fu.kimsticky && !s.fu.kimsticky.done && s.fu.stickyFixed) s.fu.kimsticky.done = true;
  if (s.fu.sms && !s.fu.sms.done && s.mfa === 'app') s.fu.sms.done = true;
  if (s.fu.risky && !s.fu.risky.done && s.mfa === 'app') s.fu.risky.done = true;
  if (s.fu.push && !s.fu.push.done && s.pwd === 'words') { s.fu.push.done = true; delete s.fu.pushApproved; }
  if (s.fu.missed && !s.fu.missed.done && !Object.values(s.shift.calls).includes('missed')) s.fu.missed.done = true;
  if (tkClosed(s, 'ceo') && !s.fu.secmail) s.fu.secmail = {at:Math.max(s.t, 14 * 60 + 30), done:true};
  if (closedN(s) === 4 && !fuOpen(s).length && !s.shift.done) { s.shift.done = true; s.t = Math.max(s.t, 16 * 60 + 45); }
}
const fuOpen = s => Object.keys(s.fu).filter(k => s.fu[k] && typeof s.fu[k] === 'object' && !s.fu[k].done);
function whoWaiting(s){
  for (const id of ['kimsticky', 'disk']) if (s.fu[id] && !s.fu[id].done) return {who:'kim', fu:id, name:'Kim', look:KIM};
  return null;
}
/* ---------- mail ---------- */
let mailSel = null;
function mails(s){
  const m = [];
  if (s.fu.secmail) m.push({id:'sec', from:'Contoso Security', to:ME.upn, subj:'SEC-0217 closed: thank you', t:s.fu.secmail.at, unread:false,
    body:`<p>Thanks for stopping that call this afternoon. Here\u2019s how it ended:</p>${rec('Security', 'Incident SEC-0217', tw('ceo').ev.f4.raw)}`});
  if (s.fu.risky) m.push({id:'risky', from:'Contoso Security', to:ME.upn, subj:'Unusual sign-in to your account', t:s.fu.risky.at, unread:!s.fu.risky.done,
    body:`<p>Someone tried to sign in as <b>${ME.upn}</b> from <b>203.0.113.77</b>, a country we don\u2019t work in, at ${hhmm(s.fu.risky.at)}. You haven\u2019t set up MFA, so your password is the only thing in their way.</p>${s.fu.risky.done ? '<div class="rep me"><b>You</b> Reported it. Password changed, Authenticator app set up.</div>' : `<div class="wbtn col"><button type="button" class="btn" data-a="fu:risky:ignore">Ignore it: it was probably me on my phone</button><button type="button" class="btn primary" data-a="fu:risky:act">Report it, change my password and set up the Authenticator app now</button></div>`}`});
  if (s.fu.cakes) m.push({id:'cakes', from:ME.name + ' (you?)', to:'Everyone at Contoso', subj:'Cakes on me today!', t:s.fu.cakes.at, unread:!s.fu.cakes.done,
    body:`<p>Hi all,</p><p>I\u2019m buying cakes for the whole office this afternoon to say hello. Reply with what you\u2019d like!</p><p>${ME.first}</p><p class="meta">Sent from your account at ${hhmm(s.fu.cakes.at)}, while you were away from your desk and your computer was unlocked.</p>
      <div class="rep"><b>Sam Okafor</b> Carrot cake please. Welcome to the team!</div><div class="rep"><b>Kim Lewis</b> Lock your screen, ${ME.first}. (I\u2019ll have a brownie.)</div>
      ${s.fu.cakes.done ? `<div class="rep me"><b>You</b> That wasn\u2019t me: I left my screen unlocked. Lesson learned. (Fine, cakes are on me.)</div>` : `<div class="wbtn"><button type="button" class="btn primary" data-a="fu:cakes">Reply all: own up, and lock it from now on</button></div>`}`});
  m.push({id:'welcome', from:'Kim Lewis', to:ME.upn, subj:'Welcome to Contoso!', t:8 * 60 - 25, unread:false,
    body:`<p>Hi ${ME.first},</p><p>Great to have you. You\u2019re at desk 14 on Floor 2 (your data port is A12). I\u2019ve left you a laptop and a desktop: take whichever you like.</p><p>Your accounts:</p><ul><li><b>${ME.upn}</b> for everything day to day</li><li><b>${ME.adm}</b> for admin work only</li></ul><p>Your temporary password is in the envelope. Shout if anything\u2019s odd, I\u2019m at the pod.</p><p>Kim</p>`});
  return m;
}
const mailUnread = s => mails(s).filter(m => m.unread).length;
function mailApp(s){
  const m = mails(s), sel = m.find(x => x.id === mailSel) || m.find(x => x.unread) || m[0];
  return `<div class="mail"><ul class="ml">${m.map(x => `<li><button type="button" data-mail="${x.id}" aria-pressed="${x === sel}" class="${x.unread ? 'un' : ''}"><b>${esc(x.from)}</b><span>${esc(x.subj)}</span><i>${hhmm(x.t)}</i></button></li>`).join('')}</ul>
    <article class="mv"><h2>${esc(sel.subj)}</h2><p class="meta">From <b>${esc(sel.from)}</b> to ${esc(sel.to)} · ${hhmm(sel.t)}</p>${sel.body}</article></div>`;
}
/* ---------- on the desktop: the shift's apps, alerts and calls ---------- */
const shiftApps = s => s.shift ? [['desk', 'Service Desk', '<path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 0 0 0-4z"/>']] : [];
const appBadge = (s, k) => k === 'mail' ? mailUnread(s) : k === 'desk' && s.shift ? TKIDS.filter(id => inQueue(s, id) && !s.shift.tk[id].v && !s.shift.tk[id].closed).length : k === 'phone' ? (ringing(s) || (s.shift && Object.values(s.shift.calls).includes('missed')) ? 1 : 0) : k === 'kim' && s.fu.sms && !s.fu.sms.done ? 1 : 0;
function alerts(s){ // pop-ups along the top of the desktop
  const out = [], r = ringing(s);
  if (r) out.push(`<div class="alert ring" role="alert"><div><b>Incoming call · ${esc(r === 'ceo' ? 'Unknown number' : TK[r].who + ' (Finance)')}</b><span>${TK[r].num}</span></div><button type="button" class="btn primary" data-a="call:answer:${r}">Answer</button></div>`);
  if (s.fu.push && !s.fu.push.done) out.push(`<div class="alert warn" role="alert"><div><b>${s.mfa === 'sms' ? 'Text message: your Contoso sign-in code is 481 902' : 'Authenticator: approve sign-in? Enter the number shown: 42'}</b><span>You\u2019re not signing in to anything.</span></div><div class="wbtn"><button type="button" class="btn" data-a="fu:push:approve">${s.mfa === 'sms' ? 'Read the code out to whoever asks' : 'Approve it to make it stop'}</button><button type="button" class="btn primary" data-a="fu:push:deny">Deny it, tell Kim and change my password</button></div></div>`);
  return out.length ? `<div class="alerts">${out.join('')}</div>` : '';
}
function phoneCalls(s){
  if (!s.shift) return '';
  const rows = ['lockout', 'ceo'].filter(id => arrived(s, id)).map(id => { const c = s.shift.calls[id];
    return `<div class="setr"><div><b>${esc(id === 'ceo' ? 'Unknown number' : TK[id].who)}</b><span>${TK[id].num} · ${hhmm(TK[id].at)} · ${c === 'answered' ? 'Answered' : c === 'missed' ? 'Missed' : 'Ringing'}</span></div>${c === 'missed' ? `<button type="button" class="btn primary" data-a="call:back:${id}">Ring back</button>` : !c ? `<button type="button" class="btn primary" data-a="call:answer:${id}">Answer</button>` : ''}</div>`; }).join('');
  const sel = hsOk(s) && !s.hs ? `<div class="wbtn"><button type="button" class="btn" data-a="hs:select">Use the headset for calls</button></div>` : '';
  return rows ? `<h2 class="wsub">Calls today</h2>${rows}${sel}` : sel;
}
function shiftStartCard(s){
  if (s.shift) return say('Kim', s.shift.done ? 'That\u2019s your first day done. Not bad at all. Go home!' : 'Shift\u2019s started. Tickets are in the Service Desk app, and calls come through Phone.');
  return `<div class="chk"><span class="ct" aria-hidden="true"></span><div><b>Your first shift</b><p>The service desk opens at 08:55. Calls come through the Phone app, tickets through the Service Desk app.</p><div class="wbtn"><button type="button" class="btn primary" data-a="shift:start">Start my shift</button></div></div></div>`;
}
function shiftWin(s, k){ return k === 'desk' ? W('Service Desk · Contoso IT', deskApp(s)) : ''; }
/* ---------- the Service Desk app ---------- */
let lastPick = null, recOpen = null;
const PRI = {lockout:'P3', printer:'P3', shared:'P4', ceo:'Security'};
function deskApp(s){
  if (!s.shift) return '<p>The desk opens at 08:55. Start your shift from Kim\u2019s list in Messages.</p>';
  const q = TKIDS.filter(id => inQueue(s, id));
  const sel = q.includes(s.shift.sel) ? s.shift.sel : q.find(id => !s.shift.tk[id].closed) || q[0];
  const st = id => { const t = s.shift.tk[id]; return t.closed ? 'Closed' : t.v ? 'In progress' : 'New'; };
  const list = q.length ? q.map(id => `<li><button type="button" data-a="tk:sel:${id}" aria-pressed="${id === sel}" class="${s.shift.tk[id].closed ? 'cl' : !s.shift.tk[id].v ? 'un' : ''}"><b>${ref(id)}</b><span>${esc(TK[id].title)}</span><i>${esc(TK[id].who)} · ${st(id)}${s.shift.tk[id].p ? ' · ' + PRI[id] : ''}</i></button></li>`).join('') : '<li class="dim">Nothing yet.</li>';
  const n = nextEvent(s), quiet = !q.some(id => !s.shift.tk[id].closed) && !ringing(s) && !fuOpen(s).length && n;
  return `<div class="sd"><div><ul class="ml">${list}</ul>${quiet ? `<div class="wbtn"><button type="button" class="btn" data-a="wait">${n > 12 * 60 && s.t < 12 * 60 ? 'Have lunch, then wait for the next one' : 'Wait for the next one'}</button></div>` : ''}${s.shift.done ? '<p class="okc">Queue clear. That\u2019s your shift done.</p>' : !q.some(id => !s.shift.tk[id].closed) && !ringing(s) && fuOpen(s).length ? '<p class="dim">Nothing in the queue, but something else needs you. Check Mail, Messages and the walk-up spot.</p>' : ''}</div><div>${sel ? ticketPane(s, sel) : `<p class="dim">${ringing(s) ? 'Your phone\u2019s ringing.' : 'The queue\u2019s empty for now.'}</p>`}</div></div>`;
}
const why = (ok, t) => `<p class="${ok ? 'whyok' : 'whyno'}"${ok ? '' : ' role="alert"'}><b>${ok ? 'Right.' : 'Not that one.'}</b> ${esc(t)}</p>`;
const rec = (src, title, raw) => `<div class="rec"><div class="rech"><b>${esc(src)}</b><span>${esc(title)}</span></div><pre tabindex="0" aria-label="${esc(title)}">${esc(raw)}</pre></div>`;
const trimRes = r => r.split('\n').filter(l => !/^\s*(INC|CHG|PRB)-\d+/.test(l)).join('\n').trim();
function choiceStep(s, id, step, title, L, done){
  if (done != null) return `<li class="done"><span class="sn">✓</span><div><b>${title}</b><p>${esc(L[done].t)}</p></div></li>`;
  const lp = lastPick && lastPick.id === id && lastPick.step === step && !lastPick.ok ? lastPick : null;
  return `<li class="cur"><span class="sn">•</span><div><b>${title}</b><div class="wbtn col">${order(id, step, L.length).map(i => `<button type="button" class="btn" data-a="tk:${step}:${id}:${i}">${esc(L[i].t)}</button>`).join('')}</div>${lp ? why(false, L[lp.i].why) : ''}</div></li>`;
}
function ticketPane(s, id){
  const K = TK[id], T = tw(id), t = s.shift.tk[id], now = stepNow(s, id), out = [];
  const okIdx = arr => arr.findIndex(o => o.ok), lp = lastPick && lastPick.id === id && lastPick.ok ? lastPick : null;
  const cur = K.steps.indexOf(now);
  for (const [idx, st] of K.steps.entries()) {
    if (now !== 'closed' && idx > cur && !(st === 'note' && now === 'confirm')) break;
    if (st === 'verify') { out.push(choiceStep(s, id, st, 'Check who you\u2019re dealing with', T.verify, t.v ? okIdx(T.verify) : null));
      if (t.v && lp && lp.step === st) out.push(`<li class="ok"><div>${why(true, T.verify[okIdx(T.verify)].why)}${id === 'ceo' ? `<p>${esc(K.done.say)}</p>${rec(T.ev.f1.src, T.ev.f1.title, T.ev.f1.raw)}` : ''}</div></li>`); }
    if (st === 'triage') { out.push(choiceStep(s, id, st, id === 'ceo' ? 'Decide what happens next' : 'Set the priority', T.triage, t.p ? okIdx(T.triage) : null));
      if (t.p && lp && lp.step === st) out.push(`<li class="ok"><div>${why(true, T.triage[okIdx(T.triage)].why)}${id === 'ceo' ? rec(T.ev.f2.src, T.ev.f2.title, T.ev.f2.raw) : ''}</div></li>`); }
    if (st === 'look') {
      const open = recOpen && recOpen.id === id ? K.looks.find(l => l.id === recOpen.look) : null, kd = keysDone(s, id);
      out.push(`<li class="${kd ? 'done' : 'cur'}"><span class="sn">${kd ? '✓' : '•'}</span><div><b>Find out what\u2019s going on</b>${kd ? '' : '<p class="dim">Look in the places that would show it. Once you\u2019ve seen enough, you can say what\u2019s causing it.</p>'}
        <div class="looks">${K.looks.map(l => `<button type="button" class="look${t.seen.includes(l.id) ? ' seen' : ''}" data-a="tk:look:${id}:${l.id}" aria-pressed="${!!(open && open.id === l.id)}"><span>${esc(l.tool)}${l.admin ? ' · admin' : ''}</span><b>${esc(l.label)}</b>${l.walk && !t.seen.includes(l.id) ? '<i>Walk to the printer</i>' : ''}</button>`).join('')}</div>
        ${open && t.seen.includes(open.id) ? lookRec(s, id, open) : ''}</div></li>`);
    }
    if (st === 'cause') { out.push(choiceStep(s, id, st, 'What\u2019s causing it?', K.causes, t.c ? okIdx(K.causes) : null));
      if (t.c && lp && lp.step === st) out.push(`<li class="ok"><div>${why(true, K.causes[okIdx(K.causes)].why)}</div></li>`); }
    if (st === 'fix') {
      const F = T.fixes, good = F.find(f => f.kind === 'fix');
      if (t.fixed) { out.push(`<li class="done"><span class="sn">✓</span><div><b>Fix it</b><p>${esc(good.name)}</p></div></li>`);
        if (lp && lp.step === st) { const e = T.ev['x_' + good.id]; out.push(`<li class="ok"><div>${why(true, good.result)}${id === 'printer' ? rec(T.ev.f5.src, T.ev.f5.title, T.ev.f5.raw) : e ? rec(e.src, e.title, e.raw) : ''}</div></li>`); } }
      else out.push(`<li class="cur"><span class="sn">•</span><div><b>Fix it</b><div class="wbtn col">${order(id, 'fix', F.length).map(i => `<button type="button" class="btn fx" data-a="tk:fix:${id}:${F[i].id}"${t.needs ? ' disabled' : ''}><b>${esc(F[i].name)}</b><span>${esc(F[i].desc)}</span></button>`).join('')}</div>
        ${t.tried.filter(x => F.find(f => f.id === x).kind === 'herring').map(x => { const f = F.find(f => f.id === x), e = T.ev['x_' + x]; return `<div class="tried">${why(false, f.result)}${e ? rec(e.src, e.title, e.raw) : ''}</div>`; }).join('')}
        ${t.needs ? `<p class="whyok"><b>Reserved.</b> Now restart the printer so it picks up 10.20.10.40. Walk over to it.</p>${rec(T.ev.x_reserve.src, T.ev.x_reserve.title, T.ev.x_reserve.raw)}` : ''}</div></li>`);
    }
    if (st === 'confirm') {
      const C = K.confirm, e = T.ev[C.ev], e2 = C.also ? T.ev[C.also] : null;
      out.push(t.ok ? `<li class="done"><span class="sn">✓</span><div><b>Check it worked</b><p>${esc(C.say)}</p>${lp && lp.step === st ? rec(e.src, e.title, trimRes(e.raw) + (e2 ? '\n\n' + trimRes(e2.raw) : '')) : ''}</div></li>` : `<li class="cur"><span class="sn">•</span><div><b>Check it worked</b><div class="wbtn"><button type="button" class="btn" data-a="tk:ok:${id}">${esc(C.btn)}</button></div></div></li>`);
    }
    if (st === 'note') out.push(t.closed ? `<li class="done"><span class="sn">✓</span><div><b>Closed with a note</b><p>Closed at ${hhmm(t.at)}.</p></div></li>` : choiceStep(s, id, st, 'Close it with a note', T.notes, null));
  }
  return `<div class="tk"><div class="tkh"><b>${ref(id)}</b><span>${esc(K.title)}</span>${t.p ? `<span class="pri">${PRI[id]}</span>` : ''}${t.closed ? '<span class="pri cl">Closed</span>' : ''}</div>
    <p class="meta">${esc(T.from)} · ${esc(T.via)} · ${hhmm(K.at)}</p><blockquote>${esc(T.text)}</blockquote><ol class="tsteps">${out.join('')}</ol></div>`;
}
function lookRec(s, id, l){
  if (l.id === 'cfg') return rec('At the printer', 'FL2-Mono configuration page', CFG(s.shift.tk[id].cfgAt || s.t));
  if (l.raw) return rec(l.tool, l.label, l.raw);
  const e = tw(id).ev[l.ev]; return rec(e.src, e.title, e.raw);
}
/* when nothing's happening, the next thing that will */
function nextEvent(s){
  const ev = TKIDS.filter(id => !arrived(s, id)).map(id => TK[id].at);
  for (const k of Object.keys(FU_AT)) if (!s.fu[k] && fuDue(s, k) && FU_AT[k] > s.t) ev.push(FU_AT[k]);
  return ev.length ? Math.min(...ev) : 0;
}
/* ---------- what you do on shift ---------- */
let prnPage = false;
function shiftAction(a){
  const p = a.split(':'), s = S;
  if (a === 'shift:start') { if (s.shift || !signedIn(s)) return; return act('shift', 'Started your first shift on the service desk', x => { x.shift = newShift(x); x.t = Math.max(x.t, 8 * 60 + 55); x.shift.start = x.t; x.win = 'phone'; }, false, 0); }
  if (!s.shift && a === 'prn:cfg') { prnPage = true; msg = 'It prints a configuration page.'; return render(); }
  if (!s.shift && a === 'prn:restart') { msg = 'It restarts and comes back to Ready.'; return render(); }
  if (!s.shift) return;
  if (['call', 'tk', 'wait', 'hs'].includes(p[0]) && !(p[0] === 'tk' && p[1] === 'sel') && !(s.on && signedIn(s) && !s.locked)) return;
  if (['call', 'tk'].includes(p[0]) && p[1] !== 'sel' && !netOk(s)) { msg = 'You\u2019re offline: nothing on the network answers. Check the network cable at the back of your desk.'; return render(); }
  if (p[0] === 'call') {
    const id = p[2], K = TK[id]; if (!K || K.via !== 'call' || !arrived(s, id) || s.shift.calls[id] === 'answered') return;
    const name = id === 'ceo' ? 'the caller' : K.first;
    if (!hsOk(s)) return act('call:' + id, `Missed ${id === 'ceo' ? 'a' : K.first + '\u2019s'} call: there\u2019s no headset plugged in`, x => { x.shift.calls[id] = 'missed'; fuAdd(x, 'missed'); x.fu.missed.done = false; }, true, 1);
    if (!s.hs) return act('call:' + id, `Answered, but ${name} couldn\u2019t hear you: the Phone app was using the ${s.dev === 'laptop' ? 'laptop\u2019s' : 'monitor\u2019s'} speakers, not your headset`, x => { x.shift.calls[id] = 'missed'; fuAdd(x, 'missed'); x.fu.missed.done = false; }, true, 1);
    return act('call:' + id, p[1] === 'back' ? `Rang ${K.first} back: logged it as ${ref(id)}` : `Answered ${id === 'ceo' ? 'a call from an unknown number' : K.first + '\u2019s call'}: logged it as ${ref(id)}`, x => { x.shift.calls[id] = 'answered'; x.shift.sel = id; x.win = 'desk'; }, false, 2);
  }
  if (a === 'hs:select') { if (!hsOk(s)) { msg = 'Plug the headset in first.'; return render(); } return act('hs', 'Switched the Phone app to your headset', x => { x.hs = true; }); }
  if (p[0] === 'tk' && p[1] === 'sel') { if (!TKIDS.includes(p[2])) return; s.shift.sel = p[2]; lastPick = null; recOpen = null; save(); return render(); }
  if (p[0] === 'tk') {
    const step = p[1], id = p[2], K = TK[id]; if (!K) return;
    const T = tw(id), t = s.shift.tk[id], R = ref(id), now = stepNow(s, id);
    if (!inQueue(s, id) || t.closed) return;
    if (['verify', 'triage', 'cause', 'note'].includes(step)) {
      const L = step === 'cause' ? K.causes : step === 'verify' ? T.verify : step === 'triage' ? T.triage : T.notes, i = +p[3], o = L[i];
      if (!o || (now !== step && !(step === 'note' && now === 'confirm'))) return;
      if (step === 'note' && now === 'confirm') { lastPick = null; return act('tk:early:' + id, `${R}: tried to close it before checking it worked. Ring them first`, () => {}, true, 1); }
      lastPick = {id, step, i, ok:!!o.ok};
      const what = {verify:'checked who it was', triage:id === 'ceo' ? 'escalated it to Security' : `set the priority to ${PRI[id]}`, cause:'found the cause', note:'closed it with a good note'}[step];
      if (!o.ok) return act(`tk:${step}:${id}`, `${R}: wrong call (\u201c${o.t.length > 56 ? o.t.slice(0, 54) + '\u2026' : o.t}\u201d)`, () => {}, true, 2);
      return act(`tk:${step}:${id}`, `${R}: ${what}`, x => { const y = x.shift.tk[id]; if (step === 'verify') y.v = true; if (step === 'triage') y.p = true; if (step === 'cause') y.c = true; if (step === 'note') { y.closed = true; y.at = x.t + 3; } }, false, 3);
    }
    if (step === 'look') {
      const l = K.looks.find(x => x.id === p[3]); if (!l || !K.steps.slice(0, K.steps.indexOf('look')).every(x => (x === 'verify' ? t.v : x === 'triage' ? t.p : true))) return;
      recOpen = {id, look:l.id};
      if (t.seen.includes(l.id)) return render();
      if (l.walk) { msg = 'That\u2019s at the printer. Walk over and print its configuration page.'; render(); return go('printer'); }
      if (l.admin && !s.roles) { msg = 'You don\u2019t have any admin rights yet. Answer Kim\u2019s question about your admin roles in Messages first.'; return render(); }
      const e = l.ev ? T.ev[l.ev] : null;
      return act(`tk:look:${id}`, `${R}: looked at ${l.label.charAt(0).toLowerCase() + l.label.slice(1)}${l.admin && s.roles === 'adm' ? ` (signed in as ${ME.adm})` : ''}`, x => { x.shift.tk[id].seen.push(l.id); if (e && e.t) x.t = Math.max(x.t, e.t); }, false, 2);
    }
    if (step === 'fix') {
      const f = T.fixes.find(x => x.id === p[3]); if (!f || now !== 'fix' || t.needs) return;
      lastPick = {id, step:'fix', ok:f.kind === 'fix'};
      if (f.kind === 'herring') return act(`tk:fix:${id}`, `${R}: tried \u201c${f.name}\u201d. It didn\u2019t fix it`, x => { const y = x.shift.tk[id]; if (!y.tried.includes(f.id)) y.tried.push(f.id); }, true, 6);
      if (id === 'printer') { lastPick = null; return act(`tk:fix:${id}`, `${R}: cleared the stale lease and reserved 10.20.10.40 for the printer in DHCP`, x => { const y = x.shift.tk[id]; y.tried.push(f.id); y.needs = true; }, false, 4); }
      return act(`tk:fix:${id}`, `${R}: ${f.name.charAt(0).toLowerCase() + f.name.slice(1)}`, x => { const y = x.shift.tk[id]; y.tried.push(f.id); y.fixed = true; const e = T.ev['x_' + f.id]; if (e && e.t) x.t = Math.max(x.t, e.t); }, false, 5);
    }
    if (step === 'ok') { if (now !== 'confirm') return; lastPick = {id, step:'confirm', ok:true}; const e = T.ev[K.confirm.ev]; return act(`tk:ok:${id}`, `${R}: checked with ${K.first} that it worked`, x => { x.shift.tk[id].ok = true; if (e && e.t) x.t = Math.max(x.t, e.t); }, false, 3); }
    return;
  }
  if (a === 'wait') { const n = nextEvent(s); if (!n || n <= s.t) return; return act('wait', n > 12 * 60 && s.t < 12 * 60 ? `Had lunch. Back at your desk for ${hhmm(n)}` : `Waited until ${hhmm(n)}`, x => { x.t = n; }, false, 0); }
  if (a === 'prn:cfg') {
    const id = 'printer', open = inQueue(s, id) && !s.shift.tk[id].closed && s.shift.tk[id].p;
    prnPage = true;
    if (!open || s.shift.tk[id].seen.includes('cfg')) { msg = 'It prints a configuration page.'; return render(); }
    recOpen = {id, look:'cfg'};
    return act('tk:look:printer', `${ref(id)}: printed the printer\u2019s configuration page`, x => { x.shift.tk[id].seen.push('cfg'); x.shift.tk[id].cfgAt = x.t; }, false, 2);
  }
  if (a === 'prn:restart') {
    const t = s.shift.tk.printer;
    if (!t.needs) { msg = 'It restarts and comes back on 10.20.10.163 again. Nothing changes.'; return render(); }
    lastPick = {id:'printer', step:'fix', ok:true};
    return act('tk:fix:printer', `${ref('printer')}: restarted the printer. It came back on 10.20.10.40`, x => { const y = x.shift.tk.printer; y.needs = false; y.fixed = true; x.t = Math.max(x.t, tw('printer').ev.f5.t); }, false, 4);
  }
  if (p[0] === 'fu') {
    const id = p[1], f = s.fu[id]; if (!f || f.done || typeof f !== 'object') return;
    if (id === 'risky') return p[2] === 'ignore' ? act('fu:risky', 'Ignored a warning about an unusual sign-in (\u201cprobably me\u201d)', () => {}, true, 1) : act('fu:risky', 'Reported the sign-in, changed your password and set up the Authenticator app', x => { x.fu.risky.done = true; x.mfa = 'app'; x.pwd = 'words'; x.fu.stickyFixed = true; }, false, 6);
    if (id === 'push') return p[2] === 'approve' ? act('fu:push', 'Approved a sign-in you didn\u2019t start. Someone else is now in your account', x => { x.fu.pushApproved = true; }, true, 1) : act('fu:push', 'Denied the sign-in, told Kim and changed your password', x => { x.fu.push.done = true; x.pwd = 'words'; delete x.fu.pushApproved; }, false, 5);
    if (id === 'kimsticky') return act('fu:kimsticky', 'Changed your password to three random words and shredded the sticky note', x => { x.fu.kimsticky.done = true; x.pwd = 'words'; x.fu.stickyFixed = true; }, false, 4);
    if (id === 'disk') return act('fu:disk', s.kfm ? 'Signed in on the replacement. OneDrive put your files straight back' : 'Signed in on the replacement. Your notes from this morning were only on the old one, so they\u2019re gone', x => { x.fu.disk.done = true; if (!x.kfm) x.fu.diskLost = true; }, !s.kfm, 15);
  }
}
/* ---------- the printer, close up ---------- */
function printerView(s){
  const t = s.shift && s.shift.tk.printer, need = !!(t && t.needs), open = !!(s.shift && inQueue(s, 'printer') && !t.closed);
  const ip = t && t.fixed ? '10.20.10.40' : '10.20.10.163';
  const V = cam(176, 296, .18, .42, .74), {C, top, front, side, box, T, line} = V, B = {t:'#f3f5f9', f:'#dfe4ec', r:'#bcc5d2', s:'#96a2b5'}, dot = (p, r, f, x = '') => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r}" fill="${f}" ${x}/>`;
  const pr = 'font-weight="700" text-anchor="middle" class="mono"', busy = need || open;
  let o = `<rect width="800" height="420" fill="url(#cWall)"/>`;
  // the wall: panel joints, skirting, sockets, a poster and the printer's sign
  for (const x of [-60, 150, 360, 570]) o += line([x, 0, 0], [x, 0, 420], 'stroke="light-dark(#b8c3d2,#0b1328)" stroke-opacity=".6" stroke-width="1.4"');
  o += top(-300, 0, 1400, 400, 0, 'light-dark(#aeb8c7,#19223a)');
  for (const y of [60, 130, 200, 270]) o += line([-300, y, 0], [1100, y, 0], 'stroke="light-dark(#98a4b6,#26314f)" stroke-width="1"');
  for (let x = -260; x < 1000; x += 110) o += line([x, 0, 0], [x, 330, 0], 'stroke="light-dark(#98a4b6,#26314f)" stroke-width="1"');
  o += front(-300, 0, 1400, 0, 18, 'light-dark(#f1f4f8,#2b3654)') + line([-300, 0, 18], [1100, 0, 18], 'stroke="light-dark(#b8c3d2,#40507a)" stroke-width="1.4"');
  // the printer's name, on the wall where people look for it
  o += front(92, .1, 196, 330, 54, '#f7f9fc', 'stroke="#96a2b5" stroke-width="1.4"') + front(92, .2, 196, 372, 12, '#2f66cf') + T(190, .3, 375, 'FLOOR 2 PRINTER', `font-size="8" fill="#fff" ${pr}`) + T(190, .3, 347, 'FL2-Mono', `font-size="19" fill="#1b2235" ${pr}`) + T(190, .3, 335, 'A4 + A3 · black and white', 'font-size="8" fill="#56617a" text-anchor="middle" class="mono"');
  // think before you print
  o += front(462, .1, 92, 258, 122, '#1f7a55', 'stroke="#145239" stroke-width="1.4"') + T(508, .2, 358, 'DO YOU', `font-size="10" fill="#d5f5e6" ${pr}`) + T(508, .2, 344, 'REALLY', `font-size="13" fill="#fff" ${pr}`) + T(508, .2, 330, 'NEED IT', `font-size="10" fill="#d5f5e6" ${pr}`) + T(508, .2, 317, 'ON PAPER?', `font-size="10" fill="#d5f5e6" ${pr}`);
  { const l = C(508, .2, 286); o += `<path d="M${l[0] - 13} ${l[1] + 12}q-6 -24 26 -28q4 30 -20 30M${l[0] - 14} ${l[1] + 17}q6 -18 20 -26" fill="#7fe0b2" stroke="#145239" stroke-width="1.6" stroke-linecap="round"/>`; }
  // wall sockets: mains and the network port, both in use
  o += front(470, .1, 44, 62, 28, '#f4f6fa', 'stroke="#96a2b5"') + front(524, .1, 32, 62, 28, '#f4f6fa', 'stroke="#96a2b5"') + T(540, .2, 52, 'B07', 'font-size="8" font-weight="700" fill="light-dark(#3a4560,#c6d1e5)" text-anchor="middle" class="mono"') + front(533, .2, 14, 70, 11, '#0b0f18') + dot(C(530, .2, 86), 1.8, '#43d69a') + dot(C(550, .2, 86), 1.8, '#ffb547', 'class="blink" style="--bd:.7s"');
  { const a = C(492, .2, 74), b = C(540, .2, 74); o += tube(`M${a[0]} ${a[1]}C${a[0]} ${a[1] + 46} ${a[0] - 20} ${a[1] + 50} ${a[0] - 74} ${a[1] + 40}`, '#1b2030', 4) + tube(`M${b[0]} ${b[1]}C${b[0]} ${b[1] + 58} ${b[0] - 40} ${b[1] + 62} ${b[0] - 122} ${b[1] + 48}`, '#3a7bf0', 3.4) + `<rect x="${a[0] - 12}" y="${a[1] - 9}" width="24" height="17" rx="3.5" fill="#20263a" stroke="#0b0f18"/><rect x="${b[0] - 5}" y="${b[1] - 6}" width="10" height="13" rx="2" fill="#3a7bf0" stroke="#1d4fae"/>`; }
  // boxes of paper on the left, and the shredding bin on the right
  o += top(-104, 66, 150, 92, .1, 'rgba(0,0,0,.35)', 'filter="url(#cSoft)"');
  const ream = (x, y, z, open) => box(x, y, z, 118, 78, 52, {t:'#d2a468', f:'#bd8d52', r:'#9d7340', s:'rgba(60,35,10,.45)'}) + (open ? top(x + 7, y + 6, 104, 66, z + 52.1, '#7a5428') + box(x + 11, y + 9, z + 38, 96, 60, 15, {t:'#fbfcfe', f:'#e8edf4', r:'#d8dde5'}) : top(x + 50, y, 16, 78, z + 52.1, 'rgba(255,240,205,.45)')) + front(x + 14, y + 78.1, 90, z + 12, 28, '#f4f6fa') + front(x + 14, y + 78.2, 90, z + 32, 8, '#2f66cf') + T(x + 59, y + 78.3, z + 17, 'A4 · 80 gsm', `font-size="9" fill="#1b2235" ${pr}`);
  o += ream(-104, 64, 0) + ream(-98, 68, 52, true);
  o += top(496, 72, 104, 84, .1, 'rgba(0,0,0,.35)', 'filter="url(#cSoft)"') + box(490, 66, 0, 94, 74, 138, {t:'#3d4761', f:'#2f3850', r:'#222a3d', s:'rgba(0,0,0,.4)'}) + box(486, 62, 138, 102, 82, 10, {t:'#56617a', f:'#3d4761', r:'#2a3142', s:'rgba(0,0,0,.4)'});
  o += top(506, 98, 62, 7, 148.1, '#05070c') + front(502, 140.1, 70, 58, 52, '#f4f6fa', 'stroke="#96a2b5" stroke-width=".8"') + T(537, 140.2, 94, 'CONFIDENTIAL', `font-size="8" fill="#d4213a" ${pr}`) + T(537, 140.2, 80, 'shredding only', 'font-size="7" fill="#1b2235" text-anchor="middle" class="mono"') + Array.from({length:9}, (_, i) => front(518 + i * 4.4, 140.2, 2, 62, 9 + (i * 5) % 6, '#7d889c')).join('');
  { const k = C(537, 144.2, 143); o += dot(k, 3.4, '#c3cbd8', 'stroke="#141926"') + `<path d="M${k[0]} ${k[1] - 1.6}v3.2" stroke="#141926" stroke-width="1.2"/>`; }
  // the printer: castors, then the paper drawers
  o += top(112, 58, 318, 134, .1, 'rgba(0,0,0,.5)', 'filter="url(#cSoft)"');
  for (const [x, y] of [[126, 160], [388, 160]]) { const c = C(x + 8, y, 7); o += `<ellipse cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" rx="9" ry="8" fill="#0f131d"/><circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="3" fill="#7a86a0"/>`; }
  o += box(108, 44, 14, 304, 120, 128, {t:'#cfd6e0', f:'#c5cdd9', r:'#a3aebd', s:'#7f8b9f'});
  [['1', 'A4', 100, .8], ['2', 'A4', 59, .45], ['3', 'A3', 18, 1]].forEach(([n, size, z, lvl]) => {
    o += front(114, 164.1, 292, z, 37, 'url(#pDrawer)', 'stroke="#8a96aa" stroke-width="1.1"') + front(114, 164.15, 292, z + 35.6, 1.4, 'rgba(255,255,255,.75)');
    o += front(208, 164.2, 104, z + 19, 11, '#5b6680') + front(208, 164.25, 104, z + 27, 3, '#2a3142') + front(208, 164.25, 104, z + 18, 1.4, 'rgba(255,255,255,.6)');
    o += T(132, 164.2, z + 12, n, `font-size="14" fill="#56617a" ${pr}`) + front(146, 164.2, 26, z + 11, 15, '#2f66cf') + T(159, 164.3, z + 15, size, `font-size="9.5" fill="#fff" ${pr}`);
    o += front(376, 164.2, 9, z + 7, 23, '#1b2030') + front(377.6, 164.25, 5.8, z + 8.4, 20 * lvl, lvl < .5 ? '#ffb547' : '#43d69a') + T(394, 164.2, z + 9, 'E', 'font-size="6.5" fill="#56617a" class="mono" text-anchor="middle"') + T(394, 164.2, z + 24, 'F', 'font-size="6.5" fill="#56617a" class="mono" text-anchor="middle"');
  });
  // the engine: a dark front door, the toner hatch, side vents and the hand-feed tray
  o += box(100, 40, 142, 320, 126, 62, B) + side(420, 40, 126, 142, 62, 'rgba(0,0,0,.03)');
  for (let i = 0; i < 7; i++) o += V.poly([C(420.1, 66 + i * 10, 192), C(420.1, 71 + i * 10, 192), C(420.1, 71 + i * 10, 160), C(420.1, 66 + i * 10, 160)], '#7f8b9f');
  o += front(106, 166.1, 214, 146, 54, '#e9edf3', 'stroke="#aab5c6" stroke-width="1.1"') + front(186, 166.2, 54, 190, 5, '#8a96aa') + front(326, 166.1, 88, 146, 54, '#d3dae4', 'stroke="#aab5c6" stroke-width="1.1"');
  o += T(370, 166.2, 184, 'TONER', `font-size="8" fill="#56617a" ${pr}`) + front(338, 166.2, 64, 170, 8, '#1b2030') + front(339.5, 166.25, 42, 171.5, 5, '#c6d1e5') + T(370, 166.2, 157, 'black · 66%', 'font-size="7.5" fill="#56617a" text-anchor="middle" class="mono"');
  o += front(116, 166.2, 150, 158, 17, '#f8fafd', 'stroke="#aab5c6" stroke-width=".8"') + T(191, 166.3, 163, 'FL2-MONO · PRN-FL2-01', `font-size="10" fill="#1b2235" ${pr}`);
  o += front(276, 166.2, 36, 151, 24, '#ffe08a') + ['Jam?', 'Open', 'here'].map((x, i) => T(294, 166.3, 168 - i * 7.4, x, `font-size="${i ? 6.4 : 7}" fill="#5c4708" ${pr}`)).join('');
  // the output bay between the engine and the scanner: dark inside, with paper waiting in it
  o += box(100, 40, 204, 320, 126, 1, {t:'#aab5c6', f:'#96a2b5', r:'#7f8b9f'}) + front(118, 60, 284, 205, 50, '#0c111c') + side(402, 60, 104, 205, 50, '#1b2233') + box(100, 40, 205, 18, 126, 50, B);
  o += top(118, 60, 284, 106, 205.1, '#39435a') + top(150, 74, 214, 84, 205.4, '#465270');
  if (!prnPage) o += box(196, 84, 205.5, 128, 62, 3, {t:'#eef2f8', f:'#c9d1dd', r:'#b9c2d0'}) + [0, 1, 2, 3].map(i => top(208, 94 + i * 10, [92, 80, 98, 60][i], 2.4, 208.7, '#a3aebd')).join('');
  else o += box(188, 80, 205.5, 146, 82, 4, {t:'#ffffff', f:'#d8dde5', r:'#c9d1dd', s:'#96a2b5'}) + T(256, 150, 209.7, 'CONFIGURATION PAGE', `font-size="9" fill="#1b2235" ${pr}`) + [0, 1, 2, 3].map(i => top(204, 106 + i * 9, [104, 86, 112, 70][i], 2.6, 209.7, '#8a96aa')).join('');
  o += front(118, 60.1, 284, 250, 4, busy || prnPage ? '#6aa6ff' : '#2b3a5e') + box(402, 40, 205, 18, 126, 50, B);
  // the scanner, and the document feeder on top with a few pages in it
  o += box(94, 36, 255, 332, 134, 26, B) + front(98, 170.1, 324, 257, 1.6, 'rgba(255,255,255,.8)') + front(94, 170.1, 332, 277, 4, '#7f8b9f');
  o += box(104, 40, 281, 312, 118, 14, {t:'#e6eaf1', f:'#cfd6e0', r:'#a9b4c4', s:'#96a2b5'}) + front(230, 158.1, 60, 282, 5, '#7f8b9f') + box(104, 46, 295, 104, 104, 24, {t:'#f3f5f9', f:'#dfe4ec', r:'#aeb8c7', s:'#96a2b5'}) + line([118, 60, 319.2], [194, 60, 319.2], 'stroke="#96a2b5" stroke-width="1.2"') + front(116, 150.1, 80, 301, 9, '#c5cdd9') + T(156, 150.2, 303, 'FEEDER', `font-size="7" fill="#56617a" ${pr}`);
  o += V.poly([C(208, 56, 300), C(384, 56, 322), C(384, 140, 322), C(208, 140, 300)], '#d3dae4', 'stroke="#96a2b5"') + V.poly([C(208, 140, 300), C(384, 140, 322), C(384, 140, 317), C(208, 140, 295)], '#aab5c6');
  o += V.poly([C(208, 70, 303), C(352, 70, 321), C(352, 126, 321), C(208, 126, 303)], '#fdfeff', 'stroke="#c3cbd8"') + V.poly([C(208, 126, 303), C(352, 126, 321), C(352, 126, 318), C(208, 126, 300)], '#d8dde5') + [0, 1, 2].map(i => line([232, 82 + i * 12, 306.4], [330 - i * 18, 82 + i * 12, 318.6 - i * 2.2], 'stroke="#aab5c6" stroke-width="1.6"')).join('');
  for (const y of [64, 132]) o += line([240, y, 308], [330, y, 319], 'stroke="#56617a" stroke-width="4" stroke-linecap="round"');
  // the control panel, on its own arm at the front: screen, app tiles, keypad, power button and lights
  const at = (u, v) => [360 + u * 1.0 - v * .06 + 98, 118 + v]; // a flat panel facing you
  const R = (u, v, w, h, f, x = '') => { const [a, b] = at(u, v); return `<rect x="${a.toFixed(1)}" y="${b.toFixed(1)}" width="${w}" height="${h}" fill="${f}" ${x}/>`; };
  const X = (u, v, t, x) => { const [a, b] = at(u, v); return `<text x="${a.toFixed(1)}" y="${b.toFixed(1)}" ${x}>${t}</text>`; };
  o += `<path d="M${at(20, 74)[0]} ${at(20, 74)[1]}h50l-8 22h-34z" fill="#39435a" stroke="#141926"/>` + R(4, 5, 186, 82, 'rgba(0,0,0,.4)', 'rx="10" filter="url(#cSoft2)"') + R(0, 0, 186, 80, '#2a3142', 'rx="9" stroke="#0f131d" stroke-width="1.5"') + R(2, 1.5, 182, 2, 'rgba(255,255,255,.18)', 'rx="1"');
  o += R(9, 9, 122, 62, '#0b1a36', 'rx="4" stroke="#05070c" stroke-width="1.5"') + R(11, 11, 118, 15, '#2f66cf', 'rx="2"') + X(16, 22, 'Ready', 'font-size="11" font-weight="700" fill="#fff" class="mono"') + X(125, 21.6, hhmm(s.t), 'font-size="8.5" fill="#dbe7ff" text-anchor="end" class="mono"');
  o += [['Copy', '#3f8fe8', 'M-5 -5h7v8h-7zM-2 -2h7v8h-7z'], ['Scan', '#2f9e6b', 'M-6 -4h12v7h-12zM-6 0h12'], ['Print', '#8b5cf6', 'M-6 -2h12v6h-12zM-3 -6h6v4h-6z']].map(([t, c, d], i) => R(14 + i * 38, 29, 35, 25, c, 'rx="3"') + `<path transform="translate(${at(31.5 + i * 38, 38)})" d="${d}" fill="none" stroke="#fff" stroke-width="1.3"/>` + X(31.5 + i * 38, 51.5, t, 'font-size="7" font-weight="700" fill="#fff" text-anchor="middle"')).join('');
  o += X(16, 66.5, `IP ${ip}`, 'font-size="10" font-weight="700" fill="#cfe0ff" class="mono"');
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) o += R(139 + c * 9.4, 27 + r * 9, 7.4, 6.6, '#56617a', 'rx="1.6"') + X(142.7 + c * 9.4, 32.2 + r * 9, '123456789*0#'[r * 3 + c], 'font-size="5.2" font-weight="700" fill="#fff" text-anchor="middle" class="mono"');
  { const pw = at(152, 16), g = at(175, 34), am = at(175, 52); o += dot(pw, 6.5, '#1b2030', 'stroke="#7a86a0"') + `<path d="M${pw[0]} ${pw[1] - 4}v4M${pw[0] - 2.6} ${pw[1] - 2.2}a3.6 3.6 0 1 0 5.2 0" fill="none" stroke="#6ee7a8" stroke-width="1.3"/>` + glowDot(g, true, '#43d69a', 3) + glowDot(am, false, '#ffb547', 3) + X(175, 45, 'ON', 'font-size="5.4" fill="#aab5c6" text-anchor="middle" class="mono"') + X(175, 63, 'ERR', 'font-size="5.4" fill="#aab5c6" text-anchor="middle" class="mono"') + R(160, 70, 12, 4, '#05070c', 'rx="1" stroke="#7a86a0" stroke-width=".7"'); }
  o += `<rect width="800" height="420" fill="url(#cLight)" pointer-events="none"/><rect width="800" height="420" fill="url(#cVig)" pointer-events="none"/><defs><linearGradient id="pDrawer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9edf3"/><stop offset="1" stop-color="#cdd5e0"/></linearGradient></defs>`;
  const svg = `<svg class="cz" viewBox="0 0 800 420" role="img" aria-label="The Floor 2 printer, FL2-Mono. Its screen says Ready, IP address ${ip}.">${cdefs}${o}</svg>`;
  const page = prnPage ? rec('FL2-Mono', 'Configuration page', CFG(t && t.cfgAt || s.t)) : '';
  return `${svg}<div class="cpad ctl"><p style="margin:0 0 10px">${open ? (need ? 'The reservation\u2019s in. Restart the printer so it asks DHCP for an address again.' : 'Chris says it\u2019s on, it has paper and the screen looks normal. She\u2019s right: it says Ready.') : 'FL2-Mono, the printer everyone on Floor 2 uses.'}</p><div class="btnrow" style="margin-top:0"><button class="btn" type="button" data-a="prn:cfg">Print a configuration page</button><button class="btn${need ? ' primary' : ''}" type="button" data-a="prn:restart">Restart the printer</button></div>${page}</div>`;
}
/* ---------- the walk-up spot, close up ---------- */
function walkupView(s){
  const w = whoWaiting(s), V = cam(60, 290, .2, .5, .82), {C, top, front, box, T, line} = V, pr = 'font-weight="700" text-anchor="middle"';
  let o = `<rect width="800" height="360" fill="url(#cWall)"/>`;
  for (const x of [-60, 150, 420, 720]) o += line([x, 0, 0], [x, 0, 380], 'stroke="light-dark(#b8c3d2,#0b1328)" stroke-opacity=".6" stroke-width="1.4"');
  o += top(-300, 0, 1500, 300, 0, 'light-dark(#aeb8c7,#19223a)');
  for (const y of [45, 100]) o += line([-300, y, 0], [1200, y, 0], 'stroke="light-dark(#98a4b6,#26314f)" stroke-width="1"');
  for (let x = -260; x < 1100; x += 110) o += line([x, 0, 0], [x, 200, 0], 'stroke="light-dark(#98a4b6,#26314f)" stroke-width="1"');
  o += front(-300, 0, 1500, 0, 16, 'light-dark(#f1f4f8,#2b3654)') + line([-300, 0, 16], [1200, 0, 16], 'stroke="light-dark(#b8c3d2,#40507a)" stroke-width="1.4"');
  // the IT HELP sign, hanging from the ceiling on two wires
  for (const x of [72, 208]) o += line([x, .1, 312], [x, .1, 380], 'stroke="light-dark(#7d889c,#7a86a0)" stroke-width="1.6"');
  o += front(56, .1, 168, 228, 86, 'rgba(0,0,0,.3)', 'filter="url(#cSoft2)" transform="translate(4,6)"') + front(56, .1, 168, 228, 86, '#d4213a', 'stroke="#8f1024" stroke-width="1.6"') + front(56, .2, 168, 311, 3, 'rgba(255,255,255,.35)') + T(140, .3, 268, 'IT HELP', `font-size="33" fill="#fff" ${pr}`) + T(140, .3, 246, 'Stuck? Come and ask.', 'font-size="13" fill="#ffe1e6" text-anchor="middle"');
  // a noticeboard between the sign and the door
  o += front(352, .1, 128, 148, 148, '#8a6a3f', 'stroke="#5c4526" stroke-width="1.4"') + front(359, .2, 114, 155, 134, '#c79a5c');
  o += front(366, .3, 46, 226, 56, '#f7f9fc') + front(366, .4, 46, 270, 12, '#2f66cf') + T(389, .5, 273, 'LOCK IT', `font-size="8" fill="#fff" ${pr}`) + T(389, .5, 252, 'Win + L', `font-size="9" fill="#1b2235" class="mono" ${pr}`) + T(389, .5, 238, 'or it\u2019s cakes', 'font-size="6.6" fill="#56617a" text-anchor="middle"');
  o += front(420, .3, 46, 236, 46, '#ffe08a') + ['Lost', 'property:', '1 x mouse'].map((x, i) => T(443, .5, 268 - i * 11, x, `font-size="8" fill="#5c4708" ${pr}`)).join('');
  o += front(368, .3, 98, 163, 54, '#f7f9fc') + front(368, .4, 98, 204, 13, '#1f7a55') + T(417, .5, 207, 'SERVICE DESK', `font-size="8.4" fill="#fff" ${pr}`) + T(417, .5, 190, 'Opens 08:55', `font-size="9.5" fill="#1b2235" class="mono" ${pr}`) + T(417, .5, 173, 'Log a ticket first', 'font-size="8" fill="#56617a" text-anchor="middle"');
  for (const [x, z, c] of [[389, 284, '#d4213a'], [443, 284, '#2f66cf'], [417, 219, '#ffb547']]) { const p = C(x, .5, z); o += `<circle cx="${(p[0] + 1.4).toFixed(1)}" cy="${(p[1] + 2).toFixed(1)}" r="3.2" fill="#000" opacity=".3"/><circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.2" fill="${c}"/>`; }
  // the door: frame, glass, handle, kick plate, closer and the badge reader, with the exit sign above
  o += front(532, .1, 168, 0, 284, '#56617a', 'stroke="#2a3142" stroke-width="1.4"') + front(542, .2, 148, 0, 274, 'light-dark(#c3a77b,#5b4a34)') + front(550, .3, 132, 34, 234, 'none', 'stroke="#000" stroke-opacity=".14" stroke-width="1.4"');
  o += front(592, .4, 50, 138, 110, '#2a3142') + front(596, .5, 42, 142, 102, 'light-dark(#c7d8ee,#4f6a90)') + V.poly([C(596, .6, 200), C(620, .6, 244), C(632, .6, 244), C(596, .6, 178)], 'rgba(255,255,255,.28)') + V.poly([C(604, .6, 142), C(638, .6, 204), C(638, .6, 190), C(612, .6, 142)], 'rgba(255,255,255,.16)');
  o += front(546, .4, 140, 5, 26, 'url(#cSteelT)', 'stroke="#7d889c" stroke-width=".8"') + front(552, .4, 9, 104, 40, '#c3cbd8', 'stroke="#56617a" stroke-width=".8"') + front(552, .6, 28, 122, 7, '#e6ebf2', 'stroke="#56617a" stroke-width=".8"') + front(560, .5, 44, 262, 9, '#7d889c', 'stroke="#2a3142" stroke-width=".8"') + [60, 220].map(z => front(686, .5, 7, z, 24, '#c3cbd8', 'stroke="#56617a" stroke-width=".7"')).join('');
  o += front(502, .1, 20, 116, 38, '#1b2030', 'stroke="#56617a" stroke-width="1"') + glowDot(C(512, .3, 146), true, '#ff5a6e', 2.6) + `<path d="M${C(512, .3, 130)[0] - 4} ${C(512, .3, 130)[1] + 3}a6 6 0 0 1 8 0M${C(512, .3, 130)[0] - 6} ${C(512, .3, 130)[1]}a9 9 0 0 1 12 0" fill="none" stroke="#c6d1e5" stroke-width="1.3"/>`;
  o += front(570, .1, 92, 294, 28, '#0f7a45', 'stroke="#0a5230" stroke-width="1.2" style="filter:drop-shadow(0 0 8px rgba(67,214,154,.45))"') + T(616, .2, 301, 'EXIT', `font-size="17" fill="#fff" ${pr}`);
  o += top(536, 12, 160, 62, .1, 'light-dark(#6d7789,#2a3142)', 'stroke="#1b2030"') + Array.from({length:9}, (_, i) => line([540, 17 + i * 6.4, .2], [692, 17 + i * 6.4, .2], 'stroke="#000" stroke-opacity=".2" stroke-width="1.6"')).join('');
  // the counter: a bell, a sign, the loan box and a tray of leads
  o += top(18, 26, 222, 60, .1, 'rgba(0,0,0,.42)', 'filter="url(#cSoft)"') + box(16, 24, 0, 206, 52, 104, {t:'#d8b37a', f:'light-dark(#e4e9f1,#39435a)', r:'light-dark(#b9c3d1,#262d3f)', s:'rgba(0,0,0,.35)'}) + box(8, 18, 104, 222, 64, 8, {t:'url(#cWood)', f:'#a9804a', r:'#8a6536', s:'rgba(60,35,10,.4)'});
  o += [84, 152].map(x => line([x, 76.2, 4], [x, 76.2, 102], 'stroke="#000" stroke-opacity=".2" stroke-width="1.4"')).join('') + front(16, 76.2, 206, 0, 8, '#1b2030') + front(93, 76.3, 50, 40, 34, '#d4213a') + T(118, 76.4, 51, 'IT', `font-size="21" fill="#fff" ${pr}`);
  o += box(20, 28, 112, 74, 34, 34, {t:'#5b93f2', f:'#2f66cf', r:'#1f4fa8', s:'rgba(0,0,0,.35)'}) + top(26, 32, 62, 26, 146.1, '#14306b') + [0, 1, 2, 3].map(i => `<path d="M${(C(34 + i * 14, 40, 146)[0]).toFixed(1)} ${(C(34 + i * 14, 40, 146)[1]).toFixed(1)}q6 -${12 + i % 2 * 5} 12 1" fill="none" stroke="${['#dbe2ec', '#1b2030', '#ffb547', '#dbe2ec'][i]}" stroke-width="3.4" stroke-linecap="round"/>`).join('') + front(28, 62.1, 58, 119, 16, '#f4f6fa') + T(57, 62.2, 123, 'LEADS', `font-size="10" fill="#1b2235" class="mono" ${pr}`);
  { const b = C(128, 52, 112); o += `<ellipse cx="${b[0].toFixed(1)}" cy="${b[1].toFixed(1)}" rx="15" ry="5" fill="#1b2030"/><path d="M${(b[0] - 12).toFixed(1)} ${(b[1] - 2).toFixed(1)}a12 11 0 0 1 24 0z" fill="#e6c15a" stroke="#8a6a1e" stroke-width="1"/><path d="M${(b[0] - 7).toFixed(1)} ${(b[1] - 6).toFixed(1)}a8 7 0 0 1 6 -5" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" fill="none"/><rect x="${(b[0] - 1.5).toFixed(1)}" y="${(b[1] - 17).toFixed(1)}" width="3" height="5" fill="#8a6a1e"/>`; }
  o += V.poly([C(158, 46, 112), C(214, 46, 112), C(214, 40, 146), C(158, 40, 146)], '#f7f9fc', 'stroke="#96a2b5" stroke-width="1"') + T(186, 43, 132, 'Ring for', `font-size="8.5" fill="#1b2235" ${pr}`) + T(186, 44, 121, 'attention', `font-size="8.5" fill="#1b2235" ${pr}`);
  // a chair for the wait
  o += top(252, 44, 66, 44, .1, 'rgba(0,0,0,.35)', 'filter="url(#cSoft2)"') + [[254, 42], [304, 42], [254, 78], [304, 78]].map(([x, y]) => line([x, y, 0], [x, y, 44], 'stroke="#7a86a0" stroke-width="3.4" stroke-linecap="round"')).join('') + box(250, 36, 44, 58, 6, 60, {t:'#5b93f2', f:'#2f66cf', r:'#1f4fa8', s:'rgba(0,0,0,.3)'}) + box(250, 40, 42, 58, 42, 7, {t:'#5b93f2', f:'#2558b8', r:'#1f4fa8', s:'rgba(0,0,0,.3)'}) + front(256, 42.2, 46, 62, 1.4, 'rgba(255,255,255,.2)');
  if (w) o += `<g transform="translate(408,346) scale(3.15)">${standing(0, 0, Object.assign({}, w.look, w.fu === 'disk' ? {hold:'<rect x="-15" y="-38" width="30" height="20" rx="2" fill="#aeb8c8" stroke="#7a8599"/><circle cx="0" cy="-28" r="3.5" fill="#e8f0ff" stroke="#8d98ab"/>'} : {})).replace(/^<g transform="translate\([^)]*\)"/, '<g')}</g>`;
  o += `<rect width="800" height="360" fill="url(#cLight)" pointer-events="none"/><rect width="800" height="360" fill="url(#cVig)" pointer-events="none"/>`;
  const svg = `<svg class="cz" viewBox="0 0 800 360" role="img" aria-label="${w ? 'Kim is waiting at the walk-up spot by the door' : 'The walk-up spot by the door. Nobody is here'}">${cdefs}${o}</svg>`;
  let talk = '<p class="muted" style="margin:0">Nobody\u2019s here. People come by when they need IT in person.</p>';
  if (w && w.fu === 'kimsticky') talk = `<div class="msg"><span class="mw">Kim</span><div class="mb">${ME.first}, there\u2019s a password on a sticky note stuck to your monitor. Anyone walking past can read it, and so can anyone on a video call with you. Change it now, please, and shred the note.</div></div><div class="btnrow"><button class="btn primary" type="button" data-a="fu:kimsticky">Change it to three random words and shred the note</button></div>`;
  if (w && w.fu === 'disk') talk = `<div class="msg"><span class="mw">Kim</span><div class="mb">Bad news: your ${s.dev || 'computer'}\u2019s drive has just died. It happens. Here\u2019s a replacement. It\u2019s registered with Autopilot, so sign in and it\u2019ll set itself up like the first one did.</div></div><div class="btnrow"><button class="btn primary" type="button" data-a="fu:disk">Swap it over and sign in</button></div>`;
  return svg + `<div class="cpad ctl">${talk}</div>`;
}
/* ---------- rules and goals for the shift ---------- */
function shiftIssues(s){
  const out = [], F = s.fu;
  if (F.missed && !F.missed.done) out.push({id:'missed', key:'call', sev:'mistake', title:'Missed a call', why:hsOk(s) ? 'The headset was plugged in, but nobody had tested it, so the Phone app was still using the speakers and the caller couldn\u2019t hear you.' : 'There was no headset plugged in, so you couldn\u2019t take the call.', fix:hsOk(s) ? 'Choose the headset in the Phone app, then ring back.' : 'Plug the headset in at the back of your desk, choose it in the Phone app, then ring back.'});
  if (F.risky && !F.risky.done) out.push({id:'risky', key:'fu:risky', sev:'mistake', title:'Someone tried to sign in as you', why:'You skipped MFA, so your password is the only thing stopping them.', fix:'Open the email from Contoso Security in Mail and act on it.'});
  if (F.push && !F.push.done) out.push({id:'push', key:'fu:push', sev:'mistake', title:F.pushApproved ? 'You let someone into your account' : 'A sign-in request you didn\u2019t start', why:F.pushApproved ? 'Approving a request you didn\u2019t start hands your account to whoever started it. They had your password because you used it on another site, and that site leaked it.' : 'Someone has your password and is trying to get past MFA. They got it because you used the same password on another site, and that site leaked it.', fix:'Deny it, tell Kim and change your password (the pop-up on your desktop).'});
  if (F.diskLost && !s.kfm) out.push({id:'lost', key:'fu:disk', sev:'mistake', title:'Lost your notes when the drive died', why:'They were only on the old computer\u2019s Desktop. With OneDrive backup on, they\u2019d have come straight back.', fix:'Turn on backup in the OneDrive app so it can\u2019t happen again.'});
  if (s.shift) for (const id of TKIDS) { const t = s.shift.tk[id];
    if (!t.fixed && !t.needs && t.tried.length) out.push({id:'still-' + id, key:'tk:fix:' + id, sev:'warn', title:`${ref(id)} is still broken`, why:'The fix you tried didn\u2019t touch the cause.', fix:'Look again at what\u2019s causing it, then try another fix.'});
    if (t.needs) out.push({id:'restart-' + id, key:'tk:fix:' + id, sev:'warn', title:'The printer still needs restarting', why:'The reservation only takes effect when the printer next asks DHCP for an address.', fix:'Walk to the printer and restart it.'}); }
  return out;
}
const shiftGoals = s => [
  {label:'Start your shift', done:!!s.shift},
  {label:'Sort out Tom\u2019s lockouts', done:tkClosed(s, 'lockout')},
  {label:'Get the Floor 2 printer working', done:tkClosed(s, 'printer')},
  {label:'Get Jo her shared mailbox', done:tkClosed(s, 'shared')},
  {label:'Deal with the \u201cCEO\u201d on the phone', done:tkClosed(s, 'ceo')},
  {label:'Deal with everything that comes back to bite', done:!!(s.shift && s.shift.done)}
];
function shiftCard(s){
  if (!s.shift) return `<h2>Your day</h2><p><b class="mono">${hhmm(s.t)}</b> · ${DAY}</p><p class="muted">Set up your computer, then start your shift from Kim\u2019s list in Messages. The desk opens at 08:55.</p>`;
  const r = ringing(s), w = whoWaiting(s);
  const rows = TKIDS.filter(id => inQueue(s, id)).map(id => `<li class="${tkClosed(s, id) ? 'ok' : ''}"><b>${ref(id)}</b><span>${esc(TK[id].title)}</span><i>${tkClosed(s, id) ? 'Closed' : 'Open'}</i></li>`).join('');
  const notes = [r && '<p class="mfail">The phone\u2019s ringing at your desk.</p>', w && `<p class="mfail">${w.name} is waiting at the walk-up spot.</p>`, fuOpen(s).some(k => ['risky', 'push', 'cakes'].includes(k)) && '<p class="mfail">Something needs you on your computer.</p>'].filter(Boolean).join('');
  return `<h2>Your shift</h2><p><b class="mono">${hhmm(s.t)}</b> · ${closedN(s)} of 4 tickets closed</p>${rows ? `<ul class="tq">${rows}</ul>` : ''}${notes}${s.shift.done ? `<div class="done-card"><b>Shift complete</b><p>Four tickets closed and everything that came back dealt with. Get a card to share.</p><div><button class="btn primary" type="button" data-a="finish">Get your finish card</button></div></div>` : ''}`;
}
const shiftChips = s => s.shift ? [`${closedN(s)} tickets closed`, ...(tkClosed(s, 'ceo') ? ['Stopped a vishing call'] : [])] : [];

/* ---------- the rules Help checks ---------- */
function hwIssues(s){
  const out = [], P2 = s.plug;
  if (P2.lan === 'a13') out.push({id:'a13', key:'plug:lan', sev:'mistake', title:'Network cable in a dead port', why:'A13 isn\u2019t connected to anything. In the comms cupboard only A12 is patched through to the network switch for desk 14, so A13 gives no link light and no network.', fix:'Move the blue cable to A12. The label on the floor box lid says which port is yours.'});
  if (P2.host === 'uc') out.push({id:'uc', key:'plug:host', sev:'mistake', title:'Dock on the plain USB-C port', why:'Only the USB-C port with the lightning and screen symbols carries power and video. On the plain one the dock\u2019s USB ports work, but the laptop doesn\u2019t charge and the monitors get nothing.', fix:'Move the dock\u2019s cable to the port with the lightning and screen symbols.'});
  for (const c of ['dpA', 'dpB']) if (P2[c] === 'mdp') out.push({id:'mb-' + c, key:'plug:' + c, sev:'mistake', title:`${CABLES[c].short} plugged into the motherboard`, why:'This computer has a graphics card, so the motherboard\u2019s own video ports are switched off. The cable is in, but no picture comes out of it.', fix:'Move it down to one of the graphics card\u2019s DisplayPorts.'});
  if (s.dev === 'laptop' && P2.host && !P2.brick) out.push({id:'dockpwr', key:'plug:host', sev:'warn', title:'The dock has no power', why:'Without its own power, the dock can\u2019t run the monitors, its USB ports or its network port, and the laptop runs on its battery.', fix:'Plug the dock\u2019s power adapter into a free socket.'});
  return out;
}
function issues(s){
  const out = hwIssues(s);
  if (s.region === 'us' && osAt(s, 'network')) out.push({id:'region', key:'os:region', sev:'bp', title:'Region set to United States', why:'Dates show month first (11/26/2026) and some apps pick US settings, in a UK office.', fix:'Change it in Settings on the desktop, or rewind.'});
  if (s.kbd === 'us' && osAt(s, 'network')) out.push({id:'kbd', key:'os:kbd', sev:'mistake', title:'Keyboard layout doesn\u2019t match the keyboard', why:'The keyboard is UK but the computer thinks it\u2019s US, so some keys type the wrong thing: @ and " swap over, and £ goes missing. You\u2019ll find out when you type your email address.', fix:'Change the layout to UK: on the sign-in screen, or in Settings.'});
  if (s.acct === 'adm' && osAt(s, 'pwd')) out.push({id:'acct', key:'os:acct', sev:'mistake', title:'Set the computer up with your admin account', why:'The account that sets up a computer becomes its main user. Your admin account is only for admin work, never everyday email and browsing, so this computer is now tied to the wrong account.', fix:'Wipe it (Settings, This computer) so it sets itself up again, then sign in with your everyday account. Or rewind to before you signed in.'});
  if (s.pwd === 'sticky' && !s.fu.stickyFixed) out.push({id:'sticky', key:'os:pwd', sev:'mistake', title:'Password on a sticky note', why:'Anyone walking past your desk can read it, and so can anyone who sees your screen on a video call.', fix:'Change it in Settings to three random words, and bin the note.'});
  if (s.pwd === 'reuse') out.push({id:'reuse', key:'os:pwd', sev:'mistake', title:'Work password is the same as your personal email\u2019s', why:'When a website leaks passwords (and they do), attackers try them everywhere else, including work accounts.', fix:'Change it in Settings to three random words, used nowhere else.'});
  if (s.mfa === 'skip' && osAt(s, 'esp')) out.push({id:'mfa', key:'os:mfa', sev:'mistake', title:'Skipped MFA', why:'Right now your password is the only thing protecting your account. If it leaks, someone else can sign in as you.', fix:'Set up the Authenticator app in Settings.'});
  if (s.mfa === 'sms') out.push({id:'sms', key:'os:mfa', sev:'bp', title:'MFA by text message', why:'Much better than nothing, but texts can be intercepted, or stolen by moving your number to another SIM. The app is stronger, and it\u2019s what Contoso uses.', fix:'Switch to the Authenticator app in Settings.'});
  if (s.kfm === false) out.push({id:'kfm', key:'kfm', sev:'bp', title:'Your folders aren\u2019t backed up', why:'Your Desktop, Documents and Pictures live only on this computer. If it dies or gets swapped, they go with it.', fix:'Turn on backup in the OneDrive app.'});
  if (s.roles === 'me') out.push({id:'roles', key:'roles', sev:'bp', title:'Admin roles on your everyday account', why:'That account reads email and browses the web, so it\u2019s the one most likely to get phished. If it does, the attacker gets your admin rights too.', fix:'Ask Kim to move them to your admin account (Settings).'});
  if (s.away && s.fu.cakes && !s.fu.cakes.done) out.push({id:'away', key:'away', sev:'mistake', title:'Left your computer unlocked', why:'Anyone could use it as you: read your email, send messages from your account, or worse. Someone already has. Check your Mail.', fix:'Deal with the email, then lock it every time you get up (Windows key + L).'});
  return out.concat(shiftIssues(s));
}
const hwGoals = s => [
  {label:'Pick a laptop or a desktop', done:!!s.dev},
  {label:'Give it power', done:s.dev === 'laptop' ? charging(s) : pcPower(s)},
  {label:'Get a picture on both monitors', done:monWired(s, 'dpA') && monWired(s, 'dpB')},
  {label:'Plug the network cable into your port', done:netOk(s)},
  {label:'Plug in the keyboard and mouse receiver', done:usbOk(s, 'rx')},
  {label:'Plug in the headset', done:hsOk(s)}
];
const setupGoals = s => [
  {label:'Switch on, and set the region and keyboard to UK', done:osAt(s, 'network') && s.region === 'uk' && s.kbd === 'uk'},
  {label:'Get it on the network', done:osAt(s, 'signin')},
  {label:'Sign in with your everyday account', done:osAt(s, 'pwd') && s.acct === 'me'},
  {label:'Choose a strong password', done:s.pwd === 'words'},
  {label:'Set up MFA with the Authenticator app', done:s.mfa === 'app'},
  {label:'Let it finish setting itself up', done:s.esp >= 100},
  {label:'Set a PIN', done:s.pin},
  {label:'Back up your folders to OneDrive', done:s.kfm === true},
  {label:'Put your admin roles on your admin account', done:s.roles === 'adm'},
  {label:'Test your headset', done:s.hs}
];
const goals = s => hwGoals(s).map(g => Object.assign(g, {part:'desk'})).concat(setupGoals(s).map(g => Object.assign(g, {part:'pc'})), shiftGoals(s).map(g => Object.assign(g, {part:'shift'})));

/* ---------- panel text per place ---------- */
const words = list => `<div class="words">${list.map(([w, d]) => `<div><b>${w}</b>: ${d}</div>`).join('')}</div>`;
function panel(s){
  if (tab === 'desk') return `<h2>Plug it all in</h2>
    <p>${s.dev ? `You\u2019re leaning over the back of desk 14. Pick up a cable\u2019s loose end, then select where it goes. Select a plug to pull it out.` : 'Kim has left you a laptop and a desktop. Pick one below the picture, or skip the setup.'}</p>
    <p class="muted"><b>How you\u2019d spot a problem:</b> a network port\u2019s lights stay off when nothing\u2019s at the other end. Ports with a lightning symbol take power. A desktop\u2019s graphics card ports are lower down than the motherboard\u2019s.</p>
    ${words([['Dock', 'a box that turns one cable from the laptop into power, screens, network and USB'], ['DisplayPort', 'a video cable for monitors, like HDMI'], ['Floor box', 'the sockets in the floor under a desk: power, and data ports wired back to the comms cupboard'], ['Graphics card', 'a separate card that drives the monitors in a desktop']])}
    <details><summary>Technical detail</summary><p>A data port in a floor box is one end of a cable that runs to a patch panel in the comms cupboard. It only works if someone has patched that panel port to a switch port, which is why desks come with a label saying which port is live.</p><p>USB-C is just the plug shape. Whether a port can take power (USB Power Delivery) or carry video (DisplayPort Alt Mode, or Thunderbolt) depends on the port, and laptops mark the ones that can.</p><p>When a desktop has a graphics card, most motherboards switch their own video outputs off.</p></details>`;
  if (tab === 'computer' && s.shift) return `<h2>Your first shift</h2>
    <p>Calls come through the Phone app and tickets through the Service Desk app. For every ticket: check who you\u2019re dealing with, set a priority, look at the evidence, find the cause, fix it, check it worked, then close it with a note the next person could follow.</p>
    <p class="muted"><b>The clock only moves when you do something.</b> Some fixes take a while, and some things come back to bite later in the day.</p>
    ${words([['Priority', 'how urgent a ticket is, from P1 (lots of people stopped) to P4 (one person, with a workaround)'], ['Escalate', 'hand it to a team that can deal with it, with everything you know'], ['Vishing', 'phishing by phone: someone pretends to be somebody they\u2019re not'], ['Root cause', 'the real reason it\u2019s broken, not just the symptom']])}
    <details><summary>Technical detail</summary><p>The tickets are the same four as in Ticketwalk, done hands-on: the lockout (event 4740 on the domain controller names the Wi-Fi server, NPS01), the printer (its DHCP lease ran out while it was off), the shared mailbox (automapping only works for Full Access granted directly to a user, not through a group) and the vishing call (verify by calling back on a number you already hold).</p></details>`;
  if (tab === 'computer') return `<h2>Set up your computer</h2>
    <p>${!s.dev ? 'Pick a computer at your desk first.' : !s.on ? 'Press the power button. It\u2019s brand new, so it starts at set-up.' : signedIn(s) ? 'You\u2019re in. Work through Kim\u2019s list in Messages.' : 'Work through set-up. It\u2019s registered with Contoso, so once you sign in it sets itself up for work.'}</p>
    ${words([['Autopilot', 'how a new computer knows it belongs to Contoso and sets itself up, with no IT person touching it'], ['Intune', 'the service that manages Contoso\u2019s computers: settings, apps, security'], ['MFA', 'a second check when you sign in, like approving it on your phone'], ['PIN (Windows Hello)', 'unlocks this one computer, so your password isn\u2019t typed all day']])}
    <details><summary>Technical detail</summary><p>Contoso is <b>hybrid</b>: people\u2019s accounts live in the on-premises Active Directory and Microsoft Entra Connect copies them up to Entra ID (by default every 30 minutes). The computers are <b>Entra joined</b> and managed by Intune, which is what Microsoft recommends for new devices, rather than joining them to the old domain.</p><p>Contoso uses an MFA registration policy that gives people 14 days to register, which is why set-up offers to skip it. (Microsoft\u2019s security defaults no longer allow skipping.)</p><p>Your new password goes back to AD through password writeback. The admin account is cloud-only on purpose: if the on-premises AD were ever taken over, the attacker still wouldn\u2019t have it.</p></details>`;
  if (tab === 'printer') return `<h2>The Floor 2 printer</h2><p>FL2-Mono, the printer everyone on Floor 2 uses. You can print a configuration page here, or restart it.</p>
    <p class="muted"><b>How you\u2019d spot a problem:</b> the printer\u2019s screen or config page shows the address it really has. The print server\u2019s port shows where it\u2019s sending jobs. If they don\u2019t match, nothing prints.</p>
    ${words([['DHCP', 'the service that hands out IP addresses on the network'], ['Lease', 'how long a device can keep the address DHCP gave it'], ['Reservation', 'telling DHCP to always give one device the same address'], ['Print server', 'the server that holds the queues and sends jobs to the printers']])}`;
  if (tab === 'walkup') { const w = whoWaiting(s); return `<h2>The walk-up spot</h2><p>${w ? `${w.name} is waiting for you.` : 'Where people come to find IT in person. Nobody\u2019s here right now.'}</p><p class="muted">Walk-ups jump the queue in real life, so log them as tickets too, or nobody will know the work happened.</p>`; }
  return `<h2>Your first day</h2><p>You\u2019re ${ME.name}, the new starter in Contoso\u2019s IT team. Kim, your manager, has left a computer at desk 14. Set it up, then take your first shift on the service desk.</p>
    <p class="muted">Every choice is yours, and a few come back to bite later. That\u2019s how you learn. Help shows what went wrong and lets you rewind.</p>
    ${words([['Service desk', 'where people bring their IT problems: calls, tickets and walk-ups'], ['Ticket', 'a record of one problem, from the first call to the fix']])}`;
}
/* ---------- help drawer ---------- */
function help(s){
  const g = goals(s), iss = issues(s), next = g.find(x => !x.done);
  const issueHtml = iss.length ? iss.map(x => {
    const i = culprit(x.key, x.first);
    return `<div class="issue ${x.sev}"><div class="k">${x.sev === 'mistake' ? 'Mistake' : x.sev === 'bp' ? 'Bad practice' : 'Warning'}</div><h4>${esc(x.title)}</h4><p>${esc(x.why)}</p><p><b>To carry on:</b> ${esc(x.fix)}</p>${i >= 0 ? `<button class="mini" type="button" data-rewind="${i}">Rewind to before step ${i + 1}: ${esc(H[i].label)}</button>` : ''}</div>`;
  }).join('') : `<p class="muted">Nothing wrong right now.${S.shift ? '' : ' Some choices only cause trouble later, during your shift.'}</p>`;
  const gl = x => `<div class="goal ${x.done ? 'done' : ''}"><span class="tick">${x.done ? '✓' : ''}</span><span>${x.label}</span></div>`;
  const part = (p, name) => { const l = g.filter(x => x.part === p); return l.length ? `<p class="gh">${name}</p>${l.map(gl).join('')}` : ''; };
  return `<h3>Done so far</h3>${part('desk', 'Desk')}${part('pc', 'Computer')}${part('shift', 'Shift')}
    <h3>What's gone wrong</h3>${issueHtml}
    <h3>What to do next</h3><div class="next">${next ? esc(next.label) + '.' : 'Everything\u2019s done.'}</div>
    <h3>Every step you've taken</h3>${H.length ? `<ol class="hist">${H.map((h, i) => `<li class="${h.bad ? 'bad' : ''}"><span>${esc(h.label)}</span><button class="mini" type="button" data-rewind="${i}">Rewind to before this</button></li>`).join('')}</ol>` : '<p class="muted">Nothing yet.</p>'}
    ${H.length ? '<p style="margin-top:16px"><button class="mini" type="button" data-a="restart">Start again from scratch</button></p>' : ''}`;
}
/* ---------- the desk's controls, under the picture ---------- */
function deskControls(s){
  if (!s.dev) return `<h2 class="swh" style="margin-top:0">Which computer do you want?</h2><div class="pickdev">
    <button type="button" class="opt" data-a="dev:laptop">${ico('laptop')}<b>Laptop and dock</b><span class="muted">One cable to the dock gives it power, screens, network and USB. Take it to meetings.</span></button>
    <button type="button" class="opt" data-a="dev:desktop">${ico('tower')}<b>Desktop tower</b><span class="muted">Lives under the desk. More cables, more power.</span></button>
    <button type="button" class="opt" data-a="skip">${ico('skip')}<b>Skip the setup</b><span class="muted">Start with a computer that\u2019s already plugged in and set up.</span></button></div>`;
  const other = s.dev === 'laptop' ? 'desktop' : 'laptop';
  return `<div class="legend"><span><i class="lg g"></i>Green light: a network link</span><span><i class="lg a"></i>Flickering amber: data moving</span><span>${pick ? `Holding: <b>${CABLES[pick].short}</b>` : 'Select a loose cable end to pick it up'}</span></div>
    <div class="btnrow">${pick ? '<button class="btn" type="button" data-a="drop">Put the cable down</button>' : ''}${S.shift ? '' : `<button class="btn" type="button" data-a="dev:${other}">Swap to the ${other}</button>`}${S.shift ? '' : '<button class="btn" type="button" data-a="skip">Skip the setup</button>'}</div>`;
}
function swapDevice(s, d){
  Object.assign(s, {dev:d, plug:{}, psu:false, on:false, os:'off', region:null, kbd:null, acct:null, esp:0, pin:false, locked:false, win:'kim'});
}
const readyState = () => ({dev:'laptop', plug:{brick:'m3', host:'tb', dpA:'d1', dpB:'d2', lan:'a12', rx:'du1', hs:'du2'}, psu:false, on:true, os:'desktop', region:'uk', kbd:'uk', acct:'me', pwd:'words', mfa:'app', esp:100, pin:true, kfm:true, roles:'adm', hs:true, locked:false, win:'kim', skipped:true});
/* ---------- render ---------- */
let rang = '', pcScroll = false;
function render(){
  if (tab !== 'room' && walking) { walking = null; hero.speed = 0; }
  const n = issues(S).length, w = whoWaiting(S), r = ringing(S), pcCall = !!r || fuOpen(S).some(k => ['risky', 'push', 'cakes'].includes(k));
  if (r && rang !== r) { rang = r; snd('ring'); if (!msg.includes('ringing')) msg += (msg ? ' ' : '') + 'Your phone\u2019s ringing.'; } else if (!r) rang = '';
  $('places').innerHTML = `<button class="tab" type="button" data-go="room" aria-current="${tab === 'room'}">${ico('room')}Room</button>` +
    PLACES.map(t => `<button class="tab" type="button" data-go="${t.id}" aria-current="${tab === t.id}">${ico(t.id)}${t.name}${t.id === 'board' ? (n ? ` <span class="badge">${n}</span>` : '') : t.id === 'walkup' ? (w ? ` <span class="badge">1</span>` : '') : t.id === 'computer' && pcCall ? ` <span class="badge">!</span>` : `<span class="d ${t.done(S) ? 'ok' : ''}"><span class="vh">${t.done(S) ? ' (done)' : ''}</span></span>`}</button>`).join('');
  const prevOsd = document.querySelector('#pcs .osd2'), keepTop = prevOsd ? prevOsd.scrollTop : 0, keepWin = prevOsd ? prevOsd.dataset.win : null;
  const bar = name => `<div class="cbar"><button class="mini" type="button" data-go="room">← Back to the room</button>${ico(tab)}<b>${name}</b></div>`;
  if (tab === 'room') $('stage').innerHTML = room(S);
  else if (tab === 'desk') $('stage').innerHTML = bar(NAMES.desk) + `<div class="czx"><p class="hintx">Scroll sideways to see the whole desk.</p>${deskView(S)}</div>` + `<div class="cpad ctl">${deskControls(S)}</div>`;
  else if (tab === 'computer') $('stage').innerHTML = bar(NAMES.computer) + `<div class="pcdesk"><div class="pcmon${S.dev === 'laptop' && S.on && !monWired(S, 'dpA') && !monWired(S, 'dpB') ? ' lap' : ''}"><div class="pcs${S.os === 'desktop' && S.on && !S.locked && ['desk', 'kim', 'mail'].includes(S.win) ? ' tall' : ''}" id="pcs">${pcScreen(S)}</div><span class="pcb">CONTOSO</span><span class="pwr${S.on ? ' on' : ''}"></span></div><div class="neck"></div><div class="foot"></div></div><div class="cpad ctl" id="pcCtl">${pcControls(S)}</div>`;
  else $('stage').innerHTML = bar(NAMES[tab]) + placeView(S, tab);
  if (tab === 'room') { document.getElementById('world').insertAdjacentHTML('beforeend', heroArt()); placeHero(); if (walking && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  const osd = document.querySelector('#pcs .osd2');
  if (osd) { if (keepWin === osd.dataset.win) osd.scrollTop = keepTop;
    if (pcScroll) { // after something you did on the screen, bring what changed into view
      const tgt = osd.querySelector('.whyno, .tsteps li.ok, .tsteps li.cur, .alert');
      if (tgt && osd.scrollHeight <= osd.clientHeight + 2) { const r = tgt.getBoundingClientRect(); if (r.bottom > innerHeight - 8 || r.top < 0) tgt.scrollIntoView({block:'nearest', behavior:reduce.matches ? 'auto' : 'smooth'}); }
      else if (tgt) { const r = tgt.getBoundingClientRect(), c = osd.getBoundingClientRect(); if (r.bottom > c.bottom - 8) osd.scrollTop += Math.min(r.top - c.top - 12, r.bottom - c.bottom + 24); else if (r.top < c.top) osd.scrollTop += r.top - c.top - 12; } } }
  pcScroll = false;
  $('panel').innerHTML = panel(S);
  const g = goals(S), done = g.filter(x => x.done).length;
  let finSeen = ''; try { finSeen = localStorage.getItem(KEY + ':fin') || ''; } catch(e){}
  if (S.shift && S.shift.done && !finSeen) { msg = '<b>Shift complete!</b> Your finish card is ready in the shift panel.'; snd('done'); try { localStorage.setItem(KEY + ':fin', '1'); } catch(e){} }
  else if (!(S.shift && S.shift.done) && finSeen) { try { localStorage.removeItem(KEY + ':fin'); } catch(e){} }
  $('progress').innerHTML = progressCard(S, g, done);
  $('missions').innerHTML = shiftCard(S);
  const hi = (id, k) => { const h = $(id).querySelector('h2'); if (h && !h.querySelector('.ic')) h.insertAdjacentHTML('afterbegin', ico(k)); };
  hi('panel', tab === 'room' ? 'room' : tab); hi('progress', 'progress'); hi('missions', 'shift');
  $('stSteps').textContent = `${done}/${g.length}`;
  $('toast').innerHTML = msg;
  $('undo').disabled = !H.length;
  const b = $('issueCount'); b.textContent = n; b.hidden = !n;
  if ($('drawer').classList.contains('open')) $('helpBody').innerHTML = help(S);
}
function progressCard(s, g, done){
  const next = g.find(x => !x.done);
  return `<h2>${done} of ${g.length} steps done</h2><div class="segs" aria-hidden="true">${g.map(x => `<i class="${x.done ? 'on' : ''}"></i>`).join('')}</div><div class="seglbl" aria-hidden="true"><span>Desk</span><span>${Math.round(done / g.length * 100)}%</span><span>${s.shift ? 'Shift' : 'Computer'}</span></div><p class="muted" style="margin:10px 0 0">Next: ${esc((next || {label:'enjoy the rest of your day'}).label)}.</p>`;
}
const placeView = (s, k) => k === 'printer' ? printerView(s) : walkupView(s);
/* ---------- interactions ---------- */
function choose(t){
  const i = String(t).indexOf(':'), kind = t.slice(0, i), id = t.slice(i + 1);
  if (kind === 'cab') {
    if (!CABLES[id] || S.plug[id]) return;
    if (pick === id) { pick = null; msg = 'Put it down.'; return render(); }
    pick = id; msg = `Picked up ${CABLES[id].name}. Now select where it goes.`; snd('click'); return render();
  }
  if (kind === 'sock') {
    const K = SOCKETS[id]; if (!K) return;
    const c = plugged(S, id);
    if (c && pick && pick !== c) { msg = `${K.name[0].toUpperCase() + K.name.slice(1)} is in use. Put down what you\u2019re holding, then select the plug to pull it out.`; return render(); }
    if (c) { pick = null; return act('unplug:' + c, `Unplugged ${CABLES[c].say} from ${K.name}`, s => { delete s.plug[c]; }); }
    if (!pick) { msg = 'Pick up a cable first: select its loose end.'; return render(); }
    const C = CABLES[pick];
    if (C.kind === 'dp' && K.kind === 'hdmi') { msg = 'That\u2019s an HDMI port, and this is a DisplayPort cable. It doesn\u2019t fit.'; return render(); }
    if (!fits(pick, id)) { msg = `${C.short} doesn\u2019t go in ${K.name}.`; return render(); }
    const c2 = pick, bad = (c2 === 'lan' && id === 'a13') || (c2 === 'host' && id === 'uc') || (C.kind === 'dp' && id === 'mdp');
    pick = null;
    return act('plug:' + c2, `Plugged ${C.say} into ${K.name}`, s => { s.plug[c2] = id; }, bad);
  }
}
const RGN = {uk:'United Kingdom', ie:'Ireland', us:'United States'};
function action(a){
  const [k, v] = a.split(':').length > 2 ? [a.split(':').slice(0, 2).join(':'), a.split(':')[2]] : a.split(':');
  pcNote = k === 'os:acct' || k === 'os:pin' ? pcNote : '';
  if (a === 'drop') { pick = null; msg = 'Put it down.'; return render(); }
  if (k === 'dev') { if (S.shift || !['laptop', 'desktop'].includes(v)) return; } if (k === 'dev') return act('dev', `Picked the ${v}`, s => swapDevice(s, v));
  if (a === 'skip') { if (S.shift) return; act('skip', 'Skipped the setup: a laptop, plugged in and set up properly', s => Object.assign(s, readyState())); if (tab === 'desk') { tab = 'computer'; save(); render(); } return; }
  if (a === 'psu') return act('psu', S.psu ? 'Switched the power supply off (O)' : 'Switched the power supply on (I)', s => { s.psu = !s.psu; });
  if (a === 'power') {
    if (S.on) return act('power', signedIn(S) ? 'Shut the computer down' : 'Switched the computer off', s => { s.on = false; s.locked = false; });
    if (!pcPower(S)) { msg = S.plug.pwr ? 'Nothing happens. The power cable\u2019s in, so check the switch on the back of the power supply.' : 'Nothing happens. Is the power cable plugged in?'; return render(); }
    return act('power', 'Switched the computer on', s => { s.on = true; if (s.os === 'off') s.os = 'region'; if (s.os === 'desktop') s.locked = true; });
  }
  if (k === 'os:region') return act('os:region', `Set the region to ${RGN[v]}`, s => { s.region = v; });
  if (k === 'os:kbd') return act('os:kbd', `Set the keyboard layout to ${RGN[v]}`, s => { s.kbd = v; }, v === 'us');
  if (a === 'os:next') {
    if (S.os === 'region' && S.region && S.kbd) return act('os:next', 'Region and keyboard done', s => { s.os = 'network'; });
    if (S.os === 'network' && netOk(S)) return act('os:next', 'Connected to the network', s => { s.os = 'signin'; });
    return;
  }
  if (a === 'os:retry') { if (netOk(S)) return act('os:next', 'Connected to the network', s => { s.os = 'signin'; }); msg = 'Still no network.'; return render(); }
  if (k === 'os:acct') {
    if (S.kbd === 'us') { pcNote = 'kbd'; msg = 'Sign-in failed: Contoso couldn\u2019t find that account.'; snd('alarm'); return render(); }
    pcNote = '';
    return act('os:acct', `Signed in with ${v === 'me' ? ME.upn : ME.adm}`, s => { s.acct = v; s.os = s.pwd ? (s.mfa && s.mfa !== 'skip' ? 'esp' : 'mfa') : 'pwd'; if (s.os === 'esp') s.esp = 0; }, v === 'adm');
  }
  if (a === 'os:kbdfix') { pcNote = ''; return act('os:kbd', 'Changed the keyboard layout to United Kingdom', s => { s.kbd = 'uk'; }); }
  if (k === 'os:pwd') return act('os:pwd', v === 'words' ? 'Chose three random words for your password' : v === 'sticky' ? 'Wrote your new password on a sticky note on the monitor' : 'Used your personal email password for work', s => { s.pwd = v; s.os = s.mfa && s.mfa !== 'skip' ? 'esp' : 'mfa'; s.esp = 0; }, v !== 'words');
  if (k === 'os:mfa') return act('os:mfa', v === 'app' ? 'Set up MFA with the Authenticator app' : v === 'sms' ? 'Set up MFA by text message' : 'Skipped MFA for 14 days', s => { s.mfa = v; s.os = 'esp'; s.esp = 0; }, v === 'skip');
  if (k === 'os:pin') {
    if (v === 'weak') { pcNote = 'pin'; msg = 'Refused: Windows Hello blocks simple PINs like that.'; return render(); }
    pcNote = ''; return act('os:pin', 'Set a PIN. You\u2019re in', s => { s.pin = true; s.os = 'desktop'; s.locked = false; s.win = 'kim'; });
  }
  if (a === 'unlock') return act('unlock', 'Unlocked with your PIN', s => { s.locked = false; }, false, 0);
  if (a === 'lock') return act('lock', 'Locked the screen', s => { s.locked = true; }, false, 0);
  if (k === 'win') { S.win = WINS.includes(v) ? v : 'none'; save(); return render(); }
  if (k === 'kfm') return act('kfm', v === 'on' ? 'Turned on OneDrive backup for your folders' : 'Said not now to OneDrive backup', s => { s.kfm = v === 'on'; }, v !== 'on');
  if (k === 'roles') {
    if (v === 'ga') return act('roles', 'Asked Kim to make you a Global Administrator', s => { s.askedGA = true; }, true);
    return act('roles', `Asked Kim to put your admin roles on ${v === 'adm' ? 'your admin account' : 'your everyday account'}`, s => { s.roles = v; }, v !== 'adm');
  }
  if (a === 'hs:test') {
    if (!hsOk(S)) { pcNote = 'nohs'; msg = 'Test call: no headset found.'; return render(); }
    return act('hs', 'Made a test call: the headset works', s => { s.hs = true; });
  }
  if (a === 'set:pwd') return act('set:pwd', 'Changed your password to three random words' + (S.pwd === 'sticky' ? ' and binned the sticky note' : ''), s => { s.pwd = 'words'; s.fu.stickyFixed = true; });
  if (a === 'set:mfa') return act('set:mfa', 'Set up the Authenticator app for MFA', s => { s.mfa = 'app'; });
  if (a === 'set:region') return act('set:region', 'Changed the region to United Kingdom', s => { s.region = 'uk'; });
  if (a === 'set:kbd') return act('set:kbd', 'Changed the keyboard layout to United Kingdom', s => { s.kbd = 'uk'; });
  if (a === 'set:roles') return act('roles', 'Asked Kim to move your admin roles to your admin account', s => { s.roles = 'adm'; });
  if (a === 'wipe') return act('wipe', 'Wiped the computer: Autopilot will set it up again', s => { Object.assign(s, {os:'region', acct:null, esp:0, pin:false, locked:false, win:'kim', region:null, kbd:null}); });
  if (k === 'fu' && v === 'cakes') return act('fu:cakes', 'Owned up to the cakes email', s => { s.fu.cakes.done = true; });
  if (a === 'restart') { S = fresh(); H = []; hold = null; pick = null; tab = 'room'; hero = newHero(); walking = null; pcNote = ''; msg = 'Fresh start.'; save(); timers(); return render(); }
  if (a === 'finish') return openFinish();
  return shiftAction(a);
}
/* things that tick on their own: the computer setting itself up */
let tickT = 0;
function timers(){
  const busy = S.on && S.os === 'esp' && S.esp < 100;
  if (!busy) { clearInterval(tickT); tickT = 0; return; }
  if (tickT) return;
  tickT = setInterval(() => {
    if (!(S.on && S.os === 'esp')) { clearInterval(tickT); tickT = 0; return; }
    if (!netOk(S)) return refresh();
    S.esp = Math.min(100, S.esp + 3);
    if (S.esp >= 100) { S.os = 'pin'; S.t += 6; msg = 'Set-up has finished. Now set a PIN.'; snd('done'); save(); render(); timers(); return; }
    save(); refresh();
  }, 160);
}
function refresh(){ // a light update while something ticks, so focus isn't disturbed
  if (tab === 'computer' && $('pcs')) $('pcs').innerHTML = pcScreen(S);
  if (tab === 'room') { const roomNow = $('roomSvg'); if (roomNow) {/* screens in the room update on the next full render */} }
}

/* ---------- finish card: a shareable image when the build or a mission is done ---------- */
function mistakesFixed(){ // every problem the history ever showed that isn't there now
  const seen = new Set(), now = new Set(issues(S).map(i => i.id));
  for (const h of H) { try { issues(h.before).forEach(i => seen.add(i.id)); } catch(e){} }
  return [...seen].filter(id => !now.has(id)).length;
}
function finishInfo(){
  const g = goals(S), done = g.filter(x => x.done).length, fixed = mistakesFixed();
  return Object.assign({kicker:'SHIFT COMPLETE', title:'I survived my first shift', sub:'First day in IT support at Contoso.', chips:[], fixed, steps:`${done}/${g.length}`, file:'first-shift'}, finishExtra(S));
}
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
async function drawCard(f, sc = 2){ // drawn at twice 1200 x 630, so it stays sharp when shared
  const W = 1200, Hh = 630, cv = document.createElement('canvas'); cv.width = W * sc; cv.height = Hh * sc;
  const c = cv.getContext('2d'); c.scale(sc, sc); const SANS = '"IBM Plex Sans", system-ui, sans-serif', MONO = '"IBM Plex Mono", ui-monospace, monospace';
  try { await Promise.all(['700 60px "IBM Plex Sans"', '600 22px "IBM Plex Sans"', '400 22px "IBM Plex Sans"', '600 20px "IBM Plex Mono"'].map(x => document.fonts.load(x))); } catch(e){}
  let bg = c.createLinearGradient(0, 0, 0, Hh); bg.addColorStop(0, '#13203a'); bg.addColorStop(1, '#0a1120'); c.fillStyle = bg; c.fillRect(0, 0, W, Hh);
  for (const [x, y, r, col] of [[1060, 70, 460, 'rgba(106,166,255,.24)'], [110, 640, 420, 'rgba(255,84,104,.16)']]) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, Hh); }
  c.save(); c.globalAlpha = .07; c.strokeStyle = '#6aa6ff'; c.lineWidth = 1;
  for (let x = 600; x < W; x += 36) { c.beginPath(); c.moveTo(x + .5, 0); c.lineTo(x + .5, Hh); c.stroke(); }
  for (let y = 0; y < Hh; y += 36) { c.beginPath(); c.moveTo(600, y + .5); c.lineTo(W, y + .5); c.stroke(); }
  c.restore();
  rr(c, 16, 16, W - 32, Hh - 32, 26); c.strokeStyle = 'rgba(106,166,255,.28)'; c.lineWidth = 2; c.stroke();
  // logo, wordmark
  const m = /url\((['"]?)(.*?)\1\)/.exec(getComputedStyle(document.documentElement).getPropertyValue('--lens'));
  if (m) { try { const im = new Image(); im.src = m[2]; await im.decode(); c.save(); c.beginPath(); c.arc(84, 80, 38, 0, Math.PI * 2); c.clip(); c.drawImage(im, 46, 42, 76, 76); c.restore(); } catch(e){} }
  c.beginPath(); c.arc(84, 80, 38, 0, Math.PI * 2); c.strokeStyle = 'rgba(106,166,255,.55)'; c.lineWidth = 2; c.stroke();
  c.textBaseline = 'alphabetic'; c.font = `700 32px ${MONO}`; c.fillStyle = '#e8eef8'; c.fillText('WALKING ', 140, 78);
  const pw = c.measureText('WALKING ').width; c.fillStyle = '#ff5468'; c.fillText('IT', 140 + pw, 78);
  c.font = `600 15px ${MONO}`; c.fillStyle = '#6aa6ff'; c.fillText('I T   O F F I C E', 141, 104);
  c.font = `600 18px ${MONO}`; const site = 'walkingit.com', sw2 = c.measureText(site).width + 36;
  rr(c, W - 56 - sw2, 54, sw2, 42, 21); c.fillStyle = 'rgba(255,255,255,.06)'; c.fill(); c.strokeStyle = 'rgba(147,163,191,.35)'; c.lineWidth = 1.5; c.stroke();
  c.fillStyle = '#c9d5ea'; c.fillText(site, W - 56 - sw2 + 18, 81);
  // headline
  c.font = `600 20px ${MONO}`; c.fillStyle = '#43d69a'; c.fillText(f.kicker.split('').join(' '), 64, 196);
  let size = 64; c.font = `700 ${size}px ${SANS}`; while (c.measureText(f.title).width > 650 && size > 36) { size -= 2; c.font = `700 ${size}px ${SANS}`; }
  c.fillStyle = '#ffffff'; c.fillText(f.title, 62, 268);
  c.font = `400 24px ${SANS}`; c.fillStyle = '#93a3bf'; c.fillText(f.sub, 64, 312);
  // chips
  let x = 64, y = 350; c.font = `600 20px ${SANS}`;
  for (const t of f.chips) {
    const tw = c.measureText(t).width + 62; if (x + tw > 770) { x = 64; y += 60; } if (y > 420) break;
    rr(c, x, y, tw, 46, 23); c.fillStyle = 'rgba(255,255,255,.06)'; c.fill(); c.strokeStyle = 'rgba(147,163,191,.3)'; c.lineWidth = 1.5; c.stroke();
    c.beginPath(); c.arc(x + 23, y + 23, 10, 0, Math.PI * 2); c.fillStyle = '#43d69a'; c.fill();
    c.beginPath(); c.moveTo(x + 18, y + 23); c.lineTo(x + 22, y + 27); c.lineTo(x + 28.5, y + 19.5); c.strokeStyle = '#0a1120'; c.lineWidth = 2.6; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
    c.fillStyle = '#e8eef8'; c.fillText(t, x + 42, y + 30); x += tw + 12;
  }
  // numbers
  const nums = f.nums || [f.fixed ? [String(f.fixed), f.fixed === 1 ? 'mistake caught and fixed' : 'mistakes caught and fixed', '#ff5468'] : ['0', 'mistakes: a clean run', '#43d69a']]; if (f.steps && !f.nums) nums.unshift([f.steps, 'steps done', '#43d69a']);
  x = 64; for (const [n, l, col] of nums) { c.font = `700 46px ${MONO}`; c.fillStyle = col; c.fillText(n, x, 558); const nw = c.measureText(n).width; c.font = `400 20px ${SANS}`; c.fillStyle = '#93a3bf'; c.fillText(l, x + nw + 12, 556); x += nw + 12 + c.measureText(l).width + 40; }
  cardScene(c, f);
  // sign-off
  c.textAlign = 'right'; c.font = `400 20px ${SANS}`; c.fillStyle = '#93a3bf'; c.fillText('Try it free at walkingit.com', W - 64, 556);
  c.font = `700 24px ${SANS}`; const it = 'IT', itw = c.measureText(it).width; c.fillStyle = '#ff5468'; c.fillText(it, W - 64, 590); c.fillStyle = '#e8eef8'; c.fillText('Walking ', W - 64 - itw, 590); c.textAlign = 'left';
  return cv;
}
let finFile = 'it-office', finOpener = null, finBlob = null, dlNs = null;
// inside the Claude artifact viewer, files are saved through its own downloads capability; on the website a normal link does it
try { if (window.claude && typeof window.claude.use === 'function') window.claude.use('downloads').then(n => { dlNs = n; }, () => {}); } catch(e){}
async function openFinish(){
  const f = finishInfo(); finFile = 'it-office-' + f.file;
  finOpener = document.activeElement;
  $('finTitle').textContent = 'Shift complete';
  $('finImg').classList.add('wait'); $('finImg').alt = ''; $('finWait').hidden = false; $('finDl').disabled = true;
  $('finish').classList.add('open'); $('finish').querySelector('[data-fclose].mini').focus();
  const cv = await drawCard(f);
  $('finImg').src = cv.toDataURL('image/png'); $('finImg').classList.remove('wait'); finBlob = null; cv.toBlob(b => { finBlob = b; });
  $('finNote').textContent = 'On a phone, you can also press and hold the image to save it.';
  $('finImg').alt = `Finish card. ${f.title}. ${f.chips.join(', ')}. ${f.nums.map(n => n[0] + ' ' + n[1]).join('. ')}. Try it free at walkingit.com.`;
  $('finWait').hidden = true; $('finDl').disabled = false;
}
function closeFinish(){ $('finish').classList.remove('open'); if (finOpener && finOpener.focus && document.contains(finOpener)) finOpener.focus(); }
async function downloadFinish(){
  const src = $('finImg').src; if (!src || $('finImg').classList.contains('wait')) return;
  if (dlNs && finBlob) {
    try { await dlNs.save({filename:finFile + '.png', data:finBlob}); }
    catch(e) { const c = e && e.code; if (c !== 'declined') $('finNote').textContent = c === 'rate_limited' ? 'One moment, then try again.' : 'Saving isn\u2019t available here: press and hold the image (or right-click it) to save it.'; }
    return;
  }
  const a = document.createElement('a'); a.href = src; a.download = finFile + '.png'; document.body.appendChild(a); a.click(); a.remove();
}

/* ---------- first-visit tips ---------- */
const TIPS = [
  ['room', 'Walk anywhere', 'Click anywhere on the floor and you walk there. Click a place, like your desk or the printer, to walk over and open it.'],
  ['desk', 'Start at your desk', 'Pick a laptop or a desktop, plug everything in, then switch it on. Or skip the setup and go straight to your shift.'],
  ['computer', 'Then your shift', 'Once you\u2019re signed in, Kim\u2019s list in Messages starts your shift. Calls, tickets and people at the door: deal with them however you think is right.'],
  ['board', 'Stuck? Use the Help board', 'It shows what you\u2019ve done, anything that\u2019s gone wrong and why, and where to rewind to.']
]
function tipsShow(n, focus){
  const t = $('tips');
  if (n < 0 || n >= TIPS.length) { t.hidden = true; t.innerHTML = ''; return; }
  t.hidden = false;
  t.innerHTML = `${ico(TIPS[n][0])}<div class="tt"><span class="tn">Tip ${n + 1} of ${TIPS.length}</span><b>${TIPS[n][1]}</b><span>${TIPS[n][2]}</span></div><div class="tb"><button class="mini" type="button" data-tip="skip">Skip tips</button><button class="btn primary" type="button" data-tip="next" data-n="${n}">${n === TIPS.length - 1 ? 'Got it' : 'Next tip'}</button></div>`;
  if (focus) t.querySelector('[data-tip="next"]').focus();
}
function tipAct(a, el){
  const inside = $('tips').contains(document.activeElement);
  if (a === 'next') { const n = +el.dataset.n + 1; if (n < TIPS.length) return tipsShow(n, inside); }
  if (a === 'again') { try { localStorage.removeItem(KEY + ':tips'); } catch(e){} return tipsShow(0, true); }
  try { localStorage.setItem(KEY + ':tips', 'done'); } catch(e){}
  tipsShow(-1);
  if (inside) $('places').querySelector('.tab').focus();
}


/* ---------- the finish card's own bits ---------- */
function finishExtra(s){
  const chips = [];
  if (!s.skipped && s.dev) chips.push(`Set up my own ${s.dev}`);
  if (s.mfa === 'app') chips.push('MFA with the app');
  chips.push(...shiftChips(s));
  if (s.kfm) chips.push('Backed up to OneDrive');
  if (s.roles === 'adm') chips.push('Separate admin account');
  const bad = H.filter(h => h.bad).length;
  return {chips:chips.slice(0, 6), nums:[[`${closedN(s)}/4`, 'tickets closed', '#43d69a'], bad ? [String(bad), bad === 1 ? 'mistake made and put right' : 'mistakes made and put right', '#ff5468'] : ['0', 'mistakes: a clean run', '#43d69a']]};
}
function cardScene(c, f){ // a desk with two monitors, a ticket queue cleared, on the right of the card
  const x0 = 800, y0 = 236;
  // drawn at 85% and lifted, so it sits inside the card's border and clear of the "Try it free" sign-off underneath
  c.save(); c.translate(815, 150); c.scale(.85, .85); c.translate(-x0, -y0);
  let gl = c.createRadialGradient(x0 + 180, y0 + 330, 0, x0 + 180, y0 + 330, 260); gl.addColorStop(0, 'rgba(106,166,255,.30)'); gl.addColorStop(1, 'rgba(106,166,255,0)'); c.fillStyle = gl; c.fillRect(x0 + 180 - 262, y0 + 330 - 262, 524, 524); // the whole glow, so it fades out with no hard edge
  // desk
  c.fillStyle = '#c49a62'; c.beginPath(); c.moveTo(x0 - 40, y0 + 300); c.lineTo(x0 + 400, y0 + 300); c.lineTo(x0 + 360, y0 + 250); c.lineTo(x0, y0 + 250); c.closePath(); c.fill();
  c.fillStyle = '#8f6a3c'; c.fillRect(x0 - 40, y0 + 300, 440, 16);
  // two monitors
  for (const [mx, w] of [[x0 + 6, 168], [x0 + 186, 168]]) {
    c.fillStyle = '#1b2030'; rr(c, mx, y0 + 60, w, 112, 8); c.fill();
    const g = c.createLinearGradient(mx, y0 + 66, mx + w, y0 + 166); g.addColorStop(0, '#1f63d6'); g.addColorStop(.65, '#5a3fc0'); g.addColorStop(1, '#d4213a');
    c.fillStyle = g; rr(c, mx + 7, y0 + 67, w - 14, 98, 4); c.fill();
    c.fillStyle = '#2a3142'; c.fillRect(mx + w / 2 - 7, y0 + 172, 14, 52); rr(c, mx + w / 2 - 34, y0 + 222, 68, 10, 4); c.fill();
  }
  // a cleared ticket queue on the left screen
  c.fillStyle = 'rgba(255,255,255,.92)'; rr(c, x0 + 22, y0 + 76, 136, 80, 5); c.fill();
  for (let i = 0; i < 4; i++) { const ty = y0 + 86 + i * 17; c.fillStyle = '#43d69a'; c.beginPath(); c.arc(x0 + 34, ty + 4, 5, 0, Math.PI * 2); c.fill(); c.fillStyle = '#c9d1dd'; c.fillRect(x0 + 46, ty + 1, 92 - i * 9, 6); }
  // a chat bubble on the right screen
  c.fillStyle = 'rgba(255,255,255,.92)'; rr(c, x0 + 206, y0 + 82, 112, 30, 10); c.fill(); c.fillStyle = '#1f63d6'; c.fillRect(x0 + 218, y0 + 93, 70, 7);
  c.fillStyle = 'rgba(255,255,255,.75)'; rr(c, x0 + 234, y0 + 120, 100, 26, 10); c.fill(); c.fillStyle = '#5a6680'; c.fillRect(x0 + 246, y0 + 130, 60, 6);
  // keyboard, mug, headset
  c.fillStyle = '#2f3648'; c.beginPath(); c.moveTo(x0 + 120, y0 + 292); c.lineTo(x0 + 270, y0 + 292); c.lineTo(x0 + 258, y0 + 268); c.lineTo(x0 + 132, y0 + 268); c.closePath(); c.fill();
  c.fillStyle = '#d4213a'; rr(c, x0 + 312, y0 + 246, 30, 38, 5); c.fill(); c.strokeStyle = '#d4213a'; c.lineWidth = 5; c.beginPath(); c.arc(x0 + 346, y0 + 264, 9, -Math.PI / 2, Math.PI / 2); c.stroke();
  c.strokeStyle = '#1b2030'; c.lineWidth = 7; c.beginPath(); c.arc(x0 + 40, y0 + 270, 26, Math.PI, 0); c.stroke(); c.fillStyle = '#2a3142'; for (const hx of [x0 + 14, x0 + 66]) { rr(c, hx - 9, y0 + 262, 18, 24, 7); c.fill(); }
  c.restore();
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-t]'), a = e.target.closest('[data-a]'), gp = e.target.closest('[data-go]'), rw = e.target.closest('[data-rewind]'), cl = e.target.closest('[data-close]'), fl = e.target.closest('#roomSvg');
  const tp = e.target.closest('[data-tip]'); if (tp) return tipAct(tp.dataset.tip, tp);
  if (e.target.closest('[data-fclose]')) return closeFinish();
  if (e.target.closest('#finDl')) return downloadFinish();
  if (rw) return rewind(+rw.dataset.rewind);
  if (cl) return closeHelp();
  const ml = e.target.closest('[data-mail]'); if (ml) { mailSel = ml.dataset.mail; return render(); }
  if (t) return choose(t.dataset.t);
  if (a && !a.disabled) {
    const id = a.dataset.a, inPc = !!a.closest('#pcs'), inStage = !!a.closest('#stage');
    pcScroll = inPc; action(id);
    if (inStage && (!document.activeElement || document.activeElement === document.body)) { // the screen was redrawn: keep keyboard focus somewhere sensible
      const again = [`#stage [data-a="${CSS.escape(id)}"]:not(:disabled)`, '#pcs .alert button', '#pcs .tsteps li.cur button:not(:disabled)', '#pcs .obc button:not(:disabled)', '#pcs .lock button', '#pcs .win .wx', '#stage .ctl button:not(:disabled)', '#stage .cbar [data-go]'].map(q => document.querySelector(q)).find(Boolean);
      if (again) again.focus({preventScroll:true});
    }
    return;
  }
  if (gp) return go(gp.dataset.go);
  if (fl) {
    const svg = $('roomSvg'), pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const q = pt.matrixTransform(svg.getScreenCTM().inverse()), u = (q.x - OX) / HW, v = (q.y - OY) / HH;
    let gx = (u + v) / 2, gy = (v - u) / 2;
    if (gx < FLOOR.x0 || gy < FLOOR.y0) { if (q.x >= OX) { gx = (q.x - OX) / HW; gy = FLOOR.y0; } else { gx = FLOOR.x0; gy = (OX - q.x) / HW; } }
    const goal = snap([gx, gy]);
    marker(goal); walkTo(goal);
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('finish').classList.contains('open')) return closeFinish();
  if (e.key === 'Escape' && $('drawer').classList.contains('open')) return closeHelp();
  const dlg = document.querySelector('.drawer.open');
  if (e.key === 'Tab' && dlg) { // keep Tab inside the open dialog
    const f = [...dlg.querySelectorAll('.sheet button, .sheet [href], .sheet [tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null);
    if (f.length) { const first = f[0], last = f[f.length - 1], inside = dlg.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !inside)) { e.preventDefault(); first.focus(); } }
  }
  const gp = e.target.closest && e.target.closest('svg [data-go]');
  if (gp && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return go(gp.dataset.go); }
  const sa = e.target.closest && e.target.closest('svg [data-a]');
  if (sa && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const id = sa.dataset.a; action(id); const again = document.querySelector(`svg [data-a="${CSS.escape(id)}"]`); if (again) again.focus(); return; }
  const t = e.target.closest && e.target.closest('[data-t]');
  if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const id = t.dataset.t; choose(id); const again = document.querySelector(`[data-t="${CSS.escape(id)}"]`); if (again) again.focus(); }
});
function soundLabel(){ const b = $('soundBtn'); $('sndLbl').textContent = 'Sound: ' + (soundOn ? 'on' : 'off'); $('sndIc').innerHTML = '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>' + (soundOn ? '<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>' : '<path d="M16 9.5l5 5M21 9.5l-5 5"/>'); b.setAttribute('aria-pressed', soundOn); }
$('soundBtn').addEventListener('click', () => { soundOn = !soundOn; try { localStorage.setItem(KEY + ':sound', soundOn ? 'on' : 'off'); } catch(e){} soundLabel(); snd('click'); });
soundLabel();
$('undo').addEventListener('click', () => { if (H.length) { rewind(H.length - 1); msg = 'Undone.'; render(); } });
let opener = null;
function openHelp(){ opener = document.activeElement; $('helpBody').innerHTML = help(S); $('drawer').classList.add('open'); $('drawer').querySelector('.sheet [data-close]').focus(); }
function closeHelp(){ $('drawer').classList.remove('open'); if (opener && opener.focus) opener.focus(); }
$('helpBtn').addEventListener('click', openHelp);

window.claude?.hot?.snapshot?.(() => ({S, H, tab}));
const start = d => { load(d); timers(); render(); let tipsDone = ''; try { tipsDone = localStorage.getItem(KEY + ':tips') || ''; } catch(e){} if (!tipsDone) tipsShow(0); };
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? null);
// open in another tab too? when that tab saves, pick up its progress here, so this tab never overwrites it with an older copy
window.addEventListener('storage', e => { if (e.key !== KEY || !e.newValue) return; const keep = tab; load(null); tab = keep; render(); });
window.__TW = id => tw(id); window.__TK = id => TK[id];
window.__office = {get S(){ return S; }, sane:d => sane(d), get tab(){ return tab; }, get H(){ return H; }, choose, action, rewind, issues:() => issues(S), goals:() => goals(S), setTab:t => { tab = t; render(); }, go, get hero(){ return hero; }, get walking(){ return !!walking; }, get pick(){ return pick; }, vmax:VMAX, help:() => help(S), plan, free, obstacles, openHelp, fidget, clockHands, openFinish, finishInfo, tipsShow, drawCard, set fidAuto(v){ fidAuto = !!v; }};
}

