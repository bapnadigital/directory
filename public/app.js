// Small helpers: copy buttons, confirm dialogs, auto-submit selects, and
// shrinking photos in the browser before upload (keeps uploads small and fast).
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-copy]");
  if (!b) return;
  e.preventDefault();
  navigator.clipboard.writeText(b.getAttribute("data-copy")).then(function () {
    var t = b.textContent; b.textContent = "Copied"; setTimeout(function () { b.textContent = t; }, 1500);
  });
});
document.addEventListener("submit", function (e) {
  var m = e.target.getAttribute && e.target.getAttribute("data-confirm");
  if (m && !window.confirm(m)) e.preventDefault();
});
document.addEventListener("change", function (e) {
  var el = e.target;
  if (el.hasAttribute && el.hasAttribute("data-autosubmit")) { el.form.submit(); return; }
  if (!(el.matches && el.matches("input[type=file][data-resize]")) || !el.files || !el.files[0]) return;
  var max = parseInt(el.getAttribute("data-resize"), 10) || 1200, file = el.files[0];
  if (!/^image\//.test(file.type)) return;
  var img = new Image(), url = URL.createObjectURL(file);
  img.onload = function () {
    URL.revokeObjectURL(url);
    var s = Math.min(1, max / Math.max(img.width, img.height));
    var c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    var ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
    (function attempt(q) {
      c.toBlob(function (blob) {
        if (!blob) return;
        if (blob.size > 550 * 1024 && q > 0.5) return attempt(q - 0.12);
        var dt = new DataTransfer(); dt.items.add(new File([blob], "photo.jpg", { type: "image/jpeg" })); el.files = dt.files;
      }, "image/jpeg", q);
    })(0.84);
  };
  img.src = url;
});

// Filters open by default on wide screens.
if (window.innerWidth > 900) document.querySelectorAll("details.flt").forEach(function (d) { d.open = true; });

// Search suggestions for the header and hero search boxes.
(function () {
  document.querySelectorAll('form.hsearch input[name=q], form.search input[name=q]').forEach(function (inp) {
    var box = document.createElement("div"); box.className = "sugg"; box.hidden = true;
    inp.parentNode.style.position = "relative"; inp.parentNode.appendChild(box); inp.setAttribute("autocomplete", "off");
    var t = 0, last = "";
    inp.addEventListener("input", function () {
      clearTimeout(t); var q = inp.value.trim();
      if (q.length < 2) { box.hidden = true; return; }
      t = setTimeout(function () {
        last = q;
        fetch("/api/suggest?q=" + encodeURIComponent(q)).then(function (r) { return r.json(); }).then(function (j) {
          if (last !== q) return;
          box.textContent = "";
          (j.items || []).forEach(function (it) {
            var a = document.createElement("a"); a.href = it.url; a.textContent = it.label;
            if (it.sub) { var s = document.createElement("span"); s.textContent = " · " + it.sub; a.appendChild(s); }
            box.appendChild(a);
          });
          box.hidden = !box.childNodes.length;
        }).catch(function () {});
      }, 180);
    });
    document.addEventListener("click", function (e) { if (!inp.parentNode.contains(e.target)) box.hidden = true; });
  });
})();

// Map: nearest jewellery hubs. The position stays in the browser and is not sent to us.
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-nearme]"), out = document.querySelector("[data-near]");
  if (!b || !out) return;
  var say = function (t) { out.textContent = ""; var p = document.createElement("p"); p.className = "small muted"; p.textContent = t; out.appendChild(p); };
  if (!navigator.geolocation) return say("Your browser cannot share a location. Pick a city on the map instead.");
  say("Finding you...");
  navigator.geolocation.getCurrentPosition(function (g) {
    var R = Math.PI / 180, la = g.coords.latitude * R, lo = g.coords.longitude * R;
    var near = [].map.call(document.querySelectorAll(".mapbox a[data-lat]"), function (a) {
      var y = a.dataset.lat * R, x = a.dataset.lng * R, h = Math.pow(Math.sin((y - la) / 2), 2) + Math.cos(la) * Math.cos(y) * Math.pow(Math.sin((x - lo) / 2), 2);
      return { a: a, km: 12742 * Math.asin(Math.sqrt(h)) };
    }).sort(function (p, q) { return p.km - q.km; }).slice(0, 5);
    if (!near.length) return say("Nothing in this category yet.");
    say("Nearest to you:");
    var row = document.createElement("div"); row.className = "row"; row.style.gap = "8px";
    near.forEach(function (n) { var l = document.createElement("a"); l.className = "chip"; l.href = n.a.getAttribute("href"); l.textContent = n.a.dataset.name + " \u00b7 " + n.a.dataset.n + " \u00b7 " + Math.round(n.km) + " km"; row.appendChild(l); });
    out.appendChild(row);
  }, function () { say("Location was not shared. Pick a city on the map instead."); }, { timeout: 10000, maximumAge: 600000 });
});
