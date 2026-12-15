/* Finance Ninja tower: camera and feedback polish.
   - Glides: district trips ease in and out along an arc that lifts the camera on long journeys.
   - Fly-over: after a while with no input the camera tours the districts; any input hands control back.
   - Free fly: V or the City panel. WASD or arrows to move, Q/E down and up, drag to look, Shift for speed,
     wheel or pinch to push forward, V or Esc to leave. Clicking a floor still picks it and returns to orbit.
   - A glow sweeps up a floor when it unlocks or is mastered, and the overall progress number counts up.
   prefers-reduced-motion: glides become cuts, no tour, a still highlight in place of the sweep, no count-up. */
(function () {
  "use strict";
  var T = window.THREE;
  if (!T) return;
  var M = { name: "cam", order: 50 };
  (window.FNTowerExt = window.FNTowerExt || []).push(M);

  var ctx, rig, goal, cam, cv, PI = Math.PI;
  var KEYS = ["x", "y", "z", "r", "th", "ph"];
  var IDLE_TOUR = 45; // seconds without input before the fly-over starts
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }
  function now() { return performance.now() / 1000; }
  function pose(o) { var p = {}; KEYS.forEach(function (k) { p[k] = o[k]; }); return p; }
  function setGoal(p) { KEYS.forEach(function (k) { goal[k] = p[k]; }); snapGoal(); }
  function setRig(p) { KEYS.forEach(function (k) { rig[k] = p[k]; }); }
  function towerOn() {
    var app = document.getElementById("app");
    return !!ctx && (!app || app.dataset.view === "tower") && !ctx.host.classList.contains("is-flat") && !document.hidden;
  }
  function overlaysOpen() {
    var app = document.getElementById("app"), v = document.getElementById("veil"), p = document.getElementById("pal");
    return (app && app.classList.contains("open")) || (v && !v.hidden) || (p && !p.hidden);
  }

  // anything else moving the goal (keyboard floors, buttons, the page API) counts as input
  var lastGoal = null, lastInput = 0;
  function snapGoal() { lastGoal = pose(goal); }
  function goalMovedByOthers() {
    if (!lastGoal) return false;
    for (var i = 0; i < KEYS.length; i++) if (Math.abs(goal[KEYS[i]] - lastGoal[KEYS[i]]) > 1e-6) return true;
    return false;
  }
  function input() { lastInput = now(); if (tour.on) stopTour(); }
  // the floor list, the planner or the tower's own controls moved the camera: give way to them
  function othersMoved() {
    if (!goalMovedByOthers()) return;
    lastInput = now();
    glide = null;
    if (fly.on) exitFly(true);
    if (tour.on) { tour.on = false; mark(); }
    snapGoal();
  }

  /* ---------------- glides ---------------- */
  var glide = null;
  function glideTo(to, o) {
    o = o || {};
    to = pose(to);
    while (to.th - rig.th > PI) to.th -= PI * 2;
    while (rig.th - to.th > PI) to.th += PI * 2;
    if (ctx.reduced) { setRig(to); setGoal(to); glide = null; if (o.done) o.done(); return; }
    var from = pose(rig), d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    glide = { from: from, to: to, t: 0, dur: o.dur || clamp(1.5 + d / 240, 1.6, 4.8), lift: d > 70 ? Math.min(230, d * 0.32) : 0, done: o.done };
    setGoal(to);
  }
  function stepGlide(dt) {
    var g = glide;
    g.t += dt / g.dur;
    var e = smooth(g.t), arc = Math.sin(PI * e);
    KEYS.forEach(function (k) { rig[k] = g.from[k] + (g.to[k] - g.from[k]) * e; });
    // lift and tilt down a little in the middle of a long trip, so the camera flies over the roofs
    rig.r += g.lift * arc;
    if (g.lift) rig.ph = clamp(rig.ph - 0.24 * arc, 0.45, 1.95);
    if (g.t >= 1) { setRig(g.to); glide = null; if (g.done) g.done(); }
  }
  function districtPose(id) {
    var d = (ctx.districts || []).filter(function (q) { return q.id === id; })[0];
    return d && { x: d.t[0], y: d.t[1], z: d.t[2], r: d.r, th: d.th, ph: d.ph, name: d.name };
  }
  // the overview the tower itself would pick (its radius depends on the screen), reached by a glide
  function homePose() {
    var keep = pose(goal);
    ctx.overview();
    var h = pose(goal);
    setGoal(keep);
    return h;
  }

  /* ---------------- fly-over tour ---------------- */
  var tour = { on: false, i: 0, dwell: 0, stops: [] };
  var ROUTE = ["square", "exchange", "bridge", "marina", "reserve", "compound", "strongbox"];
  function startTour() {
    if (tour.on || ctx.reduced || !towerOn()) return false;
    if (fly.on) exitFly(false);
    var home = homePose();
    tour.stops = [home].concat(ROUTE.map(districtPose).filter(Boolean));
    tour.on = true; tour.i = 0; tour.dwell = 0;
    glideTo(home, { dur: 4, done: function () { tour.dwell = 7; } });
    mark();
    return true;
  }
  function stopTour() {
    if (!tour.on) return;
    tour.on = false; glide = null;
    setGoal(pose(rig)); // stay where the camera is
    mark();
  }
  function stepTour(dt) {
    if (glide) return;
    tour.dwell -= dt;
    rig.th += 0.032 * dt; // a slow orbit while the camera rests on a district
    setGoal(pose(rig));
    if (tour.dwell <= 0) {
      tour.i = (tour.i + 1) % tour.stops.length;
      glideTo(tour.stops[tour.i], { dur: 6.5, done: function () { tour.dwell = 8; } });
    }
  }

  /* ---------------- free fly ---------------- */
  var fly = { on: false, pos: new T.Vector3(), vel: new T.Vector3(), yaw: 0, pitch: 0, keys: {}, ptr: {}, push: 0, pinch: 0 };
  var MOVE = { w: 1, a: 1, s: 1, d: 1, q: 1, e: 1, arrowup: 1, arrowdown: 1, arrowleft: 1, arrowright: 1, pageup: 1, pagedown: 1, " ": 1 };
  var _d = new T.Vector3(), _r = new T.Vector3(), _w = new T.Vector3(), _eu = new T.Euler(0, 0, 0, "YXZ");
  function enterFly() {
    if (fly.on || !towerOn()) return false;
    stopTour(); glide = null;
    cam.updateMatrixWorld();
    fly.pos.copy(cam.position);
    cam.getWorldDirection(_d);
    fly.yaw = Math.atan2(-_d.x, -_d.z); fly.pitch = Math.asin(clamp(_d.y, -1, 1));
    fly.vel.set(0, 0, 0); fly.keys = {}; fly.push = 0;
    fly.on = true;
    hud(true); mark(); ctx.interact(); ctx.kick && ctx.kick();
    return true;
  }
  // hand the camera back to the orbit rig without a jump: orbit a point straight ahead
  function exitFly(keepGoal) {
    if (!fly.on) return;
    fly.on = false; fly.keys = {}; fly.ptr = {};
    look(_d);
    var D = 90;
    if (_d.y < -0.05) D = clamp((fly.pos.y - 1.5) / -_d.y, 20, 220);
    var t = fly.pos.clone().addScaledVector(_d, D);
    var p = { x: t.x, y: t.y, z: t.z, r: D, th: Math.atan2(-_d.x, -_d.z), ph: Math.acos(clamp(-_d.y, -1, 1)) };
    setRig(p);
    if (!keepGoal) { p.ph = clamp(p.ph, 0.45, 1.95); p.y = Math.max(1.5, p.y); setGoal(p); }
    else snapGoal();
    hud(false); mark(); ctx.interact();
  }
  function look(v) { return v.set(-Math.sin(fly.yaw) * Math.cos(fly.pitch), Math.sin(fly.pitch), -Math.cos(fly.yaw) * Math.cos(fly.pitch)); }
  function stepFly(dt) {
    var k = fly.keys;
    var f = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0);
    var st = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0);
    var up = (k.e || k.pageup || k[" "] ? 1 : 0) - (k.q || k.pagedown ? 1 : 0);
    var sp = (k.shift ? 95 : 30) * (1 + Math.max(0, fly.pos.y - 40) / 180);
    look(_d); _r.set(Math.cos(fly.yaw), 0, -Math.sin(fly.yaw));
    _w.set(0, 0, 0).addScaledVector(_d, f).addScaledVector(_r, st); _w.y += up;
    if (_w.lengthSq() > 1) _w.normalize();
    _w.multiplyScalar(sp);
    fly.vel.lerp(_w, 1 - Math.exp(-dt * (ctx.reduced ? 14 : 6)));
    fly.pos.addScaledVector(fly.vel, dt);
    if (fly.push) { var m = fly.push * Math.min(1, dt * 8); fly.pos.addScaledVector(_d, m); fly.push -= m; if (Math.abs(fly.push) < 0.01) fly.push = 0; }
    fly.pos.x = clamp(fly.pos.x, -1400, 1400); fly.pos.z = clamp(fly.pos.z, -1400, 1400); fly.pos.y = clamp(fly.pos.y, 1.8, 900);
    cam.position.copy(fly.pos);
    cam.quaternion.setFromEuler(_eu.set(fly.pitch, fly.yaw, 0, "YXZ"));
    return true;
  }
  var hudEl = null;
  function hud(on) {
    if (!hudEl) {
      hudEl = document.createElement("div");
      hudEl.className = "tw-fly"; hudEl.hidden = true;
      hudEl.setAttribute("role", "status");
      var touch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
      hudEl.innerHTML = '<b>Free fly</b><span>' + (touch ? "Drag to look · pinch to move" : "WASD or arrows to move · Q/E down, up · drag to look · Shift faster") +
        '</span><button type="button" class="tw-flyx">Exit<kbd>Esc</kbd></button>';
      ctx.host.appendChild(hudEl);
      hudEl.querySelector("button").addEventListener("click", function () { exitFly(false); });
    }
    hudEl.hidden = !on;
    ctx.host.classList.toggle("is-flying", on);
  }
  function wireFly() {
    window.addEventListener("keydown", function (e) {
      if (!towerOn()) return;
      var t = e.target;
      if (t && t.closest && t.closest("input,textarea,select,[contenteditable]")) return;
      var k = (e.key || "").toLowerCase();
      if (!fly.on) {
        if (k === "v" && !e.metaKey && !e.ctrlKey && !e.altKey && !overlaysOpen()) { e.preventDefault(); e.stopImmediatePropagation(); enterFly(); }
        else input();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (k === "escape" || k === "v") { e.preventDefault(); e.stopImmediatePropagation(); exitFly(false); return; }
      fly.keys.shift = e.shiftKey;
      if (MOVE[k]) { fly.keys[k] = true; e.preventDefault(); e.stopImmediatePropagation(); }
      else if (k.length === 1) e.stopImmediatePropagation(); // no planner shortcut fires by accident mid-flight
    }, true);
    window.addEventListener("keyup", function (e) {
      if (!fly.on) return;
      var k = (e.key || "").toLowerCase();
      fly.keys.shift = e.shiftKey;
      if (MOVE[k]) { delete fly.keys[k]; e.stopImmediatePropagation(); }
    }, true);
    window.addEventListener("blur", function () { fly.keys = {}; });
    // pointer: while flying, a drag looks around (the tower never sees it) and a plain click still picks a floor
    cv.addEventListener("pointerdown", function (e) {
      input();
      if (!fly.on) return;
      fly.ptr[e.pointerId] = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
      var ids = Object.keys(fly.ptr);
      if (ids.length === 2) { var a = fly.ptr[ids[0]], b = fly.ptr[ids[1]]; fly.pinch = Math.hypot(a.x - b.x, a.y - b.y); a.moved = b.moved = true; }
    }, true);
    cv.addEventListener("pointermove", function (e) {
      if (!fly.on) return;
      var p = fly.ptr[e.pointerId];
      if (!p) return;
      var dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (Math.hypot(p.x - p.sx, p.y - p.sy) > 6) p.moved = true;
      var ids = Object.keys(fly.ptr);
      if (ids.length >= 2) {
        var a = fly.ptr[ids[0]], b = fly.ptr[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y);
        fly.push += (d - fly.pinch) * 0.35; fly.pinch = d;
      } else if (p.moved) {
        fly.yaw -= dx * 0.0042;
        fly.pitch = clamp(fly.pitch - dy * 0.0042, -1.45, 1.45);
      }
      e.stopImmediatePropagation();
    }, true);
    function up(e) {
      if (!fly.on) return;
      var p = fly.ptr[e.pointerId];
      delete fly.ptr[e.pointerId];
      if (e.type !== "pointerup" || !p) return;
      if (p.moved) {
        // end the tower's own pointer state without a click
        e.stopImmediatePropagation();
        try { cv.dispatchEvent(new PointerEvent("pointercancel", { pointerId: e.pointerId, pointerType: e.pointerType, bubbles: true })); } catch (er) {}
      }
      // a plain click goes on to the tower: picking a floor moves its goal, and othersMoved then leaves fly mode
    }
    cv.addEventListener("pointerup", up, true);
    cv.addEventListener("pointercancel", up, true);
    cv.addEventListener("wheel", function (e) {
      input();
      if (!fly.on) return;
      e.preventDefault(); e.stopImmediatePropagation();
      var dy = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      fly.push += -dy * 0.12 * (fly.keys.shift ? 3 : 1);
    }, { capture: true, passive: false });
  }

  /* ---------------- floor glow ---------------- */
  var glows = [], prevF = null, glowGeo = null;
  var GLOW_VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
  var GLOW_FS = [
    "uniform vec3 uCol; uniform float uT, uK, uSweep; varying vec2 vUv;",
    "void main(){",
    " float band = exp(-pow((vUv.y - (uT * 1.35 - 0.2)) * 6., 2.)) * uSweep;",
    " float edge = pow(abs(vUv.y - 0.5) * 2., 8.);",
    " float a = (0.22 + 0.5 * edge + 1.7 * band) * uK;",
    " gl_FragColor = vec4(uCol * a, 1.);",
    " #include <tonemapping_fragment>",
    " #include <encodings_fragment>",
    "}",
  ].join("\n");
  function floorGlow(i, col) {
    if (typeof ctx.base !== "function" || i < 0 || i >= ctx.NF || glows.length >= 8) return;
    if (!glowGeo) { glowGeo = new T.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1, true); glowGeo.rotateY(PI / 4); }
    var m = new T.ShaderMaterial({
      uniforms: { uCol: { value: new T.Color(col).convertSRGBToLinear().multiplyScalar(2.2) }, uT: { value: 0 }, uK: { value: 0 }, uSweep: { value: ctx.reduced ? 0 : 1 } },
      vertexShader: GLOW_VS, fragmentShader: GLOW_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    });
    var me = new T.Mesh(glowGeo, m), FH = ctx.FH || 4.2;
    me.position.set(0, ctx.base(i) + FH / 2 - 0.2, 0);
    me.scale.set(ctx.Wd(i) + 1.4, FH * 0.98, (ctx.D || 18) + 1.4);
    me.renderOrder = 6; me.frustumCulled = false;
    ctx.scene.add(me);
    glows.push({ me: me, t: 0, dur: ctx.reduced ? 1.6 : 3.2 });
  }
  function stepGlows(dt) {
    glows = glows.filter(function (g) {
      g.t += dt;
      var f = g.t / g.dur, u = g.me.material.uniforms;
      u.uT.value = (f * 2) % 1; // two sweeps up the floor
      u.uK.value = Math.sin(PI * clamp(f, 0, 1));
      if (f < 1) return true;
      ctx.scene.remove(g.me); g.me.material.dispose();
      return false;
    });
  }

  /* ---------------- count-up of the overall progress ---------------- */
  var cu = { el: null, shown: null, from: 0, to: 0, t0: 0, dur: 1, raf: 0 };
  function cuWrite() { if (cu.el && cu.el.textContent !== String(cu.shown)) cu.el.textContent = cu.shown; }
  function cuRelease() { if (cu.hold == null) return; var v = cu.hold; cu.hold = null; countTo(v); }
  function countTo(v) {
    if (!cu.el) {
      cu.el = document.getElementById("twAll");
      if (!cu.el) return;
      // the tower rewrites the number on many actions; while counting, keep the counted value on screen
      new MutationObserver(function () { if (cu.raf || cu.hold != null) cuWrite(); }).observe(cu.el, { childList: true, characterData: true, subtree: true });
    }
    if (cu.shown === null) {
      cu.shown = 0;
      if (!ctx.reduced && !ctx.host.classList.contains("is-flat")) { cu.hold = v; cuWrite(); setTimeout(cuRelease, 8000); return; }
    }
    if (cu.hold != null) { cu.hold = v; if (!ctx.host.classList.contains("is-flat")) return; cu.hold = null; }
    if (ctx.reduced || v === cu.shown) { cu.shown = v; if (cu.raf) cancelAnimationFrame(cu.raf); cu.raf = 0; cuWrite(); return; }
    cu.from = cu.shown; cu.to = v; cu.t0 = performance.now(); cu.dur = clamp(Math.abs(v - cu.from) * 45, 600, 1500);
    if (!cu.raf) cu.raf = requestAnimationFrame(cuStep);
  }
  function cuStep(t) {
    var e = smooth((t - cu.t0) / cu.dur);
    cu.shown = Math.round(cu.from + (cu.to - cu.from) * e);
    cu.raf = e < 1 ? requestAnimationFrame(cuStep) : 0;
    cuWrite();
  }

  /* ---------------- City panel state ---------------- */
  var markers = [];
  function mark() { markers.forEach(function (f) { try { f(); } catch (e) {} }); }

  /* ---------------- hooks ---------------- */
  M.setup = function (c) {
    ctx = c; rig = c.rig; goal = c.goal; cam = c.camera; cv = c.canvas;
    if (!rig || !goal || !cam) { M.dead = true; return; }
    lastInput = now();
    snapGoal();
    wireFly();
    document.addEventListener("visibilitychange", function () { if (!document.hidden) lastInput = now(); });
    ["pointerdown", "wheel", "touchstart", "pointermove"].forEach(function (n) { ctx.host.addEventListener(n, input, { passive: true }); });
    // district trips glide instead of easing straight across
    var jump = ctx.api.district;
    if (jump) ctx.api.district = function (id) { var p = districtPose(id); if (!p) return false; input(); ctx.interact(); glideTo(p); return p.name; };
    ctx.api.glide = function (p) {
      if (p === "home") p = homePose();
      else if (typeof p === "string") p = districtPose(p);
      if (!p) return false;
      input(); glideTo(p); return true;
    };
    ctx.api.tour = function (on) { if (on === undefined) return tour.on; if (on) { lastInput = now(); return startTour(); } stopTour(); return false; };
    ctx.api.fly = function (on) { if (on === undefined) return fly.on; return on ? enterFly() : (exitFly(false), false); };
    ctx.api.idleTour = function (on) { if (on === undefined) return ctx.pref.tour !== false; ctx.pref.tour = !!on; ctx.savePref(); return !!on; };
    ctx.api.camState = function () {
      return { glide: !!glide, tour: tour.on, tourStop: tour.on ? tour.i : -1, fly: fly.on, pos: cam.position.toArray().map(function (v) { return +v.toFixed(1); }), glows: glows.length, count: cu.shown, idle: +(now() - lastInput).toFixed(1) };
    };
    ctx.api.onCam = function (f) { markers.push(f); };
    var hint = document.getElementById("twHint");
    if (hint && !(window.matchMedia && window.matchMedia("(pointer: coarse)").matches) && !/fly/.test(hint.textContent)) hint.textContent += " · V to fly";
  };
  M.camera = function (dt) {
    othersMoved();
    if (fly.on) return stepFly(dt);
    if (glide) stepGlide(dt);
    else if (tour.on) stepTour(dt);
    return false;
  };
  var lastTick = 0;
  M.update = function (dt) {
    var t = now();
    if (t - lastTick > 5) lastInput = Math.max(lastInput, t); // the view was paused (other view, hidden tab): restart the idle clock
    lastTick = t;
    othersMoved();
    if (fly.on && !towerOn()) exitFly(false);
    if (!tour.on && !fly.on && !glide && ctx.pref.tour !== false && !ctx.reduced && towerOn() && !overlaysOpen() && t - lastInput > IDLE_TOUR && rig.r > 120) {
      var card = document.getElementById("twCard");
      if (!card || card.hidden) startTour();
    }
    if (glows.length) stepGlows(dt);
    if (cu.hold != null) cuRelease();
    snapGoal();
    // keep full frame rate while the camera or a glow is moving
    return !!(glide || tour.on || fly.on || glows.length);
  };
  M.progress = function (info) {
    if (!info || !info.floors) return;
    countTo(Math.round((info.overall || 0) * 100));
    var cur = info.floors.map(function (f) { return { locked: !!f.locked, mastered: !!f.mastered, c: f.c }; });
    if (prevF) cur.forEach(function (f, i) {
      var p = prevF[i]; if (!p) return;
      if (f.mastered && !p.mastered) floorGlow(i, "#ffd27a");
      else if (!f.locked && p.locked) floorGlow(i, f.c || "#9fe3ff");
    });
    prevF = cur;
    if (glows.length && ctx.kick) ctx.kick();
  };
  M.tier = function () {};
})();
