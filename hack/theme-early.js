/* Walking IT: put the saved theme on the page before anything is drawn, so light visitors don't get a flash of the
   dark theme and a jump when it switches. Part of Walking IT by Dean Baker. © 2026 Dean Baker. All rights reserved.
   Runs first thing in <body>. Only ever sets one of the two themes; the page's own script still checks and applies it.
   Pixel arcade was retired in December 2026: anyone who'd saved it gets dark, and the saved setting is updated to match. */
(function () {
  "use strict";
  try {
    var s = document.currentScript, keys = ["walkingit:theme"], old = s && s.getAttribute("data-legacy");
    if (old && /^[a-z]+:theme$/.test(old)) keys.push(old);  // a walk's own setting from before themes were shared
    for (var i = 0; i < keys.length; i++) {
      var v = JSON.parse(localStorage.getItem(keys[i]) || "null");
      if (v === "pixel") { v = "dark"; try { localStorage.setItem(keys[i], JSON.stringify("dark")); } catch (e) {} }
      if (v === "dark" || v === "light") { document.body.setAttribute("data-theme", v); return; }
    }
  } catch (e) { /* storage blocked or damaged: stay on the default */ }
})();
