/* Walking IT: the 404 page. Created by Dean Baker. © 2026 Dean Baker. All rights reserved.
   Fills in the address you asked for and the time, follows your saved theme, and makes the
   "Turn it off and on again" button do what everyone secretly hopes it will (it won't). */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var pad = function (n) { return (n < 10 ? "0" : "") + n; };
  var d = new Date(), now = pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  Array.prototype.forEach.call(document.querySelectorAll(".log .t"), function (t) { t.textContent = now; });
  var path = (location.pathname || "/").slice(0, 80);
  $("#path").textContent = path + (location.pathname.length > 80 ? "…" : "");

  var THEMES = ["dark", "light", "pixel"];
  function setTheme(k) {
    if (THEMES.indexOf(k) < 0) return;
    document.body.setAttribute("data-theme", k);
    $("#logo").src = k === "pixel" ? "/shared/brand/walkingit-lens-px19.png" : "/shared/brand/walkingit-lens-128.webp";
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", k === "light" ? "#f4f2e9" : k === "pixel" ? "#0d0620" : "#0a1020");
    try { localStorage.setItem("walkingit:theme", JSON.stringify(k)); } catch (e) {}
  }
  setTheme(document.body.getAttribute("data-theme") || "dark");

  var LINES = ["Have you tried turning it off and on again?", "Still broken. Worth a try, though.",
               "Logged as a known issue. Workaround: the other button.", "OK, you can stop now. It's genuinely not here."];
  var tries = 0, busy = false;
  $("#reboot").addEventListener("click", function () {
    if (busy) return;
    tries = Math.min(tries + 1, LINES.length - 1);
    if (RM) { $("#line").textContent = LINES[tries]; return; }
    busy = true; $("#box").classList.add("off");
    setTimeout(function () { $("#box").classList.remove("off"); $("#line").textContent = LINES[tries]; busy = false; }, 700);
  });
  window.__wi404 = {setTheme: setTheme};
})();
