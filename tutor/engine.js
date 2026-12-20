/* Powershelly's engine: turns a question into a list of 384 numbers that capture its meaning, entirely in the
   visitor's browser. Plain JavaScript, no libraries, nothing sent anywhere.
   The model is all-MiniLM-L6-v2 (Apache 2.0, see model/NOTICE), repacked as small whole numbers by tools/pack_model.py.
   Walking IT tutor. Created by Dean Baker. © 2026 Dean Baker. All rights reserved. */
(function (root) {
  "use strict";

  /* ---------- the model's word list: BERT WordPiece, lower-case, accents stripped ---------- */
  const PUNCT = /[\p{P}!-\/:-@\[-`{-~]/u;
  const DROP = /[\p{Cc}\p{Cf}\u0000\ufffd]/u;
  function words(text) {
    let t = "";
    for (const c of String(text)) {
      if (c === "\t" || c === "\n" || c === "\r" || /\p{Zs}/u.test(c)) t += " ";
      else if (!DROP.test(c)) t += c;
    }
    t = t.toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "");
    const out = [];
    for (const w of t.split(/\s+/)) {
      if (!w) continue;
      let cur = "";
      for (const c of w) {
        if (PUNCT.test(c)) { if (cur) { out.push(cur); cur = ""; } out.push(c); }
        else cur += c;
      }
      if (cur) out.push(cur);
    }
    return out;
  }
  function wordpiece(ws, vocab, unk) {
    const ids = [];
    for (const w of ws) {
      const chars = [...w];
      if (chars.length > 100) { ids.push(unk); continue; }
      let start = 0, bad = false; const sub = [];
      while (start < chars.length) {
        let end = chars.length, cur = -1;
        while (start < end) {
          const s = (start > 0 ? "##" : "") + chars.slice(start, end).join("");
          const id = vocab.get(s);
          if (id !== undefined) { cur = id; break; }
          end--;
        }
        if (cur < 0) { bad = true; break; }
        sub.push(cur); start = end;
      }
      if (bad) ids.push(unk); else ids.push(...sub);
    }
    return ids;
  }

  /* ---------- small maths helpers ---------- */
  function erf(x) {  // Abramowitz and Stegun 7.1.26: good to about one part in ten million
    const s = x < 0 ? -1 : 1; x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return s * y;
  }
  function layerNorm(x, n, d, w, b, eps) {
    for (let t = 0; t < n; t++) {
      const o = t * d; let mu = 0, v = 0;
      for (let i = 0; i < d; i++) mu += x[o + i];
      mu /= d;
      for (let i = 0; i < d; i++) { const z = x[o + i] - mu; v += z * z; }
      const inv = 1 / Math.sqrt(v / d + eps);
      for (let i = 0; i < d; i++) x[o + i] = (x[o + i] - mu) * inv * w[i] + b[i];
    }
  }
  /* y = x · W + b, where W is stored as whole numbers q with a zero point z and a scale s per output column:
     W[i][j] = (q[i][j] - z[j]) · s[j]. Sum with q, then correct for z once per column. */
  function matmul(x, n, din, M, dout) {
    const {q, z, s, b} = M, y = new Float32Array(n * dout), acc = new Float32Array(dout);
    for (let t = 0; t < n; t++) {
      acc.fill(0);
      const xo = t * din; let xs = 0;
      for (let i = 0; i < din; i++) {
        const xi = x[xo + i]; xs += xi;
        if (xi === 0) continue;
        const ro = i * dout;
        for (let j = 0; j < dout; j++) acc[j] += xi * q[ro + j];
      }
      const yo = t * dout;
      for (let j = 0; j < dout; j++) y[yo + j] = (acc[j] - z[j] * xs) * s[j] + b[j];
    }
    return y;
  }

  /* ---------- the model ---------- */
  function Model(header, buffer, vocabText) {
    const T = {};
    for (const t of header.tensors) {
      const len = t.s.reduce((a, b) => a * b, 1);
      T[t.n] = t.t === "i8" ? new Int8Array(buffer, t.o, len) : t.t === "u8" ? new Uint8Array(buffer, t.o, len) : new Float32Array(buffer, t.o, len);
    }
    this.T = T; this.eps = header.eps || 1e-12; this.L = header.layers; this.H = header.heads; this.D = header.hidden;
    this.vocab = new Map();
    vocabText.split("\n").forEach((w, i) => { if (w !== "" || i === 0) this.vocab.set(w.replace(/\r$/, ""), i); });
    this.CLS = this.vocab.get("[CLS]"); this.SEP = this.vocab.get("[SEP]"); this.UNK = this.vocab.get("[UNK]");
    this.mats = {};
    for (let l = 0; l < this.L; l++) {
      for (const part of ["attention.self.query", "attention.self.key", "attention.self.value", "attention.output.dense", "intermediate.dense", "output.dense"]) {
        const k = `l${l}.${part}`;
        this.mats[k] = {q: T[k + ".q"], z: T[k + ".z"], s: T[k + ".s"], b: T[k + ".b"]};
      }
    }
  }
  Model.prototype.ids = function (text, max) {
    const ids = wordpiece(words(text), this.vocab, this.UNK).slice(0, (max || 128) - 2);
    return [this.CLS, ...ids, this.SEP];
  };
  Model.prototype.embed = function (text) {
    const T = this.T, D = this.D, H = this.H, hd = D / H, ids = this.ids(text), n = ids.length;
    // word + position + type embeddings (stored as bytes with one scale each)
    const x = new Float32Array(n * D);
    const ew = T["emb.word.q"], ews = T["emb.word.s"][0], ewz = T["emb.word.z"][0];
    const ep = T["emb.position.q"], eps_ = T["emb.position.s"][0], epz = T["emb.position.z"][0];
    const et = T["emb.token_type.q"], ets = T["emb.token_type.s"][0], etz = T["emb.token_type.z"][0];
    for (let t = 0; t < n; t++) {
      const wo = ids[t] * D, po = t * D, o = t * D;
      for (let i = 0; i < D; i++) x[o + i] = (ew[wo + i] - ewz) * ews + (ep[po + i] - epz) * eps_ + (et[i] - etz) * ets;
    }
    layerNorm(x, n, D, T["emb.ln.w"], T["emb.ln.b"], this.eps);
    const sc = new Float32Array(n), scale = 1 / Math.sqrt(hd);
    let h = x;
    for (let l = 0; l < this.L; l++) {
      const p = `l${l}.`, m = this.mats;
      const q = matmul(h, n, D, m[p + "attention.self.query"], D);
      const k = matmul(h, n, D, m[p + "attention.self.key"], D);
      const v = matmul(h, n, D, m[p + "attention.self.value"], D);
      const ctx = new Float32Array(n * D);
      for (let hh = 0; hh < H; hh++) {
        const ho = hh * hd;
        for (let a = 0; a < n; a++) {
          let mx = -Infinity;
          for (let c = 0; c < n; c++) {
            let d = 0; const qa = a * D + ho, kc = c * D + ho;
            for (let i = 0; i < hd; i++) d += q[qa + i] * k[kc + i];
            d *= scale; sc[c] = d; if (d > mx) mx = d;
          }
          let sum = 0;
          for (let c = 0; c < n; c++) { sc[c] = Math.exp(sc[c] - mx); sum += sc[c]; }
          const co = a * D + ho;
          for (let c = 0; c < n; c++) {
            const wgt = sc[c] / sum, vo = c * D + ho;
            for (let i = 0; i < hd; i++) ctx[co + i] += wgt * v[vo + i];
          }
        }
      }
      const att = matmul(ctx, n, D, m[p + "attention.output.dense"], D);
      for (let i = 0; i < att.length; i++) att[i] += h[i];
      layerNorm(att, n, D, T[p + "attention.output.ln.w"], T[p + "attention.output.ln.b"], this.eps);
      const mid = matmul(att, n, D, m[p + "intermediate.dense"], 4 * D);
      for (let i = 0; i < mid.length; i++) { const z = mid[i]; mid[i] = 0.5 * z * (1 + erf(z * Math.SQRT1_2)); }
      const out = matmul(mid, n, 4 * D, m[p + "output.dense"], D);
      for (let i = 0; i < out.length; i++) out[i] += att[i];
      layerNorm(out, n, D, T[p + "output.ln.w"], T[p + "output.ln.b"], this.eps);
      h = out;
    }
    // average over the words, then scale to length 1
    const vec = new Float32Array(D);
    for (let t = 0; t < n; t++) for (let i = 0; i < D; i++) vec[i] += h[t * D + i];
    let norm = 0;
    for (let i = 0; i < D; i++) { vec[i] /= n; norm += vec[i] * vec[i]; }
    norm = Math.sqrt(norm) || 1;
    for (let i = 0; i < D; i++) vec[i] /= norm;
    return vec;
  };

  const api = {Model, words, wordpiece};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PSEngine = api;
})(typeof self !== "undefined" ? self : this);
