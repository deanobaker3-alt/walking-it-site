/* Walking IT: put the saved theme on the page before anything is drawn, so light and pixel-arcade visitors don't get
   a flash of the dark theme and a jump when it switches. Part of Walking IT by Dean Baker. © 2026 Dean Baker. All rights reserved.
   Runs first thing in <body>. Only ever sets one of the three known themes; the page's own script still checks and applies it.
   Pixel arcade also swaps in chunky fonts and shouty text once everything has loaded, so for pixel visitors the page
   (apart from its header) stays hidden until then, and appears in one go instead of jumping. Never longer than 2.5 seconds. */
(function () {
  "use strict";
  try {
    var s = document.currentScript, keys = ["walkingit:theme"], old = s && s.getAttribute("data-legacy");
    if (old && /^[a-z]+:theme$/.test(old)) keys.push(old);  // a walk's own setting from before themes were shared
    for (var i = 0; i < keys.length; i++) {
      var v = JSON.parse(localStorage.getItem(keys[i]) || "null");
      if (v === "dark" || v === "light" || v === "pixel") {
        var b = document.body;
        b.setAttribute("data-theme", v);
        if (v === "pixel") {
          var st = document.createElement("style");
          st.textContent = "body.px-wait>:not(header){visibility:hidden}";
          document.head.appendChild(st);
          b.classList.add("px-wait");
          var done = function () { b.classList.remove("px-wait"); };
          setTimeout(done, 2500);  // whatever happens, never leave the page hidden
          // start the arcade fonts downloading now, rather than when something first needs them
          var fl = [];
          try { fl = ["16px 'Press Start 2P'", "16px 'VT323'"].map(function (f) { return document.fonts.load(f); }); } catch (e) {}
          window.addEventListener("load", function () {
            if (!document.fonts || !window.Promise) return done();
            Promise.all(fl).then(function () { return document.fonts.ready; }).then(done, done);
          });
        }
        return;
      }
    }
  } catch (e) { /* storage blocked or damaged: stay on the default */ }
})();
