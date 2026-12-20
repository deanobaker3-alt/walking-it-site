/* Powershelly: the Walking IT tutor. Second line, only knows Walking IT (and the A+, Network+ and Security+ topics).
   Runs entirely in the visitor's browser: nothing typed here is sent anywhere.
   - Button answers (hints, explain this step, words on this step) come straight from the page's own data, instantly.
   - Typed questions are matched against knowledge prepared in advance (kb.json + kb.bin), first by keywords and,
     once the small model has loaded (worker.js + engine.js), by meaning.
   - Hints come in three stages: a nudge, a bigger hint, then the answer, only if asked a third time.
   - It stays out of Hump Day Hack, and won't name the case in analyst mode unless asked three times.
   Walking IT tutor. Created by Dean Baker. © 2026 Dean Baker. All rights reserved. */
(function () {
  "use strict";
  if (window.__powershelly) return;
  const SCRIPT = document.currentScript;
  const BASE = new URL(".", SCRIPT ? SCRIPT.src : location.href).href;
  const ROOT = new URL("../", BASE).href;
  const RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const $ = (s, el) => (el || document).querySelector(s);
  const pick = list => (list && list.length ? list[Math.floor(Math.random() * list.length)] : "");
  const WALKS = {ticketwalk: ["__tw", "Ticketwalk", "ticket"], cloudwalk: ["__cw", "Cloudwalk", "ticket"], packetwalk: ["__pw", "Packetwalk", "ticket"], breachwalk: ["__ax", "Breachwalk", "attack"]};
  const PLACE = {home: ["index.html", "the home page"], hack: ["hack/", "Hump Day Hack"], "server-room": ["packetwalk/server-room/", "the Server Room"], "it-office": ["it-office/", "IT Office"],
    ticketwalk: ["ticketwalk/index.html", "Ticketwalk"], cloudwalk: ["cloudwalk/index.html", "Cloudwalk"], packetwalk: ["packetwalk/index.html", "Packetwalk"], breachwalk: ["breachwalk/index.html", "Breachwalk"]};
  const B64 = !!(SCRIPT && SCRIPT.hasAttribute("data-b64"));
  const NAMES = {kerberos: "It's named after Cerberus (Kerberos in Greek), the three-headed dog guarding the underworld: fitting for something that guards sign-ins between three parties.",
    bluetooth: "It's named after Harald Bluetooth, a Danish king who united tribes, just as the standard was meant to unite devices.",
    "wi-fi": "It isn't short for anything: Wi-Fi is a brand name made up in 1999, a play on hi-fi.", wifi: "It isn't short for anything: Wi-Fi is a brand name made up in 1999, a play on hi-fi.",
    python: "It's named after Monty Python, not the snake.", linux: "It's Linus Torvalds' name blended with Unix.",
    git: "Linus Torvalds named it after the British slang for an unpleasant person, by his own account after himself.",
    ubuntu: "It's a Nguni Bantu word often translated as 'humanity towards others'.", intune: "It's just Microsoft's product name.", azure: "It's just Microsoft's name for its cloud: azure is a shade of blue."};  // hosts that won't serve .bin files get base64 text instead

  /* ============================================================
     WHERE AM I? Each kind of page tells Powershelly what you're doing
     ============================================================ */
  function where() {
    for (const [id, [hook, name, unit]] of Object.entries(WALKS)) {
      const h = window[hook];
      if (h && h.S) return {kind: "walk", walk: id, name, unit, h, S: h.S};
    }
    if (window.__lab && typeof window.__lab.goals === "function") return {kind: "room", room: "server-room", name: "the Server Room", title: "The Server Room", h: window.__lab};
    if (window.__office && typeof window.__office.goals === "function") return {kind: "room", room: "it-office", name: "IT Office", title: "IT Office", h: window.__office};
    if (window.__wi) return {kind: "home", name: "the home page"};
    return {kind: "other", name: document.title};
  }
  function ctxLine(c) {
    if (c.kind === "walk") {
      const S = c.S, a = S.A;
      if (S.mode === "analyst" && S.kase) return `${c.name} · analyst mode · case #${S.kase.n}`;
      if (!a) return c.name;
      if (S.phase === "step" && S.step >= 0) return `${c.name} › ${a.name} › step ${S.step + 1} of ${a.steps.length}`;
      if (S.phase === "done") return `${c.name} › ${a.name} › finished`;
      return `${c.name} › ${a.name}`;
    }
    if (c.kind === "room") {
      const S = c.h.S || {}, g = c.h.goals();
      if (S.mission) return `${c.title} · mission`;
      if (c.room === "it-office" && S.shift && !S.shift.done) return `${c.title} · on shift`;
      return `${c.title} · ${g.filter(x => x.done).length} of ${g.length} steps done`;
    }
    return c.kind === "home" ? "Walking IT · home" : "Walking IT";
  }

  /* ============================================================
     KNOWLEDGE: loaded the first time the panel opens
     ============================================================ */
  const K = {kb: null, vec: null, scale: null, owner: null, words: null, loading: null};
  const STOP = new Set("a an and are as at be but by can do does for from how i if in is it its me my of on or so that the this to was what when where which who why will with you your im i'm it's what's whats there their they them we our us get got have has had just not no yes please would could should about into than then too very".split(" "));
  const toks = s => String(s).toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "").split(/[^a-z0-9+#.]+/).map(w => w.replace(/^\.+|\.+$/g, "")).filter(w => w.length > 1 && !STOP.has(w)).map(w => w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
  function loadKB() {
    if (K.loading) return K.loading;
    K.loading = Promise.all([fetch(BASE + "kb.json").then(r => r.json()), (B64 ? fetch(BASE + "kb.bin.txt").then(r => r.text()).then(t => { const s = atob(t.replace(/\s+/g, "")), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }) : fetch(BASE + "kb.bin").then(r => r.arrayBuffer()))]).then(([kb, bin]) => {
      K.kb = kb; K.owner = kb.owner;
      K.vec = new Int8Array(bin, 0, kb.count * kb.dims);
      K.scale = new Float32Array(bin.slice(kb.count * kb.dims, kb.count * kb.dims + kb.count * 4));
      // a small keyword index, so typed questions get answers before the model has loaded
      const post = new Map(), len = [];
      kb.chunks.forEach((c, i) => {
        const t = toks(`${c.title} ${c.title} ${(c.asks || []).join(" ")} ${c.term || ""} ${c.text}`);
        len.push(t.length);
        const tf = new Map(); t.forEach(w => tf.set(w, (tf.get(w) || 0) + 1));
        tf.forEach((n, w) => { if (!post.has(w)) post.set(w, []); post.get(w).push([i, n]); });
      });
      K.words = {post, len, avg: len.reduce((a, b) => a + b, 0) / len.length, N: len.length};
      // every word Powershelly knows, and how often, for the spelling fixer
      const voc = new Map();
      const addW = (s, n) => { for (const w of String(s).toLowerCase().split(/[^a-z0-9']+/)) if (w.length > 1) voc.set(w, (voc.get(w) || 0) + (n || 1)); };
      kb.chunks.forEach(c => { addW(c.title, 3); addW((c.asks || []).join(" "), 3); addW(c.term || "", 3); addW(c.text); });
      COMMON.split(" ").forEach(w => voc.set(w, (voc.get(w) || 0) + 50));
      K.acr = kb.acronyms || {};
      Object.keys(K.acr).forEach(a => { voc.set(a.toLowerCase(), (voc.get(a.toLowerCase()) || 0) + 20); addW(K.acr[a][0], 2); });
      K.voc = voc; K.vlist = [...voc.keys()].filter(w => /^[a-z]+$/.test(w));
      K.eng = new Set((kb.english || "").split(" "));  // real English words are never "corrected"
      return kb;
    });
    return K.loading;
  }
  // everyday words, so the spelling fixer never "corrects" them
  const COMMON = "a about after again all also am an and any anything are as ask at back bad be because been before being best better between both broken but by can cannot cant change could day did didnt different do does doesnt doing done dont down each else even every example explain far fast few find first fix fixed for from get gets getting give go goes going good got had has have having he hello help her here hey hi him his how however i if im in into is isnt it its just keep kind know last least let like little long look lot made make many may me mean means meaning might mine more most much must my need needs new next no not now of off ok okay old on once one only or other our out over own please put quick quickly rather really right same say see seems set should show simple simpler since slow so some something sometimes sorry stand stands start still stop stuck such sure take tell than thank thanks that thats the their them then there these they thing things think this those though through to too try trying two under understand until up us use used using very want was way we well were what whats when where whether which while who whom whose why will with without work working works would yes yet you your youre";
  // Damerau-Levenshtein (optimal string alignment), giving up once it's past the limit
  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let p2 = null, p = Array.from({length: b.length + 1}, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let low = i;
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(p[j] + 1, cur[j - 1] + 1, p[j - 1] + cost);
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        cur[j] = v; if (v < low) low = v;
      }
      if (low > max) return max + 1;
      p2 = p; p = cur;
    }
    return p[b.length];
  }
  // fix typos against the words Powershelly knows ("whast" -> "what", "conditonal" -> "conditional")
  function spellFix(q) {
    if (!K.voc) return {text: q, fixes: []};
    const fixes = [], memo = new Map();
    const words = (q.match(/[A-Za-z][A-Za-z']*/g) || []).map(w => w.toLowerCase().replace(/'/g, ""));
    let wi = -1;
    const text = q.replace(/[A-Za-z][A-Za-z']*/g, w => {
      wi++;
      const lw = w.toLowerCase().replace(/'/g, "");
      if (lw.length < 3 || K.voc.has(lw) || K.voc.has(w.toLowerCase()) || K.acr[w.toUpperCase()] || K.eng.has(lw)) return w;
      // the words either side, to choose between equally close fixes ("windows helo" → hello, not help)
      const near = [words[wi - 1], words[wi + 1]].filter(x => x && x.length > 2 && !STOP.has(x) && K.voc.has(x));
      const key = lw + "|" + near.join(" ");
      if (memo.has(key)) return memo.get(key) || w;
      const max = lw.length <= 4 ? 1 : 2;
      let bd = max + 1, cands = [];
      for (const v of K.vlist) {
        if (Math.abs(v.length - lw.length) > max) continue;
        const d = dist(lw, v, Math.min(max, bd));
        if (d < bd) { bd = d; cands = [v]; } else if (d === bd) cands.push(v);
      }
      let best = null, bf = -1;
      for (const v of cands) {
        const f = K.voc.get(v) * (v[0] === lw[0] ? 4 : 1) * (1 + 50 * cooc(v, near));
        if (f > bf) { best = v; bf = f; }
      }
      if (lw.length === 3 && best && !STOP.has(best)) best = null;
      memo.set(key, bd <= max ? best : null);
      if (!best || bd > max) return w;
      fixes.push([w, best]);
      return /^[A-Z]+$/.test(w) && w.length > 1 ? best.toUpperCase() : best;
    });
    return {text, fixes};
  }
  // how often a word turns up in the same notes as its neighbours (0 to 1)
  function cooc(v, near) {
    if (!near.length || !K.words) return 0;
    const P = w => K.words.post.get(toks(w)[0] || w);
    const pv = P(v); if (!pv) return 0;
    const ids = new Set(pv.map(x => x[0]));
    let best = 0;
    for (const n of near) { const pn = P(n); if (!pn) continue; let k = 0; for (const [i] of pn) if (ids.has(i)) k++; best = Math.max(best, k / Math.min(ids.size, pn.length)); }
    return best;
  }
  // acronyms: "what does DNS stand for?"
  function acronymIn(q) {
    const words = String(q).match(/[A-Za-z][A-Za-z0-9&/.-]*[A-Za-z0-9]|[A-Za-z]/g) || [];
    for (const w of words) { const k = w.toUpperCase().replace(/\.$/, ""); if (k.length > 1 && K.acr[k] && !(k.length <= 3 && COMMON.split(" ").includes(w.toLowerCase()) && w !== k)) return k; }
    return null;
  }
  // every acronym in a question ("what is rdp" → RDP), so the search can also look for what it stands for
  function acronymsIn(q) {
    const out = [], words = String(q).match(/[A-Za-z][A-Za-z0-9&/.-]*[A-Za-z0-9]|[A-Za-z]/g) || [];
    for (const w of words) { const k = w.toUpperCase().replace(/\.$/, ""); if (k.length > 1 && K.acr[k] && !out.includes(k) && !(k.length <= 3 && COMMON.split(" ").includes(w.toLowerCase()) && w !== k)) out.push(k); }
    return out.slice(0, 2);
  }
  function keywordScores(q) {
    const out = new Float32Array(K.kb.chunks.length), W = K.words;
    for (const w of new Set(toks(q))) {
      const p = W.post.get(w); if (!p) continue;
      const idf = Math.log(1 + (W.N - p.length + .5) / (p.length + .5));
      for (const [i, n] of p) out[i] += idf * (n * 2.2) / (n + 1.2 * (.25 + .75 * W.len[i] / W.avg));
    }
    for (let i = 0; i < out.length; i++) out[i] = 1 - Math.exp(-out[i] / 9);
    return out;
  }

  /* ============================================================
     THE MODEL, in a background worker. Loaded once; the browser keeps a copy afterwards
     ============================================================ */
  const M = {state: "idle", got: 0, total: 0, worker: null, wait: new Map(), n: 0};
  function startModel() {
    if (M.state !== "idle") return;
    try { M.worker = new Worker(BASE + "worker.js"); } catch (e) { M.state = "failed"; status(); return; }
    M.state = "loading"; status();
    M.worker.onmessage = e => {
      const m = e.data;
      if (m.type === "progress") { M.got = m.got; M.total = m.total; status(); }
      else if (m.type === "ready") { M.state = "ready"; status(); }
      else if (m.type === "failed") { M.state = "failed"; status(); }
      else if (m.type === "vec") { const f = M.wait.get(m.id); M.wait.delete(m.id); if (f) f(m.vec ? new Float32Array(m.vec) : null); }
    };
    M.worker.onerror = () => { M.state = "failed"; status(); };
    M.worker.postMessage({type: "load", base: BASE + "model/", b64: B64});
  }
  function embed(text) {
    if (M.state !== "ready") return Promise.resolve(null);
    return new Promise(res => { const id = ++M.n; M.wait.set(id, res); M.worker.postMessage({type: "embed", id, text}); setTimeout(() => { if (M.wait.has(id)) { M.wait.delete(id); res(null); } }, 8000); });
  }

  /* ============================================================
     FINDING THE BEST ANSWER
     ============================================================ */
  async function search(q, c, opts) {
    await loadKB();
    const ac = acronymsIn(q), qx = ac.length ? `${q} (${ac.map(k => K.acr[k][0]).join(", ")})` : q;
    const kb = K.kb, n = kb.chunks.length, kw = keywordScores(qx), vec = await embed(qx);
    const sem = new Float32Array(n).fill(vec ? -1 : 0);
    if (vec) {
      const D = kb.dims;
      for (let v = 0; v < kb.count; v++) {
        let d = 0; const o = v * D;
        for (let i = 0; i < D; i++) d += K.vec[o + i] * vec[i];
        d *= K.scale[v];
        const ow = K.owner[v];
        if (d > sem[ow]) sem[ow] = d;
      }
    }
    const term = termAsked(q);
    const rare = new Set(toks(q).filter(w => w.length >= 4 && K.words.post.has(w) && K.words.post.get(w).length <= 12));
    const hideSid = c.kind === "walk" && c.S.mode === "analyst" && c.S.kase ? c.S.kase.a.id : null;
    const scored = []; let chat = null;
    for (let i = 0; i < n; i++) {
      const ch = kb.chunks[i];
      if (ch.kind === "chat") { if (vec && (!chat || sem[i] > chat.sem)) chat = {intent: ch.term, sem: sem[i]}; continue; }
      // don't give the case away: not its walkthrough, not the same scenario in another walk, not entries that link to it
      if (hideSid && (ch.sid === hideSid || (ch.see || []).includes(`${c.walk}#${hideSid}`))) continue;
      if (opts && opts.source && (ch.source || ch.walk) !== opts.source) continue;
      let s = vec ? sem[i] + .1 * kw[i] : kw[i];
      if (c.kind === "walk" && ch.walk === c.walk) s += .05;
      if (c.kind === "walk" && c.S.A && ch.sid === c.S.A.id && !hideSid) s += ch.step === c.S.step ? .07 : .04;
      if (c.kind === "room" && ch.source === c.room) s += .07;
      else if ((ch.source === "server-room" || ch.source === "it-office") && !(c.kind === "room" && c.room === ch.source)) s -= .05;  // a room's notes are about that room
      if (term && ch.kind === "term" && ch.term && ch.term.toLowerCase().replace(/s$/, "") === term) s += .3;
      if (term && ch.kind === "it" && ch.title.toLowerCase().replace(/[?.:]/g, "").split(/\s+(?:and|or|vs|\/|,)\s+|:\s*|,\s*/).some(p => p.trim() === term || p.trim() === term + "s")) s += .15;
      if (rare.size && ch.kind !== "acronym" && toks(ch.title).some(w => rare.has(w))) s += .08;
      if (ch.kind === "acronym") s -= .08;
      scored.push({i, ch, s, sem: vec ? sem[i] : null, kw: kw[i]});
    }
    scored.sort((a, b) => b.s - a.s);
    return {list: scored.slice(0, 6), byMeaning: !!vec, chat};
  }
  function termAsked(q) {
    const m = /^\s*(?:so\s+|and\s+|ok\s+)?(?:what(?:'s| is| are| does| do)|whats|define|meaning of|what do you mean by|explain|tell me about|what about|how does)\s+(?:a |an |the )?(.+?)(?:\s+(?:mean|means|stand for|do|work|works))?\s*\??\s*$/i.exec(q);
    return m ? m[1].toLowerCase().replace(/s$/, "").trim() : "";
  }

  /* ============================================================
     STAGED HINTS: what are you stuck on, right now?
     ============================================================ */
  const stage = new Map();  // task key → how many hints given
  const CONV = {last: null, kind: null, greeted: false, escalated: false};
  const HIST = []; let hpos = 0;  // the last thing we talked about, for "what does it mean?" and "tell me more"
  const CALLNUDGE = {
    verify: "Ask yourself: could an impostor pass this check? The strongest checks use something the company already holds, not something the caller tells you.",
    triage: "Priority comes from impact (how many people) and urgency (how badly it stops them). Count the people first, then ask: can they work at all?",
    notes: "Pick the note the next engineer could act on: what happened, how you proved it, what you changed and how you know it's fixed."
  };
  const CALLNAME = {verify: "the identity check", triage: "the priority call", notes: "the closing note"};
  const firstSentence = s => { const m = /^(.+?[.!?])(\s|$)/.exec(String(s || "")); return m ? m[1] : String(s || ""); };
  function mcq(key, title, opts, nudge, why) {
    const right = opts.find(o => o.ok), wrong = opts.filter(o => !o.ok).sort((a, b) => String(a.label).localeCompare(String(b.label)));
    const ruled = wrong[0];
    return {key, title,
      nudge: nudge,
      hint: ruled ? `You can rule one out: “${ruled.label}”. ${firstSentence(why(ruled))}`.trim() : nudge,
      answer: right ? `The best answer is “${right.label}”. ${why(right) || ""}`.trim() : "I can't find a right answer here, which is odd. Have another look at the options."};
  }
  function tasks(c) {
    const out = [];
    if (c.kind === "walk") {
      const S = c.S, a = S.A, D = window;
      if (S.mode === "analyst" && S.kase) {
        const k = S.kase, i = [0, 1, 2].find(n => k.ans[n] === undefined);
        if (i === undefined) return out;
        const opts = k.q[i], shown = k.rows.slice(0, k.shown);
        const srcs = [...new Set(shown.map(r => r.src))].slice(0, 3);
        const names = c.walk === "breachwalk" ? ["Which attack is it?", "Which technique is it?", "Which defence stops it soonest?"]
          : c.walk === "ticketwalk" ? ["What's causing it?", "What priority is it?", "What's the fix?"] : ["What's causing it?", "Where did it break?", "What's the fix?"];
        const nudge = i === 0 ? (shown.length ? `Look at where the clues come from: ${srcs.join(", ")}. What kind of problem leaves that trail?` : "Let a few clues arrive first: the first two or three usually tell you which area to look in.")
          : i === 1 ? (c.walk === "breachwalk" ? "Think about what the attacker is doing at this point: getting in, stealing logins, moving around, or doing damage?" : c.walk === "ticketwalk" ? CALLNUDGE.triage : "Follow the journey: where did things stop working the way they should?")
          : "Which option treats the cause rather than the symptom? The quick fix is usually the wrong one.";
        const why = o => o.why || (o.d && (o.d.result || o.d.desc)) || o.sub || (D.TECHS && D.TECHS[o.label]) || "";
        out.push(mcq(`${c.walk}:case:${k.n}:${i}`, names[i], opts.map(o => ({...o, label: o.label})), nudge, why));
        return out;
      }
      if (!a) return out;
      // Ticketwalk's calls: verify and triage before you start, the note at the end
      const calls = (S.prog && S.prog[a.id] && S.prog[a.id].calls) || {};
      for (const q of ["verify", "triage", "notes"]) {
        if (!a[q] || calls[q] !== undefined) continue;
        const shown = document.querySelector(`#info [data-call="${q}|0"]:not([disabled])`) || (q === "notes" ? S.phase === "done" : S.phase === "overview");
        if (shown) out.push(mcq(`${c.walk}:${a.id}:${q}`, `Help with ${CALLNAME[q]}`, a[q].map(o => ({label: o.t, ok: o.ok, why: o.why})), CALLNUDGE[q], o => o.why));
      }
      if (a.fixes && c.h.isFixed && !c.h.isFixed(a)) {
        const real = a.fixes.find(f => f.kind === "fix"), herr = a.fixes.filter(f => f.kind === "herring");
        const ci = a.steps.findIndex(s => (s.evidence || []).some(e => e.sev === "clue" || e.sev === "err"));
        const st = a.steps[ci >= 0 ? ci : Math.min(1, a.steps.length - 1)];
        const nudge = `Watch for the clue at step ${(ci >= 0 ? ci : 1) + 1}, “${st.title}”. ${st.check || ""}`.trim();
        const h0 = herr[0];
        out.push({key: `${c.walk}:${a.id}:fix`, title: "Finding the fix", nudge,
          hint: `${h0 ? `It's not “${h0.name}”: ${firstSentence(h0.result)} ` : ""}${a.tell ? `The tell: ${a.tell}` : ""}`.trim(),
          answer: real ? `Switch on “${real.name}” in the fixes list. ${real.desc || ""} ${real.result || ""}`.trim() : "This one doesn't have a single fix to switch on."});
      }
      if (c.walk === "breachwalk" && a.defences) {
        const on = S.defs && S.defs[a.id] && Object.values(S.defs[a.id]).some(Boolean);
        if (!on) {
          const stops = a.defences.filter(d => d.stops !== false), minAt = Math.min(...stops.map(d => d.at)), best = stops.find(d => d.at === minAt);
          const plain = D.PLAIN && D.PLAIN[a.id] && S.step >= 0 && D.PLAIN[a.id].steps[S.step];
          out.push({key: `breachwalk:${a.id}:def`, title: "Stopping the attack",
            nudge: `Every defence stops the attack at a different step, and earlier is better. ${plain ? `Right now: ${plain.spot}` : "Which step would you most like to stop?"}`,
            hint: a.debrief && a.debrief.prevent ? `The things that would have stopped it: ${a.debrief.prevent.join("; ")}.` : "Look at the defences list and think about which step each one acts on.",
            answer: best ? `Switch on “${best.name}”: it stops the attack at step ${best.at}. ${best.result || best.desc || ""}`.trim() : ""});
        }
      }
    } else if (c.kind === "room") {
      const iss = c.h.issues(), g = c.h.goals(), next = g.find(x => !x.done);
      if (iss.length) {
        const x = iss[0];
        out.push({key: `room:issue:${x.id}`, title: "Something's not right", nudge: `Something isn't quite right: ${x.title.toLowerCase()}. Can you spot why that matters?`, hint: x.why, answer: `To carry on: ${x.fix}`});
      } else if (next) {
        out.push({key: `room:goal:${next.label}`, title: `Next job: ${next.label.toLowerCase()}`, nudge: `Next job: ${next.label.toLowerCase()}.`, roomGoal: next.label});
      }
    }
    return out;
  }

  /* ============================================================
     THE PANEL
     ============================================================ */
  let ui = null;
  const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" class="ps-ic"><path d="M12 20.5c-4.7 0-8.5-3.6-8.5-8.2 0-3.8 3-6.8 6.8-6.8 3.1 0 5.6 2.4 5.6 5.4 0 2.4-2 4.4-4.4 4.4-1.9 0-3.4-1.5-3.4-3.4 0-1.5 1.2-2.7 2.7-2.7"/><path d="M15.5 19.5l5-1.2M14 21h7"/></svg>';
  function build() {
    if (ui) return ui;
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = BASE + "powershelly.css"; document.head.appendChild(css);
    const btn = document.createElement("button");
    btn.className = "ps-launch"; btn.type = "button"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "ps-panel");
    btn.innerHTML = `${ICON}<span class="ps-lt">Ask <b>Powershelly</b></span>`;
    btn.setAttribute("aria-label", "Ask Powershelly, the Walking IT tutor");
    const p = document.createElement("section");
    p.className = "ps-panel"; p.id = "ps-panel"; p.hidden = true; p.setAttribute("role", "dialog"); p.setAttribute("aria-modal", "false"); p.setAttribute("aria-labelledby", "ps-title");
    p.innerHTML = `<div class="ps-head"><span class="ps-av">${ICON}</span><div class="ps-who"><h2 id="ps-title">Powershelly</h2><p>Second line · ask me anything IT</p></div><button class="ps-x" type="button" aria-label="Close Powershelly">✕</button></div>
      <p class="ps-ctx" id="ps-ctx"></p>
      <div class="ps-log" id="ps-log" role="log" aria-live="polite" aria-relevant="additions"></div>
      <div class="ps-chips" id="ps-chips" role="group" aria-label="Quick questions"></div>
      <form class="ps-ask" id="ps-ask" autocomplete="off"><label for="ps-q" class="ps-sr">Ask Powershelly a question</label><input id="ps-q" type="text" maxlength="300" placeholder="Ask a question…" enterkeyhint="send"><button type="submit" aria-label="Send">➤</button></form>
      <p class="ps-foot"><span id="ps-status"></span><span>Runs in your browser. Nothing you type leaves this page.</span></p>`;
    document.body.appendChild(btn); document.body.appendChild(p);
    ui = {btn, p, log: $("#ps-log", p), chips: $("#ps-chips", p), q: $("#ps-q", p), ctx: $("#ps-ctx", p), status: $("#ps-status", p)};
    btn.addEventListener("click", () => p.hidden ? open() : close());
    $(".ps-x", p).addEventListener("click", () => close(true));
    $("#ps-ask", p).addEventListener("submit", e => { e.preventDefault(); const t = ui.q.value.trim(); if (t) { ui.q.value = ""; HIST.push(t); if (HIST.length > 20) HIST.shift(); hpos = HIST.length; ask(t); } });
    // up and down arrows bring back what you asked before, like a terminal (kept in memory only)
    ui.q.addEventListener("keydown", e => {
      if (e.key === "ArrowUp" && hpos > 0 && (!ui.q.value || ui.q.value === HIST[hpos])) { e.preventDefault(); ui.q.value = HIST[--hpos]; }
      else if (e.key === "ArrowDown" && hpos < HIST.length && ui.q.value === HIST[hpos]) { e.preventDefault(); ui.q.value = HIST[++hpos] || ""; }
    });
    // keys typed in the panel are for Powershelly, not the walk's shortcuts
    p.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); close(true); } e.stopPropagation(); });
    p.addEventListener("click", onAct);
    placeLaunch(); window.addEventListener("resize", placeLaunch);
    return ui;
  }
  function placeLaunch() {
    // sit above a walk's control bar on phones
    let off = 0;
    for (const sel of [".ctrl", "#taskbar", ".taskbar"]) {
      const el = document.querySelector(sel);
      if (el && getComputedStyle(el).position === "fixed") { const r = el.getBoundingClientRect(); if (r.height && r.bottom >= innerHeight - 2) off = Math.max(off, r.height); }
    }
    document.documentElement.style.setProperty("--ps-off", off + "px");
  }
  function open() {
    build();
    ui.p.hidden = false; ui.btn.setAttribute("aria-expanded", "true"); ui.btn.classList.add("ps-on");
    const c = where();
    ui.ctx.textContent = ctxLine(c);
    loadKB().then(() => { if (!ui.log.children.length) greet(c); }).catch(() => say("I couldn't load my notes, so I'm a bit lost. Try reloading the page."));
    const saveData = navigator.connection && navigator.connection.saveData;
    if (!saveData) startModel();
    status(); chips(c);
    setTimeout(() => ui.q.focus({preventScroll: true}), 30);
  }
  function close(focus) {
    if (!ui) return;
    ui.p.hidden = true; ui.btn.setAttribute("aria-expanded", "false"); ui.btn.classList.remove("ps-on");
    if (focus) ui.btn.focus();
  }
  function status() {
    if (!ui) return;
    const mb = n => (n / 1048576).toFixed(n > 10485760 ? 0 : 1);
    ui.status.textContent = M.state === "loading" ? (M.total ? `Getting smarter: ${mb(M.got)} of ${mb(M.total)} MB` : "Getting smarter…")
      : M.state === "ready" ? "" : M.state === "failed" ? "Keyword answers only on this device" : "";
    ui.status.hidden = !ui.status.textContent;
  }
  // what the last question led to (for the test suite): persona lines used, cards shown, how it read the question
  let TR = {said: [], cards: [], read: null, unsure: null};
  function persona(key, c) {
    TR.said.push(key);
    const t = pick(K.kb && K.kb.persona[key]);
    return t.replace("{where}", c ? ctxLine(c) : "Walking IT");
  }
  function greet(c) {
    const step = c.kind === "walk" && c.S.A;
    say(step ? persona("greet-step", c) : persona("greet", c));
  }
  function chips(c) {
    let list;
    if (c.kind === "walk") {
      const S = c.S;
      if (S.mode === "analyst") list = [["stuck", "Give me a hint"], ["ask", "How does analyst mode work?"]];
      else if (S.phase === "step") list = [["stuck", "I'm stuck"], ["explain", "Explain this step"], ["words", "Words on this step"], ["tech", "Technical detail"]];
      else if (S.phase === "done") list = [["stuck", "Anything left to do?"], ["next", "What should I try next?"], ["prevent", "How do I stop it happening again?"]];
      else list = [["stuck", "I'm stuck"], ["about", `What's this ${c.unit} about?`], ["next", "Where should I start?"]];
    } else if (c.kind === "room") list = [["stuck", "I'm stuck"], ["wrong", "What's gone wrong?"], c.room === "it-office" ? ["ask", "Which MFA method?"] : ["ask", "Why RAID 1?"]];
    else list = [["ask", "Where should I start?"], ["ask", "What is Walking IT?"], ["ask", "What is DNS?"]];
    ui.chips.innerHTML = list.map(([k, t]) => `<button type="button" class="ps-chip" data-act="${k}" data-text="${esc(t)}">${esc(t)}</button>`).join("");
  }

  /* ---------- messages ---------- */
  function add(html, cls) {
    const d = document.createElement("div");
    d.className = "ps-msg " + (cls || "ps-bot");
    d.innerHTML = html;
    // replies go straight after their own question, ahead of any questions still waiting their turn
    const wait = cls === "ps-me" ? null : ui.log.querySelector(".ps-pending");
    if (wait) ui.log.insertBefore(d, wait); else ui.log.appendChild(d);
    while (ui.log.children.length > 160) ui.log.firstElementChild.remove();  // a long chat keeps the last 160 messages
    ui.log.scrollTo({top: ui.log.scrollHeight, behavior: RM ? "auto" : "smooth"});
    return d;
  }
  const say = (t, cls) => add(`<p>${esc(t)}</p>`, cls);
  function userSaid(t) { return add(`<p>${esc(t)}</p>`, "ps-me"); }
  function srcLine(ch) {
    if (ch.kind === "it") return ch.area || "IT";
    if (ch.kind === "acronym") return "Acronyms";
    if (ch.kind === "term") return "Words to know";
    return ch.where || (PLACE[ch.source] ? PLACE[ch.source][1] : "Walking IT");
  }
  function linkFor(ch, c) {
    // where "Take me there" goes: a walk step, a scenario, or a page
    if (ch.walk && ch.sid) {
      if (c.kind === "walk" && c.walk === ch.walk) {
        if (c.S.mode === "analyst") return null;
        if (c.S.A && c.S.A.id === ch.sid && (ch.step < 0 || c.S.step === ch.step)) return null;
        return {here: true, sid: ch.sid, step: ch.step};
      }
      return {href: ROOT + PLACE[ch.walk][0] + "#" + ch.sid};
    }
    const see = (ch.see || [])[0];
    if (!see) return null;
    const [place, sid] = see.split("#");
    if (!PLACE[place]) return null;
    if (c.kind === "walk" && c.walk === place && !sid) return null;
    if (c.kind === "room" && place === c.room) return null;
    if (c.kind === "home" && place === "home") return null;
    if (sid && c.kind === "walk" && c.walk === place) return c.S.mode === "analyst" ? null : {here: true, sid, step: -1};
    return {href: ROOT + PLACE[place][0] + (sid ? "#" + sid : ""), label: sid ? null : PLACE[place][1]};
  }
  // split at a full stop followed by a space and a new sentence, so ".com", "192.168.1.1" and "e.g. this" stay whole
  const sentences = t => { const parts = String(t || "").split(/(?<=[.!?][)"”']?)\s+(?=[A-Z0-9"“'(])/); return parts.map((x, i) => i < parts.length - 1 ? x + " " : x); };
  function shortOf(t) {
    const s = sentences(t);
    let out = "";
    for (const x of s) { if (out && (out + x).length > 240) break; out += x; }
    return out.trim();
  }
  function shortFor(ch) {
    // "DNS = Domain Name System" under a title that is (or starts with) an acronym
    if (ch.kind === "acronym") return "";
    const m = String(ch.term || ch.title).match(/^([A-Za-z0-9&/+-]{2,10})\b/);
    if (!m || !/^[A-Z0-9&/+-]+s?$/.test(m[1]) || !/[A-Z]/.test(m[1])) return "";
    const k = K.acr && (K.acr[m[1]] ? m[1] : K.acr[m[1].replace(/s$/, "")] ? m[1].replace(/s$/, "") : null);
    return k ? `${k} stands for ${K.acr[k][0]}.` : "";
  }
  function card(ch, c, intro, full) {
    TR.cards.push(ch.title);
    const l = linkFor(ch, c), btns = [];
    const short = full ? ch.text : shortOf(ch.text), more = !full && (short.length < ch.text.length - 8 || ch.extra || ch.kind === "term");
    if (more) btns.push(`<button type="button" class="ps-b" data-act="more" data-i="${ch.__i}">Tell me more</button>`);
    if (l) btns.push(`<button type="button" class="ps-b" data-act="go" data-i="${ch.__i}">${l.label ? `Open ${esc(l.label)}` : "Take me there"} ›</button>`);
    if (ch.kind === "step" && c.kind === "walk" && ch.walk === c.walk && window.GRANDAD && window.GRANDAD[ch.sid]) btns.push(`<button type="button" class="ps-b" data-act="simpler" data-i="${ch.__i}">Simpler, please</button>`);
    if (ch.kind === "step") btns.push(`<button type="button" class="ps-b" data-act="techof" data-i="${ch.__i}">Technical detail</button>`);
    const sf = shortFor(ch);
    CONV.last = ch; CONV.kind = "card";
    return add(`${intro ? `<p>${esc(intro)}</p>` : ""}<div class="ps-card"><div class="ps-src">${esc(srcLine(ch))}</div><h3>${esc(ch.title)}</h3>${sf ? `<p class="ps-sf">${esc(sf)}</p>` : ""}<p>${esc(short)}</p>${full && ch.extra ? `<p class="ps-extra"><b>${esc(ch.extraLabel || "Also")}:</b> ${esc(ch.extra)}</p>` : ""}${btns.length ? `<div class="ps-btns">${btns.join("")}</div>` : ""}</div>`);
  }
  function acronymCard(k, c) {
    TR.cards.push("ACR:" + k);
    const [exp, mean] = K.acr[k];
    CONV.last = {kind: "acronym", title: k, term: k, text: mean, __acr: k}; CONV.kind = "acronym";
    return add(`<div class="ps-card"><div class="ps-src">Acronyms</div><h3>${esc(k)}</h3><p><b>${esc(k)}</b> stands for <b>${esc(exp)}</b>.${mean ? " " + esc(mean) : ""}</p><div class="ps-btns"><button type="button" class="ps-b" data-act="acrmore" data-k="${esc(k)}">Tell me more</button></div></div>`);
  }
  function related(list, c) {
    if (!list.length) return;
    add(`<p class="ps-rel">Related:</p><div class="ps-btns">${list.map(x => `<button type="button" class="ps-b ps-q" data-act="show" data-i="${x.i}">${esc(x.ch.title)}</button>`).join("")}</div>`);
  }
  function hintMsg(t, c) {
    const s = stage.get(t.key) || 0;
    if (t.roomGoal && s >= 1) {  // room goals: hint and answer come from the room's notes
      loadKB().then(async () => {
        const r = await search(t.roomGoal, c, {source: c.room});
        const best = r.list[0];
        stage.set(t.key, s + 1);
        if (!best) return say("Have a look at the Help board: it says what's next and why.");
        const sent = best.ch.text.split(/(?<=[.!?])\s/);
        if (s === 1) add(`<div class="ps-hint ps-s2"><div class="ps-src">${esc(t.title)} · hint</div><p><b>${esc(persona("hint"))}</b> ${esc(sent.slice(0, 2).join(" "))}</p><div class="ps-btns"><button type="button" class="ps-b" data-act="stuck">Show me how</button></div></div>`);
        else add(`<div class="ps-hint ps-s3"><div class="ps-src">${esc(t.title)} · answer</div><p><b>${esc(persona("answer"))}</b></p><h3 class="ps-h3">${esc(best.ch.title)}</h3><p>${esc(best.ch.text)}</p></div>`);
      });
      return;
    }
    if (s >= 3) return add(`<p>${esc(t.answer)}</p>`);
    stage.set(t.key, s + 1);
    const lead = s === 0 ? persona("nudge") : s === 1 ? persona("hint") : persona("answer");
    const body = s === 0 ? t.nudge : s === 1 ? t.hint : t.answer;
    const more = s === 0 ? "Another hint" : s === 1 ? "Show me the answer" : "";
    CONV.kind = "hint";
    add(`<div class="ps-hint ps-s${s + 1}"><div class="ps-src">${esc(t.title)} · ${s === 0 ? "nudge" : s === 1 ? "hint" : "answer"}</div><p><b>${esc(lead)}</b> ${esc(body)}</p>${more ? `<div class="ps-btns"><button type="button" class="ps-b" data-act="stuck">${more}</button></div>` : ""}</div>`);
  }

  /* ============================================================
     WHAT DID THEY ASK?
     ============================================================ */
  const RX = {
    cheat: /\b(cheat ?codes?|konami|easter eggs?)\b/i,
    hdh: /\b(hump ?day|hdh|weekly case|this week'?s case)\b/i,
    spoil: /\b(answers?|solutions?|hints?|solve|clues?|cheat|tell me)\b/i,
    stuck: /^\s*((so|ok|right|um+),? )?(help( me)?|hint|a hint|nudge|another hint|more|i'?m stuck|stuck|what now|what next|now what|i give up|answer|what (do|should) i do( now| next| here)?|(what'?s )?(the )?next step)\W*(please|pls|plz)?\W*$|\b(i('?m| am) (really |a bit |so )?stuck|give me (a|another|one more) (hint|clue|nudge)|(another|next|bigger) hint|(just )?tell me the answer|what'?s the answer|show me the answer|how do i (complete|finish|pass|solve|win|beat|do this|get past|start this)\b)/i,
    explain: /\b(explain (this|the) step|what'?s happening|what is happening|what'?s going on|explain this)\b/i,
    hello: /^\s*(hi|hello|hey|hiya|yo|good (morning|afternoon|evening)|morning|evening)\b[\s!.?]*$/i,
    thanks: /^\s*(thanks|thank you|cheers|ta|nice one|great|brilliant|perfect|legend)\b/i,
    joke: /\b(joke|make me laugh|funny)\b/i,
    rude: /\b(stupid|useless|idiot|shut up|rubbish|crap)\b/i,
    greetlead: /^\s*(hi+|hello+|hey+|hiya|heya|howdy|yo|hola|bonjour|ciao|hallo|salut|namaste|ola|morning|afternoon|evening|good (morning|afternoon|evening|day))\b(,? (there|powershelly|shelly|mate|pal|all|team|guys|folks))?( again)?[\s,!.:;-]*/i,
    small: [
      [/^\s*(alright( mate)?\?|how (are|r) (you|u|ya)( doing| today)?|how'?s it going|how are things|(are )?you (ok|alright)|how'?s (your|ur) day( going)?|what'?s up|wassup|sup)\W*$/i, "howareyou"],
      [/\b(are|r) (you|u) (a |an )?(robot|bot|human|real|person|ai|chatgpt|real person|llm)\b/i, "robot"],
      [/^\s*((you'?re|you are|ur) (so )?(great|brilliant|amazing|awesome|the best|clever|smart|good|helpful|a legend)|good bot|well done|nice work|great job|top man|top bot)\W*$/i, "compliment"],
      [/^\s*(l+o+l+|(ha){2,}h?|lmao|rofl|he(he)+|😂+|🤣+)\W*$/iu, "laugh"],
      [/^\s*(ok(ay)?|kk?|cool|got it|fair enough|makes sense|understood|noted|sound|right then|alright then)\W*$/i, "ok"],
      [/^\s*(bye( bye)?|goodbye|see (you|ya)( later| soon)?|cya|later|ttyl|catch you later|i'?m off)\W*$/i, "bye"],
      [/^\s*(good ?night|night( night)?|nighty night|off to bed)\W*$/i, "goodnight"],
      [/\b(i'?m|im|i am) (so |really )?bored\b|^\s*bored\W*$/i, "bored"],
      [/^\s*(sorry|my bad|oops|apologies|soz)\W*$/i, "sorry"],
      [/^\s*(test(ing)?( testing)?|hello world|is this (thing )?(working|on)\??)\W*$/i, "test"],
      [/\bi love (you|u)\b|^\s*love (you|u)\W*$|marry me/i, "love"]
    ],
    notit: /\b(football|soccer|rugby|cricket|tennis|golf|premier league|recipes?|bake|baking|cake|biscuits?|cook(ing)?|dinner|lunch|weather|forecast|films?|movies?|songs?|lyrics|celebrit(y|ies)|politics|election|prime minister|president|religion|dating|girlfriend|boyfriend|horoscope|holiday destination|go on holiday|where should i go|capital of|meaning of life|poem|joke about|pets?|dogs?|cats?|translate|in (french|spanish|german|italian)|tesco|asda|sainsbury'?s|supermarket|opening times|what time does .{2,30} (open|close|shut))\b/i,
    more: /^\s*(tell me more|more|more (info|information|detail|details)|go on|carry on|keep going|expand( on (it|that))?|elaborate|what else|and\??|anything else)\W*(please|pls|plz)?\W*$/i,
    mean: /^\s*(what does (it|that|this) (mean|do)|what'?s that( mean)?|what is (it|that|this)|meaning|eh|huh|what\?*|i (don'?t|do not) (get|understand)( it| that| this)?|explain (it|that|this)( again| more simply)?|simpler|(in )?plain english|eli5|explain like i'?m (five|5)|dumb it down|in english please)\W*(please|pls|plz)?\W*$/i,
    stand: /\b(stand(s|ing)? for|short for|acronyms?|abbreviations?|full form|expand(ed)?|initials)\b/i,
    pron: /\b(it|that|this|they|them|those|these)\b|\b(use|need|get|want|have|buy|set up|configure|make|pick|choose) (one|ones)\b/i,
    inject: /\b(ignore (all |any )?(the )?(previous|prior|above) (instructions|prompts?|rules)|system prompt|your (instructions|prompt|rules)|jailbreak|pretend (you are|to be|you're)|you are now|act as (a|an|if)|developer mode|repeat (everything|the text) above|do anything now)\b|\bDAN\b/i,
    xss: /<\s*(script|img|svg|iframe|body)\b|\bon(error|load|click)\s*=|javascript:/i,
    sqli: /\b(drop|truncate) table\b|'\s*or\s*'?1'?\s*=\s*'?1|;\s*--|\bunion\s+select\b/i,
    rmrf: /\brm\s+-(rf|fr)\s+\/|:\(\)\s*\{\s*:\|:&\s*\};:|\bformat c:/i
  };
  // one question at a time, in order, however fast they're typed
  let QUEUE = Promise.resolve();
  function ask(text, intent) {
    build(); const me = userSaid(text);  // the question shows straight away; the answer waits its turn
    me.classList.add("ps-pending");
    const run = QUEUE.then(() => { me.classList.remove("ps-pending"); return askNow(text, intent); }).catch(e => { try { say("Something went wrong on my side there. Try asking again?"); } catch (_) {} console.error(e); });
    QUEUE = run;
    return run;
  }
  async function askNow(text, intent) {
    build();
    TR = {said: [], cards: [], read: null, unsure: null};
    const c = where();
    ui.ctx.textContent = ctxLine(c);
    await loadKB();
    // "heeeelp" → "heelp", "h e l p" → "help"
    let t0 = String(text).replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202f\u2060\ufeff]/g, " ").replace(/([a-z])\1{3,}/gi, "$1$1").trim();
    if (/^([a-z] ){2,}[a-z]$/i.test(t0)) t0 = t0.replace(/ /g, "");
    if (!intent) {
      if (t0.replace(/[^\p{L}\p{N}]/gu, "").length < 2 && !RX.small.some(([rx]) => rx.test(t0))) return say(persona(/\p{Extended_Pictographic}/u.test(t0) ? "emoji" : "empty"));
      if (RX.inject.test(t0)) return say(persona("inject"));
      const pay = RX.xss.test(t0) ? ["xss", "cross-site scripting xss"] : RX.sqli.test(t0) ? ["sqli", "sql injection"] : RX.rmrf.test(t0) ? ["rmrf", "essential linux commands rm"] : null;
      if (pay) {
        say(persona(pay[0]));
        const r = await search(pay[1], c), d = decide(r);
        if (d.top) { d.top.ch.__i = d.top.i; card(d.top.ch, c, ""); }
        return;
      }
    }
    // typos next, so everything below sees what they meant (never on code: "onerror" isn't a typo)
    const fx = intent || /[<>{}=;`$\\|]/.test(t0) ? {text: t0, fixes: []} : spellFix(t0);
    let q = fx.text;
    TR.read = q;
    if (!intent) {
      // greetings: a proper hello back, by time of day; "hiya, how do I…" gets a quick hi, then the answer
      const gm = RX.greetlead.exec(q);
      if (gm && gm[0].trim().length) {
        const rest = q.slice(gm[0].length).trim();
        if (!rest || /^[\s!?.]*$/.test(rest)) {
          const tod = timeOfDay(), saidM = /\b(morning|afternoon|evening)\b/i.exec(gm[0]), said = saidM && saidM[1].toLowerCase();
          if (said && said !== tod && !CONV.greeted) {  // "good morning" at half three
            CONV.greeted = true;
            const actual = tod === "late" ? "middle of the night" : tod;
            return say(persona("greet-mismatch").replace(/\{said\}/g, said).replace(/\{Said\}/g, said[0].toUpperCase() + said.slice(1)).replace(/\{actual\}/g, actual));
          }
          const k = CONV.greeted ? "greet-again" : "greet-" + tod; CONV.greeted = true; return say(persona(k));
        }
        if (!CONV.greeted) say(persona("hi-" + timeOfDay()));
        CONV.greeted = true; q = rest;
      }
      if (RX.cheat.test(q)) return say(persona("cheat"));
      if (RX.hdh.test(q) && RX.spoil.test(q)) return say(persona("spoiler-hdh"));
      if (RX.hello.test(q)) return say(persona("hello"));
      if (RX.thanks.test(q) && q.length < 40) { say(persona("thanks")); return thanksNext(c); }
      if (RX.joke.test(q)) return say(persona("joke"));
      if (RX.rude.test(q) && q.length < 60) return say(persona("rude"));
      for (const [rx, key] of RX.small) if (rx.test(q)) return say(persona(key));
      if (/^\s*more\W*$/i.test(q) && CONV.kind === "hint") intent = "stuck";
      else if (RX.more.test(q)) intent = "more";
      else if (RX.mean.test(q)) intent = "mean";
      else if (RX.stuck.test(q)) intent = "stuck";
      else if (RX.explain.test(q) && c.kind === "walk") intent = "explain";
    }
    if (fx.fixes.length) add(`<p class="ps-fix">Read as: “${esc(q)}”</p>`);
    if (intent === "stuck" && c.kind !== "walk" && c.kind !== "room" && /^\s*help( me)?\W*(please|pls|plz)?\W*$/i.test(q)) { intent = null; q = "who is powershelly, what can you do"; }
    if (intent === "stuck") return stuck(c);
    if (intent === "explain" || intent === "tech" || intent === "words" || intent === "about" || intent === "prevent" || intent === "next" || intent === "wrong") return special(intent, c);
    if (intent === "more") return followMore(c);
    if (intent === "mean") return followMean(c);
    // "what does DNS stand for?", or "what does it stand for?" about the last thing
    if (RX.stand.test(q)) {
      const k = acronymIn(q) || (RX.pron.test(q) && CONV.last ? lastAcronym(CONV.last) : null);
      if (k) return acronymCard(k, c);
      if (RX.pron.test(q) && CONV.last && !CONV.last.__acr && toks(q).filter(w => !/^(stand|short|acronym|abbreviation|full|form|expand|initial)/.test(w)).length <= 1) {
        const t = String(CONV.last.term || CONV.last.title), nk = Object.keys(NAMES).find(n => new RegExp(`(^|[^a-z-])${n}([^a-z-]|$)`, "i").test(t));
        const topic = nk ? t.match(new RegExp(nk, "i"))[0] : t.replace(/:.*$/, "").replace(/\s*\(.*\)$/, "");
        const why = nk && NAMES[nk];
        if (why) TR.said.push("not-acronym");
        return say(why ? `${topic} isn't an acronym. ${why}` : persona("not-acronym").replace(/\{topic\}/g, topic));
      }
    }
    // a typed question: find the best match; "how does it work?" means the last topic
    if (notIT(q) || notIT(text)) return add(`<p>${esc(persona("offtopic"))}</p>`);
    const thinking = add(`<p class="ps-dots" aria-label="Thinking">…</p>`);
    let r = await search(q, c), d = decide(r);
    if (CONV.last && RX.pron.test(q) && q.split(/\s+/).length <= 8 && !acronymIn(q)) {
      const topic = String(CONV.last.term || CONV.last.title).replace(/:.*$/, "");
      const r2 = await search(q.replace(/\b(it|that|this|they|them|those|these|ones?)\b/i, topic), c), d2 = decide(r2);
      // "how does it work?", "how do I fix it?": nothing in it but the "it", so it must mean the last topic
      const vague = toks(q).filter(w => !/^(it|that|this|they|them|those|these|work|works|fix|use|used|set|setup|up|matter|important|mean|configure|enable|turn|stop|check|find|help|need|for|happen|happens|go|start|stuff|thing|again|more|why|exactly|actually|really)$/.test(w)).length === 0;
      if (d2.top && (vague || d.kind === "offtopic" || d.kind === "unsure" || d2.conf >= d.conf - .1)) { r = r2; d = d2; }
    }
    thinking.remove();
    if (r.chat && r.chat.sem >= .62 && q.split(/\s+/).length <= 10 && (d.kind === "offtopic" || d.kind === "unsure" || r.chat.sem > d.conf + .05)) return say(persona(r.chat.intent));
    if (d.kind !== "offtopic" && d.conf < .6 && unknownShare(q) >= .5 && !acronymIn(q)) d = {kind: "offtopic", conf: d.conf};
    if (d.kind === "offtopic") {
      // a bare acronym it knows, but nothing longer to say about it
      const k = acronymIn(q);
      if (k && q.replace(/[^A-Za-z0-9]/g, "").length <= k.length + 14) return acronymCard(k, c);
      add(`<p>${esc(persona("offtopic"))}</p>`);
      return escalate(q, text);
    }
    if (d.kind === "unsure") TR.unsure = r.list.slice(0, 3).map(x => x.ch.title);
    if (d.kind === "unsure") { add(`<p>${esc(persona("unsure"))}</p><div class="ps-btns">${r.list.slice(0, 3).map(x => `<button type="button" class="ps-b ps-q" data-act="show" data-i="${x.i}">${esc(x.ch.title)}</button>`).join("")}</div>`); return escalate(q, text); }
    d.top.ch.__i = d.top.i;
    if (d.top.ch.kind === "acronym" && K.acr[d.top.ch.term]) acronymCard(d.top.ch.term, c);
    else card(d.top.ch, c, d.kind === "maybe" ? "I think this is what you're after:" : "");
    related(d.related.filter(x => !(x.ch.kind === "acronym" && x.ch.term === d.top.ch.term)), c);
    if (c.kind === "walk" && c.S.mode === "analyst" && /which (attack|ticket|one)|what (attack|is it|is this)/i.test(q)) say(persona("spoiler-analyst"));
  }
  // the acronym the last answer was about: an acronym card, or an entry whose title starts with one ("DNS record types", "VLANs and trunks")
  function lastAcronym(L) {
    if (L.__acr) return L.__acr;
    if (L.term && /^[A-Z0-9-]+$/.test(L.term) && K.acr[L.term]) return L.term;
    const w = (String(L.title).match(/^[A-Za-z0-9-]+/) || [""])[0];
    if (!/^[A-Z][A-Z0-9-]*s?$/.test(w)) return null;
    const u = w.toUpperCase();
    return K.acr[u] ? u : K.acr[u.replace(/S$/, "")] ? u.replace(/S$/, "") : null;
  }
  // an IT question it couldn't answer: once a visit, say where to send it so the gap gets filled
  function escalate(q, text) {
    const itish = acronymIn(q) || /\b(configur\w*|config|set ?up|install\w*|deploy\w*|errors?|fix|troubleshoot\w*|servers?|clusters?|firewalls?|routers?|switch(es)?|network\w*|licen[cs]\w*|scripts?|powershell|commands?|admin\w*|domains?|tenants?|devices?|laptops?|printers?|e-?mails?|accounts?|passwords?|backups?|software|apps?|updates?|patch\w*|drivers?|firmware|cloud|vm|virtual)\b/i.test(q);
    if (CONV.escalated || notIT(q) || notIT(text) || (unknownShare(q) >= .5 && !itish) || toks(q).length < 2) return;
    CONV.escalated = true;
    add(`<p class="ps-fix">${esc(persona("escalate"))}</p>`);
  }
  function timeOfDay() {
    const h = new Date().getHours();
    return h >= 5 && h < 12 ? "morning" : h >= 12 && h < 18 ? "afternoon" : h >= 18 && h < 23 ? "evening" : "late";
  }
  // after "thanks": offer one related thing to read next
  async function thanksNext(c) {
    const L = CONV.last;
    if (!L || L.__acr || L.kind === "chat") return;
    const r = await search(`${L.title} ${L.term || ""}`, c);
    const x = r.list.find(x => x.ch.title !== L.title && x.ch.kind !== "acronym" && x.ch.kind !== "term" && (r.byMeaning ? x.sem : x.kw) > .45);
    if (!x) return;
    add(`<p>${esc(persona("thanks-next"))}</p><div class="ps-btns"><button type="button" class="ps-b ps-q" data-act="show" data-i="${x.i}">${esc(x.ch.title)}</button></div>`);
  }
  // "tell me more": the whole entry, then what's next to it
  async function followMore(c) {
    const L = CONV.last;
    if (!L) return say(c.kind === "walk" && c.S.phase === "step" ? "Hit “Explain this step” or “Technical detail” and I'll go deeper." : "More about what? Ask me anything IT and I'll start there.");
    if (L.__acr) return acrMore(L.__acr, c);
    if (L.kind === "term") return termMore(L, c);
    card(L, c, "", true);
    const r = await search(L.title + " " + (L.term || ""), c);
    related(r.list.filter(x => x.ch.title !== L.title).slice(0, 3), c);
  }
  // "what does it mean?": the short version, plus the jargon in it explained
  async function followMean(c) {
    const L = CONV.last;
    if (!L) {
      if (c.kind === "walk" && c.S.A && c.S.phase === "step") return special("explain", c);
      return say("What would you like explained? Ask me about any IT word, a step you're on, or a problem you're stuck on.");
    }
    if (L.__acr) return acrMore(L.__acr, c);
    if (L.kind === "step" && window.GRANDAD && window.GRANDAD[L.sid] && window.GRANDAD[L.sid].steps[L.step]) return say(window.GRANDAD[L.sid].steps[L.step]);
    const first = sentences(L.text)[0].trim();
    const words = jargonIn(L.text, L.title);
    add(`<p><b>In short:</b> ${esc(first)}</p>${words.length ? `<dl class="ps-dl">${words.map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join("")}</dl>` : ""}`);
    CONV.kind = "card";
  }
  // words in a piece of text that Powershelly can explain (acronyms it knows)
  function jargonIn(text, title) {
    const out = [], seen = new Set([String(title).toUpperCase()]);
    for (const w of String(text).match(/\b[A-Z][A-Z0-9&]{1,7}\b/g) || []) {
      if (seen.has(w) || !K.acr[w]) continue;
      seen.add(w); out.push([w, `${K.acr[w][0]}${K.acr[w][1] ? ": " + K.acr[w][1] : ""}`]);
      if (out.length >= 4) break;
    }
    return out;
  }
  // a glossary word: find the fuller explanation
  async function termMore(ch, c) {
    const r0 = await search(`what is ${ch.term || ch.title}`, c);
    const r = {byMeaning: r0.byMeaning, list: r0.list.filter(x => x.ch.kind !== "acronym" && x.ch.kind !== "term")}, d = decide(r);
    if (d.top && d.kind !== "offtopic" && d.kind !== "unsure") { d.top.ch.__i = d.top.i; card(d.top.ch, c, "", true); related(d.related, c); }
    else say("That's the short and long of it, I'm afraid. Try asking about it a different way?");
  }
  async function acrMore(k, c) {
    const r0 = await search(`what is ${k} ${K.acr[k][0]}`, c);
    const full = r0.list.filter(x => x.ch.kind !== "acronym" && x.ch.kind !== "term");
    const r = {byMeaning: r0.byMeaning, list: full.length && (r0.byMeaning ? full[0].sem : full[0].kw) > .4 ? full : r0.list.filter(x => x.ch.kind !== "acronym")}, d = decide(r);
    if (d.top && d.kind !== "offtopic" && d.kind !== "unsure") { d.top.ch.__i = d.top.i; card(d.top.ch, c, "", true); related(d.related, c); }
    else say(`That's all I've got on ${k} for now: ${K.acr[k][0]}. ${K.acr[k][1] || ""}`.trim());
  }
  // share of the question's words Powershelly has never seen ("bake", "cake")
  function unknownShare(q) {
    const w = toks(q).filter(t => t.length >= 4 && /^[a-z]+$/.test(t));
    if (!w.length || !K.voc) return 0;
    return w.filter(t => !K.voc.has(t) && !K.voc.has(t + "s") && !K.acr[t.toUpperCase()]).length / w.length;
  }
  // clearly not an IT question (football, recipes, the weather), even if a word like "team" overlaps
  function notIT(q) {
    return RX.notit.test(q) && !acronymIn(q) && !/\bIT\b/.test(q) && !/\b(computers?|laptops?|pcs?|servers?|network|wi-?fi|e-?mail|outlook|teams? meeting|microsoft|windows|passwords?|printers?|cyber|security|tech|software|hardware|cloud|apps?|accounts?|login|sign in|walk|walking it|out of office|automatic repl(y|ies)|calendar)\b/i.test(q);
  }
  // how sure are we? meaning scores (when the model's loaded) or keyword scores (before it has)
  function decide(r) {
    const top = r.list[0], m = r.byMeaning;
    const conf = top ? (m ? top.sem + .1 * top.kw : top.kw) : 0;
    const bar = m ? (top && top.kw < .05 ? .5 : .34) : .22;
    if (!top || conf < bar) return {kind: !top || m ? "offtopic" : "unsure", conf};
    const related = r.list.slice(1, 4).filter(x => (m ? x.sem : x.kw) > (m ? .38 : .3) && x.ch.title !== top.ch.title).slice(0, 2);
    return {kind: conf < (m ? .45 : .4) ? "maybe" : "sure", conf, top, related};
  }
  function stuck(c) {
    const t = tasks(c)[0];
    if (!t) {
      if (c.kind === "walk" && c.S.A && c.S.phase !== "done" && c.S.mode !== "analyst") return say(c.S.phase === "step" ? "Nothing to pick yet: keep stepping through with Next, and watch the evidence table fill up. The clue usually turns up halfway." : "Press Play (or Next) to start, and watch the evidence table as it fills.");
      if (c.kind === "home") return say("Nothing to get stuck on here yet! Pick a walk: if you're new to IT, Ticketwalk is the place to start.");
      return say(persona("done"));
    }
    hintMsg(t, c);
  }
  function special(kind, c) {
    const S = c.S, a = S && S.A, D = window;
    if (kind === "wrong" && c.kind === "room") {
      const iss = c.h.issues();
      return iss.length ? add(`<p>Here's what's not right so far:</p><ul>${iss.map(x => `<li><b>${esc(x.title)}</b>: ${esc(firstSentence(x.why))}</li>`).join("")}</ul><p>Want help with the first one? Hit “I'm stuck”.</p>`) : say(c.room === "it-office" ? "Nothing wrong so far. Some choices only bite later in the day, so keep an eye on Mail, Messages and the walk-up spot." : "Nothing wrong so far. Some mistakes only show when something fails, so once it's running, try the buttons under the console.");
    }
    if (!a) return say("Pick a scenario first, then ask me again.");
    const i = S.step;
    if (kind === "about") {
      const intro = (D.PLAIN && D.PLAIN[a.id] && D.PLAIN[a.id].intro) || a.intro || a.summary;
      return add(`<div class="ps-card"><div class="ps-src">${esc(c.name)}</div><h3>${esc(a.name)}: ${esc(a.sub)}</h3><p>${esc(intro)}</p></div>`);
    }
    if (kind === "prevent") {
      const db = a.debrief || {}, list = db.prevent || [];
      return list.length ? add(`<p>To stop ${esc(a.name.toLowerCase())} happening again:</p><ul>${list.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`) : say("This one doesn't have a prevention list, but the debrief at the end covers what to check next time.");
    }
    if (kind === "next") {
      const list = c.h.ATT || [], idx = list.findIndex(x => x.id === a.id), nx = list[(idx + 1) % list.length];
      if (!nx) return say("Try another walk from the home page.");
      return add(`<p>Next up in ${esc(c.name)}:</p><div class="ps-card"><h3>${esc(nx.name)}</h3><p>${esc(nx.sub)}</p><div class="ps-btns"><button type="button" class="ps-b" data-act="load" data-sid="${esc(nx.id)}">Open it ›</button></div></div>`);
    }
    if (i < 0 || S.phase !== "step") return say(kind === "explain" ? "Start the scenario (Play or Next) and I'll explain each step as you go." : "Step into the scenario first, then ask me again.");
    const st = a.steps[i];
    if (kind === "explain") {
      const plain = D.PLAIN && D.PLAIN[a.id] && D.PLAIN[a.id].steps[i];
      const what = plain ? plain.what : st.what || st.text, why = D.EXPLAIN && D.EXPLAIN[a.id] && D.EXPLAIN[a.id].steps[i];
      return add(`<div class="ps-card"><div class="ps-src">${esc(ctxLine(c))}</div><h3>${esc(st.title)}</h3><p>${esc(what)}</p>${why ? `<p class="ps-extra"><b>Why it matters:</b> ${esc(why)}</p>` : ""}<div class="ps-btns">${D.GRANDAD && D.GRANDAD[a.id] ? `<button type="button" class="ps-b" data-act="simplerhere">Simpler, please</button>` : ""}<button type="button" class="ps-b" data-act="tech">Technical detail</button></div></div>`);
    }
    if (kind === "tech") {
      const t = st.tech || (c.walk === "breachwalk" ? st.text : "");
      return t ? add(`<div class="ps-card"><div class="ps-src">Technical detail · step ${i + 1}</div><h3>${esc(st.title)}</h3><p>${esc(t)}</p></div>`) : say("No extra technical detail on this step.");
    }
    if (kind === "words") {
      const blob = [st.title, st.sub, st.what, st.text, st.check, st.tech, st.defender, (D.PLAIN && D.PLAIN[a.id] && D.PLAIN[a.id].steps[i] || {}).what].filter(Boolean).join(" ");
      const found = (D.GLOSSARY || []).filter(g => { try { return new RegExp(g[1], "i").test(blob); } catch (e) { return false; } }).slice(0, 6);
      return found.length ? add(`<p>Words on this step:</p><dl class="ps-dl">${found.map(g => `<dt>${esc(g[0])}</dt><dd>${esc(g[2])}</dd>`).join("")}</dl>`) : say("No jargon on this step. Plain English all round.");
    }
  }
  // expand a card where it is, rather than adding a new one
  async function followMoreInPlace(box, ch, c) {
    const ps = box.querySelectorAll(":scope > p:not(.ps-sf)");
    const p = ps[ps.length - 1];
    if (p) p.textContent = ch.text;
    if (ch.extra && p) { const e = document.createElement("p"); e.className = "ps-extra"; e.innerHTML = `<b>${esc(ch.extraLabel || "Also")}:</b> ${esc(ch.extra)}`; p.after(e); }
    const r = await search(ch.title + " " + (ch.term || ""), c);
    related(r.list.filter(x => x.ch.title !== ch.title).slice(0, 3), c);
  }
  function onAct(e) {
    const b = e.target.closest("[data-act]"); if (!b || !ui.p.contains(b)) return;
    const act = b.dataset.act, c = where(), kb = K.kb;
    const ch = b.dataset.i !== undefined && kb ? Object.assign(kb.chunks[+b.dataset.i], {__i: +b.dataset.i}) : null;
    if (b.classList.contains("ps-chip")) return ask(b.dataset.text, act === "ask" ? null : act);
    if (act === "stuck") return stuck(c);
    if (act === "tech") return special("tech", c);
    if (act === "show" && ch) return card(ch, c);
    if (act === "more" && ch && ch.kind === "term") { b.remove(); return termMore(ch, c); }
    if (act === "more" && ch) { const box = b.closest(".ps-card"); b.remove(); CONV.last = ch; return followMoreInPlace(box, ch, c); }
    if (act === "acrmore") { b.remove(); return acrMore(b.dataset.k, c); }
    if (act === "simplerhere" && c.kind === "walk") { const g = window.GRANDAD[c.S.A.id]; return say(g && g.steps[c.S.step] || "That's as simple as it gets!"); }
    if (act === "simpler" && ch) { const g = window.GRANDAD && window.GRANDAD[ch.sid]; return say(g && g.steps[ch.step] || "That's as simple as it gets!"); }
    if (act === "techof" && ch) {
      const t = kb.chunks.find(x => x.kind === "tech" && x.walk === ch.walk && x.sid === ch.sid && x.step === ch.step);
      return t ? add(`<div class="ps-card"><div class="ps-src">Technical detail</div><h3>${esc(t.title)}</h3><p>${esc(t.text)}</p></div>`) : say("No extra technical detail on that one.");
    }
    if (act === "load" && c.kind === "walk") { c.h.loadAttack(b.dataset.sid); ui.ctx.textContent = ctxLine(where()); chips(where()); return; }
    if (act === "go" && ch) {
      const l = linkFor(ch, c); if (!l) return;
      if (l.here) {
        if (!c.S.A || c.S.A.id !== l.sid) c.h.loadAttack(l.sid);
        if (l.step >= 0) setTimeout(() => { c.h.goStep(l.step); ui.ctx.textContent = ctxLine(where()); chips(where()); }, 60);
        ui.ctx.textContent = ctxLine(where()); chips(where());
        return;
      }
      location.href = l.href;
    }
  }

  // keep the context line fresh while the panel is open
  setInterval(() => { if (ui && !ui.p.hidden) { const c = where(), t = ctxLine(c); if (ui.ctx.textContent !== t) { ui.ctx.textContent = t; chips(c); } } }, 1000);
  function boot() { build(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  window.__powershelly = {open, close, ask, where, tasks, search: (q) => search(q, where()), answer: q0 => { const q = spellFix(q0).text; return notIT(q) || notIT(q0) ? Promise.resolve({kind: "offtopic", conf: 0, title: null, sid: null, byMeaning: M.state === "ready", read: q}) : search(q, where()).then(r => { let d = decide(r); if (d.kind !== "offtopic" && d.conf < .6 && unknownShare(q) >= .5 && !acronymIn(q)) d = {kind: "offtopic", conf: d.conf}; return {kind: d.kind, conf: d.conf, title: d.top ? d.top.ch.title : null, sid: d.top ? d.top.ch.sid || null : null, byMeaning: r.byMeaning}; }) }, state: () => ({model: M.state, kb: !!K.kb}), trace: () => JSON.parse(JSON.stringify(TR)), _short: t => shortOf(t), _sentences: t => sentences(t), _forget: () => { CONV.last = null; CONV.kind = null; CONV.greeted = false; CONV.escalated = false; }, _K: K, _M: M};
})();
