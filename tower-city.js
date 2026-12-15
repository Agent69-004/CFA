/* Finance Ninja tower: the city around the tower.
   Ground: a street grid with crowned asphalt, worn paint markings, zebra crossings, granite curbs, paved
   sidewalks, granite plazas, parks with real relief, the river between stone embankments, trees, and street
   lamps that switch on at dusk with light pools and wet-road streaks. A soft occlusion map darkens the
   ground around everything that stands on it. Buildings sit on the same grid.
   The tower stands at the origin facing south (+z); x runs west to east. */
(function () {
  "use strict";
  var T = window.THREE;
  if (!T) return;
  var M = { name: "city", order: 20, replaces: ["ground", "skyline"] };
  (window.FNTowerExt = window.FNTowerExt || []).push(M);

  var ctx, scene, U, K, Q = 1;

  /* ---------------- layout ---------------- */
  var X_MAX = 1050, SW = 4.5, CURB = 0.32, TOP = 0.16;
  var RIVER = { n: 150, s: 236, y: -1.6 };
  var AV = [ // roads along x
    { z: -775, w: 12 }, { z: -675, w: 12 }, { z: -575, w: 12 }, { z: -475, w: 14 }, { z: -375, w: 14 }, { z: -275, w: 14 }, { z: -175, w: 14 },
    { z: -75, w: 14 }, { z: 33, w: 16, main: true }, { z: 125, w: 14, water: true },
    { z: 252, w: 12, far: true }, { z: 352, w: 12, far: true }, { z: 452, w: 12, far: true }, { z: 552, w: 12, far: true },
  ];
  var ST = []; // roads along z
  for (var sx = -950; sx <= 950; sx += 100) ST.push({ x: sx, w: 12 });
  var NORTH = -875, SOUTH = 650;
  var PARKS = [[0, -125], [200, -125], [-300, -225], [300, 80], [-100, 300], [400, -325]];
  var plan = { AV: AV, ST: ST, RIVER: RIVER, SW: SW, TOP: TOP, blocks: [], lots: [], lamps: [], trees: [] };

  function crown(f) { return 0.075 * (1 - Math.pow(Math.min(1, Math.abs(f) * 2), 2)); }
  function within(b, x, z, m) { return x > b.x0 - (m || 0) && x < b.x1 + (m || 0) && z > b.z0 - (m || 0) && z < b.z1 + (m || 0); }
  function makeBlocks() {
    var bl = [];
    var xs = [-X_MAX].concat(ST.map(function (s) { return s.x; })).concat([X_MAX]);
    function xEdges(i) { var a = xs[i], b = xs[i + 1]; return [i === 0 ? a : a + 6, i === xs.length - 2 ? b : b - 6]; }
    function addRow(z0, z1, extra) {
      for (var i = 0; i < xs.length - 1; i++) {
        var e = xEdges(i), b = Object.assign({ x0: e[0], x1: e[1], z0: z0, z1: z1 }, extra || {});
        b.cx = (b.x0 + b.x1) / 2; b.cz = (b.z0 + b.z1) / 2;
        bl.push(b);
      }
    }
    var north = AV.filter(function (a) { return !a.far; });
    var zs = [NORTH].concat(north.map(function (a) { return a.z; }));
    for (var k = 0; k < zs.length - 1; k++) {
      var z0 = k === 0 ? zs[0] : zs[k] + north[k - 1].w / 2, z1 = zs[k + 1] - north[k].w / 2;
      addRow(z0, z1);
    }
    // promenades on both banks (one long strip each), then the far bank
    bl.push({ x0: -X_MAX, x1: X_MAX, z0: 125 + 7, z1: RIVER.n, prom: true, cx: 0, cz: 141 });
    var far = AV.filter(function (a) { return a.far; });
    bl.push({ x0: -X_MAX, x1: X_MAX, z0: RIVER.s, z1: far[0].z - far[0].w / 2, prom: true, cx: 0, cz: 241 });
    for (var j = 0; j < far.length; j++) {
      var fz1 = j === far.length - 1 ? SOUTH : far[j + 1].z - far[j + 1].w / 2;
      addRow(far[j].z + far[j].w / 2, fz1, { farBank: true });
    }
    bl.forEach(function (b) {
      if (b.prom) b.kind = "prom";
      else if (b.x0 > -50 && b.x1 < 50 && b.z0 > -80 && b.z1 < 30) b.kind = "tower";
      else if (b.x0 > -50 && b.x1 < 50 && b.z0 > 30 && b.z1 < 126) b.kind = "square";
      else if (PARKS.some(function (p) { return within(b, p[0], p[1]); })) b.kind = "park";
      else b.kind = "lot";
    });
    return bl;
  }

  /* ---------------- procedural textures ---------------- */
  var seed = 90210;
  function rr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function tileNoise(n, cells, sd) {
    var lat = new Float32Array(cells * cells), s = sd;
    for (var i = 0; i < lat.length; i++) { s = (s * 16807) % 2147483647; lat[i] = (s - 1) / 2147483646; }
    var out = new Float32Array(n * n), k = cells / n;
    for (var y = 0; y < n; y++) {
      var fy = y * k, iy = Math.floor(fy), ty = fy - iy; ty = ty * ty * (3 - 2 * ty);
      var y0 = (iy % cells) * cells, y1 = ((iy + 1) % cells) * cells;
      for (var x = 0; x < n; x++) {
        var fx = x * k, ix = Math.floor(fx), tx = fx - ix; tx = tx * tx * (3 - 2 * tx);
        var x0 = ix % cells, x1 = (ix + 1) % cells;
        var a = lat[y0 + x0], b = lat[y0 + x1], c = lat[y1 + x0], d = lat[y1 + x1];
        out[y * n + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
      }
    }
    return out;
  }
  function fbm(n, base, oct, sd) {
    var out = new Float32Array(n * n), amp = 0.5, tot = 0;
    for (var o = 0; o < oct; o++) {
      var t = tileNoise(n, Math.min(n, base << o), sd + o * 101);
      for (var i = 0; i < out.length; i++) out[i] += t[i] * amp;
      tot += amp; amp *= 0.5;
    }
    for (var j = 0; j < out.length; j++) out[j] /= tot;
    return out;
  }
  function canvasTex(n, m, fill, srgb) {
    var cv = document.createElement("canvas"); cv.width = n; cv.height = m || n;
    var g = cv.getContext("2d");
    fill(g, cv.width, cv.height);
    var t = new T.CanvasTexture(cv);
    t.encoding = srgb === false ? T.LinearEncoding : T.sRGBEncoding;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  function pixels(n, fn) {
    return function (g) {
      var im = g.createImageData(n, n), d = im.data;
      for (var i = 0, p = 0; i < n * n; i++, p += 4) {
        var c = fn(i, i % n, (i / n) | 0);
        d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = 255;
      }
      g.putImageData(im, 0, 0);
    };
  }
  function normalTex(h, n, s) {
    return canvasTex(n, n, pixels(n, function (i, x, y) {
      var l = h[y * n + ((x + n - 1) % n)], r = h[y * n + ((x + 1) % n)], u = h[((y + n - 1) % n) * n + x], d = h[((y + 1) % n) * n + x];
      var nx = (l - r) * s, ny = (d - u) * s, len = Math.sqrt(nx * nx + ny * ny + 1);
      return [(nx / len * 0.5 + 0.5) * 255, (ny / len * 0.5 + 0.5) * 255, (1 / len * 0.5 + 0.5) * 255];
    }), false);
  }
  function clamp255(v) { return v < 0 ? 0 : v > 255 ? 255 : v; }
  var TX = {};
  function makeTextures() {
    var n = Q < 0.6 ? 256 : 512;
    // asphalt: aggregate, binder variation, light and dark stones, a few cracks
    var lo = fbm(n, 4, 4, 11), ag = fbm(n, 64, 2, 12), h = new Float32Array(n * n), col = new Float32Array(n * n);
    for (var i = 0; i < n * n; i++) {
      var r = rr(), v = 0.24 + (lo[i] - 0.5) * 0.1 + (ag[i] - 0.5) * 0.09;
      if (r < 0.035) v += 0.16; else if (r < 0.06) v -= 0.07;
      col[i] = v; h[i] = ag[i] * 0.7 + r * 0.3;
    }
    for (var c = 0; c < 7; c++) { // cracks: short random walks
      var x = rr() * n, y = rr() * n, a = rr() * 6.28;
      for (var st = 0; st < n * 0.5; st++) {
        a += (rr() - 0.5) * 0.7; x = (x + Math.cos(a) + n) % n; y = (y + Math.sin(a) + n) % n;
        var k = ((y | 0) * n + (x | 0)); col[k] = 0.09; h[k] -= 0.6;
      }
    }
    TX.asphalt = canvasTex(n, n, pixels(n, function (i) { var v = col[i] * 255; return [clamp255(v * 0.98), clamp255(v * 0.99), clamp255(v * 1.03)]; }));
    TX.asphaltN = normalTex(h, n, 1.6);
    // pavers: 0.5 x 0.25 m running bond in a 4 m tile, bevelled edges
    var pn = n, ph = new Float32Array(pn * pn), pc = [], fine = fbm(pn, 32, 2, 21);
    var cols = 16, rows = 32, cw = pn / 8, chh = pn / rows;
    var shade = []; for (var s2 = 0; s2 < 8 * rows; s2++) shade.push(0.9 + rr() * 0.2 - (rr() < 0.08 ? 0.12 : 0));
    var pcol = new Float32Array(pn * pn);
    for (var y2 = 0; y2 < pn; y2++) {
      var row = (y2 / chh) | 0, off = (row % 2) * cw / 2, fy2 = (y2 % chh) / chh;
      for (var x2 = 0; x2 < pn; x2++) {
        var xx = (x2 + off) % pn, colI = (xx / cw) | 0, fx2 = (xx % cw) / cw;
        var e = Math.min(fx2 * cw, (1 - fx2) * cw, fy2 * chh, (1 - fy2) * chh); // px to the joint
        var body = Math.min(1, Math.max(0, (e - 1) / 2.5));
        var id = row * 8 + colI;
        ph[y2 * pn + x2] = body * 0.8 + fine[y2 * pn + x2] * 0.2;
        pcol[y2 * pn + x2] = e < 1.2 ? 0.42 : shade[id] * (0.92 + fine[y2 * pn + x2] * 0.16);
      }
    }
    TX.pavers = canvasTex(pn, pn, pixels(pn, function (i) { var v = pcol[i]; return [clamp255(186 * v), clamp255(178 * v), clamp255(166 * v)]; }));
    TX.paversN = normalTex(ph, pn, 2.2);
    // granite slabs: 1.5 m squares with speckle
    var gh = new Float32Array(n * n), gcol = new Float32Array(n * n), gsp = fbm(n, 96, 1, 31), gl2 = fbm(n, 8, 3, 32);
    var gs = n / 4, gshade = []; for (var s3 = 0; s3 < 16; s3++) gshade.push(0.94 + rr() * 0.1);
    for (var y3 = 0; y3 < n; y3++) for (var x3 = 0; x3 < n; x3++) {
      var i3 = y3 * n + x3, ex = Math.min(x3 % gs, gs - (x3 % gs), y3 % gs, gs - (y3 % gs));
      var sp = rr(), id3 = ((y3 / gs) | 0) * 4 + ((x3 / gs) | 0);
      gh[i3] = ex < 1.5 ? 0 : 1;
      gcol[i3] = ex < 1.5 ? 0.62 : gshade[id3] * (0.9 + gl2[i3] * 0.14) * (sp < 0.05 ? 0.72 : sp > 0.97 ? 1.08 : 1) * (0.96 + gsp[i3] * 0.08);
    }
    TX.granite = canvasTex(n, n, pixels(n, function (i) { var v = gcol[i]; return [clamp255(212 * v), clamp255(204 * v), clamp255(192 * v)]; }));
    TX.graniteN = normalTex(gh, n, 1.2);
    // grass: green variation, blades, a few bare patches
    var gr = fbm(n, 6, 4, 41), gd = fbm(n, 3, 3, 42), grh = fbm(n, 128, 1, 43);
    TX.grass = canvasTex(n, n, function (g, w) {
      pixels(n, function (i) {
        var v = gr[i], d = Math.max(0, gd[i] - 0.62) * 2.2;
        return [clamp255((70 + v * 40) * (1 - d) + 120 * d), clamp255((104 + v * 48) * (1 - d) + 104 * d), clamp255((44 + v * 20) * (1 - d) + 74 * d)];
      })(g);
      for (var b2 = 0; b2 < n * n * 0.06; b2++) {
        var bx = rr() * w, by = rr() * w, bl = 2 + rr() * 4, ba = -1.2 - rr() * 0.7;
        g.strokeStyle = "rgba(" + (60 + rr() * 70 | 0) + "," + (100 + rr() * 70 | 0) + "," + (30 + rr() * 30 | 0) + ",0.55)";
        g.lineWidth = 1; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl); g.stroke();
      }
    });
    TX.grassN = normalTex(grh, n, 2.5);
    // concrete for curbs, walls and building lots
    var cn = fbm(n / 2, 8, 4, 51), cp = fbm(n / 2, 128, 1, 52);
    TX.concrete = canvasTex(n / 2, n / 2, pixels(n / 2, function (i) { var v = 0.86 + (cn[i] - 0.5) * 0.18 - (cp[i] > 0.82 ? 0.15 : 0); return [clamp255(200 * v), clamp255(198 * v), clamp255(192 * v)]; }));
    TX.concreteN = normalTex(cp, n / 2, 1.2);
    // worn road paint: white with scuffs; tinted per vertex (white, yellow)
    var wn = fbm(256, 16, 3, 61);
    TX.paint = canvasTex(256, 64, function (g) {
      var im = g.createImageData(256, 64), d = im.data;
      for (var p = 0; p < 256 * 64; p++) {
        var v = wn[(p % 256) + ((p / 256) | 0) * 256];
        var a = v < 0.36 ? 0.25 : v < 0.42 ? 0.6 : 0.95;
        d[p * 4] = d[p * 4 + 1] = d[p * 4 + 2] = 235 + v * 20; d[p * 4 + 3] = a * 255;
      }
      g.putImageData(im, 0, 0);
    });
    // decal atlas: manhole, drain grate, oil stain, tar patch
    TX.decals = canvasTex(512, 128, function (g) {
      g.clearRect(0, 0, 512, 128);
      // manhole
      g.save(); g.translate(64, 64);
      g.fillStyle = "#2c2c2e"; g.beginPath(); g.arc(0, 0, 60, 0, 7); g.fill();
      g.strokeStyle = "#47474a"; g.lineWidth = 3;
      for (var r2 = 14; r2 < 58; r2 += 11) { g.beginPath(); g.arc(0, 0, r2, 0, 7); g.stroke(); }
      for (var a2 = 0; a2 < 12; a2++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(10, 0); g.lineTo(56, 0); g.stroke(); }
      g.restore();
      // drain grate
      g.fillStyle = "#1e1f21"; g.fillRect(140, 30, 104, 68);
      g.fillStyle = "#4b4c4f"; for (var gx = 146; gx < 240; gx += 9) g.fillRect(gx, 34, 4, 60);
      // oil stain
      var og = g.createRadialGradient(320, 64, 4, 320, 64, 60);
      og.addColorStop(0, "rgba(10,10,12,.55)"); og.addColorStop(0.6, "rgba(12,12,14,.25)"); og.addColorStop(1, "rgba(12,12,14,0)");
      g.fillStyle = og; g.fillRect(256, 0, 128, 128);
      // tar patch
      g.fillStyle = "rgba(20,20,22,.5)"; g.beginPath(); g.moveTo(396, 20); g.lineTo(500, 14); g.lineTo(506, 110); g.lineTo(392, 116); g.closePath(); g.fill();
    });
    TX.decals.wrapS = TX.decals.wrapT = T.ClampToEdgeWrapping;
    // soft light pool for street lamps
    TX.pool = canvasTex(128, 128, function (g) {
      var rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      rg.addColorStop(0, "rgba(255,255,255,1)"); rg.addColorStop(0.35, "rgba(255,255,255,.45)"); rg.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    }, false);
    TX.pool.wrapS = TX.pool.wrapT = T.ClampToEdgeWrapping;
  }

  /* ---------------- geometry accumulator ---------------- */
  function Acc() { this.p = []; this.n = []; this.u = []; this.c = []; }
  Acc.prototype.tri = function (a, b, c, ua, ub, uc, ca, cb, cc) {
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= l; ny /= l; nz /= l;
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    this.u.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
    this.c.push(ca, ca, ca, cb, cb, cb, cc, cc, cc);
  };
  Acc.prototype.quad = function (a, b, c, d, ua, ub, uc, ud, ca, cb, cc, cd) {
    this.tri(a, b, c, ua, ub, uc, ca, cb, cc);
    this.tri(a, c, d, ua, uc, ud, ca, cc, cd);
  };
  // horizontal rectangle facing up, world-space uv (s = repeats per metre)
  Acc.prototype.top = function (x0, z0, x1, z1, y, s, c) {
    c = c == null ? 1 : c;
    this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [x0 * s, z1 * s], [x1 * s, z1 * s], [x1 * s, z0 * s], [x0 * s, z0 * s], c, c, c, c);
  };
  // vertical face from (x0,z0) to (x1,z1); faces left of that direction (along +x it faces +z)
  Acc.prototype.wall = function (x0, z0, x1, z1, y0, y1, s, c0, c1) {
    var L = Math.hypot(x1 - x0, z1 - z0) * s, o = (x0 + z0) * s;
    c0 = c0 == null ? 1 : c0; c1 = c1 == null ? c0 : c1;
    this.quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], [o, y0 * s], [o + L, y0 * s], [o + L, y1 * s], [o, y1 * s], c0, c0, c1, c1);
  };
  Acc.prototype.geo = function () {
    var g = new T.BufferGeometry(), n = this.c.length, col = new Float32Array(n);
    for (var i = 0; i < n; i++) col[i] = this.c[i];
    g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.u, 2));
    g.setAttribute("color", new T.BufferAttribute(col, 3));
    g.computeBoundingSphere();
    return g;
  };
  function addMesh(acc, m, cast, recv) {
    if (!acc.p.length) return null;
    var me = new T.Mesh(acc.geo(), m);
    me.castShadow = !!cast; me.receiveShadow = recv !== false;
    scene.add(me);
    return me;
  }

  /* ---------------- materials ---------------- */
  var MT = {};
  function makeMaterials() {
    function std(o, patch) {
      var m = new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.9, metalness: 0 }, o));
      return ctx.patchSurface(m, patch);
    }
    TX.asphalt.repeat.set(1, 1);
    MT.asphalt = std({ map: TX.asphalt, normalMap: TX.asphaltN, normalScale: new T.Vector2(0.6, 0.6), roughness: 0.92 }, { macro: 0.28, wetBase: 0.62 });
    MT.paint = std({ map: TX.paint, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.7 }, { macro: 0.1, wetBase: 0.62 });
    MT.decal = std({ map: TX.decals, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, roughness: 0.55, metalness: 0.3 }, { macro: 0, wetBase: 0.62, mirror: false });
    MT.pavers = std({ map: TX.pavers, normalMap: TX.paversN, normalScale: new T.Vector2(0.8, 0.8), roughness: 0.86 }, { macro: 0.16, wetBase: 0.5 });
    MT.granite = std({ map: TX.granite, normalMap: TX.graniteN, normalScale: new T.Vector2(0.5, 0.5), color: new T.Color("#d6d0c8"), roughness: 0.5 }, { macro: 0.14, wetBase: 0.55 });
    MT.curb = std({ map: TX.concrete, normalMap: TX.concreteN, color: new T.Color("#b9b4ab"), roughness: 0.78 }, { macro: 0.12, wetBase: 0.45, puddles: false });
    MT.concrete = std({ map: TX.concrete, normalMap: TX.concreteN, color: new T.Color("#a8a39a"), roughness: 0.9 }, { macro: 0.2, wetBase: 0.5 });
    MT.grass = std({ map: TX.grass, normalMap: TX.grassN, normalScale: new T.Vector2(0.9, 0.9), roughness: 0.97 }, { macro: 0.3, wetBase: 0.2, puddles: false, mirror: false });
    MT.stone = std({ map: TX.concrete, normalMap: TX.concreteN, color: new T.Color("#8d8577"), roughness: 0.85 }, { macro: 0.25, wetBase: 0.4, puddles: false, mirror: false });
    MT.far = new T.MeshStandardMaterial({ color: new T.Color("#4a4b4e"), roughness: 0.95 });
    TX.pavers.repeat.set(1, 1);
  }

  /* ---------------- roads ---------------- */
  var XS = [-0.5, -0.46, -0.36, -0.25, -0.12, 0, 0.12, 0.25, 0.36, 0.46, 0.5];
  function grime(f) { var a = Math.abs(f); return a > 0.45 ? 0.8 : a > 0.33 ? 0.96 : 1 - 0.04 * Math.exp(-Math.pow((a - 0.25) / 0.05, 2)); }
  var AS = 1 / 7; // asphalt texture repeats every 7 m
  function avenueStrip(acc, a, xa, xb) {
    for (var j = 0; j < XS.length - 1; j++) {
      var z0 = a.z + XS[j] * a.w, z1 = a.z + XS[j + 1] * a.w, y0 = crown(XS[j]), y1 = crown(XS[j + 1]), c0 = grime(XS[j]), c1 = grime(XS[j + 1]);
      acc.quad([xa, y1, z1], [xb, y1, z1], [xb, y0, z0], [xa, y0, z0], [xa * AS, z1 * AS], [xb * AS, z1 * AS], [xb * AS, z0 * AS], [xa * AS, z0 * AS], c1, c1, c0, c0);
    }
  }
  var FADE = 10;
  function streetY(s, za, zb, z, f) { return crown(f) * Math.max(0, Math.min(1, Math.min(z - za, zb - z) / FADE)); }
  function streetStrip(acc, s, za, zb) {
    var zs = [za, za + FADE, zb - FADE, zb];
    for (var k = 0; k < 3; k++) for (var j = 0; j < XS.length - 1; j++) {
      var x0 = s.x + XS[j] * s.w, x1 = s.x + XS[j + 1] * s.w, z0 = zs[k], z1 = zs[k + 1];
      var c0 = grime(XS[j]), c1 = grime(XS[j + 1]);
      var y00 = streetY(s, za, zb, z0, XS[j]), y10 = streetY(s, za, zb, z0, XS[j + 1]), y01 = streetY(s, za, zb, z1, XS[j]), y11 = streetY(s, za, zb, z1, XS[j + 1]);
      acc.quad([x0, y01, z1], [x1, y11, z1], [x1, y10, z0], [x0, y00, z0], [x0 * AS, z1 * AS], [x1 * AS, z1 * AS], [x1 * AS, z0 * AS], [x0 * AS, z0 * AS], c0, c1, c1, c0);
    }
  }
  // street segments run between the avenues of the same bank
  function streetSpans() {
    var out = [];
    var north = AV.filter(function (a) { return !a.far; }), far = AV.filter(function (a) { return a.far; });
    function spans(list, z0, z1, endAtWater) {
      for (var k = 0; k < list.length - 1; k++) out.push([list[k].z + list[k].w / 2, list[k + 1].z - list[k + 1].w / 2]);
      if (z0 != null) out.push([z0, list[0].z - list[0].w / 2]);
      if (z1 != null) out.push([list[list.length - 1].z + list[list.length - 1].w / 2, z1]);
    }
    spans(north, NORTH, null);
    spans(far, null, SOUTH);
    return out;
  }

  /* ---------------- paint ---------------- */
  var WHITE = 0.97, YELLOW = -1;
  function paintQuad(acc, x0, z0, x1, z1, y, c, rotUV) {
    var col = c === YELLOW ? 2 : 1;
    var u0 = rr() * 0.6, u1 = u0 + Math.max(0.05, Math.min(0.4, Math.max(x1 - x0, z1 - z0) / 40));
    var ua = rotUV ? [[0, u0], [1, u0], [1, u1], [0, u1]] : [[u0, 1], [u1, 1], [u1, 0], [u0, 0]];
    acc.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], ua[0], ua[1], ua[2], ua[3], col, col, col, col);
  }
  // dashes and solid lines along an avenue, broken at the crossings
  function avenuePaint(pa, a) {
    var gaps = ST.map(function (s) { return [s.x - s.w / 2 - 4.2, s.x + s.w / 2 + 4.2]; });
    function free(x0, x1) { return !gaps.some(function (g) { return x1 > g[0] && x0 < g[1]; }); }
    function line(off, wid, dash, gap, col) {
      var y = crown(off / a.w) + 0.012, z = a.z + off;
      for (var x = -X_MAX; x < X_MAX; x += dash + gap) {
        var xe = Math.min(X_MAX, x + dash);
        if (dash > 50) {
          // solid line: cut into pieces between the crossings
          var segs = [[-X_MAX, X_MAX]];
          gaps.forEach(function (g) { segs = [].concat.apply([], segs.map(function (s) { return g[1] <= s[0] || g[0] >= s[1] ? [s] : [[s[0], g[0]], [g[1], s[1]]].filter(function (q) { return q[1] - q[0] > 0.5; }); })); });
          segs.forEach(function (s) { for (var xx = s[0]; xx < s[1]; xx += 30) paintQuad(pa, xx, z - wid / 2, Math.min(s[1], xx + 30), z + wid / 2, y, col); });
          return;
        }
        if (free(x, xe)) paintQuad(pa, x, z - wid / 2, xe, z + wid / 2, y, col);
      }
    }
    line(-0.18, 0.12, 999, 0, YELLOW); line(0.18, 0.12, 999, 0, YELLOW);
    if (a.w >= 14) { line(-a.w / 4, 0.12, 3, 6, WHITE); line(a.w / 4, 0.12, 3, 6, WHITE); }
    line(-(a.w / 2 - 0.55), 0.12, 999, 0, WHITE); line(a.w / 2 - 0.55, 0.12, 999, 0, WHITE);
    // zebra crossings and stop lines on both sides of every crossing street
    ST.forEach(function (s) {
      [-1, 1].forEach(function (sd) {
        var xc = s.x + sd * (s.w / 2 + 2.1);
        for (var z = a.z - a.w / 2 + 0.9; z < a.z + a.w / 2 - 0.8; z += 1.1) paintQuad(pa, xc - 1.6, z, xc + 1.6, z + 0.55, crown((z + 0.27 - a.z) / a.w) + 0.012, WHITE);
        // traffic keeps right: eastbound (+x) on the south half stops west of the crossing
        var xs = s.x + sd * (s.w / 2 + 4.1), zA = sd < 0 ? a.z : a.z - a.w / 2 + 0.6, zB = sd < 0 ? a.z + a.w / 2 - 0.6 : a.z;
        for (var q = 0; q < 4; q++) { var qa = zA + (zB - zA) * q / 4, qb = zA + (zB - zA) * (q + 1) / 4; paintQuad(pa, xs - 0.22, qa, xs + 0.22, qb, crown(((qa + qb) / 2 - a.z) / a.w) + 0.013, WHITE, true); }
      });
    });
  }
  function streetPaint(pa, s, za, zb) {
    var y = function (z, f) { return streetY(s, za, zb, z, f) + 0.012; };
    for (var z = za + 9; z < zb - 9; z += 9) {
      var ze = Math.min(zb - 9, z + 3);
      paintQuad(pa, s.x - 0.07, z, s.x + 0.07, ze, y((z + ze) / 2, 0), YELLOW, true);
    }
    [-1, 1].forEach(function (sd) {
      var xe = s.x + sd * (s.w / 2 - 0.5);
      for (var z2 = za + 6; z2 < zb - 6; z2 += 30) paintQuad(pa, xe - 0.06, z2, xe + 0.06, Math.min(zb - 6, z2 + 30), y(z2 + 15, sd * 0.46), WHITE, true);
    });
    [za, zb].forEach(function (zEnd, e) {
      var dir = e === 0 ? 1 : -1, zc = zEnd + dir * 2.1;
      for (var x = s.x - s.w / 2 + 0.8; x < s.x + s.w / 2 - 0.7; x += 1.1) paintQuad(pa, x, zc - 1.6, x + 0.55, zc + 1.6, y(zc, (x + 0.27 - s.x) / s.w), WHITE, true);
      // southbound traffic keeps to the west half (-x) and stops north of a crossing
      var zs = zEnd + dir * 4.1, xA = e === 1 ? s.x - s.w / 2 + 0.6 : s.x, xB = e === 1 ? s.x : s.x + s.w / 2 - 0.6;
      paintQuad(pa, xA, zs - 0.22, xB, zs + 0.22, y(zs, 0.2), WHITE);
    });
  }

  /* ---------------- blocks: curbs, sidewalks, plazas, parks ---------------- */
  var PS = 1 / 4, GS = 1 / 6, CS = 1 / 3, GRS = 1 / 5;
  function blockGround(b, A) {
    var x0 = b.x0, x1 = b.x1, z0 = b.z0, z1 = b.z1, c = CURB, y = TOP;
    if (b.kind === "prom") {
      // riverside walk: curb at the road, pavers, a lawn strip (north bank), a stone coping and the embankment
      if (b.z1 === RIVER.n) {
        A.curb.top(x0, z0, x1, z0 + c, y, CS); A.curb.wall(x1, z0, x0, z0, -0.02, y - 0.03, CS, 0.8);
        A.pav.top(x0, z0 + c, x1, z0 + 6, y, PS);
        grassPatch(A.grass, x0, z0 + 6, x1, z0 + 10.5, 0.12);
        A.pav.top(x0, z0 + 10.5, x1, z1 - 1, y, PS);
        A.stone.top(x0, z1 - 1, x1, z1, y + 0.25, CS, 0.95); A.stone.wall(x1, z1 - 1, x0, z1 - 1, y, y + 0.25, CS, 0.9);
        A.stone.wall(x0, z1, x1, z1, RIVER.y - 0.5, y + 0.25, CS, 0.42, 0.95);
      } else {
        A.stone.top(x0, z0, x1, z0 + 1, y + 0.25, CS, 0.95); A.stone.wall(x0, z0 + 1, x1, z0 + 1, y, y + 0.25, CS, 0.9);
        A.stone.wall(x1, z0, x0, z0, RIVER.y - 0.5, y + 0.25, CS, 0.42, 0.95);
        A.pav.top(x0, z0 + 1, x1, z1 - c, y, PS);
        A.curb.top(x0, z1 - c, x1, z1, y, CS); A.curb.wall(x0, z1, x1, z1, -0.02, y - 0.03, CS, 0.8);
      }
      return;
    }
    // curb ring with a chamfered top edge
    A.curb.top(x0 + 0.04, z1 - c, x1 - 0.04, z1 - 0.04, y, CS); A.curb.top(x0 + 0.04, z0 + 0.04, x1 - 0.04, z0 + c, y, CS);
    A.curb.top(x0 + 0.04, z0 + c, x0 + c, z1 - c, y, CS); A.curb.top(x1 - c, z0 + c, x1 - 0.04, z1 - c, y, CS);
    A.curb.wall(x0, z1, x1, z1, -0.02, y - 0.04, CS, 0.78); A.curb.wall(x1, z0, x0, z0, -0.02, y - 0.04, CS, 0.78);
    A.curb.wall(x0, z0, x0, z1, -0.02, y - 0.04, CS, 0.78); A.curb.wall(x1, z1, x1, z0, -0.02, y - 0.04, CS, 0.78);
    A.curb.quad([x0, y - 0.04, z1], [x1, y - 0.04, z1], [x1 - 0.04, y, z1 - 0.04], [x0 + 0.04, y, z1 - 0.04], [0, 0], [1, 0], [1, 0.02], [0, 0.02], 0.9, 0.9, 1, 1);
    A.curb.quad([x1, y - 0.04, z0], [x0, y - 0.04, z0], [x0 + 0.04, y, z0 + 0.04], [x1 - 0.04, y, z0 + 0.04], [0, 0], [1, 0], [1, 0.02], [0, 0.02], 0.9, 0.9, 1, 1);
    A.curb.quad([x0, y - 0.04, z0], [x0, y - 0.04, z1], [x0 + 0.04, y, z1 - 0.04], [x0 + 0.04, y, z0 + 0.04], [0, 0], [1, 0], [1, 0.02], [0, 0.02], 0.9, 0.9, 1, 1);
    A.curb.quad([x1, y - 0.04, z1], [x1, y - 0.04, z0], [x1 - 0.04, y, z0 + 0.04], [x1 - 0.04, y, z1 - 0.04], [0, 0], [1, 0], [1, 0.02], [0, 0.02], 0.9, 0.9, 1, 1);
    // sidewalk band
    var s = SW;
    if (b.kind === "tower" || b.kind === "square") {
      A.pav.top(x0 + c, z0 + c, x1 - c, z0 + s, y, PS); A.pav.top(x0 + c, z1 - s, x1 - c, z1 - c, y, PS);
      A.pav.top(x0 + c, z0 + s, x0 + s, z1 - s, y, PS); A.pav.top(x1 - s, z0 + s, x1 - c, z1 - s, y, PS);
      A.gran.top(x0 + s, z0 + s, x1 - s, z1 - s, y + 0.02, GS);
      // a low step up to the plaza
      A.gran.wall(x0 + s, z1 - s, x1 - s, z1 - s, y, y + 0.02, GS, 0.8); A.gran.wall(x1 - s, z0 + s, x0 + s, z0 + s, y, y + 0.02, GS, 0.8);
      A.gran.wall(x0 + s, z0 + s, x0 + s, z1 - s, y, y + 0.02, GS, 0.8); A.gran.wall(x1 - s, z1 - s, x1 - s, z0 + s, y, y + 0.02, GS, 0.8);
      return;
    }
    A.pav.top(x0 + c, z0 + c, x1 - c, z0 + s, y, PS); A.pav.top(x0 + c, z1 - s, x1 - c, z1 - c, y, PS);
    A.pav.top(x0 + c, z0 + s, x0 + s, z1 - s, y, PS); A.pav.top(x1 - s, z0 + s, x1 - c, z1 - s, y, PS);
    if (b.kind === "park") parkGround(b, A);
    else if (b.farBank && Math.abs(b.cx) > 600) A.con.top(x0 + s, z0 + s, x1 - s, z1 - s, y, CS, 0.9);
    else A.con.top(x0 + s, z0 + s, x1 - s, z1 - s, y, CS, 0.85);
  }
  // lawns are relief, not planes: gentle mounds that settle to the path edges
  function bump(x, z) { return (Math.sin(x * 0.11 + z * 0.07) * 0.5 + Math.sin(x * 0.043 - z * 0.12 + 1.3) * 0.5 + Math.sin((x + z) * 0.21) * 0.18); }
  function grassPatch(acc, x0, z0, x1, z1, amp, paths) {
    var st = Q < 0.6 ? 6 : 3, nx = Math.max(1, Math.round((x1 - x0) / st)), nz = Math.max(1, Math.round((z1 - z0) / st));
    var dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
    function H(x, z) {
      var e = Math.min(x - x0, x1 - x, z - z0, z1 - z);
      var k = Math.max(0, Math.min(1, e / 3));
      if (paths) paths.forEach(function (p) { k = Math.min(k, Math.max(0, Math.min(1, (p(x, z) - 1.6) / 3))); });
      return TOP + 0.03 + (bump(x, z) * 0.5 + 0.5) * amp * k;
    }
    function C(x, z) { return 0.92 + bump(x * 1.7, z * 1.7) * 0.06; }
    for (var i = 0; i < nx; i++) for (var j = 0; j < nz; j++) {
      var xa = x0 + i * dx, xb = xa + dx, za = z0 + j * dz, zb = za + dz;
      acc.quad([xa, H(xa, zb), zb], [xb, H(xb, zb), zb], [xb, H(xb, za), za], [xa, H(xa, za), za],
        [xa * GRS, zb * GRS], [xb * GRS, zb * GRS], [xb * GRS, za * GRS], [xa * GRS, za * GRS], C(xa, zb), C(xb, zb), C(xb, za), C(xa, za));
    }
  }
  function parkGround(b, A) {
    var x0 = b.x0 + SW, x1 = b.x1 - SW, z0 = b.z0 + SW, z1 = b.z1 - SW, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    // two crossing paths and a ring around the middle
    var paths = [function (x) { return Math.abs(x - cx); }, function (x, z) { return Math.abs(z - cz); }, function (x, z) { return Math.abs(Math.hypot(x - cx, z - cz) - 14); }];
    grassPatch(A.grass, x0, z0, x1, z1, 1.1, paths);
    A.pav.top(cx - 1.6, z0, cx + 1.6, z1, TOP + 0.04, PS);
    A.pav.top(x0, cz - 1.6, x1, cz + 1.6, TOP + 0.04, PS);
    var n = 40;
    for (var k = 0; k < n; k++) {
      var a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2, r0 = 12.4, r1 = 15.6, y = TOP + 0.045;
      A.pav.quad([cx + Math.cos(a0) * r1, y, cz + Math.sin(a0) * r1], [cx + Math.cos(a1) * r1, y, cz + Math.sin(a1) * r1], [cx + Math.cos(a1) * r0, y, cz + Math.sin(a1) * r0], [cx + Math.cos(a0) * r0, y, cz + Math.sin(a0) * r0],
        [(cx + Math.cos(a0) * r1) * PS, (cz + Math.sin(a0) * r1) * PS], [(cx + Math.cos(a1) * r1) * PS, (cz + Math.sin(a1) * r1) * PS], [(cx + Math.cos(a1) * r0) * PS, (cz + Math.sin(a1) * r0) * PS], [(cx + Math.cos(a0) * r0) * PS, (cz + Math.sin(a0) * r0) * PS], 1, 1, 1, 1);
    }
    b.paths = paths; b.center = [cx, cz];
  }

  /* ---------------- water ---------------- */
  var WATER_FS_PARS = [
    "varying vec3 vWP; uniform float u_time, u_rain, u_mirrorOn; uniform sampler2D u_mirror; uniform mat4 u_mirrorMat;",
    "float wh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }",
    "float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(wh(i), wh(i + vec2(1., 0.)), f.x), mix(wh(i + vec2(0., 1.)), wh(i + vec2(1., 1.)), f.x), f.y); }",
    "float wave(vec2 p, float t){ return sin(dot(p, vec2(0.21, 0.05)) + t * 1.1) * 0.5 + sin(dot(p, vec2(-0.09, 0.27)) + t * 1.4) * 0.35 + sin(dot(p, vec2(0.37, -0.31)) - t * 1.9) * 0.2 + wn(p * 0.6 + vec2(t * 0.3, t * 0.12)) * 0.6 + wn(p * 1.9 - t * 0.25) * 0.25; }",
  ].join("\n");
  function waterMaterial() {
    var m = new T.MeshStandardMaterial({ color: new T.Color("#16323b"), roughness: 0.07, metalness: 0.0 });
    m.onBeforeCompile = function (sh) {
      ["time", "rain", "mirror", "mirrorMat", "mirrorOn"].forEach(function (k) { sh.uniforms["u_" + k] = U[k]; });
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + WATER_FS_PARS)
        .replace("#include <normal_fragment_maps>", [
          "#include <normal_fragment_maps>",
          "{ vec2 p = vWP.xz; float t = u_time; float e = 0.6; float h0 = wave(p, t);",
          "  vec2 g = vec2(wave(p + vec2(e, 0.), t) - h0, wave(p + vec2(0., e), t) - h0) / e;",
          "  g += vec2(wn(p * 7. + t * 3.) - 0.5, wn(p * 7.3 - t * 2.7) - 0.5) * u_rain * 1.2;",
          "  normal = normalize(normal + (viewMatrix * vec4(-g.x * 0.32, 0., -g.y * 0.32, 0.)).xyz); }",
        ].join("\n"))
        .replace("#include <output_fragment>", [
          "{ vec3 vd = normalize(vViewPosition); float fr = 0.03 + 0.97 * pow(1. - clamp(dot(vd, normal), 0., 1.), 5.);",
          "  if (u_mirrorOn > 0.5) { vec4 mp = u_mirrorMat * vec4(vWP, 1.); vec2 muv = mp.xy / mp.w + normal.xy * 0.05;",
          "   outgoingLight = mix(outgoingLight, texture2D(u_mirror, muv).rgb, clamp(fr * 1.15 + 0.12, 0., 0.92)); } }",
          "#include <output_fragment>",
        ].join("\n"));
    };
    m.customProgramCacheKey = function () { return "water"; };
    return m;
  }
  var water = null, waterBox = null;
  function buildWater() {
    var g = new T.PlaneGeometry(6400, RIVER.s - RIVER.n + 2, 1, 1);
    g.rotateX(-Math.PI / 2);
    water = new T.Mesh(g, waterMaterial());
    water.position.set(0, RIVER.y, (RIVER.n + RIVER.s) / 2);
    water.receiveShadow = true;
    scene.add(water);
    ctx.mirror.waterY = RIVER.y;
    waterBox = new T.Box3(new T.Vector3(-3200, RIVER.y - 1, RIVER.n), new T.Vector3(3200, RIVER.y + 1, RIVER.s));
    // land beyond the grid, kept off the river
    var fg = new T.PlaneGeometry(6400, 3200); fg.rotateX(-Math.PI / 2);
    var fn = new T.Mesh(fg, MT.far); fn.position.set(0, -0.6, RIVER.n - 1600); fn.receiveShadow = true; scene.add(fn);
    var fs = new T.Mesh(fg.clone(), MT.far); fs.position.set(0, -0.6, RIVER.s + 1600); scene.add(fs);
    // stone walls carry on past the grid so the river reads all the way to the haze
    var wA = new Acc();
    [-3200, X_MAX].forEach(function (xa) { var xb = xa === -3200 ? -X_MAX : 3200; wA.wall(xa, RIVER.n, xb, RIVER.n, RIVER.y - 0.5, TOP + 0.25, CS, 0.45, 0.9); wA.wall(xb, RIVER.s, xa, RIVER.s, RIVER.y - 0.5, TOP + 0.25, CS, 0.45, 0.9); });
    addMesh(wA, MT.stone, false, true);
  }

  /* ---------------- trees ---------------- */
  function treeProto(kind, far) {
    var p = [], s = 1;
    var greens = ["#4f7d3a", "#5f8f43", "#3f6b33", "#6b9a4a", "#7aa356"];
    if (far) {
      p.push(K.C(0.16, 0.22, 3, 0, 1.5, 0, "#5b4330", 5));
      p.push(K.P(new T.IcosahedronGeometry(2.1, 0), "#5a8a40", K.mat(0, 4.4, 0, 0, 0, 0, 1, 0.9, 1)));
      return K.merge(p);
    }
    if (kind === 0) {
      p.push(K.C(0.13, 0.2, 2.8, 0, 1.4, 0, "#5b4330", 7));
      for (var k = 0; k < 5; k++) p.push(K.Ic(1 + rr() * 0.6, (rr() - 0.5) * 1.6, 3.4 + rr() * 1.6, (rr() - 0.5) * 1.6, K.pick(greens), 1, 0.85, 1));
    } else if (kind === 1) {
      p.push(K.C(0.11, 0.17, 3.2, 0, 1.6, 0, "#4e3a2a", 7));
      for (var k2 = 0; k2 < 3; k2++) p.push(K.Sp(1.05 - k2 * 0.18, (rr() - 0.5) * 0.4, 3.4 + k2 * 1.45, (rr() - 0.5) * 0.4, K.pick(greens), 1, 1.5, 1, 8));
    } else {
      p.push(K.C(0.1, 0.15, 2.2, 0, 1.1, 0, "#5b4330", 6));
      for (var k3 = 0; k3 < 4; k3++) p.push(K.Ic(0.75 + rr() * 0.4, (rr() - 0.5) * 1.1, 2.6 + rr() * 1.1, (rr() - 0.5) * 1.1, K.pick(["#6f9a48", "#88a856", "#5f8f43", "#9aa956"]), 1, 0.85, 1));
    }
    return K.merge(p);
  }
  function placeTrees(list) {
    var near = [[], [], []], far = [], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), sc = new T.Vector3();
    list.forEach(function (t) {
      var d = Math.hypot(t[0], t[1] * 1.2);
      if (d > (Q < 0.6 ? 480 : 820)) return;
      if (Q < 0.6 && d > 220 && rr() > 0.55) return;
      var s = t[2] * (0.85 + rr() * 0.35);
      e.set(0, rr() * 6.28, 0); q.setFromEuler(e); v.set(t[0], TOP, t[1]); sc.set(s, s * (0.9 + rr() * 0.2), s);
      m.compose(v, q, sc);
      if (d < 260) near[t[3] != null ? t[3] : rr() < 0.55 ? 0 : rr() < 0.6 ? 1 : 2].push(m.clone()); else far.push(m.clone());
    });
    var tint = new T.Color();
    function inst(geo, mats) {
      if (!mats.length) return;
      var im = new T.InstancedMesh(geo, ctx.MAT.vc, mats.length);
      mats.forEach(function (mm, i) { im.setMatrixAt(i, mm); tint.setHSL(0.25 + rr() * 0.06, 0.25, 0.9 + rr() * 0.15); im.setColorAt(i, tint); });
      im.castShadow = true; im.receiveShadow = true;
      scene.add(im);
    }
    near.forEach(function (ms, k) { inst(treeProto(k, false), ms); });
    inst(treeProto(0, true), far);
  }

  /* ---------------- street lamps ---------------- */
  var lampMat = null, poolMesh = null, streakMesh = null, lampCount = 0;
  var STREAK_VS = [
    "attribute vec3 iPos; uniform vec3 cam; uniform float len; varying vec2 vQ; varying float vFade;",
    "void main(){",
    " vec2 d = cam.xz - iPos.xz; float dl = length(d); d = dl > 0.01 ? d / dl : vec2(0., 1.);",
    " vec2 pr = vec2(-d.y, d.x);",
    " vec2 xz = iPos.xz + d * (position.y * len * 0.8 + 1.5) + pr * position.x * 1.1;",
    " vQ = position.xy; vFade = 1. - smoothstep(160., 420., dl);",
    " gl_Position = projectionMatrix * viewMatrix * vec4(xz.x, 0.085, xz.y, 1.);",
    "}",
  ].join("\n");
  var STREAK_FS = "uniform vec3 col; varying vec2 vQ; varying float vFade; void main(){ float a = pow(1. - abs(vQ.x) * 2., 2.) * pow(1. - vQ.y, 1.6) * vFade; gl_FragColor = vec4(col * a, 1.); }";
  function buildLamps(list) {
    lampCount = list.length;
    if (!list.length) return;
    var pole = K.merge([
      K.C(0.2, 0.26, 0.5, 0, 0.25, 0, "#2b3036", 8), K.C(0.085, 0.12, 7.4, 0, 3.7, 0, "#2b3036", 8),
      K.B(0.08, 0.08, 2.0, 0, 7.2, 0.95, "#2b3036"), K.B(0.44, 0.16, 0.86, 0, 7.12, 1.85, "#22262b"),
    ]);
    var bulb = K.merge([K.B(0.36, 0.04, 0.7, 0, 7.03, 1.85, "#ffffff")]);
    var ip = new T.InstancedMesh(pole, ctx.MAT.vc, list.length);
    lampMat = new T.MeshBasicMaterial({ color: new T.Color(0.6, 0.62, 0.64) });
    var ib = new T.InstancedMesh(bulb, lampMat, list.length);
    var pg = new T.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
    var poolMat = new T.MeshBasicMaterial({ map: TX.pool, color: new T.Color(0, 0, 0), transparent: true, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    poolMesh = new T.InstancedMesh(pg, poolMat, list.length);
    poolMesh.renderOrder = 2;
    var m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), one = new T.Vector3(1, 1, 1), sc = new T.Vector3(13, 1, 13);
    var heads = new Float32Array(list.length * 3);
    list.forEach(function (l, i) {
      e.set(0, l[2], 0); q.setFromEuler(e); v.set(l[0], TOP, l[1]); m.compose(v, q, one);
      ip.setMatrixAt(i, m); ib.setMatrixAt(i, m);
      var hx = l[0] + Math.sin(l[2]) * 1.85, hz = l[1] + Math.cos(l[2]) * 1.85;
      v.set(hx, 0.18, hz); m.compose(v, q.identity(), sc); poolMesh.setMatrixAt(i, m);
      heads[i * 3] = hx; heads[i * 3 + 1] = 0; heads[i * 3 + 2] = hz;
    });
    ip.castShadow = true; ip.receiveShadow = true; ib.castShadow = false;
    scene.add(ip, ib, poolMesh);
    // reflections on wet streets: soft streaks from each lamp towards the viewer
    var sg = new T.InstancedBufferGeometry();
    sg.setAttribute("position", new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    sg.setIndex([0, 1, 2, 0, 2, 3]);
    sg.setAttribute("iPos", new T.InstancedBufferAttribute(heads, 3));
    sg.instanceCount = list.length;
    streakMesh = new T.Mesh(sg, new T.ShaderMaterial({
      uniforms: { cam: { value: new T.Vector3() }, len: { value: 14 }, col: { value: new T.Color(0, 0, 0) } },
      vertexShader: STREAK_VS, fragmentShader: STREAK_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    }));
    streakMesh.frustumCulled = false; streakMesh.renderOrder = 3;
    scene.add(streakMesh);
  }
  var warm = new T.Color(1.0, 0.78, 0.5), offC = new T.Color(0.55, 0.57, 0.6);
  function updateLamps() {
    if (!lampMat) return;
    var on = U.lamps.value, wet = U.wet.value, hdr = ctx.tier && ctx.tier.post;
    lampMat.color.copy(offC).lerp(warm, Math.min(1, on * 1.5)).multiplyScalar(1 + on * (hdr ? 7 : 2.2));
    poolMesh.visible = on > 0.02;
    poolMesh.material.color.copy(warm).multiplyScalar(on * (hdr ? 0.42 : 0.3) * (1 + wet * 0.6));
    streakMesh.visible = on > 0.02 && wet > 0.05;
    var su = streakMesh.material.uniforms;
    su.cam.value.copy(ctx.camera.position);
    su.col.value.copy(warm).multiplyScalar(on * wet * (hdr ? 1.6 : 0.9));
  }

  /* ---------------- street furniture near the tower and static people ---------------- */
  function furniture() {
    var p = [];
    // tower plaza: planters with trees, bollards, benches
    [-36, -26, 26, 36].forEach(function (tx) { p.push(K.B(3.4, 0.6, 3.4, tx, TOP + 0.32, 14.5, "#8d8579")); plan.trees.push([tx, 14.5, 1.15, 0, true]); });
    for (var bx = -13; bx <= 13; bx += 2.6) p.push(K.C(0.16, 0.18, 0.9, bx, TOP + 0.47, 19.6, "#3a3f46", 10));
    [-20, 20].forEach(function (b2) { p.push(K.B(3, 0.12, 0.7, b2, TOP + 0.5, 18.4, "#8a6a4a"), K.B(0.2, 0.45, 0.6, b2 - 1.3, TOP + 0.25, 18.4, "#3a3f46"), K.B(0.2, 0.45, 0.6, b2 + 1.3, TOP + 0.25, 18.4, "#3a3f46")); });
    // riverside railing
    for (var x = -600; x <= 600; x += 2.5) p.push(K.B(0.07, 1.05, 0.07, x, TOP + 0.25 + 0.52, RIVER.n - 0.5, "#2f353c"));
    for (var x2 = -600; x2 < 600; x2 += 30) p.push(K.B(30, 0.06, 0.06, x2 + 15, TOP + 0.25 + 1.05, RIVER.n - 0.5, "#2f353c"), K.B(30, 0.04, 0.04, x2 + 15, TOP + 0.25 + 0.55, RIVER.n - 0.5, "#2f353c"));
    // people, standing about until step three gives them somewhere to go
    for (var pi = 0; pi < (ctx.phone ? 18 : 34); pi++) {
      var px = (rr() - 0.5) * 120, pz = rr() < 0.55 ? 21 + rr() * 3.5 : rr() < 0.5 ? 42 + rr() * 3.4 : 12 + rr() * 7;
      if (Math.abs(px) < 3 && pz < 20) continue;
      if (Math.abs(Math.abs(px) - 50) < 7) continue;
      p = p.concat(K.person({ x: px, y: TOP + (pz < 20 ? 0.02 : 0), z: pz, ry: rr() < 0.5 ? Math.PI / 2 : -Math.PI / 2, arms: "down" }));
    }
    scene.add(K.mesh(p, ctx.MAT.vc, true, true));
  }

  /* ---------------- building massing (block-aligned) ---------------- */
  function facadeTex(kind) {
    var S = 256, H = 512, cols = 8, rows = 32, lit = [];
    var map = canvasTex(S, H, function (g) {
      var bg = kind === "glass" ? "#41566b" : kind === "dark" ? "#2b3038" : "#c9b89f";
      g.fillStyle = bg; g.fillRect(0, 0, S, H);
      var cw = S / cols, ch = H / rows;
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
        var x = c * cw, y = r * ch, warmW = rr() < 0.12;
        if (kind === "glass") {
          var gr = g.createLinearGradient(x, y, x + cw, y + ch);
          gr.addColorStop(0, warmW ? "#8a9aa8" : "#6d8aa4"); gr.addColorStop(1, "#24364a");
          g.fillStyle = gr; g.fillRect(x + 1, y + 1, cw - 2, ch - 2);
        } else {
          g.fillStyle = kind === "dark" ? "#1a2030" : "#46536a";
          g.fillRect(x + cw * 0.22, y + ch * 0.18, cw * 0.56, ch * 0.62);
        }
      }
      if (kind !== "glass") { g.fillStyle = "rgba(0,0,0,.12)"; for (var b = 0; b < rows; b += 4) g.fillRect(0, b * ch, S, 2); }
    });
    // red: brightness, green: switch-on order
    var emi = canvasTex(S, H, function (g) {
      g.fillStyle = "#000"; g.fillRect(0, 0, S, H);
      var cw = S / cols, ch = H / rows;
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
        g.fillStyle = "rgb(" + Math.round(120 + rr() * 135) + "," + Math.round(rr() * 255) + "," + (rr() < 0.3 ? 255 : 0) + ")";
        if (kind === "glass") g.fillRect(c * cw + 1, r * ch + 1, cw - 2, ch - 2);
        else g.fillRect(c * cw + cw * 0.22, r * ch + ch * 0.18, cw * 0.56, ch * 0.62);
      }
    }, false);
    return { map: map, emi: emi };
  }
  function lotsOf(b) {
    var x0 = b.x0 + SW + 0.5, x1 = b.x1 - SW - 0.5, z0 = b.z0 + SW + 0.5, z1 = b.z1 - SW - 0.5, out = [];
    var nx = x1 - x0 > 56 ? 2 : 1, nz = z1 - z0 > 56 ? 2 : 1, gap = 2;
    for (var i = 0; i < nx; i++) for (var j = 0; j < nz; j++) {
      var a0 = x0 + (x1 - x0) * i / nx + (i ? gap / 2 : 0), a1 = x0 + (x1 - x0) * (i + 1) / nx - (i < nx - 1 ? gap / 2 : 0);
      var c0 = z0 + (z1 - z0) * j / nz + (j ? gap / 2 : 0), c1 = z0 + (z1 - z0) * (j + 1) / nz - (j < nz - 1 ? gap / 2 : 0);
      out.push({ x0: a0, x1: a1, z0: c0, z1: c1, cx: (a0 + a1) / 2, cz: (c0 + c1) / 2, w: a1 - a0, d: c1 - c0, block: b });
    }
    return out;
  }
  function lotHeight(l) {
    var d = Math.hypot(l.cx, l.cz), r = rr();
    if (l.block.farBank) return Math.abs(l.cx) < 260 ? 16 + r * 34 : 22 + Math.pow(r, 2) * 90;
    if (l.cz > 30) return 22 + r * 26; // in front of the tower: keep the view open
    if (d < 320) return Math.min(112, 38 + Math.pow(r, 1.4) * 80);
    if (d < 700) return 30 + Math.pow(r, 2.2) * 150;
    return 24 + Math.pow(r, 2.4) * 130;
  }
  function buildMassing() {
    var kinds = ["glass", "stone", "dark"], tex = {}, buckets = {};
    kinds.forEach(function (k) { tex[k] = facadeTex(k); });
    plan.blocks.forEach(function (b) {
      if (b.kind !== "lot") return;
      lotsOf(b).forEach(function (l) {
        var d = Math.hypot(l.cx, l.cz);
        if (Q < 0.6 && d > 900) return;
        l.h = lotHeight(l); l.kind = kinds[Math.floor(rr() * 3)];
        plan.lots.push(l);
        var tall = l.h > 100 ? 2 : 1, key = l.kind + tall;
        (buckets[key] = buckets[key] || { kind: l.kind, tall: tall, list: [] }).list.push(l);
      });
    });
    var geo = new T.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    var tints = { glass: ["#ffffff", "#e4f0ff", "#d6e6f5", "#f2f6ff"], stone: ["#ffffff", "#f3e6d8", "#e8dccb", "#fff2e2"], dark: ["#ffffff", "#e6e9f0", "#d9dce6"] };
    var caps = [], col = new T.Color();
    ctx.reflective = ctx.reflective || [];
    Object.keys(buckets).forEach(function (key) {
      var b = buckets[key], t = tex[b.kind];
      var map = t.map.clone(), emi = t.emi.clone();
      map.needsUpdate = emi.needsUpdate = true;
      map.repeat.set(1, b.tall); emi.repeat.set(1, b.tall);
      var m = new T.MeshStandardMaterial({
        map: map, emissiveMap: emi, emissive: new T.Color("#ffffff"), emissiveIntensity: 1,
        roughness: b.kind === "glass" ? 0.16 : 0.85, metalness: b.kind === "glass" ? 0.6 : 0.05, envMapIntensity: 1,
      });
      ctx.patchWindows(m);
      ctx.glow.push({ m: m, day: 0.3, night: 1.05 });
      if (b.kind === "glass") ctx.reflective.push(m);
      var im = new T.InstancedMesh(geo, m, b.list.length);
      b.list.forEach(function (o, i) {
        im.setMatrixAt(i, K.mat(o.cx, TOP, o.cz, 0, 0, 0, o.w, o.h, o.d));
        col.set(K.pick(tints[b.kind])); im.setColorAt(i, col);
        if (rr() < 0.45) caps.push(K.B(o.w * 0.6, o.h * 0.06, o.d * 0.6, o.cx, TOP + o.h + o.h * 0.03, o.cz, b.kind === "stone" ? "#b9a58a" : "#3b4350"));
        if (rr() < 0.12) caps.push(K.C(0.25, 0.6, o.h * 0.22, o.cx, TOP + o.h * 1.17, o.cz, "#59616b", 6));
      });
      im.castShadow = true; im.receiveShadow = true;
      scene.add(im);
    });
    if (caps.length) scene.add(K.mesh(caps, ctx.MAT.vc, true, true));
  }

  /* ---------------- ground occlusion map ---------------- */
  var AO_BOX = { x: -340, z: -280, w: 680, h: 680 };
  function buildAO() {
    var n = Q < 0.6 ? 512 : 1024, k = n / AO_BOX.w;
    function px(x) { return (x - AO_BOX.x) * k; } function pz(z) { return (z - AO_BOX.z) * k; }
    var t = canvasTex(n, n, function (g) {
      g.fillStyle = "#fff"; g.fillRect(0, 0, n, n);
      // buildings: a soft dark skirt around each footprint
      g.shadowColor = "rgba(0,0,0,0.85)";
      g.fillStyle = "rgba(0,0,0,0.55)";
      plan.lots.forEach(function (l) {
        if (l.x1 < AO_BOX.x || l.x0 > AO_BOX.x + AO_BOX.w || l.z1 < AO_BOX.z || l.z0 > AO_BOX.z + AO_BOX.h) return;
        g.shadowBlur = 5 * k * 1.2; g.fillRect(px(l.x0), pz(l.z0), l.w * k, l.d * k);
      });
      // the tower and its lobby
      g.shadowBlur = 6 * k; g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(px(-15.8), pz(-10), 31.6 * k, 20 * k);
      // gutters along every curb
      g.shadowBlur = 0; g.strokeStyle = "rgba(0,0,0,0.28)"; g.lineWidth = Math.max(1, 0.45 * k);
      plan.blocks.forEach(function (b) { if (b.kind !== "prom") g.strokeRect(px(b.x0), pz(b.z0), (b.x1 - b.x0) * k, (b.z1 - b.z0) * k); });
      // under trees
      plan.trees.forEach(function (tr) {
        var r = 3.2 * tr[2] * k, cx = px(tr[0]), cz = pz(tr[1]);
        var rg = g.createRadialGradient(cx, cz, 0, cx, cz, r);
        rg.addColorStop(0, "rgba(0,0,0,0.32)"); rg.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = rg; g.fillRect(cx - r, cz - r, r * 2, r * 2);
      });
    }, false);
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    t.flipY = false;
    U.gAO.value = t; U.gAOBox.value.set(AO_BOX.x, AO_BOX.z, AO_BOX.w, AO_BOX.h); U.gAOOn.value = 1;
  }

  /* ---------------- build ---------------- */
  function collectTreesAndLamps() {
    var maxX = Q < 0.6 ? 380 : 600, minZ = Q < 0.6 ? -300 : -480, maxZf = Q < 0.6 ? 360 : 460;
    function crossing(x, z) { return ST.some(function (s) { return Math.abs(x - s.x) < 13; }) && AV.some(function (a) { return Math.abs(z - a.z) < 14; }); }
    plan.blocks.forEach(function (b) {
      if (b.cx < -maxX - 60 || b.cx > maxX + 60 || b.cz < minZ || b.cz > maxZf) return;
      if (b.kind === "prom") {
        if (b.z1 === RIVER.n) for (var x = -maxX; x <= maxX; x += 10) plan.trees.push([x + (rr() - 0.5) * 2, b.z0 + 8.3, 1 + rr() * 0.3, 0]);
        for (var x2 = -maxX; x2 <= maxX; x2 += 32) plan.lamps.push([x2, b.z1 === RIVER.n ? b.z0 + 1.2 : b.z1 - 1.2, b.z1 === RIVER.n ? Math.PI : 0]);
        return;
      }
      var off = 1.6, step = 12;
      // trees along each sidewalk, lamps at the curb
      var edges = [[b.x0, b.z1 - off, b.x1, b.z1 - off, 0], [b.x0, b.z0 + off, b.x1, b.z0 + off, Math.PI], [b.x0 + off, b.z0, b.x0 + off, b.z1, -Math.PI / 2], [b.x1 - off, b.z0, b.x1 - off, b.z1, Math.PI / 2]];
      edges.forEach(function (e, ei) {
        var L = Math.hypot(e[2] - e[0], e[3] - e[1]), n = Math.floor((L - 14) / step);
        for (var k = 0; k <= n; k++) {
          var f = (7 + k * step + (L - 14 - n * step) / 2) / L, x = e[0] + (e[2] - e[0]) * f, z = e[1] + (e[3] - e[1]) * f;
          if (b.kind === "tower" && ei === 0 && Math.abs(x) < 18) continue;
          if (b.kind === "square" && ei === 1 && Math.abs(x) < 10) continue;
          if (!crossing(x, z)) plan.trees.push([x + (rr() - 0.5), z, 0.9 + rr() * 0.3]);
        }
        var nl = Math.floor((L - 16) / 30);
        for (var j = 0; j <= nl; j++) {
          var g = (8 + j * 30 + (L - 16 - nl * 30) / 2) / L, lx = e[0] + (e[2] - e[0]) * g, lz = e[1] + (e[3] - e[1]) * g;
          var ox = ei === 2 ? -1 : ei === 3 ? 1 : 0, oz = ei === 0 ? 1 : ei === 1 ? -1 : 0;
          if (b.kind === "tower" && ei === 0 && Math.abs(lx) < 12) continue;
          plan.lamps.push([lx + ox * (off - 0.7), lz + oz * (off - 0.7), e[4]]);
        }
      });
      if (b.kind === "park" && b.center) for (var t = 0; t < 26; t++) {
        var tx = b.x0 + SW + 4 + rr() * (b.x1 - b.x0 - 2 * SW - 8), tz = b.z0 + SW + 4 + rr() * (b.z1 - b.z0 - 2 * SW - 8);
        if (b.paths.some(function (p) { return p(tx, tz) < 3.5; })) continue;
        plan.trees.push([tx, tz, 1.1 + rr() * 0.5]);
      }
    });
  }
  function buildGround() {
    var A = { asp: new Acc(), pnt: new Acc(), pav: new Acc(), curb: new Acc(), gran: new Acc(), grass: new Acc(), con: new Acc(), stone: new Acc(), dec: new Acc() };
    // roads
    AV.forEach(function (a) { avenueStrip(A.asp, a, -X_MAX, X_MAX); avenuePaint(A.pnt, a); });
    streetSpans().forEach(function (sp) { ST.forEach(function (s) { streetStrip(A.asp, s, sp[0], sp[1]); streetPaint(A.pnt, s, sp[0], sp[1]); }); });
    // tram rails on the inner lanes of the main avenue
    var main = AV.filter(function (a) { return a.main; })[0], rails = [];
    [main.z - 2, main.z + 2].forEach(function (z) { [-0.72, 0.72].forEach(function (o) { rails.push(K.B(2 * X_MAX, 0.03, 0.08, 0, crown((z + o - main.z) / main.w) + 0.012, z + o, "#9aa0a6")); }); });
    var rm = K.mesh(rails, ctx.MAT.vcM, false, true); scene.add(rm);
    // manholes, drains, stains
    var DS = 0.25;
    function decal(cell, x, z, w, d, y, rot) {
      var u0 = cell * DS, u1 = u0 + DS, c = Math.cos(rot || 0), s = Math.sin(rot || 0);
      function P(a, b) { return [x + a * c - b * s, y, z + a * s + b * c]; }
      A.dec.quad(P(-w / 2, d / 2), P(w / 2, d / 2), P(w / 2, -d / 2), P(-w / 2, -d / 2), [u0, 0], [u1, 0], [u1, 1], [u0, 1], 1, 1, 1, 1);
    }
    AV.forEach(function (a) {
      if (Math.abs(a.z) > 500) return;
      for (var x = -600; x < 600; x += 23 + rr() * 30) {
        var lane = (rr() < 0.5 ? -1 : 1) * a.w / 4, z = a.z + lane;
        if (ST.some(function (s) { return Math.abs(x - s.x) < 12; })) continue;
        var r = rr();
        if (r < 0.4) decal(0, x, z, 1.1, 1.1, crown(lane / a.w) + 0.014, rr() * 3);
        else if (r < 0.75) decal(2, x, z, 1.6 + rr(), 1.2 + rr(), crown(lane / a.w) + 0.013, rr() * 3);
        else decal(3, x, z + (rr() - 0.5) * 2, 2 + rr() * 2, 1.4 + rr(), crown(lane / a.w) + 0.013, rr() * 0.4);
      }
      for (var x2 = -580; x2 < 580; x2 += 41) [-1, 1].forEach(function (sd) {
        if (ST.some(function (s) { return Math.abs(x2 - s.x) < 14; })) return;
        decal(1, x2, a.z + sd * (a.w / 2 - 0.45), 0.9, 0.5, 0.012, 0);
      });
    });
    plan.blocks.forEach(function (b) { blockGround(b, A); });
    addMesh(A.asp, MT.asphalt, false, true);
    addMesh(A.pnt, MT.paint, false, true).renderOrder = 1;
    addMesh(A.dec, MT.decal, false, true).renderOrder = 1;
    addMesh(A.pav, MT.pavers, false, true);
    addMesh(A.curb, MT.curb, false, true);
    addMesh(A.gran, MT.granite, false, true);
    addMesh(A.grass, MT.grass, false, true);
    addMesh(A.con, MT.concrete, false, true);
    addMesh(A.stone, MT.stone, false, true);
  }
  function tintPaint() {
    // vertex colour 2 marks yellow lines; turn it into a real colour on the shared paint material
    MT.paint.onBeforeCompile = (function (prev) {
      return function (sh) {
        prev(sh);
        sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\nif (vColor.r > 1.5) diffuseColor.rgb *= vec3(0.98, 0.74, 0.16) / vColor.r; else diffuseColor.rgb *= 0.97;");
      };
    })(MT.paint.onBeforeCompile);
    MT.paint.customProgramCacheKey = function () { return "paint"; };
  }

  /* ---------------- module hooks ---------------- */
  M.setup = function (c) {
    ctx = c; scene = c.scene; U = c.U; K = c.kit;
    Q = ctx.tier ? ctx.tier.detail : 1;
    var t0 = performance.now();
    plan.blocks = makeBlocks();
    ctx.city = plan;
    makeTextures();
    makeMaterials();
    tintPaint();
    buildGround();
    buildWater();
    buildMassing();
    collectTreesAndLamps();
    furniture();
    placeTrees(plan.trees);
    buildLamps(plan.lamps);
    buildAO();
    plan.ms = Math.round(performance.now() - t0);
  };
  var fr = new T.Frustum(), pm4 = new T.Matrix4();
  M.update = function () {
    updateLamps();
    if (water) {
      pm4.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse);
      fr.setFromProjectionMatrix(pm4);
      ctx.mirror.water = fr.intersectsBox(waterBox);
    }
  };
})();
