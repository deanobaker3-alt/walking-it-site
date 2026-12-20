/* Powershelly's background worker: loads the model once, then turns questions into vectors without freezing the page.
   Walking IT tutor. Created by Dean Baker. © 2026 Dean Baker. All rights reserved. */
"use strict";
importScripts("engine.js");
let model = null;

async function fetchWithProgress(url, total) {
  const res = await fetch(url, {cache: "default"});
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const len = +res.headers.get("content-length") || total || 0;
  if (!res.body || !res.body.getReader || !len) return new Uint8Array(await res.arrayBuffer());
  const out = new Uint8Array(len), reader = res.body.getReader();
  let got = 0, last = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    if (got + value.length > out.length) {  // more than promised (shouldn't happen): fall back to growing
      const bigger = new Uint8Array(Math.max(out.length * 2, got + value.length)); bigger.set(out.subarray(0, got)); return finish(bigger, got, value, reader);
    }
    out.set(value, got); got += value.length;
    const now = Date.now();
    if (now - last > 120) { last = now; postMessage({type: "progress", got, total: len}); }
  }
  postMessage({type: "progress", got, total: len});
  return got === out.length ? out : out.subarray(0, got);
}
// for hosts that won't serve .bin files: the same bytes as base64 text
function fromBase64(bytes) {
  const s = atob(new TextDecoder().decode(bytes).replace(/\s+/g, "")), out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
async function finish(buf, got, value, reader) {
  buf.set(value, got); got += value.length;
  for (;;) {
    const {done, value: v} = await reader.read();
    if (done) break;
    if (got + v.length > buf.length) { const b2 = new Uint8Array(buf.length * 2); b2.set(buf.subarray(0, got)); buf = b2; }
    buf.set(v, got); got += v.length;
  }
  return buf.subarray(0, got);
}

onmessage = async e => {
  const m = e.data || {};
  if (m.type === "load") {
    try {
      const header = await (await fetch(m.base + "minilm.json")).json();
      const vocab = await (await fetch(m.base + "vocab.txt")).text();
      const total = header.tensors.reduce((n, t) => Math.max(n, t.o + t.l), 0);
      const bytes = m.b64 ? fromBase64(await fetchWithProgress(m.base + "minilm-int8.bin.txt", Math.ceil(total / 3) * 4)) : await fetchWithProgress(m.base + "minilm-int8.bin", total);
      const buf = bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength ? bytes.buffer : bytes.slice().buffer;
      model = new self.PSEngine.Model(header, buf, vocab);
      model.embed("warm up");  // the first run is slower while the browser optimises the maths
      postMessage({type: "ready"});
    } catch (err) {
      postMessage({type: "failed", error: String(err && err.message || err)});
    }
  } else if (m.type === "embed") {
    if (!model) return postMessage({type: "vec", id: m.id, vec: null});
    const t0 = Date.now(), vec = model.embed(m.text);
    postMessage({type: "vec", id: m.id, vec, ms: Date.now() - t0}, [vec.buffer]);
  }
};
