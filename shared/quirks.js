/* Walking IT: two little extras on every page. Created by Dean Baker. © 2026 Dean Baker. All rights reserved.
   1. A hello in the browser console, for anyone who opens DevTools.
   2. The cheat code: up, up, down, down, left, right, left, right, B, A gives you an extra life (a toast and a quick
      retro flash; no flash with reduced motion). It's ignored while you're typing in a box. Nothing is sent anywhere. */
(function () {
  "use strict";
  try {
    console.log("%cSnooping in DevTools? %cYou'll fit right in.%c\nBreachwalk's that way → https://walkingit.com/breachwalk/",
      "font:700 13px monospace;color:#52d6ff", "font:700 13px monospace;color:#ff5a6e", "font:12px monospace;color:#93a3c0");
  } catch (e) {}

  var CODE = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
  var at = 0;
  function toast(msg) {
    var box = document.getElementById("toasts"), d = document.createElement("div");
    d.className = "toast"; d.setAttribute("role", "status"); d.textContent = msg;
    if (box) { box.appendChild(d); } else {
      d.style.cssText = "position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:99;padding:9px 16px;border-radius:10px;background:#131d36;color:#d9e4f5;border:1px solid #2a3a5e;font:12px monospace";
      document.body.appendChild(d);
    }
    setTimeout(function () { d.remove(); }, 2700);
  }
  // a quick CRT flicker with scanlines and a 1UP, over everything, gone in about a second
  function flash() {
    try { if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return; } catch (e) {}
    var d = document.createElement("div");
    d.className = "wi-1up"; d.setAttribute("aria-hidden", "true");
    d.style.cssText = "position:fixed;inset:0;z-index:2147483646;pointer-events:none;display:grid;place-items:center;" +
      "background:repeating-linear-gradient(0deg,rgba(0,0,0,.28) 0 2px,transparent 2px 4px),radial-gradient(ellipse at center,rgba(82,214,255,.16),rgba(10,16,32,.55));" +
      "font:700 clamp(36px,9vw,96px)/1 ui-monospace,monospace;letter-spacing:.12em;color:#ffb547;text-shadow:3px 3px 0 #ff3ea5,0 0 24px rgba(255,181,71,.7)";
    d.textContent = "1UP";
    document.body.appendChild(d);
    try {
      d.animate([{opacity: 0}, {opacity: 1, offset: .1}, {opacity: .55, offset: .25}, {opacity: 1, offset: .4}, {opacity: 1, offset: .75}, {opacity: 0}], {duration: 1100, easing: "steps(12, end)"});
    } catch (e) {}
    setTimeout(function () { d.remove(); }, 1150);
  }
  document.addEventListener("keydown", function (e) {
    var t = e.target, tag = ((t && t.tagName) || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable) || e.ctrlKey || e.metaKey || e.altKey) { at = 0; return; }
    var k = String(e.key || "").toLowerCase();
    if (k === CODE[at]) at++;
    else if (k === "arrowup") at = at === 2 ? 2 : 1;  // a third "up" still counts as the start of the code
    else { at = 0; return; }
    // the last two keys belong to the cheat code, not to the page (B opens a walk's defences menu)
    if (at >= CODE.length - 1) { e.preventDefault(); e.stopPropagation(); }
    if (at < CODE.length) return;
    at = 0;
    toast("Cheat code accepted. Extra life granted.");
    flash();
  }, true);
})();
