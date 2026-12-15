/* Finance Ninja · Tower view.
   A 3D headquarters for the study plan: one floor per subject, built entirely in code
   with three.js r149 (MIT licence). No external models, textures or logos. */
(function () {
  "use strict";
  var T = window.THREE;
  var app = document.getElementById("app");
  var host = document.getElementById("tower");
  if (!app || !host) return;
  var FN = window.FN || null;
  function q(s) { return host.querySelector(s); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------------- floors: bottom (basics) to top (specialisation) ---------------- */
  var FLOORS = [
    { n: "Accounting foundations", ids: ["01"], c: "#f59e0b", room: "accounting" },
    { n: "Financial statements", ids: ["02"], c: "#f97316", room: "statements" },
    { n: "Adjustments and IFRS", ids: ["03"], c: "#fb7185", room: "ifrs" },
    { n: "Statement analysis", ids: ["04"], c: "#ef4444", room: "ratios" },
    { n: "CFA statement analysis", ids: ["c04"], c: "#e11d48", room: "forensic" },
    { n: "Quantitative methods", ids: ["c01"], c: "#a855f7", room: "quants" },
    { n: "Statistics and portfolio theory", ids: ["15"], c: "#7c3aed", room: "stats" },
    { n: "Economics", ids: ["05", "c02"], c: "#0ea5e9", room: "econ" },
    { n: "Ethics", ids: ["c10"], c: "#b45309", room: "ethics" },
    { n: "Management accounting", ids: ["19"], c: "#14b8a6", room: "mgmt" },
    { n: "Treasury and cash", ids: ["20"], c: "#eab308", room: "treasury" },
    { n: "Audit and controls", ids: ["07"], c: "#6366f1", room: "audit" },
    { n: "Moroccan financial environment", ids: ["11"], c: "#c2410c", room: "morocco" },
    { n: "Corporate finance", ids: ["06"], c: "#2563eb", room: "corpfin" },
    { n: "Corporate issuers", ids: ["c03"], c: "#4f46e5", room: "issuers" },
    { n: "Sector and business analysis", ids: ["21"], c: "#84cc16", room: "sector" },
    { n: "Banking and credit", ids: ["08"], c: "#0d9488", room: "bank" },
    { n: "Insurance and risk", ids: ["09"], c: "#db2777", room: "insure" },
    { n: "Banking and insurance standards", ids: ["17"], c: "#9333ea", room: "standards" },
    { n: "Tech floor", ids: ["xl", "sql", "bi", "py", "ai"], c: "#06b6d4", room: "tech" },
    { n: "Equities", ids: ["c05"], c: "#22c55e", room: "equities" },
    { n: "Fixed income", ids: ["13", "c06"], c: "#1d4ed8", room: "fixed" },
    { n: "Derivatives", ids: ["14", "c07"], c: "#d946ef", room: "deriv" },
    { n: "Alternative investments", ids: ["c08"], c: "#65a30d", room: "alts" },
    { n: "Valuation and modelling", ids: ["10"], c: "#0284c7", room: "valuation" },
    { n: "M&A and LBO", ids: ["16"], c: "#be123c", room: "mna" },
    { n: "Portfolio management", ids: ["c09"], c: "#c026d3", room: "pm" },
    { n: "Interviews", ids: ["12"], c: "#d4a017", room: "partner" },
  ];
  var NF = FLOORS.length;
  // Where older subjects were merged into the CFA ones (the website version), several floors share one
  // subject: count each floor by where its topic groups came from (group.from), so no topic counts twice.
  // [subject id, origin]: "" = the subject's own groups, "*" = every group, else the old subject's id.
  var SPLIT = {
    ratios: [["c04", "04"]], forensic: [["c04", ""]],
    quants: [["c01", ""], ["c01", "06"]], stats: [["c01", "15"], ["c09", "15"]], econ: [["c02", "*"]],
    corpfin: [["c03", "06"]], issuers: [["c03", ""]], sector: [["c05", "21"]], equities: [["c05", ""]],
    fixed: [["c06", "*"]], deriv: [["c07", "*"]], pm: [["c09", ""]],
  };
  var MERGED = null;
  function merged() {
    if (MERGED === null) MERGED = !!(FN && FN.tick && FN.by("04") && FN.by("04") === FN.by("c04"));
    return MERGED;
  }
  function floorIds(f) {
    if (!merged() || !SPLIT[f.room]) return f.ids;
    return SPLIT[f.room].map(function (pt) { return pt[0]; }).filter(function (id, k, a) { return a.indexOf(id) === k; });
  }
  FLOORS.forEach(function (f, i) { f.i = i; f.p = 0; f.d = 0; f.t = 0; });

  var FH = 4.2, LOB = 10, D = 18, HD = D / 2, CEIL = FH - 0.45;
  function base(i) { return LOB + i * FH; }
  function Wd(i) { return i < 0 ? 30 : i < 10 ? 28 : i < 20 ? 24 : 20; }
  var TOPY = base(NF);
  var EX = 16.9, EZ = 2.6, ES = 3.2; // elevator shaft

  var LSK = "finance-ghost-v1-tower";
  var pref = {};
  try { pref = JSON.parse(localStorage.getItem(LSK) || "{}") || {}; } catch (e) { pref = {}; }
  function savePref() { try { localStorage.setItem(LSK, JSON.stringify(pref)); } catch (e) {} }

  var phone = window.matchMedia("(max-width: 860px)").matches || window.matchMedia("(pointer: coarse)").matches;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- progress ---------------- */
  var overall = 0, allDone = false, frontier = 0, sig = "";
  function computeAll() {
    var d0 = 0, t0 = 0;
    FLOORS.forEach(function (f) {
      var d = 0, t = 0;
      if (merged() && SPLIT[f.room]) SPLIT[f.room].forEach(function (pt) {
        var nd = FN.by(pt[0]);
        if (nd) nd.groups.forEach(function (g, gi) {
          if (pt[1] !== "*" && (g.from || "") !== pt[1]) return;
          g[1].forEach(function (_, ii) { t++; if (FN.tick(nd.id, gi, ii)) d++; });
        });
      });
      else f.ids.forEach(function (id) {
        var nd = FN && FN.by(id);
        if (nd) { d += FN.done(nd); t += FN.total(nd); }
      });
      f.d = d; f.t = t; f.p = t ? d / t : 0;
      d0 += d; t0 += t;
    });
    overall = t0 ? d0 / t0 : 0;
    allDone = t0 > 0 && d0 >= t0;
    frontier = FLOORS.findIndex(function (f) { return f.p < 1; });
    if (frontier < 0) frontier = NF;
    return FLOORS.map(function (f) { return f.d; }).join(",");
  }
  function mastered(i) { return FLOORS[i].t > 0 && FLOORS[i].p >= 1; }
  function locked(i) { return i > frontier; }
  // every floor shows its finished room; ticks still drive the %, mastery, the elevator and the rooftop
  var FURNISHED = true;
  function shownP(f) { return FURNISHED ? Math.max(f.p, 0.99) : f.p; }
  function studyFloor() {
    var s = typeof pref.study === "number" ? pref.study : frontier;
    return Math.max(0, Math.min(NF - 1, s));
  }
  function ninjaFloor() { return allDone ? NF : Math.min(studyFloor(), frontier); }
  function floorOfNode(id) {
    for (var i = 0; i < NF; i++) if (floorIds(FLOORS[i]).indexOf(id) > -1) return i;
    return -1;
  }
  function pc(p) { return Math.round(p * 100) + "%"; }

  /* ---------------- three helpers ---------------- */
  var seed = 20261214;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function pick(a) { return a[Math.floor(rnd() * a.length)]; }
  function lin(hex) { return new T.Color(hex).convertSRGBToLinear(); }
  function mat(x, y, z, rx, ry, rz, sx, sy, sz) {
    var e = new T.Euler(rx || 0, ry || 0, rz || 0);
    return new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(e), new T.Vector3(sx || 1, sy || 1, sz || 1));
  }
  function P(g, c, m) { if (m) g.applyMatrix4(m); return { g: g, c: c }; }
  function B(w, h, d, x, y, z, c, ry, rx, rz) { return P(new T.BoxGeometry(w, h, d), c, mat(x, y, z, rx, ry, rz)); }
  function C(rt, rb, h, x, y, z, c, seg, rx, rz, ry) { return P(new T.CylinderGeometry(rt, rb, h, seg || 12), c, mat(x, y, z, rx, ry, rz)); }
  function Sp(r, x, y, z, c, sx, sy, sz, seg) {
    var s = seg || 10;
    return P(new T.SphereGeometry(r, s, Math.max(5, Math.round(s * 0.7))), c, mat(x, y, z, 0, 0, 0, sx, sy, sz));
  }
  function Ic(r, x, y, z, c, sx, sy, sz) { return P(new T.IcosahedronGeometry(r, 1), c, mat(x, y, z, rnd() * 3, rnd() * 3, 0, sx, sy, sz)); }
  function xf(parts, m) { parts.forEach(function (p) { p.g.applyMatrix4(m); }); return parts; }
  function merge(parts) {
    var n = 0;
    var gs = parts.map(function (p) {
      var g = p.g.index ? p.g.toNonIndexed() : p.g;
      if (g !== p.g) p.g.dispose();
      n += g.attributes.position.count;
      return g;
    });
    var pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
    var o = 0;
    gs.forEach(function (g, k) {
      var cnt = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      var cc = lin(parts[k].c == null ? "#ffffff" : parts[k].c);
      for (var i = 0; i < cnt; i++) { col[(o + i) * 3] = cc.r; col[(o + i) * 3 + 1] = cc.g; col[(o + i) * 3 + 2] = cc.b; }
      o += cnt;
      g.dispose();
    });
    var out = new T.BufferGeometry();
    out.setAttribute("position", new T.BufferAttribute(pos, 3));
    out.setAttribute("normal", new T.BufferAttribute(nor, 3));
    out.setAttribute("uv", new T.BufferAttribute(uv, 2));
    out.setAttribute("color", new T.BufferAttribute(col, 3));
    out.computeBoundingSphere();
    return out;
  }
  function mesh(parts, m, cast, recv) {
    var me = new T.Mesh(merge(parts), m);
    me.castShadow = cast !== false;
    me.receiveShadow = recv !== false;
    return me;
  }
  function tintable(me) { me.userData.c0 = me.geometry.attributes.color.array.slice(); return me; }
  function tint(me, a) {
    var at = me.geometry.attributes.color, o = me.userData.c0, arr = at.array;
    for (var i = 0; i < arr.length; i += 3) {
      var l = (o[i] * 0.3 + o[i + 1] * 0.59 + o[i + 2] * 0.11) * 0.8 + 0.05;
      arr[i] = l + (o[i] - l) * a; arr[i + 1] = l + (o[i + 1] - l) * a; arr[i + 2] = l + (o[i + 2] - l) * a;
    }
    at.needsUpdate = true;
  }
  var renderer, scene, camera, MAT = {};
  function ctex(w, h, draw, rep) {
    var cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    var g = cv.getContext("2d");
    draw(g, w, h);
    var t = new T.CanvasTexture(cv);
    t.encoding = T.sRGBEncoding;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; }
    t.userData.canvas = cv;
    return t;
  }
  var SERIF = '"Instrument Serif", Georgia, "Times New Roman", serif';
  var SANS = 'Geist, "Helvetica Neue", Arial, sans-serif';
  var MONO = '"Geist Mono", Menlo, Consolas, monospace';

  /* ---------------- 2D drawings for textures ---------------- */
  function drawLogo(g, cx, cy, r, col) {
    g.save();
    g.translate(cx, cy);
    g.fillStyle = col;
    for (var k = 0; k < 4; k++) {
      g.rotate(Math.PI / 2);
      g.beginPath();
      g.moveTo(-r * 0.16, -r * 0.16);
      g.quadraticCurveTo(r * 0.3, -r * 0.42, r, -r * 0.1);
      g.quadraticCurveTo(r * 0.45, -r * 0.02, r * 0.2, r * 0.16);
      g.closePath();
      g.fill();
    }
    g.beginPath(); g.arc(0, 0, r * 0.24, 0, 7); g.fill();
    g.globalCompositeOperation = "destination-out";
    g.beginPath(); g.arc(0, 0, r * 0.1, 0, 7); g.fill();
    g.restore();
  }
  function signTex(w, h, big) {
    return ctex(w, h, function (g) {
      var gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, "#151a22"); gr.addColorStop(1, "#0a0d12");
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = "#c9a45a"; g.lineWidth = Math.max(2, h * 0.025);
      g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
      var fs = h * (big ? 0.5 : 0.56);
      g.font = "400 " + fs + "px " + SERIF;
      try { g.letterSpacing = Math.round(fs * 0.12) + "px"; } catch (e) {}
      var txt = "FINANCE NINJA";
      var tw = g.measureText(txt).width;
      var lw = h * 0.62, gap = h * 0.32, tot = lw + gap + tw, x0 = (w - tot) / 2;
      g.shadowColor = "rgba(255,210,140,.9)"; g.shadowBlur = h * 0.12;
      drawLogo(g, x0 + lw / 2, h / 2, lw / 2, "#f0c76a");
      g.fillStyle = "#fff3da";
      g.textBaseline = "middle";
      g.fillText(txt, x0 + lw + gap, h * 0.54);
    });
  }
  function bandTex(i) {
    var f = FLOORS[i];
    return ctex(1024, 24, function (g, w, h) {
      g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
      g.fillStyle = "#14161c";
      g.font = "600 15px " + MONO;
      g.textBaseline = "middle";
      var s = String(i + 1).padStart(2, "0") + "   " + f.n.toUpperCase();
      try { g.letterSpacing = "2px"; } catch (e) {}
      g.fillText(s, 18, h / 2 + 1);
      g.textAlign = "right";
      g.fillText(String(i + 1).padStart(2, "0"), w - 18, h / 2 + 1);
    });
  }
  function windowsTex(kind) {
    var S = 256, H = 512, cols = 8, rows = 32;
    var lit = [];
    var mapT = ctex(S, H, function (g) {
      var bg = kind === "glass" ? "#5f7f9c" : kind === "dark" ? "#2b3038" : "#c9b89f";
      g.fillStyle = bg; g.fillRect(0, 0, S, H);
      var cw = S / cols, ch = H / rows;
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
        var on = rnd() < (kind === "glass" ? 0.1 : 0.16);
        lit.push(on);
        var x = c * cw, y = r * ch;
        if (kind === "glass") {
          var gr = g.createLinearGradient(x, y, x + cw, y + ch);
          gr.addColorStop(0, on ? "#ffd9a8" : "#9cc0dd"); gr.addColorStop(1, on ? "#f4b66d" : "#3d5d7c");
          g.fillStyle = gr; g.fillRect(x + 1, y + 1, cw - 2, ch - 2);
        } else {
          g.fillStyle = on ? "#ffd29a" : kind === "dark" ? "#1a2030" : "#46536a";
          g.fillRect(x + cw * 0.22, y + ch * 0.18, cw * 0.56, ch * 0.62);
        }
      }
      if (kind !== "glass") { g.fillStyle = "rgba(0,0,0,.12)"; for (var b = 0; b < rows; b += 4) g.fillRect(0, b * ch, S, 2); }
    });
    var k = 0;
    var emiT = ctex(S, H, function (g) {
      g.fillStyle = "#000"; g.fillRect(0, 0, S, H);
      var cw = S / cols, ch = H / rows;
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
        var on = lit[k++];
        if (!on) continue;
        g.fillStyle = "rgba(255,255,255," + (0.55 + Math.random() * 0.45) + ")";
        if (kind === "glass") g.fillRect(c * cw + 1, r * ch + 1, cw - 2, ch - 2);
        else g.fillRect(c * cw + cw * 0.22, r * ch + ch * 0.18, cw * 0.56, ch * 0.62);
      }
    });
    return { map: mapT, emi: emiT };
  }
  function pavers(c1, c2, n) {
    return ctex(256, 256, function (g, w, h) {
      g.fillStyle = c1; g.fillRect(0, 0, w, h);
      var s = w / n;
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
        g.fillStyle = "rgba(0,0,0," + (Math.random() * 0.06) + ")";
        g.fillRect(x * s, y * s, s, s);
      }
      g.strokeStyle = c2; g.lineWidth = 2;
      for (var i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); }
    }, true);
  }
  function roadTex() {
    return ctex(1024, 256, function (g, w, h) {
      g.fillStyle = "#3a3d43"; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.08)"; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, 20, w, 28); g.fillRect(0, 84, w, 28); g.fillRect(0, 148, w, 28); g.fillRect(0, 212, w, 28);
      g.fillStyle = "#e9e6dc"; g.fillRect(0, 4, w, 3); g.fillRect(0, h - 7, w, 3);
      for (var x = 0; x < w; x += 192) { g.fillRect(x, 63, 64, 3); g.fillRect(x, 191, 64, 3); }
      g.fillStyle = "#e8b923"; g.fillRect(0, 124, w, 3); g.fillRect(0, 130, w, 3);
    }, true);
  }
  // trading screens atlas: 4 x 4 cells of 256 x 160
  function atlasTex() {
    return ctex(1024, 640, function (g) {
      for (var cy = 0; cy < 4; cy++) for (var cx = 0; cx < 4; cx++) {
        var x = cx * 256, y = cy * 160, kind = (cx + cy * 4) % 6;
        g.save(); g.beginPath(); g.rect(x, y, 256, 160); g.clip();
        g.fillStyle = kind === 4 ? "#0c1424" : "#060b14"; g.fillRect(x, y, 256, 160);
        g.strokeStyle = "rgba(120,160,220,.12)"; g.lineWidth = 1;
        for (var gy = 1; gy < 5; gy++) { g.beginPath(); g.moveTo(x, y + gy * 32); g.lineTo(x + 256, y + gy * 32); g.stroke(); }
        if (kind === 0) {
          var v = 90;
          for (var k = 0; k < 24; k++) {
            var o = v, c = v + (rnd() - 0.45) * 18, hi = Math.min(o, c) - rnd() * 8, lo = Math.max(o, c) + rnd() * 8;
            var up = c < o; g.strokeStyle = g.fillStyle = up ? "#2fdc86" : "#ff4d5e";
            var xx = x + 10 + k * 10;
            g.beginPath(); g.moveTo(xx + 3, y + hi); g.lineTo(xx + 3, y + lo); g.stroke();
            g.fillRect(xx, y + Math.min(o, c), 6, Math.max(2, Math.abs(o - c)));
            v = Math.max(30, Math.min(140, c));
          }
        } else if (kind === 1 || kind === 5) {
          g.beginPath(); var vv = 120;
          for (var k2 = 0; k2 <= 50; k2++) { vv += (rnd() - 0.56) * 9; vv = Math.max(24, Math.min(146, vv)); var px = x + k2 * 5.1; k2 ? g.lineTo(px, y + vv) : g.moveTo(px, y + vv); }
          g.strokeStyle = kind === 1 ? "#39b8ff" : "#ffcc4d"; g.lineWidth = 2.5; g.stroke();
          g.lineTo(x + 256, y + 160); g.lineTo(x, y + 160); g.closePath();
          g.fillStyle = kind === 1 ? "rgba(57,184,255,.18)" : "rgba(255,204,77,.15)"; g.fill();
        } else if (kind === 2) {
          g.font = "600 12px " + MONO;
          for (var r = 0; r < 10; r++) {
            var bid = r < 5;
            g.fillStyle = bid ? "rgba(47,220,134,.22)" : "rgba(255,77,94,.22)";
            g.fillRect(x + 8, y + 8 + r * 14.5, 40 + rnd() * 190, 12);
            g.fillStyle = bid ? "#7af0b3" : "#ff97a2";
            g.fillText((101.2 + (5 - r) * 0.05).toFixed(2), x + 12, y + 18 + r * 14.5);
          }
        } else if (kind === 3) {
          for (var a = 0; a < 5; a++) for (var b = 0; b < 4; b++) {
            var ch = (rnd() - 0.45) * 4;
            g.fillStyle = ch > 0 ? "rgba(34,197,94," + (0.35 + Math.min(0.6, ch / 3)) + ")" : "rgba(239,68,68," + (0.35 + Math.min(0.6, -ch / 3)) + ")";
            g.fillRect(x + 4 + a * 50, y + 4 + b * 38, 47, 35);
          }
        } else {
          g.fillStyle = "#ffcc4d"; g.font = "600 13px " + MONO; g.fillText("MARKET WIRE", x + 10, y + 22);
          for (var l = 0; l < 7; l++) { g.fillStyle = "rgba(220,230,255," + (0.5 + rnd() * 0.4) + ")"; g.fillRect(x + 10, y + 36 + l * 16, 80 + rnd() * 150, 6); }
        }
        g.restore();
      }
    });
  }
  function videoWallTex() {
    return ctex(1536, 320, function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, "#081426"); gr.addColorStop(1, "#050a14");
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = "#e9eefb"; g.font = "400 38px " + SERIF; g.fillText("Ninja Composite", 28, 52);
      g.font = "600 30px " + MONO; g.fillStyle = "#3ee08f"; g.fillText("18,422.60  +1.24%", 330, 52);
      var cw = w * 0.6, pts = [], v = 230;
      for (var k = 0; k <= 90; k++) { v += (rnd() - 0.6) * 9; v = Math.max(90, Math.min(285, v)); pts.push([28 + (k / 90) * (cw - 40), v]); }
      g.strokeStyle = "rgba(255,255,255,.08)"; g.lineWidth = 1;
      for (var gy = 80; gy < h; gy += 50) { g.beginPath(); g.moveTo(28, gy); g.lineTo(cw - 12, gy); g.stroke(); }
      g.beginPath(); pts.forEach(function (p, i) { i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); });
      g.lineTo(cw - 12, h - 10); g.lineTo(28, h - 10); g.closePath();
      var ag = g.createLinearGradient(0, 90, 0, h); ag.addColorStop(0, "rgba(62,224,143,.38)"); ag.addColorStop(1, "rgba(62,224,143,0)");
      g.fillStyle = ag; g.fill();
      g.beginPath(); pts.forEach(function (p, i) { i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); });
      g.shadowColor = "#3ee08f"; g.shadowBlur = 14; g.strokeStyle = "#5cf0a6"; g.lineWidth = 4; g.stroke(); g.shadowBlur = 0;
      var syms = ["NJA", "KTN", "SHRK", "DOJO", "ZEN", "KATA", "BLD", "QNT", "MOON", "RIVR", "ORCA", "PEAK", "LOOM", "FERN", "HALO", "VOLT", "MINT", "ARC"];
      var x0 = cw + 10, tw = (w - x0 - 24) / 6, th = (h - 36) / 3;
      g.font = "600 20px " + MONO;
      for (var r = 0; r < 3; r++) for (var c = 0; c < 6; c++) {
        var ch = (rnd() - 0.42) * 5;
        g.fillStyle = ch > 0 ? "rgba(34,197,94," + (0.3 + Math.min(0.65, ch / 3)) + ")" : "rgba(239,68,68," + (0.3 + Math.min(0.65, -ch / 3)) + ")";
        g.fillRect(x0 + c * tw + 3, 18 + r * th + 3, tw - 6, th - 6);
        g.fillStyle = "#fff"; g.fillText(syms[(r * 6 + c) % syms.length], x0 + c * tw + 14, 18 + r * th + 38);
        g.font = "500 17px " + MONO; g.fillText((ch > 0 ? "+" : "") + ch.toFixed(2) + "%", x0 + c * tw + 14, 18 + r * th + 66); g.font = "600 20px " + MONO;
      }
    });
  }
  function tickerTex() {
    var t = ctex(2048, 40, function (g, w, h) {
      g.fillStyle = "#04060a"; g.fillRect(0, 0, w, h);
      g.font = "600 24px " + MONO; g.textBaseline = "middle";
      var syms = ["NJA", "KTN", "SHRK", "DOJO", "ZEN", "KATA", "BLD", "QNT", "MOON", "RIVR", "ORCA", "PEAK", "LOOM", "FERN", "HALO", "VOLT"];
      var x = 10;
      while (x < w - 40) {
        var s = pick(syms), pr = (20 + rnd() * 300).toFixed(2), ch = (rnd() - 0.45) * 3, up = ch >= 0;
        g.fillStyle = "#ffb020"; g.fillText(s, x, h / 2); x += g.measureText(s).width + 12;
        g.fillStyle = "#dfe7f5"; g.fillText(pr, x, h / 2); x += g.measureText(pr).width + 10;
        g.fillStyle = up ? "#36e58c" : "#ff5a6a"; var cs = (up ? "▲" : "▼") + Math.abs(ch).toFixed(2) + "%";
        g.fillText(cs, x, h / 2); x += g.measureText(cs).width + 40;
      }
    }, true);
    t.wrapT = T.ClampToEdgeWrapping;
    return t;
  }
  function clocksTex() {
    return ctex(1024, 220, function (g, w, h) {
      g.fillStyle = "#07090d"; g.fillRect(0, 0, w, h);
      var Z = [["New York", "America/New_York"], ["London", "Europe/London"], ["Casablanca", "Africa/Casablanca"], ["Tokyo", "Asia/Tokyo"]];
      Z.forEach(function (z, i) {
        var t = "--:--";
        try { t = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: z[1] }).format(new Date()); } catch (e) {}
        var x = i * (w / 4) + 18;
        g.fillStyle = "#ff9d2e"; g.font = "600 70px " + MONO; g.shadowColor = "#ff8a00"; g.shadowBlur = 10;
        g.fillText(t, x, 120); g.shadowBlur = 0;
        g.fillStyle = "#c9d2e3"; g.font = "500 26px " + SANS; g.fillText(z[0], x + 4, 176);
      });
    });
  }
  function curveTex() {
    return ctex(1280, 340, function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, "#0b2252"); gr.addColorStop(1, "#06142f");
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = "#f3e3c0"; g.font = "400 40px " + SERIF; g.fillText("The yield curve", 36, 56);
      g.fillStyle = "#9fb4d9"; g.font = "500 20px " + MONO; g.fillText("2Y 3.92%   5Y 4.05%   10Y 4.21%   30Y 4.48%   2s10s +29 bp", 330, 50);
      var ten = [0.25, 0.5, 1, 2, 3, 5, 7, 10, 20, 30], yl = [4.32, 4.18, 4.02, 3.92, 3.95, 4.05, 4.12, 4.21, 4.42, 4.48], old = [4.4, 4.33, 4.2, 4.05, 3.98, 3.97, 4.0, 4.06, 4.25, 4.3];
      var X = function (t) { return 70 + (Math.sqrt(t) / Math.sqrt(30)) * (w - 120); };
      var Y = function (v) { return h - 50 - ((v - 3.7) / 1.0) * (h - 130); };
      g.strokeStyle = "rgba(255,255,255,.08)"; g.lineWidth = 1;
      [3.8, 4.0, 4.2, 4.4, 4.6].forEach(function (v) { g.beginPath(); g.moveTo(60, Y(v)); g.lineTo(w - 40, Y(v)); g.stroke(); g.fillStyle = "#7f93b8"; g.font = "500 16px " + MONO; g.fillText(v.toFixed(1) + "%", 8, Y(v) + 5); });
      g.setLineDash([8, 8]); g.strokeStyle = "rgba(90,210,220,.55)"; g.lineWidth = 3; g.beginPath();
      ten.forEach(function (t, i) { i ? g.lineTo(X(t), Y(old[i])) : g.moveTo(X(t), Y(old[i])); }); g.stroke(); g.setLineDash([]);
      g.shadowColor = "#ffcf57"; g.shadowBlur = 18; g.strokeStyle = "#ffd36b"; g.lineWidth = 6; g.beginPath();
      ten.forEach(function (t, i) { i ? g.lineTo(X(t), Y(yl[i])) : g.moveTo(X(t), Y(yl[i])); }); g.stroke();
      g.fillStyle = "#fff2c9"; ten.forEach(function (t, i) { g.beginPath(); g.arc(X(t), Y(yl[i]), 6, 0, 7); g.fill(); });
      g.shadowBlur = 0;
      var lab = ["3M", "6M", "1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "20Y", "30Y"];
      g.fillStyle = "#b9c8e6"; g.font = "500 17px " + MONO; g.textAlign = "center";
      ten.forEach(function (t, i) { g.fillText(lab[i], X(t), h - 18); });
    });
  }
  function certTex() {
    return ctex(512, 360, function (g, w, h) {
      g.fillStyle = "#f4ead0"; g.fillRect(0, 0, w, h);
      g.strokeStyle = "#1f4a8a"; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28);
      g.lineWidth = 2; g.strokeRect(26, 26, w - 52, h - 52);
      g.strokeStyle = "rgba(31,74,138,.35)"; g.lineWidth = 1;
      for (var k = 0; k < 40; k++) { g.beginPath(); g.ellipse(w / 2, h / 2, 60 + k * 4, 30 + k * 2, 0, 0, 7); g.stroke(); }
      g.fillStyle = "#1f3f73"; g.textAlign = "center"; g.font = "400 58px " + SERIF; g.fillText("Bond", w / 2, 104);
      g.font = "600 18px " + MONO; g.fillText("FINANCE NINJA TREASURY", w / 2, 140);
      g.font = "400 40px " + SERIF; g.fillText("5.25% · due 2035", w / 2, 210);
      g.font = "600 22px " + MONO; g.fillText("1,000", w / 2, 262);
      g.fillStyle = "#c9a23f"; g.beginPath(); g.arc(w - 86, h - 84, 34, 0, 7); g.fill();
      g.strokeStyle = "#8a6a1f"; g.lineWidth = 2; for (var a = 0; a < 24; a++) { g.beginPath(); g.moveTo(w - 86, h - 84); g.lineTo(w - 86 + Math.cos(a / 3.82) * 30, h - 84 + Math.sin(a / 3.82) * 30); g.stroke(); }
    });
  }
  function marbleTex() {
    return ctex(512, 512, function (g, w, h) {
      var n = 8, s = w / n;
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? "#262a31" : "#ece5d6"; g.fillRect(x * s, y * s, s, s); }
      for (var k = 0; k < 60; k++) {
        g.strokeStyle = "rgba(150,140,125," + (0.08 + Math.random() * 0.14) + ")"; g.lineWidth = 1 + Math.random() * 1.5;
        g.beginPath(); var px = Math.random() * w, py = Math.random() * h; g.moveTo(px, py);
        g.bezierCurveTo(px + Math.random() * 120 - 60, py + Math.random() * 120 - 60, px + Math.random() * 160 - 80, py + Math.random() * 160 - 80, px + Math.random() * 200 - 100, py + Math.random() * 200 - 100); g.stroke();
      }
      g.strokeStyle = "rgba(201,164,90,.6)"; g.lineWidth = 2;
      for (var i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); }
    }, true);
  }
  function goldVaultTex() {
    return ctex(256, 256, function (g, w, h) {
      var gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.6);
      gr.addColorStop(0, "#5a3d12"); gr.addColorStop(1, "#120b04");
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (var r = 0; r < 7; r++) for (var c = 0; c < 6 - (r % 2); c++) {
        var x = 26 + c * 38 + (r % 2) * 19, y = 200 - r * 22;
        var bg = g.createLinearGradient(x, y, x, y + 18);
        bg.addColorStop(0, "#fff0a8"); bg.addColorStop(0.5, "#e8b53a"); bg.addColorStop(1, "#9b6a12");
        g.fillStyle = bg; g.beginPath(); g.moveTo(x + 4, y); g.lineTo(x + 30, y); g.lineTo(x + 34, y + 18); g.lineTo(x, y + 18); g.closePath(); g.fill();
      }
    });
  }

  /* ---------------- extension modules ----------------
     tower-fx.js, tower-sky.js, tower-city.js and tower-life.js load before this file and push
     { name, order, replaces: [...], setup(ctx), built(ctx), update(dt, now), render(), resize(w, h),
       progress(info), camera(dt, now), input(e) } objects into window.FNTowerExt.
     A module that throws during setup is switched off, and the parts it meant to replace are built
     here instead, so the tower always stands on its own. */
  var EXT = (window.FNTowerExt || []).slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  var ctx = null, API = {}; // API is published as FNTower.city for the settings panel and tests
  function hook(name) {
    var args = [].slice.call(arguments, 1), out;
    for (var k = 0; k < EXT.length; k++) {
      var m = EXT[k];
      if (m.dead || typeof m[name] !== "function") continue;
      try {
        var r = m[name].apply(m, args);
        // the first answer counts, except that any module saying true (keep animating, handled) wins
        if (r !== undefined && (out === undefined || r === true)) out = r;
      } catch (e) {
        console.error("[tower " + (m.name || k) + "." + name + "]", e);
        m.dead = true;
      }
    }
    return out;
  }
  function replaced(part) { return EXT.some(function (m) { return !m.dead && m.replaces && m.replaces.indexOf(part) > -1; }); }
  function makeCtx() {
    return {
      T: T, renderer: renderer, scene: scene, camera: camera, host: host, canvas: cv, phone: phone, reduced: reduced,
      pref: pref, savePref: savePref, MAT: MAT, sky: sky, sun: sun, hemi: hemi, roomLight: roomLight,
      F3: F3, FLOORS: FLOORS, NF: NF, FH: FH, LOB: LOB, TOPY: TOPY, D: D, HD: HD, Wd: Wd, base: base, EX: EX, EZ: EZ,
      kit: { rnd: rnd, pick: pick, lin: lin, mat: mat, P: P, B: B, C: C, Sp: Sp, Ic: Ic, xf: xf, merge: merge, mesh: mesh,
        ctex: ctex, person: person, signTex: signTex, windowsTex: windowsTex, tickerTex: tickerTex, drawLogo: drawLogo,
        SERIF: SERIF, SANS: SANS, MONO: MONO },
      // materials that glow brighter after dusk: { m, day, night } (emissiveIntensity, or colour scale for basic)
      glow: [],
      progress: function () {
        return { overall: overall, allDone: allDone, frontier: frontier, ninja: ninjaFloor(),
          floors: FLOORS.map(function (f, i) { return { n: f.n, c: f.c, p: f.p, d: f.d, t: f.t, mastered: mastered(i), locked: locked(i) }; }) };
      },
      // hide every room (keeping the lit ceilings) for cheap reflection passes; returns a restore function
      hideRooms: function () {
        var v = [];
        F3.forEach(function (F) { if (F.room) { v.push([F, F.room.g.visible, F.lights.visible]); F.room.g.visible = false; F.lights.visible = true; } });
        return function () { v.forEach(function (a) { a[0].room.g.visible = a[1]; a[0].lights.visible = a[2]; }); };
      },
      rig: rig, goal: goal, focus: focus, overview: overview, interact: interact, kick: kick,
      shadows: function () { renderer.shadowMap.needsUpdate = true; },
      hook: hook, api: API,
    };
  }

  /* ---------------- scene setup ---------------- */
  var SKY = T ? { top: new T.Color("#35569f"), mid: new T.Color("#e9a3a2"), hor: new T.Color("#ffc58e"), sun: new T.Color("#ffe1b0") } : null;
  var sunDir = T ? new T.Vector3(-0.52, 0.21, 0.83).normalize() : null;
  var SKY_VS = "varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }";
  var SKY_FS = [
    "uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform vec3 sunC; uniform vec3 sunDir; uniform float lin;",
    "varying vec3 vDir;",
    "float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }",
    "float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x), mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x), f.y); }",
    "float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=.5; } return v; }",
    "void main(){ vec3 d=normalize(vDir); float h=d.y;",
    " vec3 col = mix(hor, mid, smoothstep(0.0, 0.2, h));",
    " col = mix(col, top, smoothstep(0.14, 0.78, h));",
    " if(h<0.) col = mix(hor, hor*0.62, smoothstep(0., -0.25, h));",
    " float s = max(dot(d, sunDir), 0.);",
    " col += sunC * (pow(s, 900.)*5. + pow(s, 28.)*0.35 + pow(s, 5.)*0.14);",
    " if(h>0.){ vec2 uv = d.xz/(h+0.1)*1.2; float c = fbm(uv*1.3 + vec2(3.,1.)); c = smoothstep(0.5, 0.82, c) * smoothstep(0.0, 0.1, h) * (1.-smoothstep(0.4,0.85,h));",
    "  vec3 cc = mix(vec3(1.0,0.66,0.62), vec3(1.0,0.88,0.74), pow(s,2.)); col = mix(col, cc*(0.8+0.5*pow(s,3.)), c*0.62); }",
    " if(lin>0.5) col = pow(col, vec3(2.2));",
    " gl_FragColor = vec4(col,1.);",
    "}",
  ].join("\n");
  function skyMat(linear) {
    return new T.ShaderMaterial({
      uniforms: { top: { value: SKY.top }, mid: { value: SKY.mid }, hor: { value: SKY.hor }, sunC: { value: SKY.sun }, sunDir: { value: sunDir }, lin: { value: linear ? 1 : 0 } },
      vertexShader: SKY_VS, fragmentShader: SKY_FS, side: T.BackSide, depthWrite: false, fog: false,
    });
  }

  var built = false, failed = false, active = false, raf = 0;
  var sky, sun, hemi, roomLight, cars = [], tickers = [], pops = [], F3 = [], pickBoxes = [];
  var elev = { y: 0, goal: 0, cabin: null, ninja: null, lamps: null, wave: 0, moving: false };
  var crown = { k: 0, left: null, right: null, spire: null, garden: null, fw: null, beacon: null };
  var cv = q("#twc");

  function setup() {
    renderer = new T.WebGLRenderer({ canvas: cv, antialias: !phone || (window.devicePixelRatio || 1) < 2, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(45, 1, 0.3, 5000);
    scene.fog = new T.Fog(SKY.hor.clone().convertSRGBToLinear().lerp(new T.Color(0.9, 0.62, 0.5), 0.15), 380, 1700);

    MAT.vc = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.04 });
    MAT.vcM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.85 });
    MAT.vcG = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0.1 });
    MAT.vcE = new T.MeshBasicMaterial({ vertexColors: true });
    MAT.glass = new T.MeshStandardMaterial({ color: "#a9c3dc", metalness: 0.92, roughness: 0.05, transparent: true, opacity: 0.4, envMapIntensity: 1.5, depthWrite: false });
    MAT.glassIn = new T.MeshStandardMaterial({ color: "#d4e4f2", metalness: 0.5, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false });
    Object.keys(MAT).forEach(function (k) { MAT[k].userData.shared = true; });

    // sky + environment reflections
    sky = new T.Mesh(new T.SphereGeometry(2000, 32, 16), skyMat(false));
    sky.renderOrder = -10; sky.frustumCulled = false;
    scene.add(sky);
    hemi = new T.HemisphereLight(0xc4d2ff, 0x8a6a58, 0.62);
    scene.add(hemi);
    sun = new T.DirectionalLight(0xffd2a0, 2.35);
    roomLight = new T.PointLight(0xffe2bd, 0, 30, 1.6);
    ctx = makeCtx();
    // modules set up the renderer (quality, post effects), the sky, the lighting and the ground
    hook("setup", ctx);
    if (!replaced("env")) buildEnv();
    buildLights();
    if (!replaced("ground")) buildGround();
    if (!replaced("skyline")) buildSkyline();
    buildLobby();
    buildTower();
    buildElevator();
    buildCrown();
    if (!replaced("traffic")) buildTraffic();
    hook("built", ctx);
    renderer.shadowMap.needsUpdate = true;
  }
  function buildEnv() {
    var pm = new T.PMREMGenerator(renderer);
    var es = new T.Scene();
    es.add(new T.Mesh(new T.SphereGeometry(50, 32, 16), skyMat(true)));
    var silM = new T.MeshBasicMaterial({ color: new T.Color(0.05, 0.055, 0.075) });
    var litM = new T.MeshBasicMaterial({ color: new T.Color(0.9, 0.55, 0.3) });
    for (var s = 0; s < 46; s++) {
      var a = (s / 46) * Math.PI * 2, rr = 34 + rnd() * 8, hh = 2 + rnd() * 10;
      var bx = new T.Mesh(new T.BoxGeometry(3 + rnd() * 4, hh, 3), rnd() < 0.15 ? litM : silM);
      bx.position.set(Math.sin(a) * rr, hh / 2 - 1.5, Math.cos(a) * rr); bx.lookAt(0, hh / 2 - 1.5, 0); es.add(bx);
    }
    var eg = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshBasicMaterial({ color: new T.Color(0.12, 0.09, 0.08) }));
    eg.rotation.x = -Math.PI / 2; eg.position.y = -1.5; es.add(eg);
    scene.environment = pm.fromScene(es, 0.02).texture;
    pm.dispose();
  }
  function buildLights() {
    sun.position.copy(sunDir).multiplyScalar(320).add(new T.Vector3(0, 45, 0));
    sun.target.position.set(0, 45, 0);
    scene.add(sun, sun.target);
    sun.castShadow = true;
    var sm = ctx.shadowSize || (phone ? 1024 : 2048);
    sun.shadow.mapSize.set(sm, sm);
    var sc = sun.shadow.camera;
    sc.left = -100; sc.right = 100; sc.top = 135; sc.bottom = -75; sc.near = 60; sc.far = 700;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
    // one warm light for the room being looked at, so the light count never changes
    roomLight.position.set(0, -50, 2.5);
    scene.add(roomLight);
  }

  /* ---------------- street, plaza, trees ---------------- */
  function tree(x, z, s) {
    var p = [C(0.13 * s, 0.2 * s, 2.8 * s, x, 1.4 * s, z, "#5b4330", 7)];
    var greens = ["#4f7d3a", "#5f8f43", "#3f6b33", "#6b9a4a", "#7aa356"];
    for (var k = 0; k < 5; k++) {
      p.push(Ic((1 + rnd() * 0.6) * s, x + (rnd() - 0.5) * 1.6 * s, (3.4 + rnd() * 1.6) * s, z + (rnd() - 0.5) * 1.6 * s, pick(greens), 1, 0.85, 1));
    }
    return p;
  }
  function streetlight(x, z, face) {
    var p = [C(0.08, 0.12, 6.4, x, 3.2, z, "#2c3138", 8), B(1.8, 0.08, 0.08, x, 6.35, z + face * 0.9, "#2c3138", Math.PI / 2)];
    return { p: p, lamp: B(0.5, 0.12, 0.3, x, 6.28, z + face * 1.7, "#fff1cf", Math.PI / 2) };
  }
  function buildGround() {
    var g = new T.Mesh(new T.PlaneGeometry(5000, 5000), new T.MeshStandardMaterial({ color: "#5c5a5a", roughness: 0.95 }));
    g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
    var rt = roadTex(); rt.repeat.set(25, 1);
    var road = new T.Mesh(new T.PlaneGeometry(1600, 16), new T.MeshStandardMaterial({ map: rt, roughness: 0.85 }));
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0.03, 33); road.receiveShadow = true; scene.add(road);
    var pv = pavers("#bdb7ae", "#9d978e", 6); pv.repeat.set(160, 1.2);
    var walkM = new T.MeshStandardMaterial({ map: pv, roughness: 0.9 });
    [[22.5, 5], [43.5, 5]].forEach(function (w) {
      var sw = new T.Mesh(new T.BoxGeometry(1600, 0.25, w[1]), walkM);
      sw.position.set(0, 0.125, w[0]); sw.receiveShadow = true; scene.add(sw);
    });
    var gp = pavers("#cfc6b8", "#b3a999", 4); gp.repeat.set(12, 2);
    var plaza = new T.Mesh(new T.BoxGeometry(84, 0.22, 10.2), new T.MeshStandardMaterial({ map: gp, roughness: 0.55 }));
    plaza.position.set(0, 0.11, 15); plaza.receiveShadow = true; scene.add(plaza);
    var lawn = new T.Mesh(new T.PlaneGeometry(700, 180), new T.MeshStandardMaterial({ color: "#5d7a45", roughness: 1 }));
    lawn.rotation.x = -Math.PI / 2; lawn.position.set(0, 0.02, 136); lawn.receiveShadow = true; scene.add(lawn);

    var p = [], lamps = [];
    // curbs and crosswalks
    p.push(B(1600, 0.27, 0.25, 0, 0.13, 25, "#8f8a83"), B(1600, 0.27, 0.25, 0, 0.13, 41, "#8f8a83"));
    [-44, 44].forEach(function (cx) { for (var z = 25.8; z < 40.4; z += 1.25) p.push(B(3.6, 0.02, 0.62, cx, 0.045, z, "#ecebe5")); });
    // trees along both sidewalks and in the plaza
    var trees = [];
    for (var x = -170; x <= 170; x += 11) if (Math.abs(x) > 17) trees = trees.concat(tree(x + (rnd() - 0.5) * 2, 23.8, 0.9 + rnd() * 0.3));
    for (var x2 = -180; x2 <= 180; x2 += 15) if (Math.abs(x2) > 34) trees = trees.concat(tree(x2, 42.6, 0.9 + rnd() * 0.3));
    [-36, -26, 26, 36].forEach(function (tx) { trees = trees.concat(tree(tx, 14.5, 1.15)); p.push(B(3.4, 0.6, 3.4, tx, 0.5, 14.5, "#8d8579")); });
    for (var k = 0; k < 30; k++) {
      var a = rnd() * Math.PI * 2, r = 60 + rnd() * 120;
      var tz = 60 + rnd() * 140, tx2 = (rnd() - 0.5) * 420;
      if (Math.abs(tx2) < 60 && tz < 110) continue;
      trees = trees.concat(tree(tx2, tz, 1 + rnd() * 0.5));
    }
    scene.add(mesh(trees, MAT.vc, true, true));
    // streetlights
    for (var sx = -156; sx <= 156; sx += 26) {
      var a2 = streetlight(sx + 13, 41.4, -1);
      p = p.concat(a2.p); lamps.push(a2.lamp);
      if (sx === 0) continue; // keep the view of the entrance clear
      var a1 = streetlight(sx, 24.6, 1);
      p = p.concat(a1.p); lamps.push(a1.lamp);
    }
    // bollards and benches in the plaza
    for (var bx = -13; bx <= 13; bx += 2.6) p.push(C(0.16, 0.18, 0.9, bx, 0.67, 19.4, "#3a3f46", 10));
    [-20, 20].forEach(function (bx2) { p.push(B(3, 0.12, 0.7, bx2, 0.7, 18.4, "#8a6a4a"), B(0.2, 0.45, 0.6, bx2 - 1.3, 0.45, 18.4, "#3a3f46"), B(0.2, 0.45, 0.6, bx2 + 1.3, 0.45, 18.4, "#3a3f46")); });
    // pedestrians
    var ppl = [];
    for (var pi = 0; pi < (phone ? 18 : 30); pi++) {
      var px = (rnd() - 0.5) * 120, pz = rnd() < 0.55 ? 21 + rnd() * 3.5 : rnd() < 0.5 ? 42 + rnd() * 3 : 12 + rnd() * 7;
      if (Math.abs(px) < 3 && pz < 20) continue;
      ppl = ppl.concat(person({ x: px, y: pz > 41 || (pz > 20 && pz < 25) ? 0.25 : 0.22, z: pz, ry: rnd() < 0.5 ? Math.PI / 2 : -Math.PI / 2, arms: "down" }));
    }
    p = p.concat(ppl);
    scene.add(mesh(p, MAT.vc, true, true));
    scene.add(mesh(lamps, MAT.vcE, false, false));
  }

  /* ---------------- skyline ---------------- */
  function buildSkyline() {
    var kinds = ["glass", "stone", "dark"];
    var tex = {};
    kinds.forEach(function (k) { tex[k] = windowsTex(k); });
    var buckets = {};
    function add(kind, x, z, w, d, h) {
      var tall = h > 100 ? 2 : 1;
      var key = kind + tall;
      (buckets[key] = buckets[key] || { kind: kind, tall: tall, list: [] }).list.push([x, z, w, d, h]);
    }
    // close neighbours framing the tower
    add("stone", -52, -2, 34, 34, 56); add("glass", 54, -6, 34, 34, 46);
    add("dark", -98, -10, 40, 36, 78); add("glass", 100, 0, 38, 36, 66);
    add("glass", -14, -90, 50, 34, 92); add("stone", -80, -110, 40, 40, 104); add("glass", 84, -120, 44, 40, 112);
    add("stone", 150, -40, 40, 40, 52); add("dark", -160, -40, 44, 40, 60);
    var N = phone ? 130 : 210;
    for (var i = 0; i < N; i++) {
      var a = rnd() * Math.PI * 2, r = 150 + Math.pow(rnd(), 1.2) * 700;
      var x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (z > 10 && z < 230 && Math.abs(x) < 300) continue;
      if (z > 15 && z < 60) continue;
      var h = 26 + Math.pow(rnd(), 2.1) * (r > 450 ? 150 : 92);
      if (z > -70) h = Math.min(h * 0.5, 70);
      add(kinds[Math.floor(rnd() * 3)], x, z, 18 + rnd() * 26, 18 + rnd() * 26, h);
    }
    var geo = new T.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    var tints = { glass: ["#ffffff", "#e4f0ff", "#d6e6f5", "#f2f6ff"], stone: ["#ffffff", "#f3e6d8", "#e8dccb", "#fff2e2"], dark: ["#ffffff", "#e6e9f0", "#d9dce6"] };
    var caps = [];
    Object.keys(buckets).forEach(function (key) {
      var b = buckets[key], t = tex[b.kind];
      var map = t.map.clone(), emi = t.emi.clone();
      map.needsUpdate = emi.needsUpdate = true;
      map.wrapS = map.wrapT = emi.wrapS = emi.wrapT = T.RepeatWrapping;
      map.repeat.set(1, b.tall); emi.repeat.set(1, b.tall);
      var m = new T.MeshStandardMaterial({
        map: map, emissiveMap: emi, emissive: new T.Color("#ffc983"), emissiveIntensity: 0.7,
        roughness: b.kind === "glass" ? 0.22 : 0.85, metalness: b.kind === "glass" ? 0.55 : 0.05, envMapIntensity: 1,
      });
      var im = new T.InstancedMesh(geo, m, b.list.length);
      var col = new T.Color();
      b.list.forEach(function (o, i) {
        im.setMatrixAt(i, mat(o[0], 0, o[1], 0, 0, 0, o[2], o[4], o[3]));
        col.set(pick(tints[b.kind])); im.setColorAt(i, col);
        if (rnd() < 0.45) caps.push(B(o[2] * 0.6, o[4] * 0.08, o[3] * 0.6, o[0], o[4] + o[4] * 0.04, o[1], b.kind === "stone" ? "#b9a58a" : "#3b4350"));
        if (rnd() < 0.12) caps.push(C(0.25, 0.6, o[4] * 0.25, o[0], o[4] * 1.2, o[1], "#59616b", 6));
        if (rnd() < 0.15 && o[4] < 90) { caps.push(C(1.6, 1.6, 3.2, o[0] + o[2] * 0.2, o[4] + 4.2, o[1], "#6b4e36", 10), C(1.7, 0.1, 1.2, o[0] + o[2] * 0.2, o[4] + 6.4, o[1], "#4a3626", 10)); for (var l = 0; l < 4; l++) caps.push(C(0.1, 0.1, 2.6, o[0] + o[2] * 0.2 + Math.cos(l * 1.57) * 1.2, o[4] + 1.3, o[1] + Math.sin(l * 1.57) * 1.2, "#3a3a3a", 4)); }
      });
      im.castShadow = true; im.receiveShadow = true;
      scene.add(im);
    });
    scene.add(mesh(caps, MAT.vc, true, true));
  }

  /* ---------------- people ---------------- */
  var SKIN = ["#f2c8a8", "#e3b08a", "#c98f66", "#a86d48", "#7a4a2e", "#f6d5bd"];
  var HAIR = ["#1c1512", "#3a2a1f", "#5e4128", "#b8925f", "#2b2b2b", "#8d8d8d", "#7a3b22"];
  var SHIRT = ["#ffffff", "#d6e6ff", "#ffe0e6", "#e8f0d8", "#f4f1ea", "#cfd8e3"];
  var SUIT = ["#1f2738", "#2b3447", "#3c3f46", "#4a3b33", "#22303a", "#5a6270", "#6b2d3a"];
  var TIE = ["#7a1f2b", "#1f4e8a", "#2f5d3a", "#c9a24f", "#5b2a86"];
  function limb(p, sx, sy, rx, rz, col, sk, len) {
    var L = len || 0.56;
    var m = mat(sx, sy, 0, rx, 0, rz);
    var g = new T.BoxGeometry(0.1, L, 0.11); g.translate(0, -L / 2, 0);
    p.push(P(g, col, m));
    var h = new T.SphereGeometry(0.055, 8, 6); h.translate(0, -L - 0.04, 0);
    p.push(P(h, sk, m));
  }
  function person(o) {
    var p = [], sk = pick(SKIN), hr = pick(HAIR), sh = pick(SHIRT), su = pick(SUIT), pa = pick(SUIT);
    var suit = o.suit !== false && rnd() < 0.7;
    var top = o.top || (suit ? su : sh);
    if (o.pants) pa = o.pants;
    var ty;
    if (o.seated) {
      p.push(B(0.36, 0.16, 0.46, 0, 0.52, 0.1, pa));
      p.push(B(0.14, 0.46, 0.14, -0.1, 0.27, 0.3, pa), B(0.14, 0.46, 0.14, 0.1, 0.27, 0.3, pa));
      p.push(B(0.14, 0.07, 0.25, -0.1, 0.035, 0.36, "#1a1a1a"), B(0.14, 0.07, 0.25, 0.1, 0.035, 0.36, "#1a1a1a"));
      ty = 0.58;
    } else {
      p.push(B(0.15, 0.84, 0.17, -0.1, 0.42, 0, pa), B(0.15, 0.84, 0.17, 0.1, 0.42, 0, pa));
      p.push(B(0.14, 0.07, 0.26, -0.1, 0.035, 0.04, "#1a1a1a"), B(0.14, 0.07, 0.26, 0.1, 0.035, 0.04, "#1a1a1a"));
      ty = 0.86;
    }
    p.push(P(new T.CylinderGeometry(0.21, 0.17, 0.58, 10), top, mat(0, ty + 0.3, 0, 0, 0, 0, 1, 1, 0.62)));
    if (suit && !o.top) { p.push(B(0.12, 0.3, 0.02, 0, ty + 0.42, 0.104, sh)); p.push(B(0.045, 0.25, 0.02, 0, ty + 0.4, 0.118, pick(TIE))); }
    p.push(C(0.05, 0.055, 0.1, 0, ty + 0.63, 0, sk, 8));
    p.push(Sp(0.115, 0, ty + 0.78, 0, sk, 1, 1.12, 1));
    p.push(Sp(0.122, 0, ty + 0.83, -0.018, hr, 1, 0.78, 1.02));
    if (o.cap) p.push(C(0.13, 0.13, 0.08, 0, ty + 0.9, 0, o.cap, 12), B(0.2, 0.02, 0.12, 0, ty + 0.86, 0.12, o.cap));
    var sy = ty + 0.54, arms = o.arms || "down";
    if (arms === "type") { limb(p, -0.25, sy, -1.15, 0.12, top, sk); limb(p, 0.25, sy, -1.15, -0.12, top, sk); }
    else if (arms === "phone") { limb(p, -0.25, sy, -1.1, 0.15, top, sk); limb(p, 0.24, sy, -2.75, 0.55, top, sk, 0.5); p.push(B(0.05, 0.14, 0.03, 0.16, ty + 0.8, 0.08, "#111")); }
    else if (arms === "point") { limb(p, -0.25, sy, 0, 0.08, top, sk); limb(p, 0.25, sy, -2.1, -0.15, top, sk); }
    else if (arms === "hold") { limb(p, -0.25, sy, -0.8, 0.2, top, sk); limb(p, 0.25, sy, -0.8, -0.2, top, sk); p.push(B(0.36, 0.26, 0.04, 0, ty + 0.32, 0.36, o.holdC || "#f2ead6")); }
    else { limb(p, -0.25, sy, 0.05, 0.08, top, sk); limb(p, 0.25, sy, -0.05, -0.08, top, sk); }
    return xf(p, mat(o.x || 0, o.y || 0, o.z || 0, 0, o.ry || 0, 0));
  }
  function chair(x, z, ry, c) {
    var col = c || "#20232a";
    return xf([
      B(0.5, 0.08, 0.48, 0, 0.46, 0.02, col), B(0.48, 0.62, 0.07, 0, 0.82, -0.22, col),
      C(0.03, 0.03, 0.38, 0, 0.26, 0, "#5a5f66", 6), B(0.56, 0.04, 0.06, 0, 0.05, 0, "#33373d"), B(0.06, 0.04, 0.56, 0, 0.05, 0, "#33373d"),
    ], mat(x, 0, z, 0, ry, 0));
  }
  function plant(x, z, s) {
    var p = [C(0.32 * s, 0.25 * s, 0.6 * s, x, 0.3 * s, z, "#e7e1d6", 12)];
    for (var k = 0; k < 4; k++) p.push(Ic(0.42 * s, x + (rnd() - 0.5) * 0.4 * s, (0.95 + rnd() * 0.6) * s, z + (rnd() - 0.5) * 0.4 * s, pick(["#3f7a3a", "#4e8c45", "#2f6a34"]), 1, 1.2, 1));
    return p;
  }
  function ninjaModel() {
    var g = new T.Group();
    var K = "#16171c", K2 = "#24262e", SK = "#e9b892", RED = "#e23b3b";
    var p = [
      B(0.16, 0.8, 0.18, -0.1, 0.42, 0, K2), B(0.16, 0.8, 0.18, 0.1, 0.42, 0, K2),
      B(0.15, 0.08, 0.26, -0.1, 0.04, 0.04, K), B(0.15, 0.08, 0.26, 0.1, 0.04, 0.04, K),
      P(new T.CylinderGeometry(0.22, 0.18, 0.6, 12), K, mat(0, 1.13, 0, 0, 0, 0, 1, 1, 0.66)),
      P(new T.CylinderGeometry(0.205, 0.2, 0.09, 12), RED, mat(0, 0.88, 0, 0, 0, 0, 1, 1, 0.68)),
      B(0.09, 0.12, 0.06, 0.09, 0.84, 0.14, RED),
      Sp(0.16, 0, 1.6, 0, K, 1, 1.08, 1, 14),
      B(0.22, 0.07, 0.05, 0, 1.62, 0.135, SK),
      B(0.04, 0.035, 0.02, -0.05, 1.622, 0.16, "#111"), B(0.04, 0.035, 0.02, 0.05, 1.622, 0.16, "#111"),
      C(0.168, 0.168, 0.06, 0, 1.7, 0, RED, 16),
      B(0.05, 0.34, 0.02, -0.05, 1.56, -0.18, RED, 0, 0.3, 0.25), B(0.05, 0.3, 0.02, 0.04, 1.56, -0.19, RED, 0, 0.35, -0.2),
      B(0.05, 1.0, 0.03, 0.02, 1.2, -0.17, "#30333a", 0, 0, 0.62), B(0.14, 0.02, 0.14, -0.21, 1.58, -0.17, "#c9a24f", 0, 0, 0.62),
    ];
    limb(p, -0.27, 1.38, 0, 0.12, K, K);
    g.add(mesh(p, MAT.vc, false, false));
    var arm = new T.Group(); arm.position.set(0.27, 1.38, 0);
    var ap = []; limb(ap, 0, 0, 0, 0, K, K);
    arm.add(mesh(ap, MAT.vc, false, false));
    g.add(arm);
    g.userData.arm = arm;
    g.scale.setScalar(1.3);
    return g;
  }

  /* ---------------- lobby ---------------- */
  function buildLobby() {
    var LW = 30, LD = 20, p = [], gl = [], em = [], hw = LW / 2;
    var stone = "#d9cfc0", gran = "#2b2d31", steel = "#353c47";
    p.push(B(LW + 1, 0.3, LD, 0, 0.15, 0, "#ede6da"));
    p.push(B(0.8, LOB, LD, -hw, LOB / 2, 0, stone), B(0.8, LOB, LD, hw, LOB / 2, 0, stone), B(LW, LOB, 0.8, 0, LOB / 2, -LD / 2, stone));
    p.push(B(LW + 1.6, 1.2, LD + 0.4, 0, 0.6, 0, gran));
    [-hw, -6.5, 6.5, hw].forEach(function (x) { p.push(B(1.5, LOB, 1.5, x, LOB / 2, LD / 2, stone), B(1.7, 1.2, 1.7, x, 0.6, LD / 2, gran)); });
    p.push(B(LW + 1.6, 1.4, 1.6, 0, LOB - 0.7, LD / 2, stone));
    for (var x = -hw + 2; x < hw - 1; x += 2.3) if (Math.abs(Math.abs(x) - 6.5) > 0.9) p.push(B(0.12, LOB - 1.4, 0.3, x, (LOB - 1.4) / 2, LD / 2 + 0.05, steel));
    p.push(B(LW, 0.14, 0.3, 0, 4.6, LD / 2 + 0.05, steel));
    gl.push(B(LW - 1, LOB - 1.4, 0.06, 0, (LOB - 1.4) / 2, LD / 2));
    // revolving door
    gl.push(P(new T.CylinderGeometry(1.5, 1.5, 3.2, 28, 1, true, Math.PI * 0.15, Math.PI * 0.7), null, mat(0, 1.6, LD / 2 + 0.1)));
    gl.push(P(new T.CylinderGeometry(1.5, 1.5, 3.2, 28, 1, true, Math.PI * 1.15, Math.PI * 0.7), null, mat(0, 1.6, LD / 2 + 0.1)));
    p.push(C(1.6, 1.6, 0.25, 0, 3.3, LD / 2 + 0.1, "#b08d4a", 28), C(0.08, 0.08, 3.2, 0, 1.6, LD / 2 + 0.1, "#b08d4a", 8));
    for (var w = 0; w < 4; w++) p.push(B(2.9, 3, 0.05, 0, 1.6, LD / 2 + 0.1, "#9fb6c9", w * Math.PI / 4 + 0.3));
    // canopy
    p.push(B(17, 0.5, 5.4, 0, 5.4, LD / 2 + 2.7, "#20252c"));
    for (var cx = -7; cx <= 7; cx += 2) em.push(B(0.6, 0.05, 0.6, cx, 5.13, LD / 2 + 3.2, "#fff2d6"));
    p.push(C(0.12, 0.12, 5.2, -8.2, 2.7, LD / 2 + 5.1, "#20252c", 8), C(0.12, 0.12, 5.2, 8.2, 2.7, LD / 2 + 5.1, "#20252c", 8));
    // interior: reception, logo wall, columns, chandelier, people
    p.push(P(new T.CylinderGeometry(3, 3, 1.1, 32, 1, false, Math.PI * 0.6, Math.PI * 0.8), "#f1ece4", mat(0, 0.85, -2)));
    p.push(P(new T.CylinderGeometry(3.06, 3.06, 0.08, 32, 1, false, Math.PI * 0.6, Math.PI * 0.8), "#c9a24f", mat(0, 1.42, -2)));
    [-9, 9].forEach(function (x2) { p.push(C(0.55, 0.55, LOB - 0.6, x2, LOB / 2, -3, "#efe9df", 20), C(0.7, 0.7, 0.3, x2, 0.45, -3, "#c9a24f", 20), C(0.7, 0.7, 0.3, x2, LOB - 0.6, -3, "#c9a24f", 20)); });
    p.push(B(12, 6, 0.3, 0, 4.6, -LD / 2 + 0.6, "#1b1f26"));
    for (var k = 0; k < 14; k++) em.push(Sp(0.22, Math.cos(k) * (0.6 + (k % 3) * 0.5), 7.4 - (k % 4) * 0.35, 2 + Math.sin(k) * (0.6 + (k % 3) * 0.5), "#fff0cf", 1, 1, 1, 8));
    p.push(C(0.02, 0.02, 1.8, 0, 8.6, 2, "#c9a24f", 4));
    p = p.concat(plant(-12.5, 7.5, 1.6), plant(12.5, 7.5, 1.6), plant(-12.5, -7.5, 1.6), plant(12.5, -7.5, 1.6));
    [[-1, -0.2, 3.1, "down"], [1.2, -0.2, 3.3, "down"], [-5, 0, 4, "hold"], [4.5, 0, 6, "phone"], [-3, 0, -4.4, "down", "#1f2a44"], [2.6, 0, -4.4, "down", "#1f2a44"]].forEach(function (a) {
      p = p.concat(person({ x: a[0], y: 0.3, z: a[2], ry: a[1] + Math.PI, arms: a[3], top: a[4] }));
    });
    var lob = mesh(p, MAT.vc, true, true);
    scene.add(lob);
    scene.add(mesh(em, MAT.vcE, false, false));
    var glass = new T.Mesh(merge(gl.map(function (o) { o.c = "#ffffff"; return o; })), MAT.glass);
    scene.add(glass);
    // signs
    var sgn = new T.Mesh(new T.PlaneGeometry(16.4, 1.2), new T.MeshBasicMaterial({ map: signTex(2048, 150) }));
    sgn.position.set(0, 5.4, LD / 2 + 5.42); scene.add(sgn);
    var wall = new T.Mesh(new T.PlaneGeometry(11.6, 5.6), new T.MeshBasicMaterial({ map: signTex(1024, 494, true) }));
    wall.position.set(0, 4.6, -LD / 2 + 0.77); scene.add(wall);
    // brighter after dusk, so the signs bloom at night
    ctx.glow.push({ m: sgn.material, day: 1, night: 2 }, { m: wall.material, day: 1, night: 1.3 }, { m: MAT.vcE, day: 1, night: 1.6 });
    pickBoxes.push({ i: -1, box: new T.Box3(new T.Vector3(-hw, 0, -LD / 2), new T.Vector3(hw, LOB, LD / 2 + 5)) });
  }

  /* ---------------- tower shell ---------------- */
  function buildTower() {
    var slabs = [], steel = [], glass = [], ledge = [];
    for (var i = 0; i <= NF; i++) {
      var w = Math.max(Wd(i), Wd(i - 1)), y = base(i);
      slabs.push(B(i === 0 ? 30 : w, 0.45, i === 0 ? 20 : D, 0, y - 0.225, 0, "#cfd0d2"));
      if (i < NF && i > 0 && Wd(i) < Wd(i - 1)) {
        var ww = Wd(i - 1), dw = (ww - Wd(i)) / 2;
        [-1, 1].forEach(function (s) {
          ledge.push(B(0.06, 1.1, D, s * (ww / 2 - 0.05), y + 0.55, 0, "#b9cfe0"));
          for (var z = -7; z <= 7; z += 3.5) ledge = ledge.concat(plant(s * (Wd(i) / 2 + dw / 2), z, 1.1));
        });
      }
    }
    // curtain wall per tier
    [[0, 10], [10, 20], [20, NF]].forEach(function (tr) {
      var w = Wd(tr[0]), hw = w / 2, y0 = base(tr[0]) - 0.45, y1 = base(tr[1]) - 0.45, h = y1 - y0, yc = (y0 + y1) / 2;
      glass.push(B(0.06, h, D, -hw - 0.05, yc, 0), B(0.06, h, D, hw + 0.05, yc, 0), B(w, h, 0.06, 0, yc, -HD - 0.05));
      [[-hw, -HD], [hw, -HD], [-hw, HD], [hw, HD]].forEach(function (c) { steel.push(B(0.8, h, 0.8, c[0], yc, c[1], "#2f3640")); });
      for (var z = -HD + 2.25; z < HD - 0.5; z += 2.25) { steel.push(B(0.16, h, 0.45, -hw - 0.2, yc, z, "#3a4250"), B(0.16, h, 0.45, hw + 0.2, yc, z, "#3a4250")); }
      for (var x = -hw + 2.5; x < hw - 0.5; x += 2.5) steel.push(B(0.45, h, 0.16, x, yc, -HD - 0.2, "#3a4250"));
      for (var f = tr[0]; f <= tr[1]; f++) {
        var sy = base(f) - 0.225;
        steel.push(B(0.12, 0.55, D + 0.2, -hw - 0.12, sy, 0, "#2a3039"), B(0.12, 0.55, D + 0.2, hw + 0.12, sy, 0, "#2a3039"), B(w + 0.2, 0.55, 0.12, 0, sy, -HD - 0.12, "#2a3039"));
      }
    });
    scene.add(mesh(slabs, MAT.vc, true, true));
    scene.add(mesh(steel, MAT.vcM, true, true));
    scene.add(mesh(ledge, MAT.vc, true, true));
    var gm = new T.Mesh(merge(glass.map(function (o) { o.c = "#ffffff"; return o; })), MAT.glass);
    gm.renderOrder = 2;
    scene.add(gm);

    // per floor: shell (carpet + back wall), front band, ceiling lights
    var panelGeo = function (w) {
      var pp = [];
      for (var z = -6; z <= 6; z += 4) pp.push(B(w - 3, 0.05, 0.32, 0, CEIL - 0.03, z, "#ffffff"));
      return merge(pp);
    };
    FLOORS.forEach(function (f, i) {
      var w = Wd(i), y = base(i);
      var carpet = new T.Color(f.c).lerp(new T.Color("#d8d2c8"), 0.55).getStyle();
      var wallc = new T.Color(f.c).lerp(new T.Color("#f4f0ea"), 0.2).getStyle();
      var sideC = new T.Color(f.c).lerp(new T.Color("#f4f0ea"), 0.55).getStyle();
      var shM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, emissive: new T.Color(f.c), emissiveIntensity: 0 });
      var sh = tintable(mesh([
        B(w - 0.2, 0.03, D - 0.2, 0, 0.015, 0, carpet),
        B(w - 0.4, CEIL, 0.2, 0, CEIL / 2, -HD + 0.12, wallc),
        B(0.2, CEIL, 3, -w / 2 + 0.2, CEIL / 2, -HD + 1.6, sideC), B(0.2, CEIL, 3, w / 2 - 0.2, CEIL / 2, -HD + 1.6, sideC),
      ], shM, false, true));
      sh.position.y = y; scene.add(sh);
      var lm = new T.MeshBasicMaterial({ color: new T.Color(0.6, 0.6, 0.62) });
      var lights = new T.Mesh(panelGeo(w), lm); lights.position.y = y; scene.add(lights);
      var bt = bandTex(i); bt.repeat.set(1, 1);
      var bm = new T.MeshStandardMaterial({ map: bt, color: "#9ca3ab", emissive: new T.Color(f.c), emissiveMap: bt, emissiveIntensity: 0, roughness: 0.4, metalness: 0.2 });
      var band = new T.Mesh(new T.BoxGeometry(Math.max(w, Wd(i - 1)) + 0.02, 0.46, 0.14), bm);
      band.position.set(0, y - 0.225, (i === 0 ? 10 : HD) + 0.02);
      scene.add(band);
      var F = { f: f, shell: sh, shM: shM, lights: lights, lm: lm, band: band, bm: bm, room: null, building: false, hover: 0, shown: -1 };
      F3.push(F);
      pickBoxes.push({ i: i, box: new T.Box3(new T.Vector3(-w / 2, y - 0.45, -HD), new T.Vector3(w / 2, y + FH - 0.45, HD + 0.3)) });
    });
    // crown parapet sign
    var ps = new T.Mesh(new T.PlaneGeometry(19, 2.4), new T.MeshBasicMaterial({ map: signTex(2048, 260) }));
    ps.position.set(0, TOPY + 1.3, HD + 0.32); scene.add(ps);
    ctx.glow.push({ m: ps.material, day: 1, night: 2.4 });
    scene.add(mesh([B(20.4, 2.8, 0.5, 0, TOPY + 1.3, HD + 0.05, "#2f3640")], MAT.vcM, true, true));
  }

  /* ---------------- elevator ---------------- */
  function buildElevator() {
    var H = TOPY + 7, steel = [], gl = [];
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { steel.push(B(0.26, H, 0.26, EX + c[0] * ES / 2, H / 2, EZ + c[1] * ES / 2, "#6b7583")); });
    for (var i = -1; i <= NF; i++) {
      var y = i < 0 ? 0.3 : base(i);
      steel.push(B(ES + 0.3, 0.14, 0.14, EX, y - 0.1, EZ + ES / 2, "#7d8794"), B(ES + 0.3, 0.14, 0.14, EX, y - 0.1, EZ - ES / 2, "#7d8794"), B(0.14, 0.14, ES, EX + ES / 2, y - 0.1, EZ, "#7d8794"));
      if (i >= 0) {
        var w = Wd(i), L = EX - ES / 2 - w / 2;
        steel.push(B(L + 0.2, 0.45, 2.8, w / 2 + L / 2, y - 0.225, EZ, "#c4c6c9"));
        gl.push(B(L, 1.05, 0.05, w / 2 + L / 2, y + 0.52, EZ + 1.4), B(L, 1.05, 0.05, w / 2 + L / 2, y + 0.52, EZ - 1.4));
      }
    }
    steel.push(B(ES + 0.6, 0.6, ES + 0.6, EX, H, EZ, "#2f3640"));
    gl.push(B(0.05, H, ES, EX + ES / 2, H / 2, EZ), B(ES, H, 0.05, EX, H / 2, EZ + ES / 2), B(ES, H, 0.05, EX, H / 2, EZ - ES / 2));
    scene.add(mesh(steel, MAT.vcM, true, true));
    var gm = new T.Mesh(merge(gl.map(function (o) { o.c = "#ffffff"; return o; })), MAT.glassIn); gm.renderOrder = 3; scene.add(gm);
    // floor lamps
    var lg = new T.SphereGeometry(0.17, 10, 8);
    elev.lamps = new T.InstancedMesh(lg, new T.MeshBasicMaterial({ color: "#ffffff" }), NF);
    for (var j = 0; j < NF; j++) { elev.lamps.setMatrixAt(j, mat(EX - ES / 2 - 0.25, base(j) + 2.9, EZ + 1.65)); elev.lamps.setColorAt(j, new T.Color(0.5, 0.5, 0.5)); }
    scene.add(elev.lamps);
    // cabin
    var cab = new T.Group();
    var cp = [B(2.9, 0.18, 2.9, 0, 0.09, 0, "#22262d"), B(2.9, 0.2, 2.9, 0, 3.2, 0, "#22262d")];
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { cp.push(B(0.1, 3.1, 0.1, c[0] * 1.4, 1.62, c[1] * 1.4, "#d9b45a")); });
    cp.push(B(2.6, 0.04, 0.05, 0, 1.0, 1.42, "#d9b45a"), B(2.6, 0.04, 0.05, 0, 1.0, -1.42, "#d9b45a"));
    cab.add(mesh(cp, MAT.vcM, false, false));
    cab.add(mesh([B(2.2, 0.04, 2.2, 0, 3.08, 0, "#fff3d8")], MAT.vcE, false, false));
    var cg = new T.Mesh(merge([B(2.8, 3, 0.04, 0, 1.6, 1.41), B(2.8, 3, 0.04, 0, 1.6, -1.41), B(0.04, 3, 2.8, 1.41, 1.6, 0)].map(function (o) { o.c = "#fff"; return o; })), MAT.glassIn);
    cab.add(cg);
    var nin = ninjaModel(); nin.position.set(0, 0.18, 0.3); cab.add(nin);
    cab.position.set(EX, 0.3, EZ);
    scene.add(cab);
    elev.cabin = cab; elev.ninja = nin;
    pickBoxes.push({ i: "elev", box: new T.Box3(new T.Vector3(EX - ES / 2, 0, EZ - ES / 2), new T.Vector3(EX + ES / 2, H, EZ + ES / 2)) });
  }

  /* ---------------- crown and rooftop ---------------- */
  function buildCrown() {
    var g = new T.Group(); g.position.y = TOPY; scene.add(g);
    // garden revealed at 100 %
    var gp = [B(19.4, 0.3, 17.4, 0, 0.15, 0, "#5e8f45"), B(6, 0.32, 6, 0, 0.16, 0, "#d9d2c4")];
    [[-6, -6], [6, -6], [-6, 5], [6, 5], [-3.5, 7], [3.5, 7]].forEach(function (t) { gp = gp.concat(tree(t[0], t[1], 0.7)); });
    gp.push(C(0.6, 0.8, 1.2, 0, 0.9, 0, "#efe9df", 16));
    var garden = mesh(gp, MAT.vc, true, true); g.add(garden);
    var star = new T.Shape();
    for (var k = 0; k < 8; k++) { var r = k % 2 ? 0.55 : 1.8, a = (k / 8) * Math.PI * 2; k ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    var trophy = new T.Mesh(new T.ExtrudeGeometry(star, { depth: 0.35, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }), new T.MeshStandardMaterial({ color: "#f2c14e", metalness: 1, roughness: 0.18, emissive: "#6b4a00", emissiveIntensity: 0.4 }));
    trophy.position.set(0, 6.6, 0); trophy.castShadow = true; g.add(trophy);
    var bulbs = [];
    for (var b = 0; b < 40; b++) { var t = b / 40; bulbs.push(Sp(0.12, -7 + t * 14, 3.2 - Math.sin(t * Math.PI * 4) * 0.4, -8, "#ffd98a", 1, 1, 1, 6), Sp(0.12, -7 + t * 14, 3.2 - Math.sin(t * Math.PI * 4) * 0.4, 8, "#ffd98a", 1, 1, 1, 6)); }
    var bl = mesh(bulbs, MAT.vcE, false, false); g.add(bl);
    crown.garden = garden; crown.trophy = trophy; crown.bulbs = bl;
    // two art deco halves, hinged at their outer base edge (x = s*10) so they bloom open
    function half(s) {
      var p = [], e = [], o = -s * 10;
      var steps = [[10, 6, 18, 3], [7.6, 5, 15, 8.5], [5.2, 5, 11, 13.5], [2.8, 5, 6.4, 18.5]];
      steps.forEach(function (st, k) {
        p.push(B(st[0], st[1], st[2], o + s * st[0] / 2, st[3], 0, k % 2 ? "#c49a52" : "#b78a45"));
        for (var x = 0.7; x < st[0] - 0.3; x += 1.2) {
          e.push(B(0.16, st[1] * 0.7, 0.04, o + s * x, st[3], st[2] / 2 + 0.02, "#ffe2a8"));
          e.push(B(0.16, st[1] * 0.7, 0.04, o + s * x, st[3], -st[2] / 2 - 0.02, "#ffe2a8"));
        }
        e.push(B(0.04, st[1] * 0.7, st[2] * 0.8, o + s * (st[0] + 0.02), st[3], 0, "#ffe2a8"));
        // inner face: cream panel with gold light strips, seen once the crown opens
        p.push(B(0.06, st[1] - 0.24, st[2] - 0.5, o - s * 0.02, st[3], 0, "#f3e3c0"));
        for (var z = -st[2] / 2 + 1; z <= st[2] / 2 - 0.9; z += 1.5) e.push(B(0.05, st[1] * 0.72, 0.14, o - s * 0.06, st[3], z, "#ffd27a"));
      });
      var h = new T.Group();
      h.add(mesh(p, MAT.vcM, true, true));
      h.add(mesh(e, MAT.vcE, false, false));
      h.position.x = s * 10;
      return h;
    }
    crown.left = half(-1); crown.right = half(1);
    g.add(crown.left, crown.right);
    var sp = new T.Group();
    sp.add(mesh([C(0.12, 0.5, 18, 0, 30, 0, "#d1b06a", 10), C(0.9, 0.9, 0.6, 0, 21.3, 0, "#2f3640", 16)], MAT.vcM, true, true));
    var bm = new T.MeshBasicMaterial({ color: "#ff3b3b" });
    crown.beacon = new T.Mesh(new T.SphereGeometry(0.35, 12, 8), bm); crown.beacon.position.y = 39.2; sp.add(crown.beacon);
    g.add(sp); crown.spire = sp;
    // fireworks
    var N = 600, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    var geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("color", new T.BufferAttribute(col, 3));
    var spark = ctex(64, 64, function (x) { var g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,.75)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
    var pts = new T.Points(geo, new T.PointsMaterial({ map: spark, size: 1.5, vertexColors: true, transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false }));
    pts.frustumCulled = false; pts.visible = false; g.add(pts);
    crown.fw = { pts: pts, vel: new Float32Array(N * 3), life: new Float32Array(N), n: N, t: 0 };
    crown.g = g;
    setCrown(0);
    pickBoxes.push({ i: NF, box: new T.Box3(new T.Vector3(-10, TOPY, -HD), new T.Vector3(10, TOPY + 40, HD + 0.5)) });
  }
  function setCrown(k) {
    crown.left.rotation.z = 1.05 * k;
    crown.right.rotation.z = -1.05 * k;
    crown.spire.position.y = -19.6 * k; // the spire lowers onto the garden pedestal
    crown.garden.visible = crown.bulbs.visible = crown.trophy.visible = k > 0.02;
  }
  function fireworks(dt) {
    var f = crown.fw, pos = f.pts.geometry.attributes.position.array, col = f.pts.geometry.attributes.color.array;
    f.t -= dt;
    if (f.t <= 0) {
      f.t = 0.6 + Math.random() * 0.9;
      var cx = (Math.random() - 0.5) * 40, cy = 30 + Math.random() * 22, cz = (Math.random() - 0.5) * 20;
      var c = new T.Color().setHSL(Math.random(), 0.9, 0.6), start = Math.floor(Math.random() * (f.n - 120));
      for (var i = start; i < start + 120; i++) {
        var u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = 9 + Math.random() * 5, rr = Math.sqrt(1 - u * u);
        pos[i * 3] = cx; pos[i * 3 + 1] = cy; pos[i * 3 + 2] = cz;
        f.vel[i * 3] = rr * Math.cos(a) * s; f.vel[i * 3 + 1] = u * s; f.vel[i * 3 + 2] = rr * Math.sin(a) * s; f.life[i] = 1.6;
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
    }
    for (var j = 0; j < f.n; j++) {
      if (f.life[j] <= 0) { col[j * 3] = col[j * 3 + 1] = col[j * 3 + 2] = 0; continue; }
      f.life[j] -= dt;
      f.vel[j * 3 + 1] -= 6 * dt;
      f.vel[j * 3] *= 0.985; f.vel[j * 3 + 1] *= 0.985; f.vel[j * 3 + 2] *= 0.985;
      pos[j * 3] += f.vel[j * 3] * dt; pos[j * 3 + 1] += f.vel[j * 3 + 1] * dt; pos[j * 3 + 2] += f.vel[j * 3 + 2] * dt;
      var fade = Math.max(0, f.life[j] / 1.6);
      col[j * 3] *= 0.5 + fade * 0.5; col[j * 3 + 1] *= 0.5 + fade * 0.5; col[j * 3 + 2] *= 0.5 + fade * 0.5;
    }
    f.pts.geometry.attributes.position.needsUpdate = true;
    f.pts.geometry.attributes.color.needsUpdate = true;
  }

  /* ---------------- traffic ---------------- */
  function carParts(type, color) {
    var p = [], L = type === "bus" ? 11.5 : type === "suv" ? 4.9 : 4.7, Wc = type === "bus" ? 2.5 : 1.86;
    var body = color;
    if (type === "bus") {
      p.push(B(L, 2.6, Wc, 0, 1.65, 0, "#f2f2ee"), B(L + 0.02, 0.5, Wc + 0.02, 0, 0.75, 0, "#1f5fbf"), B(L - 1.2, 0.9, Wc + 0.03, -0.3, 2.15, 0, "#1d2733"), B(0.05, 1.2, Wc - 0.3, L / 2, 2.0, 0, "#1d2733"));
    } else {
      var ch = type === "suv" ? 0.9 : 0.62;
      p.push(B(L, ch, Wc, 0, 0.35 + ch / 2, 0, body));
      p.push(B(L * 0.52, type === "suv" ? 0.7 : 0.58, Wc - 0.12, -0.25, 0.35 + ch + 0.3, 0, "#1b232e"));
      p.push(B(L * 0.5, 0.07, Wc - 0.2, -0.25, 0.35 + ch + (type === "suv" ? 0.68 : 0.6), 0, body));
      if (type === "cab") {
        p.push(B(0.85, 0.28, 0.24, -0.25, 1.72, 0, "#f6f3e8"), B(L * 0.55, 0.12, Wc + 0.02, -0.1, 0.82, 0, "#202020"));
      }
      p.push(B(0.12, 0.3, Wc - 0.1, L / 2 + 0.03, 0.48, 0, "#2a2a2a"), B(0.12, 0.3, Wc - 0.1, -L / 2 - 0.03, 0.48, 0, "#2a2a2a"));
      p.push(B(0.05, 0.13, 0.34, L / 2 + 0.06, 0.72, 0.6, "#fff7d6"), B(0.05, 0.13, 0.34, L / 2 + 0.06, 0.72, -0.6, "#fff7d6"));
      p.push(B(0.05, 0.13, 0.3, -L / 2 - 0.06, 0.72, 0.62, "#d01f2a"), B(0.05, 0.13, 0.3, -L / 2 - 0.06, 0.72, -0.62, "#d01f2a"));
    }
    var wx = type === "bus" ? 4.2 : 1.45;
    [[wx, 1], [wx, -1], [-wx, 1], [-wx, -1]].forEach(function (w) {
      p.push(C(0.36, 0.36, 0.26, w[0], 0.36, w[1] * (Wc / 2 - 0.08), "#141414", 12, Math.PI / 2));
      p.push(C(0.2, 0.2, 0.28, w[0], 0.36, w[1] * (Wc / 2 - 0.08), "#a0a4aa", 8, Math.PI / 2));
    });
    return p;
  }
  function buildTraffic() {
    var types = [["cab", "#f7c21b", 12], ["sedan", "#1a1c21", 3], ["sedan", "#e9e9ea", 3], ["suv", "#243a5e", 2], ["bus", "", 1]];
    var lanes = [[27, -1, 11], [31, -1, 9], [35, 1, 9.5], [39, 1, 12]]; // right-hand traffic
    types.forEach(function (t) {
      var n = phone ? Math.ceil(t[2] * 0.7) : t[2];
      var im = new T.InstancedMesh(merge(carParts(t[0], t[1])), MAT.vcG, n);
      im.castShadow = false; im.receiveShadow = true;
      im.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(im);
      for (var i = 0; i < n; i++) {
        var ln = t[0] === "bus" ? lanes[1] : lanes[Math.floor(rnd() * 4)];
        cars.push({ im: im, i: i, z: ln[0], dir: ln[1], v: ln[2] * (0.92 + rnd() * 0.16), x: (rnd() - 0.5) * 560 });
      }
    });
    // keep a safe gap in each lane
    [27, 31, 35, 39].forEach(function (z) {
      var l = cars.filter(function (c) { return c.z === z; }).sort(function (a, b) { return a.x - b.x; });
      var v = l.length ? l[0].v : 10;
      l.forEach(function (c, k) { c.x = -280 + k * (560 / Math.max(1, l.length)) + rnd() * 8; c.v = v; });
    });
    moveCars(0);
  }
  var _m = T && new T.Matrix4(), _q = T && new T.Quaternion(), _p = T && new T.Vector3(), _s = T && new T.Vector3(1, 1, 1), _qy = T && new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI);
  function moveCars(dt) {
    var touched = new Set();
    cars.forEach(function (c) {
      c.x += c.dir * c.v * dt;
      if (c.x > 290) c.x -= 580; if (c.x < -290) c.x += 580;
      _p.set(c.x, 0.06, c.z);
      _m.compose(_p, c.dir > 0 ? _q.identity() : _qy, _s);
      c.im.setMatrixAt(c.i, _m);
      touched.add(c.im);
    });
    touched.forEach(function (im) { im.instanceMatrix.needsUpdate = true; });
  }

  /* ---------------- rooms (built only when the camera is near) ---------------- */
  var TEX = {};
  function tex(name) {
    if (!TEX[name]) {
      TEX[name] = { atlas: atlasTex, code: codeAtlasTex, video: videoWallTex, ticker: tickerTex, clocks: clocksTex, curve: curveTex, cert: certTex, marble: marbleTex, gold: goldVaultTex }[name]();
    }
    return TEX[name];
  }
  function screenQuads(list, w, h) {
    // list: [x, y, z, ry, cell]
    return list.map(function (s) {
      var g = new T.PlaneGeometry(w, h), uv = g.attributes.uv, cx = s[4] % 4, cy = Math.floor(s[4] / 4) % 4;
      for (var k = 0; k < uv.count; k++) uv.setXY(k, (cx + 0.02 + uv.getX(k) * 0.96) / 4, 1 - (cy + 1 - 0.02 - uv.getY(k) * 0.96) / 4);
      return P(g, null, mat(s[0], s[1], s[2], 0, s[3], 0));
    });
  }
  function newRoom(F) {
    var g = new T.Group();
    g.position.y = base(F.f.i);
    scene.add(g);
    var R = { g: g, stages: [], F: F, lk: 0, anim: [], tex: [] };
    R.stage = function (t, obj) { obj.userData.t = t; obj.visible = false; obj.scale.set(1, 0.001, 1); g.add(obj); R.stages.push(obj); return obj; };
    R.m = function (t, parts, m, cast) { return R.stage(t, mesh(parts, m || MAT.vc, cast !== false, true)); };
    // each room gets its own seed so its layout never depends on build order
    seed = 7919 * (F.f.i + 3);
    return R;
  }
  function buildEquities(F) {
    var R = newRoom(F), W = Wd(F.f.i), hw = W / 2;
    // stage: floor finish, wall panelling, ceiling LEDs
    var deco = [B(W - 0.5, 0.04, D - 0.5, 0, 0.05, 0, "#1d2942"), B(W - 0.5, CEIL - 0.1, 0.1, 0, CEIL / 2, -HD + 0.3, "#18202e"), B(W - 0.5, 0.06, D - 0.4, 0, CEIL - 0.04, 0, "#20252d")];
    for (var z = -6; z <= 6; z += 4) deco.push(B(W - 1.5, 0.03, 0.9, 0, 0.075, z + 1.95, "#26365a"));
    deco.push(B(W - 0.5, 0.06, 0.04, 0, 0.25, -HD + 0.36, "#22c55e"));
    R.m(0.01, deco, MAT.vc, false);
    var led = [];
    for (var lz = -7; lz <= 7; lz += 2.8) led.push(B(W - 2.5, 0.03, 0.12, 0, CEIL - 0.08, lz, "#eaf6ff"));
    R.m(0.01, led, MAT.vcE, false);
    // video wall
    var vw = new T.Group();
    vw.add(mesh([B(12.6, 2.95, 0.16, 0, 1.85, -HD + 0.42, "#0a0c10")], MAT.vcM, true, true));
    var scr = new T.Mesh(new T.PlaneGeometry(12.2, 2.54), new T.MeshBasicMaterial({ map: tex("video") }));
    scr.position.set(0, 1.85, -HD + 0.51); vw.add(scr);
    R.stage(0.06, vw);
    // trading rows
    var rows = [-4.4, -0.6, 3.2], cell = 0;
    rows.forEach(function (zd, ri) {
      var benches = [], screens = [], traders = [];
      [[-hw + 1, -1.0], [1.0, hw - 1]].forEach(function (seg) {
        var x0 = seg[0], x1 = seg[1], len = x1 - x0, cx = (x0 + x1) / 2;
        benches.push(B(len, 0.05, 1.05, cx, 0.74, zd, "#ece8e0"), B(len, 0.55, 0.04, cx, 0.45, zd - 0.48, "#323844"), B(0.05, 0.72, 0.95, x0 + 0.03, 0.37, zd, "#323844"), B(0.05, 0.72, 0.95, x1 - 0.03, 0.37, zd, "#323844"));
        var n = Math.floor(len / 1.85);
        for (var s = 0; s < n; s++) {
          var sx = x0 + (len / n) * (s + 0.5);
          [[-0.35, 1.13, 0.2], [0.35, 1.13, -0.2], [0, 1.56, 0]].forEach(function (mn, k) {
            if (k === 2 && (s + ri) % 2) return;
            benches.push(B(0.66, 0.42, 0.035, sx + mn[0], mn[1], zd - 0.27, "#111317", mn[2]));
            screens.push([sx + mn[0] + Math.sin(mn[2]) * 0.02, mn[1], zd - 0.25 + Math.cos(mn[2]) * 0.0, mn[2], cell++]);
          });
          benches.push(C(0.025, 0.025, 0.4, sx, 0.95, zd - 0.3, "#555b63", 6));
          benches.push(B(0.46, 0.02, 0.15, sx, 0.775, zd + 0.15, "#1d2026"), B(0.1, 0.02, 0.07, sx + 0.35, 0.775, zd + 0.17, "#1d2026"));
          if (rnd() < 0.5) benches.push(C(0.045, 0.04, 0.11, sx - 0.5, 0.82, zd + 0.25, "#f4f4f4", 8));
          benches = benches.concat(chair(sx, zd + 0.95, Math.PI));
          traders.push(person({ x: sx, z: zd + 0.92, ry: Math.PI, seated: true, arms: rnd() < 0.22 ? "phone" : "type", suit: rnd() < 0.35 }));
        }
      });
      R.m(0.12 + ri * 0.1, benches);
      var sm = new T.Mesh(merge(screenQuads(screens, 0.62, 0.38)), new T.MeshBasicMaterial({ map: tex("atlas") }));
      R.stage(0.16 + ri * 0.1, sm);
      R.m(0.5 + ri * 0.1, [].concat.apply([], traders));
    });
    // ticker band
    var tk = tex("ticker").clone(); tk.needsUpdate = true; tk.wrapS = T.RepeatWrapping; tk.repeat.set(1.6, 1);
    var tick = new T.Mesh(new T.PlaneGeometry(W - 0.8, 0.34), new T.MeshBasicMaterial({ map: tk }));
    tick.position.set(0, 3.47, -HD + 0.37); R.stage(0.42, tick); tickers.push({ t: tk, s: 0.045, r: R }); R.tex.push(tk);
    // world clocks and opening bell
    var cl = new T.Mesh(new T.PlaneGeometry(3.0, 0.65), new T.MeshBasicMaterial({ map: tex("clocks") }));
    cl.position.set(-hw + 1.85, 2.6, -HD + 0.38);
    var bell = new T.Group();
    bell.add(mesh([C(0.22, 0.42, 0.45, hw - 2.2, 2.5, -HD + 0.6, "#c99a3a", 18), Sp(0.07, hw - 2.2, 2.25, -HD + 0.6, "#8a6a20"), B(1.6, 0.5, 0.05, hw - 2.2, 1.85, -HD + 0.38, "#1a1d24"), B(0.08, 0.5, 0.3, hw - 2.2, 2.95, -HD + 0.5, "#3a3f46")], MAT.vcM, true, true));
    bell.add(cl);
    R.stage(0.9, bell);
    // bronze bull on a marble plinth
    var bull = [B(1.9, 0.65, 1.1, 0, 0.33, 0, "#e9e3d8"),
      Sp(0.55, 0, 1.3, 0, "#7a4f27", 1.55, 0.82, 0.8, 14), Sp(0.48, 0.6, 1.36, 0, "#7a4f27", 1, 1, 0.9, 12),
      Sp(0.27, 1.12, 1.18, 0, "#7a4f27", 1.25, 0.95, 0.85, 12),
      C(0.035, 0.06, 0.55, 1.12, 1.48, 0.28, "#d9c08a", 6, 0.9, -0.5), C(0.035, 0.06, 0.55, 1.12, 1.48, -0.28, "#d9c08a", 6, -0.9, -0.5),
      C(0.09, 0.07, 0.62, 0.62, 0.93, 0.25, "#7a4f27", 8, 0, 0.25), C(0.09, 0.07, 0.62, 0.62, 0.93, -0.25, "#7a4f27", 8, 0, -0.1),
      C(0.09, 0.07, 0.62, -0.62, 0.93, 0.25, "#7a4f27", 8, 0, 0.3), C(0.09, 0.07, 0.62, -0.62, 0.93, -0.25, "#7a4f27", 8, 0, -0.3),
      C(0.03, 0.02, 0.7, -0.95, 1.25, 0, "#7a4f27", 6, 0, 0.9)];
    R.m(0.46, xf(bull, mat(-hw + 2, 0, 6.4, 0, 0.4, 0)), MAT.vcM);
    // standing traders and plants
    var st = [];
    [[-2, 6.6, 0.3, "phone"], [2.6, 6.2, -2.6, "point"], [5.6, 7.1, 3, "down"], [-5, 1.4, Math.PI, "point"], [7.8, -2.6, -1.6, "hold"], [-0.4, -7.2, 0, "hold"]].forEach(function (a) {
      st = st.concat(person({ x: a[0], z: a[1], ry: a[2], arms: a[3] }));
    });
    R.m(0.8, st);
    R.m(0.9, [].concat(plant(hw - 1, 7.8, 1.3), plant(-hw + 1, -7.6, 1.3), plant(hw - 1, -7.6, 1.3)));
    return R;
  }
  function buildFixed(F) {
    var R = newRoom(F), W = Wd(F.f.i), hw = W / 2;
    var mt = tex("marble").clone(); mt.needsUpdate = true; mt.wrapS = mt.wrapT = T.RepeatWrapping; mt.repeat.set(3, 2.6);
    var floor = new T.Mesh(new T.BoxGeometry(W - 0.5, 0.04, D - 0.5), new T.MeshStandardMaterial({ map: mt, roughness: 0.16, metalness: 0.05 }));
    floor.position.y = 0.05; floor.receiveShadow = true;
    var fl = new T.Group(); fl.add(floor);
    var walls = [];
    for (var x = -hw + 0.5; x < hw - 0.4; x += 1.9) walls.push(B(1.82, CEIL - 0.3, 0.08, x + 0.95, CEIL / 2, -HD + 0.3, "#8d96a2"));
    walls.push(B(W - 0.4, 0.12, 0.12, 0, CEIL - 0.25, -HD + 0.36, "#c9a24f"), B(W - 0.4, 0.12, 0.12, 0, 0.18, -HD + 0.36, "#c9a24f"));
    walls.push(B(W - 0.5, 0.06, D - 0.4, 0, CEIL - 0.04, 0, "#2a2d33"));
    fl.add(mesh(walls, MAT.vcM, false, true));
    var cof = [];
    for (var cx = -6; cx <= 6; cx += 4) for (var cz = -6; cz <= 6; cz += 4) cof.push(B(1.2, 0.03, 1.2, cx, CEIL - 0.08, cz, "#fff3dc"));
    fl.add(mesh(cof, MAT.vcE, false, false));
    R.stage(0.01, fl);
    // yield curve on the back wall
    var yc = new T.Group();
    yc.add(mesh([B(9.6, 2.75, 0.14, 2.6, 1.95, -HD + 0.42, "#c9a24f")], MAT.vcM, true, true));
    var ys = new T.Mesh(new T.PlaneGeometry(9.3, 2.47), new T.MeshBasicMaterial({ map: tex("curve") }));
    ys.position.set(2.6, 1.95, -HD + 0.5); yc.add(ys);
    R.stage(0.06, yc);
    // vault door: frame, glowing gold interior, open door
    var vx = -hw + 3.2, vy = 1.82, vz = -HD + 0.42;
    var vf = new T.Group();
    vf.add(mesh([P(new T.TorusGeometry(1.48, 0.24, 14, 44), "#9aa3ad", mat(vx, vy, vz)), C(1.42, 1.42, 0.12, vx, vy, vz - 0.05, "#1a140e", 40, Math.PI / 2)], MAT.vcM, true, true));
    var gold = new T.Mesh(new T.CircleGeometry(1.36, 40), new T.MeshBasicMaterial({ map: tex("gold") }));
    gold.position.set(vx, vy, vz + 0.02); vf.add(gold);
    R.stage(0.12, vf);
    var dp = [C(1.38, 1.38, 0.55, 1.42, 0, 0.32, "#b9c0c8", 44, Math.PI / 2), C(1.1, 1.1, 0.04, 1.42, 0, 0.61, "#d4d9de", 44, Math.PI / 2),
      P(new T.TorusGeometry(0.46, 0.05, 8, 28), "#d4af37", mat(1.42, 0, 0.78)), C(0.12, 0.12, 0.3, 1.42, 0, 0.7, "#d4af37", 12, Math.PI / 2)];
    for (var sp = 0; sp < 3; sp++) dp.push(B(0.92, 0.06, 0.06, 1.42, 0, 0.74, "#d4af37", 0, 0, sp * Math.PI / 3));
    for (var bo = 0; bo < 12; bo++) { var a = (bo / 12) * Math.PI * 2; dp.push(B(0.38, 0.13, 0.13, 1.42 + Math.cos(a) * 1.45, Math.sin(a) * 1.45, 0.32, "#cfd5dc", 0, 0, a)); }
    xf(dp, mat(vx - 1.48, vy, vz + 0.2, 0, -1.25, 0));
    R.m(0.18, dp, MAT.vcM);
    // velvet rope in front of the vault
    var rope = [];
    [-1.4, 0, 1.4].forEach(function (o) { rope.push(C(0.05, 0.05, 0.95, vx + o, 0.5, vz + 3.1, "#d4af37", 8), C(0.18, 0.2, 0.06, vx + o, 0.05, vz + 3.1, "#d4af37", 12), Sp(0.07, vx + o, 1.0, vz + 3.1, "#d4af37")); });
    for (var r = 0; r < 2; r++) for (var k2 = 0; k2 < 6; k2++) { var t0 = k2 / 6; rope.push(Sp(0.05, vx - 1.4 + r * 1.4 + t0 * 1.4, 0.92 - Math.sin(t0 * Math.PI) * 0.18, vz + 3.1, "#8e1b2c", 1, 1, 1, 6)); }
    R.m(0.84, rope, MAT.vcG);
    // safe deposit boxes along the left wall
    var dep = [B(0.16, CEIL - 0.2, 11.2, -hw + 0.32, CEIL / 2, 0.2, "#525a64")];
    for (var dz = -5.2; dz < 5.6; dz += 0.5) for (var dy = 0.32; dy < 3.4; dy += 0.34) {
      dep.push(B(0.06, 0.3, 0.46, -hw + 0.43, dy, dz, (Math.round(dz * 2) + Math.round(dy * 3)) % 7 ? "#aab2bb" : "#c9a24f"));
      dep.push(Sp(0.025, -hw + 0.47, dy, dz + 0.14, "#2b2f35", 1, 1, 1, 6));
    }
    R.m(0.24, dep, MAT.vcM);
    // central table with certificate stacks
    var tb = [B(6, 0.08, 1.7, 0, 0.8, 1.4, "#efe9df")];
    [[-2.7, 0.75], [2.7, 0.75], [-2.7, 2.05], [2.7, 2.05]].forEach(function (l) { tb.push(C(0.05, 0.05, 0.76, l[0], 0.38, l[1], "#c9a24f", 8)); });
    R.m(0.32, tb, MAT.vcG);
    var stacks = [], tops = [];
    [-2.2, -1.2, -0.2, 0.9, 1.9].forEach(function (sx, i) {
      var n = 3 + (i * 3) % 6, sz = 1.2 + (i % 2) * 0.35, ry = (rnd() - 0.5) * 0.4;
      for (var s = 0; s < n; s++) stacks.push(B(0.46, 0.018, 0.33, sx, 0.85 + s * 0.02, sz, s % 2 ? "#efe3c4" : "#f6ecd2", ry + (rnd() - 0.5) * 0.08));
      tops.push(P(new T.PlaneGeometry(0.46, 0.33), null, mat(sx, 0.86 + n * 0.02, sz, -Math.PI / 2, 0, ry)));
    });
    stacks.push(B(0.5, 0.06, 0.36, 2.4, 0.87, 1.7, "#1d3b6e", 0.3), C(0.09, 0.09, 0.012, -1.6, 0.85, 2.0, "#c9a24f", 16), C(0.012, 0.012, 0.22, -1.5, 0.85, 2.15, "#3a2a1a", 6, Math.PI / 2, 0.8));
    var st = new T.Group();
    st.add(mesh(stacks, MAT.vc, true, true));
    var cm = new T.Mesh(merge(tops), new T.MeshStandardMaterial({ map: tex("cert"), roughness: 0.8 }));
    cm.receiveShadow = true; st.add(cm);
    R.stage(0.38, st);
    // archive shelves on the right wall
    var sh = [];
    for (var u = 0; u < 3; u++) {
      var zc = -5.6 + u * 3.6;
      sh.push(B(0.5, 3.2, 0.06, hw - 0.6, 1.6, zc - 1.6, "#4a3424"), B(0.5, 3.2, 0.06, hw - 0.6, 1.6, zc + 1.6, "#4a3424"));
      for (var lv = 0; lv < 5; lv++) {
        var ly = 0.1 + lv * 0.72;
        sh.push(B(0.5, 0.05, 3.2, hw - 0.6, ly, zc, "#5b4030"));
        for (var bz = zc - 1.45; bz < zc + 1.4; bz += 0.36) if (rnd() < 0.82) sh.push(B(0.38, 0.5, 0.3, hw - 0.6, ly + 0.28, bz, rnd() < 0.5 ? "#e9dfc8" : "#1f3d6e"));
      }
    }
    R.m(0.44, sh);
    // gold cart
    var gc = [B(2, 0.1, 1.2, 0, 0.42, 0, "#33373d"), C(0.12, 0.12, 0.08, 0.8, 0.12, 0.5, "#111", 10, Math.PI / 2), C(0.12, 0.12, 0.08, -0.8, 0.12, 0.5, "#111", 10, Math.PI / 2), C(0.12, 0.12, 0.08, 0.8, 0.12, -0.5, "#111", 10, Math.PI / 2), C(0.12, 0.12, 0.08, -0.8, 0.12, -0.5, "#111", 10, Math.PI / 2), B(0.06, 0.35, 1.2, 1, 0.3, 0, "#33373d"), B(0.06, 0.35, 1.2, -1, 0.3, 0, "#33373d")];
    for (var ly2 = 0; ly2 < 4; ly2++) for (var gx = 0; gx < 6 - ly2; gx++) for (var gz = 0; gz < 3; gz++) gc.push(B(0.26, 0.1, 0.13, -0.7 + ly2 * 0.14 + gx * 0.28, 0.53 + ly2 * 0.1, -0.2 + gz * 0.2, "#e8b93a"));
    R.m(0.5, xf(gc, mat(hw - 3.2, 0, -5.8, 0, 0.3, 0)), MAT.vcM);
    // bond desk with a banker's lamp
    var bd = [B(2.8, 0.08, 1.1, 0, 0.76, 0, "#5b3a22"), B(2.8, 0.7, 0.05, 0, 0.38, -0.5, "#4a2f1b"), B(0.06, 0.7, 1.0, -1.35, 0.38, 0, "#4a2f1b"), B(0.06, 0.7, 1.0, 1.35, 0.38, 0, "#4a2f1b"),
      C(0.02, 0.02, 0.36, -0.95, 0.96, 0.2, "#c9a24f", 6), B(0.34, 0.12, 0.16, -0.95, 1.15, 0.2, "#1f6b3a"), C(0.1, 0.1, 0.02, -0.95, 0.8, 0.2, "#c9a24f", 10)];
    bd.push(B(0.66, 0.42, 0.035, -0.1, 1.1, -0.2, "#111317", 0.15), B(0.66, 0.42, 0.035, 0.6, 1.1, -0.2, "#111317", -0.15));
    bd = bd.concat(chair(0.2, 0.9, Math.PI, "#5a1f24"));
    xf(bd, mat(4.4, 0, 5, 0, 0, 0));
    var bdg = new T.Group();
    bdg.add(mesh(bd, MAT.vc, true, true));
    bdg.add(new T.Mesh(merge(screenQuads([[4.3, 1.1, 4.82, 0.15, 5], [5.0, 1.1, 4.82, -0.15, 11]], 0.62, 0.38)), new T.MeshBasicMaterial({ map: tex("atlas") })));
    bdg.add(mesh([B(0.3, 0.02, 0.12, 3.45, 1.1, 5.2, "#fff6d0")], MAT.vcE, false, false));
    R.stage(0.56, bdg);
    // pilasters
    var pil = [];
    [-2.4, 7.8].forEach(function (px) { pil.push(C(0.3, 0.3, CEIL - 0.6, px, CEIL / 2, -HD + 0.55, "#efe9df", 16), B(0.8, 0.22, 0.5, px, CEIL - 0.35, -HD + 0.55, "#c9a24f"), B(0.8, 0.22, 0.5, px, 0.18, -HD + 0.55, "#c9a24f")); });
    R.m(0.84, pil, MAT.vcG);
    // people
    var p1 = [].concat(person({ x: -1, z: 2.35, ry: Math.PI, seated: true, arms: "type" }), person({ x: 1.2, z: 0.45, ry: 0, seated: true, arms: "type" }), person({ x: 4.6, z: 5.9, ry: Math.PI, seated: true, arms: "phone" }));
    p1 = p1.concat(chair(-1, 2.38, Math.PI, "#5a1f24"), chair(1.2, 0.42, 0, "#5a1f24"));
    R.m(0.6, p1);
    R.m(0.72, [].concat(person({ x: 1.6, z: -5.6, ry: Math.PI, arms: "point" }), person({ x: 3.4, z: -5.0, ry: Math.PI + 0.4, arms: "down" }), person({ x: vx + 0.2, z: vz + 4.1, ry: 0.3, arms: "down", top: "#1f2a44", pants: "#1f2a44", cap: "#1f2a44", suit: false })));
    R.m(0.92, [].concat(person({ x: -hw + 1.4, z: -1.2, ry: -Math.PI / 2, arms: "hold", holdC: "#aab2bb" }), person({ x: hw - 1.6, z: 1.8, ry: Math.PI / 2, arms: "hold", holdC: "#1f3d6e" }), plant(-hw + 1.2, 7.6, 1.3), plant(hw - 1.2, 7.6, 1.3)));
    // mastered: laser grid
    var lz = [];
    for (var l = 0; l < 6; l++) lz.push(B(0.025, 0.025, 10.6, -hw + 0.9, 0.35 + l * 0.5, 0.2, "#ff2a3a", 0, 0, 0));
    R.m(1, lz, MAT.vcE, false);
    return R;
  }
  var BUILDERS = { equities: buildEquities, fixed: buildFixed };
  /* ---------------- room kit: shared pieces for the themed floors ---------------- */
  function mixc(a, b, k) { return new T.Color(a).lerp(new T.Color(b), k).getStyle(); }
  // per-room canvas texture, drawn at a logical size and scaled to fit the device budget
  function rtex(R, w, h, draw) {
    var mx = phone ? 768 : 1024, s = Math.min(1, mx / Math.max(w, h));
    var t = ctex(Math.max(8, Math.round(w * s)), Math.max(8, Math.round(h * s)), function (g) { g.save(); g.scale(s, s); draw(g, w, h); g.restore(); });
    R.tex.push(t);
    return t;
  }
  // shared repeating textures, kept for the whole session
  function stex(name, w, h, draw) { if (!TEX[name]) TEX[name] = ctex(w, h, draw, true); return TEX[name]; }
  function tx(g, s, x, y, size, col, o) {
    o = o || {};
    g.font = (o.w || 500) + " " + size + "px " + (o.f || SANS);
    g.fillStyle = col; g.textAlign = o.a || "left"; g.textBaseline = o.b || "alphabetic";
    g.fillText(s, x, y);
  }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fillBg(g, w, h, a, b) { var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b || a); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  function plotLine(g, x, y, w, h, ys, col, lw, glow, dash) {
    g.save(); g.strokeStyle = col; g.lineWidth = lw || 4; g.lineJoin = "round"; g.lineCap = "round";
    if (glow) { g.shadowColor = col; g.shadowBlur = glow; }
    if (dash) g.setLineDash(dash);
    g.beginPath();
    ys.forEach(function (v, i) { var px = x + (w * i) / (ys.length - 1), py = y + h - v * h; if (i) g.lineTo(px, py); else g.moveTo(px, py); });
    g.stroke(); g.restore();
  }
  function plotFn(g, x, y, w, h, fn, col, lw, glow, n, dash) { var ys = []; n = n || 90; for (var i = 0; i <= n; i++) ys.push(fn(i / n)); plotLine(g, x, y, w, h, ys, col, lw, glow, dash); }
  function plotBars(g, x, y, w, h, vals, cols, gap) {
    var n = vals.length, bw = w / n, gp = gap == null ? 0.22 : gap;
    vals.forEach(function (v, i) { g.fillStyle = Array.isArray(cols) ? cols[i % cols.length] : cols; g.fillRect(x + i * bw + (bw * gp) / 2, y + h - v * h, bw * (1 - gp), v * h); });
  }
  function plotPie(g, cx, cy, r, vals, cols, hole, holeC) {
    var tot = vals.reduce(function (a, b) { return a + b; }, 0), a0 = -Math.PI / 2;
    vals.forEach(function (v, i) { var a1 = a0 + (v / tot) * Math.PI * 2; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, a0, a1); g.closePath(); g.fillStyle = cols[i % cols.length]; g.fill(); a0 = a1; });
    if (hole) { g.beginPath(); g.arc(cx, cy, r * hole, 0, Math.PI * 2); g.fillStyle = holeC || "#0e1424"; g.fill(); }
  }
  function gridLines(g, x, y, w, h, nx, ny, col, lw) {
    g.strokeStyle = col; g.lineWidth = lw || 1;
    for (var i = 0; i <= nx; i++) { g.beginPath(); g.moveTo(x + (w * i) / nx, y); g.lineTo(x + (w * i) / nx, y + h); g.stroke(); }
    for (var j = 0; j <= ny; j++) { g.beginPath(); g.moveTo(x, y + (h * j) / ny); g.lineTo(x + w, y + (h * j) / ny); g.stroke(); }
  }
  function arrow(g, x0, y0, x1, y1, col, lw) {
    var a = Math.atan2(y1 - y0, x1 - x0), hl = 18 + (lw || 4) * 2;
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = lw || 4;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 - Math.cos(a) * hl * 0.6, y1 - Math.sin(a) * hl * 0.6); g.stroke();
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - Math.cos(a - 0.4) * hl, y1 - Math.sin(a - 0.4) * hl); g.lineTo(x1 - Math.cos(a + 0.4) * hl, y1 - Math.sin(a + 0.4) * hl); g.closePath(); g.fill();
  }
  // panel styles for wall boards
  function screenPanel(g, w, h, ttl, accent, sub) {
    fillBg(g, w, h, "#0b1120", "#121b31");
    tx(g, ttl, 40, 74, 46, "#eef3ff", { w: 600 });
    if (sub) tx(g, sub, w - 40, 74, 28, "#8ea0c8", { a: "right", f: MONO });
    g.fillStyle = accent; g.fillRect(40, 92, 110, 6);
  }
  function paperPanel(g, w, h, ttl, accent, sub) {
    fillBg(g, w, h, "#fbf8f1", "#efe9dd");
    tx(g, ttl, 40, 78, 52, "#1b1d22", { w: 400, f: SERIF });
    if (sub) tx(g, sub, w - 40, 76, 26, "#6a6b72", { a: "right", f: MONO });
    g.fillStyle = accent; g.fillRect(40, 96, 110, 6);
  }
  // a framed wall board with a canvas picture; paper boards are lit, screens glow
  function board(R, w, h, draw, o) {
    o = o || {};
    var g = new T.Group();
    if (o.frame !== false) g.add(mesh([B(w + 0.16, h + 0.16, 0.08, 0, 0, -0.03, o.frame || "#262a31")], o.fm || MAT.vcM, !o.noShadow, true));
    var pw = o.pw || 1200, t = rtex(R, pw, Math.round((pw * h) / w), draw);
    var m = new T.Mesh(new T.PlaneGeometry(w, h), o.paper ? new T.MeshStandardMaterial({ map: t, roughness: 0.85 }) : new T.MeshBasicMaterial({ map: t }));
    m.position.z = 0.015; m.receiveShadow = !!o.paper; g.add(m);
    g.position.set(o.x || 0, o.y == null ? 1.95 : o.y, o.z == null ? -HD + 0.42 : o.z); g.rotation.y = o.ry || 0;
    return g;
  }
  function staged(R, t, objs) { var g = new T.Group(); objs.forEach(function (o) { g.add(o); }); return R.stage(t, g); }
  // finishes: floor, back wall, ceiling and its lights (stage 0.01)
  function finish(R, o) {
    var W = Wd(R.F.f.i), hw = W / 2, g = new T.Group(), p = [], wall = o.wall || "#ece7df";
    if (o.floorTex) {
      var ft = o.floorTex.clone(); ft.needsUpdate = true; ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(o.rep ? o.rep[0] : W / 4, o.rep ? o.rep[1] : D / 4);
      var fm = new T.Mesh(new T.BoxGeometry(W - 0.5, 0.04, D - 0.5), new T.MeshStandardMaterial({ map: ft, color: o.floorC || "#ffffff", roughness: o.rough == null ? 0.62 : o.rough, metalness: 0.02 }));
      fm.position.y = 0.05; fm.receiveShadow = true; g.add(fm); R.tex.push(ft);
    } else p.push(B(W - 0.5, 0.04, D - 0.5, 0, 0.05, 0, o.floor || "#d9d4cb"));
    p.push(B(W - 0.5, CEIL - 0.1, 0.1, 0, CEIL / 2, -HD + 0.3, wall));
    p.push(B(W - 0.5, 0.16, 0.05, 0, 0.15, -HD + 0.37, o.skirt || mixc(wall, "#000", 0.3)));
    if (o.panels) for (var x = -hw + 0.4 + o.panels; x < hw - 0.5; x += o.panels) p.push(B(0.05, CEIL - 0.4, 0.04, x, CEIL / 2, -HD + 0.37, o.panelC || mixc(wall, "#000", 0.16)));
    if (o.sides) [-1, 1].forEach(function (s) { p.push(B(0.1, CEIL - 0.1, 5.5, s * (hw - 0.3), CEIL / 2, -HD + 3, o.sides)); });
    p.push(B(W - 0.5, 0.06, D - 0.4, 0, CEIL - 0.04, 0, o.ceil || "#e9e6e1"));
    if (o.rug) p.push(B(o.rug[0], 0.02, o.rug[1], o.rug[3] || 0, 0.08, o.rug[4] || 0, o.rug[2]));
    if (o.stripe) p.push(B(W - 0.6, 0.05, 0.05, 0, CEIL - 0.25, -HD + 0.37, o.stripe));
    g.add(mesh(p, MAT.vc, false, true));
    var L = [], lc = o.lightC || "#fff6e6";
    if (o.lights === "panels") { for (var lx = -hw + 3; lx <= hw - 3; lx += 4) for (var lz = -6; lz <= 6; lz += 4) L.push(B(1.3, 0.03, 1.3, lx, CEIL - 0.08, lz, lc)); }
    else if (o.lights === "spots") { for (var sx = -hw + 2; sx <= hw - 2; sx += 3) for (var sz = -6.5; sz <= 6.5; sz += 3.25) L.push(C(0.16, 0.16, 0.03, sx, CEIL - 0.08, sz, lc, 10)); }
    else if (o.lights !== "none") { for (var z = -7; z <= 7; z += 2.8) L.push(B(W - 2.5, 0.03, 0.12, 0, CEIL - 0.08, z, lc)); }
    if (L.length) g.add(mesh(L, MAT.vcE, false, false));
    R.stage(0.01, g);
    return g;
  }
  // furniture
  function table(x, z, w, d, top, leg, h, ry) {
    h = h || 0.76;
    var p = [B(w, 0.06, d, 0, h, 0, top || "#efe9df")];
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { p.push(B(0.07, h, 0.07, s[0] * (w / 2 - 0.12), h / 2, s[1] * (d / 2 - 0.12), leg || "#3a3f46")); });
    return xf(p, mat(x, 0, z, 0, ry || 0, 0));
  }
  function rtable(x, z, r, top, leg, h) {
    h = h || 0.76;
    return [C(r, r, 0.06, x, h, z, top || "#efe9df", 32), C(0.07, 0.07, h, x, h / 2, z, leg || "#3a3f46", 8), C(Math.min(0.5, r * 0.45), Math.min(0.55, r * 0.5), 0.04, x, 0.03, z, leg || "#3a3f46", 18)];
  }
  function shelf(x, z, ry, len, h, frame, cols, fill) {
    var p = [], n = Math.max(2, Math.round(h / 0.6)), gap = (h - 0.1) / n;
    p.push(B(len, h, 0.04, 0, h / 2, -0.21, mixc(frame, "#000", 0.3)), B(0.06, h, 0.46, -len / 2, h / 2, 0, frame), B(0.06, h, 0.46, len / 2, h / 2, 0, frame));
    for (var l = 0; l <= n; l++) {
      var y = 0.05 + l * gap;
      p.push(B(len, 0.04, 0.46, 0, y, 0, frame));
      if (l === n) break;
      for (var bx = -len / 2 + 0.08; bx < len / 2 - 0.16;) {
        var bw = 0.07 + rnd() * 0.07, bh = Math.min(gap - 0.07, 0.3 + rnd() * 0.18);
        if (rnd() < (fill == null ? 0.88 : fill)) p.push(B(bw, bh, 0.3, bx + bw / 2, y + 0.02 + bh / 2, 0.02, pick(cols)));
        bx += bw + 0.01;
      }
    }
    return xf(p, mat(x, 0, z, 0, ry || 0, 0));
  }
  function sofa(x, z, ry, len, c, low) {
    var k = low ? 0.55 : 1, n = Math.max(1, Math.round(len / 0.8)), p = [B(len, 0.42 * k, 0.9, 0, 0.21 * k + 0.04, 0, c), B(len, 0.5 * k, 0.22, 0, 0.5 * k + 0.12, -0.34, c)];
    if (!low) p.push(B(0.22, 0.32, 0.9, -len / 2 + 0.11, 0.56, 0, c), B(0.22, 0.32, 0.9, len / 2 - 0.11, 0.56, 0, c));
    for (var i = 0; i < n; i++) p.push(B(len / n - 0.07, 0.1, 0.62, -len / 2 + (i + 0.5) * (len / n), 0.42 * k + 0.08, 0.08, mixc(c, "#ffffff", 0.14)));
    return xf(p, mat(x, 0, z, 0, ry || 0, 0));
  }
  function armchair(x, z, ry, c) { return sofa(x, z, ry, 1.0, c); }
  function cabinet(x, z, ry, w, h, d, c, drawers) {
    var p = [B(w, h, d, 0, h / 2, 0, c)], n = drawers || 0;
    for (var i = 0; i < n; i++) { var y = (h / n) * (i + 0.5); p.push(B(w - 0.1, h / n - 0.06, 0.02, 0, y, d / 2 + 0.01, mixc(c, "#ffffff", 0.1)), B(0.18, 0.03, 0.03, 0, y + h / n / 4, d / 2 + 0.03, "#9aa0a7")); }
    return xf(p, mat(x, 0, z, 0, ry || 0, 0));
  }
  function desk(x, z, ry, o) {
    o = o || {};
    var w = o.w || 1.6, n = o.mon == null ? 2 : o.mon, p = [B(w, 0.05, 0.8, 0, 0.74, 0, o.top || "#ece8e0"), B(0.05, 0.72, 0.74, -w / 2 + 0.04, 0.37, 0, o.leg || "#3a3f46"), B(0.05, 0.72, 0.74, w / 2 - 0.04, 0.37, 0, o.leg || "#3a3f46")];
    var s = [];
    for (var k = 0; k < n; k++) {
      var mx = (k - (n - 1) / 2) * 0.66, ang = n > 1 ? -(k - (n - 1) / 2) * 0.22 : 0;
      p.push(B(0.64, 0.4, 0.03, mx, 1.12, -0.22, "#111317", ang), C(0.025, 0.025, 0.3, mx, 0.92, -0.26, "#555b63", 6));
      s.push([mx, 1.12, -0.2, ang, o.cell == null ? Math.floor(rnd() * 16) : o.cell + k]);
    }
    if (o.laptop) { p.push(B(0.36, 0.02, 0.25, 0, 0.775, 0.05, "#9aa0a7"), B(0.36, 0.24, 0.02, 0, 0.89, -0.08, "#9aa0a7", 0, -0.2)); s.push([0, 0.89, -0.066, 0, o.cell == null ? Math.floor(rnd() * 16) : o.cell, -0.2]); }
    p.push(B(0.44, 0.02, 0.14, 0, 0.775, 0.14, "#1d2026"));
    if (o.chair !== false) p = p.concat(chair(0, 0.72, Math.PI, o.chair || "#20232a"));
    var m4 = mat(x, 0, z, 0, ry || 0, 0);
    xf(p, m4);
    s = s.map(function (q2) { return { m: m4.clone().multiply(mat(q2[0], q2[1], q2[2], q2[5] || 0, q2[3], 0)), c: q2[4] }; });
    return { p: p, s: s };
  }
  // a seated worker at a desk placed with desk()
  function atDesk(x, z, ry, arms, o) {
    var r = ry || 0;
    return person(Object.assign({ x: x + Math.sin(r) * 0.7, z: z + Math.cos(r) * 0.7, ry: r + Math.PI, seated: true, arms: arms || "type" }, o || {}));
  }
  // glowing screens on desks, from a 4x4 atlas
  function screens(list, atlas, w, h) {
    if (!list.length) return new T.Group();
    var parts = list.map(function (s) {
      var cell = s.m ? s.c : s[4], g = new T.PlaneGeometry(w || 0.62, h || 0.38), uv = g.attributes.uv, cx = cell % 4, cy = Math.floor(cell / 4) % 4;
      for (var k = 0; k < uv.count; k++) uv.setXY(k, (cx + 0.02 + uv.getX(k) * 0.96) / 4, 1 - (cy + 1 - 0.02 - uv.getY(k) * 0.96) / 4);
      return P(g, null, s.m || mat(s[0], s[1], s[2], s[5] || 0, s[3], 0));
    });
    return new T.Mesh(merge(parts), new T.MeshBasicMaterial({ map: tex(atlas || "atlas") }));
  }
  function lampDesk(x, y, z, shade) { return { p: [C(0.09, 0.1, 0.02, x, y + 0.01, z, "#c9a24f", 12), C(0.015, 0.015, 0.36, x, y + 0.19, z, "#c9a24f", 6), B(0.36, 0.12, 0.16, x, y + 0.38, z, shade || "#1f6b3a")], e: [B(0.3, 0.02, 0.12, x, y + 0.315, z, "#fff3c8")] }; }
  function lampFloor(x, z, h) { h = h || 1.7; return { p: [C(0.18, 0.2, 0.03, x, 0.03, z, "#2b2f35", 14), C(0.02, 0.02, h, x, h / 2, z, "#2b2f35", 6)], e: [C(0.16, 0.24, 0.32, x, h, z, "#fff1d0", 14)] }; }
  function pendant(x, z, y, c) { return { p: [C(0.01, 0.01, CEIL - y, x, (CEIL + y) / 2, z, "#2b2f35", 4), C(0.06, 0.28, 0.24, x, y, z, c || "#2b2f35", 14)], e: [C(0.2, 0.2, 0.02, x, y - 0.12, z, "#fff1d0", 14)] }; }
  function people(list) { var p = []; list.forEach(function (o) { p = p.concat(person(o)); }); return p; }
  function stack(x, y, z, n, w, d, cols, ry) { var p = []; for (var i = 0; i < n; i++) p.push(B(w, 0.03, d, x + (rnd() - 0.5) * 0.02, y + 0.015 + i * 0.032, z, cols[i % cols.length], (ry || 0) + (rnd() - 0.5) * 0.1)); return p; }
  function flag(x, z, c1, c2, c3) {
    var p = [C(0.03, 0.03, 2.6, x, 1.3, z, "#c9a24f", 8), Sp(0.06, x, 2.63, z, "#c9a24f"), C(0.2, 0.22, 0.06, x, 0.03, z, "#2b2f35", 12)];
    for (var k = 0; k < 3; k++) p.push(B(0.03, 0.28, 0.9, x, 2.3 - k * 0.28, z + 0.47, [c1, c2, c3][k]));
    return p;
  }
  // a stylised world drawn from rough continent outlines (lon, lat)
  var CONT = [
    [-168, 65, -140, 70, -95, 72, -80, 64, -62, 55, -56, 48, -70, 43, -76, 35, -81, 25, -90, 29, -97, 26, -105, 20, -95, 16, -83, 9, -79, 8, -87, 14, -105, 22, -115, 30, -124, 40, -125, 50, -135, 58, -150, 60, -165, 60],
    [-52, 60, -22, 70, -24, 82, -60, 82, -72, 77],
    [-80, 8, -60, 10, -50, 0, -35, -6, -40, -22, -48, -28, -58, -38, -65, -55, -72, -50, -71, -30, -75, -15, -81, -5],
    [-10, 36, 0, 43, -5, 48, 0, 50, 5, 53, 8, 57, 5, 62, 15, 69, 28, 71, 40, 67, 40, 55, 30, 45, 28, 41, 20, 40, 15, 38, 12, 44, 5, 43],
    [-17, 21, -10, 35, 10, 37, 32, 31, 35, 28, 43, 12, 51, 12, 40, -5, 40, -15, 33, -26, 20, -35, 15, -28, 12, -5, 8, 4, -8, 5, -15, 12],
    [28, 41, 40, 55, 40, 67, 60, 70, 80, 73, 110, 76, 140, 72, 170, 68, 180, 65, 160, 58, 140, 52, 135, 43, 122, 40, 120, 30, 110, 20, 106, 10, 100, 13, 98, 8, 92, 22, 80, 15, 77, 8, 72, 20, 66, 25, 57, 25, 52, 15, 43, 12, 35, 28, 36, 36],
    [114, -22, 122, -17, 130, -12, 137, -12, 142, -11, 146, -19, 153, -26, 150, -37, 140, -38, 131, -31, 115, -34],
    [-5, 50, 1, 51, -2, 55, -5, 58, -6, 55], [130, 31, 141, 36, 142, 43, 136, 37], [44, -13, 50, -16, 47, -25, 44, -20],
    [-180, -72, 180, -72, 180, -90, -180, -90],
  ];
  function drawWorld(g, x, y, w, h, land, sea, line) {
    g.fillStyle = sea; g.fillRect(x, y, w, h);
    if (line) { g.strokeStyle = line; g.lineWidth = 1.5; for (var lo = -150; lo <= 150; lo += 30) { g.beginPath(); g.moveTo(x + ((lo + 180) / 360) * w, y); g.lineTo(x + ((lo + 180) / 360) * w, y + h); g.stroke(); } for (var la = -60; la <= 60; la += 30) { g.beginPath(); g.moveTo(x, y + ((90 - la) / 180) * h); g.lineTo(x + w, y + ((90 - la) / 180) * h); g.stroke(); } }
    g.fillStyle = land;
    CONT.forEach(function (c) { g.beginPath(); for (var i = 0; i < c.length; i += 2) { var px = x + ((c[i] + 180) / 360) * w, py = y + ((90 - c[i + 1]) / 180) * h; if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.closePath(); g.fill(); });
  }
  // shared textures
  function woodTex() {
    return stex("wood", 512, 512, function (g, w, h) {
      var rows = 8, rh = h / rows;
      for (var r = 0; r < rows; r++) {
        var off = (r % 2) * 128 + (r * 53) % 97;
        for (var x = -off; x < w; x += 256) {
          var l = 34 + rnd() * 10;
          g.fillStyle = "hsl(28, 38%, " + l + "%)"; g.fillRect(x, r * rh, 256, rh);
          g.strokeStyle = "rgba(40,20,8,.18)"; g.lineWidth = 1;
          for (var k = 0; k < 5; k++) { g.beginPath(); var yy = r * rh + 6 + k * (rh / 5) + rnd() * 3; g.moveTo(x, yy); g.bezierCurveTo(x + 80, yy + 3, x + 170, yy - 3, x + 256, yy + 1); g.stroke(); }
          g.fillStyle = "rgba(20,10,4,.45)"; g.fillRect(x, r * rh, 2, rh);
        }
        g.fillStyle = "rgba(20,10,4,.45)"; g.fillRect(0, r * rh, w, 2);
      }
    });
  }
  function concreteTex() {
    return stex("concrete", 256, 256, function (g, w, h) {
      g.fillStyle = "#b9b6b0"; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 1400; i++) { g.fillStyle = "rgba(" + (rnd() < 0.5 ? "60,58,55" : "240,238,232") + "," + (0.04 + rnd() * 0.06) + ")"; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 5, 2 + rnd() * 5); }
      g.strokeStyle = "rgba(60,58,55,.25)"; g.lineWidth = 2; g.strokeRect(0, 0, w, h);
    });
  }
  function carpetTex() {
    return stex("carpet", 128, 128, function (g, w, h) {
      g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 900; i++) { g.fillStyle = "rgba(0,0,0," + rnd() * 0.07 + ")"; g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); }
    });
  }
  function zelligeTex() {
    return stex("zellige", 512, 512, function (g, w, h) {
      var cols = ["#0f6e6a", "#1d4f91", "#e6dcc8", "#c2410c", "#f2ead8"];
      g.fillStyle = "#f4ecdc"; g.fillRect(0, 0, w, h);
      var s = 128;
      for (var y = 0; y < h; y += s) for (var x = 0; x < w; x += s) {
        var cx = x + s / 2, cy = y + s / 2;
        // eight-point star
        g.beginPath();
        for (var k = 0; k < 16; k++) { var r = k % 2 ? s * 0.25 : s * 0.46, a = (k / 16) * Math.PI * 2; var px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
        g.closePath(); g.fillStyle = cols[((x + y) / s) % 2 ? 0 : 1]; g.fill();
        g.beginPath(); for (var k2 = 0; k2 < 16; k2++) { var r2 = k2 % 2 ? s * 0.12 : s * 0.22, a2 = (k2 / 16) * Math.PI * 2 + Math.PI / 16; var px2 = cx + Math.cos(a2) * r2, py2 = cy + Math.sin(a2) * r2; if (k2) g.lineTo(px2, py2); else g.moveTo(px2, py2); }
        g.closePath(); g.fillStyle = "#f2ead8"; g.fill();
        g.fillStyle = cols[3]; g.beginPath(); g.arc(cx, cy, s * 0.06, 0, Math.PI * 2); g.fill();
        // corner diamonds
        g.fillStyle = "#c2a14a";
        [[x, y], [x + s, y], [x, y + s], [x + s, y + s]].forEach(function (c) { g.beginPath(); g.moveTo(c[0], c[1] - s * 0.1); g.lineTo(c[0] + s * 0.1, c[1]); g.lineTo(c[0], c[1] + s * 0.1); g.lineTo(c[0] - s * 0.1, c[1]); g.closePath(); g.fill(); });
      }
      g.strokeStyle = "rgba(80,60,40,.25)"; g.lineWidth = 2;
      for (var gx = 0; gx <= w; gx += s / 2) { g.beginPath(); g.moveTo(gx, 0); g.lineTo(gx, h); g.stroke(); }
      for (var gy = 0; gy <= h; gy += s / 2) { g.beginPath(); g.moveTo(0, gy); g.lineTo(w, gy); g.stroke(); }
    });
  }
  // screens for the tech floor: spreadsheets, SQL, Python, dashboards and an assistant chat
  function codeAtlasTex() {
    return ctex(1024, 640, function (g) {
      var cw = 256, ch = 160;
      for (var c = 0; c < 16; c++) {
        var x = (c % 4) * cw, y = Math.floor(c / 4) * ch, k = c % 8;
        g.save(); g.beginPath(); g.rect(x, y, cw, ch); g.clip();
        if (k === 0 || k === 4) {
          g.fillStyle = "#ffffff"; g.fillRect(x, y, cw, ch); g.fillStyle = "#1f7a45"; g.fillRect(x, y, cw, 16);
          gridLines(g, x, y + 16, cw, ch - 16, 8, 9, "#d0d7de");
          g.fillStyle = "#1b1d22"; g.font = "9px " + MONO;
          for (var r = 0; r < 9; r++) for (var q2 = 1; q2 < 8; q2++) if (rnd() < 0.75) g.fillText((rnd() * 9000 + 100).toFixed(0), x + q2 * 32 + 2, y + 28 + r * 15.8);
          g.fillStyle = "rgba(31,122,69,.25)"; g.fillRect(x + 64, y + 16 + 15.8 * 3, 96, 15.8);
        } else if (k === 1 || k === 5) {
          g.fillStyle = "#1e1f29"; g.fillRect(x, y, cw, ch);
          var sql = [["SELECT", "#ff79c6"], ["  region, SUM(revenue)", "#f8f8f2"], ["FROM", "#ff79c6"], ["  sales s", "#f8f8f2"], ["JOIN", "#ff79c6"], ["  clients c ON s.id = c.id", "#f8f8f2"], ["GROUP BY", "#ff79c6"], ["  region;", "#f8f8f2"]];
          g.font = "11px " + MONO; sql.forEach(function (l, i) { g.fillStyle = l[1]; g.fillText(l[0], x + 10, y + 20 + i * 17); });
        } else if (k === 2 || k === 6) {
          g.fillStyle = "#0f1720"; g.fillRect(x, y, cw, ch);
          var py = [["import pandas as pd", "#7dd3fc"], ["df = pd.read_csv('px.csv')", "#e5e7eb"], ["r = df.pct_change()", "#e5e7eb"], ["vol = r.std() * 252**.5", "#e5e7eb"], ["", ""], ["def sharpe(r, rf):", "#c4b5fd"], ["  return (r.mean()-rf)/r.std()", "#e5e7eb"], ["print(vol.round(3))", "#86efac"]];
          g.font = "11px " + MONO; py.forEach(function (l, i) { g.fillStyle = l[1]; g.fillText(l[0], x + 10, y + 20 + i * 17); });
        } else if (k === 3) {
          g.fillStyle = "#f6f7fb"; g.fillRect(x, y, cw, ch);
          g.fillStyle = "#f2c811"; g.fillRect(x, y, cw, 14);
          for (var t = 0; t < 3; t++) { g.fillStyle = "#ffffff"; g.fillRect(x + 8 + t * 82, y + 20, 76, 34); g.fillStyle = "#1b1d22"; g.font = "bold 14px " + SANS; g.fillText(["4.2M", "18%", "312"][t], x + 14 + t * 82, y + 44); }
          plotBars(g, x + 8, y + 62, 120, 90, [0.4, 0.7, 0.55, 0.9, 0.65, 0.8], "#3b82f6");
          plotPie(g, x + 192, y + 106, 40, [5, 3, 2], ["#3b82f6", "#f2c811", "#ef4444"], 0.5, "#f6f7fb");
        } else {
          g.fillStyle = "#f7f7f8"; g.fillRect(x, y, cw, ch);
          g.fillStyle = "#e4e7ec"; rrect(g, x + 90, y + 12, 155, 30, 10); g.fill();
          g.fillStyle = "#ffffff"; rrect(g, x + 10, y + 50, 200, 70, 10); g.fill();
          g.fillStyle = "#9aa0a7"; for (var ln = 0; ln < 4; ln++) g.fillRect(x + 20, y + 62 + ln * 14, 150 - ln * 18, 6);
          g.fillStyle = "#1b1d22"; for (var ln2 = 0; ln2 < 2; ln2++) g.fillRect(x + 100, y + 22 + ln2 * 10, 120 - ln2 * 40, 5);
          g.strokeStyle = "#c9ccd2"; rrect(g, x + 10, y + 128, 236, 24, 12); g.stroke();
        }
        g.restore();
      }
    });
  }

  // glowing sign text with a soft halo
  var _mc = null;
  function neon(R, text, x, y, z, h, col, o) {
    o = o || {};
    _mc = _mc || document.createElement("canvas").getContext("2d");
    var font = (o.w || 600) + " 120px " + (o.f || SANS);
    _mc.font = font;
    var tw = Math.ceil(_mc.measureText(text).width) + 140, th = 200;
    var t = rtex(R, tw, th, function (g) {
      g.font = font; g.textAlign = "center"; g.textBaseline = "middle";
      g.shadowColor = col; g.shadowBlur = 34; g.fillStyle = col; g.fillText(text, tw / 2, th / 2 + 6); g.fillText(text, tw / 2, th / 2 + 6);
      g.shadowBlur = 8; g.globalAlpha = 0.8; g.fillStyle = "#ffffff"; g.fillText(text, tw / 2, th / 2 + 6);
    });
    var m = new T.Mesh(new T.PlaneGeometry((h * tw) / th, h), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
    m.position.set(x, y, z == null ? -HD + 0.5 : z); m.rotation.y = o.ry || 0; m.renderOrder = 4;
    return m;
  }
  // a pie slice or ring sector, extruded upwards from y
  function wedge(r, h, a0, a1, x, y, z, c, r0) {
    var s = new T.Shape();
    if (r0) { s.absarc(0, 0, r, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); }
    else { s.moveTo(0, 0); s.absarc(0, 0, r, a0, a1, false); s.lineTo(0, 0); }
    var g = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: Math.max(3, Math.ceil((a1 - a0) * 10)) });
    g.rotateX(-Math.PI / 2);
    return P(g, c, mat(x, y, z));
  }
  // a wall with horseshoe arches cut out, w wide and h tall, n openings
  function archWall(w, h, n, ow, oh, c, x, y, z, d) {
    var s = new T.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
    for (var i = 0; i < n; i++) {
      var cx = -w / 2 + (w / n) * (i + 0.5), r = ow * 0.58, yc = oh - r, k = Math.sqrt(r * r - (ow / 2) * (ow / 2)), a = Math.atan2(k, ow / 2);
      var hp = new T.Path();
      hp.moveTo(cx - ow / 2, 0.001); hp.lineTo(cx - ow / 2, yc - k); hp.absarc(cx, yc, r, Math.PI + a, -a, true); hp.lineTo(cx + ow / 2, 0.001); hp.lineTo(cx - ow / 2, 0.001);
      s.holes.push(hp);
    }
    var g = new T.ExtrudeGeometry(s, { depth: d || 0.25, bevelEnabled: false, curveSegments: 18 });
    return P(g, c, mat(x, y, z));
  }
  function gear(r, th, teeth, c) {
    var p = [C(r, r, th, 0, 0, 0, c, 28, Math.PI / 2), C(r * 0.3, r * 0.3, th + 0.08, 0, 0, 0, mixc(c, "#000", 0.3), 16, Math.PI / 2)];
    for (var i = 0; i < teeth; i++) { var a = (i / teeth) * Math.PI * 2; p.push(B(r * 0.22, r * 0.24, th, Math.cos(a) * (r + r * 0.1), Math.sin(a) * (r + r * 0.1), 0, c, 0, 0, a)); }
    for (var k = 0; k < 5; k++) { var b = (k / 5) * Math.PI * 2; p.push(B(r * 0.24, r * 0.24, th + 0.02, Math.cos(b) * r * 0.62, Math.sin(b) * r * 0.62, 0, mixc(c, "#000", 0.45))); }
    return p;
  }
  function matD() {
    if (!MAT.vcD) { MAT.vcD = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.02, side: T.DoubleSide }); MAT.vcD.userData.shared = true; }
    return MAT.vcD;
  }
  function matT() {
    if (!MAT.vcT) { MAT.vcT = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.4, depthWrite: false }); MAT.vcT.userData.shared = true; }
    return MAT.vcT;
  }
  // rows of desks: list of [x, z, ry, deskOptions, seatPerson, arms]
  function desks(R, list, o, t1, t2, atlas) {
    o = o || {};
    var dp = [], ds = [], pp = [];
    list.forEach(function (a) {
      var d = desk(a[0], a[1], a[2] || 0, Object.assign({}, o, a[3] || {}));
      if (o.y) { var ym = mat(0, o.y, 0); xf(d.p, ym); d.s.forEach(function (q2) { q2.m = ym.clone().multiply(q2.m); }); }
      dp = dp.concat(d.p); ds = ds.concat(d.s);
      if (t2 != null && a[4] !== false) pp = pp.concat(atDesk(a[0], a[1], a[2] || 0, a[5] || (rnd() < 0.18 ? "phone" : "type"), Object.assign({}, o.person, o.y ? { y: o.y } : {})));
    });
    R.m(t1, dp);
    if (ds.length) R.stage(t1 + 0.02, screens(ds, atlas || "atlas"));
    if (pp.length) R.m(t2, pp);
  }
  // chairs for the furniture stage, and the people who sit on them later
  function chairs(list, c) { var p = []; list.forEach(function (a) { p = p.concat(chair(a[0], a[1], a[2] || 0, a[4] || c)); }); return p; }
  function sitters(list, o) { var p = []; list.forEach(function (a) { p = p.concat(person(Object.assign({ x: a[0], z: a[1], ry: a[2] || 0, seated: true, arms: a[3] || "down" }, o || {}, typeof a[4] === "object" ? a[4] : {}, a[5] || {}))); }); return p; }
  function standers(list, o) { var p = []; list.forEach(function (a) { p = p.concat(person(Object.assign({ x: a[0], z: a[1], ry: a[2] || 0, arms: a[3] || "down" }, o || {}, a[4] || {}))); }); return p; }
  function spin(R, obj, axis, speed) { R.anim.push(function (dt) { obj.rotation[axis] += dt * speed; }); return obj; }
  function grp(parts, m, cast) { var g = new T.Group(); g.add(mesh(parts, m || MAT.vc, cast !== false, true)); return g; }

  // a thin cylinder between two points: chains, strings, pipes, tripod legs
  function rod(a, b, r, c, seg) {
    var v = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = v.length();
    var m = new T.Matrix4().compose(new T.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()), new T.Vector3(1, 1, 1));
    return P(new T.CylinderGeometry(r, r, L, seg || 6), c, m);
  }
  function tilesTex() {
    return stex("tiles", 256, 256, function (g, w, h) {
      g.fillStyle = "#c9cbd0"; g.fillRect(0, 0, w, h);
      for (var y = 0; y < 2; y++) for (var x = 0; x < 2; x++) { g.fillStyle = (x + y) % 2 ? "#f2f2f0" : "#eceef0"; g.fillRect(x * 128 + 2, y * 128 + 2, 124, 124); }
    });
  }
  function corkTex(R, w, h, draw) {
    return rtex(R, w, h, function (g) {
      g.fillStyle = "#b7895a"; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 2600; i++) { g.fillStyle = "rgba(" + (rnd() < 0.5 ? "90,55,25" : "230,190,140") + "," + (0.15 + rnd() * 0.3) + ")"; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 2 + rnd() * 3); }
      draw(g, w, h);
    });
  }
  function note(g, x, y, w, h, bg, lines, rot) {
    g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(rot || 0);
    g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 10; g.shadowOffsetY = 4;
    g.fillStyle = bg; g.fillRect(-w / 2, -h / 2, w, h); g.shadowColor = "transparent";
    g.fillStyle = "rgba(40,40,50,.55)";
    for (var i = 0; i < (lines || 4); i++) g.fillRect(-w / 2 + 14, -h / 2 + 22 + i * 18, (w - 28) * (0.55 + ((i * 37) % 40) / 100), 6);
    g.restore();
  }
  function pin(g, x, y, c) { g.fillStyle = c || "#d62828"; g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); g.fillStyle = "rgba(255,255,255,.6)"; g.beginPath(); g.arc(x - 3, y - 3, 3, 0, Math.PI * 2); g.fill(); }
  function gauge(g, cx, cy, r, v, label, val, dark) {
    var a0 = Math.PI, a1 = Math.PI * 2, n = 24;
    for (var i = 0; i < n; i++) {
      var t = i / n; g.strokeStyle = "hsl(" + (130 - t * 130) + ",70%," + (dark ? 50 : 45) + "%)"; g.lineWidth = r * 0.2;
      g.beginPath(); g.arc(cx, cy, r, a0 + t * Math.PI + 0.01, a0 + (t + 1 / n) * Math.PI - 0.01); g.stroke();
    }
    var a = a0 + v * Math.PI;
    g.strokeStyle = dark ? "#ffffff" : "#1b1d22"; g.lineWidth = 6; g.lineCap = "round";
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86); g.stroke();
    g.fillStyle = dark ? "#ffffff" : "#1b1d22"; g.beginPath(); g.arc(cx, cy, 10, 0, Math.PI * 2); g.fill();
    tx(g, label, cx, cy + 40, r * 0.24, dark ? "#a9b6d6" : "#555", { a: "center", f: MONO });
    tx(g, val, cx, cy - r * 0.28, r * 0.34, dark ? "#ffffff" : "#1b1d22", { a: "center", w: 700 });
  }

  function placard(R, text, x, y, z, ry, w) {
    w = w || 0.7;
    var t = rtex(R, 512, 140, function (g, cw, ch) { fillBg(g, cw, ch, "#fbfaf5"); tx(g, text, cw / 2, 88, 48, "#1b1d22", { a: "center", f: SERIF }); });
    var m = new T.Mesh(new T.PlaneGeometry(w, w * 0.27), new T.MeshStandardMaterial({ map: t, roughness: 0.8 }));
    m.position.set(x, y, z); m.rotation.y = ry || 0;
    return m;
  }

  /* ================= floors 1 to 10 ================= */
  var LEDGER = ["#7a2e22", "#1f3d6e", "#2f5d3a", "#5b3a22", "#c9a24f", "#e9dfc8", "#3a2a1f", "#8a1c2b"];
  var BINDERS = ["#1f4e8a", "#f4f1ea", "#e85d75", "#2f5d3a", "#f6c344", "#5b2a86", "#9aa0a7"];
  var BOOKS = ["#6b1f24", "#23395b", "#2f4f3a", "#8a6a2a", "#4a2f1b", "#ddd2bb", "#5b3a5e"];
  var Z0 = -HD + 0.62; // shelves against the back wall

  /* ---- 1. Accounting foundations: archive with ledgers and a balance scale ---- */
  function buildAccounting(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: woodTex(), rep: [6, 4], wall: "#efe4cf", panels: 2.2, lights: "panels", lightC: "#fff1d6", rug: [9, 6, "#7a2e22", 0, 1.8], stripe: c });
    R.stage(0.06, board(R, 7.4, 2.5, function (g, w, h) {
      paperPanel(g, w, h, "Every debit has a credit", c, "GENERAL LEDGER");
      [["Cash", ["1 500", "400"], ["300"]], ["Revenue", [], ["1 900"]], ["Equipment", ["2 400"], []], ["Payables", ["250"], ["900"]]].forEach(function (a, i) {
        var x = 70 + i * 270, y = 160;
        tx(g, a[0], x + 115, y, 34, "#1b1d22", { a: "center", w: 600 });
        g.fillStyle = "#1b1d22"; g.fillRect(x, y + 14, 230, 5); g.fillRect(x + 113, y + 14, 5, 150);
        tx(g, "Dr", x + 6, y + 46, 20, "#9a6b17", { f: MONO }); tx(g, "Cr", x + 224, y + 46, 20, "#9a6b17", { a: "right", f: MONO });
        a[1].forEach(function (v, k) { tx(g, v, x + 104, y + 88 + k * 36, 28, "#1b1d22", { a: "right", f: MONO }); });
        a[2].forEach(function (v, k) { tx(g, v, x + 224, y + 88 + k * 36, 28, "#1b1d22", { a: "right", f: MONO }); });
      });
      tx(g, "Assets = Liabilities + Equity", w / 2, h - 26, 32, "#9a6b17", { a: "center", f: SERIF });
    }, { x: -1, paper: true, frame: "#6b4a2f" }));
    var sh = [];
    [-11.4, -7.4, 6.2, 10.2].forEach(function (x) { sh = sh.concat(shelf(x, Z0, 0, 3.6, 3.3, "#5b3a22", LEDGER)); });
    R.m(0.12, sh);
    var rows = [];
    [-4.2, -0.6].forEach(function (z) { rows = rows.concat(shelf(-12.6, z, Math.PI / 2, 3.0, 2.4, "#6b4a2f", LEDGER)); });
    rows = rows.concat(cabinet(-12.8, 3.6, Math.PI / 2, 2.2, 1.25, 0.6, "#6b4a2f", 5));
    R.m(0.2, rows);
    // reading tables with banker's lamps and open ledgers
    var tb = [], em = [];
    [-4.6, 3.4].forEach(function (x) {
      tb = tb.concat(table(x, -5.3, 4.4, 1.2, "#6b4a2f", "#4a3222"));
      [-1.4, 0, 1.4].forEach(function (o) { var L = lampDesk(x + o + 0.45, 0.79, -5.65); tb = tb.concat(L.p); em = em.concat(L.e); });
      [-1.4, 0, 1.4].forEach(function (o) { tb.push(B(0.3, 0.025, 0.42, x + o - 0.16, 0.8, -5.1, "#f4ecd8", 0, 0, 0.07), B(0.3, 0.025, 0.42, x + o + 0.16, 0.8, -5.1, "#f4ecd8", 0, 0, -0.07)); });
      tb = tb.concat(stack(x + 1.9, 0.79, -5.4, 5, 0.32, 0.24, LEDGER, 0.2));
    });
    tb = tb.concat(chairs([[-6, -6.2, 0], [-4.6, -6.2, 0], [-3.2, -6.2, 0], [2, -6.2, 0], [3.4, -6.2, 0], [4.8, -6.2, 0]], "#5a1f24"));
    var tg = grp(tb); tg.add(mesh(em, MAT.vcE, false, false)); R.stage(0.28, tg);
    // lectern with the giant open ledger
    var lp = rtex(R, 512, 360, function (g, w, h) {
      g.fillStyle = "#f6eedb"; g.fillRect(0, 0, w, h); g.fillStyle = "#c9b48a"; g.fillRect(w / 2 - 2, 0, 4, h);
      g.strokeStyle = "rgba(60,90,150,.35)"; g.lineWidth = 1.5;
      for (var y = 30; y < h; y += 22) { g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y); g.stroke(); }
      g.strokeStyle = "rgba(170,40,40,.45)"; [70, 190, 326, 446].forEach(function (x) { g.beginPath(); g.moveTo(x, 10); g.lineTo(x, h - 10); g.stroke(); });
      g.font = "16px " + MONO; g.fillStyle = "#2a2a35";
      for (var r = 0; r < 14; r++) { g.fillText((1000 + ((r * 377) % 900)).toString(), 196 + (r % 3) * 4, 48 + r * 22); g.fillText((200 + ((r * 513) % 800)).toString(), 452, 48 + r * 22); }
    });
    var lec = grp([B(0.7, 1.0, 0.5, 0, 0.5, 0, "#5b3a22"), B(1.5, 0.06, 1.0, 0, 1.08, 0, "#4a3222", 0, 0.3), B(0.9, 0.08, 0.7, 0, 0.04, 0, "#3a2a1f")]);
    var pg = new T.Mesh(new T.PlaneGeometry(1.4, 0.95), new T.MeshStandardMaterial({ map: lp, roughness: 0.9 }));
    pg.position.set(0, 1.12, 0); pg.rotation.x = -Math.PI / 2 + 0.3; lec.add(pg);
    lec.position.set(-1.2, 0, 2.6); lec.rotation.y = -0.25;
    R.stage(0.36, lec);
    // centrepiece: the brass balance scale, perfectly level
    var sc = [C(1.0, 1.15, 0.5, 0, 0.25, 0, "#e9e3d8", 28), C(0.55, 0.7, 0.3, 0, 0.65, 0, "#c9a24f", 24), C(0.08, 0.11, 2.3, 0, 1.95, 0, "#c9a24f", 12), Sp(0.17, 0, 3.15, 0, "#e0bf5f"), B(3.4, 0.09, 0.12, 0, 3.0, 0, "#c9a24f"), C(0.03, 0.1, 0.3, 0, 3.3, 0, "#c9a24f", 8)];
    [-1.6, 1.6].forEach(function (x, side) {
      sc.push(Sp(0.07, x, 3.0, 0, "#e0bf5f"));
      for (var k = 0; k < 3; k++) { var a = k * 2.094 + 0.5; sc.push(rod([x, 2.98, 0], [x + Math.cos(a) * 0.48, 1.86, Math.sin(a) * 0.48], 0.012, "#b08d4a", 4)); }
      sc.push(C(0.55, 0.42, 0.1, x, 1.82, 0, "#c9a24f", 24));
      if (!side) { for (var b = 0; b < 3; b++) sc.push(B(0.46 - b * 0.1, 0.16, 0.24, x, 1.95 + b * 0.16, 0, "#e8b93a")); }
      else { sc.push(B(0.34, 0.42, 0.3, x - 0.12, 2.08, -0.04, "#1f3d6e"), B(0.24, 0.3, 0.24, x + 0.2, 2.02, 0.08, "#2f5d3a")); }
    });
    R.m(0.46, xf(sc, mat(7.6, 0, 0.4, 0, -0.35, 0)), MAT.vcM);
    R.m(0.55, sitters([[-6, -6.2, 0, "type"], [-4.6, -6.2, 0, "type"], [2, -6.2, 0, "type"], [4.8, -6.2, 0, "type"]]));
    R.m(0.68, sitters([[-3.2, -6.2, 0, "type"], [3.4, -6.2, 0, "phone"]]));
    R.m(0.8, standers([[-7.4, -7.3, Math.PI, "point"], [6.4, -7.3, Math.PI, "hold", { holdC: "#7a2e22" }], [5.4, 2.0, 2.2, "down"], [-0.4, 3.6, 2.6, "hold", { holdC: "#1f3d6e" }], [-11.2, -2.4, -Math.PI / 2, "point"]]));
    R.m(0.9, [].concat(plant(-hw + 1.1, 7.6, 1.3), plant(hw - 1.1, 7.6, 1.3), plant(hw - 1.1, -6.2, 1.1),
      B(0.6, 2.3, 0.4, 12.2, 1.15, -5.6, "#4a2f1b"), C(0.22, 0.22, 0.04, 12.2, 1.85, -5.38, "#f4ecd8", 20, Math.PI / 2), C(0.015, 0.015, 0.7, 12.2, 1.05, -5.36, "#c9a24f", 4)));
    R.stage(1, neon(R, "Balanced", -1, 3.48, -HD + 0.5, 0.42, "#ffcf5a"));
    return R;
  }

  /* ---- 2. Financial statements: a gallery of the three statements ---- */
  function buildStatements(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: concreteTex(), rep: [7, 4.5], rough: 0.32, wall: "#f6f3ee", lights: "spots", lightC: "#fff3e0", stripe: c });
    function rows(g, list, y0, w) {
      list.forEach(function (r, i) {
        var y = y0 + i * 38, b = r[2];
        if (b) { g.fillStyle = "rgba(0,0,0,.08)"; g.fillRect(40, y - 28, w - 80, 36); }
        tx(g, r[0], 56, y, 26, "#1b1d22", { w: b ? 700 : 400 }); tx(g, r[1], w - 56, y, 26, "#1b1d22", { a: "right", f: MONO, w: b ? 700 : 400 });
      });
    }
    var bw = 5.4, bh = 2.7;
    staged(R, 0.06, [
      board(R, bw, bh, function (g, w, h) {
        paperPanel(g, w, h, "Balance sheet", c, "31 DEC");
        var half = w / 2;
        tx(g, "Assets", 56, 150, 28, "#9a4a10", { w: 700 }); tx(g, "Liabilities & equity", half + 20, 150, 28, "#9a4a10", { w: 700 });
        [["Cash", "1 200"], ["Receivables", "2 300"], ["Inventory", "1 800"], ["PP&E", "6 700"], ["Total", "12 000"]].forEach(function (r, i) { var y = 196 + i * 40; tx(g, r[0], 56, y, 25, "#1b1d22", { w: i === 4 ? 700 : 400 }); tx(g, r[1], half - 30, y, 25, "#1b1d22", { a: "right", f: MONO }); });
        [["Payables", "1 900"], ["Debt", "4 100"], ["Equity", "6 000"], ["", ""], ["Total", "12 000"]].forEach(function (r, i) { var y = 196 + i * 40; tx(g, r[0], half + 20, y, 25, "#1b1d22", { w: i === 4 ? 700 : 400 }); tx(g, r[1], w - 56, y, 25, "#1b1d22", { a: "right", f: MONO }); });
        g.fillStyle = "#1b1d22"; g.fillRect(half - 2, 130, 4, 260);
      }, { x: -8.6, paper: true, frame: "#2a2a2a" }),
      board(R, bw, bh, function (g, w, h) {
        paperPanel(g, w, h, "Income statement", c, "FY 2026");
        rows(g, [["Revenue", "10 000"], ["Cost of sales", "(4 000)"], ["Gross profit", "6 000", 1], ["Operating expenses", "(2 500)"], ["EBIT", "3 500", 1], ["Interest and tax", "(1 300)"], ["Net income", "2 200", 1]], 160, w);
      }, { x: 0, paper: true, frame: "#2a2a2a" }),
      board(R, bw, bh, function (g, w, h) {
        paperPanel(g, w, h, "Cash flow statement", c, "FY 2026");
        rows(g, [["Operating", "3 100"], ["Investing", "(1 900)"], ["Financing", "(600)"], ["Net change in cash", "600", 1]], 160, w);
        plotBars(g, 80, 330, w - 160, 120, [0.95, 0.58, 0.2, 0.18], ["#16a34a", "#dc2626", "#dc2626", c], 0.35);
      }, { x: 8.6, paper: true, frame: "#2a2a2a" }),
    ]);
    // gallery benches and plinths
    var fu = [];
    [-8.6, 8.6, 0].forEach(function (x) {
      fu.push(B(2.6, 0.08, 0.62, x, 0.46, -4.6, "#3a2a1f"), B(0.08, 0.42, 0.5, x - 1.1, 0.21, -4.6, "#1b1d22"), B(0.08, 0.42, 0.5, x + 1.1, 0.21, -4.6, "#1b1d22"));
    });
    R.m(0.2, fu);
    var pl = [];
    [[-11, 4.2], [11, 4.2], [-11, -1.6]].forEach(function (a) { pl.push(B(1.0, 1.0, 1.0, a[0], 0.5, a[1], "#f4f1ec")); });
    for (var k = 0; k < 7; k++) pl.push(C(0.22, 0.22, 0.07, -11 + (k % 2) * 0.03, 1.04 + k * 0.075, 4.2, "#e0b43c", 24));
    for (var k2 = 0; k2 < 4; k2++) for (var k3 = 0; k3 < 3 - (k2 % 2); k3++) pl.push(B(0.5, 0.12, 0.24, 11 - 0.25 + k3 * 0.26 * (k2 % 2 ? 1 : 0.9), 1.06 + k2 * 0.12, 4.2 + (k3 - 1) * 0.04, "#4f9a5b"));
    pl.push(Sp(0.36, -11, 1.36, -1.6, c, 1, 1, 1, 18));
    R.m(0.32, pl, MAT.vcG);
    // centrepiece: a 3D waterfall from revenue to net income
    var wf = [B(7.8, 0.22, 1.5, 0, 0.11, 0, "#2b2d31")], s = 0.24, steps = [[10, 0, "#16a34a"], [-4, 10, "#dc2626"], [6, 0, "#64748b"], [-2.5, 6, "#dc2626"], [3.5, 0, "#64748b"], [-0.5, 3.5, "#dc2626"], [-0.8, 3, "#dc2626"], [2.2, 0, "#e0b43c"]];
    steps.forEach(function (st, i) {
      var v = Math.abs(st[0]), y0 = st[0] < 0 ? st[1] + st[0] : st[1];
      wf.push(B(0.62, v * s, 0.62, -3.15 + i * 0.9, 0.22 + y0 * s + (v * s) / 2, 0, st[2]));
      if (i < steps.length - 1) wf.push(B(0.3, 0.02, 0.04, -2.7 + i * 0.9, 0.22 + (st[0] < 0 ? y0 : y0 + v) * s, 0, "#9aa0a7"));
    });
    var wg = grp(wf, MAT.vcG);
    var lab = rtex(R, 1560, 60, function (g, w, h) { g.fillStyle = "#2b2d31"; g.fillRect(0, 0, w, h); ["Revenue", "COGS", "Gross", "Opex", "EBIT", "Interest", "Tax", "Net"].forEach(function (t, i) { tx(g, t, 150 + i * 180, 42, 30, "#e7e5e4", { a: "center", f: MONO }); }); });
    var lm = new T.Mesh(new T.PlaneGeometry(7.8, 0.3), new T.MeshBasicMaterial({ map: lab })); lm.position.set(0, 0.11, 0.76); wg.add(lm);
    wg.position.set(0, 0, 1.4);
    R.stage(0.46, wg);
    R.m(0.55, sitters([[-9.3, -4.6, Math.PI], [-7.9, -4.6, Math.PI, "hold"], [8.2, -4.6, Math.PI]]));
    R.m(0.66, sitters([[-0.5, -4.6, Math.PI, "hold", {}, { holdC: c }], [9.3, -4.6, Math.PI]]));
    R.m(0.8, standers([[-4.4, -6.8, Math.PI + 0.3, "point"], [4.2, -6.4, Math.PI - 0.4, "down"], [3.8, 3.2, -0.6, "hold", { holdC: "#1b1d22" }], [-4.6, 2.8, 0.8, "down"], [-2.6, 3.4, -2.4, "point"], [12.0, -3.0, -1.8, "down"]]));
    // rope barriers and picture lights
    var rb = [], pe = [];
    [-12, -10.2, -7, -5.2, -3, -1.2, 1.2, 3, 5.2, 7, 10.2, 12].forEach(function (x) { rb.push(C(0.04, 0.04, 0.9, x, 0.45, -6.9, "#c9a24f", 8), C(0.16, 0.18, 0.05, x, 0.03, -6.9, "#c9a24f", 12)); });
    [-11.1, -6.1, -2.1, 2.1, 6.1, 11.1].forEach(function (x, i) { if (i % 2 === 0) rb.push(B(5.0, 0.04, 0.04, x + 2.5, 0.82, -6.9, "#8e1b2c")); });
    [-8.6, 0, 8.6].forEach(function (x) { rb.push(B(1.6, 0.06, 0.2, x, 3.42, -HD + 0.6, "#2a2a2a")); pe.push(B(1.4, 0.02, 0.06, x, 3.38, -HD + 0.68, "#fff3d6")); });
    var rg = grp(rb, MAT.vcM); rg.add(mesh(pe, MAT.vcE, false, false)); R.stage(0.9, rg);
    R.m(0.92, [].concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3), plant(hw - 1.1, -1.4, 1.1)));
    R.stage(1, neon(R, "Three statements, one story", 0, 3.58, -HD + 0.52, 0.26, "#ffb066"));
    return R;
  }

  /* ---- 3. Adjustments and IFRS: closing calendar, binders and adjusting entries ---- */
  function buildIfrs(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: carpetTex(), floorC: "#c9b8be", rep: [10, 6], wall: "#f4eef0", panels: 2.6, lights: "rows", stripe: c });
    R.stage(0.06, board(R, 6.6, 2.5, function (g, w, h) {
      paperPanel(g, w, h, "Closing calendar", c, "2026");
      var M = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
      M.forEach(function (m, i) {
        var x = 50 + (i % 6) * 186, y = 130 + Math.floor(i / 6) * 135;
        tx(g, m, x, y + 10, 20, "#9a3b4c", { w: 700, f: MONO });
        for (var d = 0; d < 30; d++) { g.fillStyle = d === 29 ? c : "rgba(0,0,0,.12)"; g.fillRect(x + (d % 7) * 22, y + 22 + Math.floor(d / 7) * 20, 16, 14); }
        if (i === 11) { g.strokeStyle = "#e11d48"; g.lineWidth = 5; g.beginPath(); g.arc(x + 1 * 22 + 8, y + 22 + 4 * 20 + 7, 22, 0, Math.PI * 2); g.stroke(); }
      });
    }, { x: -5.2, paper: true, frame: "#3a2f33" }));
    R.stage(0.1, board(R, 5.2, 2.5, function (g, w, h) {
      paperPanel(g, w, h, "Adjusting entries", c, "31 DEC");
      [["Dr", "Prepaid rent", "1 200"], ["  Cr", "Cash", "1 200"], ["Dr", "Depreciation", "800"], ["  Cr", "Accum. depreciation", "800"], ["Dr", "Revenue", "500"], ["  Cr", "Contract liability", "500"]].forEach(function (r, i) {
        var y = 160 + i * 44;
        tx(g, r[0], 50, y, 26, "#9a3b4c", { f: MONO, w: 700 }); tx(g, r[1], 150, y, 27, "#1b1d22"); tx(g, r[2], w - 50, y, 27, "#1b1d22", { a: "right", f: MONO });
      });
    }, { x: 4.6, paper: true, frame: "#3a2f33" }));
    var sh = [];
    [-11.6, 10.6].forEach(function (x) { sh = sh.concat(shelf(x, Z0, 0, 3.8, 3.3, "#e7e1e3", BINDERS, 0.96)); });
    R.m(0.12, sh);
    desks(R, [[-10.4, -4.6, 0], [-7.8, -4.6, 0], [8.4, -4.6, 0], [11, -4.6, 0]], { top: "#f3f0f1" }, 0.2, 0.55);
    // meeting table with open standards
    var mt = table(0, -2.6, 5.2, 1.9, "#f3f0f1", "#3a2f33");
    mt = mt.concat(chairs([[-1.8, -3.9, 0], [0, -3.9, 0], [1.8, -3.9, 0], [-1.8, -1.3, Math.PI], [0, -1.3, Math.PI], [1.8, -1.3, Math.PI]], "#5c3e48"));
    [-1.8, 0, 1.8].forEach(function (x, i) { mt.push(B(0.32, 0.05, 0.4, x - 0.17, 0.81, -3.0, BINDERS[i], 0, 0, 0.06), B(0.32, 0.05, 0.4, x + 0.17, 0.81, -3.0, BINDERS[i], 0, 0, -0.06), B(0.3, 0.01, 0.36, x, 0.84, -3.0, "#ffffff")); });
    mt = mt.concat(stack(2.2, 0.79, -2.2, 6, 0.3, 0.38, BINDERS, 0.3));
    R.m(0.25, mt);
    // the 31 December flip calendar
    var fc = rtex(R, 400, 460, function (g, w, h) {
      fillBg(g, w, h, "#ffffff"); g.fillStyle = "#e11d48"; g.fillRect(0, 0, w, 120);
      tx(g, "DECEMBER", w / 2, 82, 54, "#ffffff", { a: "center", w: 700 }); tx(g, "31", w / 2, 380, 250, "#1b1d22", { a: "center", w: 700 });
    });
    var cal = grp([B(1.5, 1.8, 0.3, 0, 1.4, 0, "#3a2f33"), B(0.12, 0.5, 0.12, 0, 0.25, 0, "#3a2f33"), C(0.5, 0.55, 0.06, 0, 0.03, 0, "#3a2f33", 18), C(0.03, 0.03, 1.36, 0, 2.31, 0.16, "#c9a24f", 6, 0, Math.PI / 2)]);
    var cm = new T.Mesh(new T.PlaneGeometry(1.36, 1.56), new T.MeshStandardMaterial({ map: fc, roughness: 0.7 })); cm.position.set(0, 1.4, 0.16); cal.add(cm);
    cal.position.set(-8.4, 0, 1.4); cal.rotation.y = 0.35;
    R.stage(0.38, cal);
    // centrepiece: a giant hourglass for accruals and deferrals
    var hg = new T.Group(), hp = [C(0.95, 0.95, 0.16, 0, 0.08, 0, "#5b3a22", 28), C(0.95, 0.95, 0.16, 0, 2.6, 0, "#5b3a22", 28)];
    for (var k = 0; k < 3; k++) { var a = (k / 3) * Math.PI * 2; hp.push(C(0.05, 0.05, 2.44, Math.cos(a) * 0.82, 1.34, Math.sin(a) * 0.82, "#c9a24f", 8)); }
    hp.push(C(0.02, 0.6, 0.55, 0, 0.44, 0, "#f2c26b", 20), C(0.3, 0.02, 0.5, 0, 2.1, 0, "#f2c26b", 20), C(0.012, 0.012, 1.0, 0, 1.0, 0, "#f2c26b", 4));
    hg.add(mesh(hp, MAT.vcG, true, true));
    hg.add(new T.Mesh(merge([C(0.05, 0.7, 1.18, 0, 0.75, 0, "#ffffff", 24), C(0.7, 0.05, 1.18, 0, 1.93, 0, "#ffffff", 24)]), matT()));
    hg.position.set(7.4, 0, 1.6);
    R.stage(0.46, spin(R, hg, "y", 0.25));
    R.m(0.62, sitters([[-1.8, -3.9, 0, "type"], [1.8, -3.9, 0, "type"], [0, -1.3, Math.PI, "hold", {}, { holdC: "#1f4e8a" }]]));
    R.m(0.7, sitters([[0, -3.9, 0, "phone"], [-1.8, -1.3, Math.PI, "type"]]));
    R.m(0.8, standers([[-5.4, -7.3, Math.PI, "point"], [4.6, -7.0, Math.PI, "hold", { holdC: "#e85d75" }], [5.8, 2.4, -0.9, "down"], [-3.6, 2.8, 0.4, "hold", { holdC: "#f6c344" }], [11.6, -2, -1.4, "down"]]));
    R.m(0.9, [].concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3), plant(-hw + 1, -2.6, 1.1), cabinet(-12.6, 4.2, Math.PI / 2, 1.8, 1.1, 0.55, "#e7e1e3", 3)));
    R.stage(1, neon(R, "Year-end closed", 0, 3.5, -HD + 0.52, 0.4, "#ff8fab"));
    return R;
  }

  /* ---- 4. Statement analysis: the ratio lab ---- */
  function buildRatios(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: tilesTex(), rep: [14, 9], rough: 0.25, wall: "#f5f5f4", lights: "panels", lightC: "#f4fbff", stripe: c });
    R.stage(0.06, board(R, 7.2, 2.6, function (g, w, h) {
      screenPanel(g, w, h, "DuPont analysis", c, "ROE TREE");
      function box(x, y, ww, t1, t2, col) { g.fillStyle = "#18233b"; rrect(g, x - ww / 2, y - 44, ww, 88, 12); g.fill(); g.strokeStyle = col; g.lineWidth = 3; g.stroke(); tx(g, t1, x, y - 6, 24, "#9fb0d0", { a: "center", f: MONO }); tx(g, t2, x, y + 30, 34, "#ffffff", { a: "center", w: 700 }); }
      g.strokeStyle = "#4b5a7a"; g.lineWidth = 3;
      [[250, 300], [600, 300], [950, 300]].forEach(function (p) { g.beginPath(); g.moveTo(600, 210); g.lineTo(p[0], p[1] - 44); g.stroke(); });
      box(600, 170, 280, "RETURN ON EQUITY", "18.0%", c);
      box(250, 300, 290, "NET MARGIN", "9.0%", "#22c55e"); box(600, 300, 290, "ASSET TURNOVER", "1.25x", "#38bdf8"); box(950, 300, 290, "EQUITY MULTIPLIER", "1.60x", "#f59e0b");
      tx(g, "×", 425, 312, 44, "#9fb0d0", { a: "center" }); tx(g, "×", 775, 312, 44, "#9fb0d0", { a: "center" });
      tx(g, "net income / revenue", 250, 400, 22, "#7c8bab", { a: "center", f: MONO }); tx(g, "revenue / assets", 600, 400, 22, "#7c8bab", { a: "center", f: MONO }); tx(g, "assets / equity", 950, 400, 22, "#7c8bab", { a: "center", f: MONO });
    }, { x: -4.4 }));
    R.stage(0.1, board(R, 5.4, 2.6, function (g, w, h) {
      screenPanel(g, w, h, "Ratio gauges", c, "LIVE");
      [["CURRENT", "1.8x", 0.62], ["QUICK", "1.1x", 0.48], ["DEBT/EQ", "0.6x", 0.35], ["COVERAGE", "7.2x", 0.78], ["ROA", "11%", 0.66], ["DSO", "42d", 0.42]].forEach(function (a, i) {
        gauge(g, 200 + (i % 3) * 400, 250 + Math.floor(i / 3) * 210, 110, a[2], a[0], a[1], true);
      });
    }, { x: 6.6 }));
    // lab benches with glassware
    var lb = [], gl = [], liq = [];
    [[-5.6, -4.4], [5.6, -4.4]].forEach(function (b) {
      lb.push(B(6.2, 0.06, 1.1, b[0], 0.92, b[1], "#1f2328"), B(6.2, 0.86, 1.0, b[0], 0.45, b[1], "#f4f4f2"));
      for (var k = 0; k < 5; k++) {
        var x = b[0] - 2.6 + k * 1.3, col = ["#22c55e", "#38bdf8", "#f59e0b", "#ef4444", "#a855f7"][k];
        gl.push(C(0.09, 0.09, 0.3, x, 1.1, b[1] - 0.25, "#ffffff", 12), C(0.05, 0.05, 0.36, x + 0.3, 1.13, b[1] - 0.3, "#ffffff", 10));
        liq.push(C(0.08, 0.08, 0.16, x, 1.03, b[1] - 0.25, col, 12), C(0.042, 0.042, 0.2, x + 0.3, 1.05, b[1] - 0.3, col, 10));
        lb.push(B(0.36, 0.05, 0.12, x + 0.42, 0.98, b[1] + 0.1, "#9aa0a7"));
      }
    });
    lb = lb.concat(chairs([[-7.6, -3.3, Math.PI], [-5, -3.3, Math.PI], [-2.8, -3.3, Math.PI], [3.6, -3.3, Math.PI], [6.2, -3.3, Math.PI], [8.4, -3.3, Math.PI]], "#2a2f36"));
    var lg = grp(lb); lg.add(new T.Mesh(merge(gl), matT())); lg.add(mesh(liq, MAT.vcE, false, false));
    R.stage(0.2, lg);
    desks(R, [[-10.8, 0.6, Math.PI / 2], [-10.8, 3.0, Math.PI / 2]], { top: "#f4f4f2", w: 1.5 }, 0.3, 0.62);
    // centrepiece: three giant flasks for liquidity, profitability and leverage
    var fl = new T.Group(), fp = [B(6.4, 0.3, 1.8, 0, 0.15, 0, "#1f2328")], fg = [], fq = [];
    [["#38bdf8", -2.1, 0.55], ["#22c55e", 0, 0.75], ["#f59e0b", 2.1, 0.4]].forEach(function (a) {
      fg.push(C(0.22, 0.9, 1.4, a[1], 1.0, 0, "#ffffff", 24), C(0.22, 0.22, 0.6, a[1], 2.0, 0, "#ffffff", 16));
      fq.push(C(0.9 - 0.68 * a[2], 0.86, 1.36 * a[2], a[1], 0.32 + 0.68 * a[2], 0, a[0], 24));
      fp.push(C(0.26, 0.26, 0.08, a[1], 2.32, 0, "#9aa0a7", 16));
    });
    fl.add(mesh(fp, MAT.vcG, true, true)); fl.add(mesh(fq, MAT.vcE, false, false)); fl.add(new T.Mesh(merge(fg), matT()));
    fl.position.set(4.4, 0, 2.2);
    R.stage(0.46, fl);
    var coat = { top: "#f8f8f6", suit: false };
    R.m(0.55, sitters([[-7.6, -3.3, Math.PI, "type", coat], [-2.8, -3.3, Math.PI, "type", coat], [3.6, -3.3, Math.PI, "type", coat]]));
    R.m(0.66, sitters([[-5, -3.3, Math.PI, "hold", coat, { holdC: "#38bdf8" }], [8.4, -3.3, Math.PI, "type", coat]]));
    R.m(0.8, standers([[-1.2, 1.6, 0.6, "hold", Object.assign({ holdC: "#1b1d22" }, coat)], [1.4, 2.6, -0.4, "point", coat], [-6, -6.6, Math.PI, "point"], [9.6, -1.8, -1.2, "down", coat], [-4.2, 3.2, 1.4, "down"]]));
    // decor: a periodic table of ratios, plants
    R.stage(0.9, board(R, 2.6, 1.6, function (g, w, h) {
      fillBg(g, w, h, "#ffffff");
      tx(g, "The periodic table of ratios", 40, 70, 46, "#1b1d22", { w: 700 });
      var E = ["CR", "QR", "DE", "IC", "ROA", "ROE", "GM", "OM", "NM", "AT", "IT", "DSO", "DIO", "DPO", "EM", "PE", "EV", "FCF"];
      var cols = ["#fde68a", "#bbf7d0", "#bae6fd", "#fecaca", "#ddd6fe"];
      E.forEach(function (e, i) { var x = 40 + (i % 6) * 188, y = 100 + Math.floor(i / 6) * 205; g.fillStyle = cols[i % 5]; g.fillRect(x, y, 176, 190); tx(g, e, x + 88, y + 120, 64, "#1b1d22", { a: "center", w: 700 }); tx(g, String(i + 1), x + 12, y + 36, 26, "#555", { f: MONO }); });
    }, { x: -hw + 0.55, y: 1.9, z: -3.6, ry: Math.PI / 2, paper: true, frame: "#d8d8d8", pw: 1200 }));
    R.m(0.92, [].concat(plant(hw - 1, 7.6, 1.3), plant(-hw + 1, 7.6, 1.3), plant(hw - 1, -6.4, 1.1)));
    R.stage(1, neon(R, "ROE 18%", -4.4, 3.5, -HD + 0.52, 0.42, "#ff6b6b"));
    return R;
  }

  /* ---- 5. CFA statement analysis: the forensic evidence room ---- */
  function buildForensic(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floor: "#2f3238", wall: "#2c303a", lights: "spots", lightC: "#fff1dc", ceil: "#23262d", stripe: c });
    R.stage(0.06, board(R, 8.6, 2.7, function (g, w, h) {
      g.fillStyle = "#b7895a"; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 2200; i++) { g.fillStyle = "rgba(" + (rnd() < 0.5 ? "90,55,25" : "230,190,140") + "," + (0.15 + rnd() * 0.3) + ")"; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 2 + rnd() * 3); }
      var pts = [[150, 120], [420, 90], [700, 150], [960, 110], [260, 300], [560, 290], [860, 300], [1060, 260]];
      g.strokeStyle = "#d62828"; g.lineWidth = 4;
      [[0, 4], [4, 5], [5, 1], [1, 2], [2, 6], [6, 7], [3, 7], [5, 2]].forEach(function (e) { g.beginPath(); g.moveTo(pts[e[0]][0], pts[e[0]][1]); g.lineTo(pts[e[1]][0], pts[e[1]][1]); g.stroke(); });
      pts.forEach(function (p, i) { note(g, p[0] - 80, p[1] - 30, 160, i % 3 ? 120 : 150, i % 4 === 1 ? "#fef08a" : i % 4 === 3 ? "#d9e7ff" : "#f8f6f0", 4, (i % 3 - 1) * 0.06); pin(g, p[0], p[1] - 22); });
      g.save(); g.translate(600, 410); g.rotate(-0.02); g.fillStyle = "#f8f6f0"; g.fillRect(-300, -36, 600, 72); tx(g, "QUALITY OF EARNINGS", 0, 14, 40, "#1b1d22", { a: "center", w: 700, f: MONO }); g.restore();
      g.strokeStyle = "#d62828"; g.lineWidth = 6; g.beginPath(); g.ellipse(860, 300, 120, 90, 0.1, 0, Math.PI * 2); g.stroke();
    }, { x: -2.4, frame: "#5b3a22", paper: true }));
    var fc = [];
    for (var k = 0; k < 4; k++) fc = fc.concat(cabinet(5.8 + k * 1.0, -HD + 0.75, 0, 0.92, 1.4, 0.7, "#6b7280", 4));
    fc = fc.concat(stack(5.8, 1.4, -HD + 0.75, 3, 0.8, 0.5, ["#b8875a", "#a87a4d"]), stack(7.8, 1.4, -HD + 0.75, 2, 0.8, 0.5, ["#b8875a", "#a87a4d"]));
    fc = fc.concat(shelf(-11.4, Z0, 0, 3.6, 3.2, "#4b5563", ["#b8875a", "#a87a4d", "#d6c3a5", "#f4f1ea"], 0.8));
    R.m(0.12, fc);
    // light table with documents
    var lt = [B(4.4, 0.12, 1.8, 0, 0.84, -3.2, "#3a3f47")];
    [[-2, -3.9], [2, -3.9], [-2, -2.5], [2, -2.5]].forEach(function (l) { lt.push(B(0.1, 0.8, 0.1, l[0], 0.4, l[1], "#1f2328")); });
    lt = lt.concat(chairs([[-1.2, -4.5, 0], [1.2, -4.5, 0], [0, -1.8, Math.PI]], "#1f2328"));
    var ltg = grp(lt);
    var docs = [B(4.2, 0.02, 1.6, 0, 0.91, -3.2, "#fbfaf5")];
    ltg.add(mesh(docs, MAT.vcE, false, false));
    var paper = [];
    for (var d = 0; d < 9; d++) paper.push(B(0.3, 0.008, 0.42, -1.6 + d * 0.4, 0.93, -3.2 + (d % 3 - 1) * 0.4, d % 4 ? "#ffffff" : "#ffe9a6", (rnd() - 0.5) * 0.6));
    ltg.add(mesh(paper, MAT.vc, false, true));
    R.stage(0.25, ltg);
    // evidence tables with boxes and red flags
    var et = [].concat(table(-9, -2, 3, 1.2, "#3a3f47", "#1f2328"), table(-9, 1.6, 3, 1.2, "#3a3f47", "#1f2328"));
    [[-9.8, -2], [-8.4, -2.1], [-9.4, 1.6], [-8.2, 1.5]].forEach(function (b, i) { et.push(B(0.6, 0.4, 0.45, b[0], 0.99, b[1], i % 2 ? "#b8875a" : "#a87a4d"), B(0.62, 0.04, 0.47, b[0], 1.2, b[1], "#c99a6a")); });
    [[-7.8, -1.7], [-10.2, 1.9], [1.8, -2.6]].forEach(function (f) { et.push(C(0.008, 0.008, 0.34, f[0], 0.96, f[1], "#1b1d22", 4), B(0.16, 0.1, 0.01, f[0] + 0.08, 1.07, f[1], "#e11d48")); });
    R.m(0.3, et);
    // centrepiece: a magnifying glass over a balance sheet
    var mg = new T.Group();
    mg.add(mesh([P(new T.TorusGeometry(0.95, 0.09, 12, 44), "#c9a24f", mat(0, 2.2, 0)), C(0.07, 0.09, 1.3, 0, 0.9, 0.0, "#4a2f1b", 10, 0, 0.0), C(0.11, 0.11, 0.2, 0, 1.28, 0, "#c9a24f", 12), B(1.6, 0.2, 1.1, 0, 0.1, 0, "#2b2d31"), B(1.3, 0.04, 0.9, 0, 0.22, 0, "#f8f6f0")], MAT.vcM, true, true));
    var lens = new T.Mesh(new T.CircleGeometry(0.9, 40), new T.MeshStandardMaterial({ color: "#cfe8ff", metalness: 0.2, roughness: 0.02, transparent: true, opacity: 0.35, envMapIntensity: 2, side: T.DoubleSide }));
    lens.position.y = 2.2; mg.add(lens);
    mg.position.set(7.2, 0, 1.0); mg.rotation.y = -0.4;
    R.stage(0.46, mg);
    R.anim.push(function (dt, now) { mg.rotation.y = -0.4 + Math.sin(now * 0.5) * 0.25; });
    R.m(0.55, sitters([[-1.2, -4.5, 0, "type"], [1.2, -4.5, 0, "hold"]]));
    R.m(0.68, sitters([[0, -1.8, Math.PI, "type"]]));
    R.m(0.8, standers([[-4.6, -6.9, Math.PI, "point", { top: "#7a5a3a", suit: false }], [-1.2, -6.8, Math.PI + 0.2, "down"], [-9, -0.2, 0.3, "hold", { holdC: "#f8f6f0" }], [4.6, 3.0, -0.9, "phone"], [9.8, -4.6, -2.4, "down"]]));
    var dl = lampDesk(-9.6, 0.79, -2.3, "#1b1d22"), dl2 = lampDesk(-8.4, 0.79, 1.3, "#1b1d22");
    var dg = grp([].concat(dl.p, dl2.p, plant(hw - 1, 7.6, 1.3), plant(-hw + 1, 7.6, 1.3)));
    dg.add(mesh([].concat(dl.e, dl2.e), MAT.vcE, false, false));
    R.stage(0.9, dg);
    R.stage(1, neon(R, "No red flags", -2.4, 3.52, -HD + 0.52, 0.38, "#7dffb0"));
    return R;
  }

  /* ---- 6. Quantitative methods: lab with glowing charts and probability curves ---- */
  function npdf(x, m, s) { return Math.exp(-0.5 * Math.pow((x - m) / s, 2)); }
  function buildQuants(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floor: "#1d1832", wall: "#18142b", lights: "rows", lightC: "#e4dcff", ceil: "#15122a", stripe: c });
    R.stage(0.06, board(R, 8.6, 2.6, function (g, w, h) {
      fillBg(g, w, h, "#0d0a1f", "#15102e");
      gridLines(g, 60, 110, w - 120, h - 170, 12, 6, "rgba(168,85,247,.16)");
      plotFn(g, 60, 110, w - 120, h - 170, function (t) { return 0.92 * npdf(t, 0.5, 0.12); }, "#c084fc", 6, 26);
      plotFn(g, 60, 110, w - 120, h - 170, function (t) { return 0.62 * Math.pow(1 + Math.pow((t - 0.5) / 0.12, 2) / 3, -2); }, "#22d3ee", 4, 18, 90, [12, 10]);
      g.fillStyle = "rgba(192,132,252,.18)"; g.beginPath(); g.moveTo(60 + (w - 120) * 0.62, 110 + h - 170);
      for (var t = 0.62; t <= 1; t += 0.01) g.lineTo(60 + (w - 120) * t, 110 + (h - 170) * (1 - 0.92 * npdf(t, 0.5, 0.12)));
      g.lineTo(60 + (w - 120), 110 + h - 170); g.closePath(); g.fill();
      tx(g, "Normal vs Student's t", 60, 76, 42, "#f3e8ff", { w: 600 });
      tx(g, "z = (x − μ) / σ", w - 60, 76, 40, "#c084fc", { a: "right", f: SERIF });
      tx(g, "95% interval", 60 + (w - 120) * 0.5, h - 40, 26, "#a78bfa", { a: "center", f: MONO });
    }, { x: -1, frame: "#2a1f4a" }));
    // glass formula panes
    var gp = new T.Group();
    gp.add(new T.Mesh(merge([B(2.6, 2.2, 0.04, -11.2, 1.5, -2.4, "#ffffff", 0.7), B(2.6, 2.2, 0.04, 11.0, 1.5, -2.6, "#ffffff", -0.7)]), matT()));
    gp.add(mesh([B(2.7, 0.08, 0.16, -11.2, 0.04, -2.4, "#2a1f4a", 0.7), B(2.7, 0.08, 0.16, 11.0, 0.04, -2.6, "#2a1f4a", -0.7)], MAT.vcM, true, true));
    gp.add(neon(R, "E[X] = Σ x·p(x)", -11.2, 1.9, -2.4 + 0.03, 0.3, "#c084fc", { ry: 0.7, f: SERIF, w: 400 }));
    gp.add(neon(R, "σ² = E[(X − μ)²]", 11.0, 1.9, -2.6 + 0.03, 0.3, "#22d3ee", { ry: -0.7, f: SERIF, w: 400 }));
    gp.add(neon(R, "y = α + βx + ε", -11.2, 1.3, -2.4 + 0.03, 0.26, "#f0abfc", { ry: 0.7, f: SERIF, w: 400 }));
    R.stage(0.12, gp);
    desks(R, [[-9.8, -5.6, 0], [-7.4, -5.6, 0], [6.2, -5.6, 0], [8.6, -5.6, 0], [11, -5.6, 0, {}, false]], { top: "#2b2542", leg: "#120f22", chair: "#2b2542" }, 0.2, 0.55);
    // centrepiece: a glowing histogram with its bell curve
    var hist = new T.Group(), bars = [], N = 21;
    for (var i = 0; i < N; i++) {
      var x = -3.2 + (6.4 * i) / (N - 1), v = npdf(x, 0, 1.05) * 2.1 + 0.04, col = new T.Color("#7c3aed").lerp(new T.Color("#f0abfc"), v / 2.2).getStyle();
      bars.push(B(0.26, v, 0.5, x, 0.3 + v / 2, 0, col));
    }
    hist.add(mesh([B(7.4, 0.3, 1.4, 0, 0.15, 0, "#120f22"), B(7.4, 0.04, 1.42, 0, 0.31, 0, c)], MAT.vcM, true, true));
    hist.add(mesh(bars, MAT.vcE, false, false));
    var pts = [];
    for (var j = 0; j <= 48; j++) { var xx = -3.4 + (6.8 * j) / 48; pts.push(new T.Vector3(xx, 0.42 + npdf(xx, 0, 1.05) * 2.1, 0.32)); }
    hist.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, 0.035, 6), new T.MeshBasicMaterial({ color: "#ffffff" })));
    hist.position.set(0, 0, 0.6);
    R.stage(0.46, hist);
    var dice = new T.Group();
    var dm = mesh([B(0.36, 0.36, 0.36, 0, 0, 0, "#f8f6ff"), Sp(0.04, 0, 0, 0.18, "#1b1d22", 1, 1, 0.3), Sp(0.04, 0.18, 0.08, 0.08, "#1b1d22", 0.3, 1, 1), Sp(0.04, 0.18, -0.08, -0.08, "#1b1d22", 0.3, 1, 1), Sp(0.04, 0.08, 0.18, 0.08, "#1b1d22", 1, 0.3, 1), Sp(0.04, -0.08, 0.18, -0.08, "#1b1d22", 1, 0.3, 1), Sp(0.04, 0, 0.18, 0, "#1b1d22", 1, 0.3, 1)], MAT.vcG, true, true);
    var d1 = dm.clone(), d2 = dm;
    d1.position.set(-0.3, 0, 0); d2.position.set(0.35, 0.2, 0.1);
    dice.add(d1, d2); dice.position.set(6.6, 1.6, 2.4);
    dice.add(mesh([C(0.5, 0.6, 0.9, 0, -1.15, 0, "#2b2542", 18)], MAT.vcM, true, true));
    R.stage(0.4, dice);
    R.anim.push(function (dt, now) { d1.rotation.x += dt * 0.9; d1.rotation.y += dt * 0.6; d2.rotation.y -= dt * 0.8; d2.rotation.z += dt * 0.5; d1.position.y = Math.sin(now * 1.3) * 0.08; d2.position.y = 0.2 + Math.cos(now * 1.1) * 0.08; });
    R.m(0.8, standers([[-4.6, 3.0, 0.5, "point"], [-3.6, 3.6, -2.6, "down"], [4.2, 3.4, -0.4, "hold", { holdC: "#c084fc" }], [-0.8, -6.9, Math.PI, "point"], [9.6, -1.6, -1.8, "phone"]]));
    R.m(0.9, [].concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3), plant(-hw + 1, -6.8, 1.1)));
    R.stage(1, neon(R, "p < 0.05", -1, 3.5, -HD + 0.52, 0.42, "#e9d5ff", { f: SERIF, w: 400 }));
    return R;
  }

  /* ---- 7. Statistics and portfolio theory: observatory with the efficient frontier ---- */
  function buildStats(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floor: "#232046", wall: "#1c1a3a", lights: "spots", lightC: "#e6e0ff", ceil: "#121029", stripe: c });
    R.stage(0.06, board(R, 8.2, 2.7, function (g, w, h) {
      fillBg(g, w, h, "#0b0a1d", "#141233");
      var x0 = 110, y0 = 120, cw = w - 190, ch = h - 200;
      gridLines(g, x0, y0, cw, ch, 8, 5, "rgba(124,58,237,.18)");
      function X(s) { return x0 + ((s - 0.04) / 0.3) * cw; } function Y(r) { return y0 + ch - (r / 0.2) * ch; }
      var smin = 0.09, rmin = 0.06, k = 0.34;
      for (var i = 0; i < 420; i++) { var s = smin + Math.pow(rnd(), 0.8) * 0.24, sp = k * Math.sqrt(Math.max(0, s * s - smin * smin)), r = rmin - sp + rnd() * 2 * sp; g.fillStyle = "rgba(167,139,250," + (0.35 + rnd() * 0.5) + ")"; g.fillRect(X(s) - 3, Y(r) - 3, 6, 6); }
      g.strokeStyle = "#f0abfc"; g.lineWidth = 6; g.shadowColor = "#f0abfc"; g.shadowBlur = 20; g.beginPath();
      for (var s2 = smin; s2 <= 0.33; s2 += 0.002) { var r2 = rmin + k * Math.sqrt(s2 * s2 - smin * smin); if (s2 === smin) g.moveTo(X(s2), Y(r2)); else g.lineTo(X(s2), Y(r2)); }
      g.stroke(); g.shadowBlur = 0;
      var best = 0, bs = smin, rf = 0.02;
      for (var s3 = smin + 0.001; s3 < 0.33; s3 += 0.001) { var sl = (rmin + k * Math.sqrt(s3 * s3 - smin * smin) - rf) / s3; if (sl > best) { best = sl; bs = s3; } }
      g.strokeStyle = "#22d3ee"; g.lineWidth = 4; g.setLineDash([14, 10]); g.beginPath(); g.moveTo(X(0.04), Y(rf + best * 0.04)); g.lineTo(X(0.34), Y(rf + best * 0.34)); g.stroke(); g.setLineDash([]);
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(X(bs), Y(rmin + k * Math.sqrt(bs * bs - smin * smin)), 12, 0, Math.PI * 2); g.fill();
      tx(g, "Efficient frontier", 60, 74, 44, "#f5f3ff", { w: 600 }); tx(g, "capital market line", w - 60, 74, 28, "#22d3ee", { a: "right", f: MONO });
      tx(g, "risk σ →", x0 + cw, y0 + ch + 44, 26, "#a5b4fc", { a: "right", f: MONO }); tx(g, "return", x0 - 10, y0 - 14, 26, "#a5b4fc", { f: MONO });
    }, { x: -3.6, frame: "#2a2752" }));
    desks(R, [[-10.4, -5.4, 0], [-8, -5.4, 0], [5.4, -5.6, 0]], { top: "#2a2752", leg: "#0f0e22", chair: "#2a2752" }, 0.2, 0.55);
    // telescope pointed at the frontier
    var tl = [rod([0, 0, 0.5], [0, 1.25, 0], 0.035, "#c9a24f"), rod([-0.45, 0, -0.25], [0, 1.25, 0], 0.035, "#c9a24f"), rod([0.45, 0, -0.25], [0, 1.25, 0], 0.035, "#c9a24f"), Sp(0.1, 0, 1.28, 0, "#1b1d22"),
      C(0.17, 0.13, 1.9, 0, 1.55, -0.15, "#e9e3d8", 18, -1.05), C(0.19, 0.19, 0.16, 0, 1.94, -0.98, "#c9a24f", 18, -1.05), C(0.05, 0.05, 0.22, 0, 1.12, 0.62, "#1b1d22", 8, -1.05)];
    R.m(0.3, xf(tl, mat(-8.8, 0, 1.4, 0, 0.5, 0)), MAT.vcM);
    // centrepiece: a Galton board turning chance into a bell curve
    var gb = new T.Group(), gp = [B(2.8, 3.2, 0.14, 0, 1.75, -0.08, "#1b1840"), B(3.0, 0.14, 0.4, 0, 0.12, 0, "#5b3a22"), B(0.12, 3.3, 0.34, -1.44, 1.75, 0, "#5b3a22"), B(0.12, 3.3, 0.34, 1.44, 1.75, 0, "#5b3a22"), B(3.0, 0.14, 0.34, 0, 3.4, 0, "#5b3a22"), C(0.02, 0.38, 0.3, 0, 3.1, 0.06, "#5b3a22", 12, Math.PI)];
    var pegs = [], balls = [];
    for (var r = 0; r < 9; r++) for (var k = 0; k <= r; k++) pegs.push(Sp(0.035, (k - r / 2) * 0.24, 2.85 - r * 0.15, 0.06, "#e9e3d8", 1, 1, 1, 6));
    var cnt = [1, 2, 4, 8, 11, 11, 8, 4, 2, 1];
    for (var b = 0; b < 10; b++) {
      var bx = (b - 4.5) * 0.25;
      if (b) gp.push(B(0.025, 1.3, 0.2, bx - 0.125, 0.85, 0.06, "#e9e3d8"));
      for (var s = 0; s < cnt[b]; s++) balls.push(Sp(0.1, bx, 0.3 + s * 0.11, 0.06, s % 3 ? "#a78bfa" : "#f0abfc", 1, 0.55, 0.55, 6));
    }
    gb.add(mesh(gp, MAT.vc, true, true)); gb.add(mesh(pegs, MAT.vcM, false, false)); gb.add(mesh(balls, MAT.vcG, false, false));
    gb.add(new T.Mesh(merge([B(2.76, 3.1, 0.03, 0, 1.75, 0.18)]), matT()));
    gb.position.set(5.6, 0, -1.2); gb.rotation.y = -0.25;
    R.stage(0.46, gb);
    // a small orrery of uncorrelated assets
    var orr = new T.Group(), op = [C(0.5, 0.6, 0.9, 0, 0.45, 0, "#2a2752", 18), C(0.03, 0.03, 0.8, 0, 1.3, 0, "#c9a24f", 6), Sp(0.22, 0, 1.75, 0, "#fde68a")];
    var arms = new T.Group(); arms.position.y = 1.75;
    [[0.7, "#22d3ee"], [1.05, "#f0abfc"], [1.4, "#a3e635"]].forEach(function (a, i) {
      var m = mesh([C(0.008, 0.008, a[0], a[0] / 2, 0, 0, "#c9a24f", 4, 0, Math.PI / 2), Sp(0.09, a[0], 0, 0, a[1])], MAT.vcM, false, false);
      m.rotation.y = i * 2.1; arms.add(m);
    });
    orr.add(mesh(op, MAT.vcM, true, true)); orr.add(arms); orr.position.set(-3.2, 0, 3.4);
    R.stage(0.4, orr);
    R.anim.push(function (dt) { arms.children.forEach(function (m, i) { m.rotation.y += dt * (0.5 - i * 0.12); }); });
    R.m(0.68, sitters([[-6, 1.8, -2.4, "hold", {}, { holdC: "#a78bfa" }]]).concat(chairs([[-6, 1.8, -2.4]], "#2a2752")));
    R.m(0.8, standers([[-8.2, 2.3, 2.6, "down"], [3.6, -0.6, 1.2, "point"], [-0.6, -6.8, Math.PI, "hold", { holdC: "#22d3ee" }], [1.2, 3.6, -0.5, "down"], [9.8, -3.2, -1.6, "phone"]]));
    // starry ceiling
    var st = [];
    for (var i = 0; i < 120; i++) st.push(Sp(0.03 + rnd() * 0.03, (rnd() - 0.5) * (hw * 2 - 1.5), CEIL - 0.12, (rnd() - 0.5) * 16, rnd() < 0.2 ? "#fde68a" : "#ffffff", 1, 0.4, 1, 5));
    var sg = grp([].concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3))); sg.add(mesh(st, MAT.vcE, false, false));
    R.stage(0.9, sg);
    R.stage(1, neon(R, "Diversify", -3.6, 3.52, -HD + 0.52, 0.38, "#d8b4fe"));
    return R;
  }

  /* ---- 8. Economics: giant globe and the central bank's council ---- */
  function buildEcon(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: tex("marble"), rep: [3, 2.6], rough: 0.2, wall: "#e8eef3", panels: 2.8, lights: "panels", stripe: c });
    R.stage(0.06, board(R, 6.2, 2.3, function (g, w, h) {
      screenPanel(g, w, h, "Policy rate", c, "DECISION DAY");
      tx(g, "2.75%", 60, 230, 120, "#ffffff", { w: 700 });
      tx(g, "▼ 25 bp", 60, 290, 40, "#4ade80", { w: 600 });
      var x0 = 520, y0 = 130, cw = w - 580, ch = h - 190;
      gridLines(g, x0, y0, cw, ch, 6, 4, "rgba(255,255,255,.08)");
      var rate = [0.3, 0.3, 0.45, 0.6, 0.75, 0.75, 0.75, 0.68, 0.6, 0.55];
      g.strokeStyle = c; g.lineWidth = 6; g.beginPath(); rate.forEach(function (v, i) { var x = x0 + (cw * i) / (rate.length - 1), y = y0 + ch - v * ch; if (i) { g.lineTo(x, y0 + ch - rate[i - 1] * ch); g.lineTo(x, y); } else g.moveTo(x, y); }); g.stroke();
      plotLine(g, x0, y0, cw, ch, [0.4, 0.62, 0.85, 0.92, 0.8, 0.62, 0.5, 0.44, 0.38, 0.36], "#f97316", 4, 0, [12, 8]);
      tx(g, "rate", x0 + cw, y0 + ch + 36, 22, c, { a: "right", f: MONO }); tx(g, "inflation", x0 + cw - 90, y0 + ch + 36, 22, "#f97316", { a: "right", f: MONO });
    }, { x: 3.6, y: 2.35 }));
    R.stage(0.1, board(R, 3.6, 2.4, function (g, w, h) {
      paperPanel(g, w, h, "Supply & demand", c);
      var x0 = 80, y0 = 140, cw = w - 160, ch = h - 210;
      g.strokeStyle = "#1b1d22"; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, y0 + ch); g.lineTo(x0 + cw, y0 + ch); g.stroke();
      plotFn(g, x0, y0, cw, ch, function (t) { return 0.95 - 0.85 * t; }, "#2563eb", 7);
      plotFn(g, x0, y0, cw, ch, function (t) { return 0.08 + 0.85 * t; }, "#dc2626", 7);
      g.fillStyle = "#1b1d22"; g.beginPath(); g.arc(x0 + cw * 0.512, y0 + ch * (1 - 0.515), 14, 0, Math.PI * 2); g.fill();
      tx(g, "D", x0 + cw - 10, y0 + ch * 0.9, 40, "#2563eb", { w: 700, a: "right" }); tx(g, "S", x0 + cw - 10, y0 + ch * 0.14, 40, "#dc2626", { w: 700, a: "right" });
    }, { x: -9.6, paper: true, frame: "#9aa7b4" }));
    // the council's semicircular desk
    var cx = 3.6, cz = -1.6, dk = [wedge(3.9, 0.74, 0.28, Math.PI - 0.28, cx, 0, cz, "#5b3a22", 3.2), wedge(3.95, 0.05, 0.26, Math.PI - 0.26, cx, 0.74, cz, "#ece6dc", 3.15), wedge(3.22, 0.12, 0.28, Math.PI - 0.28, cx, 0.32, cz, c, 3.19)];
    var seats = [];
    for (var k = 0; k < 7; k++) {
      var a = 0.5 + (k / 6) * (Math.PI - 1.0), sx = cx + Math.cos(a) * 4.35, sz = cz - Math.sin(a) * 4.35, ry = Math.atan2(-Math.cos(a), Math.sin(a));
      dk = dk.concat(chair(sx, sz, ry, "#1f3b5c"));
      var mx = cx + Math.cos(a) * 3.6, mz = cz - Math.sin(a) * 3.6;
      dk.push(B(0.3, 0.1, 0.03, mx, 0.84, mz, "#f8f6f0", ry), C(0.008, 0.008, 0.3, mx + Math.cos(a) * 0.2, 0.92, mz - Math.sin(a) * 0.2, "#1b1d22", 4, -0.4));
      seats.push([sx, sz, ry, k % 3 === 1 ? "type" : "down"]);
    }
    dk.push(C(1.4, 1.4, 0.02, cx, 0.07, cz, "#c9a24f", 40), C(1.2, 1.2, 0.022, cx, 0.071, cz, "#1f3b5c", 40));
    R.m(0.25, dk);
    // centrepiece: the giant globe on a brass stand
    var gt = rtex(R, 1024, 512, function (g, w, h) { drawWorld(g, 0, 0, w, h, "#9bd18b", "#1f5f9e", "rgba(255,255,255,.16)"); });
    var globeG = new T.Group(), gs = [C(0.75, 0.9, 0.18, 0, 0.09, 0, "#3a2a1f", 24), C(0.08, 0.12, 0.7, 0, 0.5, 0, "#c9a24f", 12), P(new T.TorusGeometry(1.42, 0.035, 8, 48, Math.PI), "#c9a24f", mat(0, 2.15, 0, 0, 0, -Math.PI / 2 + 0.41))];
    globeG.add(mesh(gs, MAT.vcM, true, true));
    var spinG = new T.Group(); spinG.position.y = 2.15; spinG.rotation.z = 0.41;
    var globe = new T.Mesh(new T.SphereGeometry(1.32, 40, 28), new T.MeshStandardMaterial({ map: gt, roughness: 0.4, metalness: 0.05 }));
    globe.castShadow = true; spinG.add(globe); globeG.add(spinG);
    globeG.position.set(-6.4, 0, 0.6);
    R.stage(0.46, globeG);
    R.anim.push(function (dt) { globe.rotation.y += dt * 0.2; });
    desks(R, [[-11.4, -5.2, 0], [-8.8, -5.2, 0]], { top: "#ece6dc" }, 0.3, 0.6);
    R.m(0.55, sitters(seats.slice(0, 4)));
    R.m(0.7, sitters(seats.slice(4)));
    R.m(0.8, standers([[-4.4, 2.0, -0.8, "point"], [-8.2, 2.4, 0.9, "down"], [3.6, 3.6, Math.PI, "hold", { holdC: "#1f3b5c" }], [-1.4, -6.6, Math.PI + 0.3, "point"], [10.8, 1.0, -2.2, "phone"]]));
    var fl = [].concat(flag(-12.6, -6.8, "#0ea5e9", "#f8f6f0", "#c9a24f"), flag(12.4, -6.8, "#1f3b5c", "#f8f6f0", "#0ea5e9"), plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3));
    [-11.6, 12.0].forEach(function (x) { fl.push(C(0.3, 0.3, CEIL - 0.3, x, CEIL / 2, -HD + 0.75, "#f4f1ec", 16)); });
    R.m(0.9, fl);
    R.stage(1, neon(R, "Inflation on target", -9.6, 3.42, -HD + 0.52, 0.3, "#7dd3fc"));
    return R;
  }

  /* ---- 9. Ethics: a quiet courtroom library ---- */
  function buildEthics(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: woodTex(), rep: [5, 3.5], wall: "#4a3222", panels: 1.6, panelC: "#3a2618", lights: "none", ceil: "#2e2118", rug: [2.2, 12, "#7a1f2b", 0, 1], skirt: "#2a1a10" });
    var pend = [], pe = [];
    [-9, -4.5, 0, 4.5, 9].forEach(function (x) { [-4, 1.5].forEach(function (z) { var L = pendant(x, z, 2.7, "#2b2f35"); pend = pend.concat(L.p); pe = pe.concat(L.e); }); });
    var pg = grp(pend); pg.add(mesh(pe, MAT.vcE, false, false)); R.stage(0.01, pg);
    R.stage(0.06, board(R, 4.6, 1.8, function (g, w, h) {
      fillBg(g, w, h, "#f6efdc", "#ece0c4");
      g.strokeStyle = "#b08d4a"; g.lineWidth = 8; g.strokeRect(24, 24, w - 48, h - 48);
      tx(g, "Standards of Professional Conduct", w / 2, 110, 50, "#3a2618", { a: "center", f: SERIF });
      ["I  Professionalism", "II  Integrity of capital markets", "III  Duties to clients", "IV  Duties to employers", "V  Investment analysis and actions", "VI  Conflicts of interest", "VII  Responsibilities as a member"].forEach(function (s, i) {
        tx(g, s, 120 + (i > 3 ? 520 : 0), 190 + (i % 4) * 58, 30, "#3a2618", { f: SERIF });
      });
    }, { x: 0, y: 2.6, paper: true, frame: "#b08d4a" }));
    var sh = [];
    [-11.6, -8.0, -4.4, 4.4, 8.0, 11.6].forEach(function (x) { sh = sh.concat(shelf(x, Z0, 0, 3.4, 3.4, "#3a2618", BOOKS, 0.95)); });
    R.m(0.12, sh);
    // judge's bench with the gavel
    var jb = [B(6.4, 0.55, 2.0, 0, 0.275, -7.0, "#3a2618"), B(5.2, 1.3, 0.9, 0, 0.95, -5.9, "#5b3a22"), B(5.4, 0.08, 1.1, 0, 1.64, -5.95, "#3a2618"),
      C(0.36, 0.36, 0.04, 0, 0.82, -5.44, "#c9a24f", 28, Math.PI / 2), C(0.27, 0.27, 0.05, 0, 0.82, -5.42, "#3a2618", 28, Math.PI / 2),
      C(0.12, 0.12, 0.05, 1.4, 1.7, -5.8, "#4a2f1b", 16), C(0.05, 0.05, 0.22, 1.4, 1.81, -5.8, "#4a2f1b", 10, 0, Math.PI / 2), C(0.012, 0.012, 0.3, 1.4, 1.81, -5.62, "#4a2f1b", 6, Math.PI / 2)];
    jb = jb.concat(xf(chair(0, -6.85, 0, "#6b1f24"), mat(0, 0.55, 0)));
    [[-3.4, -4.6], [3.4, -4.6]].forEach(function (s) { jb.push(B(1.4, 1.0, 0.8, s[0], 0.5, s[1], "#5b3a22"), B(1.5, 0.06, 0.9, s[0], 1.02, s[1], "#3a2618")); });
    R.m(0.25, jb);
    // pews and the reading table
    var pw = [];
    [0.6, 2.4].forEach(function (z) { [-1, 1].forEach(function (s) { var x = s * 3.4; pw.push(B(4.4, 0.08, 0.56, x, 0.46, z, "#5b3a22"), B(4.4, 0.7, 0.08, x, 0.8, z + 0.28, "#4a2f1b"), B(0.08, 0.46, 0.5, x - 2.1, 0.23, z, "#3a2618"), B(0.08, 0.46, 0.5, x + 2.1, 0.23, z, "#3a2618")); }); });
    R.m(0.35, pw);
    var rt = [].concat(table(-9.4, 3.6, 3.6, 1.3, "#5b3a22", "#3a2618")), re = [];
    [-10.4, -8.4].forEach(function (x) { var L = lampDesk(x, 0.79, 3.3); rt = rt.concat(L.p); re = re.concat(L.e); });
    rt = rt.concat(stack(-9.4, 0.79, 3.8, 4, 0.3, 0.22, BOOKS, 0.4), chairs([[-10.2, 4.6, Math.PI], [-8.6, 4.6, Math.PI]], "#6b1f24"));
    var rg = grp(rt); rg.add(mesh(re, MAT.vcE, false, false)); R.stage(0.38, rg);
    // centrepiece: the statue of justice with scales and sword
    var js = [C(0.55, 0.65, 1.1, 0, 0.55, 0, "#e9e3d8", 20), C(0.65, 0.65, 0.1, 0, 1.15, 0, "#d8d0c2", 20), C(0.16, 0.42, 1.5, 0, 1.95, 0, "#d4af37", 16), Sp(0.15, 0, 2.86, 0, "#d4af37"), B(0.32, 0.05, 0.05, 0, 2.88, 0.12, "#1b1d22"),
      rod([0.12, 2.5, 0], [0.5, 2.9, 0], 0.04, "#d4af37"), B(0.9, 0.03, 0.03, 0.5, 2.92, 0, "#d4af37"), rod([-0.12, 2.5, 0], [-0.35, 2.0, 0.1], 0.04, "#d4af37"), B(0.04, 1.0, 0.08, -0.36, 1.55, 0.1, "#cfd5dc")];
    [0.08, 0.92].forEach(function (x) { js.push(rod([x, 2.92, 0], [x, 2.6, 0], 0.006, "#d4af37"), C(0.16, 0.1, 0.04, x, 2.58, 0, "#d4af37", 14)); });
    R.m(0.46, xf(js, mat(9.4, 0, -2.6, 0, -0.5, 0)), MAT.vcM);
    R.m(0.55, sitters([[0, -6.85, 0, "down", { top: "#111214", suit: false, y: 0.55 }]]));
    R.m(0.62, sitters([[-4.4, 0.6, Math.PI], [2.6, 0.6, Math.PI, "hold", {}, { holdC: "#6b1f24" }], [-2.4, 2.4, Math.PI], [4.6, 2.4, Math.PI], [-10.2, 4.6, Math.PI, "type"], [-8.6, 4.6, Math.PI, "hold", {}, { holdC: "#23395b" }]]));
    R.m(0.8, standers([[-3.4, -3.8, 0, "point"], [-12.2, -2.4, Math.PI / 2, "hold", { holdC: "#2f4f3a" }], [6.6, -6.8, Math.PI, "point"], [11.2, 2.2, -2.4, "down"]]));
    R.m(0.9, [].concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3), C(0.25, 0.25, 0.9, 7.8, 0.45, 4.2, "#3a2618", 12), Sp(0.36, 7.8, 1.25, 4.2, "#b45309", 1, 1, 1, 16)));
    R.stage(1, neon(R, "Integrity", 0, 1.38, -5.4, 0.3, "#ffd27a", { f: SERIF, w: 400 }));
    return R;
  }

  /* ---- 10. Management accounting: a cost factory ---- */
  function buildMgmt(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: concreteTex(), rep: [7, 4.5], rough: 0.6, wall: "#d9dedd", lights: "rows", lightC: "#f2fbff", stripe: c });
    R.m(0.01, [B(hw * 2 - 1, 0.012, 0.12, 0, 0.075, 1.2, "#facc15"), B(hw * 2 - 1, 0.012, 0.12, 0, 0.075, -3.8, "#facc15"), B(0.12, 0.012, 5, -12.6, 0.075, -1.3, "#facc15")], MAT.vc, false);
    R.stage(0.06, board(R, 6.0, 2.4, function (g, w, h) {
      paperPanel(g, w, h, "Break-even", c, "UNITS →");
      var x0 = 90, y0 = 130, cw = w - 160, ch = h - 190;
      g.strokeStyle = "#1b1d22"; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, y0 + ch); g.lineTo(x0 + cw, y0 + ch); g.stroke();
      var be = 0.45;
      g.fillStyle = "rgba(220,38,38,.14)"; g.beginPath(); g.moveTo(x0, y0 + ch - 0.35 * ch); g.lineTo(x0 + be * cw, y0 + ch - (0.35 + 0.55 * be) * ch); g.lineTo(x0, y0 + ch); g.closePath(); g.fill();
      g.fillStyle = "rgba(22,163,74,.14)"; g.beginPath(); g.moveTo(x0 + be * cw, y0 + ch - (0.35 + 0.55 * be) * ch); g.lineTo(x0 + cw, y0); g.lineTo(x0 + cw, y0 + ch - 0.9 * ch); g.closePath(); g.fill();
      plotFn(g, x0, y0, cw, ch, function () { return 0.35; }, "#64748b", 4, 0, 4, [10, 8]);
      plotFn(g, x0, y0, cw, ch, function (t) { return 0.35 + 0.55 * t; }, "#dc2626", 6);
      plotFn(g, x0, y0, cw, ch, function (t) { return 1.0 * t + 0.0001; }, "#16a34a", 6);
      g.fillStyle = "#1b1d22"; g.beginPath(); g.arc(x0 + be * cw, y0 + ch - (0.35 + 0.55 * be) * ch, 13, 0, Math.PI * 2); g.fill();
      tx(g, "break-even", x0 + be * cw + 24, y0 + ch - (0.35 + 0.55 * be) * ch + 40, 28, "#1b1d22", { f: MONO });
      tx(g, "fixed costs", x0 + cw - 10, y0 + ch - 0.35 * ch + 34, 24, "#64748b", { a: "right", f: MONO });
    }, { x: -6.2, paper: true, frame: "#3f4a4a" }));
    R.stage(0.1, board(R, 4.0, 2.2, function (g, w, h) {
      screenPanel(g, w, h, "Variances", c, "ACTUAL vs STANDARD");
      [["Price", 0.42, "#4ade80"], ["Quantity", -0.3, "#f87171"], ["Labour rate", 0.18, "#4ade80"], ["Efficiency", -0.12, "#f87171"], ["Overhead", 0.26, "#4ade80"]].forEach(function (a, i) {
        var y = 160 + i * 70; tx(g, a[0], 50, y + 10, 30, "#cbd5e1"); g.fillStyle = a[2]; var x = 700; if (a[1] < 0) g.fillRect(x + a[1] * 900, y - 18, -a[1] * 900, 40); else g.fillRect(x, y - 18, a[1] * 900, 40);
        g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect(x - 1, 120, 3, 360);
      });
    }, { x: 1.6 }));
    // wall gears turning together
    var gears = [[7.4, 2.0, 1.1, 14, 0.4], [9.38, 1.62, 0.78, 10, -0.4 * 1.1 / 0.78], [10.9, 2.6, 0.55, 8, 0.4 * 1.1 / 0.55]], gg = new T.Group();
    gears.forEach(function (a, i) { var m = mesh(gear(a[2], 0.16, a[3], ["#64748b", c, "#f59e0b"][i]), MAT.vcM, true, true); m.position.set(a[0], a[1], -HD + 0.55); gg.add(m); R.anim.push(function (dt) { m.rotation.z += dt * a[4]; }); });
    R.stage(0.12, gg);
    // conveyor with cartons moving along
    var cv = [B(16, 0.12, 1.1, -2, 0.85, -1.6, "#1f2328"), B(16.2, 0.16, 0.08, -2, 0.92, -2.15, "#64748b"), B(16.2, 0.16, 0.08, -2, 0.92, -1.05, "#64748b")];
    for (var x = -9.6; x <= 5.6; x += 1.9) cv.push(B(0.1, 0.8, 1.0, x, 0.4, -1.6, "#475569"));
    for (var r = -9.8; r <= 5.8; r += 0.4) cv.push(C(0.05, 0.05, 1.0, r, 0.82, -1.6, "#94a3b8", 8, Math.PI / 2));
    // press machine and packing station
    cv.push(B(0.2, 2.4, 0.2, -9.0, 1.2, -2.4, c), B(0.2, 2.4, 0.2, -9.0, 1.2, -0.8, c), B(1.2, 0.5, 2.0, -9.0, 2.4, -1.6, "#334155"), B(0.6, 0.6, 0.6, -9.0, 1.7, -1.6, "#94a3b8"));
    cv.push(B(2.2, 1.8, 1.8, 2.6, 0.9, -3.1, "#cbd5e1"), B(2.2, 0.3, 1.8, 2.6, 1.95, -3.1, c));
    R.m(0.2, cv, MAT.vcM);
    R.m(0.22, [B(0.5, 0.36, 0.04, 1.8, 1.4, -2.18, "#16a34a"), B(0.2, 0.2, 0.04, 2.5, 1.4, -2.18, "#dc2626"), B(0.2, 0.2, 0.04, 2.9, 1.4, -2.18, "#facc15")], MAT.vcE, false);
    var boxG = merge([B(0.55, 0.42, 0.55, 0, 0.21, 0, "#c79a5b"), B(0.56, 0.03, 0.18, 0, 0.42, 0, "#e8d5a8")]), boxes = new T.Group();
    for (var k = 0; k < 9; k++) { var bm = new T.Mesh(boxG, MAT.vc); bm.castShadow = true; bm.position.set(-9.8 + k * 1.75, 0.92, -1.6); boxes.add(bm); }
    R.stage(0.3, boxes);
    R.anim.push(function (dt) { boxes.children.forEach(function (m) { m.position.x += dt * 0.55; if (m.position.x > 5.8) m.position.x -= 15.75; }); });
    // pallets of finished goods
    var pl = [];
    [[9.6, 4.4], [11.4, 4.4], [9.6, 6.4]].forEach(function (p, i) {
      pl.push(B(1.4, 0.14, 1.2, p[0], 0.07, p[1], "#a87a4d"));
      for (var l = 0; l < 3 - (i % 2); l++) for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) pl.push(B(0.62, 0.42, 0.55, p[0] - 0.33 + a * 0.66, 0.36 + l * 0.43, p[1] - 0.29 + b * 0.58, (a + b + l) % 2 ? "#c79a5b" : "#b8875a"));
    });
    R.m(0.36, pl);
    // centrepiece: a robot arm sorting cartons
    var rb = new T.Group(), base = mesh([C(0.6, 0.7, 0.4, 0, 0.2, 0, "#334155", 20)], MAT.vcM, true, true), turret = new T.Group();
    turret.position.y = 0.4;
    turret.add(mesh([C(0.42, 0.42, 0.4, 0, 0.2, 0, c, 18), B(0.3, 1.6, 0.3, 0, 1.1, 0, "#f59e0b", 0, 0, -0.35), Sp(0.2, 0.55, 1.85, 0, "#334155"), B(0.24, 1.3, 0.24, 1.05, 1.6, 0, "#f59e0b", 0, 0, 1.2), B(0.3, 0.1, 0.4, 1.6, 1.3, 0, "#334155")], MAT.vcM, true, true));
    rb.add(base, turret); rb.position.set(4.6, 0, 0.2);
    R.stage(0.46, rb);
    R.anim.push(function (dt, now) { turret.rotation.y = -1.2 + Math.sin(now * 0.7) * 1.1; });
    desks(R, [[-11, 3.4, Math.PI / 2]], { top: "#e2e8f0", w: 1.6, mon: 2 }, 0.4, 0.55);
    var hat = { cap: "#facc15", top: "#f97316", suit: false, pants: "#1f2a44" };
    R.m(0.62, standers([[-4.6, -0.4, Math.PI, "hold", Object.assign({ holdC: "#f8f6f0" }, hat)], [-1.0, -2.8, 0, "down", hat]]));
    R.m(0.8, standers([[7.2, 2.4, -1.0, "point", hat], [9.8, 3.0, -2.6, "hold", Object.assign({ holdC: "#c79a5b" }, hat)], [-8.2, 2.2, 0.6, "hold", { holdC: "#14b8a6" }], [0.6, 3.6, -0.3, "down"]]));
    R.m(0.9, [].concat(plant(-hw + 1, 7.6, 1.2), C(0.3, 0.3, 0.9, -12.4, 0.45, -6.8, "#dc2626", 14), C(0.3, 0.3, 0.9, -11.7, 0.45, -6.8, "#1f6feb", 14), C(0.3, 0.3, 0.9, -11.0, 0.45, -6.8, "#facc15", 14)));
    R.stage(1, neon(R, "Break-even passed", -6.2, 3.48, -HD + 0.52, 0.36, "#5eead4"));
    return R;
  }

  Object.assign(BUILDERS, { accounting: buildAccounting, statements: buildStatements, ifrs: buildIfrs, ratios: buildRatios, forensic: buildForensic, quants: buildQuants, stats: buildStats, econ: buildEcon, ethics: buildEthics, mgmt: buildMgmt });

  /* ================= floors 11 to 20 ================= */
  // a vertical ring sector facing +z, for gauges standing upright
  function arcV(r, r0, th, a0, a1, x, y, z, c) {
    var s = new T.Shape();
    s.absarc(0, 0, r, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true);
    return P(new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 10 }), c, mat(x, y, z));
  }
  function house(x, z, s, wall, roof) {
    return [B(0.5 * s, 0.4 * s, 0.5 * s, x, 0.2 * s, z, wall), P(new T.CylinderGeometry(0, 0.42 * s, 0.3 * s, 4), roof, mat(x, 0.55 * s, z, 0, Math.PI / 4, 0))];
  }

  /* ---- 11. Treasury and cash: cash forecast, FX board and the liquidity tank ---- */
  function buildTreasury(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: carpetTex(), floorC: "#d9d2bd", rep: [9, 6], wall: "#eef0f2", panels: 2.4, lights: "rows", stripe: c });
    R.stage(0.06, board(R, 6.2, 2.4, function (g, w, h) {
      screenPanel(g, w, h, "13-week cash forecast", c, "€ m");
      var x0 = 70, y0 = 130, cw = w - 140, ch = h - 210, inn = [], out = [], cum = [], b = 0.5;
      for (var i = 0; i < 13; i++) { var a = 0.35 + 0.25 * Math.sin(i * 0.9) + rnd() * 0.1, o = 0.3 + 0.2 * Math.cos(i * 0.7) + rnd() * 0.1; inn.push(a); out.push(o); b += (a - o) * 0.4; cum.push(Math.max(0.05, Math.min(0.95, b))); }
      var bw = cw / 13;
      inn.forEach(function (v, i) { g.fillStyle = "#4ade80"; g.fillRect(x0 + i * bw + 6, y0 + ch / 2 - v * ch * 0.5, bw / 2 - 8, v * ch * 0.5); g.fillStyle = "#f87171"; g.fillRect(x0 + i * bw + bw / 2, y0 + ch / 2, bw / 2 - 8, out[i] * ch * 0.5); tx(g, "W" + (i + 1), x0 + i * bw + bw / 2, y0 + ch + 40, 20, "#8ea0c8", { a: "center", f: MONO }); });
      g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(x0, y0 + ch / 2, cw, 2);
      plotLine(g, x0 + bw / 2, y0, cw - bw, ch, cum, "#facc15", 5, 16);
      plotFn(g, x0, y0, cw, ch, function () { return 0.22; }, "#94a3b8", 3, 0, 3, [10, 8]);
      tx(g, "minimum cash", x0 + 8, y0 + ch * 0.78 - 10, 20, "#94a3b8", { f: MONO });
    }, { x: -4.2 }));
    R.stage(0.1, board(R, 4.4, 2.4, function (g, w, h) {
      fillBg(g, w, h, "#111316");
      tx(g, "FX · SPOT", 40, 70, 40, "#facc15", { w: 700, f: MONO });
      [["EUR/MAD", "10.84", 1], ["USD/MAD", "9.97", 0], ["GBP/MAD", "12.71", 1], ["EUR/USD", "1.087", 0], ["USD/JPY", "151.2", 1], ["XAU/USD", "2 384", 1]].forEach(function (r, i) {
        var y = 120 + i * 62;
        for (var k = 0; k < 7; k++) { g.fillStyle = "#24272c"; g.fillRect(40 + k * 50, y, 44, 50); g.fillRect(700 + k * 50, y, 44, 50); }
        tx(g, r[0], 46, y + 38, 34, "#f8fafc", { f: MONO }); tx(g, r[1], 706, y + 38, 34, "#fde68a", { f: MONO });
        tx(g, r[2] ? "▲" : "▼", 1100, y + 38, 32, r[2] ? "#4ade80" : "#f87171", { f: MONO });
      });
    }, { x: 5.4, frame: "#1b1d22" }));
    desks(R, [[-9.4, -4.8, 0], [-7.0, -4.8, 0], [9.4, -4.8, 0], [-9.4, -1.6, Math.PI], [-7.0, -1.6, Math.PI]], { top: "#efe9d8" }, 0.2, 0.55);
    // safe and coin stacks
    var sf = [B(1.3, 1.5, 1.1, -10.4, 0.75, 3.2, "#3f4650", 0.6), C(0.24, 0.24, 0.08, -10.05, 0.95, 3.75, "#c9a24f", 18, Math.PI / 2, 0, 0.6), B(0.06, 0.4, 0.06, -9.8, 0.75, 3.85, "#c9a24f", 0.6)];
    sf = sf.concat(table(-6.4, 3.4, 2.4, 1.1, "#3a2a1f", "#1f2328"));
    for (var k = 0; k < 9; k++) { var hh = 3 + (k * 5) % 7; for (var j = 0; j < hh; j++) sf.push(C(0.12, 0.12, 0.035, -7.3 + (k % 5) * 0.42 + (j % 2) * 0.01, 0.81 + j * 0.037, 3.2 + Math.floor(k / 5) * 0.4, "#e0b43c", 16)); }
    R.m(0.32, sf, MAT.vcM);
    // centrepiece: the liquidity tank
    var tk = new T.Group(), tp = [C(1.15, 1.25, 0.3, 0, 0.15, 0, "#3f4650", 28), C(1.1, 1.1, 0.16, 0, 3.0, 0, "#3f4650", 28), C(0.08, 0.08, 0.5, 0, 3.3, 0, "#94a3b8", 8)];
    for (var r = 0; r < 4; r++) tp.push(P(new T.TorusGeometry(1.0, 0.035, 8, 40), "#c9a24f", mat(0, 0.6 + r * 0.7, 0, Math.PI / 2)));
    for (var m = 0; m < 8; m++) tp.push(B(0.18, 0.025, 0.02, -0.5, 0.5 + m * 0.3, 1.0, "#1b1d22"));
    tp.push(rod([1.0, 2.6, 0], [2.0, 2.6, 0], 0.09, "#94a3b8", 10), rod([2.0, 2.6, 0], [2.0, 0, 0], 0.09, "#94a3b8", 10), rod([-1.0, 0.6, 0], [-1.8, 0.6, 0], 0.09, "#94a3b8", 10), rod([-1.8, 0.6, 0], [-1.8, 0, 0], 0.09, "#94a3b8", 10));
    tk.add(mesh(tp, MAT.vcM, true, true));
    var liq = new T.Group(); liq.position.y = 0.3;
    var lm = mesh([C(0.93, 0.93, 1, 0, 0.5, 0, "#f2c94c", 32)], MAT.vcG, false, false); liq.add(lm); tk.add(liq);
    tk.add(new T.Mesh(merge([C(0.98, 0.98, 2.6, 0, 1.6, 0, "#ffffff", 32)]), matT()));
    tk.position.set(5.6, 0, 1.0);
    R.stage(0.46, tk);
    R.anim.push(function (dt, now) { liq.scale.y = 1.85 + Math.sin(now * 0.4) * 0.25; });
    R.m(0.8, standers([[3.4, 2.2, 0.8, "point"], [-2.6, 1.2, 0.4, "hold", { holdC: "#facc15" }], [-6.2, 4.4, Math.PI, "down"], [9.6, 1.6, -1.6, "phone"], [-1.2, -6.9, Math.PI, "point"]]));
    R.m(0.9, [].concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3), plant(hw - 1, -6.8, 1.1)));
    R.stage(1, neon(R, "Cash is king", -4.2, 3.48, -HD + 0.52, 0.4, "#fde047"));
    return R;
  }

  /* ---- 12. Audit and controls: checklists, binders, CCTV and padlocks ---- */
  function buildAudit(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: carpetTex(), floorC: "#b9bccf", rep: [9, 6], wall: "#e8e9f2", lights: "panels", stripe: c });
    R.stage(0.06, board(R, 5.6, 2.5, function (g, w, h) {
      paperPanel(g, w, h, "Audit checklist", c, "FY 2026");
      ["Existence", "Completeness", "Accuracy", "Cut-off", "Valuation", "Rights and obligations", "Presentation"].forEach(function (s, i) {
        var x = 60 + (i > 3 ? 560 : 0), y = 160 + (i % 4) * 66;
        g.strokeStyle = "#1b1d22"; g.lineWidth = 4; g.strokeRect(x, y - 30, 40, 40);
        g.strokeStyle = "#16a34a"; g.lineWidth = 8; g.beginPath(); g.moveTo(x + 6, y - 10); g.lineTo(x + 18, y + 4); g.lineTo(x + 44, y - 34); g.stroke();
        tx(g, s, x + 64, y + 2, 32, "#1b1d22");
      });
    }, { x: -4.4, paper: true, frame: "#33364a" }));
    R.stage(0.1, board(R, 4.6, 2.4, function (g, w, h) {
      fillBg(g, w, h, "#05070a");
      for (var i = 0; i < 6; i++) {
        var x = 20 + (i % 3) * 393, y = 20 + Math.floor(i / 3) * 300, cw = 380, ch = 285;
        fillBg(g, cw, ch, "#000", "#000");
        var gr = g.createLinearGradient(x, y, x, y + ch); gr.addColorStop(0, "#3a4150"); gr.addColorStop(1, "#1a1e26"); g.fillStyle = gr; g.fillRect(x, y, cw, ch);
        g.strokeStyle = "rgba(200,220,255,.25)"; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x, y + ch); g.lineTo(x + cw * 0.3, y + ch * 0.45); g.lineTo(x + cw * 0.7, y + ch * 0.45); g.lineTo(x + cw, y + ch); g.moveTo(x + cw * 0.3, y + ch * 0.45); g.lineTo(x + cw * 0.3, y); g.moveTo(x + cw * 0.7, y + ch * 0.45); g.lineTo(x + cw * 0.7, y); g.stroke();
        g.fillStyle = "rgba(220,230,255,.35)"; for (var k = 0; k < 3; k++) g.fillRect(x + 60 + k * 110 + (i * 13) % 40, y + ch * 0.55, 26, 70);
        tx(g, "CAM " + (i + 1), x + 14, y + 30, 22, "#e5e7eb", { f: MONO }); g.fillStyle = "#ef4444"; g.beginPath(); g.arc(x + cw - 60, y + 22, 8, 0, Math.PI * 2); g.fill(); tx(g, "REC", x + cw - 46, y + 30, 20, "#ef4444", { f: MONO });
      }
    }, { x: 5.0, frame: "#1b1d22" }));
    var sh = [].concat(shelf(-10.2, Z0, 0, 3.2, 3.3, "#d4d6e0", ["#1f3d6e", "#f4f1ea", "#6366f1", "#9aa0a7"], 0.96), shelf(9.8, Z0, 0, 3.2, 3.3, "#d4d6e0", ["#1f3d6e", "#f4f1ea", "#6366f1", "#9aa0a7"], 0.96));
    R.m(0.12, sh);
    desks(R, [[-8.2, -3.8, 0], [-5.8, -3.8, 0], [-3.4, -3.8, 0], [-8.2, -1.0, Math.PI], [-5.8, -1.0, Math.PI]], { mon: 0, laptop: true, top: "#e6e7ee", w: 1.4 }, 0.2, 0.55);
    var docs = [];
    [[-8.7, -3.7], [-6.3, -3.9], [-3.9, -3.7], [-8.7, -1.1], [-5.3, -1.0]].forEach(function (d, i) { docs = docs.concat(stack(d[0], 0.765, d[1], 3 + (i % 3), 0.3, 0.4, ["#ffffff", "#f4f1ea", "#dfe3f5"], 0.2)); });
    R.m(0.3, docs);
    // centrepiece: a giant padlock
    var pl = [B(2.0, 0.4, 1.2, 0, 0.2, 0, "#2b2d3a"), B(1.6, 1.4, 0.6, 0, 1.1, 0, "#d4af37"), B(1.64, 0.1, 0.64, 0, 0.45, 0, "#b08d2f"), B(1.64, 0.1, 0.64, 0, 1.75, 0, "#b08d2f"),
      P(new T.TorusGeometry(0.55, 0.12, 12, 30, Math.PI), "#cfd5dc", mat(0, 2.2, 0)), C(0.12, 0.12, 0.45, -0.55, 2.0, 0, "#cfd5dc", 12), C(0.12, 0.12, 0.45, 0.55, 2.0, 0, "#cfd5dc", 12),
      C(0.12, 0.12, 0.03, 0, 1.2, 0.31, "#1b1d22", 16, Math.PI / 2), B(0.08, 0.3, 0.03, 0, 1.03, 0.31, "#1b1d22")];
    R.m(0.46, xf(pl, mat(5.2, 0, 1.0, 0, -0.3, 0)), MAT.vcM);
    R.m(0.8, standers([[-1.2, -6.8, Math.PI, "point"], [2.6, -0.4, -0.6, "hold", { holdC: "#f4f1ea" }], [3.4, 2.8, -2.4, "hold", { holdC: "#6366f1" }], [-2.0, 2.8, 0.5, "down"], [8.8, 3.6, -1.2, "phone"]]));
    // CCTV cameras in the corners
    var cc = [];
    [[-hw + 0.8, -HD + 0.9, 0.7], [hw - 0.8, -HD + 0.9, -0.7], [-hw + 0.8, 4, 2.2], [hw - 0.8, 4, -2.2]].forEach(function (a) { cc = cc.concat(xf([B(0.06, 0.3, 0.06, 0, CEIL - 0.2, 0, "#e5e7eb"), B(0.22, 0.18, 0.42, 0, CEIL - 0.4, 0.1, "#f8fafc", 0, -0.4), C(0.07, 0.07, 0.06, 0, CEIL - 0.48, 0.32, "#1b1d22", 12, Math.PI / 2 - 0.4)], mat(a[0], 0, a[1], 0, a[2], 0))); });
    R.m(0.9, cc.concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3)));
    R.stage(1, neon(R, "Unqualified opinion", -4.4, 3.48, -HD + 0.52, 0.34, "#a5b4fc"));
    return R;
  }

  /* ---- 13. Moroccan financial environment: zellige, arches, lanterns and tea ---- */
  function buildMorocco(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: zelligeTex(), rep: [6, 4.5], rough: 0.3, wall: "#0f5e5b", lights: "none", ceil: "#efe0c4", skirt: "#0b4644" });
    // arcade of horseshoe arches with zellige panels and the market board in the middle
    var aw = new T.Group(), W2 = hw * 2 - 1.6, n = 5, step = W2 / n;
    aw.add(mesh([archWall(W2, 3.4, n, 2.6, 3.0, "#ead7b6", 0, 0, -HD + 0.55, 0.25)], MAT.vc, true, true));
    var zt = zelligeTex().clone(); zt.needsUpdate = true; zt.repeat.set(1, 1.2); R.tex.push(zt);
    for (var i = 0; i < n; i++) {
      if (i === 2) continue;
      var zp = new T.Mesh(new T.PlaneGeometry(2.6, 2.9), new T.MeshStandardMaterial({ map: zt, roughness: 0.4 }));
      zp.position.set(-W2 / 2 + step * (i + 0.5), 1.45, -HD + 0.45); aw.add(zp);
    }
    aw.add(mesh([B(W2, 0.12, 0.34, 0, 3.4, -HD + 0.68, "#c9a24f")], MAT.vcM, false, true));
    R.stage(0.06, aw);
    R.stage(0.1, board(R, 2.3, 2.2, function (g, w, h) {
      screenPanel(g, w, h, "Casablanca", c, "MAD");
      plotLine(g, 60, 140, w - 120, 300, [0.3, 0.34, 0.31, 0.4, 0.46, 0.43, 0.52, 0.58, 0.55, 0.63, 0.7, 0.68, 0.76], "#4ade80", 7, 18);
      [["Policy rate", "2.75%"], ["Inflation", "1.8%"], ["MAD / EUR", "0.092"]].forEach(function (r, i) { tx(g, r[0], 60, 540 + i * 110, 44, "#cbd5e1"); tx(g, r[1], w - 60, 540 + i * 110, 52, "#ffffff", { a: "right", w: 700, f: MONO }); });
    }, { x: 0, y: 1.5, z: -HD + 0.46, frame: "#c9a24f" }));
    // sedari: low sofas with cushions, rugs and brass tea tables
    var sd = [], rug = [];
    [[-hw + 1.2, -1.2, Math.PI / 2], [hw - 1.2, -1.2, -Math.PI / 2], [-5.4, -5.6, 0], [5.4, -5.6, 0]].forEach(function (a) {
      sd = sd.concat(sofa(a[0], a[1], a[2], 4.2, "#8e1b2c", true));
      for (var k = 0; k < 3; k++) sd = sd.concat(xf([B(0.5, 0.42, 0.14, -1.3 + k * 1.3, 0.48, -0.26, ["#c9a24f", "#0f6e6a", "#e9d6b4"][k], 0, -0.25)], mat(a[0], 0, a[1], 0, a[2], 0)));
    });
    rug.push(B(3.6, 0.02, 2.6, -5.4, 0.08, -3.6, "#b4532a"), B(3.2, 0.022, 2.2, -5.4, 0.081, -3.6, "#e9d6b4"), B(3.6, 0.02, 2.6, 5.4, 0.08, -3.6, "#1d4f91"), B(3.2, 0.022, 2.2, 5.4, 0.081, -3.6, "#e9d6b4"), B(2.4, 0.02, 4.2, -8.6, 0.08, -1.2, "#8e1b2c"));
    R.m(0.25, sd.concat(rug));
    var tt = [];
    [[-5.4, -3.6], [5.4, -3.6], [-8.6, -1.2]].forEach(function (t) {
      tt = tt.concat(rtable(t[0], t[1], 0.6, "#c9a24f", "#8a6a20", 0.42));
      tt.push(Sp(0.13, t[0], 0.58, t[1], "#d9dde2", 1, 0.9, 1, 12), C(0.02, 0.04, 0.2, t[0] + 0.16, 0.6, t[1], "#d9dde2", 6, 0, -0.9), Sp(0.03, t[0], 0.71, t[1], "#d9dde2"));
      for (var g2 = 0; g2 < 4; g2++) { var a = g2 * 1.57 + 0.4; tt.push(C(0.035, 0.03, 0.09, t[0] + Math.cos(a) * 0.36, 0.49, t[1] + Math.sin(a) * 0.36, ["#2f8f5b", "#c2410c", "#1d4f91", "#c9a24f"][g2], 8)); }
    });
    R.m(0.3, tt, MAT.vcM);
    // centrepiece: a zellige fountain
    var fo = new T.Group(), fp = [C(1.75, 1.85, 0.55, 0, 0.28, 0, "#0f6e6a", 8), C(1.9, 1.9, 0.1, 0, 0.58, 0, "#ead7b6", 8), C(0.22, 0.3, 1.0, 0, 0.9, 0, "#ead7b6", 8), C(0.6, 0.2, 0.22, 0, 1.45, 0, "#0f6e6a", 8), C(0.62, 0.62, 0.05, 0, 1.57, 0, "#c9a24f", 8)];
    fo.add(mesh(fp, MAT.vcG, true, true));
    fo.add(mesh([C(1.6, 1.6, 0.03, 0, 0.5, 0, "#5fb7c9", 8), C(0.52, 0.52, 0.03, 0, 1.53, 0, "#5fb7c9", 8)], MAT.vcG, false, true));
    var jet = mesh([C(0.03, 0.06, 0.6, 0, 1.85, 0, "#e0f7ff", 8), Sp(0.08, 0, 2.15, 0, "#e0f7ff")], MAT.vcE, false, false);
    fo.add(jet); fo.position.set(0, 0, 1.2);
    R.stage(0.46, fo);
    R.anim.push(function (dt, now) { jet.scale.y = 1 + Math.sin(now * 3) * 0.08; });
    var low = { y: -0.13 };
    R.m(0.55, sitters([[-5.4, -5.6, 0, "hold", low, { holdC: "#2f8f5b" }], [-hw + 1.2, -2.2, Math.PI / 2, "down", low], [5.4, -5.6, 0, "down", low]]));
    R.m(0.68, sitters([[-4.2, -5.6, 0, "phone", low], [hw - 1.2, -0.4, -Math.PI / 2, "hold", low, { holdC: "#c2410c" }], [6.6, -5.6, 0, "hold", low, { holdC: "#1d4f91" }]]));
    R.m(0.8, standers([[-2.4, 3.2, 0.7, "down", { top: "#f4ecdc", suit: false }], [2.4, 3.0, -0.6, "point"], [1.8, -3.2, Math.PI + 0.3, "hold", { holdC: "#c9a24f" }], [-9.8, 3.4, 1.8, "down"]]));
    // lanterns
    var ln = [], le = [];
    [[-7, -2.4], [-3, 0.4], [3, 0.4], [7, -2.4], [0, -4], [-8, 3.4], [8, 3.4]].forEach(function (a) {
      ln.push(C(0.008, 0.008, 0.9, a[0], CEIL - 0.45, a[1], "#8a6a20", 4), C(0.05, 0.2, 0.16, a[0], CEIL - 0.95, a[1], "#c9a24f", 8), C(0.2, 0.12, 0.2, a[0], CEIL - 1.53, a[1], "#c9a24f", 8));
      for (var k = 0; k < 6; k++) { var b = (k / 6) * Math.PI * 2; ln.push(B(0.02, 0.42, 0.02, a[0] + Math.cos(b) * 0.2, CEIL - 1.24, a[1] + Math.sin(b) * 0.2, "#8a6a20")); }
      le.push(C(0.17, 0.17, 0.4, a[0], CEIL - 1.24, a[1], "#ffb347", 8));
    });
    var lg = grp(ln.concat(plant(-hw + 1, 7.6, 1.4), plant(hw - 1, 7.6, 1.4), plant(-hw + 1, 4.8, 1.1)), MAT.vcM); lg.add(mesh(le, MAT.vcE, false, false));
    R.stage(0.2, lg);
    R.stage(1, neon(R, "Casablanca", 0, 3.06, -HD + 0.95, 0.4, "#ffc46b", { f: SERIF, w: 400 }));
    return R;
  }

  /* ---- 14. Corporate finance: the boardroom with a deal on the table ---- */
  function buildCorpfin(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: carpetTex(), floorC: "#3a4258", rep: [9, 6], wall: "#1f2a44", panels: 2.0, panelC: "#18213a", lights: "spots", lightC: "#fff1dc", ceil: "#1b2236", stripe: c });
    R.stage(0.06, board(R, 5.8, 2.4, function (g, w, h) {
      screenPanel(g, w, h, "Capital structure", c, "WACC");
      var x0 = 90, y0 = 130, cw = w - 160, ch = h - 210;
      gridLines(g, x0, y0, cw, ch, 6, 4, "rgba(255,255,255,.07)");
      plotFn(g, x0, y0, cw, ch, function (t) { return 0.25 + 0.6 * t * t + 0.1 * t; }, "#f472b6", 4);
      plotFn(g, x0, y0, cw, ch, function (t) { return 0.12 + 0.25 * t * t * t; }, "#38bdf8", 4);
      plotFn(g, x0, y0, cw, ch, function (t) { return 0.62 - 0.55 * t + 0.75 * t * t; }, "#facc15", 7, 18);
      var tm = 0.367, ym = 0.62 - 0.55 * tm + 0.75 * tm * tm;
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x0 + tm * cw, y0 + ch - ym * ch, 12, 0, Math.PI * 2); g.fill();
      tx(g, "optimal mix", x0 + tm * cw, y0 + ch - ym * ch + 50, 24, "#ffffff", { a: "center", f: MONO });
      tx(g, "debt / (debt + equity) →", x0 + cw, y0 + ch + 44, 22, "#8ea0c8", { a: "right", f: MONO });
    }, { x: -4.4 }));
    R.stage(0.1, board(R, 4.6, 2.4, function (g, w, h) {
      screenPanel(g, w, h, "NPV profile", c, "IRR 14.2%");
      var x0 = 80, y0 = 130, cw = w - 150, ch = h - 200, z = y0 + ch * 0.55;
      g.fillStyle = "rgba(255,255,255,.3)"; g.fillRect(x0, z, cw, 2);
      plotFn(g, x0, y0, cw, ch, function (t) { return 0.45 + 0.55 * Math.exp(-3.2 * t) - 0.15; }, "#4ade80", 6, 14);
      var ti = 0.47; g.fillStyle = "#facc15"; g.beginPath(); g.arc(x0 + ti * cw, z, 12, 0, Math.PI * 2); g.fill();
      tx(g, "NPV @ 9% = +3.4m", x0 + 20, y0 + 40, 34, "#ffffff", { w: 600 });
      tx(g, "discount rate →", x0 + cw, y0 + ch + 40, 22, "#8ea0c8", { a: "right", f: MONO });
    }, { x: 4.8 }));
    // boardroom table with rounded ends and twelve chairs
    var bt = [B(7.2, 0.08, 2.3, 0, 0.78, -1.8, "#4a2f1b"), C(1.15, 1.15, 0.08, -3.6, 0.78, -1.8, "#4a2f1b", 32), C(1.15, 1.15, 0.08, 3.6, 0.78, -1.8, "#4a2f1b", 32), B(6, 0.72, 0.6, 0, 0.38, -1.8, "#2b1d12"), B(8.2, 0.012, 0.5, 0, 0.83, -1.8, "#1f2a44")];
    var ch = [];
    for (var k = 0; k < 5; k++) { var x = -3.2 + k * 1.6; ch.push([x, -3.35, 0], [x, -0.25, Math.PI]); }
    ch.push([-5.1, -1.8, Math.PI / 2], [5.1, -1.8, -Math.PI / 2]);
    bt = bt.concat(chairs(ch, "#20232a"));
    ch.forEach(function (a) { var dx = Math.sin(a[2]) * 0.62, dz = Math.cos(a[2]) * 0.62; bt.push(B(0.36, 0.01, 0.26, a[0] + dx, 0.83, a[1] + dz, "#f8f6f0", a[2]), C(0.035, 0.035, 0.22, a[0] + dx + 0.3, 0.93, a[1] + dz, "#bfe3ff", 8)); });
    R.m(0.2, bt);
    // centrepiece: the deal on the table, a signed term sheet and the capital stack
    var dl = [B(1.0, 0.4, 0.7, 0.9, 1.02, -1.8, "#1e3a8a"), B(1.0, 0.3, 0.7, 0.9, 1.37, -1.8, "#3b82f6"), B(1.0, 0.36, 0.7, 0.9, 1.7, -1.8, "#d4af37"),
      B(0.9, 0.02, 0.62, -0.9, 0.83, -1.6, "#1b1d22"), B(0.42, 0.012, 0.56, -1.12, 0.845, -1.6, "#fbfaf5", 0, 0, 0.03), B(0.42, 0.012, 0.56, -0.68, 0.845, -1.6, "#fbfaf5", 0, 0, -0.03),
      C(0.018, 0.014, 0.4, -0.6, 0.87, -1.4, "#d4af37", 8, Math.PI / 2, 0, 0.7)];
    R.m(0.46, dl, MAT.vcG);
    R.m(0.55, sitters([[-3.2, -3.35, 0, "type"], [0, -3.35, 0, "down"], [3.2, -3.35, 0, "hold", {}, { holdC: "#fbfaf5" }], [-5.1, -1.8, Math.PI / 2, "point"]]));
    R.m(0.66, sitters([[-1.6, -3.35, 0, "down"], [1.6, -3.35, 0, "type"], [-1.6, -0.25, Math.PI, "down"], [1.6, -0.25, Math.PI, "type"], [5.1, -1.8, -Math.PI / 2, "down"]]));
    R.m(0.8, standers([[-7.6, -6.4, Math.PI - 0.5, "point"], [8.2, -1.0, -1.6, "hold", { holdC: "#1b1d22" }], [-8.8, 2.6, 0.4, "phone"]]));
    var cr = [B(4.2, 0.9, 0.6, 0, 0.45, 0, "#2b1d12"), B(4.3, 0.05, 0.66, 0, 0.92, 0, "#4a2f1b"), C(0.05, 0.08, 0.32, -1.4, 1.1, 0, "#7a4a1a", 10), C(0.05, 0.08, 0.32, -1.2, 1.1, 0, "#2f5d3a", 10), Sp(0.18, 1.2, 1.12, 0, "#c9a24f")];
    R.m(0.9, xf(cr, mat(hw - 0.8, 0, -3.4, 0, -Math.PI / 2, 0)).concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3), plant(-hw + 1, -6.8, 1.2)));
    R.stage(1, neon(R, "NPV > 0", 4.8, 3.48, -HD + 0.52, 0.42, "#93c5fd"));
    return R;
  }

  /* ---- 15. Corporate issuers: the annual general meeting ---- */
  function buildIssuers(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: carpetTex(), floorC: "#7a2e3a", rep: [9, 6], wall: "#e7e6f2", panels: 3.0, lights: "panels", stripe: c });
    R.stage(0.06, board(R, 7.0, 1.9, function (g, w, h) {
      screenPanel(g, w, h, "Annual General Meeting", c, "RESOLUTION 4");
      [["For", 0.87, "#4ade80"], ["Against", 0.09, "#f87171"], ["Abstain", 0.04, "#94a3b8"]].forEach(function (r, i) {
        var y = 160 + i * 60; tx(g, r[0], 60, y + 10, 32, "#cbd5e1"); g.fillStyle = r[2]; g.fillRect(260, y - 22, r[1] * 760, 40); tx(g, Math.round(r[1] * 100) + "%", 1140, y + 10, 32, "#ffffff", { a: "right", w: 700, f: MONO });
      });
    }, { x: 0, y: 2.6 }));
    // stage with lectern and the panel
    var st = [B(14, 0.45, 3.0, 0, 0.225, -7.1, "#2b2d3a"), B(14, 0.06, 0.06, 0, 0.45, -5.6, c), B(0.9, 1.1, 0.6, -3.4, 1.0, -6.0, "#4f46e5"), B(1.0, 0.06, 0.7, -3.4, 1.58, -6.0, "#2b2d3a", 0, 0.25), C(0.01, 0.01, 0.4, -3.4, 1.75, -5.8, "#1b1d22", 4, -0.5),
      B(4.4, 0.06, 1.0, 2.6, 1.21, -6.7, "#f8f6f0"), B(4.4, 0.7, 0.06, 2.6, 0.86, -6.2, c)];
    [1.0, 2.1, 3.2, 4.3].forEach(function (x) { st.push(B(0.24, 0.08, 0.02, x, 1.28, -6.3, "#f8f6f0"), C(0.008, 0.008, 0.3, x + 0.2, 1.36, -6.4, "#1b1d22", 4, -0.4)); });
    st = st.concat(xf(chairs([[1.0, -7.3, 0], [2.1, -7.3, 0], [3.2, -7.3, 0], [4.3, -7.3, 0]], "#1b1d22"), mat(0, 0.45, 0)));
    R.m(0.12, st);
    // audience rows
    var seats = [], chs = [];
    [-1.6, 0.2, 2.0].forEach(function (z, ri) { [-1, 1].forEach(function (s) { for (var k = 0; k < 6; k++) { var x = s * (1.4 + k * 1.15); chs.push([x, z, Math.PI]); if ((k + ri * 2 + (s > 0 ? 1 : 0)) % 3 !== 2) seats.push([x, z, Math.PI, ["down", "hold", "phone"][(k + ri) % 3]]); } }); });
    R.m(0.25, chairs(chs, "#3b3f8f"));
    // centrepiece: the vote, as a pie
    var pie = new T.Group(), parts = [], a = 0;
    [[0.87, 0.55, "#22c55e"], [0.09, 0.85, "#ef4444"], [0.04, 0.4, "#94a3b8"]].forEach(function (v) { var a1 = a + v[0] * Math.PI * 2; parts.push(wedge(1.3, v[1], a + 0.02, a1 - 0.02, 0, 0.9, 0, v[2])); a = a1; });
    pie.add(mesh(parts, MAT.vcG, true, true)); pie.add(mesh([C(0.7, 0.9, 0.9, 0, 0.45, 0, "#2b2d3a", 24)], MAT.vcM, true, true));
    pie.position.set(8.6, 0, 4.2);
    R.stage(0.46, spin(R, pie, "y", 0.2));
    R.m(0.55, sitters(seats.slice(0, 10)));
    R.m(0.62, sitters([[1.0, -7.3, 0, "down", { y: 0.45 }], [2.1, -7.3, 0, "type", { y: 0.45 }], [3.2, -7.3, 0, "down", { y: 0.45 }], [4.3, -7.3, 0, "hold", { y: 0.45 }]]));
    R.m(0.7, sitters(seats.slice(10, 20)));
    R.m(0.8, standers([[-3.4, -6.6, 0, "point", { y: 0.45 }], [-9.8, -3.6, 0.6, "down"], [9.8, -3.0, -0.6, "hold", { holdC: "#4f46e5" }], [0, 4.0, Math.PI, "down"]]));
    R.m(0.9, [].concat(flag(-6.8, -6.2, "#4f46e5", "#f8f6f0", "#4f46e5"), flag(6.8, -6.2, "#4f46e5", "#f8f6f0", "#4f46e5"), plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3)));
    R.stage(1, neon(R, "Motion carried", 0, 0.22, -5.5, 0.3, "#c7d2fe"));
    return R;
  }

  /* ---- 16. Sector and business analysis: the map table and the five forces ---- */
  function buildSector(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: woodTex(), rep: [5, 3.5], wall: "#f7f7f2", lights: "panels", stripe: c });
    R.stage(0.06, board(R, 5.6, 2.5, function (g, w, h) {
      paperPanel(g, w, h, "Five forces", c);
      function bx(x, y, t, col) { g.fillStyle = col; rrect(g, x - 130, y - 34, 260, 68, 12); g.fill(); tx(g, t, x, y + 10, 26, "#1b1d22", { a: "center", w: 600 }); }
      var cx = w / 2, cy = 290;
      arrow(g, cx, 170, cx, 250, "#1b1d22", 4); arrow(g, cx, 410, cx, 330, "#1b1d22", 4); arrow(g, 280, cy, 450, cy, "#1b1d22", 4); arrow(g, w - 280, cy, w - 450, cy, "#1b1d22", 4);
      bx(cx, cy, "Rivalry", "#bef264"); bx(cx, 150, "New entrants", "#e5e7eb"); bx(cx, 430, "Substitutes", "#e5e7eb"); bx(150, cy, "Suppliers", "#e5e7eb"); bx(w - 150, cy, "Buyers", "#e5e7eb");
    }, { x: -4.6, paper: true, frame: "#3f4a2a" }));
    R.stage(0.1, board(R, 4.6, 2.4, function (g, w, h) {
      screenPanel(g, w, h, "Sector heatmap", c, "YTD");
      [["Banks", 8], ["Telecom", -3], ["Energy", 12], ["Tech", 21], ["Retail", -6], ["Mining", 4], ["Utilities", 2], ["Insurance", 9], ["Real estate", -11], ["Health", 5], ["Autos", -2], ["Media", 14]].forEach(function (s, i) {
        var x = 40 + (i % 4) * 285, y = 120 + Math.floor(i / 4) * 145, v = s[1];
        g.fillStyle = v >= 0 ? "rgba(34,197,94," + (0.25 + v / 28) + ")" : "rgba(239,68,68," + (0.25 - v / 20) + ")"; g.fillRect(x, y, 275, 135);
        tx(g, s[0], x + 16, y + 44, 30, "#ffffff", { w: 600 }); tx(g, (v > 0 ? "+" : "") + v + "%", x + 16, y + 106, 40, "#ffffff", { f: MONO, w: 700 });
      });
    }, { x: 4.8 }));
    desks(R, [[-9.6, -5.0, 0], [-7.2, -5.0, 0], [9.4, -5.0, 0]], { top: "#f2f0e8" }, 0.2, 0.55);
    // SWOT wall of sticky notes
    R.stage(0.3, board(R, 3.2, 2.0, function (g, w, h) {
      fillBg(g, w, h, "#fbfbf7");
      g.fillStyle = "#1b1d22"; g.fillRect(w / 2 - 2, 20, 4, h - 40); g.fillRect(20, h / 2 - 2, w - 40, 4);
      ["Strengths", "Weaknesses", "Opportunities", "Threats"].forEach(function (t, i) {
        var x = (i % 2) * w / 2, y = Math.floor(i / 2) * h / 2;
        tx(g, t, x + 30, y + 56, 40, "#1b1d22", { w: 700 });
        for (var k = 0; k < 5; k++) note(g, x + 30 + (k % 3) * 180, y + 90 + Math.floor(k / 3) * 150, 150, 130, ["#fef08a", "#bbf7d0", "#fecaca", "#bfdbfe", "#fed7aa"][(k + i) % 5], 3, (k % 3 - 1) * 0.05);
      });
    }, { x: -hw + 0.55, y: 1.8, z: -2.0, ry: Math.PI / 2, paper: true, frame: "#d8d8d8" }));
    // centrepiece: a miniature economy on the map table
    var mt = new T.Group(), tp = [B(6.2, 0.1, 3.4, 0, 0.84, 0, "#e8eadf"), B(6.0, 0.8, 3.2, 0, 0.4, 0, "#3f4a2a"), B(6.0, 0.02, 0.24, 0, 0.9, 0.2, "#4b5563"), B(0.24, 0.02, 3.2, -0.6, 0.9, 0, "#4b5563"), B(6.0, 0.02, 0.4, 0, 0.9, -1.3, "#60a5fa")];
    var sectors = [["#3b82f6", -2.2, -0.5], ["#06b6d4", -1.6, 0.9], ["#f97316", 1.6, -0.6], ["#ec4899", 0.6, 1.0], ["#9ca3af", 2.4, 0.9]];
    sectors.forEach(function (s, i) { for (var k = 0; k < 5; k++) { var hh = 0.15 + rnd() * (i === 1 ? 0.7 : 0.4); tp.push(B(0.24, hh, 0.24, s[1] + (k % 3) * 0.32 - 0.3, 0.9 + hh / 2, s[2] + Math.floor(k / 3) * 0.32 - 0.15, s[0])); } });
    tp.push(B(0.7, 0.3, 0.5, 2.1, 1.05, 0.0, "#78716c"), C(0.06, 0.08, 0.6, 2.35, 1.3, -0.1, "#57534e", 8));
    for (var t = 0; t < 10; t++) tp.push(C(0, 0.09, 0.25, -2.8 + rnd() * 5.6, 1.02, 0.6 + rnd() * 0.8, "#4d7c0f", 6));
    mt.add(mesh(tp, MAT.vc, true, true));
    [[-2.6, -1.0], [-1.9, -1.05]].forEach(function (p) {
      mt.add(mesh([C(0.015, 0.02, 0.7, p[0], 1.25, p[1], "#f8fafc", 6)], MAT.vc, false, false));
      var bl = mesh([B(0.03, 0.34, 0.01, 0, 0.17, 0, "#f8fafc"), B(0.03, 0.34, 0.01, 0, 0.17, 0, "#f8fafc", 0, 0, 2.09), B(0.03, 0.34, 0.01, 0, 0.17, 0, "#f8fafc", 0, 0, -2.09)], MAT.vc, false, false);
      bl.position.set(p[0], 1.6, p[1] + 0.03); mt.add(bl); spin(R, bl, "z", 2.2);
    });
    mt.position.set(0.6, 0, -0.6);
    R.stage(0.46, mt);
    R.m(0.8, standers([[-2.8, 1.8, 2.5, "point"], [3.6, 1.6, -2.5, "down"], [0.6, 1.9, Math.PI, "hold", { holdC: "#bef264" }], [3.9, -2.8, -0.9, "point"], [-9.6, 2.0, -1.2, "phone"]]));
    R.m(0.9, [].concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3), plant(hw - 1, -1.0, 1.1)));
    R.stage(1, neon(R, "Moat found", -4.6, 3.48, -HD + 0.52, 0.4, "#d9f99d"));
    return R;
  }

  /* ---- 17. Banking and credit: tellers, ATMs, loan desk and the score gauge ---- */
  function buildBank(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: tex("marble"), rep: [3, 2.6], rough: 0.22, wall: "#e7efe9", panels: 2.4, lights: "panels", stripe: c });
    R.stage(0.06, board(R, 6.4, 1.3, function (g, w, h) {
      fillBg(g, w, h, "#062b28");
      [["Savings", "3.10%"], ["Mortgage", "5.25%"], ["Personal loan", "8.90%"], ["Car loan", "6.40%"]].forEach(function (r, i) { var x = 40 + i * 290; tx(g, r[0], x, 90, 34, "#99f6e4"); tx(g, r[1], x, 180, 66, "#ffffff", { w: 700, f: MONO }); });
    }, { x: -3.6, y: 2.85, frame: "#0b3f3a" }));
    R.stage(0.1, board(R, 4.2, 2.4, function (g, w, h) {
      screenPanel(g, w, h, "Credit score", c, "300 → 850");
      gauge(g, w / 2, 400, 260, 0.8, "GOOD", "742", true);
      plotBars(g, 80, 470, w - 160, 120, [0.4, 0.55, 0.62, 0.7, 0.78, 0.84], "#2dd4bf", 0.3);
    }, { x: 6.2 }));
    // teller counter with glass and three windows
    var tc = [B(9.2, 1.1, 0.7, -3.6, 0.55, -6.2, "#2f3b38"), B(9.4, 0.06, 0.82, -3.6, 1.13, -6.2, "#ece6dc")], gl = [];
    for (var k = 0; k < 4; k++) tc.push(B(0.08, 0.95, 0.08, -8.2 + k * 3.07, 1.62, -6.2, "#c9a24f"));
    tc.push(B(9.3, 0.07, 0.08, -3.6, 2.1, -6.2, "#c9a24f"));
    gl.push(B(9.2, 0.9, 0.03, -3.6, 1.65, -6.2, "#ffffff"));
    var ts = [];
    [-6.66, -3.6, -0.54].forEach(function (x) { tc.push(B(0.6, 0.12, 0.3, x, 1.2, -5.95, "#ece6dc")); var d = desk(x, -6.95, Math.PI, { w: 1.2, mon: 1, chair: false }); tc = tc.concat(d.p); ts = ts.concat(d.s); });
    tc = tc.concat(chairs([[-6.66, -7.6, 0], [-3.6, -7.6, 0], [-0.54, -7.6, 0]], "#1f2328"));
    var tg = grp(tc); tg.add(new T.Mesh(merge(gl), matT())); tg.add(screens(ts, "atlas")); R.stage(0.12, tg);
    // ATMs
    var at = [], ae = [];
    [-2.6, -1.4].forEach(function (z) { at = at.concat(xf([B(0.9, 1.9, 0.7, 0, 0.95, 0, "#0f766e"), B(0.6, 0.04, 0.3, 0, 1.0, 0.45, "#1f2328", 0, 0.2), B(0.5, 0.06, 0.02, 0, 1.55, 0.36, "#1f2328")], mat(hw - 0.9, 0, z, 0, -Math.PI / 2, 0))); ae.push(B(0.02, 0.38, 0.5, hw - 1.26, 1.35, z, "#7dd3fc")); });
    var ag = grp(at); ag.add(mesh(ae, MAT.vcE, false, false)); R.stage(0.2, ag);
    // loan desk
    var ld = desk(-7.4, 1.8, Math.PI, { w: 1.8, mon: 1, top: "#ece6dc" });
    var lg = grp(ld.p.concat(chairs([[-7.9, 2.9, Math.PI, 0, "#0f766e"], [-6.9, 2.9, Math.PI, 0, "#0f766e"]], "#0f766e"))); lg.add(screens(ld.s, "atlas"));
    R.stage(0.3, lg);
    // queue posts
    var qp = [];
    [-8, -6, -4, -2, 0].forEach(function (x) { qp.push(C(0.04, 0.04, 0.95, x, 0.48, -4.3, "#c9a24f", 8), C(0.15, 0.17, 0.05, x, 0.03, -4.3, "#c9a24f", 12)); });
    qp.push(B(8, 0.05, 0.03, -4, 0.85, -4.3, "#0f766e"));
    R.m(0.85, qp, MAT.vcM);
    // centrepiece: an upright credit score gauge
    var gg = [B(3.4, 0.5, 1.0, 0, 0.25, 0, "#1f2328")], cols = ["#dc2626", "#f97316", "#eab308", "#84cc16", "#16a34a"];
    for (var s = 0; s < 5; s++) gg.push(arcV(1.5, 1.05, 0.25, Math.PI - (s + 1) * Math.PI / 5 + 0.02, Math.PI - s * Math.PI / 5 - 0.02, 0, 0.6, -0.12, cols[s]));
    gg.push(B(0.08, 1.3, 0.06, 0.38, 1.2, 0.2, "#f8fafc", 0, 0, -0.65), Sp(0.14, 0, 0.62, 0.2, "#f8fafc"));
    R.m(0.46, xf(gg, mat(4.6, 0, 1.6, 0, -0.25, 0)), MAT.vcG);
    R.m(0.55, sitters([[-6.66, -7.6, 0, "type"], [-0.54, -7.6, 0, "type"], [-7.4, 1.1, 0, "type"]]));
    R.m(0.62, sitters([[-3.6, -7.6, 0, "type"], [-7.9, 2.9, Math.PI, "down"], [-6.9, 2.9, Math.PI, "hold", {}, { holdC: "#f8f6f0" }]]));
    R.m(0.8, standers([[-6.66, -5.4, Math.PI, "down"], [-3.6, -5.4, Math.PI, "hold", { holdC: "#f8f6f0" }], [-2.2, -3.6, Math.PI, "phone"], [-1.0, -3.4, Math.PI, "down"], [hw - 2.0, -2.0, Math.PI / 2, "down"], [2.6, 3.4, -0.5, "down"]]));
    R.m(0.9, [].concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3), plant(-hw + 1, -4.2, 1.1)));
    R.stage(1, neon(R, "AAA", 6.2, 3.48, -HD + 0.52, 0.42, "#5eead4"));
    return R;
  }

  /* ---- 18. Insurance and risk: the umbrella, the heat map and the storm ---- */
  function buildInsure(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: carpetTex(), floorC: "#d8c3cd", rep: [9, 6], wall: "#f3e9ef", lights: "rows", stripe: c });
    R.stage(0.06, board(R, 5.0, 2.5, function (g, w, h) {
      paperPanel(g, w, h, "Risk heat map", c);
      var x0 = 130, y0 = 130, s = 62;
      for (var i = 0; i < 5; i++) for (var j = 0; j < 5; j++) { var v = (i + (4 - j)) / 8; g.fillStyle = "hsl(" + (120 - v * 120) + ",70%,62%)"; g.fillRect(x0 + i * s, y0 + j * s, s - 4, s - 4); }
      tx(g, "impact →", x0 + 5 * s, y0 + 5 * s + 36, 22, "#555", { a: "right", f: MONO }); g.save(); g.translate(x0 - 22, y0 + 5 * s); g.rotate(-Math.PI / 2); tx(g, "likelihood →", 0, 0, 22, "#555", { f: MONO }); g.restore();
      [["Cyber", 4, 0], ["Flood", 3, 2], ["Fraud", 2, 1], ["FX", 1, 3], ["Pandemic", 4, 3]].forEach(function (r, i) {
        var x = x0 + r[1] * s + s / 2 - 2, y = y0 + r[2] * s + s / 2 - 2;
        g.fillStyle = "#1b1d22"; g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.fill();
        tx(g, (i + 1) + "  " + r[0], 520, 170 + i * 56, 32, "#1b1d22");
        tx(g, String(i + 1), x, y + 6, 16, "#ffffff", { a: "center", w: 700 });
      });
    }, { x: -4.6, paper: true, frame: "#4a2f3a" }));
    R.stage(0.1, board(R, 4.6, 2.4, function (g, w, h) {
      fillBg(g, w, h, "#06263f", "#0b3558");
      g.fillStyle = "#3f6f3a"; g.beginPath(); g.moveTo(w, 200); g.quadraticCurveTo(w - 160, 330, w - 90, h); g.lineTo(w, h); g.closePath(); g.fill();
      var cx = 470, cy = 300;
      for (var a = 0; a < 26; a += 0.06) { var r = 6 + a * 10; g.fillStyle = "rgba(255,255,255," + Math.max(0, 0.55 - a / 50) + ")"; g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.85, 10 + a, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = "#06263f"; g.beginPath(); g.arc(cx, cy, 16, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#f472b6"; g.lineWidth = 4; g.setLineDash([12, 10]); g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + 300, cy - 40, w - 120, 250); g.stroke(); g.setLineDash([]);
      tx(g, "CAT MODEL", 40, 70, 38, "#ffffff", { w: 700, f: MONO }); tx(g, "Category 3 · landfall 36h", 40, h - 40, 30, "#f9a8d4", { f: MONO });
    }, { x: 5.0, frame: "#1b1d22" }));
    desks(R, [[-9.4, -4.8, 0], [-7.0, -4.8, 0], [9.4, -4.8, 0], [-9.4, -1.8, Math.PI]], { top: "#f3eef1" }, 0.2, 0.55);
    // centrepiece: a giant umbrella over a small insured town, with rain around it
    var um = new T.Group(), up = [], cn = [], N = 8, Rr = 2.5;
    for (var k = 0; k < N; k++) cn.push(P(new T.CylinderGeometry(0.06, Rr, 0.85, 3, 1, true, (k / N) * Math.PI * 2, (Math.PI * 2) / N), k % 2 ? "#ffffff" : c, mat(0, 3.05, 0)));
    up.push(C(0.04, 0.04, 3.4, 0, 1.75, 0, "#2b2d3a", 8), Sp(0.08, 0, 3.5, 0, "#2b2d3a"), P(new T.TorusGeometry(0.16, 0.035, 8, 16, Math.PI), "#2b2d3a", mat(0.16, 0.08, 0, 0, 0, Math.PI)));
    up.push(C(2.2, 2.3, 0.1, 0, 0.05, 0, "#86b06a", 32));
    up = up.concat(house(-0.9, -0.4, 1.3, "#f8f6f0", "#b45309"), house(0.7, -0.8, 1.1, "#fde68a", "#7c2d12"), house(0.9, 0.8, 1.2, "#e0f2fe", "#1f2a44"), house(-0.7, 1.0, 1.0, "#fce7f3", "#9d174d"), tree(-1.6, 0.3, 0.2), tree(1.7, 0.0, 0.17));
    um.add(mesh(up, MAT.vc, true, true)); um.add(mesh(cn, matD(), true, true));
    // rain falling around the canopy, never under it
    var ND = 56, rp = new Float32Array(ND * 6), drops = [];
    for (var d = 0; d < ND; d++) { var a = rnd() * Math.PI * 2, rr = 2.7 + rnd() * 0.9; drops.push([Math.cos(a) * rr, Math.sin(a) * rr, rnd() * 3.2, 2.2 + rnd() * 0.8]); }
    var rgeo = new T.BufferGeometry(); rgeo.setAttribute("position", new T.BufferAttribute(rp, 3));
    var rl = new T.LineSegments(rgeo, new T.LineBasicMaterial({ color: "#93c5fd", transparent: true, opacity: 0.85 })); rl.frustumCulled = false; um.add(rl);
    function rainAt(now) { drops.forEach(function (q2, i) { var y = 0.12 + ((((q2[2] - now * q2[3]) % 3.2) + 3.2) % 3.2); rp.set([q2[0], y, q2[1], q2[0], y + 0.3, q2[1]], i * 6); }); rgeo.attributes.position.needsUpdate = true; }
    rainAt(0);
    um.position.set(1.2, 0, 0.6);
    R.stage(0.46, um);
    R.anim.push(function (dt, now) { rainAt(now); });
    // lifebuoys
    var lb = [];
    [[-hw + 0.6, -6.6, Math.PI / 2], [hw - 0.6, -6.6, -Math.PI / 2], [-hw + 0.6, 3.6, Math.PI / 2]].forEach(function (a) {
      for (var q = 0; q < 4; q++) lb.push(P(new T.TorusGeometry(0.42, 0.11, 8, 10, Math.PI / 2), q % 2 ? "#f8fafc" : "#dc2626", mat(a[0], 2.0, a[1], 0, a[2], (q * Math.PI) / 2)));
    });
    R.m(0.9, lb.concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3)));
    R.m(0.8, standers([[-4.6, -6.6, Math.PI, "point"], [-2.0, 2.6, 0.6, "hold", { holdC: "#db2777" }], [4.6, 3.6, -0.8, "down"], [8.6, 0.6, -1.4, "phone"], [-6.6, 2.0, 1.0, "down"]]));
    R.stage(1, neon(R, "Risk transferred", -4.6, 3.48, -HD + 0.52, 0.36, "#f9a8d4"));
    return R;
  }

  /* ---- 19. Banking and insurance standards: three pillars and the capital stack ---- */
  function buildStandards(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: tex("marble"), rep: [3, 2.6], rough: 0.2, wall: "#efeaf5", panels: 3.0, lights: "panels", stripe: c });
    R.stage(0.06, board(R, 4.4, 2.5, function (g, w, h) {
      paperPanel(g, w, h, "Capital stack", c, "% RWA");
      var layers = [["CET1", 4.5, "#7e22ce"], ["AT1", 1.5, "#a855f7"], ["Tier 2", 2.0, "#c4b5fd"], ["Conservation buffer", 2.5, "#f0abfc"], ["Countercyclical", 1.0, "#fbcfe8"]], y = h - 50, s = 30;
      layers.forEach(function (l) { var hh = l[1] * s; g.fillStyle = l[2]; g.fillRect(120, y - hh, 300, hh - 4); tx(g, l[0] + "  " + l[1] + "%", 460, y - hh / 2 + 10, 30, "#1b1d22"); y -= hh; });
    }, { x: -6.6, paper: true, frame: "#4a3a5c" }));
    R.stage(0.1, board(R, 4.2, 2.4, function (g, w, h) {
      screenPanel(g, w, h, "Solvency", c, "Q4");
      gauge(g, 300, 400, 200, 0.72, "SOLVENCY", "186%", true);
      [["LCR", "142%"], ["NSFR", "118%"], ["Leverage", "5.1%"]].forEach(function (r, i) { tx(g, r[0], 640, 220 + i * 120, 36, "#a9b6d6"); tx(g, r[1], w - 60, 220 + i * 120, 52, "#ffffff", { a: "right", w: 700, f: MONO }); });
    }, { x: 6.6 }));
    // centrepiece: three classical pillars under one roof
    var pl = [B(7.6, 0.2, 3.0, 0, 0.1, -4.4, "#e9e3d8"), B(7.2, 0.2, 2.6, 0, 0.3, -4.4, "#f1ece4"), B(7.0, 0.32, 1.4, 0, 3.0, -4.4, "#f1ece4"), B(7.2, 0.08, 1.5, 0, 2.82, -4.4, "#e2d9c8")];
    var ped = new T.Shape(); ped.moveTo(-3.6, 0); ped.lineTo(3.6, 0); ped.lineTo(0, 0.5); ped.lineTo(-3.6, 0);
    pl.push(P(new T.ExtrudeGeometry(ped, { depth: 1.2, bevelEnabled: false }), "#f1ece4", mat(0, 3.16, -5.0)));
    [-2.4, 0, 2.4].forEach(function (x) {
      pl.push(C(0.36, 0.4, 2.3, x, 1.55, -4.4, "#f8f5ef", 16), B(0.95, 0.18, 0.95, x, 2.75, -4.4, "#e2d9c8"), B(0.95, 0.2, 0.95, x, 0.5, -4.4, "#e2d9c8"));
      for (var f = 0; f < 8; f++) { var a = (f / 8) * Math.PI * 2; pl.push(B(0.05, 2.2, 0.03, x + Math.cos(a) * 0.38, 1.55, -4.4 + Math.sin(a) * 0.38, "#e4ddcf", -a)); }
    });
    var pg = grp(pl, MAT.vcG);
    [["PILLAR 1", "Minimum capital"], ["PILLAR 2", "Supervision"], ["PILLAR 3", "Disclosure"]].forEach(function (t, i) {
      var lt = rtex(R, 512, 200, function (g, w, h) { fillBg(g, w, h, "#4a3a5c"); tx(g, t[0], w / 2, 84, 52, "#f5d0fe", { a: "center", w: 700, f: MONO }); tx(g, t[1], w / 2, 158, 44, "#ffffff", { a: "center" }); });
      var m = new T.Mesh(new T.PlaneGeometry(0.9, 0.35), new T.MeshBasicMaterial({ map: lt })); m.position.set(-2.4 + i * 2.4, 0.5, -3.92); pg.add(m);
    });
    var ar = rtex(R, 1400, 120, function (g, w, h) { fillBg(g, w, h, "#f1ece4"); tx(g, "PRUDENTIAL FRAMEWORK", w / 2, 86, 74, "#4a3a5c", { a: "center", f: SERIF }); });
    var am = new T.Mesh(new T.PlaneGeometry(6.6, 0.28), new T.MeshStandardMaterial({ map: ar, roughness: 0.5 })); am.position.set(0, 3.0, -3.69); pg.add(am);
    R.stage(0.46, pg);
    // a 3D capital stack
    var cs = [], y = 0.2;
    cs.push(B(1.8, 0.2, 1.8, 0, 0.1, 0, "#2b2d3a"));
    [[0.9, "#7e22ce"], [0.3, "#a855f7"], [0.4, "#c4b5fd"], [0.5, "#f0abfc"], [0.2, "#fbcfe8"]].forEach(function (l) { cs.push(B(1.4, l[0] - 0.03, 1.4, 0, y + l[0] / 2, 0, l[1])); y += l[0]; });
    R.m(0.3, xf(cs, mat(8.6, 0, 2.4, 0, -0.4, 0)), MAT.vcG);
    desks(R, [[-9.6, 1.4, 0], [-7.2, 1.4, 0]], { top: "#f1ece4" }, 0.2, 0.55);
    R.m(0.8, standers([[-1.2, -2.2, 0.4, "point"], [1.4, -2.0, -0.5, "hold", { holdC: "#7e22ce" }], [-6.6, -6.6, Math.PI, "down"], [6.2, 2.6, -1.0, "down"], [3.6, 4.2, -2.6, "phone"]]));
    R.m(0.9, [].concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3), plant(-hw + 1, -6.6, 1.1), plant(hw - 1, -1.8, 1.1)));
    R.stage(1, neon(R, "Well capitalised", 6.6, 3.48, -HD + 0.52, 0.36, "#e9d5ff"));
    return R;
  }

  /* ---- 20. Tech floor: Excel, SQL, Python, Power BI and AI ---- */
  function buildTech(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    var raised = stex("raised", 256, 256, function (g, w, h) { g.fillStyle = "#1a2232"; g.fillRect(0, 0, w, h); g.strokeStyle = "#0b111c"; g.lineWidth = 6; g.strokeRect(0, 0, w, h); for (var i = 0; i < 40; i++) { g.fillStyle = "rgba(255,255,255,.04)"; g.fillRect(rnd() * w, rnd() * h, 3, 3); } });
    finish(R, { floorTex: raised, rep: [12, 9], rough: 0.4, wall: "#0f1522", lights: "rows", lightC: "#d6f6ff", ceil: "#0d121c", stripe: c });
    R.stage(0.06, board(R, 7.2, 2.5, function (g, w, h) {
      fillBg(g, w, h, "#f6f7fb");
      g.fillStyle = "#06b6d4"; g.fillRect(0, 0, w, 70); tx(g, "Executive dashboard", 40, 50, 36, "#ffffff", { w: 700 });
      [["Revenue", "€4.2m", "+12%"], ["Margin", "18.4%", "+1.1pt"], ["Clients", "312", "+24"], ["NPS", "61", "+5"]].forEach(function (k, i) { var x = 30 + i * 290; g.fillStyle = "#ffffff"; g.fillRect(x, 90, 270, 110); tx(g, k[0], x + 18, 125, 22, "#64748b"); tx(g, k[1], x + 18, 178, 44, "#0f172a", { w: 700 }); tx(g, k[2], x + 250, 178, 24, "#16a34a", { a: "right", w: 600 }); });
      g.fillStyle = "#ffffff"; g.fillRect(30, 220, 560, 250); g.fillRect(610, 220, 300, 250); g.fillRect(930, 220, 240, 250);
      plotLine(g, 50, 240, 520, 210, [0.3, 0.42, 0.38, 0.5, 0.56, 0.52, 0.66, 0.72, 0.7, 0.82, 0.88], "#06b6d4", 5);
      plotBars(g, 630, 240, 260, 210, [0.5, 0.8, 0.4, 0.65, 0.9], "#3b82f6", 0.3);
      plotPie(g, 1050, 345, 90, [5, 3, 2, 1], ["#06b6d4", "#f2c811", "#ef4444", "#a855f7"], 0.55, "#ffffff");
    }, { x: 1.2 }));
    // server racks with blinking lights
    var rk = [], la = [], lb = [];
    for (var k = 0; k < 6; k++) {
      var x = -10.6 + k * 1.05;
      rk.push(B(0.98, 2.5, 1.0, x, 1.25, -7.9, "#0b0f16"), B(0.9, 2.3, 0.02, x, 1.27, -7.39, "#1f2937"));
      for (var u = 0; u < 14; u++) { rk.push(B(0.8, 0.02, 0.01, x, 0.3 + u * 0.155, -7.375, "#374151")); (u % 2 ? la : lb).push(B(0.04, 0.03, 0.01, x - 0.3 + ((u * 7 + k * 3) % 5) * 0.06, 0.34 + u * 0.155, -7.37, ["#22c55e", "#06b6d4", "#22c55e", "#f59e0b"][(u + k) % 4])); }
    }
    var rg = grp(rk), ma = new T.MeshBasicMaterial({ vertexColors: true }), mb = new T.MeshBasicMaterial({ vertexColors: true });
    rg.add(new T.Mesh(merge(la), ma), new T.Mesh(merge(lb), mb));
    R.stage(0.12, rg);
    R.anim.push(function (dt, now) { ma.color.setScalar(Math.sin(now * 6.3) > -0.2 ? 1 : 0.25); mb.color.setScalar(Math.sin(now * 4.1 + 1) > 0 ? 1 : 0.25); });
    desks(R, [[-8.4, -3.8, 0], [-6.0, -3.8, 0], [5.6, -4.0, 0], [8.0, -4.0, 0], [-8.4, -1.0, Math.PI], [-6.0, -1.0, Math.PI]], { top: "#1f2937", leg: "#0b0f16", chair: "#1f2937", mon: 3, w: 2.0 }, 0.2, 0.55, "code");
    // beanbags and a standing desk
    var bb = [Sp(0.55, -9.4, 0.32, 4.0, "#f97316", 1, 0.55, 1, 14), Sp(0.55, -8.0, 0.32, 4.9, "#06b6d4", 1, 0.55, 1, 14), Sp(0.55, -10.2, 0.32, 5.6, "#a855f7", 1, 0.55, 1, 14), B(1.6, 1.1, 0.7, 9.4, 0.55, 2.2, "#1f2937")];
    var sd = desk(9.4, 2.2, 0, { mon: 1, chair: false });
    sd.p.forEach(function (p) { p.g.translate(0, 0.38, 0); });
    sd.s.forEach(function (s) { s.m = new T.Matrix4().makeTranslation(0, 0.38, 0).multiply(s.m); });
    var bg = grp(bb.concat(sd.p)); bg.add(screens(sd.s, "code"));
    R.stage(0.35, bg);
    // centrepiece: the AI core
    var core = new T.Group();
    core.add(mesh([C(0.7, 0.9, 0.5, 0, 0.25, 0, "#111827", 24), C(0.75, 0.75, 0.04, 0, 0.52, 0, c, 24)], MAT.vcM, true, true));
    var ico = new T.Mesh(new T.IcosahedronGeometry(0.55, 1), new T.MeshBasicMaterial({ color: "#67e8f9" }));
    var wire = new T.Mesh(new T.IcosahedronGeometry(0.62, 1), new T.MeshBasicMaterial({ color: "#ffffff", wireframe: true, transparent: true, opacity: 0.5 }));
    var r1 = new T.Mesh(new T.TorusGeometry(0.95, 0.03, 8, 48), new T.MeshBasicMaterial({ color: "#a855f7" })), r2 = new T.Mesh(new T.TorusGeometry(1.1, 0.025, 8, 48), new T.MeshBasicMaterial({ color: "#06b6d4" }));
    var hold = new T.Group(); hold.position.y = 1.75; hold.add(ico, wire, r1, r2); core.add(hold);
    var beam = new T.Mesh(new T.CylinderGeometry(0.3, 0.6, 1.2, 24, 1, true), new T.MeshBasicMaterial({ color: "#67e8f9", transparent: true, opacity: 0.18, depthWrite: false, side: T.DoubleSide }));
    beam.position.y = 1.1; core.add(beam);
    core.position.set(1.4, 0, 1.2);
    R.stage(0.46, core);
    R.anim.push(function (dt, now) { ico.rotation.y += dt * 0.6; wire.rotation.y -= dt * 0.3; r1.rotation.x = now * 0.8; r1.rotation.y = now * 0.3; r2.rotation.y = now * 0.6; r2.rotation.z = now * 0.4; hold.position.y = 1.75 + Math.sin(now * 1.4) * 0.08; });
    R.m(0.68, sitters([[-9.4, 4.4, 2.6, "phone", { y: -0.12 }], [-8.0, 5.3, Math.PI, "type", { y: -0.12 }]]));
    R.m(0.8, standers([[9.4, 2.9, Math.PI, "type"], [3.6, 2.4, -1.8, "point"], [-1.4, 2.8, 0.8, "hold", { holdC: "#1f2937" }], [-1.0, -6.8, Math.PI, "point"], [-8.0, -6.6, Math.PI, "hold", { holdC: "#06b6d4" }]]));
    // skills wall
    var sk = new T.Group();
    [["Excel", "#4ade80", 6.0, 3.1], ["SQL", "#fb923c", 8.6, 3.1], ["Python", "#facc15", 10.7, 3.1], ["Power BI", "#fde047", 6.9, 2.55], ["AI", "#c084fc", 9.6, 2.55]].forEach(function (s) { sk.add(neon(R, s[0], s[2], s[3], -HD + 0.52, 0.42, s[1])); });
    sk.add(mesh([].concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3)), MAT.vc, true, true));
    R.stage(0.9, sk);
    R.stage(1, neon(R, "Deployed", 1.2, 3.5, -HD + 0.52, 0.42, "#67e8f9"));
    return R;
  }

  Object.assign(BUILDERS, { treasury: buildTreasury, audit: buildAudit, morocco: buildMorocco, corpfin: buildCorpfin, issuers: buildIssuers, sector: buildSector, bank: buildBank, insure: buildInsure, standards: buildStandards, tech: buildTech });

  /* ================= floors 23 to 28 ================= */
  function ncdf(x) { var t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp((-x * x) / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; }
  function bsCall(S, K, tau, sig, r) { var d1 = (Math.log(S / K) + (r + (sig * sig) / 2) * tau) / (sig * Math.sqrt(tau)), d2 = d1 - sig * Math.sqrt(tau); return S * ncdf(d1) - K * Math.exp(-r * tau) * ncdf(d2); }

  /* ---- 23. Derivatives: the control room with payoff diagrams ---- */
  function buildDeriv(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floor: "#141826", wall: "#151a26", lights: "rows", lightC: "#f3e8ff", ceil: "#10131d", stripe: c });
    R.stage(0.06, board(R, 9.0, 2.6, function (g, w, h) {
      fillBg(g, w, h, "#07090f");
      var P = [["Long call", function (x) { return Math.max(0, x - 0.5) * 1.6 + 0.2; }, "#f0abfc"], ["Long put", function (x) { return Math.max(0, 0.5 - x) * 1.6 + 0.2; }, "#67e8f9"], ["Straddle", function (x) { return Math.abs(x - 0.5) * 1.6 + 0.12; }, "#facc15"],
        ["Collar", function (x) { return 0.25 + Math.min(0.5, Math.max(0.2, x)) - 0.2; }, "#4ade80"], ["Forward", function (x) { return x * 0.9 + 0.05; }, "#fb923c"], ["Swap: fixed vs floating", function (x) { return 0.5 + 0.25 * Math.sin(x * 9); }, "#a78bfa"]];
      P.forEach(function (p, i) {
        var x = 16 + (i % 3) * 395, y = 16 + Math.floor(i / 3) * 170, cw = 380, ch = 160;
        g.fillStyle = "#0f1320"; g.fillRect(x, y, cw, ch); gridLines(g, x, y + 30, cw, ch - 30, 6, 3, "rgba(255,255,255,.06)");
        g.fillStyle = "rgba(255,255,255,.3)"; g.fillRect(x, y + ch - 30, cw, 2);
        if (i === 5) plotFn(g, x + 10, y + 40, cw - 20, ch - 60, function () { return 0.5; }, "#ffffff", 3, 0, 4, [8, 6]);
        plotFn(g, x + 10, y + 40, cw - 20, ch - 60, p[1], p[2], 5, 16);
        tx(g, p[0], x + 12, y + 26, 22, "#e5e7eb", { f: MONO });
      });
    }, { x: 0, frame: "#2a1f3a" }));
    // tiered consoles: front row on the floor, back row on a riser
    R.m(0.18, [B(hw * 2 - 1.2, 0.35, 2.4, 0, 0.175, -1.0, "#1f2433"), B(hw * 2 - 1.2, 0.04, 0.06, 0, 0.36, 0.2, c)], MAT.vc);
    var row1 = [], row2 = [];
    [-6.6, -4.4, -2.2, 0, 2.2, 4.4, 6.6].forEach(function (x, i) { row1.push([x, -4.4, -x * 0.045]); if (i % 2 === 0 || i === 3) row2.push([x, -1.4, -x * 0.03]); });
    desks(R, row1, { top: "#232a3b", leg: "#0b0e16", chair: "#232a3b", mon: 3, w: 2.0 }, 0.2, 0.55, "atlas");
    desks(R, row2, { top: "#232a3b", leg: "#0b0e16", chair: "#232a3b", mon: 3, w: 2.0, y: 0.35 }, 0.26, 0.65, "atlas");
    // the Greeks on the side wall
    R.stage(0.3, board(R, 2.6, 2.0, function (g, w, h) {
      fillBg(g, w, h, "#0b0e16");
      tx(g, "The Greeks", 40, 80, 56, "#f5d0fe", { w: 700 });
      [["Δ Delta", "0.54"], ["Γ Gamma", "0.031"], ["ν Vega", "12.4"], ["Θ Theta", "−3.2"], ["ρ Rho", "5.1"]].forEach(function (r, i) { var y = 190 + i * 150; tx(g, r[0], 40, y, 54, "#c4b5fd"); tx(g, r[1], w - 40, y, 60, "#ffffff", { a: "right", w: 700, f: MONO }); g.fillStyle = "rgba(217,70,239,.35)"; g.fillRect(40, y + 26, (w - 80) * (0.3 + ((i * 37) % 60) / 100), 10); });
    }, { x: hw - 0.55, y: 1.9, z: -2.6, ry: -Math.PI / 2, frame: "#2a1f3a", pw: 1000 }));
    // centrepiece: the call value surface over price and time
    var nx = 34, nz = 20, sg = new T.PlaneGeometry(4.6, 2.6, nx, nz); sg.rotateX(-Math.PI / 2);
    var pos = sg.attributes.position, col = new Float32Array(pos.count * 3), lo = lin("#3b0764"), mid = lin("#d946ef"), hi = lin("#fde68a"), tmp = new T.Color();
    for (var v = 0; v < pos.count; v++) {
      var S = 60 + ((pos.getX(v) + 2.3) / 4.6) * 80, tau = 0.03 + ((pos.getZ(v) + 1.3) / 2.6) * 0.97, val = bsCall(S, 100, tau, 0.3, 0.02) / 45;
      pos.setY(v, val * 1.5); var kv = Math.min(1, val * 1.1); if (kv < 0.5) tmp.copy(lo).lerp(mid, kv * 2); else tmp.copy(mid).lerp(hi, kv * 2 - 1); col[v * 3] = tmp.r; col[v * 3 + 1] = tmp.g; col[v * 3 + 2] = tmp.b;
    }
    sg.setAttribute("color", new T.BufferAttribute(col, 3)); sg.computeVertexNormals();
    var surf = new T.Group(), sm = new T.Mesh(sg, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
    var wf = new T.LineSegments(new T.WireframeGeometry(sg), new T.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.22 }));
    sm.position.y = wf.position.y = 0.75;
    surf.add(sm, wf, mesh([B(5.0, 0.7, 3.0, 0, 0.35, 0, "#1f2433"), B(5.04, 0.04, 3.04, 0, 0.71, 0, c)], MAT.vcM, true, true));
    surf.position.set(0, 0, 3.1);
    R.stage(0.46, surf);
    R.anim.push(function (dt, now) { sm.rotation.y = wf.rotation.y = Math.sin(now * 0.3) * 0.35; });
    R.m(0.8, standers([[-3.4, 2.2, 0.8, "point"], [3.6, 2.0, -0.7, "hold", { holdC: "#1f2433" }], [8.2, -1.6, -1.6, "phone"], [-8.4, -6.6, Math.PI, "point"]]));
    R.m(0.9, [].concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3)));
    R.stage(1, neon(R, "Hedged", 0, 3.52, -HD + 0.52, 0.38, "#f0abfc"));
    return R;
  }

  /* ---- 24. Alternative investments: a gallery of real assets ---- */
  function buildAlts(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: woodTex(), rep: [5, 3.5], wall: "#f7f6f1", lights: "spots", lightC: "#fff6e6", stripe: c });
    R.stage(0.06, board(R, 4.4, 2.4, function (g, w, h) {
      paperPanel(g, w, h, "Alternatives", c, "ALLOCATION");
      var v = [30, 25, 20, 15, 10], cols = ["#4d7c0f", "#a16207", "#0369a1", "#7c3aed", "#d4a017"], L = ["Private equity", "Real estate", "Hedge funds", "Infrastructure", "Commodities"];
      plotPie(g, 250, 330, 170, v, cols, 0.55, "#f4efe4");
      L.forEach(function (l, i) { g.fillStyle = cols[i]; g.fillRect(500, 170 + i * 64, 36, 36); tx(g, l + "  " + v[i] + "%", 556, 198 + i * 64, 32, "#1b1d22"); });
    }, { x: -4.6, paper: true, frame: "#3f3a2a" }));
    // an original abstract painting
    R.stage(0.1, board(R, 3.0, 2.1, function (g, w, h) {
      fillBg(g, w, h, "#f3ead8");
      [["#d94f30", 260, 300, 220], ["#1f4e8a", 700, 240, 260], ["#e8b93a", 920, 520, 160], ["#2f5d3a", 420, 600, 120]].forEach(function (a) { g.fillStyle = a[0]; g.beginPath(); g.arc(a[1], a[2], a[3], 0, Math.PI * 2); g.fill(); });
      g.strokeStyle = "#1b1d22"; g.lineWidth = 14; g.beginPath(); g.moveTo(60, 700); g.bezierCurveTo(400, 200, 800, 900, 1140, 120); g.stroke();
    }, { x: 3.8, paper: true, frame: "#c9a24f" }));
    // plinths with the asset classes
    var pl = [], cases = [], g0 = new T.Group();
    function plinth(x, z, h) { pl.push(B(1.2, h, 1.2, x, h / 2, z, "#f1efe8"), B(1.26, 0.04, 1.26, x, h, z, "#d8d4c8")); }
    plinth(-6.8, -3.4, 0.9); plinth(-3.2, -3.4, 0.9); plinth(3.2, -2.6, 0.9);
    for (var k = 0; k < 6; k++) { var hh = 0.3 + ((k * 7) % 5) * 0.12; pl.push(B(0.24, hh, 0.24, -7.1 + (k % 3) * 0.3, 0.92 + hh / 2, -3.55 + Math.floor(k / 3) * 0.3, ["#94a3b8", "#cbd5e1", "#64748b"][k % 3])); }
    for (var l = 0; l < 3; l++) for (var b = 0; b < 3 - l; b++) pl.push(B(0.32, 0.12, 0.16, -3.2 - (2 - l) * 0.17 + b * 0.34, 0.98 + l * 0.12, -3.4, "#e8b93a"));
    cases.push(B(1.0, 0.8, 1.0, -3.2, 1.32, -3.4, "#ffffff"));
    pl.push(B(0.6, 0.3, 0.4, 3.2, 1.07, -2.6, "#78716c"), B(0.3, 0.2, 0.3, 3.45, 1.02, -2.4, "#a8a29e"), C(0.04, 0.05, 0.4, 3.0, 1.3, -2.7, "#57534e", 8));
    // wine rack against the back wall
    pl.push(B(2.6, 2.4, 0.5, 8.2, 1.2, -HD + 0.65, "#4a2f1b"));
    for (var r = 0; r < 6; r++) for (var q = 0; q < 7; q++) pl.push(C(0.05, 0.05, 0.34, 7.1 + q * 0.36, 0.3 + r * 0.38, -HD + 0.9, (r + q) % 3 ? "#1f3b22" : "#5a1020", 8, Math.PI / 2));
    // a literal hedge for the hedge funds
    pl.push(B(2.2, 0.9, 0.9, 7.4, 0.55, 1.0, "#3f6b33"), B(2.3, 0.1, 1.0, 7.4, 0.05, 1.0, "#78716c"), Sp(0.5, 6.6, 1.05, 1.0, "#4f7d3a", 1, 0.8, 0.9), Sp(0.55, 7.4, 1.1, 1.0, "#5f8f43", 1, 0.8, 0.9), Sp(0.5, 8.2, 1.05, 1.0, "#4f7d3a", 1, 0.8, 0.9));
    g0.add(mesh(pl, MAT.vc, true, true)); g0.add(new T.Mesh(merge(cases), matT()));
    g0.add(placard(R, "Real estate", -6.8, 0.6, -2.79), placard(R, "Commodities", -3.2, 0.6, -2.79), placard(R, "Private equity", 3.2, 0.6, -1.99), placard(R, "Hedge funds", 7.4, 0.55, 1.52), placard(R, "Wine", 8.2, 2.32, -HD + 0.91));
    R.stage(0.2, g0);
    // centrepiece: a wind turbine for infrastructure
    var wt = new T.Group();
    wt.add(mesh([C(1.0, 1.1, 0.3, 0, 0.15, 0, "#f1efe8", 24), C(0.08, 0.16, 2.9, 0, 1.75, 0, "#f8fafc", 14), B(0.3, 0.28, 0.7, 0, 3.25, -0.05, "#f8fafc"), Sp(0.13, 0, 3.25, 0.34, "#f8fafc", 1, 1, 1.3)], MAT.vcG, true, true));
    var rot = new T.Group(); rot.position.set(0, 3.25, 0.4);
    rot.add(mesh([0, 1, 2].map(function (i) { return B(0.1, 1.3, 0.03, 0, 0.7, 0, "#f8fafc", 0, 0, 0); }).map(function (p, i) { p.g.rotateZ((i * Math.PI * 2) / 3); return p; }), MAT.vcG, true, false));
    wt.add(rot); wt.add(placard(R, "Infrastructure", 0, 0.15, 1.11));
    wt.position.set(-0.6, 0, -0.8);
    R.stage(0.46, wt);
    spin(R, rot, "z", 1.4);
    R.m(0.6, sitters([[-1.6, 3.6, Math.PI, "down"], [-0.6, 3.6, Math.PI, "hold", {}, { holdC: "#c9a24f" }]]).concat(B(2.6, 0.08, 0.6, -1.1, 0.46, 3.6, "#3a2a1f"), B(0.08, 0.42, 0.5, -2.3, 0.21, 3.6, "#1b1d22"), B(0.08, 0.42, 0.5, 0.1, 0.21, 3.6, "#1b1d22")));
    R.m(0.8, standers([[-6.8, -2.0, Math.PI, "point"], [-3.6, -2.0, Math.PI + 0.2, "down"], [3.6, -1.0, Math.PI, "hold", { holdC: "#1b1d22" }], [5.6, 2.4, -0.8, "point"], [3.8, -6.6, Math.PI, "down"], [-8.6, 2.6, 0.9, "phone"]]));
    R.m(0.9, [].concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3), plant(-hw + 1, -6.8, 1.2)));
    R.stage(1, neon(R, "Uncorrelated", -4.6, 3.5, -HD + 0.52, 0.4, "#bef264"));
    return R;
  }

  /* ---- 25. Valuation and modelling: spreadsheet wall, football field and the DCF ---- */
  function buildValuation(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: concreteTex(), rep: [5, 4.5], rough: 0.4, wall: "#f4f7fa", lights: "panels", stripe: c });
    R.stage(0.06, board(R, 6.4, 2.6, function (g, w, h) {
      fillBg(g, w, h, "#ffffff");
      g.fillStyle = "#e7f0f7"; g.fillRect(0, 0, w, 56); tx(g, "fx  =NPV(WACC, F12:J12) + TV / (1 + WACC)^5", 30, 38, 26, "#1b1d22", { f: MONO });
      var cols = ["", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5"], rows = [["Revenue", 120, 132, 145, 158, 171], ["EBITDA", 30, 34, 38, 42, 46], ["Capex", -9, -10, -10, -11, -12], ["Change in NWC", -2, -2, -3, -3, -3], ["Free cash flow", 15, 18, 20, 23, 25], ["Discount factor", 0.92, 0.84, 0.77, 0.71, 0.65], ["Present value", 13.8, 15.1, 15.4, 16.3, 16.3]];
      var cw = (w - 60) / 6, y0 = 80;
      gridLines(g, 30, y0, w - 60, 8 * 48, 6, 8, "#d4dde6");
      cols.forEach(function (t, i) { g.fillStyle = "#0284c7"; if (i) { g.fillRect(31 + i * cw, y0 + 1, cw - 2, 46); tx(g, t, 30 + i * cw + cw / 2, y0 + 32, 24, "#ffffff", { a: "center", w: 600 }); } });
      rows.forEach(function (r, j) {
        var y = y0 + 48 * (j + 1) + 32; if (j === 4 || j === 6) { g.fillStyle = "#fef3c7"; g.fillRect(31, y - 31, w - 62, 46); }
        tx(g, r[0], 40, y, 23, "#1b1d22", { w: j === 4 || j === 6 ? 700 : 400 });
        for (var i = 1; i < 6; i++) tx(g, String(r[i]), 30 + (i + 1) * cw - 14, y, 23, r[i] < 0 ? "#dc2626" : "#1b1d22", { a: "right", f: MONO });
      });
      g.strokeStyle = "#16a34a"; g.lineWidth = 5; g.strokeRect(31 + cw, y0 + 48 * 7 + 1, cw * 5 - 2, 46);
    }, { x: -3.4 }));
    R.stage(0.1, board(R, 3.6, 2.4, function (g, w, h) {
      paperPanel(g, w, h, "Football field", c, "€ / share");
      [["DCF", 0.42, 0.78], ["Trading comps", 0.3, 0.62], ["Precedents", 0.5, 0.88], ["52-week range", 0.22, 0.55], ["Analyst targets", 0.4, 0.7]].forEach(function (r, i) {
        var y = 170 + i * 92; tx(g, r[0], 40, y + 12, 28, "#1b1d22");
        g.fillStyle = ["#0284c7", "#38bdf8", "#0369a1", "#94a3b8", "#7dd3fc"][i]; g.fillRect(380 + r[1] * 760, y - 24, (r[2] - r[1]) * 760, 48);
      });
      g.fillStyle = "#dc2626"; g.fillRect(380 + 0.52 * 760, 130, 5, 470); tx(g, "price", 380 + 0.52 * 760 + 12, 150, 24, "#dc2626", { f: MONO });
    }, { x: 5.6, paper: true, frame: "#1b2a3a" }));
    desks(R, [[-7.8, -4.4, 0], [-5.4, -4.4, 0], [8.0, -4.4, 0], [-7.8, -1.6, Math.PI], [-5.4, -1.6, Math.PI]], { top: "#eef3f7", mon: 2, cell: 3 }, 0.2, 0.55, "code");
    // centrepiece: DCF blocks, each year's cash flow beside its present value, then terminal value and the total
    var dc = [B(9.6, 0.2, 1.6, 0, 0.1, 0, "#1b2a3a")], fcf = [0.6, 0.72, 0.8, 0.92, 1.0], x = -4.2;
    fcf.forEach(function (v, i) { var pv = v * Math.pow(0.92, i + 1); dc.push(B(0.42, v, 0.7, x, 0.2 + v / 2, -0.15, "#7dd3fc"), B(0.42, pv, 0.7, x + 0.46, 0.2 + pv / 2, 0.15, "#0284c7")); x += 1.15; });
    dc.push(B(0.9, 2.2, 0.9, x + 0.3, 1.3, 0, "#0369a1"), B(0.9, 2.9, 0.9, x + 1.6, 1.65, 0, "#d4a017"));
    var dg = grp(dc, MAT.vcG);
    var lab = rtex(R, 1920, 64, function (g, w, h) { fillBg(g, w, h, "#1b2a3a"); ["Y1", "Y2", "Y3", "Y4", "Y5"].forEach(function (t, i) { tx(g, t + " FCF → PV", 160 + i * 230, 44, 26, "#e0f2fe", { a: "center", f: MONO }); }); tx(g, "Terminal", 1440, 44, 28, "#e0f2fe", { a: "center", f: MONO }); tx(g, "Enterprise value", 1700, 44, 28, "#fde68a", { a: "center", f: MONO, w: 700 }); });
    var lm = new T.Mesh(new T.PlaneGeometry(9.6, 0.2), new T.MeshBasicMaterial({ map: lab })); lm.position.set(0, 0.1, 0.81); dg.add(lm);
    dg.position.set(0.8, 0, 1.8);
    R.stage(0.46, dg);
    R.m(0.8, standers([[-1.0, -6.6, Math.PI, "point"], [4.2, -6.4, Math.PI, "hold", { holdC: "#0284c7" }], [-3.4, 3.6, 0.6, "down"], [5.8, 3.8, -0.6, "point"], [8.6, -1.4, -1.6, "phone"]]));
    R.m(0.9, [].concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3), plant(hw - 1, -6.8, 1.1)));
    R.stage(1, neon(R, "Intrinsic value", -3.4, 3.5, -HD + 0.52, 0.4, "#7dd3fc"));
    return R;
  }

  /* ---- 26. M&A and LBO: the deal room ---- */
  function buildMna(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: carpetTex(), floorC: "#3a2a2e", rep: [8, 6], wall: "#2a1f24", panels: 2.0, panelC: "#221a1e", lights: "none", ceil: "#1e171a", stripe: c });
    var pd = [], pe = [];
    [-6, -2, 2, 6].forEach(function (x) { [-4.4, 0.6].forEach(function (z) { var L = pendant(x, z, 2.8, "#c9a24f"); pd = pd.concat(L.p); pe = pe.concat(L.e); }); });
    var pg = grp(pd, MAT.vcM); pg.add(mesh(pe, MAT.vcE, false, false)); R.stage(0.01, pg);
    R.stage(0.06, board(R, 6.0, 2.5, function (g, w, h) {
      screenPanel(g, w, h, "LBO · sources and uses", c, "IRR 22% · 2.7x");
      [["Senior debt", "450"], ["Mezzanine", "150"], ["Sponsor equity", "400"], ["Total sources", "1 000"]].forEach(function (r, i) { var y = 160 + i * 52; tx(g, r[0], 50, y, 27, i === 3 ? "#ffffff" : "#cbd5e1", { w: i === 3 ? 700 : 400 }); tx(g, r[1], 520, y, 27, "#ffffff", { a: "right", f: MONO }); });
      [["Purchase price", "950"], ["Fees", "50"]].forEach(function (r, i) { var y = 400 + i * 50; tx(g, r[0], 50, y, 27, "#cbd5e1"); tx(g, r[1], 520, y, 27, "#ffffff", { a: "right", f: MONO }); });
      var x0 = 620, y0 = 130, cw = 520, ch = 330, debt = [0.9, 0.78, 0.64, 0.5, 0.36, 0.22], eq = [0.25, 0.35, 0.46, 0.58, 0.72, 0.86];
      debt.forEach(function (v, i) { g.fillStyle = "#be123c"; g.fillRect(x0 + i * (cw / 6) + 10, y0 + ch - v * ch, cw / 6 - 20, v * ch); tx(g, "Y" + i, x0 + i * (cw / 6) + cw / 12, y0 + ch + 34, 20, "#8ea0c8", { a: "center", f: MONO }); });
      plotLine(g, x0 + cw / 12, y0, cw - cw / 6, ch, eq, "#4ade80", 6, 14);
      tx(g, "debt paydown", x0, y0 - 10, 22, "#fda4af", { f: MONO }); tx(g, "equity value", x0 + cw, y0 - 10, 22, "#4ade80", { a: "right", f: MONO });
    }, { x: -3.4 }));
    R.stage(0.1, board(R, 3.4, 2.3, function (g, w, h) {
      screenPanel(g, w, h, "Merger", c, "ACCRETIVE");
      g.fillStyle = "#3b82f6"; g.beginPath(); g.arc(260, 330, 130, 0, Math.PI * 2); g.fill(); g.fillStyle = "#f59e0b"; g.beginPath(); g.arc(520, 330, 100, 0, Math.PI * 2); g.fill();
      tx(g, "A", 260, 352, 80, "#ffffff", { a: "center", w: 700 }); tx(g, "B", 520, 352, 70, "#ffffff", { a: "center", w: 700 });
      arrow(g, 660, 330, 820, 330, "#ffffff", 8);
      g.fillStyle = c; g.beginPath(); g.arc(990, 330, 160, 0, Math.PI * 2); g.fill(); tx(g, "A+B", 990, 356, 76, "#ffffff", { a: "center", w: 700 });
      tx(g, "EPS +4.2%", w / 2, h - 60, 44, "#4ade80", { a: "center", w: 700, f: MONO });
    }, { x: 5.6 }));
    // tombstone shelves: lucite deal blocks
    var ts = [], tl = [], ti = [];
    [[-8.6, 2.4], [8.9, 1.6]].forEach(function (s) {
      ts = ts.concat(shelf(s[0], Z0, 0, s[1], 2.8, "#3a2a2e", ["#3a2a2e"], 0));
      for (var l = 0; l < 4; l++) for (var k = 0; k < Math.floor(s[1] / 0.42); k++) { var x = s[0] - s[1] / 2 + 0.3 + k * 0.42, y = 0.07 + l * ((2.8 - 0.1) / 5) + 0.2; tl.push(B(0.26, 0.34, 0.16, x, y, Z0 + 0.02, "#ffffff")); ti.push(B(0.18, 0.12, 0.01, x, y + 0.04, Z0 + 0.1, ["#be123c", "#c9a24f", "#1f4e8a", "#f8fafc"][(k + l) % 4])); }
    });
    var tg = grp(ts); tg.add(new T.Mesh(merge(tl), matT())); tg.add(mesh(ti, MAT.vcG, false, false));
    R.stage(0.12, tg);
    // signing table
    var st = [].concat(table(-1.2, -2.8, 4.2, 1.4, "#3a2418", "#1b1d22"));
    st = st.concat(chairs([[-2.2, -3.8, 0], [-0.2, -3.8, 0]], "#5a1f24"));
    st.push(B(0.42, 0.012, 0.56, -2.2, 0.8, -2.9, "#fbfaf5"), B(0.42, 0.012, 0.56, -0.2, 0.8, -2.9, "#fbfaf5"), C(0.014, 0.012, 0.32, -2.0, 0.82, -2.7, "#1b1d22", 6, Math.PI / 2, 0, 0.6), C(0.014, 0.012, 0.32, 0.0, 0.82, -2.7, "#d4af37", 6, Math.PI / 2, 0, -0.6));
    st.push(C(0.02, 0.02, 0.4, -1.2, 0.99, -3.2, "#c9a24f", 6), B(0.3, 0.2, 0.01, -1.05, 1.08, -3.2, "#be123c"));
    R.m(0.2, st);
    // centrepiece: the champagne tower
    var ct = new T.Group(), cp = rtable(0, 0, 0.95, "#1b1d22", "#c9a24f", 0.78), gl = [], wine = [];
    for (var L = 0; L < 4; L++) { var n = 4 - L; for (var a = 0; a < n; a++) for (var b2 = 0; b2 < n; b2++) { var gx = (a - (n - 1) / 2) * 0.2, gz = (b2 - (n - 1) / 2) * 0.2, gy = 0.8 + L * 0.2; gl.push(C(0.085, 0.035, 0.1, gx, gy + 0.15, gz, "#ffffff", 10), C(0.008, 0.008, 0.08, gx, gy + 0.06, gz, "#ffffff", 4), C(0.05, 0.05, 0.01, gx, gy + 0.01, gz, "#ffffff", 10)); wine.push(C(0.075, 0.04, 0.07, gx, gy + 0.14, gz, "#f5d061", 10)); } }
    cp.push(C(0.2, 0.17, 0.34, 0.72, 0.95, 0.3, "#cfd5dc", 16), C(0.06, 0.06, 0.38, 0.68, 1.15, 0.3, "#1f3b22", 10, 0, 0.3), C(0.025, 0.06, 0.1, 0.62, 1.38, 0.3, "#c9a24f", 8, 0, 0.3));
    ct.add(mesh(cp, MAT.vcM, true, true)); ct.add(mesh(wine, MAT.vcG, false, false)); ct.add(new T.Mesh(merge(gl), matT()));
    ct.position.set(5.2, 0, 1.6);
    R.stage(0.46, ct);
    R.m(0.55, sitters([[-2.2, -3.8, 0, "type"], [-0.2, -3.8, 0, "type"]]));
    R.m(0.8, standers([[-4.0, 1.4, Math.PI / 2, "point"], [-3.2, 1.4, -Math.PI / 2, "point"], [-1.2, -5.0, 0, "down"], [4.0, 2.4, 0.9, "hold", { holdC: "#f5d061" }], [6.2, 2.6, -0.9, "hold", { holdC: "#f5d061" }], [8.2, -2.6, -1.8, "phone"]]));
    R.m(0.9, [].concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3)));
    R.stage(1, neon(R, "Deal closed", -3.4, 3.5, -HD + 0.52, 0.4, "#fda4af"));
    return R;
  }

  /* ---- 27. Portfolio management: the war room with a giant allocation pie ---- */
  function buildPm(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floor: "#17131f", wall: "#1a1626", lights: "spots", lightC: "#fbe8ff", ceil: "#120f19", stripe: c });
    R.stage(0.06, board(R, 9.0, 2.6, function (g, w, h) {
      drawWorld(g, 0, 0, w, h, "#3b2a4a", "#0c0a14", "rgba(192,38,211,.12)");
      [["US 42%", 0.24, 0.33, 60], ["Europe 24%", 0.52, 0.26, 44], ["Asia 18%", 0.78, 0.36, 40], ["EM 10%", 0.34, 0.68, 30], ["Gulf & Africa 6%", 0.56, 0.5, 24]].forEach(function (d) {
        var x = d[1] * w, y = d[2] * h, gr = g.createRadialGradient(x, y, 0, x, y, d[3] * 2.2); gr.addColorStop(0, "rgba(240,171,252,.9)"); gr.addColorStop(1, "rgba(192,38,211,0)");
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, d[3] * 2.2, 0, Math.PI * 2); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.fill();
        tx(g, d[0], x + 16, y - 14, 30, "#ffffff", { w: 600, f: MONO });
      });
      tx(g, "Global allocation", 30, 54, 40, "#f5d0fe", { w: 700 });
    }, { x: 0, frame: "#2a1f3a" }));
    [-1, 1].forEach(function (s) {
      R.stage(0.12, board(R, 2.4, 1.6, function (g, w, h) {
        screenPanel(g, w, h, s < 0 ? "Risk · VaR" : "Performance", c, s < 0 ? "95%" : "YTD +9.8%");
        if (s < 0) plotBars(g, 60, 150, w - 120, h - 210, [0.2, 0.35, 0.5, 0.75, 0.9, 0.7, 0.45, 0.25, 0.12], "#c084fc", 0.15);
        else { plotLine(g, 60, 150, w - 120, h - 210, [0.2, 0.3, 0.26, 0.4, 0.46, 0.5, 0.62, 0.6, 0.74, 0.8], "#f0abfc", 6, 14); plotLine(g, 60, 150, w - 120, h - 210, [0.2, 0.26, 0.24, 0.32, 0.36, 0.38, 0.46, 0.44, 0.52, 0.56], "#94a3b8", 4, 0, [10, 8]); }
      }, { x: s * (hw - 0.55), y: 1.9, z: -7.3, ry: -s * Math.PI / 2, frame: "#2a1f3a", pw: 1000 }));
    });
    // the round war-room table
    var tb = [C(2.7, 2.7, 0.08, 0, 0.78, -1.2, "#241d30", 48), C(2.72, 2.72, 0.03, 0, 0.83, -1.2, "#c9a24f", 48), C(1.4, 1.6, 0.74, 0, 0.37, -1.2, "#120f19", 32)], seats = [];
    for (var k = 0; k < 9; k++) { var a = -Math.PI / 2 + ((k - 4) / 8) * Math.PI * 1.5, sx = Math.cos(a) * 3.3, sz = -1.2 + Math.sin(a) * 3.3, ry = Math.atan2(-sx, -1.2 - sz); tb = tb.concat(chair(sx, sz, ry, "#3b2a4a")); seats.push([sx, sz, ry, k % 3 ? "down" : "type"]); }
    R.m(0.3, tb);
    // centrepiece: the allocation pie, extruded by weight
    var pie = new T.Group(), parts = [], a0 = 0;
    [[45, 0.9, "#c026d3"], [25, 0.62, "#3b82f6"], [15, 0.46, "#22c55e"], [10, 0.34, "#f59e0b"], [5, 0.2, "#e2e8f0"]].forEach(function (s) {
      var a1 = a0 + (s[0] / 100) * Math.PI * 2, mid = (a0 + a1) / 2;
      parts.push(wedge(1.7, s[1], a0 + 0.015, a1 - 0.015, Math.cos(mid) * 0.12, 0, -Math.sin(mid) * 0.12, s[2]));
      a0 = a1;
    });
    pie.add(mesh(parts, MAT.vcG, true, true)); pie.position.set(0, 0.86, -1.2);
    R.stage(0.46, spin(R, pie, "y", 0.18));
    R.m(0.55, sitters(seats.slice(0, 5)));
    R.m(0.65, sitters(seats.slice(5)));
    R.m(0.8, standers([[-6.4, -5.6, Math.PI, "point"], [6.2, -5.4, Math.PI - 0.4, "hold", { holdC: "#c026d3" }], [-5.6, 2.8, 0.8, "down"], [5.8, 3.0, -0.8, "phone"]]));
    R.m(0.9, [].concat(plant(-hw + 1, 7.6, 1.3), plant(hw - 1, 7.6, 1.3)));
    R.stage(1, neon(R, "Alpha", 0, 3.52, -HD + 0.52, 0.4, "#f0abfc", { f: SERIF, w: 400 }));
    return R;
  }

  /* ---- 28. Interviews: the partner's office at the top ---- */
  function buildPartner(F) {
    var R = newRoom(F), hw = Wd(F.f.i) / 2, c = F.f.c;
    finish(R, { floorTex: woodTex(), rep: [4, 3], wall: "#e9dfcf", panels: 1.8, panelC: "#d8cab3", lights: "spots", lightC: "#fff1d6", stripe: c });
    R.m(0.08, [B(7.2, 0.02, 5.2, -0.6, 0.08, -1.6, "#7a2e22"), B(6.6, 0.022, 4.6, -0.6, 0.081, -1.6, "#c9a24f"), B(6.2, 0.024, 4.2, -0.6, 0.082, -1.6, "#1f3b5c"), B(2.4, 0.026, 1.6, -0.6, 0.083, -1.6, "#7a2e22")], MAT.vc, false);
    // diplomas
    var dips = [["Level I", "Passed"], ["Level II", "Passed"], ["Level III", "Passed"], ["Master of Finance", "With distinction"], ["Financial modelling", "Certificate"], ["Finance Ninja", "Partner"]];
    var dg = new T.Group();
    dips.forEach(function (d, i) {
      dg.add(board(R, 1.1, 0.8, function (g, w, h) {
        fillBg(g, w, h, "#fbf7ec"); g.strokeStyle = "#c9a24f"; g.lineWidth = 16; g.strokeRect(30, 30, w - 60, h - 60);
        tx(g, "CERTIFICATE", w / 2, 210, 60, "#8a6a20", { a: "center", f: MONO }); tx(g, d[0], w / 2, 420, 110, "#1b1d22", { a: "center", f: SERIF }); tx(g, d[1], w / 2, 560, 60, "#555", { a: "center", f: SERIF });
        g.fillStyle = "#b91c1c"; g.beginPath(); g.arc(w - 170, h - 160, 70, 0, Math.PI * 2); g.fill();
      }, { x: -7.6 + (i % 3) * 1.4, y: 2.6 - Math.floor(i / 3) * 1.05, paper: true, frame: "#3a2a1f", pw: 1200, noShadow: true }));
    });
    R.stage(0.06, dg);
    var sh = [].concat(shelf(4.2, Z0, 0, 3.0, 3.3, "#4a2f1b", BOOKS, 0.92), shelf(7.4, Z0, 0, 3.0, 3.3, "#4a2f1b", BOOKS, 0.92));
    R.m(0.12, sh);
    // executive desk, leather chair and the candidate's chair
    var ed = desk(-0.6, -3.6, Math.PI, { w: 2.6, mon: 1, top: "#4a2f1b", leg: "#3a2418", laptop: true, chair: "#3a2418" });
    var lp = lampDesk(-1.6, 0.765, -3.4, "#1f6b3a");
    var eg = grp(ed.p.concat(lp.p, B(2.6, 0.7, 0.06, -0.6, 0.38, -3.22, "#3a2418"), B(0.5, 0.1, 0.06, 0.5, 0.82, -3.25, "#c9a24f"), C(0.05, 0.05, 0.14, -0.1, 0.84, -3.5, "#f8f6f0", 10)));
    eg.add(screens(ed.s, "atlas")); eg.add(mesh(lp.e, MAT.vcE, false, false));
    R.stage(0.2, eg);
    R.m(0.24, chairs([[-0.6, -1.9, Math.PI, 0, "#7a2e22"]]));
    // sofa corner
    var sf = [].concat(sofa(7.6, 1.6, -Math.PI / 2, 2.6, "#5b3a22"), armchair(4.4, 3.8, Math.PI * 0.8, "#5b3a22"), rtable(5.6, 1.8, 0.7, "#2b1d12", "#c9a24f", 0.45));
    sf.push(C(0.05, 0.04, 0.24, 5.5, 0.6, 1.7, "#7a4a1a", 10), C(0.04, 0.03, 0.08, 5.8, 0.52, 1.9, "#f8f6f0", 8));
    R.m(0.3, sf);
    // centrepiece: a model of this very tower in a glass case
    var mt = new T.Group(), mp = [B(1.4, 1.0, 1.4, 0, 0.5, 0, "#2b1d12"), B(1.46, 0.05, 1.46, 0, 1.02, 0, "#c9a24f"), B(1.0, 0.18, 1.0, 0, 1.14, 0, "#d9cfc0")];
    FLOORS.forEach(function (f, i) { var w = (i < 10 ? 0.8 : i < 20 ? 0.68 : 0.58); mp.push(B(w, 0.06, 0.5, 0, 1.26 + i * 0.065, 0, f.c)); });
    mp.push(B(0.6, 0.12, 0.52, 0, 1.26 + 28 * 0.065, 0, "#2f3640"), C(0.01, 0.03, 0.4, 0, 1.26 + 28 * 0.065 + 0.26, 0, "#c9a24f", 6));
    mt.add(mesh(mp, MAT.vcG, true, true)); mt.add(new T.Mesh(merge([B(1.2, 2.5, 1.2, 0, 2.3, 0, "#ffffff")]), matT()));
    mt.add(placard(R, "Finance Ninja HQ", 0, 0.75, 0.71, 0, 0.8));
    mt.position.set(-7.4, 0, 0.2);
    R.stage(0.46, mt);
    R.m(0.55, sitters([[-0.6, -4.3, 0, "type", { suit: true }]]));
    R.m(0.62, sitters([[-0.6, -1.9, Math.PI, "down", { suit: true, top: "#1f2738" }]]));
    R.m(0.8, standers([[2.4, -2.6, -2.2, "hold", { holdC: "#c9a24f" }], [7.2, -6.4, Math.PI, "point"]]));
    var fl = lampFloor(8.6, -1.4, 1.7);
    var dc = grp([].concat(plant(-hw + 1, 7.6, 1.4), plant(hw - 1, 7.6, 1.4), plant(-hw + 1, -6.8, 1.2), fl.p, rod([8.4, 0, 5.6], [8.4, 1.1, 5.0], 0.03, "#c9a24f"), rod([8.8, 0, 5.4], [8.4, 1.1, 5.0], 0.03, "#c9a24f"), rod([8.1, 0, 5.2], [8.4, 1.1, 5.0], 0.03, "#c9a24f"), C(0.09, 0.07, 1.1, 8.4, 1.3, 4.9, "#c9a24f", 14, -0.9)), MAT.vcM);
    dc.add(mesh(fl.e, MAT.vcE, false, false));
    R.stage(0.9, dc);
    R.stage(1, neon(R, "You're hired!", 4.2, 3.52, -HD + 0.52, 0.4, "#ffd166", { f: SERIF, w: 400 }));
    return R;
  }

  Object.assign(BUILDERS, { deriv: buildDeriv, alts: buildAlts, valuation: buildValuation, mna: buildMna, pm: buildPm, partner: buildPartner });

  function applyRoom(R, p) {
    var anyNew = false;
    R.stages.forEach(function (o) {
      var want = p >= o.userData.t - 1e-6;
      if (want && !o.visible) { o.visible = true; o.userData.pop = reduced ? 1 : 0; pops.push(o); anyNew = true; }
      else if (!want && o.visible) { o.visible = false; o.scale.y = 0.001; }
    });
    R.lk = p <= 0 ? 0 : p >= 1 ? 1.6 : 0.35 + 0.7 * p;
    if (anyNew) renderer.shadowMap.needsUpdate = true;
  }
  function applyFloor(F) {
    var f = F.f, p = shownP(f), m = mastered(f.i);
    var a = p <= 0 ? 0 : 0.4 + 0.6 * Math.min(1, p / 0.6);
    if (F.shown !== a) { tint(F.shell, a); F.shown = a; }
    F.shM.emissiveIntensity = m ? 0.14 : 0;
    var grey = new T.Color("#9aa0a7"), fc = new T.Color(f.c);
    F.bm.color.copy(grey).lerp(fc, a);
    F.bm.emissiveIntensity = (m ? 0.95 : 0.12 * a) + F.hover;
    var k = p <= 0 ? 0.55 : m ? 1.9 : 0.75 + 0.6 * p;
    F.lm.color.setRGB(k, k * 0.97, k * (m ? 0.86 : 0.92));
    if (F.room) applyRoom(F.room, p);
  }
  // rooms are built one at a time, nearest first, and only near the camera;
  // far rooms are hidden, and on a phone dropped from memory
  var lazyBusy = false;
  function disposeRoom(F) {
    var R = F.room;
    scene.remove(R.g);
    R.g.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material && !o.material.userData.shared) o.material.dispose();
    });
    R.tex.forEach(function (t) { t.dispose(); });
    tickers = tickers.filter(function (t) { return t.r !== R; });
    pops = pops.filter(function (o) { return R.stages.indexOf(o) < 0; });
    F.room = null;
    F.lights.visible = true;
  }
  function lazyRooms() {
    // nearest rooms first; on a phone keep at most `cap` rooms in memory
    var cam = camera.position, all = [], todo = [];
    var bR = phone ? 70 : 110, vR = phone ? 110 : 300, dR = 95, cap = phone ? 8 : 99;
    F3.forEach(function (F) {
      if (!F.f.room || !BUILDERS[F.f.room]) return;
      var cy = base(F.f.i) + 2, d = Math.hypot(cam.x, (cam.y - cy) * 1.6, cam.z);
      F.dist = sel === F.f.i ? 0 : d;
      all.push(F);
    });
    all.sort(function (a, b) { return a.dist - b.dist; });
    all.forEach(function (F, k) {
      var want = k < cap && F.dist < bR;
      if (!F.room && want) todo.push(F);
      if (F.room) {
        if (phone && !want && (F.dist > dR || k >= cap + 2)) { disposeRoom(F); renderer.shadowMap.needsUpdate = true; return; }
        var vis = F.dist < vR;
        if (F.room.g.visible !== vis) { F.room.g.visible = vis; renderer.shadowMap.needsUpdate = true; }
        F.lights.visible = !vis;
      }
    });
    todo.sort(function (a, b) { return a.dist - b.dist; });
    lazyBusy = todo.length > 1;
    todo.slice(0, todo.length && todo[0].dist === 0 ? 2 : 1).forEach(function (F) {
      var t0 = performance.now();
      F.room = BUILDERS[F.f.room](F);
      F.buildMs = performance.now() - t0;
      applyRoom(F.room, shownP(F.f));
      F.lights.visible = false;
      renderer.shadowMap.needsUpdate = true;
      needs = 3;
    });
  }
  // the shared room light follows the floor in view
  var lightF = -1;
  function placeRoomLight(dt) {
    var i = typeof sel === "number" && sel >= 0 && sel < NF ? sel : rig.r < 70 ? nearestFloor(rig.y) : -1;
    var F = i >= 0 ? F3[i] : null, want = F && F.room && F.room.g.visible ? F.room.lk : 0;
    if (i !== lightF) {
      if (roomLight.intensity < 0.05 || lightF < 0) { lightF = i; if (i >= 0) roomLight.position.y = base(i) + CEIL - 0.6; }
      else want = 0;
    }
    var d = want - roomLight.intensity;
    if (Math.abs(d) > 0.002) { roomLight.intensity += d * Math.min(1, dt * 4); return true; }
    roomLight.intensity = want;
    return false;
  }

  /* ---------------- camera rig and input ---------------- */
  var rig = { x: 0, y: 70, z: 0, r: 240, th: 0.24, ph: 1.64 };
  var goal = Object.assign({}, rig);
  var sel = null, viewOff = 0, lastInteract = 0, needs = 3;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function interact() { lastInteract = performance.now(); hideHint(); }
  function vfov() { return host.clientWidth / Math.max(1, host.clientHeight) < 0.8 ? 55 : 45; }
  function drawerW() { var w = host.clientWidth; return w > 860 ? Math.min(580, w) : 0; }
  function listW() { return host.clientWidth > 860 && !flat ? 300 : 0; }
  // parts of the canvas hidden by the phone header, the controls or the floor card
  var obs = { t: 0, b: 0 };
  function measureObs() {
    var h = host.clientHeight, t = 0, lim = h;
    if (host.clientWidth <= 860 && h) {
      var top = document.querySelector(".top"), hr = host.getBoundingClientRect();
      if (top) t = clamp(top.getBoundingClientRect().bottom - hr.top, 0, h * 0.3);
      var ctl = q(".tw-ctl"), c = q("#twCard");
      if (ctl && ctl.offsetParent) lim = Math.min(lim, ctl.offsetTop);
      if (c && !c.hidden && c.offsetParent) lim = Math.min(lim, c.offsetTop);
    }
    obs.t = t; obs.b = clamp(h - lim, 0, h * 0.6);
  }
  function fitR(i, withDrawer) {
    var w = host.clientWidth - listW() - (withDrawer ? drawerW() : 0), h = Math.max(1, host.clientHeight);
    var hv = Math.max(160, h - obs.t - obs.b), portrait = w / h < 0.8;
    // on a portrait phone show the middle of the floor; drag to look along it
    var W = i < 0 ? 32 : i >= NF ? 34 : (Wd(i) + 1) * (portrait ? 0.72 : 1);
    var tv = Math.tan((vfov() * Math.PI) / 360), tH = tv * (w / h), tV = tv * (hv / h);
    var d = Math.max((W / 2) / tH, (i < 0 ? 7 : i >= NF ? 26 : 3.6) / tV);
    return (i < 0 ? 12 : i >= NF ? 0 : HD * 0.45) + d;
  }
  function overR() {
    if (!phone) return 240;
    var h = Math.max(1, host.clientHeight), hv = Math.max(160, h - obs.t - obs.b);
    return 94 / (Math.tan((vfov() * Math.PI) / 360) * (hv / h));
  }
  var FOFF = 0.9; // camera target above the slab, tuned so the room sits mid-screen
  function floorY(i) { return i < 0 ? 4.6 : i >= NF ? TOPY + 12 : base(i) + FOFF; }
  function nearestFloor(y) {
    if (y < LOB - 1) return -1;
    if (y > TOPY + 4) return NF;
    return clamp(Math.round((y - FOFF - LOB) / FH), 0, NF - 1);
  }
  function focus(i, open) {
    interact();
    if (i === "elev") {
      // close-up of the glass cabin wherever it is heading
      sel = null; hideCard();
      goal.x = EX - 1; goal.z = EZ; goal.y = elev.goal + 1.7;
      goal.th = 0.62; goal.ph = 1.42; goal.r = 17;
      while (goal.th - rig.th > Math.PI) goal.th -= Math.PI * 2;
      while (rig.th - goal.th > Math.PI) goal.th += Math.PI * 2;
      lazyRooms(); markList();
      return;
    }
    sel = i;
    var willOpen = open && i >= 0 && i < NF && FLOORS[i].ids.length === 1;
    goal.x = 0; goal.z = 0; goal.y = floorY(i);
    goal.th = i >= NF ? 0.25 : 0;
    goal.ph = i >= NF ? 1.32 : i < 0 ? 1.52 : 1.45;
    showCard(i);
    goal.r = fitR(i, willOpen);
    while (goal.th - rig.th > Math.PI) goal.th -= Math.PI * 2;
    while (rig.th - goal.th > Math.PI) goal.th += Math.PI * 2;
    lazyRooms();
    clearTimeout(focus.t);
    if (willOpen) focus.t = setTimeout(function () { openSubject(FLOORS[i].ids[0]); }, reduced ? 50 : 850);
    markList();
  }
  function overview() {
    interact(); sel = null; hideCard();
    goal.x = 0; goal.z = 0; goal.y = phone ? 78 : 70; goal.r = overR(); goal.th = 0.24; goal.ph = 1.64;
    markList();
  }
  function openSubject(id) {
    var fi = floorOfNode(id);
    if (fi > -1) { pref.study = fi; savePref(); }
    if (FN) FN.openNode(id);
    refresh(true);
  }

  var ptrs = new Map(), drag = null, snapT = 0;
  function scheduleSnap() {
    clearTimeout(snapT);
    snapT = setTimeout(function () {
      if (goal.r > 150) return;
      var i = nearestFloor(goal.y);
      goal.y = floorY(i);
      showPill(i);
    }, 260);
  }
  cv.addEventListener("wheel", function (e) {
    e.preventDefault();
    interact();
    if (e.ctrlKey || e.shiftKey) { goal.r = clamp(goal.r * Math.exp(e.deltaY * 0.0028), 8, 480); return; }
    var dy = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
    goal.y = clamp(goal.y - dy * 0.05 * Math.max(0.6, goal.r / 90), 1.5, TOPY + 40);
    showPill(nearestFloor(goal.y));
    scheduleSnap();
  }, { passive: false });
  cv.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    try { cv.setPointerCapture(e.pointerId); } catch (er) {}
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
    if (ptrs.size === 1) drag = { moved: false, mode: null, t: performance.now() };
    if (ptrs.size === 2) { var a = Array.from(ptrs.values()); drag = { moved: true, mode: "pinch", d0: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), r0: goal.r }; }
    interact();
  });
  cv.addEventListener("pointermove", function (e) {
    var p = ptrs.get(e.pointerId);
    if (!p) { if (e.pointerType === "mouse") hoverAt(e.clientX, e.clientY); return; }
    var dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (!drag) return;
    if (drag.mode === "pinch" && ptrs.size === 2) {
      var a = Array.from(ptrs.values()), d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y);
      goal.r = clamp(drag.r0 * (drag.d0 / Math.max(10, d)), 8, 480);
      return;
    }
    if (!drag.moved && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 6) {
      drag.moved = true;
      drag.mode = e.pointerType === "mouse" ? "orbit" : Math.abs(e.clientY - p.sy) > Math.abs(e.clientX - p.sx) * 1.2 ? "ride" : "orbit";
      cv.classList.add("drag"); hideTip();
    }
    if (!drag.moved) return;
    interact();
    if (drag.mode === "orbit") {
      goal.th -= dx * 0.0055;
      goal.ph = clamp(goal.ph - dy * 0.004, 0.45, 1.95);
    } else if (drag.mode === "ride") {
      goal.y = clamp(goal.y + dy * 0.1 * Math.max(0.6, goal.r / 80), 1.5, TOPY + 40);
      showPill(nearestFloor(goal.y));
      scheduleSnap();
    }
  });
  function endPtr(e) {
    var p = ptrs.get(e.pointerId);
    ptrs.delete(e.pointerId);
    if (p && drag && !drag.moved && ptrs.size === 0 && e.type === "pointerup") clickAt(e.clientX, e.clientY);
    if (ptrs.size === 0) { drag = null; cv.classList.remove("drag"); }
  }
  cv.addEventListener("pointerup", endPtr);
  cv.addEventListener("pointercancel", endPtr);
  cv.addEventListener("pointerleave", function () { if (!ptrs.size) { hideTip(); setHover(null); } });
  ["touchstart", "touchmove"].forEach(function (n) { cv.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });

  var ray = T && new T.Raycaster(), ndc = T && new T.Vector2(), hitV = T && new T.Vector3();
  function pickAt(cx, cy) {
    var r = cv.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    var best = null, bd = 1e9;
    pickBoxes.forEach(function (b) {
      if (ray.ray.intersectBox(b.box, hitV)) { var d = hitV.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = b; } }
    });
    return best;
  }
  function clickAt(cx, cy) {
    var b = pickAt(cx, cy);
    if (!b) return;
    if (b.i === "elev") { var nf = ninjaFloor(); focus(nf >= NF ? NF : nf, false); return; }
    focus(b.i, true);
  }
  var hoverF = null, hoverQ = 0;
  function setHover(i) {
    if (hoverF === i) return;
    if (hoverF != null && F3[hoverF]) { F3[hoverF].hover = 0; applyFloor(F3[hoverF]); }
    hoverF = i;
    if (i != null && F3[i]) { F3[i].hover = 0.5; applyFloor(F3[i]); }
    needs = 2;
  }
  function hoverAt(cx, cy) {
    if (hoverQ) return;
    hoverQ = requestAnimationFrame(function () {
      hoverQ = 0;
      if (!camera) return;
      var b = pickAt(cx, cy);
      var tip = q("#twTip");
      if (!b) { hideTip(); setHover(null); cv.style.cursor = ""; return; }
      cv.style.cursor = "pointer";
      var label;
      if (b.i === "elev") label = "<b>Elevator</b><span>Your ninja is on " + esc(floorName(ninjaFloor())) + "</span>";
      else if (b.i === -1) label = "<b>Lobby</b><span>Finance Ninja headquarters</span>";
      else if (b.i >= NF) label = "<b>Rooftop</b><span>" + (allDone ? "Open, you did it" : "Opens at 100%. You're at " + pc(overall)) + "</span>";
      else { var f = FLOORS[b.i]; label = '<b style="--fc:' + f.c + '">' + String(b.i + 1).padStart(2, "0") + " · " + esc(f.n) + "</b><span>" + pc(f.p) + " · " + f.d + " of " + f.t + " topics" + (locked(b.i) ? " · elevator locked" : mastered(b.i) ? " · mastered" : "") + "</span>"; }
      tip.innerHTML = label;
      var r = host.getBoundingClientRect();
      tip.style.transform = "translate(" + Math.min(cx - r.left + 16, r.width - 250) + "px," + (cy - r.top + 16) + "px)";
      tip.classList.add("on");
      setHover(typeof b.i === "number" && b.i >= 0 && b.i < NF ? b.i : null);
    });
  }
  function hideTip() { var t = q("#twTip"); if (t) t.classList.remove("on"); }
  window.addEventListener("keydown", function (e) {
    if (app.dataset.view !== "tower" || app.classList.contains("open")) return;
    if (e.target && e.target.closest && e.target.closest("input,textarea,select,[contenteditable]")) return;
    var cur = sel != null && typeof sel === "number" ? sel : nearestFloor(goal.y);
    if (e.key === "ArrowUp" || e.key === "PageUp") { e.preventDefault(); focus(Math.min(NF, cur + 1), false); }
    else if (e.key === "ArrowDown" || e.key === "PageDown") { e.preventDefault(); focus(Math.max(-1, cur - 1), false); }
    else if (e.key === "Enter" && typeof sel === "number" && sel >= 0 && sel < NF) { openSubject(FLOORS[sel].ids[0]); }
  });

  /* ---------------- HTML overlay: list, card, pill, 2D ---------------- */
  var ICON = {
    lock: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="7" width="9" height="6.5" rx="1.5"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7"/></svg>',
    check: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.4 3 3 6-6.6"/></svg>',
    ninja: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12.6 6.4l2.6-1.6M12.8 8l2.7.3" class="b"/><circle cx="7.6" cy="8" r="6" class="f"/><rect x="3" y="6.3" width="9.2" height="3.2" rx="1.6" class="k"/><circle cx="5.9" cy="7.9" r=".85" class="e"/><circle cx="9.3" cy="7.9" r=".85" class="e"/></svg>',
  };
  function floorName(i) { return i < 0 ? "the lobby" : i >= NF ? "the rooftop" : "floor " + (i + 1) + ", " + FLOORS[i].n; }
  function buildList() {
    var h = '<li><button class="tw-row roof" data-f="' + NF + '" style="--fc:#d4a017"><i></i><span class="n">R</span><span class="m">Rooftop</span><span class="p"></span><span class="s"></span></button></li>';
    for (var i = NF - 1; i >= 0; i--) {
      var f = FLOORS[i];
      h += '<li><button class="tw-row" data-f="' + i + '" style="--fc:' + f.c + '"><i></i><span class="n">' + String(i + 1).padStart(2, "0") + '</span><span class="m">' + esc(f.n) + '</span><span class="p"></span><span class="s"></span></button></li>';
    }
    h += '<li><button class="tw-row lobby" data-f="-1" style="--fc:#8a8f98"><i></i><span class="n">L</span><span class="m">Lobby</span><span class="p"></span><span class="s"></span></button></li>';
    q("#twFloors").innerHTML = h;
    var fl = '<div class="tf-roof" data-f="' + NF + '"><span>Rooftop</span><b></b></div>';
    for (var j = NF - 1; j >= 0; j--) {
      var g = FLOORS[j];
      fl += '<button class="tf-row" data-f="' + j + '" style="--fc:' + g.c + '"><span class="n">' + String(j + 1).padStart(2, "0") + '</span><span class="m">' + esc(g.n) + '</span><span class="p"></span><span class="s"></span></button>';
    }
    fl += '<div class="tf-lobby"><span>Finance Ninja</span></div>';
    q("#twFlatT").innerHTML = fl;
  }
  function markList() {
    var nf = ninjaFloor();
    [].forEach.call(host.querySelectorAll(".tw-row, .tf-row"), function (b) {
      var i = +b.dataset.f, isF = i >= 0 && i < NF;
      var f = isF ? FLOORS[i] : null;
      var p = isF ? f.p : i >= NF ? overall : 1;
      var lk = isF ? locked(i) : i >= NF ? !allDone : false, ms = isF && mastered(i);
      b.style.setProperty("--w", (p * 100).toFixed(1) + "%");
      b.classList.toggle("zero", !FURNISHED && isF && f.p <= 0);
      b.classList.toggle("locked", lk);
      b.classList.toggle("done", ms || (i >= NF && allDone));
      b.classList.toggle("here", i === nf);
      b.setAttribute("aria-current", sel === i ? "true" : "false");
      var pp = b.querySelector(".p"); if (pp) pp.textContent = i === -1 ? "" : pc(p);
      var s = b.querySelector(".s"); if (s) s.innerHTML = i === nf ? ICON.ninja : ms ? ICON.check : lk ? ICON.lock : "";
      b.setAttribute("aria-label", (isF ? "Floor " + (i + 1) + ", " + f.n + ", " + pc(p) : i >= NF ? "Rooftop, opens at 100%" : "Lobby") + (lk ? ", elevator locked" : "") + (i === nf ? ", your ninja is here" : ""));
    });
    var done = FLOORS.filter(function (f, i) { return mastered(i); }).length;
    q("#twAll").textContent = Math.round(overall * 100);
    q("#twSub").textContent = done + " of " + NF + " floors mastered · rooftop opens at 100%";
    var r = q(".tf-roof b"); if (r) r.textContent = allDone ? "Open" : pc(overall);
  }
  host.addEventListener("click", function (e) {
    var b = e.target.closest("[data-f]");
    if (b && (b.classList.contains("tw-row") || b.classList.contains("tf-row"))) {
      var i = +b.dataset.f;
      if (flat) { if (i >= 0 && i < NF) { if (FLOORS[i].ids.length === 1) openSubject(FLOORS[i].ids[0]); else { sel = i; showCard(i); } } return; }
      if (phone) q("#twList").classList.remove("on");
      focus(i, true);
      return;
    }
    var o = e.target.closest("[data-open]");
    if (o) { openSubject(o.dataset.open); return; }
    var a = e.target.closest("[data-act]");
    if (!a) return;
    var act = a.dataset.act;
    if (act === "over") overview();
    else if (act === "ninja") { var nf = ninjaFloor(); focus(nf, false); }
    else if (act === "floors") q("#twList").classList.toggle("on");
    else if (act === "flat") setFlat(!flat);
    else if (act === "close") { hideCard(); sel = null; markList(); }
  });
  function showCard(i) {
    var c = q("#twCard"), h;
    if (i === "elev") return;
    if (i === -1) h = '<h3>Lobby</h3><p class="mt">Finance Ninja headquarters. Scroll up to ride to your floors.</p>';
    else if (i >= NF) h = "<h3>Rooftop</h3><p class=\"mt\">" + (allDone ? "Every topic is done. The crown is open." : "Opens when every floor is at 100%. You're at " + pc(overall) + ".") + "</p>";
    else {
      var f = FLOORS[i], nf = ninjaFloor();
      var st = mastered(i) ? "Mastered. Lights fully on." : locked(i) ? "Elevator locked until floor " + (frontier + 1) + ", " + esc(FLOORS[frontier].n) + ", is mastered. You can still study it." : FURNISHED ? (f.p > 0 ? "In progress. Master it to light it up fully." : "Not started. Tick topics to master it and light it up fully.") : f.p > 0 ? "In progress. Furniture and people arrive as you tick topics." : "Empty and grey. Tick a topic to start furnishing it.";
      h = '<p class="ey" style="--fc:' + f.c + '"><i></i>Floor ' + (i + 1) + (i === nf ? " · your ninja is here" : "") + "</p><h3>" + esc(f.n) + '</h3><p class="mt">' + pc(f.p) + " · " + f.d + " of " + f.t + " topics. " + st + "</p>";
      if (!f.room) h += '<p class="mt soon">Room design coming next round.</p>';
      var fids = floorIds(f);
      h += '<div class="subs">' + fids.map(function (id) {
        var nd = FN && FN.by(id);
        if (!nd) return "";
        var p = FN.total(nd) ? FN.done(nd) / FN.total(nd) : 0;
        return '<button class="btn' + (fids.length > 1 ? " ghost" : "") + '" data-open="' + esc(id) + '">' + esc(nd.name) + " · " + pc(p) + "</button>";
      }).join("") + "</div>";
    }
    c.innerHTML = '<button class="x" data-act="close" aria-label="Close floor card">×</button>' + h;
    c.hidden = false;
    measureObs();
  }
  function hideCard() { q("#twCard").hidden = true; measureObs(); }
  var pillT = 0;
  function showPill(i) {
    var p = q("#twPill");
    var f = i >= 0 && i < NF ? FLOORS[i] : null;
    p.innerHTML = f ? '<i style="background:' + f.c + '"></i><b>' + String(i + 1).padStart(2, "0") + "</b> " + esc(f.n) + " <span>" + pc(f.p) + "</span>" : i < 0 ? "<b>L</b> Lobby" : "<b>R</b> Rooftop <span>" + pc(overall) + "</span>";
    p.classList.add("on");
    clearTimeout(pillT);
    pillT = setTimeout(function () { p.classList.remove("on"); }, 1600);
  }
  function hideHint() { var h = q("#twHint"); if (h) h.classList.add("off"); }

  var flat = false;
  function setFlat(on) {
    flat = !!on;
    pref.flat = flat; savePref();
    host.classList.toggle("is-flat", flat);
    q("#twFlat").hidden = !flat;
    var b = q('[data-act="flat"]'); if (b) b.textContent = flat ? "3D" : "2D";
    if (!flat) { init(); kick(); }
  }

  /* ---------------- refresh from the planner data ---------------- */
  function refresh(force) {
    if (!FN) return;
    var s = computeAll();
    if (!force && s === sig) return;
    sig = s;
    if (built) {
      F3.forEach(applyFloor);
      var nf = ninjaFloor();
      elev.goal = nf >= NF ? TOPY + 0.6 : nf < 0 ? 0.3 : base(nf);
      for (var j = 0; j < NF; j++) {
        elev.lamps.setColorAt(j, mastered(j) ? new T.Color(1.2, 0.95, 0.35) : j === nf ? new T.Color(1.5, 1.5, 1.5) : locked(j) ? new T.Color(1.1, 0.12, 0.1) : new T.Color(0.3, 0.9, 0.45));
      }
      elev.lamps.instanceColor.needsUpdate = true;
      renderer.shadowMap.needsUpdate = true;
      needs = 3;
      hook("progress", ctx.progress());
    }
    markList();
    if (sel != null && !q("#twCard").hidden && typeof sel === "number") showCard(sel);
  }

  /* ---------------- main loop ---------------- */
  var lastT = 0, clockT = 0, lazyT = 0, beaconT = 0;
  function resize() {
    if (!renderer) return;
    var w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    hook("resize", w, h);
    measureObs();
    applyOffset(true);
    needs = 3;
  }
  var offL = 0, offT = 0, offB = 0;
  function applyOffset(force) {
    var w = host.clientWidth, h = host.clientHeight;
    var tD = app.classList.contains("open") ? drawerW() : 0, tL = listW(), tT = obs.t, tB = obs.b;
    var k = force ? 1 : 0.14;
    function step(c, t) { var n = c + (t - c) * k; return Math.abs(n - t) < 0.5 ? t : n; }
    var nD = step(viewOff, tD), nL = step(offL, tL), nT = step(offT, tT), nB = step(offB, tB);
    if (!force && nD === viewOff && nL === offL && nT === offT && nB === offB) return;
    viewOff = nD; offL = nL; offT = nT; offB = nB;
    // a larger virtual frame whose centre sits in the middle of the uncovered area
    var fw = w + nD + nL, fh = h + nT + nB;
    camera.fov = (Math.atan(Math.tan((vfov() * Math.PI) / 360) * (fh / h)) * 360) / Math.PI;
    camera.aspect = fw / fh;
    if (nD + nL + nT + nB > 0.5) camera.setViewOffset(fw, fh, nD, nB, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function ease(x) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }
  function update(dt, now) {
    var moving = false;
    var k = 1 - Math.exp(-Math.min(dt * 2.5, 0.6) * (reduced ? 12 : 1.36));
    ["x", "y", "z", "r", "th", "ph"].forEach(function (key) {
      var d = goal[key] - rig[key];
      if (Math.abs(d) > 1e-4) { rig[key] += d * k; moving = true; } else rig[key] = goal[key];
    });
    // a module may drive the camera itself (free-fly, fly-over); otherwise orbit the rig
    if (!hook("camera", dt, now)) {
      var sp = Math.sin(rig.ph);
      camera.position.set(rig.x + rig.r * sp * Math.sin(rig.th), rig.y + rig.r * Math.cos(rig.ph), rig.z + rig.r * sp * Math.cos(rig.th));
      if (camera.position.y < 1.7) camera.position.y = 1.7;
      camera.lookAt(rig.x, rig.y, rig.z);
    } else moving = true;
    sky.position.copy(camera.position);
    applyOffset(false);
    moveCars(dt);
    tickers.forEach(function (t) { t.t.offset.x = (t.t.offset.x + dt * t.s) % 1; });
    // pop-in of furniture and people
    if (pops.length) {
      pops = pops.filter(function (o) {
        o.userData.pop = Math.min(1, (o.userData.pop || 0) + dt * 1.8);
        o.scale.y = Math.max(0.001, ease(o.userData.pop));
        return o.userData.pop < 1;
      });
      renderer.shadowMap.needsUpdate = true;
      moving = true;
    }
    // elevator
    var d = elev.goal - elev.y;
    if (Math.abs(d) > 0.01) {
      var v = Math.sign(d) * Math.min(Math.abs(d) * 1.6 + 0.4, 12);
      elev.y += Math.abs(v * dt) > Math.abs(d) ? d : v * dt;
      elev.moving = true;
    } else if (elev.moving) { elev.moving = false; elev.wave = 2.4; }
    elev.cabin.position.y = elev.y;
    var arm = elev.ninja.userData.arm;
    if (elev.wave > 0) { elev.wave -= dt; arm.rotation.z = 2.5 + Math.sin(now * 12) * 0.35; } else arm.rotation.z += (0.08 - arm.rotation.z) * 0.2;
    elev.ninja.position.y = 0.18 + Math.sin(now * 2) * 0.01;
    // crown
    var ck = allDone ? 1 : 0;
    if (Math.abs(crown.k - ck) > 0.001) { crown.k += (ck - crown.k) * Math.min(1, dt * 0.8); setCrown(crown.k); renderer.shadowMap.needsUpdate = true; moving = true; }
    if (crown.k > 0.6) { crown.trophy.rotation.y += dt * 0.8; crown.fw.pts.visible = true; fireworks(dt); } else crown.fw.pts.visible = false;
    beaconT += dt; crown.beacon.visible = (beaconT % 1.6) < 0.8;
    lazyT += dt;
    if (lazyT > (lazyBusy ? 0.15 : 0.4)) { lazyT = 0; lazyRooms(); }
    if (placeRoomLight(dt)) moving = true;
    F3.forEach(function (F) {
      var R = F.room;
      if (R && R.g.visible && R.anim.length && F.dist < (phone ? 60 : 90)) R.anim.forEach(function (a) { a(dt, now); });
    });
    if (hook("update", dt, now)) moving = true;
    return moving;
  }
  function loop(t) {
    raf = 0;
    if (!active || flat || !built) return;
    raf = requestAnimationFrame(loop);
    var now = t / 1000;
    var idle = performance.now() - lastInteract > 9000 && needs <= 0;
    var minDt = idle ? 1 / 24 : phone ? 1 / 30 : 0;
    if (ctx) ctx.frameCap = minDt; // the quality governor ignores frames slowed on purpose
    if (now - lastT < minDt * 0.92) return;
    var dt = Math.min(0.25, lastT ? now - lastT : 0.016);
    lastT = now;
    if (update(dt, now)) needs = 2;
    if (!hook("render", dt, now)) renderer.render(scene, camera);
    if (needs > 0) needs--;
  }
  function kick() { if (!raf && active && built && !flat) { lastT = 0; raf = requestAnimationFrame(loop); } }

  function init() {
    if (built || failed || flat) return;
    if (!T) { failed = true; setFlat(true); return; }
    q("#twLoad").hidden = false;
    try {
      setup();
      built = true;
      new ResizeObserver(resize).observe(host);
      resize();
      refresh(true);
      elev.y = elev.goal;
      var nf = ninjaFloor();
      if (pref.intro !== false && !reduced) {
        rig.y = 40; rig.r = 330; rig.th = 0.75; rig.ph = 1.7;
      }
      showPill(nf);
    } catch (e) {
      console.error(e);
      failed = true;
      q("#twErr").hidden = false;
      setFlat(true);
    }
    q("#twLoad").hidden = true;
  }

  /* ---------------- wiring with the planner ---------------- */
  function onView() {
    var on = app.dataset.view === "tower";
    if (on === active) return;
    active = on;
    if (on) {
      if (pref.flat) setFlat(true);
      else { init(); resize(); }
      refresh(true);
      kick();
    }
  }
  var wasOpen = false;
  new MutationObserver(function () {
    onView();
    var open = app.classList.contains("open");
    if (open && !wasOpen && FN && FN.openId) {
      var fi = floorOfNode(FN.openId());
      if (fi > -1) { pref.study = fi; savePref(); refresh(true); }
      hideCard();
    }
    if (!open && wasOpen && active) {
      refresh(true);
      if (typeof sel === "number" && sel >= 0 && sel < NF) { showCard(sel); goal.r = fitR(sel, false); }
    }
    wasOpen = open;
    needs = 3;
  }).observe(app, { attributes: true, attributeFilter: ["data-view", "class"] });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) kick(); });
  document.addEventListener("fn:change", function () { refresh(false); });
  setInterval(function () { if (active) refresh(false); }, 1200);

  buildList();
  if (!FN) { q("#twErr").hidden = false; }
  computeAll();
  markList();
  if (pref.flat) setFlat(true);
  onView();
  window.FNTower = { state: function () { return { rig: rig, goal: goal, w: host.clientWidth, h: host.clientHeight, fov: camera && camera.fov, aspect: camera && camera.aspect, fit: fitR(20, false) }; }, focus: focus, overview: overview, refresh: refresh, setFlat: setFlat, floors: FLOORS, stats: function () { var tri = 0; F3.forEach(function (F) { if (F.room) F.room.g.traverse(function (o) { if (o.geometry) tri += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); }); return { info: renderer && { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures, prog: renderer.info.programs.length }, rooms: F3.filter(function (F) { return F.room; }).map(function (F) { return F.f.i + ":" + Math.round(F.buildMs || 0) + "ms"; }), roomTris: Math.round(tri) }; }, view: function (o, snap) { Object.assign(goal, o); if (snap) Object.assign(rig, goal); }, city: API };
})();
