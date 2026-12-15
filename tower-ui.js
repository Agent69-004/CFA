/* Finance Ninja tower: the City panel (places, camera, time of day, weather, quality).
   Built in code next to the tower's own buttons; every choice is stored in the tower prefs. */
(function () {
  "use strict";
  if (!window.THREE) return;
  var M = { name: "ui", order: 90 };
  (window.FNTowerExt = window.FNTowerExt || []).push(M);

  var ctx, panel, btn;
  var TIMES = [["cycle", "Live"], ["clock", "Clock"], ["6.4", "Dawn"], ["12.5", "Noon"], ["18.2", "Dusk"], ["22.5", "Night"]];
  var WEATHER = [["0", "Clear"], ["1", "Rain"]];
  var QUAL = [["auto", "Auto"], ["low", "Low"], ["med", "Medium"], ["high", "High"]];
  var PLACES = [["home", "Tower"], ["square", "Square"], ["exchange", "Exchange"], ["reserve", "Reserve"], ["strongbox", "Strongbox"], ["compound", "Compound"], ["bridge", "Bridge"], ["marina", "Marina"], ["station", "Station"], ["port", "Port"]];
  var CAMERA = [["tour", "Fly-over"], ["fly", "Free fly"], ["idle", "Tour when idle"]];
  function seg(key, label, opts) {
    return '<div class="tc-row"><span class="tc-l">' + label + '</span><div class="tc-seg" role="group" aria-label="' + label + '" data-ck="' + key + '">' +
      opts.map(function (o) { return '<button type="button" data-cv="' + o[0] + '" aria-pressed="false">' + o[1] + "</button>"; }).join("") + "</div></div>";
  }
  function mark() {
    var api = ctx.api, t = api.time(), q = api.quality();
    var tv = t.pref === "cycle" || t.pref === "clock" ? t.pref : String(t.pref);
    set("time", function (v) { return v === tv || (+v === +tv && !isNaN(+v)); });
    set("rain", function (v) { return (v === "1") === !!api.rain(); });
    set("q", function (v) { return v === q.pref; });
    if (api.fly) {
      set("cam", function (v) { return v === "tour" ? api.tour() : v === "fly" ? api.fly() : api.idleTour(); });
      set("place", function () { return false; });
    }
    var names = { low: "Low", med: "Medium", high: "High" };
    panel.querySelector(".tc-note").textContent = "Showing " + names[q.key] + (q.pref === "auto" ? " (picked for this device)" : "") + ". Auto would pick " + names[q.auto] + "." +
      (q.pref === "auto" && q.stepped ? " Stepped down to keep the frame rate smooth; pick Auto again to retry." : "");
  }
  function set(key, fn) {
    [].forEach.call(panel.querySelectorAll('[data-ck="' + key + '"] button'), function (b) { b.setAttribute("aria-pressed", fn(b.dataset.cv) ? "true" : "false"); });
  }
  function open(on) {
    panel.hidden = !on;
    btn.setAttribute("aria-expanded", on ? "true" : "false");
    if (on) mark();
  }
  M.built = function (c) {
    ctx = c;
    var ctl = ctx.host.querySelector(".tw-ctl");
    if (!ctl || !ctx.api.time) return;
    btn = document.createElement("button");
    btn.className = "cbtn tw-cityb"; btn.type = "button";
    btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "twCity");
    btn.textContent = "City";
    ctl.insertBefore(btn, ctl.querySelector('[data-act="flat"]'));
    panel = document.createElement("div");
    panel.className = "tw-city"; panel.id = "twCity"; panel.hidden = true;
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "City settings");
    var cam = ctx.api.fly ? seg("place", "Go to", PLACES.filter(function (p) { return p[0] === "home" || (ctx.api.districts && ctx.api.districts().some(function (d) { return d.id === p[0]; })); })) + seg("cam", "Camera", CAMERA) : "";
    panel.innerHTML = "<h4>City</h4>" + cam + seg("time", "Time", TIMES) + seg("rain", "Weather", WEATHER) + seg("q", "Quality", QUAL) + '<p class="tc-note"></p>';
    ctx.host.appendChild(panel);
    btn.addEventListener("click", function () { open(panel.hidden); });
    panel.addEventListener("click", function (e) {
      var b = e.target.closest("[data-cv]");
      if (!b) return;
      var k = b.parentNode.dataset.ck, v = b.dataset.cv;
      if (k === "time") ctx.api.time(v === "cycle" || v === "clock" ? v : +v);
      else if (k === "rain") ctx.api.rain(v === "1");
      else if (k === "q") ctx.api.quality(v);
      else if (k === "place") ctx.api.glide(v);
      else if (k === "cam") {
        if (v === "tour") ctx.api.tour(!ctx.api.tour());
        else if (v === "idle") ctx.api.idleTour(!ctx.api.idleTour());
        else { open(false); ctx.api.fly(true); return; }
      }
      mark();
      ctx.kick && ctx.kick();
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) { open(false); btn.focus(); } });
    ctx.canvas.addEventListener("pointerdown", function () { if (!panel.hidden) open(false); });
    if (ctx.api.onCam) ctx.api.onCam(function () { if (!panel.hidden) mark(); });
    // titles with the full district names
    if (ctx.api.districts) ctx.api.districts().forEach(function (d) { var b = panel.querySelector('[data-ck="place"] [data-cv="' + d.id + '"]'); if (b) b.title = d.name; });
    var hb = panel.querySelector('[data-ck="place"] [data-cv="home"]'); if (hb) hb.title = "Back to the Finance Ninja tower";
    var fb = panel.querySelector('[data-ck="cam"] [data-cv="fly"]'); if (fb) fb.title = "Free fly (V)";
  };
})();
