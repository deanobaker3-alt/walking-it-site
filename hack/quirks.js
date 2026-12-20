/* Walking IT: two little extras on every page. Created by Dean Baker. © 2026 Dean Baker. All rights reserved.
   1. A hello in the browser console, for anyone who opens DevTools.
   2. The cheat code: up, up, down, down, left, right, left, right, B, A switches to pixel arcade, and typing it again
      switches back. It's ignored while you're typing in a box. Nothing is sent anywhere. */
(function () {
  "use strict";
  try {
    console.log("%cSnooping in DevTools? %cYou'll fit right in.%c\nBreachwalk's that way → https://walkingit.com/breachwalk/",
      "font:700 13px monospace;color:#52d6ff", "font:700 13px monospace;color:#ff5a6e", "font:12px monospace;color:#93a3c0");
  } catch (e) {}

  var CODE = ["arrowup", "arrowup", "arrowdown", "arrowdown", "arrowleft", "arrowright", "arrowleft", "arrowright", "b", "a"];
  var at = 0;
  // each page already has its own theme switch; use whichever one this page has
  function switcher() {
    var all = [window.__wi, window.__tw, window.__cw, window.__pw, window.__ax, window.__hdh, window.__wi404];
    for (var i = 0; i < all.length; i++) if (all[i] && typeof all[i].setTheme === "function") return all[i].setTheme;
    return null;
  }
  function toast(msg) {
    var box = document.getElementById("toasts"), d = document.createElement("div");
    d.className = "toast"; d.setAttribute("role", "status"); d.textContent = msg;
    if (box) { box.appendChild(d); } else {
      d.style.cssText = "position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:99;padding:9px 16px;border-radius:10px;background:#131d36;color:#d9e4f5;border:1px solid #2a3a5e;font:12px monospace";
      document.body.appendChild(d);
    }
    setTimeout(function () { d.remove(); }, 2700);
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
    var set = switcher();
    if (!set) return;
    var now = document.body.getAttribute("data-theme") || "dark", next;
    if (now !== "pixel") {
      try { sessionStorage.setItem("walkingit:cheat", now); } catch (x) {}
      next = "pixel";
    } else {
      var was = null; try { was = sessionStorage.getItem("walkingit:cheat"); } catch (x) {}
      next = was === "light" ? "light" : "dark";
    }
    set(next, true);
    toast(next === "pixel" ? "Cheat code accepted. Extra life granted." : "Cheat code off. Back to work.");
  }, true);
})();
