/* Packetwalk: Server Room. Built from tools/server-room/server-room.html by tools/build-server-room.mjs; edit the source, not this file.
   Created by Dean Baker. © 2026 Dean Baker. All rights reserved. */
// follow the theme the visitor picked elsewhere on Walking IT (an old pixel-arcade save shows dark)
try { const v = JSON.parse(localStorage.getItem('walkingit:theme') || 'null'); if (v === 'light' || v === 'dark' || v === 'pixel') document.documentElement.dataset.theme = v === 'pixel' ? 'dark' : v; } catch(e){}
{
/* ---------- data ---------- */
const KEY = 'packetwalk-lab:v1';
const POS = {low:{label:'U1–U2 (bottom)', u:1}, mid:{label:'U5–U6 (middle)', u:5}, high:{label:'U9–U10 (near the top)', u:9}};
const PORTS = {p1:'Port 1', p2:'Port 2', p3:'Port 3', p4:'Port 4', p24:'Port 24'};
const OFFICE = ['p1','p2','p3','p4'];
const OUTLETS = {a1:'A',a2:'A',a3:'A',a4:'A',a5:'A',a6:'A',b1:'B',b2:'B',b3:'B',b4:'B',b5:'B',b6:'B'};
const SW0 = () => ({os:0, host:'', mode:'dhcp', ip:'', mask:'', gw:'', dns:'', rec:null, share:null, fw:'on', smb:false, backup:null, test:null});
const fresh = () => ({ram:{A1:0,A2:0,B1:0,B2:0}, disks:[0,0,0,0], rack:null,
  psu:{1:null,2:null}, net:{nic:null,mgmt:null}, power:false, raid:null, trip:false, diskFail:false, lost:false, outage:false, preflight:false,
  members:null, failBay:null, rebuild:null, rebuildBay:null, offline:false, mission:null, mfail:null, mdone:false, sw:SW0()});
let S = fresh(), H = [], hold = null, pick = null, tab = 'room', msg = '';
const clone = o => JSON.parse(JSON.stringify(o));
const $ = id => document.getElementById(id);
const dimms = s => Object.values(s.ram).filter(Boolean).length;
const diskCount = s => s.disks.filter(Boolean).length;
const psuIn = (s,n) => !!s.psu[n] && !(s.trip && s.psu[n].feed === 'A');
const up = s => s.power && (psuIn(s,1) || psuIn(s,2));
/* storage: which disks make up the array, and how healthy it is */
const members = s => s.members || s.disks.map((d, i) => d ? i : -1).filter(i => i >= 0).slice(0, 2);
const goodDisks = s => members(s).filter(i => s.disks[i] && !(s.diskFail && i === s.failBay) && !(s.rebuild != null && i === s.rebuildBay));
function storage(s){ // none | ok | degraded | rebuilding | offline | lost
  if (!s.raid) return 'none';
  if (s.lost) return 'lost';
  if (s.offline) return 'offline';
  const g = goodDisks(s).length;
  if (s.raid === '0') return g === 2 ? 'ok' : 'lost';
  return g === 2 ? 'ok' : g === 1 ? (s.rebuild != null ? 'rebuilding' : 'degraded') : 'offline';
}
/* the office network the server joins (made up, private addresses) */
const NETW = {sub:'192.168.10.0', mask:'255.255.255.0', gw:'192.168.10.1', dns:'192.168.10.1', printer:'192.168.10.20', pool:[100, 199], laptop:'192.168.10.115', suggest:'192.168.10.10'};
const ipOk = v => /^\d{1,3}(\.\d{1,3}){3}$/.test(v) && v.split('.').every(n => +n <= 255 && String(+n) === n);
const ip2n = v => v.split('.').reduce((a, n) => a * 256 + +n, 0) >>> 0;
const maskOk = v => { if (!ipOk(v)) return false; const inv = ~ip2n(v) >>> 0; return ip2n(v) !== 0 && (inv & (inv + 1)) >>> 0 === 0; };
const sameNet = (a, b, m) => ((ip2n(a) & ip2n(m)) >>> 0) === ((ip2n(b) & ip2n(m)) >>> 0);
const esc = t => String(t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- the rules Help checks ---------- */
function issues(s){
  const out = [], r = s.ram, set = Object.keys(r).filter(k => r[k]);
  const where = s.rack ? ' The server is racked, so take it out of the rack first (power off), or rewind.' : '';
  if ((r.A1 && r.A2) || (r.B1 && r.B2)) out.push({id:'ram-channel', sev:'mistake', key:'ram', title:'Both memory sticks are in the same channel',
    why:'Each channel is its own path to the processor. Two sticks in one channel share that path, so the server runs with less memory bandwidth than it should. It still boots, which is why this one slips through.',
    fix:(r.A1 && r.A2 ? 'Move the stick in A2 over to B1' : 'Move the stick in B2 over to A1') + ': one stick per channel, white tabs first.' + where});
  else if (set.some(k => k === 'A2' || k === 'B2')) out.push({id:'ram-order', sev:'bp', key:'ram', title:'Memory isn\u2019t in the recommended slots',
    why:'Servers expect the white-tab slots to be filled first, in the order the manufacturer gives. Out of order, some servers run with reduced memory performance and some won\u2019t boot at all.',
    fix:[r.A2 && 'move A2 to A1', r.B2 && 'move B2 to B1'].filter(Boolean).join(' and ').replace(/^./, c => c.toUpperCase()) + ', so the white-tab slots are used.' + where});
  if (s.rack && s.rack !== 'low') out.push({id:'rack-high', sev:'bp', key:'rack', title:'Server mounted high in an empty rack',
    why:'Racks are loaded from the bottom up with the heaviest kit lowest. A heavy server near the top makes the rack top-heavy, and it can tip when the server slides out on its rails.',
    fix:'Rewind to before you racked it and choose U1\u2013U2.'});
  const f1 = s.psu[1] && s.psu[1].feed, f2 = s.psu[2] && s.psu[2].feed;
  if (f1 && f2 && f1 === f2) out.push({id:'psu-same', sev:'mistake', key:'psu', title:`Both power supplies are on Feed ${f1}`,
    why:`Two power supplies only protect you if they\u2019re fed from different sources. On the same feed, one tripped breaker takes out both. The server can\u2019t warn you: it just sees two healthy supplies.`,
    fix:`Unplug one power supply and move it to Feed ${f1 === 'A' ? 'B' : 'A'}, or rewind to before you plugged it in.`});
  else if ((f1 || f2) && !(f1 && f2)) out.push({id:'psu-one', sev:'warn', key:'psu', title:'Only one power supply is plugged in',
    why:'The server runs fine on one, but if that supply or its feed fails, it goes down. The second supply is there for exactly that.',
    fix:'Plug the other power supply into the other feed.'});
  if (s.net.nic === 'p24') out.push({id:'nic-mgmt', sev:'mistake', key:'net:nic', title:'The server\u2019s main network port is on the management network',
    why:'Port 24 is the management VLAN. The link light comes on, but office PCs are on VLAN 10, so they won\u2019t be able to reach the server once it has an address. A green light only proves the cable works.',
    fix:'Move the NIC 1 cable to one of the office ports, 1 to 4.'});
  if (s.net.mgmt && OFFICE.includes(s.net.mgmt)) out.push({id:'mgmt-office', sev:'mistake', key:'net:mgmt', title:'The management port is on the office network',
    why:'The management port controls the server even when it\u2019s switched off: power, console, BIOS. It belongs on the separate management network, not where every office PC can reach it.',
    fix:'Move the MGMT cable to port 24.'});
  if (s.raid === '0') out.push({id:'raid0', sev:'mistake', key:'raid', title:s.lost ? 'RAID 0 lost everything when a disk failed' : 'The disks are set up as RAID 0',
    why:'RAID 0 splits data across both disks for speed and space, so if either disk fails, everything on both is gone. RAID 1 mirrors the disks: half the space, but it carries on when one dies.',
    fix:'Rewind to before you chose RAID and pick RAID 1.'});
  if (s.offline) out.push({id:'wrong-disk', sev:'mistake', key:'pull', title:'You pulled the healthy disk',
    why:'With one disk already failed or missing, the other disk held the only copy of everything. Pulling it took the storage offline and crashed the server. Before you pull anything, find the disk with the amber fault light and check which bay the console says has failed.',
    fix:'Rewind to before you pulled it, then pull the disk with the amber light.'});
  const w = s.sw;
  if (w.os === 100) {
    if (w.mode === 'dhcp') out.push({id:'sw-dhcp', sev:'bp', key:'sw:net', title:'The server gets its address from DHCP',
      why:'A DHCP address can change. Everything that points at the server (the DNS record, mapped drives, scanners) would then point at the wrong place. Servers get a fixed address.',
      fix:`Set a static address outside the DHCP range, like ${NETW.suggest}.`});
    else if (w.ip) {
      const last = +w.ip.split('.')[3];
      if (!sameNet(w.ip, NETW.sub, NETW.mask)) out.push({id:'sw-subnet', sev:'mistake', key:'sw:net', title:'The address isn\u2019t on the office network',
        why:'Office PCs are on 192.168.10.x. An address outside that range can\u2019t be reached from them directly: they\u2019d send everything to the router, which has no route to it.',
        fix:`Use a 192.168.10.x address below .100 that isn\u2019t taken, like ${NETW.suggest}.`});
      else if (w.ip === NETW.gw || w.ip === NETW.printer) out.push({id:'sw-taken', sev:'mistake', key:'sw:net', title:`${w.ip} is already taken`,
        why:`That\u2019s the ${w.ip === NETW.gw ? 'router' : 'printer'}\u2019s address. Two devices on one address fight over it, so the laptop sometimes reaches the server and sometimes the ${w.ip === NETW.gw ? 'router' : 'printer'}.`,
        fix:`Pick a free address below .100, like ${NETW.suggest}.`});
      else if (last >= NETW.pool[0] && last <= NETW.pool[1]) out.push({id:'sw-pool', sev:'mistake', key:'sw:net', title:'The address is inside the DHCP range',
        why:'The router hands out .100 to .199 to laptops and phones, and it doesn\u2019t know the server has taken one, so it can give the same address to a laptop later. It works today, which is why this one bites next week.',
        fix:`Pick an address below .100 that isn\u2019t taken, like ${NETW.suggest}.`});
      if (w.mask && w.mask !== NETW.mask) out.push({id:'sw-mask', sev:'mistake', key:'sw:net', title:'The subnet mask doesn\u2019t match the office',
        why:`The mask tells the server which addresses are on its own network. With ${w.mask} it gets that wrong, so it can send replies the wrong way or try to reach devices directly that it can\u2019t.`,
        fix:'Use 255.255.255.0 (a /24), like the rest of the office.'});
      if (w.gw && w.gw !== NETW.gw) out.push({id:'sw-gw', sev:'mistake', key:'sw:net', title:'The default gateway is wrong',
        why:'The gateway is the way off this network: the router at 192.168.10.1. With the wrong one, the server can\u2019t reach the internet or get updates, and replies to anything off-network go nowhere.',
        fix:'Set the gateway to 192.168.10.1.'});
      if (!w.dns) out.push({id:'sw-nodns', sev:'mistake', key:'sw:net', title:'No DNS server is set',
        why:'Without DNS the server can\u2019t turn names into addresses: no updates, no time sync, no finding the NAS or the printer by name.',
        fix:'Set DNS to 192.168.10.1, the office router.'});
      else if (w.dns !== NETW.dns) out.push({id:'sw-pubdns', sev:'bp', key:'sw:net', title:'DNS points outside the office',
        why:'A public DNS server knows nothing about office names like the printer or the NAS, so the server can\u2019t find them by name.',
        fix:'Set DNS to 192.168.10.1, the office DNS server.'});
    }
    if (w.rec && (w.rec.ip !== w.ip || w.rec.host !== w.host || w.mode !== 'static')) out.push({id:'sw-stale', sev:'mistake', key:'sw:net', title:'The DNS record is out of date',
      why:`The office DNS still says ${w.rec.host} is at ${w.rec.ip}, but the server is now ${w.mode === 'static' ? w.host + ' at ' + w.ip : 'on DHCP'}. Laptops will look in the wrong place.`,
      fix:'Update the DNS record so it matches the server\u2019s name and address.'});
    if (w.share && w.share.perm === 'everyone') out.push({id:'sw-everyone', sev:'bp', key:'sw:share', title:'The share gives Everyone full control',
      why:'\u201cEveryone\u201d means every account that can reach the server, and full control lets them delete everything or change who has access. If one laptop gets ransomware, it can encrypt the lot.',
      fix:'Give the Office staff group Change (read and write) instead.'});
    if (w.fw === 'off') out.push({id:'sw-fwoff', sev:'mistake', key:'sw:fw', title:'The firewall is switched off',
      why:'Turning the firewall off to \u201cmake it work\u201d opens every service on the server to the whole network. Allow just what\u2019s needed, like file sharing.',
      fix:'Turn the firewall back on and allow file sharing (TCP 445).'});
    if (w.backup === 'same') out.push({id:'sw-raidbackup', sev:'mistake', key:'sw:backup', title:'Backups go to the same disks',
      why:'RAID protects you from a disk dying, not from deleted files, ransomware or the whole server failing. A backup on the same disks goes down with them.',
      fix:'Back up to the office NAS, a separate box.'});
    else if (w.backup === 'none') out.push({id:'sw-nobackup', sev:'mistake', key:'sw:backup', title:'There are no backups',
      why:'RAID isn\u2019t a backup. Delete a file and it\u2019s gone from both disks at the same moment.',
      fix:'Set up nightly backups to the office NAS.'});
  }
  return out;
}
const needSpare = s => !!s.rack && !!s.raid && (s.diskFail || ['degraded', 'lost', 'offline'].includes(storage(s))); // when the spares box is out
const hwIssues = s => issues(s).filter(x => !x.id.startsWith('sw-'));
const preflightReady = s => goals(s).slice(0, 7).every(x => x.done) && !hwIssues(s).length && storage(s) === 'ok';

function goals(s){
  const n = s.net;
  return [
    {label:'Fit two memory sticks', done:dimms(s) === 2},
    {label:'Fit two disks', done:diskCount(s) === 2},
    {label:'Rack the server', done:!!s.rack},
    {label:'Plug in both power supplies', done:!!(s.psu[1] && s.psu[2])},
    {label:'Cable NIC 1 and the management port', done:!!(n.nic && n.mgmt)},
    {label:'Power on and get through the boot checks', done:up(s) && dimms(s) > 0},
    {label:'Set up the disks (RAID)', done:!!s.raid},
    {label:'Run the pre-flight check', done:s.preflight},
    {label:'Install the operating system', done:s.sw.os === 100, sw:true},
    {label:'Name the server', done:!!s.sw.host, sw:true},
    {label:'Give it a fixed IP address', done:s.sw.mode === 'static' && !!s.sw.ip, sw:true},
    {label:'Add it to the office DNS', done:!!s.sw.rec, sw:true},
    {label:'Share a folder', done:!!s.sw.share, sw:true},
    {label:'Allow file sharing through the firewall', done:s.sw.fw === 'on' && s.sw.smb, sw:true},
    {label:'Set up nightly backups', done:!!s.sw.backup && s.sw.backup !== 'none', sw:true},
    {label:'Test it from an office laptop', done:!!(s.sw.test && s.sw.test.ok), sw:true}
  ];
}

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
  } catch(e){}
}

/* ---------- history, undo, rewind ---------- */
let bootAt = 0;
function act(key, label, fn, bad){
  const wasUp = up(S), wasOn = S.power, wasOff = S.offline;
  H.push({key, label, before:clone(S), bad:!!bad});
  fn(S);
  if (S.power && !psuIn(S,1) && !psuIn(S,2)) { S.power = false; S.outage = !!S.trip; if (!S.trip) label += '. The server went off: it had no power left.'; }
  if (S.mission === 'feed' && wasUp && !up(S) && !S.mfail) S.mfail = 'down';
  if (!wasOn && S.power) { bootAt = performance.now(); snd('boot'); }
  else if (wasOn && !S.power) snd('off');
  else snd(!wasOff && S.offline ? 'alarm' : key === 'trip' ? 'trip' : key === 'fail' ? 'alarm' : key === 'rack' || key === 'unrack' ? 'clunk' : /^(psu|net|disk|rbay|pull|ram)/.test(key) ? 'click' : '');
  msg = label;
  save(); render();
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
const pick1 = (v, ok, d) => ok.includes(v) ? v : d, int03 = v => Number.isInteger(v) && v >= 0 && v <= 3 ? v : null, pct = v => typeof v === 'number' && v >= 0 && v <= 100 ? Math.round(v) : null;
function sane(d){
  const s = Object.assign(fresh(), d && typeof d === 'object' ? d : {});
  const r = s.ram && typeof s.ram === 'object' ? s.ram : {}; s.ram = {A1:r.A1 ? 1 : 0, A2:r.A2 ? 1 : 0, B1:r.B1 ? 1 : 0, B2:r.B2 ? 1 : 0};
  s.disks = [0, 1, 2, 3].map(i => Array.isArray(s.disks) && s.disks[i] ? 1 : 0);
  s.rack = POS[s.rack] ? s.rack : null;
  const ps = s.psu && typeof s.psu === 'object' ? s.psu : {}; s.psu = {1:null, 2:null};
  [1, 2].forEach(n => { const p = ps[n]; if (p && OUTLETS[p.o] && !(n === 2 && s.psu[1] && s.psu[1].o === p.o)) s.psu[n] = {feed:OUTLETS[p.o], o:p.o}; });
  const nt = s.net && typeof s.net === 'object' ? s.net : {}; s.net = {nic:PORTS[nt.nic] ? nt.nic : null, mgmt:PORTS[nt.mgmt] && nt.mgmt !== nt.nic ? nt.mgmt : null};
  ['power', 'trip', 'diskFail', 'lost', 'outage', 'preflight', 'offline', 'mdone'].forEach(k => { s[k] = !!s[k]; });
  if (!s.rack) { s.psu = {1:null, 2:null}; s.net = {nic:null, mgmt:null}; s.power = false; }
  if (s.power && !psuIn(s, 1) && !psuIn(s, 2)) s.power = false;
  s.raid = pick1(s.raid, ['0', '1'], null);
  s.members = Array.isArray(s.members) ? s.members.map(int03).filter(v => v != null).slice(0, 2) : null;
  s.failBay = int03(s.failBay); if (s.diskFail && s.failBay == null) s.diskFail = false;
  s.rebuild = pct(s.rebuild); s.rebuildBay = int03(s.rebuildBay); if (s.rebuild == null || s.rebuildBay == null) { s.rebuild = null; s.rebuildBay = null; }
  s.mission = MISSIONS[s.mission] ? s.mission : null; s.mfail = s.mfail === 'down' ? 'down' : null;
  const w = Object.assign(SW0(), s.sw && typeof s.sw === 'object' ? s.sw : {});
  w.os = pct(w.os) || 0; w.host = typeof w.host === 'string' && !hostErr(w.host) ? w.host : '';
  w.mode = pick1(w.mode, ['dhcp', 'static'], 'dhcp');
  ['ip', 'gw', 'dns'].forEach(k => { w[k] = typeof w[k] === 'string' && ipOk(w[k]) ? w[k] : ''; }); w.mask = typeof w.mask === 'string' && maskOk(w.mask) ? w.mask : '';
  w.rec = w.rec && !hostErr(w.rec.host) && ipOk(w.rec.ip) ? {host:w.rec.host, ip:w.rec.ip} : null;
  w.share = w.share && ['staff', 'everyone'].includes(w.share.perm) ? {perm:w.share.perm} : null;
  w.fw = pick1(w.fw, ['on', 'off'], 'on'); w.smb = !!w.smb; w.backup = pick1(w.backup, ['nas', 'same', 'none'], null);
  const t = w.test; w.test = t && Number.isInteger(t.stage) && t.stage >= 1 && t.stage <= 8 ? {ok:!!t.ok && t.stage === 8, stage:t.stage, name:String(t.name || ''), why:String(t.why || ''), lines:Array.isArray(t.lines) ? t.lines.filter(l => Array.isArray(l)).map(([x, c]) => [String(x), pick1(c, ['ok', 'warn', 'err', 'dim'], 'dim')]) : []} : null;
  s.sw = w;
  return s;
}
function load(d){
  try { d = d && d.S ? d : JSON.parse(localStorage.getItem(KEY) || 'null'); } catch(e){ d = null; }
  if (d && d.S) { S = sane(d.S); H = (Array.isArray(d.H) ? d.H : []).filter(h => h && h.before && typeof h.label === 'string').slice(-HMAX).map(h => ({key:String(h.key || ''), label:h.label, before:sane(h.before), bad:!!h.bad})); tab = ['room','bench','rack','back','console'].includes(d.tab) ? d.tab : 'room'; if (tab !== 'room' && SPOTS[tab]) { hero.x = SPOTS[tab][0]; hero.y = SPOTS[tab][1]; if (LOOK[tab]) { faceTowards(LOOK[tab][0] - hero.x, LOOK[tab][1] - hero.y); hero.sx = hero.face; } } }
}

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
function bench(s){
  const V = cam(80, 104, .22, .62, .72), {C, poly, top, front, side, box, hull, rectF, T, line} = V;
  const wantR = hold === 'dimm', wantD = hold === 'disk', racked = !!s.rack;
  const X = 150, Y = 50, W = 440, D = 400, Z = 3, FR = Y + D;
  let o = `<rect x="-800" width="2400" height="500" fill="url(#cWall)"/>`;
  o += `<path d="M300 0V104M600 0V104" stroke="light-dark(#c6d0de,#1f2b48)" stroke-width="2"/>`;
  // the bench: top, grain, front edge
  o += top(-700, 0, 2200, 560, 0, 'url(#cWood)');
  o += [60, 140, 220, 320, 400, 480].map((y, i) => line([-700, y, 0], [1500, y + (i % 2 ? 7 : -5), 0], `stroke="#7a5428" stroke-opacity=".13" stroke-width="${i % 3 ? 1 : 2}"`)).join('');
  o += front(-700, 560, 2200, -40, 40, '#9c7442') + line([-700, 560, 0], [1500, 560, 0], 'stroke="#e9c993" stroke-width="2"');
  const fe = C(0, 560, -40)[1];
  o += `<rect x="-800" y="${fe.toFixed(1)}" width="2400" height="${(500 - fe + 1).toFixed(1)}" fill="light-dark(#a4aebe,#04070d)"/>`;
  // the anti-static mat the server sits on
  o += top(56, 30, 650, 506, .1, 'rgba(0,0,0,.25)', 'filter="url(#cSoft2)"');
  o += box(50, 22, 0, 650, 506, 3, {t:'url(#cMat)', f:'#2a4c79', r:'#223f66'}) + top(50, 22, 650, 506, 3.01, 'url(#cMatGrid)');
  // the server, lid off: laid out front to back like a real 2U (drives, fans, processor and memory, then power and expansion at the back)
  if (!racked) {
    let ch = top(X - 22, Y + 16, W + 58, D + 16, 3.2, 'rgba(0,0,0,.45)', 'filter="url(#cSoft)"');
    ch += box(X, Y, Z, W, 6, 60, SH.steel) + box(X, Y, Z, 6, D, 60, SH.steel);
    ch += top(X + 6, Y + 6, W - 12, D - 12, Z + 6, 'url(#cPcb)') + top(X + 6, Y + 6, W - 12, D - 12, Z + 6.01, 'url(#cTrace)');
    // back left: expansion card risers; back middle: rear I/O and the network card; back right: the two stacked power supplies
    ch += box(X + 12, Y + 8, Z + 6, 150, 62, 48, SH.steel);
    for (let i = 0; i < 3; i++) ch += top(X + 30 + i * 44, Y + 14, 26, 50, Z + 54.1, '#3b4560') + top(X + 34 + i * 44, Y + 18, 18, 42, Z + 54.2, '#1f2534');
    ch += T(X + 87, Y + 44, Z + 54, 'expansion', 'class="lbl" font-size="10" text-anchor="middle"');
    ch += box(X + 176, Y + 8, Z + 6, 88, 46, 14, SH.black) + box(X + 186, Y + 14, Z + 20, 40, 22, 4, {t:'#2f8f5a', f:'#1d6a43', r:'#175536'}) + T(X + 220, Y + 40, Z + 20, 'network card', 'class="lbl" font-size="9" text-anchor="middle"');
    ch += box(X + W - 160, Y + 8, Z + 6, 146, 86, 52, SH.dark) + front(X + W - 160, Y + 94.1, 146, Z + 31, 1.5, '#0b0f18');
    for (let i = 0; i < 7; i++) ch += top(X + W - 150 + i * 6, Y + 14, 3, 30, Z + 58.1, '#141925');
    ch += T(X + W - 70, Y + 66, Z + 58, 'PSU 1 + 2', 'class="lbl m" font-size="11" text-anchor="middle"') + T(X + W - 70, Y + 82, Z + 58, 'stacked', 'class="lbl" font-size="9" text-anchor="middle" fill-opacity=".8"');
    [[X + 156, Y + 120], [X + 156, Y + 152], [X + 284, Y + 120], [X + 284, Y + 152]].forEach(([cx, cy]) => { const c = C(cx, cy, Z + 6); ch += `<rect x="${(c[0] - 4).toFixed(1)}" y="${(c[1] - 10).toFixed(1)}" width="8" height="10" rx="3" fill="#2b3346"/><ellipse cx="${c[0].toFixed(1)}" cy="${(c[1] - 10).toFixed(1)}" rx="4" ry="2.4" fill="#8592ad"/>`; });
    const SL = {A2:X + 92, A1:X + 122, B1:X + 306, B2:X + 336};
    const slot = k => {
      const x = SL[k], white = k.endsWith('1'), on = s.ram[k];
      const latch = white ? {t:'#f4f6fa', f:'#d2d8e2', r:'#b8c0cd'} : {t:'#2a3142', f:'#151a26', r:'#0f131c'};
      let b = box(x, Y + 104, Z + 6, 12, 132, 6, {t:'#161b28', f:'#0c1018', r:'#090c13'}) + top(x + 4, Y + 106, 4, 128, Z + 12.01, '#05070c');
      b += box(x - 1, Y + 98, Z + 6, 14, 8, 12, latch);
      if (on) {
        b += box(x + 3, Y + 106, Z + 12, 6, 128, 40, {t:'#2f8f5a', f:'#1d6a43', r:'url(#cPcb)', s:'rgba(0,0,0,.25)'});
        b += [0, 1, 2, 3].map(j => side(x + 9.02, Y + 112 + j * 30, 22, Z + 22, 24, '#0d1712')).join('') + side(x + 9.03, Y + 108, 124, Z + 13, 4, '#d6b04a');
      }
      b += box(x - 1, Y + 234, Z + 6, 14, 8, 12, latch);
      return hit('ram:' + k, `Memory slot ${k}, ${white ? 'white' : 'black'} tab, ${on ? 'has a stick fitted' : 'empty'}`, b, wantR && !on, hull(x - 4, Y + 96, Z + 6, 20, 148, on ? 46 : 14));
    };
    ch += slot('A2') + slot('A1');
    ch += box(X + 170, Y + 110, Z + 6, 100, 120, 38, {t:'#c8d0dc', f:'#9ba7b9', r:'#808ca1', s:'rgba(30,40,60,.35)'});
    for (let i = 1; i < 10; i++) ch += line([X + 170 + i * 10, Y + 110, Z + 44.1], [X + 170 + i * 10, Y + 230, Z + 44.1], 'stroke="#8693a8" stroke-width="1.4"') + line([X + 170 + i * 10, Y + 230.1, Z + 8], [X + 170 + i * 10, Y + 230.1, Z + 44], 'stroke="#7d899e" stroke-width="1.2"');
    ch += T(X + 220, Y + 176, Z + 44, 'CPU', 'class="lbl m" font-size="12" text-anchor="middle"');
    ch += slot('B1') + slot('B2');
    ch += ['A2', 'A1', 'B1', 'B2'].map(k => T(SL[k] + 6, Y + 252, Z + 6, k, 'class="lbl m" font-size="13" text-anchor="middle"')).join('');
    ch += T(X + 84, Y + 176, Z + 6, 'channel A', 'class="lbl" font-size="11" text-anchor="end"') + T(X + 358, Y + 176, Z + 6, 'channel B', 'class="lbl" font-size="11"');
    // the fan wall: six hot-swap fans, then the drive cage behind the front bays
    for (let i = 0; i < 6; i++) {
      const fx = X + 12 + i * 70;
      ch += box(fx, Y + 322, Z + 6, 66, 28, 40, {t:'#2a3144', f:'#171c29', r:'#10141d', s:'rgba(0,0,0,.4)'});
      const g = C(fx + 33, Y + 336, Z + 46.1);
      ch += `<g transform="translate(${g[0].toFixed(1)},${g[1].toFixed(1)}) scale(1,.62)"><circle r="12" fill="#11151f" stroke="#4b5670" stroke-width="1.5"/>${[0, 72, 144, 216, 288].map(a => `<path d="M0 0 Q5 -3 4 -11" stroke="#4b5670" stroke-width="3" fill="none" stroke-linecap="round" transform="rotate(${a})"/>`).join('')}</g>`;
      ch += top(fx + 24, Y + 323, 18, 6, Z + 46.2, '#3a7bf0');
    }
    ch += box(X + 6, Y + 356, Z + 6, W - 12, 38, 40, SH.steel) + top(X + 16, Y + 362, W - 32, 26, Z + 46.1, 'url(#cHoney)');
    ch += box(X + W - 6, Y, Z, 6, D, 60, SH.steel) + box(X, FR - 6, Z, W, 6, 60, SH.steel);
    ch += line([X, FR, Z + 60], [X + W, FR, Z + 60], 'stroke="#fff" stroke-opacity=".6" stroke-width="1.5"');
    // the front: eight slim 2.5-inch bays (1 to 4 for your disks, 5 to 8 with blank fillers), a vent, and a rack latch each side
    const bay = i => {
      const bx = X + 22 + i * 32, on = s.disks[i], fail = s.diskFail && i === 1;
      let b = front(bx, FR + .01, 28, Z + 8, 46, '#070a11');
      if (on) b += front(bx + 1, FR + .03, 26, Z + 9, 44, 'url(#cDisk)', 'stroke="#262d3e" stroke-width="1"') + front(bx + 4, FR + .04, 8, Z + 11, 34, '#a9b3c7') + front(bx + 15, FR + .04, 8, Z + 11, 22, '#e3e8f0') + lit(C(bx + 18, FR + .05, Z + 48), up(s), '#43d69a', 2.4) + lit(C(bx + 9, FR + .05, Z + 48), fail && up(s), '#ffb547', 2.4);
      b += T(bx + 14, FR, Z - 10, i + 1, 'class="lbl m" font-size="11" text-anchor="middle"');
      return hit('disk:' + i, `Drive bay ${i + 1}, ${on ? 'has a disk' : 'empty'}`, b, wantD && !on, rectF(bx, FR + 4, 28, Z + 8, 46, 2), rectF(bx - 2, FR + 4, 32, Z - 20, 76));
    };
    ch += [0, 1, 2, 3].map(bay).join('');
    for (let i = 4; i < 8; i++) { const bx = X + 22 + i * 32; ch += front(bx + 1, FR + .03, 26, Z + 9, 44, '#2a3142', 'stroke="#1a1f2c" stroke-width="1"') + [0, 1, 2, 3, 4].map(j => front(bx + 6, FR + .04, 16, Z + 16 + j * 7, 2.4, '#141925')).join(''); }
    ch += front(X + 284, FR + .02, 126, Z + 8, 46, 'url(#cHoney)', 'stroke="#2a3142" stroke-width="1"') + front(X + 376, FR + .03, 30, Z + 10, 9, '#1d2435') + T(X + 391, FR, Z + 12, 'CX-2', 'font-size="8" font-weight="700" fill="#c6d1e5" text-anchor="middle" class="mono"');
    const pw = C(X + W + 7, FR + .05, Z + 44), id = C(X - 7, FR + .05, Z + 44);
    ch += front(X - 14, FR + .01, 14, Z, 62, '#56627b', 'stroke="#2a3246" stroke-width="1"') + front(X + W, FR + .01, 14, Z, 62, '#56627b', 'stroke="#2a3246" stroke-width="1"');
    ch += `<circle cx="${id[0].toFixed(1)}" cy="${id[1].toFixed(1)}" r="3.6" fill="#2f66cf" stroke="#1b2235"/>` + lit(C(X - 7, FR + .05, Z + 30), up(s), '#43d69a', 2) + lit(C(X - 7, FR + .05, Z + 22), !!s.lost || (s.diskFail && up(s)), '#ffb547', 2);
    ch += `<circle cx="${pw[0].toFixed(1)}" cy="${pw[1].toFixed(1)}" r="4.4" fill="#141925" stroke="${up(s) ? '#6aa6ff' : '#8a96ad'}" stroke-width="1.6"/>` + front(X + W + 3, FR + .05, 8, Z + 20, 5, '#0a0d15');
    ch += T(X + W / 2, FR + 46, Z, 'front of the server', 'class="lbl" font-size="11" text-anchor="middle"');
    o += ch;
  } else {
    o += box(300, 190, 3, 22, 150, 8, {t:'#d8443a', f:'#b23a32', r:'#922f28'}) + box(305, 340, 3, 12, 70, 5, {t:'#c9d0dc', f:'#9aa5b8', r:'#7f8aa0'});
  }
  // spare parts on the right: 2.5-inch disks in their caddies, and memory on anti-static foam
  const dLeft = 2 - diskCount(s), rLeft = 2 - dimms(s);
  if (dLeft > 0) {
    const lift = wantD ? 12 : 0;
    let dk = '';
    for (let i = 0; i < dLeft; i++) {
      const y = 64 + i * 116;
      dk += top(618, y + 10, 70, 100, 3.1, 'rgba(0,0,0,.32)', 'filter="url(#cSoft2)"');
      dk += box(612, y, 3 + lift, 70, 100, 14, {t:'#64708a', f:'#434d64', r:'#353e53', s:'rgba(0,0,0,.3)'}) + top(620, y + 14, 54, 56, 17.1 + lift, '#e6eaf1') + top(615, y + 80, 64, 14, 17.1 + lift, '#a9b3c7') + T(647, y + 48, 17 + lift, '1.92 TB', 'font-size="9" font-weight="700" text-anchor="middle" fill="#2a3346" class="mono"');
    }
    dk += T(648, 58, 3, `Disks ×${dLeft}`, 'class="lbl" font-size="11" text-anchor="middle"');
    o += racked ? dk : tap('hold:disk', `Spare disks, ${dLeft} left. ${hold === 'disk' ? 'Holding one' : 'Select to pick one up'}`, dk, hull(604, 58, 3, 86, dLeft * 116 - 4, 28), hold === 'disk');
  }
  if (rLeft > 0) {
    const lift = wantR ? 12 : 0;
    let mk = top(612, 324, 84, 152, 3.1, 'rgba(0,0,0,.3)', 'filter="url(#cSoft2)"') + box(606, 314, 3, 84, 152, 9, {t:'url(#cFoam)', f:'#c27d90', r:'#ad6c7e'});
    for (let i = 0; i < rLeft; i++) {
      const x = 624 + i * 30;
      mk += box(x, 328, 12 + lift, 18, 126, 3, {t:'url(#cPcb)', f:'#123a26', r:'#0e2e1e'}) + top(x + 14, 330, 4, 122, 15.1 + lift, '#d6b04a');
      mk += [0, 1, 2, 3].map(j => top(x + 3, 336 + j * 29, 10, 18, 15.2 + lift, '#0d1712')).join('');
    }
    mk += T(648, 490, 3, `Memory ×${rLeft}`, 'class="lbl" font-size="11" text-anchor="middle"');
    o += racked ? mk : tap('hold:dimm', `Spare memory sticks, ${rLeft} left. ${hold === 'dimm' ? 'Holding one' : 'Select to pick one up'}`, mk, hull(600, 308, 3, 96, 164, 26), hold === 'dimm');
  }
  o += overlays;
  if (racked) o += note(400, 150, 470, ['The server is in the rack.', 'To work inside it, take it out (power off first), or rewind in Help.']);
  return `<svg class="cz" viewBox="0 0 800 500" role="group" aria-label="${racked ? 'The bench. The server is in the rack' : 'The server open on the bench, with the spare parts beside it'}">${cdefs}${o}</svg>`;
}

/* The rack, front and back: same cabinet, the same camera */
const RK = {x0:200, x1:600, D:160, H:358, posts:[258, 528], e0:272, e1:528, z0:24, U:24.5};
const zU = u => RK.z0 + (u - 1) * RK.U;
const rackCam = () => cam(24, 417, .3, .3, 1);
function cabinet(V, rear){
  const {C, top, front, side, box, line} = V, {x0, x1, D, H} = RK;
  let o = `<rect x="-800" width="2400" height="500" fill="url(#cWall)"/>`;
  o += top(-400, -160, 1600, 900, 0, 'light-dark(#cbd3df,#131b2d)');
  for (let x = -400; x <= 1200; x += 80) o += line([x, -160, 0], [x, 740, 0], 'stroke="light-dark(#aeb9c9,#0a101d)" stroke-width="1.5"');
  for (let y = -160; y <= 740; y += 80) o += line([-400, y, 0], [1200, y, 0], 'stroke="light-dark(#aeb9c9,#0a101d)" stroke-width="1.5"');
  if (!rear) o += top(x0, D + 4, x1 - x0, 76, .2, 'url(#cPerf)');
  o += top(x0 - 14, -14, x1 - x0 + 46, D + 34, .3, 'rgba(0,0,0,.42)', 'filter="url(#cSoft)"');
  o += front(x0 + 12, 8, x1 - x0 - 24, 18, H - 44, '#070a12') + side(x0 + 12, 8, D - 8, 18, H - 44, '#0e1422') + top(x0 + 12, 8, x1 - x0 - 24, D - 8, 18, '#0b101b');
  return o;
}
function posts(V){ // the rails the kit hangs off: drawn after the kit, so the kit sits between them; U numbers printed on the left rail
  const {front, box, T} = V, {D, H} = RK;
  let o = '';
  RK.posts.forEach(px => {
    o += box(px, D - 30, 18, 14, 8, H - 44, {t:'#4d5874', f:'#2d364c', r:'#20283a'});
    for (let z = 26; z < H - 30; z += RK.U / 3) o += front(px + 5, D - 22 + .01, 4, z, 3.6, '#090d16');
  });
  return o;
}
// rack latches ("ears"): the server's carry an ID button and status lights on the left, the power button on the right
const ears = (V, z, h, srv) => {
  const {front, C} = V, F = RK.D - 22;
  let o = [260, 528].map(x => front(x, F + .1, 12, z, h, '#4f5b74', 'stroke="#2a3246" stroke-width="1"')).join('');
  if (!srv) return o + [260, 528].map(x => [z + 5, z + h - 5].map(sz => { const c = C(x + 6, F + .2, sz); return `<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="2" fill="#9aa6bd"/>`; }).join('')).join('');
  const id = C(266, F + .2, z + h - 9), pw = C(534, F + .2, z + h - 12);
  o += `<circle cx="${id[0].toFixed(1)}" cy="${id[1].toFixed(1)}" r="3" fill="#2f66cf" stroke="#1b2235"/>` + lit(C(266, F + .2, z + 20), srv.on, '#43d69a', 1.8) + lit(C(266, F + .2, z + 12), srv.warn, '#ffb547', 1.8);
  o += `<circle cx="${pw[0].toFixed(1)}" cy="${pw[1].toFixed(1)}" r="4" fill="#141925" stroke="${srv.on ? '#6aa6ff' : '#8a96ad'}" stroke-width="1.6"${srv.on ? ' style="filter:drop-shadow(0 0 4px #6aa6ff)"' : ''}/>` + front(530, F + .2, 8, z + 10, 5, '#0a0d15');
  return o;
};
function frame(V){
  const {top, front, side, line} = V, {x0, x1, D, H} = RK;
  let o = side(x1, 0, D, 0, H, 'url(#cRackSide)');
  for (let z = 70; z < H - 40; z += 16) o += side(x1 + .01, 30, D - 60, z, 6, '#0b0f19');
  o += top(x0, 0, x1 - x0, D, H, '#2b344a');
  for (let i = 0; i < 9; i++) o += top(x0 + 40 + i * 38, 26, 16, D - 52, H + .01, '#171d2c');
  o += front(x0, D, 12, 0, H, 'url(#cRack)') + front(x1 - 12, D, 12, 0, H, 'url(#cRack)') + front(x0, D, x1 - x0, H - 26, 26, 'url(#cRack)') + front(x0, D, x1 - x0, 0, 18, '#0f141f');
  o += line([x0, D, H], [x1, D, H], 'stroke="#fff" stroke-opacity=".18" stroke-width="1.5"') + line([x1, D, H], [x1, 0, H], 'stroke="#fff" stroke-opacity=".12" stroke-width="1.5"');
  return o;
}
function rack(s){
  const V = rackCam(), {C, top, front, side, box, rectF, T} = V, {D, U} = RK;
  const want = hold === 'server' && !s.rack, on = up(s), F = D - 22;
  let o = cabinet(V, false), bayLbl = '';
  for (let u = 1; u <= 12; u++) o += T(RK.x0 - 10, F, zU(u) + U / 2 - 4, 'U' + u, 'font-size="11" text-anchor="end" fill="var(--muted)" class="mono"');
  const items = [];
  if (s.rack) {
    const z = zU(POS[s.rack].u);
    let b = box(RK.e0, F - 56, z, 256, 56, 2 * U - 1, {t:'#4a5570', f:'url(#cBlack)', r:'#1a2030', s:'rgba(0,0,0,.4)'});
    for (let i = 4; i < 8; i++) { const dx = 280 + i * 17; b += front(dx, F + .2, 15, z + 4, 40, '#2a3142', 'stroke="#1a1f2c" stroke-width="1"') + [0, 1, 2, 3].map(j => front(dx + 3, F + .3, 9, z + 10 + j * 8, 2, '#141925')).join(''); }
    const healthy = on && !s.offline && !s.lost;
    for (let i = 0; i < 4; i++) {
      const dx = 280 + i * 17, has = s.disks[i], fail = s.diskFail && i === s.failBay, rb = s.rebuild != null && i === s.rebuildBay;
      let d = has ? front(dx, F + .2, 15, z + 4, 40, 'url(#cDisk)', 'stroke="#262d3e" stroke-width="1"') + front(dx + 2, F + .3, 5, z + 6, 30, '#a9b3c7') + (fail ? glowDot(C(dx + 11, F + .3, z + 40), on, '#ffb547', 2.4) : blinkDot(C(dx + 11, F + .3, z + 40), healthy, '#43d69a', 1.8, i + (rb ? 9 : 0)))
        : front(dx, F + .2, 15, z + 4, 40, '#070a11');
      bayLbl += T(dx + 7.5, F, z - 10, i + 1, 'class="lbl m" font-size="9.5" text-anchor="middle"');
      b += hit('rbay:' + i, `Drive bay ${i + 1}: ${has ? (fail ? 'disk with an amber fault light' : 'disk') + '. Select to pull it' : 'empty. Select to fit a disk'}`, d, hold === 'disk' && !has && (!s.raid || members(s).includes(i)), rectF(dx, F, 15, z + 4, 40, 1), rectF(dx - 1, F, 17, z - 16, 62));
    }
    b += hit('rack:out', 'CX-2 server. Select to take it out of the rack', front(420, F + .2, 102, z + 4, 40, 'url(#cHoney)', 'stroke="#2a3142" stroke-width="1"') + front(486, F + .3, 32, z + 6, 10, '#1d2435') + T(502, F, z + 8.5, 'CX-2', 'font-size="8" font-weight="700" fill="#c6d1e5" text-anchor="middle" class="mono"'), false, rectF(420, F, 102, z + 4, 40, 1));
    items.push({u:POS[s.rack].u, html:b});
  }
  // the switch is mounted ports-to-the-back, so from the front you see its power inlet, fan vents and status lights
  let sw = box(RK.e0, F - 50, zU(12), 256, 50, U - 1, {t:'#3d4761', f:'url(#cBlack)', r:'#151a27', s:'rgba(0,0,0,.4)'});
  sw += front(278, F + .2, 60, zU(12) + 4, 15, 'url(#cHoney)') + front(462, F + .2, 60, zU(12) + 4, 15, 'url(#cHoney)') + T(400, F, zU(12) + 8, 'Office switch', 'class="lbl" font-size="10.5" text-anchor="middle"');
  sw += front(346, F + .2, 14, zU(12) + 7, 10, '#05070c', 'stroke="#7a86a0" stroke-width="1"') + lit(C(446, F + .3, zU(12) + 15), true, '#43d69a', 1.8) + lit(C(452, F + .3, zU(12) + 15), on && !!(s.net.nic || s.net.mgmt), '#43d69a', 1.8);
  items.push({u:12, html:sw});
  items.sort((a, b) => a.u - b.u).forEach(i => { o += i.html; });
  o += posts(V) + ears(V, zU(12), U - 1) + (s.rack ? ears(V, zU(POS[s.rack].u), 2 * U - 1, {on, warn:on && (s.lost || s.offline || s.diskFail || storage(s) === 'degraded')}) : '');
  o += frame(V) + T(RK.x0 + 200, D, RK.H - 18, 'Switch ports are at the back', 'font-size="11" font-weight="600" fill="#9fb0cc" text-anchor="middle"') + bayLbl;
  if (needSpare(s)) {
    let bx = top(474, D + 22, 76, 44, .3, 'rgba(0,0,0,.35)', 'filter="url(#cSoft2)"') + box(470, D + 14, 0, 76, 44, 30, {t:'#d2ae74', f:'#b48c55', r:'#9c7442', s:'rgba(60,40,10,.4)'});
    bx += box(484, D + 20, 30, 30, 22, 8, {t:'#6a7690', f:'#4a5470', r:'#3a4358'}) + front(478, D + 58.1, 60, 8, 14, '#f4f1e8') + T(508, D + 58, 11, 'SPARE DISKS', 'font-size="7.5" font-weight="700" fill="#5a4320" text-anchor="middle" class="mono"');
    o += tap('hold:disk', `Spares box: new disks. ${hold === 'disk' ? 'Holding one' : 'Select to take one'}`, bx, V.hull(470, D + 14, 0, 76, 44, 38, 2), hold === 'disk');
  }
  if (want) ['low', 'mid', 'high'].forEach(k => {
    const z = zU(POS[k].u), lab = C(400, F, z + U - 4);
    const b = front(RK.e0, F + .5, 256, z + .5, 2 * U - 2, 'rgba(106,166,255,.16)', 'stroke="#6aa6ff" stroke-width="1.5" stroke-dasharray="6 5"') + `<text x="${lab[0].toFixed(1)}" y="${lab[1].toFixed(1)}" text-anchor="middle" class="lbl" font-size="13">${POS[k].label}</text>`;
    o += hit('rack:' + k, `Mount the server at ${POS[k].label}`, b, true, rectF(RK.e0, F, 256, z, 2 * U - 1, 3));
  });
  o += overlays;
  if (!s.rack && !want) o += note(C(400, F, 0)[0], 230, 270, ['Empty rack', 'Pick up the server to mount it.']);
  return `<svg class="cz" viewBox="0 0 800 500" role="group" aria-label="The rack, front view">${cdefs}${o}</svg>`;
}
function back(s){
  const V = rackCam(), {C, top, front, side, box, rectF, T} = V, {D, U, H} = RK;
  const F = D - 22, sz = zU(12), racked = !!s.rack, on = up(s), ox = {A:216, B:548}, oz = [238, 204, 170, 126, 92, 58];
  let o = cabinet(V, true);
  // the switch: 24 ports in two rows (odd numbers on top, even below), plus four uplinks
  const col = c => 280 + c * 17 + (c >= 6 ? 6 : 0);
  const portAt = n => ({x:col(Math.floor((n - 1) / 2)), z:n % 2 ? sz + 12.5 : sz + 2.5, upper:n % 2 === 1});
  const portX = {}; ['p1', 'p2', 'p3', 'p4', 'p24'].forEach(k => { portX[k] = portAt(+k.slice(1)); });
  const rj = (x, z, w, h, sel, rim) => front(x, F + .2, w, z, h, '#05070c', `stroke="${sel ? '#6aa6ff' : rim || '#5b6680'}" stroke-width="${sel ? 2.4 : 1.1}"`) + front(x + w * .3, F + .3, w * .4, z + h * .7, h * .3, '#05070c');
  let cables = '';
  if (racked) {
    const z = zU(POS[s.rack].u), hh = 2 * U - 1;
    o += box(RK.e0, F - 56, z, 256, 56, hh, {t:'#4a5570', f:'url(#cBlack)', r:'#1a2030', s:'rgba(0,0,0,.4)'});
    // expansion slot covers, in two risers
    [278, 292, 306, 324, 338, 352].forEach(x => { o += front(x, F + .2, 11, z + 3, hh - 6, '#2a3246', 'stroke="#46516c" stroke-width="1"') + [0, 1, 2].map(j => front(x + 4, F + .3, 3, z + 10 + j * 9, 5, '#141925')).join(''); });
    // rear I/O: VGA and USB on top; the network card (NIC 1, NIC 2) and the management port below
    o += front(370, F + .2, 20, z + 30, 12, '#2f5fc4', 'stroke="#1b2235" stroke-width="1"') + front(396, F + .2, 9, z + 32, 6, '#0a0d15', 'stroke="#7a86a0" stroke-width="1"') + front(409, F + .2, 9, z + 32, 6, '#0a0d15', 'stroke="#7a86a0" stroke-width="1"');
    o += front(368, F + .2, 56, z + 3, 22, '#1c2232', 'stroke="#3d4863" stroke-width="1"') + rj(400, z + 6, 18, 13, false);
    const PSU = {1:z + 2, 2:z + 25}, px = 452, inlet = n => C(px + 59, F + .3, PSU[n] + 10);
    [1, 2].forEach(n => {
      const pz = PSU[n], sel = pick === 'psu' + n, g = C(px + 17, F + .3, pz + 10.5);
      let b = front(px, F + .2, 72, pz, 21, '#1c2232', 'stroke="#3d4863" stroke-width="1"') + front(px + 3, F + .3, 5, pz + 3, 15, '#4a5570');
      b += `<g transform="translate(${g[0].toFixed(1)},${g[1].toFixed(1)})"><circle r="7" fill="#0b0f18" stroke="#56627c" stroke-width="1.2"/><g class="${psuIn(s, n) && s.power ? 'spin' : ''}"><path d="M-6 0H6M0 -6V6M-4.2 -4.2L4.2 4.2M4.2 -4.2L-4.2 4.2" stroke="#56627c" stroke-width="1"/></g></g>`;
      b += T(px + 37, F, pz + 7, 'PSU' + n, 'font-size="8" font-weight="700" fill="#c6d1e5" text-anchor="middle" class="mono"');
      b += front(px + 51, F + .3, 16, pz + 5, 10, '#05070c', `stroke="${sel ? '#6aa6ff' : '#7a86a0'}" stroke-width="${sel ? 2.4 : 1.1}"`) + lit(C(px + 69.5, F + .3, pz + 16), psuIn(s, n) && s.power, '#43d69a', 1.6);
      o += hit('psu:' + n, `PSU${n}: power supply ${n} socket${s.psu[n] ? ', plugged into Feed ' + s.psu[n].feed : ', empty'}`, b, false, rectF(px, F, 72, pz, 21, 1));
      if (s.psu[n]) {
        const f = s.psu[n].feed, i = +s.psu[n].o[1] - 1, end = C(ox[f] + 18, D - 28, oz[i] + 15), a = inlet(n);
        const by = C(0, F, 8 + n * 5)[1], sx = f === 'A' ? 1 : -1, m = [end[0] + sx * 36, by];
        cables += tube(`M${a[0].toFixed(1)} ${a[1].toFixed(1)} C${a[0].toFixed(1)} ${(by - 8).toFixed(1)} ${(a[0] - sx * 10).toFixed(1)} ${by.toFixed(1)} ${(a[0] - sx * 30).toFixed(1)} ${by.toFixed(1)} L${m[0].toFixed(1)} ${by.toFixed(1)} C${(end[0] + sx * 4).toFixed(1)} ${by.toFixed(1)} ${(end[0] + sx * 22).toFixed(1)} ${(end[1] + 40).toFixed(1)} ${end[0].toFixed(1)} ${end[1].toFixed(1)}`, '#15181f', 5) + `<rect x="${(a[0] - 7).toFixed(1)}" y="${(a[1] - 5).toFixed(1)}" width="14" height="10" rx="2" fill="#20242d"/>`;
      } else if (sel) { const a = inlet(n); cables += tube(curve(a, add(a, 0, 40), add(a, 16, 80), add(a, 8, 96)), '#15181f', 5) + `<rect x="${(a[0] - 3).toFixed(1)}" y="${(a[1] + 92).toFixed(1)}" width="20" height="14" rx="3" fill="#20242d"/>`; }
    });
    const netX = {nic:374, mgmt:428}, NAMES2 = {nic:'NIC 1', mgmt:'MGMT'}, COL = {nic:'#2f7bf0', mgmt:'#e8b931'};
    ['nic', 'mgmt'].forEach(k => {
      const x = netX[k], sel = pick === k, p = C(x + 9, F + .3, z + 12);
      const b = rj(x, z + 6, 18, 13, sel, k === 'mgmt' ? '#c9a23a' : null) + blinkDot(C(x + 2.5, F + .3, z + 16), !!s.net[k] && on, '#43d69a', 1.4, k === 'nic' ? 3 : 5) + T(x + 9, F, z - 11, NAMES2[k], 'class="lbl m" font-size="9.5" text-anchor="middle"');
      o += hit('net:' + k, `${k === 'nic' ? 'NIC 1 network port' : 'MGMT (management) port'}${s.net[k] ? ', cabled to ' + PORTS[s.net[k]] : ', empty'}`, b, false, rectF(x - 3, F, 24, z + 3, 20, 1), rectF(x - 4, F, 26, z - 18, 42));
      if (s.net[k]) { const q = C(portX[s.net[k]].x + 7, F + .3, portX[s.net[k]].z + 4); cables += tube(curve(p, add(p, (q[0] - p[0]) * .2, -60), add(q, 0, portX[s.net[k]].upper ? 50 : 60), q), COL[k], 3.5); }
      else if (sel) cables += tube(curve(p, add(p, 0, 40), add(p, 14, 76), add(p, 6, 92)), COL[k], 3.5) + `<rect x="${(p[0]).toFixed(1)}" y="${(p[1] + 88).toFixed(1)}" width="11" height="13" rx="2" fill="${COL[k]}"/>`;
    });
  }
  o += box(RK.e0, F - 50, sz, 256, 50, U - 1, {t:'#3d4761', f:'url(#cBlack)', r:'#151a27', s:'rgba(0,0,0,.4)'});
  for (let n = 1; n <= 24; n++) {
    const k = 'p' + n;
    if (portX[k]) continue;
    const p = portAt(n); o += rj(p.x, p.z, 14, 9, false, '#3b4560');
  }
  for (let i = 0; i < 4; i++) o += front(494 + (i % 2) * 15, F + .2, 12, sz + 3 + Math.floor(i / 2) * 10, 7, '#05070c', 'stroke="#56627c" stroke-width="1"');
  Object.keys(portX).forEach(k => {
    const {x, z: pz, upper} = portX[k], used = s.net.nic === k || s.net.mgmt === k, rim = k === 'p24' ? '#c9a23a' : '#5f8fe0';
    const b = rj(x, pz, 14, 9, false, rim) + blinkDot(C(x + 11.5, F + .3, pz + 6.5), used && on, '#43d69a', 1.4, +k.slice(1)) + T(x + 7, F, upper ? sz + 27 : sz - 11, k.slice(1), 'class="lbl m" font-size="9.5" text-anchor="middle"');
    o += hit('port:' + k, `Switch ${PORTS[k]}, ${k === 'p24' ? 'management VLAN 99' : 'office VLAN 10'}${used ? ', in use' : ''}`, b, !!pick && (pick === 'nic' || pick === 'mgmt') && !used,
      rectF(x - 1, F, 16, pz - 1, 11, 1), upper ? rectF(x - 1.5, F, 17, pz - 1, 33) : rectF(x - 1.5, F, 17, sz - 18, 29));
  });
  o += posts(V);
  // power strips (PDUs) in the side channels: Feed A left, Feed B right; six outlets in two banks, and a meter
  let feedLbl = '';
  const draw = {A:0, B:0}, live = [1, 2].filter(n => psuIn(s, n));
  if (on) live.forEach(n => { draw[s.psu[n].feed] += 1.8 / live.length; });
  ['A', 'B'].forEach(f => {
    const x = ox[f], dead = f === 'A' && s.trip, colr = f === 'A' ? '#d4213a' : '#1f63d6', PF = D - 28;
    o += box(x, D - 46, 22, 36, 18, 304, {t:'#2c3346', f:'#161b27', r:'#0f131c', s:'rgba(0,0,0,.45)'});
    o += front(x + 3, PF + .1, 30, 300, 22, dead ? '#4a1a22' : colr) + T(x + 18, PF, 305, f, `font-size="15" font-weight="700" fill="${dead ? '#c98a95' : '#fff'}" text-anchor="middle"`);
    o += front(x + 4, PF + .1, 28, 276, 18, '#05070b', 'stroke="#2a3142" stroke-width="1"') + (dead ? T(x + 18, PF, 281, 'NO POWER', 'font-size="6.5" font-weight="700" fill="#ff6b7c" text-anchor="middle" class="mono"') : T(x + 18, PF, 279, draw[f].toFixed(1), 'font-size="13" font-weight="700" fill="#ff4b3e" text-anchor="middle" class="mono" style="filter:drop-shadow(0 0 3px #ff4b3e)"'));
    o += front(x + 6, PF + .1, 24, 160, 1.5, '#3a4560') + T(x + 18, PF, 262, 'bank 1', 'font-size="7" fill="#8a96ad" text-anchor="middle"') + T(x + 18, PF, 148, 'bank 2', 'font-size="7" fill="#8a96ad" text-anchor="middle"');
    o += front(x + 11, PF + .1, 14, 30, 14, '#0b0f18') + front(x + 13, PF + .2, 10, dead ? 31 : 37, 6, dead ? '#ff5468' : '#8a96ad');
    feedLbl += T(x + 18, PF, 14, 'Feed ' + f, `font-size="10" font-weight="700" text-anchor="middle" fill="${f === 'A' ? '#ff7b8c' : '#8fb6ff'}" class="lbl"`);
    oz.forEach((z, i) => {
      const k = f.toLowerCase() + (i + 1), used = [1, 2].some(n => s.psu[n] && s.psu[n].o === k);
      let b = front(x + 5, PF + .1, 26, z, 28, '#0a0d15', `stroke="${dead ? '#ff5468' : '#3d4863'}" stroke-width="1.3"`);
      b += used ? front(x + 6, PF + .6, 24, z + 2, 24, '#1a1e27') + [0, 1, 2].map(j => front(x + 9, PF + .7, 18, z + 6 + j * 6, 1.5, '#2c323f')).join('')
        : front(x + 8, PF + .2, 20, z + 4, 20, '#1b2130') + front(x + 11, PF + .3, 3, z + 8, 7, '#000') + front(x + 22, PF + .3, 3, z + 8, 7, '#000') + front(x + 16, PF + .3, 4, z + 17, 4, '#000');
      o += !racked ? b : hit('out:' + k, `Feed ${f} outlet ${i + 1}${used ? ', in use' : ''}${dead ? ', no power (breaker tripped)' : ''}`, b, !!pick && pick.startsWith('psu') && !used, rectF(x + 5, PF, 26, z, 28, 3));
    });
  });
  o += frame(V) + T(312, D, H - 18, 'OFFICE · VLAN 10', 'font-size="11" font-weight="700" fill="#8fb6ff" text-anchor="middle" class="mono"') + T(474, D, H - 18, 'MGMT · VLAN 99', 'font-size="11" font-weight="700" fill="#ffc861" text-anchor="middle" class="mono"') + feedLbl;
  o += `<g pointer-events="none">${cables}</g>` + overlays;
  if (!racked) o += note(C(400, F, 0)[0], 236, 280, ['Nothing to plug in yet.', 'Mount the server in the rack first.']);
  return `<svg class="cz" viewBox="0 0 800 500" role="group" aria-label="Back of the rack: power feeds, server sockets and switch ports">${cdefs}${o}</svg>`;
}

/* ---------- the room: isometric server room ---------- */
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

const RACK = {x:5, y:1.6, w:.9, d:1.2, h:2.5}, BENCH = {x:.35, y:1.9, w:1.4, d:3.4}, CART = {x:8.4, y:3.6, w:.6, d:.6};
const SPOTS = {door:[8.6, 1.15], hall:[6.4, 4.2], bench:[2.4, 3.7], board:[1.35, 6.75], rack:[5.45, 3.75], side:[7.1, 1.45], back:[5.45, .82], console:[7.9, 4.9]};
const LOOK = {bench:[1.05, 3.6], rack:[5.45, 2.2], back:[5.45, 2.2], console:[8.7, 3.9], board:[0, 6.5]}; // what he turns to face on arrival
const PLACES = [
  {id:'bench', name:'Bench', done:s => dimms(s) === 2 && diskCount(s) === 2},
  {id:'rack', name:'Rack', done:s => !!s.rack},
  {id:'back', name:'Back of rack', done:s => !!(s.psu[1] && s.psu[2] && s.net.nic && s.net.mgmt)},
  {id:'console', name:'Console', done:s => !!s.raid && up(s)},
  {id:'board', name:'Help board', done:() => false}
];
const ICONS = {
  room:'<path d="M5 21V4.5A1.5 1.5 0 0 1 6.5 3h11A1.5 1.5 0 0 1 19 4.5V21M3 21h18M14.5 12.5h.01"/>',
  bench:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3.5 17.5a1.4 1.4 0 0 0 2 2l5.8-5.8a4 4 0 0 0 5.4-5.4l-2.6 2.6-2-.4-.4-2z"/>',
  rack:'<rect x="4" y="3" width="16" height="7" rx="1.5"/><rect x="4" y="14" width="16" height="7" rx="1.5"/><path d="M8 6.5h.01M8 17.5h.01M12 6.5h4M12 17.5h4"/>',
  back:'<path d="M9 3v5M15 3v5M6.5 8h11v3a5.5 5.5 0 0 1-11 0zM12 16.5V21"/>',
  console:'<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4M7 8.5l2.5 2-2.5 2M11.5 12.5h4"/>',
  board:'<rect x="5" y="4" width="14" height="17" rx="1.5"/><path d="M9 4V3h6v1M9 12.5l2 2 4-4"/>',
  progress:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  missions:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  disk:'<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="11" r="3.5"/><path d="M12 11h.01M8.5 18h3"/>',
  feed:'<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
  fix:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3.5 17.5a1.4 1.4 0 0 0 2 2l5.8-5.8a4 4 0 0 0 5.4-5.4l-2.6 2.6-2-.4-.4-2z"/>'
};
const ico = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k] || ICONS.room}</svg>`;
const NAMES = {bench:'The bench', rack:'The rack, front', back:'The back of the rack', console:'The console'};
const newHero = () => ({x:SPOTS.door[0], y:SPOTS.door[1], face:-1, sx:-1, back:false, phase:0, speed:0, hx:0, hy:0});
let hero = newHero(), walking = null;

function benchArt(s){
  const B = BENCH, top = .9, legs = [[B.x + .06, B.y + .06], [B.x + B.w - .14, B.y + .06], [B.x + .06, B.y + B.d - .14], [B.x + B.w - .14, B.y + B.d - .14]];
  const wood = {t:'#caa66d', l:'#a6814c', r:'#8a683a', s:'rgba(40,25,10,.35)'};
  let o = shadow(B.x, B.y, B.w, B.d);
  o += legs.map(([x, y]) => box(x, y, 0, .08, .08, top, {t:'#4a4f5c', l:'#3a3f4a', r:'#2c3038'})).join('');
  o += box(B.x + .1, B.y + .2, .26, B.w - .2, B.d - .4, .05, {t:'#8d7048', l:'#735a37', r:'#5f4a2c'}); // lower shelf
  o += box(B.x + .25, B.y + .5, .31, .5, .7, .22, {t:'#c99a3e', l:'#a77d2c', r:'#8b6622'}); // spare-parts crate
  o += box(B.x, B.y, top, B.w, B.d, .08, wood);
  o += quadT(B.x + .08, B.y + .1, B.x + B.w - .08, B.y + B.d - .1, top + .081, '#3e6ea6'); // ESD mat
  const z = top + .085;
  // clutter: anti-static bags, a screwdriver set, a label printer, cable ties, and a desk lamp
  o += quadT(.5, 1.98, .86, 2.36, z + .001, '#aeb6c4', 'stroke="#8b94a5" stroke-width=".8"') + quadT(.58, 2.08, .94, 2.42, z + .002, '#e3a3b3', 'stroke="#c47f91" stroke-width=".8"');
  o += box(1.0, 2.0, z, .3, .22, .04, {t:'#1b2030', l:'#141824', r:'#0f121b'}) + ['#d8443a', '#e8b931', '#3a7bf0', '#43d69a'].map((c, i) => quadT(1.03 + i * .065, 2.04, 1.07 + i * .065, 2.18, z + .041, c)).join('');
  o += box(1.32, 4.98, z, .26, .22, .12, {t:'#e8eaef', l:'#c3c8d1', r:'#a9afba', s:'#8b919c'}) + quadL(1.38, 5.201, z + .03, 1.52, z + .05, '#fff') + glowDot(P(1.54, 5.201, z + .09), true, '#43d69a', 1.2);
  o += [0, 1, 2, 3].map(i => line3(P(.5 + i * .02, 5.02 + i * .03, z + .005), P(.86 + i * .02, 5.1 + i * .03, z + .005), i % 2 ? '#f1f3f6' : '#151a24', 1.2)).join('');
  const lb = P(1.5, 2.12, z + .02), le = P(1.42, 2.2, z + .72), lh = P(1.26, 2.5, z + .66);
  o += `<ellipse cx="${lb[0].toFixed(1)}" cy="${lb[1].toFixed(1)}" rx="7" ry="3.5" fill="#262d3d"/>` + line3(lb, le, '#3a4560', 2.4) + line3(le, lh, '#3a4560', 2.4);
  o += `<path d="M${(lh[0] - 7).toFixed(1)} ${(lh[1] - 3).toFixed(1)} L${(lh[0] + 6).toFixed(1)} ${(lh[1] - 5).toFixed(1)} L${(lh[0] + 5).toFixed(1)} ${(lh[1] + 4).toFixed(1)} L${(lh[0] - 5).toFixed(1)} ${(lh[1] + 5).toFixed(1)}Z" fill="#2a3246"/><ellipse cx="${lh[0].toFixed(1)}" cy="${(lh[1] + 4.6).toFixed(1)}" rx="5" ry="1.6" fill="#fff3cf" style="filter:drop-shadow(0 0 4px #ffe6a8)"/>`;
  if (!s.rack) {
    const X = B.x + .25, Y = B.y + .55, W = .9, D = 1.75, Hh = .25;
    o += box(X, Y, z, W, D, Hh, {t:'#c5cedb', l:'#9aa6b8', r:'#7d899c', s:'#5b667b'});
    const zt = z + Hh + .002;
    o += quadT(X + .05, Y + .05, X + W - .05, Y + D - .05, zt, '#1d4a30'); // board (lid off)
    o += [0,1,2,3].map(i => quadT(X + .1 + i * .19, Y + .14, X + .23 + i * .19, Y + .27, zt + .001, '#151a24')).join(''); // fans
    o += quadT(X + .36, Y + .8, X + .54, Y + .98, zt + .001, '#a5b0c2'); // CPU
    const slotX = {A2:.12, A1:.22, B1:.64, B2:.74};
    for (const k in slotX) {
      const sx = X + slotX[k];
      o += quadT(sx, Y + .6, sx + .05, Y + 1.25, zt + .002, s.ram[k] ? '#2f9a5f' : '#0d1119');
      if (s.ram[k]) o += quadL(sx, Y + 1.25, zt, sx + .05, zt + .06, '#d6b04a');
    }
    o += quadT(X + .06, Y + 1.45, X + W - .06, Y + D - .08, zt + .001, '#26324a'); // drive cage
    o += [0,1,2,3,4,5,6,7].map(i => quadL(X + .05 + i * .06, Y + D, z + .03, X + .1 + i * .06, z + .22, i > 3 ? '#3a4358' : s.disks[i] ? '#6a7690' : '#10151f')).join('') + quadL(X + .55, Y + D, z + .03, X + W - .08, z + .22, '#56627b'); // eight slim bays and a vent on the front
  } else {
    o += box(B.x + .45, B.y + 1.2, z, .5, .12, .02, {t:'#d8443a', l:'#b23a32', r:'#922f28'}); // screwdriver
  }
  // parts still to fit, laid out on the mat
  const tx = B.x + .3, ty = B.y + 2.55;
  for (let i = 0; i < 2 - dimms(s); i++) o += box(tx + i * .12, ty, z, .06, .45, .02, {t:'#2f9a5f', l:'#1f7a4c', r:'#176039'});
  for (let i = 0; i < 2 - diskCount(s); i++) o += box(tx + .42 + i * .3, ty + .05, z, .22, .3, .06, {t:'#6a7690', l:'#4e5870', r:'#3c4459'});
  const lp2 = P(1.0, 3.0, z + .26);
  o += `<ellipse cx="${lp2[0].toFixed(1)}" cy="${lp2[1].toFixed(1)}" rx="70" ry="34" fill="url(#lampg)" pointer-events="none"/>`;
  return o;
}

function rackArt(s){
  const R = RACK, fy = R.y + R.d, on = up(s);
  let o = shadow(R.x, R.y, R.w, R.d);
  o += box(R.x, R.y, 0, R.w, R.d, R.h, {t:'#34405e', l:'#1c2437', r:'#141a29', s:'#0a0e18'});
  o += [1,2,3,4,5,6].map(i => quadR(R.x + R.w, R.y + .1 + i * .15, .35, R.y + .14 + i * .15, 2.2, '#10151f')).join(''); // side vents
  o += quadL(R.x + .06, fy, .12, R.x + R.w - .06, R.h - .1, '#0b0f19'); // the open front
  const u0 = .22, uh = 2.08 / 12, uz = u => u0 + (u - 1) * uh;
  for (let u = 1; u <= 12; u++) o += quadL(R.x + .1, fy, uz(u) + .01, R.x + R.w - .1, uz(u) + uh - .01, '#141a28'); // blanking panels
  o += quadL(R.x + .1, fy, uz(12) + .01, R.x + R.w - .1, uz(12) + uh - .01, '#2a3550'); // switch
  ['p1','p2','p3','p4'].forEach((k, i) => { o += glowDot(P(R.x + .2 + i * .1, fy, uz(12) + uh * .55), on && (s.net.nic === k || s.net.mgmt === k), '#43d69a', 2.2); });
  o += glowDot(P(R.x + .72, fy, uz(12) + uh * .55), on && (s.net.nic === 'p24' || s.net.mgmt === 'p24'), '#43d69a', 2.2);
  if (s.rack) {
    const u = POS[s.rack].u;
    o += quadL(R.x + .1, fy, uz(u) + .01, R.x + R.w - .1, uz(u + 1) + uh - .01, '#56627e');
    o += [0,1,2,3,4,5,6,7].map(i => quadL(R.x + .12 + i * .055, fy, uz(u) + .05, R.x + .16 + i * .055, uz(u + 1) + uh - .05, i > 3 ? '#252c3d' : s.disks[i] ? '#56627e' : '#10141d')).join('');
    o += glowDot(P(R.x + .76, fy, uz(u + 1) + uh * .4), on, '#6aa6ff', 2.6);
    if (s.diskFail) o += glowDot(P(R.x + .33, fy, uz(u) + .1), true, '#ffb547', 2.2);
  }
  o += [0,1,2,3,4].map(i => quadT(R.x + .12 + i * .15, R.y + .2, R.x + .18 + i * .15, R.y + R.d - .2, R.h + .001, '#273149')).join(''); // roof vents
  return o;
}

function cartArt(s){
  const C = CART, on = up(s);
  let o = shadow(C.x, C.y, C.w, C.d);
  o += [[0,0],[C.w,0],[0,C.d],[C.w,C.d]].map(([a, b]) => { const p = P(C.x + a, C.y + b, .04); return `<ellipse cx="${p[0]}" cy="${p[1]}" rx="4" ry="2.5" fill="#0b0f18"/>`; }).join('');
  o += box(C.x, C.y, .06, C.w, C.d, .06, {t:'#3a4560', l:'#2a3348', r:'#1f2638'});
  o += box(C.x + .26, C.y + .26, .12, .08, .08, .85, {t:'#5a6680', l:'#465169', r:'#353e52'});
  o += box(C.x, C.y, .95, C.w, C.d, .05, {t:'#4a5671', l:'#36405a', r:'#2a3247'});
  o += box(C.x + .1, C.y + .3, 1.0, .4, .2, .02, {t:'#1a1f2b', l:'#12161f', r:'#0d1017'}); // keyboard
  o += box(C.x + .02, C.y + .14, 1.02, .56, .06, .42, {t:'#2a3246', l:'#1a2030', r:'#121722', s:'#0a0d15'}); // monitor
  o += quadL(C.x + .06, C.y + .2, 1.06, C.x + .54, 1.4, on ? '#0b2a3d' : '#05070c');
  if (on) o += [0,1,2,3].map(i => quadL(C.x + .1, C.y + .2, 1.33 - i * .06, C.x + .1 + [.32,.4,.26,.36][i], 1.345 - i * .06, s.lost ? '#ff6b7c' : '#43d69a')).join('');
  return o;
}

function carryArt(){ // what he's holding, in his hands
  if (hold === 'dimm') return '<g class="carry"><rect x="2" y="-36" width="24" height="7" rx="1" fill="#2f8f5a" stroke="#174d31"/><rect x="2" y="-30.5" width="24" height="1.6" fill="#d6b04a"/><rect x="6" y="-35" width="4" height="3" fill="#0d1712"/><rect x="13" y="-35" width="4" height="3" fill="#0d1712"/><rect x="20" y="-35" width="4" height="3" fill="#0d1712"/></g>';
  if (hold === 'disk') return '<g class="carry"><rect x="4" y="-40" width="17" height="13" rx="2" fill="#6a7690" stroke="#3a4358"/><rect x="7" y="-37" width="10" height="5" fill="#e6eaf1"/></g>';
  if (hold === 'server') return '<g class="carry"><rect x="-21" y="-44" width="46" height="14" rx="2" fill="#56627b" stroke="#2a3246"/><rect x="-19" y="-42" width="20" height="10" fill="#2a3142"/><rect x="3" y="-42" width="20" height="10" fill="#3a4560" stroke="#2a3246" stroke-width=".8"/><circle cx="21" cy="-37" r="1.6" fill="#6aa6ff"/></g>';
  return '';
}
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

/* ---------- props: things that make it feel like a real room (none of them clickable) ---------- */
const SHELF = {x:.02, y:.42, w:.43, d:1.3}, TROLLEY = {x:6.35, y:6.3, w:.8, d:.5}, CRATE = {x:2.6, y:6.3, w:.75, d:.65}, CHAIR = {x:9.1, y:3.0, w:.4, d:.4}, BIN = {x:7.34, y:.44, w:.28, d:.28};
const PROPS = [SHELF, TROLLEY, CRATE, CHAIR, BIN];
function cyl(cx, cy, r, h, side, top, z0 = 0, x = ''){ // an upright cylinder
  const a = P(cx, cy, z0), b = P(cx, cy, z0 + h), rx = r * 53.7, ry = r * 26.9;
  return `<path d="M${(a[0] - rx).toFixed(1)} ${b[1].toFixed(1)} L${(a[0] - rx).toFixed(1)} ${a[1].toFixed(1)} A${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 0 ${(a[0] + rx).toFixed(1)} ${a[1].toFixed(1)} L${(a[0] + rx).toFixed(1)} ${b[1].toFixed(1)} Z" fill="${side}"/><ellipse cx="${b[0].toFixed(1)}" cy="${b[1].toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${top}" ${x}/>`;
}
const line3 = (a, b, col, w = 1.6, x = '') => `<path d="M${a[0].toFixed(1)} ${a[1].toFixed(1)} L${b[0].toFixed(1)} ${b[1].toFixed(1)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" fill="none" ${x}/>`;
const soft = (x, y, w, d, o = .26) => quadT(x + .06, y + .08, x + w + .2, y + d + .18, 0, `rgba(0,0,0,${o})`, 'filter="url(#sb)"');
const onFloor = (p, inner) => `<g transform="matrix(.894,.447,-.894,.447,${p[0].toFixed(1)},${p[1].toFixed(1)})">${inner}</g>`;

function wallDecor(s){
  let o = '';
  // panel seams and a little shading where the walls meet the floor
  for (const x of [2, 4, 6]) o += line3(P(x, .001, .14), P(x, .001, 3), 'rgba(0,0,0,.16)', 1) + line3(P(x + .03, .001, .14), P(x + .03, .001, 3), 'rgba(255,255,255,.05)', 1);
  for (const y of [2, 4, 6]) o += line3(P(.001, y, .14), P(.001, y, 3), 'rgba(0,0,0,.16)', 1) + line3(P(.001, y + .03, .14), P(.001, y + .03, 3), 'rgba(255,255,255,.05)', 1);
  o += quadR(.001, 0, .14, 8, .42, 'rgba(0,0,0,.06)') + quadR(.001, 0, .14, 8, .26, 'rgba(0,0,0,.06)') + quadL(0, .001, .14, 10, .42, 'rgba(0,0,0,.06)') + quadL(0, .001, .14, 10, .26, 'rgba(0,0,0,.06)');
  o += quadR(.002, 0, .13, 8, .15, 'rgba(0,0,0,.25)') + quadL(0, .002, .13, 10, .15, 'rgba(0,0,0,.25)'); // skirting edge
  // ceiling lights washing down the walls
  o += [[2, 'R'], [6.4, 'R'], [3.2, 'L'], [6.6, 'L']].map(([v, w]) => (w === 'R' ? onRight : onLeft)(w === 'R' ? P(v, .001, 2.75) : P(.001, v, 2.75), '<ellipse rx="78" ry="46" fill="url(#wash)"/>')).join('');
  // wall-mounted comms cabinet with a patch panel, a switch and blinking lights
  const C = {x:5.95, z:.95, w:.8, d:.34, h:1.15}, fy = C.d + .001;
  o += box(C.x, 0, C.z, C.w, C.d, C.h, {t:'#3a4560', l:'#222a3c', r:'#181f2e', s:'#0a0e18'});
  o += quadL(C.x + .05, fy, C.z + .05, C.x + C.w - .05, C.z + C.h - .05, '#0a0e17');
  [0, 1, 2].forEach(r => {
    const z0 = C.z + .86 - r * .22;
    o += quadL(C.x + .08, fy + .001, z0, C.x + C.w - .08, z0 + .12, r === 1 ? '#2a3550' : '#1a2132');
    for (let i = 0; i < 7; i++) o += blinkDot(P(C.x + .13 + i * .09, fy + .002, z0 + .06), true, (i + r) % 4 === 0 ? '#ffb547' : r === 1 ? '#6aa6ff' : '#43d69a', 1.4, r * 7 + i);
  });
  [['#3a7bf0', .16], ['#e8b931', .29], ['#ff5468', .43], ['#3a7bf0', .56], ['#43d69a', .68]].forEach(([c, dx]) => { o += `<path d="M${P(C.x + dx, fy + .003, C.z + .86)} Q${P(C.x + dx + .05, fy + .05, C.z + .75)} ${P(C.x + dx + .04, fy + .003, C.z + .76)}" stroke="${c}" stroke-width="1.6" fill="none"/>`; });
  // a rack-mount UPS in the bottom of the cabinet
  o += quadL(C.x + .08, fy + .001, C.z + .08, C.x + C.w - .08, C.z + .32, '#262e40') + quadL(C.x + .13, fy + .002, C.z + .17, C.x + .36, C.z + .26, '#0d2a3a') + quadL(C.x + .15, fy + .003, C.z + .2, C.x + .3, C.z + .23, '#43d69a');
  o += glowDot(P(C.x + .48, fy + .002, C.z + .22), true, '#43d69a', 1.4) + onRight(P(C.x + .52, fy + .002, C.z + .17), '<text font-size="5.5" font-weight="700" fill="#93a3bf" font-family="IBM Plex Mono,monospace">UPS</text>');
  o += quadL(C.x + .035, fy + .004, C.z + .035, C.x + C.w - .035, C.z + C.h - .035, 'rgba(150,190,255,.06)', 'stroke="#5d6984" stroke-width="1.2"'); // glass door
  o += quadL(C.x + C.w - .13, fy + .005, C.z + .4, C.x + C.w - .1, C.z + .62, '#9aa6bb');
  ['#3a7bf0', '#e8b931', '#3a7bf0'].forEach((c, i) => { o += line3(P(C.x + .25 + i * .08, .16, C.z + C.h), P(C.x + .25 + i * .08, .16, 2.55), c, 1.8); }); // up into the tray
  // air-con unit high on the left wall, with a slowly moving louvre and airflow
  const A = {y:2.45, z:2.12, d:1.85};
  o += box(0, A.y, A.z, .3, A.d, .4, {t:'light-dark(#f4f6fa,#d4dbe6)', l:'light-dark(#d6dce6,#a3adbd)', r:'light-dark(#e7ebf1,#bdc6d4)', s:'light-dark(#a6b0c0,#717d91)'});
  for (let i = 0; i < 9; i++) o += line3(P(.301, A.y + .2 + i * .17, A.z + .3), P(.301, A.y + .28 + i * .17, A.z + .3), 'light-dark(#b8c1cf,#8b95a7)', 1.2);
  o += quadR(.302, A.y + .1, A.z + .03, A.y + A.d - .1, A.z + .09, 'light-dark(#5d6678,#3c4456)');
  o += `<g class="louv">${quadR(.31, A.y + .12, A.z + .01, A.y + A.d - .12, A.z + .06, 'light-dark(#c7ced9,#9aa4b6)')}</g>`;
  o += glowDot(P(.303, A.y + A.d - .18, A.z + .22), true, '#43d69a', 1.5);
  [2.85, 3.35, 3.85].forEach((y, i) => { o += `<path class="air" style="animation-delay:-${(i * .55).toFixed(2)}s" d="M${P(.38, y, A.z - .02)} Q${P(.85, y + .05, 2.0)} ${P(1.25, y + .22, 1.5)}" stroke="light-dark(#6f9de0,#a9cbff)" stroke-width="1.7" fill="none" stroke-dasharray="5 9" stroke-linecap="round"/>`; });
  o += box(0, 4.38, .14, .06, .12, A.z - .14, {t:'light-dark(#eef1f6,#c3cbd8)', l:'light-dark(#d6dce6,#a3adbd)', r:'light-dark(#e3e8ef,#b3bccb)'}); // pipe trunking
  // cable ladder from the wall tray onto the rack
  const lx0 = 5.26, lx1 = 5.64, lz = 2.62;
  o += box(lx0, .32, lz - .05, .04, 1.3, .05, {t:'#9aa5b8', l:'#7a8599', r:'#5f6a7d'}) + box(lx1 - .04, .32, lz - .05, .04, 1.3, .05, {t:'#9aa5b8', l:'#7a8599', r:'#5f6a7d'});
  for (let y = .42; y < 1.6; y += .24) o += quadT(lx0, y, lx1, y + .035, lz + .001, '#8e99ad');
  ['#3a7bf0', '#e8b931', '#ff5468'].forEach((c, i) => { const x = lx0 + .1 + i * .09; o += `<path d="M${P(x, .18, lz + .03)} L${P(x, 1.6, lz + .03)} Q${P(x, 1.68, lz + .03)} ${P(x, 1.68, RACK.h)}" stroke="${c}" stroke-width="2" fill="none" stroke-linejoin="round"/>`; });
  // fire extinguisher and its sign, by the door
  o += quadL(7.48, .001, 1.24, 7.76, 1.5, '#c62d2d') + onRight(P(7.51, .002, 1.42), '<text font-size="7.5" font-weight="700" fill="#fff" font-family="IBM Plex Sans,sans-serif">FIRE</text>');
  o += quadL(7.56, .001, .5, 7.68, 1.1, 'light-dark(#7b8699,#3a4560)');
  o += cyl(7.62, .1, .075, .58, '#c62d2d', '#e04848', .44) + cyl(7.62, .1, .03, .07, '#222833', '#2e3542', 1.02);
  o += `<path d="M${P(7.64, .1, 1.07)} Q${P(7.78, .2, 1.0)} ${P(7.72, .18, .62)}" stroke="#1b2030" stroke-width="2" fill="none"/>`;
  return o;
}

function floorDecor(s){
  let o = '';
  o += quadT(0, 0, .2, 8, .0006, 'rgba(0,0,0,.10)') + quadT(0, 0, .45, 8, .0006, 'rgba(0,0,0,.06)') + quadT(0, 0, 10, .2, .0006, 'rgba(0,0,0,.10)') + quadT(0, 0, 10, .45, .0006, 'rgba(0,0,0,.06)');
  o += quadT(0, 0, 10, 8, .0007, 'url(#sheen)');
  for (const [x, y, rx] of [[2.2, 5.3, 130], [7.8, 2.3, 140]]) { const p = P(x, y); o += `<ellipse cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" rx="${rx}" ry="${rx / 2}" fill="url(#pool)"/>`; }
  // keep-clear box in front of the rack
  o += quadT(4.85, 2.92, 6.05, 3.98, .0012, 'none', 'stroke="#e8b931" stroke-width="2.2" stroke-dasharray="8 5" opacity=".85"');
  o += onFloor(P(5.5, 3.42, .0013), '<g font-size="11" font-weight="700" letter-spacing="1.2" fill="#e8b931" opacity=".85" font-family="IBM Plex Mono,monospace" text-anchor="middle"><text>KEEP</text><text y="13">CLEAR</text></g>');
  if (up(s)) { const p = P(5.45, 3.1); o += `<ellipse class="ledglow" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" rx="62" ry="26" fill="url(#ledg)"/>`; }
  return o;
}

function propItems(s){
  const it = (b, html) => ({d:b.x + b.w / 2 + b.y + b.d / 2, html:`<g data-d="${(b.x + b.w / 2 + b.y + b.d / 2).toFixed(2)}" data-b="${b.x},${b.y},${(b.x + b.w).toFixed(2)},${(b.y + b.d).toFixed(2)}" aria-hidden="true">${html}</g>`});
  const out = [];
  // steel shelving with labelled boxes
  { const S = SHELF, grey = {t:'#8d98ab', l:'#6c778a', r:'#566174'};
    let o = soft(S.x, S.y, S.w, S.d, .2);
    for (const [x, y] of [[S.x, S.y], [S.x, S.y + S.d - .04]]) o += box(x, y, 0, .04, .04, 2.0, grey);
    const crates = [['#c99a3e', '#a77d2c', '#8b6622', 'CABLES'], ['#3a6fc4', '#2c579c', '#22457c', 'SPARES'], ['#4b5568', '#394254', '#2c3342', 'LABELS'], ['#c99a3e', '#a77d2c', '#8b6622', 'RJ45'], ['#2f9a5f', '#237a4b', '#1b5f3a', 'PSU'], ['#c99a3e', '#a77d2c', '#8b6622', 'TOOLS']];
    [.08, .62, 1.16, 1.7].forEach((z, k) => {
      o += box(S.x, S.y, z, S.w, S.d, .03, grey);
      if (k < 3) [0, 1].forEach(j => { const c = crates[k * 2 + j], y = S.y + .08 + j * .62, h = .3 - (k === 2 ? .06 : 0);
        o += box(S.x + .04, y, z + .03, .34, .52, h, {t:c[0], l:c[1], r:c[2]});
        o += quadR(S.x + .381, y + .12, z + .03 + h * .35, y + .4, z + .03 + h * .75, '#eef1f6');
        o += onLeft(P(S.x + .382, y + .38, z + .03 + h * .6), `<text font-size="5.5" font-weight="700" fill="#1b2235" font-family="IBM Plex Mono,monospace">${c[3]}</text>`); });
      if (k === 3) o += cyl(S.x + .22, S.y + .35, .14, .1, '#2a5fc7', '#163a80', z + .03) + cyl(S.x + .22, S.y + .35, .06, .1, '#0b1224', '#0b1224', z + .031) + cyl(S.x + .22, S.y + .9, .13, .09, '#e8b931', '#9c7a12', z + .03);
    });
    for (const [x, y] of [[S.x + S.w - .04, S.y], [S.x + S.w - .04, S.y + S.d - .04]]) o += box(x, y, 0, .04, .04, 2.0, grey);
    out.push(it(S, o)); }
  // a parts trolley: spare disks, a cable reel and a toolbox
  { const T = TROLLEY, x1 = T.x + T.w, y1 = T.y + T.d, steel = {t:'#a7b2c4', l:'#7f8ba0', r:'#6a768b', s:'#4f5a6e'};
    let o = soft(T.x, T.y, T.w, T.d, .22);
    for (const [x, y] of [[T.x + .04, T.y + .04], [x1 - .04, T.y + .04], [T.x + .04, y1 - .04], [x1 - .04, y1 - .04]]) { const w = P(x, y, .03); o += `<circle cx="${w[0].toFixed(1)}" cy="${w[1].toFixed(1)}" r="2.6" fill="#0b0f18"/>`; }
    for (const [x, y] of [[T.x + .02, T.y + .02], [x1 - .05, T.y + .02]]) o += box(x, y, .06, .03, .03, .62, steel);
    o += box(T.x, T.y, .14, T.w, T.d, .04, steel) + box(T.x + .08, T.y + .08, .18, .34, .26, .16, {t:'#d8443a', l:'#b23a32', r:'#922f28', s:'#6e221d'}) + quadL(T.x + .2, T.y + .341, .24, T.x + .3, .27, '#e8eef8');
    o += box(T.x, T.y, .6, T.w, T.d, .04, steel);
    o += box(T.x + .06, T.y + .08, .64, .3, .32, .08, {t:'#6a7690', l:'#4e5870', r:'#3c4459'}) + box(T.x + .08, T.y + .1, .72, .26, .28, .06, {t:'#7a86a0', l:'#5a6580', r:'#47506a'});
    o += cyl(T.x + .58, T.y + .25, .14, .12, '#2a5fc7', '#1c4aa8', .64) + cyl(T.x + .58, T.y + .25, .06, .12, '#0b1224', '#0b1224', .641);
    for (const [x, y] of [[T.x + .02, y1 - .05], [x1 - .05, y1 - .05]]) o += box(x, y, .06, .03, .03, .62, steel);
    o += line3(P(x1 - .02, T.y + .1, .66), P(x1 + .06, T.y + .1, .92), '#5f6a7d', 2.2) + line3(P(x1 + .06, T.y + .1, .92), P(x1 + .06, y1 - .1, .92), '#5f6a7d', 2.2) + line3(P(x1 + .06, y1 - .1, .92), P(x1 - .02, y1 - .1, .66), '#5f6a7d', 2.2);
    out.push(it({x:T.x, y:T.y, w:T.w + .08, d:T.d}, o)); }
  // the box the server came in, open, with its foam
  { const B = CRATE, h = .42, x1 = B.x + B.w, y1 = B.y + B.d; const card = {t:'#c9995c', l:'#b0824a', r:'#94693a', s:'rgba(60,35,10,.4)'};
    let o = soft(B.x, B.y, B.w, B.d, .24);
    o += poly([P(B.x, B.y, h), P(x1, B.y, h), P(x1, B.y - .05, h + .3), P(B.x, B.y - .05, h + .3)], '#a77b45', 'stroke="rgba(60,35,10,.4)" stroke-width="1"'); // back flap
    o += poly([P(B.x, B.y, h), P(B.x, y1, h), P(B.x - .05, y1, h + .3), P(B.x - .05, B.y, h + .3)], '#b8894f', 'stroke="rgba(60,35,10,.4)" stroke-width="1"'); // left flap
    o += quadT(B.x, B.y, x1, y1, h, '#5b4022');
    o += box(B.x + .06, B.y + .06, h - .14, B.w - .12, .16, .14, {t:'#f2f4f7', l:'#d8dde5', r:'#c5ccd6'}) + box(B.x + .06, y1 - .22, h - .14, B.w - .12, .16, .14, {t:'#f2f4f7', l:'#d8dde5', r:'#c5ccd6'});
    o += quadL(B.x, y1, 0, x1, h, card.l, `stroke="${card.s}" stroke-width="1"`) + quadR(x1, B.y, 0, y1, h, card.r, `stroke="${card.s}" stroke-width="1"`);
    o += quadL(B.x + .32, y1 + .001, 0, B.x + .42, h, 'rgba(255,255,255,.18)');
    o += quadL(B.x + .08, y1 + .002, .12, B.x + .28, .3, '#f4f5f7') + onRight(P(B.x + .1, y1 + .003, .24), '<text font-size="5.5" font-weight="700" fill="#1b2235" font-family="IBM Plex Mono,monospace">CX-2</text>');
    o += poly([P(B.x, y1, h), P(x1, y1, h), P(x1, y1 + .28, h - .14), P(B.x, y1 + .28, h - .14)], '#c99a5e', 'stroke="rgba(60,35,10,.4)" stroke-width="1"'); // front flap, folded out
    o += poly([P(x1, B.y, h), P(x1, y1, h), P(x1 + .28, y1, h - .14), P(x1 + .28, B.y, h - .14)], '#a97d47', 'stroke="rgba(60,35,10,.4)" stroke-width="1"'); // right flap, folded out
    out.push(it({x:B.x, y:B.y, w:B.w + .28, d:B.d + .28}, o)); }
  // office chair by the console
  { const C = CHAIR, cx = C.x + C.w / 2, cy = C.y + C.d / 2; let o = soft(C.x, C.y, C.w, C.d, .2);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; o += line3(P(cx, cy, .06), P(cx + Math.cos(a) * .22, cy + Math.sin(a) * .22, .04), '#1b2030', 2.4) + `<circle cx="${P(cx + Math.cos(a) * .22, cy + Math.sin(a) * .22, .02)[0].toFixed(1)}" cy="${P(cx + Math.cos(a) * .22, cy + Math.sin(a) * .22, .02)[1].toFixed(1)}" r="2" fill="#0b0f18"/>`; }
    o += cyl(cx, cy, .025, .38, '#7d889c', '#9aa5b8', .06);
    o += box(C.x + .02, C.y + .02, .44, C.w - .04, C.d - .04, .07, {t:'#2b3a5e', l:'#1f2b47', r:'#182238'});
    o += box(C.x + C.w - .07, C.y + .04, .55, .05, C.d - .08, .45, {t:'#2b3a5e', l:'#1f2b47', r:'#243150'});
    o += line3(P(C.x + C.w - .05, cy, .5), P(C.x + C.w - .05, cy, .56), '#1b2030', 3);
    out.push(it(C, o)); }
  // bin by the door
  { const B = BIN; let o = soft(B.x, B.y, B.w, B.d, .18);
    o += cyl(B.x + .14, B.y + .14, .13, .4, 'light-dark(#5d6880,#3a4560)', 'light-dark(#2a3142,#141a28)', 0, 'stroke="light-dark(#7d889c,#56627c)" stroke-width="1.5"');
    { const q = P(B.x + .12, B.y + .13, .43); o += `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="3.4" fill="#eef1f6" stroke="#b9c2d0" stroke-width=".8"/><path d="M${(q[0] - 2).toFixed(1)} ${(q[1] - .5).toFixed(1)} l2 1.4 l1.6 -1.8" stroke="#b9c2d0" stroke-width=".7" fill="none"/>`; }
    out.push(it(B, o)); }
  return out;
}

/* ---------- life: a real clock, and the man fidgets when he's left standing ---------- */
function clockHands(){
  const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, h = d.getHours() % 12 + m / 60;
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

function room(s){
  // floor
  let floor = '';
  for (let x = 0; x < 10; x++) for (let y = 0; y < 8; y++) floor += quadT(x, y, x + 1, y + 1, 0, (x + y) % 2 ? 'var(--fA)' : 'var(--fB)', 'stroke="var(--edge)" stroke-opacity=".35" stroke-width=".8"');
  for (let x = 4; x < 7; x++) floor += quadT(x + .02, 3.02, x + .98, 3.98, .001, 'url(#perf)');
  floor += quadL(0, 8, -.28, 10, 0, 'var(--edge)') + quadR(10, 0, -.28, 8, 0, 'var(--edge)');
  const lp = P(5, 4);
  floor += `<ellipse cx="${lp[0]}" cy="${lp[1]}" rx="300" ry="150" fill="url(#pool)"/>`;
  floor += floorDecor(s);
  // walls
  let walls = quadR(0, 0, 0, 8, 3, 'var(--wallL)') + quadL(0, 0, 0, 10, 3, 'var(--wallR)');
  walls += quadR(0, 0, 0, 8, .14, 'var(--trim)') + quadL(0, 0, 0, 10, .14, 'var(--trim)');
  walls += quadT(-.15, -.15, 0, 8, 3, 'var(--trim)') + quadT(-.15, -.15, 10, 0, 3, 'var(--trim)');
  walls += wallDecor(s);
  walls += box(3, 0, 2.55, 6.2, .32, .08, {t:'#8e99ad', l:'#6f7a8f', r:'#596377'}); // cable tray
  walls += [0,1,2].map(i => `<path d="M${P(3.2, .12 + i * .07, 2.64)} L${P(9.0, .12 + i * .07, 2.64)}" stroke="${['#e8b931','#3a7bf0','#e8b931'][i]}" stroke-width="2"/>`).join('');
  // door
  walls += quadL(8.05, .001, 0, 9.35, 2.25, '#56617a') + quadL(8.12, .002, 0, 9.28, 2.18, 'light-dark(#8e9bb3,#2d3851)') + quadL(8.55, .003, 1.45, 8.85, 1.95, 'light-dark(#c7d8ee,#4f6a90)');
  walls += glowDot(P(9.12, .004, 1.05), false, '#000', 3);
  walls += box(8.32, 0, 2.27, .72, .07, .2, {t:'#1f3a2b', l:'#145a35', r:'#0f4529'}) + quadL(8.35, .071, 2.29, 9.01, 2.45, '#1fae5e', 'style="filter:drop-shadow(0 0 6px rgba(67,214,154,.7))"');
  walls += onRight(P(8.42, .072, 2.39), `<text font-size="9" font-weight="700" fill="#fff" font-family="IBM Plex Sans,sans-serif" letter-spacing="1">EXIT →</text>`);
  walls += box(7.78, 0, 2.3, .22, .07, .09, {t:'#e8edf4', l:'#c9d1dc', r:'#b3bdca'}) + quadL(7.8, .071, 2.31, 7.98, 2.37, '#fffbe6', 'style="filter:drop-shadow(0 0 5px rgba(255,246,200,.9))"');
  // poster
  walls += quadL(.6, .001, 1.25, 3.3, 2.35, '#0e1628') + quadL(.65, .002, 1.3, 3.25, 2.3, '#111b31');
  walls += onRight(P(.85, .003, 2.02), `<text font-size="17" font-weight="700" fill="#e8eef8" font-family="IBM Plex Sans,sans-serif">Walking <tspan fill="#ff5468">IT</tspan></text><text y="22" font-size="11" fill="#93a3bf" font-family="IBM Plex Mono,monospace">walkingit.com</text>`);
  // clock
  const cp = P(7.2, .002, 2.12), now = new Date(), mm = now.getMinutes() + now.getSeconds() / 60, hh = now.getHours() % 12 + mm / 60;
  walls += onRight(cp, `<circle r="15" fill="#f4f6fa" stroke="#3a4560" stroke-width="3"/>${[0,1,2,3,4,5,6,7,8,9,10,11].map(i => `<path d="M0 -12 V${i % 3 ? -11 : -9.5}" transform="rotate(${i * 30})" stroke="#56627c" stroke-width="${i % 3 ? 1 : 1.6}"/>`).join('')}<path id="clkH" d="M0 1.5 V-7" transform="rotate(${(hh * 30).toFixed(1)})" stroke="#1b2235" stroke-width="2.2" stroke-linecap="round"/><path id="clkM" d="M0 2 V-11" transform="rotate(${(mm * 6).toFixed(1)})" stroke="#1b2235" stroke-width="1.6" stroke-linecap="round"/><circle r="1.6" fill="#d4213a"/>`);
  // help whiteboard (clickable)
  const board = `<g class="go" data-go="board" tabindex="0" role="button" aria-label="HELP: done so far, mistakes, rewind. Help board${issues(s).length ? ` · ${issues(s).length} to fix` : ''}. Opens Help">
    ${quadR(.001, 5.25, 1.0, 7.75, 2.3, '#8c97ab')}${quadR(.002, 5.32, 1.06, 7.68, 2.24, '#f7f9fc')}
    ${quadR(.003, 5.25, .96, 7.75, 1.0, '#6f7a8f')}
    ${onLeft(P(.004, 7.45, 2.02), `<text font-size="20" font-weight="700" fill="#1f63d6" font-family="IBM Plex Sans,sans-serif">HELP</text><text y="20" font-size="11" fill="#3a4560" font-family="IBM Plex Sans,sans-serif">✓ done so far</text><text y="35" font-size="11" fill="#d4213a" font-family="IBM Plex Sans,sans-serif">✗ mistakes</text><text y="50" font-size="11" fill="#3a4560" font-family="IBM Plex Sans,sans-serif">↺ rewind</text>`)}
    ${quadR(.005, 5.25, 1.0, 7.75, 2.3, 'none', 'class="glow" stroke="var(--blue)" stroke-width="3"')}
    ${pill(P(0, 6.5, 2.62), 'Help board' + (issues(s).length ? ` · ${issues(s).length}` : ''), issues(s).length ? 120 : 96)}</g>`;
  // stations (sorted back to front with the hero)
  const labels = [];
  const st = (id, label, art, d, labelAt, w, foot) => { labels.push(`<g class="go" data-go="${id}" aria-hidden="true">${pill(labelAt, label.split(':')[0], w)}</g>`); const [b0, b1, b2, b3] = foot.map(n => n + (n === foot[0] || n === foot[1] ? .05 : -.05)); return {d, html:`<g class="go" data-go="${id}" data-d="${d}" data-b="${b0},${b1},${b2},${b3}" tabindex="0" role="button" aria-label="${esc(label)}">${art}${foot ? quadT(foot[0], foot[1], foot[2], foot[3], .002, 'none', 'class="glow" stroke="var(--blue)" stroke-width="3"') : ''}</g>`}; };
  const items = [
    st('bench', 'Bench: fit the memory and disks', benchArt(s), BENCH.x + BENCH.w / 2 + BENCH.y + BENCH.d / 2, P(1.05, 3.6, 1.75), 72, [BENCH.x - .05, BENCH.y - .05, BENCH.x + BENCH.w + .05, BENCH.y + BENCH.d + .05]),
    st('rack', 'Rack: mount the server', rackArt(s), RACK.x + RACK.w / 2 + RACK.y + RACK.d / 2, P(5.45, 2.2, 2.95), 60, [RACK.x - .05, RACK.y - .05, RACK.x + RACK.w + .05, RACK.y + RACK.d + .05]),
    st('console', 'Console: power on and test', cartArt(s), CART.x + CART.w / 2 + CART.y + CART.d / 2, P(8.7, 3.9, 1.85), 80, [CART.x - .1, CART.y - .1, CART.x + CART.w + .1, CART.y + CART.d + .1]),
    {d:-1, html:`<g class="go" data-go="back" data-d="-1" data-flat="1" tabindex="0" role="button" aria-label="Back of the rack: power and network cables">${quadT(5.05, .45, 5.9, 1.2, .002, 'rgba(106,166,255,.18)', 'stroke="var(--blue)" stroke-width="1.5" stroke-dasharray="5 4"')}${quadT(5.05, .45, 5.9, 1.2, .003, 'none', 'class="glow" stroke="var(--blue)" stroke-width="3"')}</g>`}
    , ...propItems(s)
  ].sort((a, b) => a.d - b.d);
  labels.push(`<g class="go" data-go="back" aria-hidden="true">${pill(P(6.15, .5, .62), 'Back of rack', 104)}</g>`);
  return `<svg id="roomSvg" class="room" viewBox="0 0 760 560" role="group" aria-label="The server room. Select a station to walk to it, or select anywhere in the room to walk there.">
    <defs>
      <pattern id="perf" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="var(--fB)"/><circle cx="3.5" cy="3.5" r="1.3" fill="var(--edge)" opacity=".7"/></pattern>
      <radialGradient id="pool"><stop offset="0" stop-color="#fff" stop-opacity=".10"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <radialGradient id="wash"><stop offset="0" stop-color="#fff" stop-opacity=".13"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <radialGradient id="ledg"><stop offset="0" stop-color="#43d69a" stop-opacity=".22"/><stop offset=".6" stop-color="#6aa6ff" stop-opacity=".07"/><stop offset="1" stop-color="#6aa6ff" stop-opacity="0"/></radialGradient>
      <radialGradient id="lampg"><stop offset="0" stop-color="#ffe6a8" stop-opacity=".32"/><stop offset="1" stop-color="#ffe6a8" stop-opacity="0"/></radialGradient>
      <linearGradient id="sheen" gradientUnits="userSpaceOnUse" x1="120" y1="240" x2="600" y2="540"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".42" stop-color="#fff" stop-opacity=".06"/><stop offset=".5" stop-color="#fff" stop-opacity=".015"/><stop offset=".62" stop-color="#fff" stop-opacity=".045"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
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

/* ---------- walking: go anywhere, round the furniture, with eased speed and a stride-matched walk cycle ---------- */
const FLOOR = {x0:.4, y0:.4, x1:9.6, y1:7.6}, PAD = .32, CELL = .25, NX = 40, NY = 32;
const VMAX = 4.2, ACC = 11, DEC = 12, STRIDE = 1.5; // tiles per second, tiles per second², tiles per full step cycle
const inBox = (x, y, b, m) => x > b.x - m && x < b.x + b.w + m && y > b.y - m && y < b.y + b.d + m;
const free = (x, y) => x >= FLOOR.x0 - 1e-6 && x <= FLOOR.x1 + 1e-6 && y >= FLOOR.y0 - 1e-6 && y <= FLOOR.y1 + 1e-6 && ![BENCH, RACK, CART, ...PROPS].some(b => inBox(x, y, b, PAD));
function sight(a, b){
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .04));
  for (let k = 1; k < n; k++) { const t = k / n; if (!free(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false; }
  return true;
}
function snap(q){ // the nearest spot he can actually stand on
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
function plan(a, b){ b = snap(b); return round(sight(a, b) ? [a, b] : pull(astar(a, b))); }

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
function walkTo(target, done, look){
  const goal = snap(target), id = ++walkId;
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
function marker(q){
  const d = document.getElementById('dest'); if (!d) return;
  const c = P(q[0], q[1]);
  d.innerHTML = `<g transform="translate(${c[0].toFixed(1)},${c[1].toFixed(1)})"><ellipse class="ring" rx="16" ry="8" fill="none" stroke="var(--blue)" stroke-width="2.5"/><ellipse class="dot" rx="5" ry="2.5" fill="var(--blue)"/></g>`;
}
function go(place, instant){
  pick = null;
  if (place === 'room') { tab = 'room'; msg = ''; save(); return render(); }
  if (tab !== 'room') { tab = 'room'; render(); }
  const arrive = () => { if (place === 'board') { msg = ''; render(); return openHelp(); } tab = place; msg = ''; save(); render(); const b = document.querySelector('.cbar [data-go]'); if (b) b.focus({preventScroll:true}); };
  if (instant) { const t = SPOTS[place]; hero.x = t[0]; hero.y = t[1]; hero.speed = 0; walking = null; if (LOOK[place]) faceTowards(LOOK[place][0] - t[0], LOOK[place][1] - t[1]); hero.sx = hero.face; return arrive(); }
  walkTo(SPOTS[place], arrive, LOOK[place]);
}

/* ---------- panel text per station ---------- */
function panel(s){
  if (tab === 'room') return `<h2>The server room</h2>
    <p>Select a station to walk over to it: the <b>bench</b>, the <b>rack</b>, the <b>back of the rack</b> or the <b>console</b>. Or select anywhere in the room and he'll walk there.</p>
    <p>Stuck, or wondering if you've messed up? The <b>Help board</b> on the wall reads back your whole build.</p>
    <details><summary>How this works</summary><p>It's a sandbox: there's no wrong order, and you can break things on purpose. Some mistakes only show up when something fails, so try the test buttons on the console once it's running.</p><p><button class="mini" type="button" data-tip="again">Show the tips again</button></p></details>`;
  if (tab === 'console') return `<h2>At the console</h2>
    <p>Power the server on and watch its boot checks. Set up the disks, try breaking it (trip a feed, fail a disk), then set up the server underneath: install the operating system, give it a name and an address, share a folder and test it from an office laptop.</p>
    <details><summary>Words to know</summary><div class="words">
      <div><b>RAID 1</b>: two disks holding identical copies (a mirror).</div>
      <div><b>RAID 0</b>: data split across both disks (a stripe). Faster and bigger, no safety net.</div>
      <div><b>Redundant</b>: there's a spare, so one failure doesn't stop the server.</div>
      <div><b>Degraded</b>: still working, but the spare's been used up. Fix it soon.</div></div></details>`;
  if (tab === 'bench') return `<h2>On the bench</h2>
    <p>Fit the parts while the server is open on the bench. Pick up a part (from the bench or the buttons below), then choose where it goes. Select a fitted part to take it out again.</p>
    <div class="chips">
      <button class="chip" type="button" data-a="hold:dimm" aria-pressed="${hold === 'dimm'}" ${s.rack || dimms(s) >= 2 ? 'disabled' : ''}>Memory stick <span class="n">${2 - dimms(s)} left</span></button>
      <button class="chip" type="button" data-a="hold:disk" aria-pressed="${hold === 'disk'}" ${s.rack || diskCount(s) >= 2 ? 'disabled' : ''}>Disk <span class="n">${2 - diskCount(s)} left</span></button>
      <button class="chip" type="button" data-a="hold:server" aria-pressed="${hold === 'server'}" ${s.rack ? 'disabled' : ''}>Pick up the server</button>
    </div>
    <details><summary>What you're looking at</summary>
      <p>Memory slots come in <b>channels</b> (A and B here). Each channel is a separate path between the memory and the processor, so spreading sticks across channels lets the server use both paths at once. The slots with <b>white tabs</b> are the ones to fill first.</p>
      <p>The disks go in the <b>drive bays</b> at the front. Later you'll decide how the two disks work together (RAID).</p>
    </details>`;
  if (tab === 'rack') return `<h2>Rack it</h2>
    <p>Pick up the server, then choose where it goes in the rack. Each slot is one <b>U</b> (rack unit, 44.45 mm tall); this server is 2U.</p>
    <div class="chips">
      <button class="chip" type="button" data-a="hold:server" aria-pressed="${hold === 'server'}" ${s.rack ? 'disabled' : ''}>Server on its rails</button>
      ${s.rack ? `<button class="chip" type="button" data-a="unrack" ${s.power ? 'disabled' : ''}>Take it out of the rack</button>` : ''}
    </div>
    ${s.rack ? `<p style="margin-top:12px"><b>Drive bays.</b> These disks are hot-swap: you can pull one with the server running. Look for the amber fault light before you pull anything.</p>
    <div class="chips">${[0, 1, 2, 3].map(i => `<button class="chip" type="button" data-t="rbay:${i}">Bay ${i + 1}<span class="n">${s.disks[i] ? (s.diskFail && i === s.failBay ? 'amber' : 'disk') : 'empty'}</span></button>`).join('')}${needSpare(s) ? `<button class="chip" type="button" data-a="hold:disk" aria-pressed="${hold === 'disk'}">New disk from the spares box</button>` : ''}</div>` : ''}
    <details><summary>Technical detail</summary><p>Rails screw into the rack's posts and the server slides in on them, so it can be pulled out for work without unscrewing it. The rack is empty apart from the office switch at the top.</p></details>`;
  return `<h2>Power and network</h2>
    <p>Select a socket on the server, then where its cable goes. Select a plugged-in socket to unplug it.</p>
    <div class="words">
      <div><b>Feed A, Feed B</b>: two separate power strips (PDUs), each on its own circuit.</div>
      <div><b>NIC 1</b>: the server's main network port, for normal traffic.</div>
      <div><b>MGMT</b>: the management port. It lets you control the server remotely, even when it's off.</div>
      <div><b>VLAN</b>: a separate network running on the same switch. Ports 1–4 are the office (VLAN 10); port 24 is management (VLAN 99).</div>
    </div>
    ${pick ? `<p style="margin-top:12px"><b>Holding:</b> ${pick === 'psu1' ? 'power cable from PSU 1' : pick === 'psu2' ? 'power cable from PSU 2' : pick === 'nic' ? 'network cable from NIC 1' : 'network cable from MGMT'}. Now choose where it goes.</p>` : ''}`;
}

/* ---------- console ---------- */
function screen(s){
  const L = [], typing = bootAt && !reduce.matches && performance.now() - bootAt < 6000;
  const line = (t, c) => { const i = L.length, d = (i * .2 - (performance.now() - bootAt) / 1000).toFixed(2); L.push(`<div class="${c || ''}${typing ? ' ty' : ''}"${typing ? ` style="animation-delay:${d}s"` : ''}>${t}</div>`); };
  const bar = (p, w = 24) => '[' + '#'.repeat(Math.round(p / 100 * w)) + '.'.repeat(w - Math.round(p / 100 * w)) + '] ' + p + '%';
  if (!s.rack) { line('No signal.', 'dim'); line('The server isn\u2019t racked or powered.', 'dim'); return L.join(''); }
  if (s.outage && !s.power) { line('No signal.', 'err'); line(`The server lost power when Feed A tripped. ${s.psu[1] && s.psu[2] ? 'Both power supplies were on Feed A.' : 'Its only power supply was on Feed A.'}`, 'err'); return L.join(''); }
  if (!s.power) { line('No signal. The server is off.', 'dim'); return L.join(''); }
  line('Contoso CX-2 · System check', 'dim');
  if (typing) line('Fans: 100% for the self-test (that roar is normal)', 'warn');
  const d = dimms(s), r = s.ram;
  if (!d) { line('Memory: none detected', 'err'); line('System halted. A server can\u2019t start without memory.', 'err'); return L.join(''); }
  const same = (r.A1 && r.A2) || (r.B1 && r.B2), odd = r.A2 || r.B2;
  if (same) line(`Memory: ${d} × 32 GB in one channel. Configuration not optimal: reduced memory bandwidth.`, 'warn');
  else if (odd) line(`Memory: ${d} × 32 GB. Not in the recommended slots.`, 'warn');
  else line(`Memory: ${d} × 32 GB, channels A and B. OK`, 'ok');
  [1,2].forEach(n => {
    if (!s.psu[n]) line(`Power supply ${n}: no input. Not redundant.`, 'warn');
    else if (!psuIn(s,n)) line(`Power supply ${n}: input lost. Running on the other supply.`, 'warn');
    else line(`Power supply ${n}: OK`, 'ok');
  });
  if (s.psu[1] && s.psu[2] && !s.trip) line('Power: redundant', 'ok');
  line(`NIC 1: ${s.net.nic ? 'link up' : 'no link'}   MGMT: ${s.net.mgmt ? 'link up' : 'no link'}`, s.net.nic && s.net.mgmt ? 'ok' : 'warn');
  const dc = diskCount(s), st = storage(s), m = members(s);
  if (!s.raid) { if (!dc) line('Storage: no disks found.', 'warn'); else line(`Storage: ${dc} disk${dc > 1 ? 's' : ''} found (1.92 TB each). No virtual disk set up yet.`, 'warn'); }
  else if (st === 'lost') { line('Storage: RAID 0 virtual disk FAILED. One disk is gone, and with it half of every file.', 'err'); line('No boot device found.', 'err'); }
  else if (st === 'offline') { line('Storage: virtual disk OFFLINE. The working disk was pulled while its partner had failed, so neither copy is left.', 'err'); line('System crashed: no boot device.', 'err'); }
  else if (st === 'rebuilding') { line(`Storage: RAID 1 REBUILDING onto the new disk in bay ${s.rebuildBay + 1}`, 'warn'); line(bar(s.rebuild), 'warn'); }
  else if (st === 'degraded') {
    if (s.diskFail) line(`Storage: RAID 1 DEGRADED. The disk in bay ${s.failBay + 1} has FAILED (amber light). The disk in bay ${m.find(i => i !== s.failBay) + 1} is carrying on alone. Pull the failed disk and fit a new one.`, 'warn');
    else line(`Storage: RAID 1 DEGRADED. Bay ${m.find(i => !s.disks[i]) + 1} is empty. Fit a new disk there and the mirror rebuilds itself.`, 'warn');
  }
  else line(`Storage: RAID ${s.raid} virtual disk, ${s.raid === '1' ? '1.92 TB (mirrored)' : '3.84 TB (striped)'}. OK`, 'ok');
  if (typing) line('Fans: settling to 30%', 'dim');
  const w = s.sw;
  if (st === 'lost' || st === 'offline') { line('Boot failed.', 'err'); return L.join(''); }
  if (w.os > 0 && w.os < 100) { line('Installing Contoso Server OS onto virtual disk 0', 'dim'); line(bar(w.os), 'ok'); }
  else if (w.os === 100) line(`Contoso Server OS · ${esc(w.host || 'unnamed')} · NIC 1: ${w.mode === 'static' && w.ip ? esc(w.ip) + ' (static)' : 'DHCP'}`, 'ok');
  else line('Ready for an operating system. Set it up below.', 'dim');
  if (w.test) w.test.lines.forEach(([t, c]) => line(esc(t), c));
  return L.join('');
}

function report(s){
  const g = goals(s).slice(0, 7), iss = hwIssues(s), st = storage(s);
  const rows = g.map(x => `<li class="${x.done ? '' : 'no'}">${x.label}</li>`).join('') + iss.map(x => `<li class="no">${esc(x.title)}</li>`).join('') + (s.raid && st !== 'ok' ? `<li class="no">Storage isn\u2019t healthy (${st})</li>` : '');
  const ready = preflightReady(s);
  return `<h2 class="swh" style="margin:18px 0 0">Pre-flight check</h2><p style="margin:4px 0 0">${ready ? '<b>Signed off.</b> Racked, redundant and ready for the operating system. Nice work.' : `<b>Not ready yet.</b> ${iss.length ? `${iss.length} thing${iss.length > 1 ? 's' : ''} to fix. Open Help to see why and where to rewind to.` : 'Some steps still to do.'}`}</p><ul class="report">${rows}</ul>`;
}

/* ---------- help drawer ---------- */
function help(s){
  const g = goals(s), iss = issues(s), next = g.find(x => !x.done);
  const issueHtml = iss.length ? iss.map(x => {
    const i = culprit(x.key, x.first);
    return `<div class="issue ${x.sev}"><div class="k">${x.sev === 'mistake' ? 'Mistake' : x.sev === 'bp' ? 'Bad practice' : 'Warning'}</div><h4>${esc(x.title)}</h4><p>${esc(x.why)}</p><p><b>To carry on:</b> ${esc(x.fix)}</p>${i >= 0 ? `<button class="mini" type="button" data-rewind="${i}">Rewind to before step ${i + 1}: ${esc(H[i].label)}</button>` : ''}</div>`;
  }).join('') : `<p class="muted">Nothing wrong so far.${s.raid ? '' : ' Some mistakes only show up when something fails, so try the buttons under the console once it\u2019s running.'}</p>`;
  const gl = x => `<div class="goal ${x.done ? 'done' : ''}"><span class="tick">${x.done ? '✓' : ''}</span><span>${x.label}</span></div>`;
  return `<h3>Done so far</h3><p class="gh">Hardware</p>${g.filter(x => !x.sw).map(gl).join('')}<p class="gh">Software</p>${g.filter(x => x.sw).map(gl).join('')}
    <h3>What's gone wrong</h3>${issueHtml}
    <h3>What to do next</h3><div class="next">${next ? esc(next.label) + '.' : 'Everything\u2019s done. Try breaking it: trip Feed A or fail a disk, and see what your build survives.'}</div>
    <h3>Every step you've taken</h3>${H.length ? `<ol class="hist">${H.map((h, i) => `<li class="${h.bad ? 'bad' : ''}"><span>${esc(h.label)}</span><button class="mini" type="button" data-rewind="${i}">Rewind to before this</button></li>`).join('')}</ol>` : '<p class="muted">Nothing yet.</p>'}
    ${H.length ? '<p style="margin-top:16px"><button class="mini" type="button" data-a="restart">Start again from scratch</button></p>' : ''}`;
}

/* ---------- missions and server setup (UI) ---------- */
function missionsCard(s){
  return `<h2>Missions</h2><p class="muted">Short jobs in the same room. Your free build is kept safe while you play.</p><div class="mlist">${Object.keys(MISSIONS).map(k => `<button class="mbtn" type="button" data-a="mission:${k}" aria-pressed="${s.mission === k}">${ico(k)}<span class="mt">${{disk:'Storage', feed:'Power', fix:'Troubleshooting'}[k] || 'Mission'}</span><b>${MISSIONS[k].name}</b><span>${MISSIONS[k].brief}</span></button>`).join('')}</div>${s.mission ? '<button class="chip" type="button" data-a="mission:leave" style="margin-top:10px">Back to free build</button>' : ''}`;
}
function missionProgress(s){
  const M = MISSIONS[s.mission], f = M.fail(s), done = s.mdone || M.done(s);
  return `<h2>Mission: ${M.name}</h2><p class="muted">${M.brief}</p><div>${M.steps(s).map(x => `<div class="goal ${x.done ? 'done' : ''}"><span class="tick">${x.done ? '✓' : ''}</span><span>${x.label}</span></div>`).join('')}</div>
    ${f ? `<p class="mfail">${f}</p>` : ''}${done && !f ? '<p class="mok"><b>Mission complete!</b> Try another, or head back to your free build.</p><button class="btn primary" type="button" data-a="finish">Get your finish card</button>' : ''}
    <div class="btnrow"><button class="btn" type="button" data-a="mission:restart">Restart mission</button><button class="btn" type="button" data-a="mission:leave">Back to free build</button></div>`;
}
function swPanel(s){
  const w = s.sw, st = storage(s), h = ['<h2 class="swh">Server setup</h2>'];
  if (w.os === 0 && !(up(s) && s.raid && (st === 'ok' || st === 'degraded' || st === 'rebuilding'))) return h[0] + '<p class="muted">Get the server running with its disks set up first. Then you can install the operating system here.</p>';
  if (!up(s)) return h[0] + '<p class="muted">The server is off. Power it on to carry on setting it up.</p>';
  if (st === 'lost' || st === 'offline') return h[0] + '<p class="muted">The storage is gone, so there\u2019s nothing to boot. Rewind in Help.</p>';
  h.push(`<details class="sheet2"><summary>Office network sheet</summary><div class="words">
    <div><b>Office network</b>: 192.168.10.0, mask 255.255.255.0 (a /24)</div>
    <div><b>Router</b>: 192.168.10.1. It\u2019s the gateway and the office DNS server</div>
    <div><b>Printer</b>: 192.168.10.20 (fixed)</div>
    <div><b>DHCP</b>: the router hands out .100 to .199 to laptops and phones</div>
    <div><b>Names</b>: Contoso servers are CON- plus their job and a number, like CON-FS01</div>
    <div><b>Backups</b>: the NAS in the comms cupboard, a separate box</div></div></details>`);
  const g = goals(s).filter(x => x.sw), firstOpen = g.findIndex(x => !x.done);
  const step = (i, body) => `<details class="sw"${i === firstOpen ? ' open' : ''}><summary><span class="tick${g[i].done ? ' on' : ''}">${g[i].done ? '✓' : i + 1}</span>${g[i].label}</summary><div class="swb">${body}</div></details>`;
  if (w.os < 100) { h.push(step(0, w.os === 0 ? `<p>Install onto <b>virtual disk 0</b> (RAID ${s.raid}, ${s.raid === '1' ? '1.92' : '3.84'} TB): the disks working together, not one disk on its own.</p><button class="btn primary" type="button" data-a="sw:install">Install Contoso Server OS</button>` : `<p>Installing\u2026</p><div class="prog"><i style="width:${w.os}%"></i></div>`)); return h.join(''); }
  h.push(step(0, '<p class="muted">Installed on virtual disk 0.</p>'));
  h.push(step(1, `<form data-form="host" class="frow"><label>Server name <input type="text" name="host" value="${esc(w.host)}" maxlength="24" autocomplete="off" spellcheck="false" placeholder="CON-FS01"></label><button class="btn" type="submit">Save</button></form><p class="ferr" id="err-host" role="alert"></p>`));
  const fv = k => esc(w[k]), off = w.mode === 'static' ? '' : ' disabled';
  h.push(step(2, `<form data-form="net" class="${w.mode === 'static' ? '' : 'dhcp'}"><fieldset><legend>NIC 1 address</legend>
    <label class="rad"><input type="radio" name="mode" value="dhcp" ${w.mode !== 'static' ? 'checked' : ''}> Get one automatically (DHCP)</label>
    <label class="rad"><input type="radio" name="mode" value="static" ${w.mode === 'static' ? 'checked' : ''}> Use a fixed (static) address</label>
    <div class="grid4"><label>IP address <input type="text" name="ip" value="${fv('ip')}"${off} inputmode="decimal" autocomplete="off" placeholder="192.168.10.10"></label>
    <label>Subnet mask <input type="text" name="mask" value="${fv('mask')}"${off} inputmode="decimal" autocomplete="off" placeholder="255.255.255.0"></label>
    <label>Default gateway <input type="text" name="gw" value="${fv('gw')}"${off} inputmode="decimal" autocomplete="off" placeholder="192.168.10.1"></label>
    <label>DNS server <input type="text" name="dns" value="${fv('dns')}"${off} inputmode="decimal" autocomplete="off" placeholder="192.168.10.1"></label></div></fieldset>
    <button class="btn" type="submit">Save</button><p class="ferr" id="err-net" role="alert"></p></form>`));
  const canRec = w.host && w.mode === 'static' && w.ip, stale = w.rec && (w.rec.ip !== w.ip || w.rec.host !== w.host);
  h.push(step(3, `<p>Laptops find the server by name: they ask the office DNS server (the router), so it needs a record for it.</p>${w.rec ? `<p class="mono">${esc(w.rec.host)}.contoso.local \u2192 ${esc(w.rec.ip)}</p>` : ''}<button class="btn" type="button" data-a="sw:rec" ${canRec && (!w.rec || stale) ? '' : 'disabled'}>${w.rec ? 'Update the record' : 'Add a DNS record'}${canRec ? `: ${esc(w.host)} \u2192 ${esc(w.ip)}` : ''}</button>${canRec ? '' : '<p class="muted">Name the server and give it a static address first.</p>'}`));
  const opt = (a, on, t, d) => `<button class="opt" type="button" data-a="${a}" aria-pressed="${on}"><b>${t}</b><span class="muted">${d}</span></button>`;
  h.push(step(4, `<p>Share a folder called <b>Shared</b>. Who gets in?</p><div class="raid">${opt('sw:share:staff', !!(w.share && w.share.perm === 'staff'), 'Office staff: Change', 'Staff can open, add, edit and delete files. Nobody else.')}${opt('sw:share:everyone', !!(w.share && w.share.perm === 'everyone'), 'Everyone: Full control', 'Anyone who can reach the server, with full control over the files and permissions.')}</div>`));
  h.push(step(5, `<div class="raid">${opt('sw:fw:' + (w.fw === 'on' ? 'off' : 'on'), w.fw === 'on', 'Firewall: ' + (w.fw === 'on' ? 'on' : 'off'), w.fw === 'on' ? 'Blocking everything that isn\u2019t allowed. Select to turn it off.' : 'Everything on the server is open to the network. Select to turn it on.')}${opt('sw:smb', w.smb, 'Allow file sharing (TCP 445)', w.smb ? 'Allowed. Select to remove the rule.' : 'Not allowed yet. Laptops can\u2019t open the share until it is.')}</div>`));
  h.push(step(6, `<p>Where do the nightly backups go?</p><div class="raid">${opt('sw:backup:nas', w.backup === 'nas', 'The office NAS', 'A separate box in the comms cupboard.')}${opt('sw:backup:same', w.backup === 'same', 'The server\u2019s own disks', 'Quick and easy, onto virtual disk 0.')}${opt('sw:backup:none', w.backup === 'none', 'No backups', 'It\u2019s RAID 1, so it\u2019s already safe\u2026 right?')}</div>`));
  const t = w.test, NAMES7 = ['Connect', 'Get an address', 'Find the name', 'Find the way', 'Open a connection', 'Secure it', 'Use it'];
  h.push(step(7, `<p>LAPTOP-07 tries to open <b class="mono">\\\\${esc(w.host || 'SERVER')}\\Shared</b>, one stage at a time. The results show on the console.</p>
    ${t ? `<ol class="jr">${NAMES7.map((n, i) => `<li class="${i + 1 < t.stage ? 'ok' : i + 1 === t.stage ? 'bad' : ''}"><b>${i + 1}</b>${n}</li>`).join('')}</ol><p class="${t.ok ? 'mok' : 'mfail'}">${t.ok ? '<b>It works.</b> The laptop opened the share and saved a file.' : `<b>Stuck at ${t.stage}, ${esc(t.name)}.</b> ${esc(t.why)}`}</p>` : ''}
    <button class="btn primary" type="button" data-a="sw:test">${t ? 'Test again' : 'Test from LAPTOP-07'}</button>`));
  return h.join('');
}

/* ---------- finish card: a shareable image when the build or a mission is done ---------- */
function mistakesFixed(){ // every problem the history ever showed that isn't there now
  const seen = new Set(), now = new Set(issues(S).map(i => i.id));
  for (const h of H) { try { issues(h.before).forEach(i => seen.add(i.id)); } catch(e){} }
  return [...seen].filter(id => !now.has(id)).length;
}
function finishInfo(){
  const g = goals(S), done = g.filter(x => x.done).length, fixed = mistakesFixed();
  if (S.mission) { const M = MISSIONS[S.mission]; return {kicker:'MISSION COMPLETE', title:M.name, sub:'Done in the Packetwalk Server Room.', chips:M.steps(S).map(x => x.label.replace(/\.$/, '')).slice(0, 4), fixed, steps:null, file:'mission-' + S.mission}; }
  const w = S.sw;
  return {kicker:'BUILD COMPLETE', title:`I built ${w.host || 'a server'}`, sub:'Fitted, racked, wired, booted and set up for the office.',
    chips:[S.raid === '1' ? 'RAID 1 mirror' : `RAID ${S.raid}`, 'Two power feeds', w.mode === 'static' && w.ip ? `Static IP ${w.ip}` : 'Network set up', 'DNS record added', w.fw === 'on' ? 'Firewall on' : 'File sharing', w.backup === 'nas' ? 'Backed up to the NAS' : 'Backups set'],
    fixed, steps:`${done}/${g.length}`, file:(w.host || 'server').replace(/[^A-Za-z0-9-]/g, '')};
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
  c.textBaseline = 'alphabetic'; c.font = `700 32px ${MONO}`; c.fillStyle = '#e8eef8'; c.fillText('PACKET', 140, 78);
  const pw = c.measureText('PACKET').width; c.font = `italic 700 32px ${MONO}`; c.fillStyle = '#ff5468'; c.fillText('WALK', 140 + pw, 78);
  c.font = `600 15px ${MONO}`; c.fillStyle = '#6aa6ff'; c.fillText('S E R V E R   R O O M', 141, 104);
  c.font = `600 18px ${MONO}`; const site = 'walkingit.com', sw2 = c.measureText(site).width + 36;
  rr(c, W - 56 - sw2, 54, sw2, 42, 21); c.fillStyle = 'rgba(255,255,255,.06)'; c.fill(); c.strokeStyle = 'rgba(147,163,191,.35)'; c.lineWidth = 1.5; c.stroke();
  c.fillStyle = '#c9d5ea'; c.fillText(site, W - 56 - sw2 + 18, 81);
  // headline
  c.font = `600 20px ${MONO}`; c.fillStyle = '#43d69a'; c.fillText(f.kicker.split('').join(' '), 64, 196);
  let size = 64; c.font = `700 ${size}px ${SANS}`; while (c.measureText(f.title).width > 720 && size > 36) { size -= 2; c.font = `700 ${size}px ${SANS}`; }
  c.fillStyle = '#ffffff'; c.fillText(f.title, 62, 268);
  c.font = `400 24px ${SANS}`; c.fillStyle = '#93a3bf'; c.fillText(f.sub, 64, 312);
  // chips
  let x = 64, y = 350; c.font = `600 20px ${SANS}`;
  for (const t of f.chips) {
    const tw = c.measureText(t).width + 62; if (x + tw > 790) { x = 64; y += 60; } if (y > 420) break;
    rr(c, x, y, tw, 46, 23); c.fillStyle = 'rgba(255,255,255,.06)'; c.fill(); c.strokeStyle = 'rgba(147,163,191,.3)'; c.lineWidth = 1.5; c.stroke();
    c.beginPath(); c.arc(x + 23, y + 23, 10, 0, Math.PI * 2); c.fillStyle = '#43d69a'; c.fill();
    c.beginPath(); c.moveTo(x + 18, y + 23); c.lineTo(x + 22, y + 27); c.lineTo(x + 28.5, y + 19.5); c.strokeStyle = '#0a1120'; c.lineWidth = 2.6; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
    c.fillStyle = '#e8eef8'; c.fillText(t, x + 42, y + 30); x += tw + 12;
  }
  // numbers
  const nums = f.nums || [f.fixed ? [String(f.fixed), f.fixed === 1 ? 'mistake caught and fixed' : 'mistakes caught and fixed', '#ff5468'] : ['0', 'mistakes: a clean run', '#43d69a']]; if (f.steps && !f.nums) nums.unshift([f.steps, 'steps done', '#43d69a']);
  x = 64; for (const [n, l, col] of nums) { c.font = `700 46px ${MONO}`; c.fillStyle = col; c.fillText(n, x, 558); const nw = c.measureText(n).width; c.font = `400 20px ${SANS}`; c.fillStyle = '#93a3bf'; c.fillText(l, x + nw + 12, 556); x += nw + 12 + c.measureText(l).width + 40; }
  // the rack
  const rx = 890, ry = 170, rw = 170, rh = 360, sd = 44;
  let gl = c.createRadialGradient(rx + rw / 2 + 20, ry + rh + 18, 0, rx + rw / 2 + 20, ry + rh + 18, 190); gl.addColorStop(0, 'rgba(67,214,154,.28)'); gl.addColorStop(1, 'rgba(67,214,154,0)'); c.fillStyle = gl; c.fillRect(rx - 160, ry + rh - 120, rw + 360, 240);
  c.fillStyle = '#28324b'; c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx + sd, ry - 24); c.lineTo(rx + rw + sd, ry - 24); c.lineTo(rx + rw, ry); c.closePath(); c.fill();
  c.fillStyle = '#0f1522'; c.beginPath(); c.moveTo(rx + rw, ry); c.lineTo(rx + rw + sd, ry - 24); c.lineTo(rx + rw + sd, ry + rh - 24); c.lineTo(rx + rw, ry + rh); c.closePath(); c.fill();
  c.fillStyle = '#161d2d'; c.fillRect(rx, ry, rw, rh); c.strokeStyle = '#38445f'; c.lineWidth = 2; c.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
  for (let i = 0; i < 12; i++) { const yy = ry + 14 + i * 27.5; c.fillStyle = i === 0 ? '#2a3550' : '#10151f'; c.fillRect(rx + 12, yy, rw - 24, 23); }
  for (let i = 0; i < 6; i++) { c.save(); c.shadowColor = '#43d69a'; c.shadowBlur = 8; c.fillStyle = i < 2 ? '#43d69a' : '#2b3a52'; c.beginPath(); c.arc(rx + 26 + i * 14, ry + 25.5, 3, 0, Math.PI * 2); c.fill(); c.restore(); }
  const sy = ry + 14 + 9 * 27.5; c.fillStyle = '#56627e'; c.fillRect(rx + 12, sy, rw - 24, 50);
  for (let i = 0; i < 8; i++) { c.fillStyle = i > 3 ? '#252c3d' : '#3e4862'; c.fillRect(rx + 18 + i * 12, sy + 6, 9, 38); }
  for (const [lx, col] of [[rx + rw - 26, '#6aa6ff'], [rx + rw - 40, '#43d69a']]) { c.save(); c.shadowColor = col; c.shadowBlur = 10; c.fillStyle = col; c.beginPath(); c.arc(lx, sy + 25, 4, 0, Math.PI * 2); c.fill(); c.restore(); }
  // sign-off
  c.textAlign = 'right'; c.font = `400 20px ${SANS}`; c.fillStyle = '#93a3bf'; c.fillText('Try it free at walkingit.com', W - 64, 556);
  c.font = `700 24px ${SANS}`; const it = 'IT', itw = c.measureText(it).width; c.fillStyle = '#ff5468'; c.fillText(it, W - 64, 590); c.fillStyle = '#e8eef8'; c.fillText('Walking ', W - 64 - itw, 590); c.textAlign = 'left';
  return cv;
}
let finFile = 'server-room', finOpener = null, finBlob = null, dlNs = null;
// inside the Claude artifact viewer, files are saved through its own downloads capability; on the website a normal link does it
try { if (window.claude && typeof window.claude.use === 'function') window.claude.use('downloads').then(n => { dlNs = n; }, () => {}); } catch(e){}
async function openFinish(){
  const f = finishInfo(); finFile = 'server-room-' + f.file;
  finOpener = document.activeElement;
  $('finTitle').textContent = f.kicker === 'MISSION COMPLETE' ? 'Mission complete' : 'Build complete';
  $('finImg').classList.add('wait'); $('finImg').alt = ''; $('finWait').hidden = false; $('finDl').disabled = true;
  $('finish').classList.add('open'); $('finish').querySelector('[data-fclose].mini').focus();
  const cv = await drawCard(f);
  $('finImg').src = cv.toDataURL('image/png'); $('finImg').classList.remove('wait'); finBlob = null; cv.toBlob(b => { finBlob = b; });
  $('finNote').textContent = 'On a phone, you can also press and hold the image to save it.';
  $('finImg').alt = `Finish card. ${f.kicker === 'MISSION COMPLETE' ? 'Mission complete: ' : ''}${f.title}. ${f.chips.join(', ')}.${f.steps ? ` ${f.steps} steps done.` : ''} ${f.fixed ? `${f.fixed} ${f.fixed === 1 ? 'mistake' : 'mistakes'} caught and fixed.` : 'A clean run, no mistakes.'} Try it free at walkingit.com.`;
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
  ['room', 'Walk anywhere', 'Click anywhere on the floor and he walks there. Click a station, like the bench or the rack, to walk over and open it.'],
  ['bench', 'Start at the bench', 'Fit the memory and the disks first, then pick up the server and carry it to the rack.'],
  ['board', 'Stuck? Use the Help board', 'It shows what you\u2019ve done, anything that\u2019s gone wrong and why, and where to rewind to.']
];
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

/* ---------- render ---------- */
function render(){
  if (tab !== 'room' && walking) { walking = null; hero.speed = 0; }
  $('places').innerHTML = `<button class="tab" type="button" data-go="room" aria-current="${tab === 'room'}">${ico('room')}Room</button>` +
    PLACES.map(t => `<button class="tab" type="button" data-go="${t.id}" aria-current="${tab === t.id}">${ico(t.id)}${t.name}${t.id === 'board' ? (issues(S).length ? ` <span class="badge">${issues(S).length}</span>` : '') : `<span class="d ${t.done(S) ? 'ok' : ''}"><span class="vh">${t.done(S) ? ' (done)' : ''}</span></span>`}</button>`).join('');
  const bar = name => `<div class="cbar"><button class="mini" type="button" data-go="room">← Back to the room</button>${ico(tab)}<b>${name}</b></div>`;
  if (tab === 'room') $('stage').innerHTML = room(S);
  else if (tab === 'console') $('stage').innerHTML = bar(NAMES.console) + `<div class="cwrap"><div class="cleft"><div class="desk"><div class="mon"><div class="screen" id="screen" role="log" aria-live="polite"></div><span class="brand">CONTOSO</span><span class="pwr${up(S) ? ' on' : ''}"></span></div><div class="neck"></div><div class="foot"></div></div><div class="desktop"><svg class="kb" viewBox="0 0 430 64" aria-hidden="true"><rect x="4" y="6" width="380" height="54" rx="8" fill="#1d2333"/><rect x="4" y="4" width="380" height="52" rx="8" fill="#2c3449"/>${Array.from({length:4}, (_, r) => Array.from({length:r === 3 ? 1 : 14}, (_, c) => r === 3 ? '<rect x="104" y="42" width="180" height="9" rx="2" fill="#4a5470"/>' : `<rect x="${12 + c * 26.5}" y="${10 + r * 11}" width="22" height="8" rx="2" fill="#4a5470"/>`).join('')).join('')}<ellipse cx="410" cy="34" rx="13" ry="18" fill="#2c3449"/><path d="M410 18v12" stroke="#1d2333" stroke-width="2"/></svg></div><div class="cpad ctl cbtns"><div class="btnrow" id="consoleBtns"></div></div></div><div class="cright cpad ctl"><div id="raidBox"></div><div id="reportBox"></div><div id="swBox"></div></div></div>`;
  else $('stage').innerHTML = bar(NAMES[tab]) + (tab === 'bench' ? bench(S) : tab === 'rack' ? rack(S) : back(S));
  if (tab === 'room') { document.getElementById('world').insertAdjacentHTML('beforeend', heroArt()); placeHero(); if (walking && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  $('panel').innerHTML = panel(S);
  const g = goals(S), done = g.filter(x => x.done).length;
  const complete = !S.mission && done === g.length && !issues(S).length;
  let finSeen = ''; try { finSeen = localStorage.getItem(KEY + ':fin') || ''; } catch(e){}
  if (complete && !finSeen) { msg = '<b>Build complete!</b> Your finish card is ready in the progress panel.'; snd('done'); try { localStorage.setItem(KEY + ':fin', '1'); } catch(e){} }
  else if (!complete && finSeen && !S.mission) { try { localStorage.removeItem(KEY + ':fin'); } catch(e){} }
  if (S.mission) $('progress').innerHTML = missionProgress(S); else $('progress').innerHTML = `<h2>${done} of ${g.length} steps done</h2><div class="segs" aria-hidden="true">${g.map(x => `<i class="${x.done ? 'on' : ''}"></i>`).join('')}</div><div class="seglbl" aria-hidden="true"><span>Hardware</span><span>${Math.round(done / g.length * 100)}%</span><span>Software</span></div><p class="muted" style="margin:10px 0 0">Next: ${esc((g.find(x => !x.done) || {label:'try breaking it'}).label)}.</p>${complete ? `<div class="done-card"><b>Build complete</b><p>Racked, redundant, set up and tested. Get a card to share.</p><div><button class="btn primary" type="button" data-a="finish">Get your finish card</button></div></div>` : ''}`;
  if (tab === 'console') {
    $('screen').innerHTML = screen(S);
    const canRaid = up(S) && dimms(S) > 0 && !S.raid && diskCount(S) >= 2;
    $('raidBox').innerHTML = canRaid ? `<p style="margin:14px 0 0"><b>Set up the disks.</b> Two 1.92 TB disks found. How should they work together?</p><div class="raid">
      <button type="button" data-a="raid:1"><b>RAID 1 · mirror</b><span class="muted">1.92 TB usable. Both disks hold the same data.</span></button>
      <button type="button" data-a="raid:0"><b>RAID 0 · stripe</b><span class="muted">3.84 TB usable. Data split across both disks.</span></button></div>` : (up(S) && dimms(S) && !S.raid && diskCount(S) < 2 ? '<p class="muted" style="margin:14px 0 0">RAID needs two disks. Power off and fit another on the bench.</p>' : '');
    $('consoleBtns').innerHTML = `<button class="btn primary" type="button" data-a="power" ${S.rack ? '' : 'disabled'}>${S.power ? 'Power off' : 'Power on'}</button>
      <button class="btn danger" type="button" data-a="trip" ${up(S) && !S.trip ? '' : 'disabled'}>Trip Feed A's breaker</button>
      <button class="btn danger" type="button" data-a="fail" ${up(S) && S.raid && storage(S) === 'ok' ? '' : 'disabled'}>Fail a disk</button>
      <button class="btn" type="button" data-a="reset" ${S.trip ? '' : 'disabled'}>Reset Feed A\u2019s breaker</button>
      <button class="btn" type="button" data-a="preflight" ${S.rack ? '' : 'disabled'}>Run the pre-flight check</button>`;
    $('reportBox').innerHTML = S.preflight ? report(S) : '';
    $('swBox').innerHTML = swPanel(S);
  }
  $('missions').innerHTML = missionsCard(S);
  const hi = (id, k) => { const h = $(id).querySelector('h2'); if (h && !h.querySelector('.ic')) h.insertAdjacentHTML('afterbegin', ico(k)); };
  hi('panel', tab); hi('progress', S.mission ? 'missions' : 'progress'); hi('missions', 'missions');
  $('stSteps').textContent = `${done}/${g.length}`;
  if (S.mission && !S.mdone && MISSIONS[S.mission].done(S)) { S.mdone = true; msg = `<b>Mission complete!</b> ${MISSIONS[S.mission].name}: nicely done.`; snd('done'); save(); }
  $('toast').innerHTML = msg;
  $('undo').disabled = !H.length;
  const n = issues(S).length, b = $('issueCount');
  b.textContent = n; b.hidden = !n;
  if ($('drawer').classList.contains('open')) $('helpBody').innerHTML = help(S);
}

/* ---------- interactions ---------- */
function choose(t){
  const [kind, id] = String(t).split(':');
  if (['psu', 'net', 'out', 'port'].includes(kind) && !S.rack) return;          // nothing to plug into until it's racked
  if (kind === 'disk' && S.rack) return;                                         // bench bays only while it's on the bench
  if (kind === 'ram') {
    if (S.rack) return;
    if (S.ram[id]) return act('ram:' + id, `Took the memory out of ${id}`, s => { s.ram[id] = 0; });
    if (hold !== 'dimm') { msg = 'Pick up a memory stick first.'; return render(); }
    if (dimms(S) >= 2) { hold = null; msg = 'Both memory sticks are already fitted.'; return render(); }
    act('ram:' + id, `Fitted a memory stick in ${id}`, s => { s.ram[id] = 1; }, id.endsWith('2'));
    if (dimms(S) >= 2) { hold = null; render(); }
  } else if (kind === 'disk' && S.raid) {
    const i = +id;
    if (S.disks[i]) return pullDisk(i);
    if (hold !== 'disk') { msg = 'Pick up a disk first.'; return render(); }
    return fitDisk(i);
  } else if (kind === 'rbay') {
    const i = +id;
    if (!S.rack) return;
    if (S.disks[i]) return pullDisk(i);
    if (hold !== 'disk') { msg = 'Get a new disk from the spares box first.'; return render(); }
    return fitDisk(i);
  } else if (kind === 'disk') {
    const i = +id;
    if (S.disks[i]) { if (S.power) { msg = 'Power off before pulling a disk. (Use “Fail disk 2” to see a failure.)'; return render(); } return act('disk:' + i, `Took the disk out of bay ${i + 1}`, s => { s.disks[i] = 0; }); }
    if (hold !== 'disk') { msg = 'Pick up a disk first.'; return render(); }
    act('disk:' + i, `Fitted a disk in bay ${i + 1}`, s => { s.disks[i] = 1; });
    if (diskCount(S) >= 2) { hold = null; render(); }
  } else if (kind === 'rack') {
    if (id === 'out') { if (S.power) { msg = 'Power the server off before taking it out.'; return render(); } return act('unrack', 'Took the server out of the rack (cables unplugged)', s => { s.rack = null; s.psu = {1:null,2:null}; s.net = {nic:null,mgmt:null}; }); }
    if (!POS[id]) return;
    if (S.rack) { msg = 'There\u2019s already a server in the rack.'; return render(); }
    if (hold !== 'server') { msg = 'Pick up the server first.'; return render(); }
    hold = null;
    act('rack', `Mounted the server at ${POS[id].label}`, s => { s.rack = id; }, id !== 'low');
  } else if (kind === 'psu' || kind === 'net') {
    const k = kind === 'psu' ? 'psu' + id : id, cur = kind === 'psu' ? S.psu[id] : S.net[id];
    if (cur) { pick = null; return act(kind === 'psu' ? 'psu:' + id : 'net:' + id, kind === 'psu' ? `Unplugged power supply ${id}` : `Unplugged the ${id === 'nic' ? 'NIC 1' : 'MGMT'} cable`, s => { if (kind === 'psu') s.psu[id] = null; else s.net[id] = null; }); }
    pick = pick === k ? null : k;
    msg = pick ? 'Now choose where the cable goes.' : '';
    render();
  } else if (kind === 'out') {
    if (!OUTLETS[id]) return;
    if (!pick || !pick.startsWith('psu')) { msg = 'Select a power supply socket on the server first.'; return render(); }
    const n = pick.slice(3), feed = OUTLETS[id], other = S.psu[n === '1' ? 2 : 1];
    if (other && other.o === id) { msg = 'That outlet\u2019s already in use. Pick an empty one.'; return render(); }
    pick = null;
    act('psu:' + n, `Plugged power supply ${n} into Feed ${feed}`, s => { s.psu[n] = {feed, o:id}; }, !!other && other.feed === feed);
  } else if (kind === 'port') {
    if (!PORTS[id]) return;
    if (pick !== 'nic' && pick !== 'mgmt') { msg = 'Select NIC 1 or MGMT on the server first.'; return render(); }
    if (S.net[pick === 'nic' ? 'mgmt' : 'nic'] === id) { msg = 'That port\u2019s already in use. Pick an empty one.'; return render(); }
    const which = pick; pick = null;
    const bad = (which === 'nic' && id === 'p24') || (which === 'mgmt' && id !== 'p24');
    act('net:' + which, `Cabled ${which === 'nic' ? 'NIC 1' : 'MGMT'} to ${PORTS[id]} (${id === 'p24' ? 'management' : 'office'})`, s => { s.net[which] = id; }, bad);
  }
}
function pullDisk(i){
  const mem = !!S.raid && members(S).includes(i), failed = S.diskFail && i === S.failBay;
  if (failed) { hold = null; return act('pull:' + i, `Pulled the failed disk from bay ${i + 1}. It goes in the returns box.`, s => { s.disks[i] = 0; s.diskFail = false; }); }
  const breaks = mem && S.power && (S.raid === '0' || !goodDisks(S).some(j => j !== i));
  hold = 'disk';
  act('pull:' + i, `Pulled the ${mem ? 'working ' : ''}disk from bay ${i + 1}${breaks ? '. The storage went offline' : ''}`, s => {
    s.disks[i] = 0;
    if (s.rebuild != null && s.rebuildBay === i) { s.rebuild = null; s.rebuildBay = null; }
    if (breaks) { if (s.raid === '0') s.lost = true; else s.offline = true; }
  }, breaks);
}
function fitDisk(i){
  const mem = !!S.raid && members(S).includes(i), st = storage(S);
  if (S.raid && !mem && (st === 'degraded' || S.diskFail)) { msg = `Bay ${i + 1} isn\u2019t part of the mirror. Fit the new disk where the old one came out.`; return render(); }
  const need = S.raid === '1' && mem && goodDisks(S).length === 1 && !S.offline;
  hold = null;
  act((tab === 'bench' ? 'disk:' : 'rbay:') + i, `Fitted a ${need ? 'new ' : ''}disk in bay ${i + 1}${need ? '. The mirror is rebuilding' : ''}`, s => { s.disks[i] = 1; if (need) { s.rebuild = 0; s.rebuildBay = i; } });
  timers();
}
/* things that tick on their own: the mirror rebuilding, the operating system installing */
let tickT = 0;
function timers(){
  const busy = S.rebuild != null || (S.sw.os > 0 && S.sw.os < 100);
  if (!busy) { clearInterval(tickT); tickT = 0; return; }
  if (tickT) return;
  tickT = setInterval(() => {
    if (!up(S) || S.offline || S.lost) return;
    let done = '';
    if (S.rebuild != null) { S.rebuild = Math.min(100, S.rebuild + 5); if (S.rebuild >= 100) { S.rebuild = null; S.rebuildBay = null; done = 'The mirror has rebuilt. Both disks are healthy again.'; } }
    if (S.sw.os > 0 && S.sw.os < 100) { S.sw.os = Math.min(100, S.sw.os + 4); if (S.sw.os >= 100) done = 'The operating system is installed. Now give the server a name and an address.'; }
    save();
    if (done) { msg = done; snd('done'); render(); timers(); } else refresh();
  }, 180);
}
function refresh(){ // a light update while something ticks, so typing and focus aren't disturbed
  if (tab === 'console' && $('screen')) $('screen').innerHTML = screen(S);
  const pr = document.querySelector('#swBox .prog i'); if (pr) pr.style.width = S.sw.os + '%';
}
/* missions: short jobs in the same room */
const built = () => Object.assign(fresh(), {ram:{A1:1,A2:0,B1:1,B2:0}, disks:[1,1,0,0], rack:'low', psu:{1:{feed:'A',o:'a1'},2:{feed:'B',o:'b1'}}, net:{nic:'p1',mgmt:'p24'}, power:true, raid:'1', members:[0,1], preflight:true});
const MISSIONS = {
  disk:{name:'Replace a failed disk', brief:'The office server\u2019s console is showing a warning: a disk failed overnight. Swap it without losing anything.',
    setup:() => Object.assign(built(), {diskFail:true, failBay:1}),
    steps:s => [{label:'Find the failed disk (amber light) and pull it', done:!s.diskFail && !s.offline},
      {label:'Fit a new disk in the empty bay', done:!s.offline && !s.diskFail && !!s.disks[1]},
      {label:'Let the mirror rebuild', done:storage(s) === 'ok'}],
    fail:s => s.offline ? 'You pulled the healthy disk and the storage went offline. Rewind in Help, or restart the mission.' : '',
    done:s => storage(s) === 'ok'},
  feed:{name:'Feed A maintenance', brief:'The electrician is working on Feed A tonight, so it\u2019ll be switched off. Make sure the server stays up through it.',
    setup:() => Object.assign(built(), {psu:{1:{feed:'A',o:'a1'},2:{feed:'A',o:'a2'}}}),
    steps:s => [{label:'Move one power supply to Feed B', done:!!(s.psu[1] && s.psu[2] && s.psu[1].feed !== s.psu[2].feed)},
      {label:'Keep the server running the whole time', done:!s.mfail && up(s)},
      {label:'Trip Feed A to prove it stays up', done:s.trip && up(s) && !s.mfail}],
    fail:s => s.mfail ? 'The server went down. That\u2019s exactly the outage tonight\u2019s work would have caused. Rewind in Help, or restart.' : '',
    done:s => !s.mfail && s.trip && up(s) && !!(s.psu[1] && s.psu[2] && s.psu[1].feed !== s.psu[2].feed)},
  fix:{name:'Fix the new starter\u2019s build', brief:'A new starter racked this server on their first day. It boots, so they think it\u2019s fine. Find everything that\u2019s wrong and put it right.',
    setup:() => Object.assign(built(), {ram:{A1:1,A2:1,B1:0,B2:0}, rack:'high', net:{nic:'p24', mgmt:'p2'}, psu:{1:{feed:'B',o:'b1'},2:{feed:'B',o:'b2'}}, preflight:false}),
    steps:s => { const n = hwIssues(s).length; return [{label:n ? `Fix every problem (${n} left)` : 'Fix every problem', done:!n},
      {label:'Get it back up and running', done:up(s) && storage(s) === 'ok'},
      {label:'Run the pre-flight check and get it signed off', done:s.preflight && preflightReady(s)}]; },
    fail:() => '',
    done:s => s.preflight && preflightReady(s) && up(s)}
};
function startMission(id){
  if (!S.mission) { try { localStorage.setItem(KEY + ':sandbox', JSON.stringify({S, H})); } catch(e){} }
  S = MISSIONS[id].setup(); S.mission = id; H = []; hold = null; pick = null; tab = 'room'; hero = newHero(); walking = null; bootAt = 0;
  msg = `<b>Mission: ${MISSIONS[id].name}.</b> ${MISSIONS[id].brief}`;
  save(); timers(); render();
}
function leaveMission(){
  let d = null; try { d = JSON.parse(localStorage.getItem(KEY + ':sandbox') || 'null'); } catch(e){}
  S = d && d.S ? sane(d.S) : fresh(); S.mission = null; H = (d && Array.isArray(d.H) ? d.H : []).filter(h => h && h.before).map(h => ({key:String(h.key || ''), label:String(h.label || ''), before:sane(h.before), bad:!!h.bad})); hold = null; pick = null; tab = 'room'; hero = newHero(); walking = null;
  msg = 'Back to your free build.'; save(); timers(); render();
}
/* the software stage */
const HOSTRE = /^[A-Za-z0-9-]+$/;
function hostErr(v){
  if (!v) return 'Give the server a name.';
  if (v.length > 15) return 'Keep it to 15 characters or fewer. Longer names get cut short for older Windows networking (NetBIOS).';
  if (!HOSTRE.test(v)) return 'Use letters, numbers and hyphens only: no spaces, dots or underscores.';
  if (/^-|-$/.test(v)) return 'It can\u2019t start or end with a hyphen.';
  if (/^\d+$/.test(v)) return 'A name can\u2019t be only numbers.';
  return '';
}
function swForm(kind, f){
  const err = (id, t) => { const e = $('err-' + id); if (e) e.textContent = t; return false; };
  if (!(S.sw.os === 100 && up(S))) return false;
  if (kind === 'host') {
    const v = (f.get('host') || '').trim().toUpperCase(), e = hostErr(v);
    if (e) return err('host', e);
    return act('sw:host', `Named the server ${v}`, s => { s.sw.host = v; });
  }
  if (kind === 'net') {
    if (f.get('mode') !== 'static') return act('sw:net', 'Set NIC 1 to get its address from DHCP', s => { s.sw.mode = 'dhcp'; }, true);
    const v = k => (f.get(k) || '').trim(), ip = v('ip'), mask = v('mask'), gw = v('gw'), dns = v('dns');
    if (!ipOk(ip)) return err('net', 'The IP address needs four numbers from 0 to 255 with dots between, like 192.168.10.10.');
    if (!maskOk(mask)) return err('net', 'That isn\u2019t a valid subnet mask. The office uses 255.255.255.0.');
    if (!ipOk(gw)) return err('net', 'The gateway needs to be an address, like 192.168.10.1.');
    if (dns && !ipOk(dns)) return err('net', 'The DNS server needs to be an address, like 192.168.10.1.');
    const t = Object.assign(clone(S), {sw:Object.assign(clone(S.sw), {mode:'static', ip, mask, gw, dns})});
    const bad = issues(t).some(x => x.key === 'sw:net' && x.sev === 'mistake' && x.id !== 'sw-stale');
    return act('sw:net', `Set NIC 1 to ${ip} (mask ${mask}), gateway ${gw}, DNS ${dns || 'none'}`, s => { Object.assign(s.sw, {mode:'static', ip, mask, gw, dns}); }, bad);
  }
}
function journey(s){ // an office laptop tries to open \\SERVER\Shared, one stage at a time
  const w = s.sw, L = [], host = w.host || 'SERVER', NAMES7 = ['Connect', 'Get an address', 'Find the name', 'Find the way', 'Open a connection', 'Secure it', 'Use it'];
  const out = (stage, ok, why) => ({ok, stage, name:NAMES7[stage - 1], why, lines:L});
  L.push(['LAPTOP-07 (Office staff) opening \\\\' + host + '\\Shared', 'dim'], ['1 Connect: Ethernet connected, 1 Gbps', 'ok'], [`2 Get an address: ${NETW.laptop} from DHCP (router ${NETW.gw})`, 'ok']);
  if (!w.host) { L.push(['3 Find the name: the server hasn\u2019t been named yet', 'err']); return out(3, false, 'Name the server first, then add it to DNS.'); }
  L.push([`C:\\> nslookup ${host}`, 'dim']);
  if (!w.rec || w.rec.host !== w.host) { L.push([`*** router.contoso.local can\u2019t find ${host}: Non-existent domain`, 'err']); return out(3, false, 'Laptops find the server by name through the office DNS, and it has no record for it. Add one.'); }
  const ip = w.rec.ip;
  L.push([`Name: ${host}.contoso.local   Address: ${ip}`, 'ok'], [`C:\\> ping ${ip}`, 'dim']);
  const reach = up(s) && OFFICE.includes(s.net.nic) && w.mode === 'static' && w.ip === ip && sameNet(ip, NETW.sub, NETW.mask);
  if (ip === NETW.printer || ip === NETW.gw) { L.push([`Reply from ${ip}: bytes=32 time=2ms TTL=64`, 'warn']); L.push([`That reply came from the ${ip === NETW.printer ? 'printer' : 'router'}, not the server.`, 'err']); return out(4, false, `The server\u2019s address belongs to the ${ip === NETW.printer ? 'printer' : 'router'}. Give the server a free address.`); }
  if (!reach) {
    // same network: the laptop's own ARP gets no answer, so Windows reports it from the laptop. Off the network: it goes via the router and just times out
    L.push([sameNet(ip, NETW.sub, NETW.mask) ? `Reply from ${NETW.laptop}: Destination host unreachable.` : 'Request timed out.', 'err']);
    const why = !up(s) ? 'The server is off.' : !OFFICE.includes(s.net.nic) ? 'The server\u2019s NIC 1 isn\u2019t on an office port (1 to 4), so it\u2019s on a different network from the laptop.' : w.mode !== 'static' || w.ip !== ip ? 'The DNS record points at an address the server doesn\u2019t have.' : 'That address isn\u2019t on the office network.';
    return out(4, false, why);
  }
  if (w.mask !== NETW.mask && !sameNet(w.ip, NETW.laptop, w.mask)) { L.push(['Request timed out.', 'err']); return out(4, false, `The server\u2019s mask (${w.mask}) makes it think the laptop is on another network, so it sends its replies to the router instead of straight back. Here they get lost; on some networks they limp through, which makes this fault come and go.`); }
  L.push([`Reply from ${ip}: bytes=32 time<1ms TTL=128`, 'ok'], [`C:\\> Test-NetConnection ${host} -Port 445`, 'dim']);
  if (w.fw === 'on' && !w.smb) { L.push([`WARNING: TCP connect to (${ip} : 445) failed`, 'err'], ['TcpTestSucceeded : False', 'err']); return out(5, false, 'The server\u2019s firewall is blocking file sharing (TCP 445). Allow it, rather than turning the firewall off.'); }
  L.push(['TcpTestSucceeded : True', 'ok'], ['6 Secure it: SMB 3.1.1 session, signed', 'ok']);
  if (!w.share) { L.push(['The network name cannot be found.', 'err']); return out(7, false, 'There\u2019s no folder called Shared on the server yet. Share one.'); }
  L.push([`7 Use it: \\\\${host}\\Shared opened, test.txt saved (${w.share.perm === 'staff' ? 'Office staff: Change' : 'Everyone: Full control'})`, 'ok']);
  return out(8, true, '');
}
function action(a){
  a = String(a);
  if (a === 'finish') { const g = goals(S); if (S.mission ? (S.mdone || MISSIONS[S.mission].done(S)) : g.every(x => x.done)) openFinish(); return; }
  const swOk = S.sw.os === 100 && up(S);
  if (a === 'hold:server' && S.rack) return;
  if (a === 'hold:dimm' && (S.rack || dimms(S) >= 2) && hold !== 'dimm') return;     // only two sticks came in the box
  if (a === 'hold:disk' && !S.rack && diskCount(S) >= 2 && hold !== 'disk') return;
  if (a === 'hold:disk' && S.rack && !needSpare(S)) return;
  if (a.startsWith('mission:')) { const m = a.slice(8); if (m === 'leave') return S.mission ? leaveMission() : undefined; if (m === 'restart') return S.mission ? startMission(S.mission) : undefined; return MISSIONS[m] ? startMission(m) : undefined; }
  if (a === 'reset' && !S.trip) return;
  if (a === 'trip' && (!up(S) || S.trip)) return;
  if (a === 'fail' && !(up(S) && S.raid && storage(S) === 'ok')) return;
  if (a.startsWith('raid:') && !(up(S) && !S.raid && dimms(S) > 0 && diskCount(S) >= 2 && ['raid:0', 'raid:1'].includes(a))) return;
  if (a === 'preflight' && !S.rack) return;
  if (a === 'sw:install' && !(S.sw.os === 0 && up(S) && S.raid && ['ok', 'degraded', 'rebuilding'].includes(storage(S)))) return;
  if (a.startsWith('sw:') && a !== 'sw:install' && !swOk) return;
  if (a === 'sw:rec' && !(S.sw.host && S.sw.mode === 'static' && S.sw.ip)) return;
  if (a.startsWith('hold:')) { const h = a.slice(5); hold = hold === h ? null : h; pick = null; msg = !hold ? '' : h === 'server' && tab !== 'rack' ? 'Got the server. Walk over to the rack to mount it.' : 'Now choose where it goes.'; return render(); }
  if (a === 'reset') return act('reset', 'Reset Feed A\u2019s breaker', s => { s.trip = false; });
  if (a === 'sw:install') return act('sw:install', 'Started installing the operating system', s => { s.sw.os = 1; }), timers();
  if (a === 'sw:rec') return act('sw:net', `${S.sw.rec ? 'Updated' : 'Added'} the DNS record: ${S.sw.host} \u2192 ${S.sw.ip}`, s => { s.sw.rec = {host:s.sw.host, ip:s.sw.ip}; });
  if (a.startsWith('sw:share:')) { const p = a.slice(9); return act('sw:share', `Shared the folder \u201cShared\u201d: ${p === 'staff' ? 'Office staff can change' : 'Everyone has full control'}`, s => { s.sw.share = {perm:p}; }, p === 'everyone'); }
  if (a === 'sw:fw:off') return act('sw:fw', 'Turned the server\u2019s firewall off', s => { s.sw.fw = 'off'; }, true);
  if (a === 'sw:fw:on') return act('sw:fw', 'Turned the server\u2019s firewall on', s => { s.sw.fw = 'on'; });
  if (a === 'sw:smb') return act('sw:fw', S.sw.smb ? 'Removed the firewall rule for file sharing' : 'Allowed file sharing (TCP 445) through the firewall', s => { s.sw.smb = !s.sw.smb; });
  if (a.startsWith('sw:backup:')) { const b = a.slice(10); return act('sw:backup', b === 'nas' ? 'Set nightly backups to the office NAS' : b === 'same' ? 'Set nightly backups to the server\u2019s own disks' : 'Chose no backups', s => { s.sw.backup = b; }, b !== 'nas'); }
  if (a === 'sw:test') { const r = journey(S); return act('sw:test', r.ok ? 'Tested from LAPTOP-07: it opened the share' : `Tested from LAPTOP-07: stuck at stage ${r.stage}, ${r.name}`, s => { s.sw.test = r; }); }
  if (a === 'unrack') return choose('rack:out');
  if (a === 'power') {
    if (S.power) return act('power', 'Powered the server off', s => { s.power = false; });
    if (!S.psu[1] && !S.psu[2]) { msg = 'Nothing happens. Neither power supply is plugged in.'; return render(); }
    if (!psuIn(S,1) && !psuIn(S,2)) { msg = 'Nothing happens. Feed A is tripped and nothing is on Feed B.'; return render(); }
    return act('power', 'Powered the server on', s => { s.power = true; s.outage = false; });
  }
  if (a === 'trip') return act('trip', 'Tripped Feed A\u2019s breaker (test)', s => { s.trip = true; });
  if (a === 'fail') { const b = members(S)[1] != null ? members(S)[1] : 1; return act('fail', `Failed the disk in bay ${b + 1} (test)`, s => { s.diskFail = true; s.failBay = b; if (s.raid === '0') s.lost = true; }); }
  if (a.startsWith('raid:')) { const r = a.slice(5); return act('raid', `Set up the disks as RAID ${r}`, s => { s.raid = r; s.members = members(s); }, r === '0'); }
  if (a === 'preflight') return act('preflight', 'Ran the pre-flight check', s => { s.preflight = true; });
  if (a === 'restart') { if (S.mission) return startMission(S.mission); S = fresh(); H = []; hold = null; pick = null; tab = 'room'; hero = newHero(); walking = null; msg = 'Fresh start.'; save(); timers(); return render(); }
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-t]'), a = e.target.closest('[data-a]'), gp = e.target.closest('[data-go]'), rw = e.target.closest('[data-rewind]'), cl = e.target.closest('[data-close]'), fl = e.target.closest('#roomSvg');
  const tp = e.target.closest('[data-tip]'); if (tp) return tipAct(tp.dataset.tip, tp);
  if (e.target.closest('[data-fclose]')) return closeFinish();
  if (e.target.closest('#finDl')) return downloadFinish();
  if (rw) return rewind(+rw.dataset.rewind);
  if (cl) return closeHelp();
  if (t) return choose(t.dataset.t);
  if (a && !a.disabled) return action(a.dataset.a);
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
document.addEventListener('submit', e => { const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault(); swForm(f.dataset.form, new FormData(f)); });
document.addEventListener('change', e => { const r = e.target.closest('input[name="mode"]'); if (r) { const box = r.closest('form'); box.classList.toggle('dhcp', r.value !== 'static'); box.querySelectorAll('.grid4 input').forEach(i => { i.disabled = r.value !== 'static'; }); } });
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
window.__lab = {get S(){ return S; }, get H(){ return H; }, choose, action, rewind, issues:() => issues(S), goals:() => goals(S), setTab:t => { tab = t; render(); }, go, get hero(){ return hero; }, get walking(){ return !!walking; }, get hold(){ return hold; }, vmax:VMAX, swForm:(k, o) => swForm(k, {get:x => o[x]}), help:() => help(S), storage:() => storage(S), plan, free, openHelp, fidget, clockHands, openFinish, finishInfo, tipsShow, drawCard, set fidAuto(v){ fidAuto = !!v; }};
}
