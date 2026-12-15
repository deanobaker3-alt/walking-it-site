/* Walking IT: bring progress over from the old address. Part of Walking IT by Dean Baker. © 2026 Dean Baker. All rights reserved.
   The site used to live at deanobaker3-alt.github.io. Browsers keep saved progress per address, so the old address
   sends it here in the link (#carry=...) and this file saves it before the page starts. It only fills in what isn't
   already saved here, only for Walking IT's own keys, and nothing is sent anywhere: the link never leaves your browser.
   Each page still checks its own saved data when it reads it, as it always has. */
(function () {
  "use strict";
  var h = location.hash || "";
  if (h.indexOf("#carry=") !== 0) return;
  var KEY = /^(walkingit|hdh|attackx|ticketwalk|cloudwalk|packetwalk|wit):[A-Za-z0-9:._-]{1,60}$/;
  var data = "", to = "";
  h.slice(1).split("&").forEach(function (part) {
    if (part.indexOf("carry=") === 0) data = part.slice(6);
    else if (part.indexOf("to=") === 0) { try { to = decodeURIComponent(part.slice(3)); } catch (e) { to = ""; } }
  });
  try {
    if (data.length > 0 && data.length < 400000) {
      var b = atob(data.replace(/-/g, "+").replace(/_/g, "/")), u = new Uint8Array(b.length);
      for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      var o = JSON.parse(new TextDecoder().decode(u));
      if (o && o.v === 1 && o.d && typeof o.d === "object") {
        Object.keys(o.d).slice(0, 100).forEach(function (k) {
          var v = o.d[k];
          if (KEY.test(k) && typeof v === "string" && v.length < 100000 && localStorage.getItem(k) === null) localStorage.setItem(k, v);
        });
      }
    }
  } catch (e) { /* a broken or tampered link just means nothing is brought over */ }
  to = to.replace(/[^A-Za-z0-9\/_-]/g, "");
  try { history.replaceState(null, "", location.pathname + location.search + (to ? "#" + to : "")); }
  catch (e) { location.hash = to; }
})();
