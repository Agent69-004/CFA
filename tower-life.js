/* Finance Ninja tower: city life.
   Traffic that keeps right and obeys the signals (cars, cabs, vans, buses, a tram on the main avenue, trains on
   the Harbour Line), cyclists, pedestrians who wait for the walk phase at every crossing, traffic lights,
   benches, food carts, awnings and bus shelters, birds, a helicopter that circles the city from a rooftop helipad, steam vents,
   a visitor lift on the tower, scrolling ticker boards, a price screen on Exchange Square and a skyline sign
   that shows the planner's real study progress. Every name, ticker and sign is invented.
   Replaces the simple traffic in tower.js; if this module fails, tower.js builds its own. */
(function () {
  "use strict";
  var T = window.THREE;
  if (!T) return;
  var M = { name: "life", order: 40, replaces: ["traffic"] };
  (window.FNTowerExt = window.FNTowerExt || []).push(M);

  var ctx, scene, U, K, plan, PI = Math.PI, G = 0.16;
  var seed = 90210;
  function rr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function pick(a) { return a[Math.floor(rr() * a.length)]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lin(hex) { return new T.Color(hex).convertSRGBToLinear(); }
  var B = function () { return K.B.apply(null, arguments); }, C = function () { return K.C.apply(null, arguments); };
  var _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(0, 0, 0, "YZX"), _p = new T.Vector3(), _s = new T.Vector3(1, 1, 1), _c = new T.Color();
  var up = new T.Vector3(0, 1, 0);
  function rod(a, b, r, col, seg) {
    var va = new T.Vector3().fromArray(a), vb = new T.Vector3().fromArray(b), d = vb.clone().sub(va), L = d.length();
    var g = new T.CylinderGeometry(r, r, L, seg || 6);
    var m = new T.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(up, d.normalize()), new T.Vector3(1, 1, 1));
    return K.P(g, col, m);
  }
  function prism(pts, width, col) {
    var sh = new T.Shape(); sh.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
    sh.closePath();
    var g = new T.ExtrudeGeometry(sh, { depth: width, bevelEnabled: false }); g.translate(0, 0, -width / 2);
    return K.P(g, col);
  }
  // like kit.merge, plus per-part float attributes (limb swing for people)
  function mergeX(parts, extra) {
    counted(parts);
    var g = K.merge(parts.map(function (p) { return { g: p.g, c: p.c }; }));
    if (extra) {
      var n = g.attributes.position.count, arr = new Float32Array(n * extra.size), o = 0;
      parts.forEach(function (p, k) {
        // kit.merge converts every part to non-indexed in order, so the counts line up
        var cnt = p.n;
        var v = p[extra.key] || extra.def;
        for (var i = 0; i < cnt; i++) for (var j = 0; j < extra.size; j++) arr[(o + i) * extra.size + j] = v[j];
        o += cnt;
      });
      g.setAttribute(extra.name, new T.BufferAttribute(arr, extra.size));
    }
    return g;
  }
  function counted(parts) {
    // remember each part's vertex count as kit.merge will see it (non-indexed)
    parts.forEach(function (p) { p.n = p.g.index ? p.g.index.count : p.g.attributes.position.count; });
    return parts;
  }
  var FOG_FS = "#ifdef USE_FOG\nuniform float fogDensity;\n#endif";
  var FOG_K = "#ifdef USE_FOG\n float fogK = exp(-fogDensity * fogDensity * vFD * vFD);\n#else\n float fogK = 1.;\n#endif";

  /* ---------------- glow sprites: head and tail lamps, signals, beacons ---------------- */
  var SPR_VS = [
    "attribute vec3 iPos; attribute vec3 iCol; attribute vec4 iDir;",
    "varying vec2 vQ; varying vec3 vC; varying float vFD;",
    "void main(){",
    " vec3 toCam = normalize(cameraPosition - iPos);",
    " float vis = dot(iDir.xyz, iDir.xyz) > 0.01 ? smoothstep(-0.12, 0.5, dot(toCam, iDir.xyz)) : 1.;",
    " vC = iCol * vis;",
    " vec4 mv = viewMatrix * vec4(iPos, 1.);",
    " float s = iDir.w * max(1., -mv.z * 0.004);",
    " mv.xy += position.xy * s; vQ = position.xy; vFD = -mv.z;",
    " gl_Position = projectionMatrix * mv;",
    "}",
  ].join("\n");
  var SPR_FS = [
    "varying vec2 vQ; varying vec3 vC; varying float vFD;", FOG_FS,
    "void main(){",
    " float r = length(vQ) * 2.; float a = (1. - smoothstep(0.12, 0.34, r)) + pow(max(0., 1. - r), 3.) * 0.4;",
    FOG_K,
    " gl_FragColor = vec4(vC * a * fogK, 1.);",
    " #include <tonemapping_fragment>",
    " #include <encodings_fragment>",
    "}",
  ].join("\n");
  function Sprites(n) {
    var g = new T.InstancedBufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.dir = new Float32Array(n * 4);
    this.aPos = new T.InstancedBufferAttribute(this.pos, 3); this.aCol = new T.InstancedBufferAttribute(this.col, 3); this.aDir = new T.InstancedBufferAttribute(this.dir, 4);
    [this.aPos, this.aCol, this.aDir].forEach(function (a) { a.setUsage(T.DynamicDrawUsage); });
    g.setAttribute("iPos", this.aPos); g.setAttribute("iCol", this.aCol); g.setAttribute("iDir", this.aDir);
    g.instanceCount = 0;
    var m = new T.ShaderMaterial({
      uniforms: T.UniformsUtils.merge([T.UniformsLib.fog]), vertexShader: SPR_VS, fragmentShader: SPR_FS,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: true,
    });
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
    this.g = g; this.n = 0; this.cap = n;
    scene.add(this.mesh);
  }
  Sprites.prototype.begin = function () { this.n = 0; };
  Sprites.prototype.put = function (x, y, z, r, g, b, dx, dy, dz, size) {
    if (this.n >= this.cap) return;
    var i = this.n++, P = this.pos, Cc = this.col, D = this.dir;
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
    Cc[i * 3] = r; Cc[i * 3 + 1] = g; Cc[i * 3 + 2] = b;
    D[i * 4] = dx; D[i * 4 + 1] = dy; D[i * 4 + 2] = dz; D[i * 4 + 3] = size;
  };
  Sprites.prototype.end = function () {
    this.g.instanceCount = this.n;
    this.aPos.needsUpdate = this.aCol.needsUpdate = this.aDir.needsUpdate = true;
  };

  /* ---------------- signals ----------------
     One 40 s cycle per crossing, offset along the avenues as a green wave for eastbound traffic.
     0-17 avenue green, 17-20 amber, 20-21 all red, 21-35 street green, 35-38 amber, 38-40 all red.
     People cross an avenue while the street is green and a street while the avenue is green. */
  var CYC = 40, simT = 0;
  function sigOff(x, z) { var o = (-x / 12 - z / 40) % CYC; return o < 0 ? o + CYC : o; }
  function phaseAt(x, z) { return (simT + sigOff(x, z)) % CYC; }
  function aveState(p) { return p < 17 ? 0 : p < 20 ? 1 : 2; }
  function stState(p) { return p >= 21 && p < 35 ? 0 : p >= 35 && p < 38 ? 1 : 2; }
  function walkAcrossAvenue(p) { return p >= 21 && p < 29; }
  function walkAcrossStreet(p) { return p < 10; }

  /* ---------------- the road network: straight lanes, right turns, U-turns off-screen ---------------- */
  var XR = 760, ZN = -520, ZS = 470, SXR = 560, R_TURN = 6;
  var lanes = [], AVS = [], STS = [];
  function deckY(z) { return z < 132 || z > 246 ? 0.06 : 0.06 + 3.4 * Math.sin(PI * (z - 132) / 114); }
  function mkLane(o) { o.id = lanes.length; o.len = Math.abs(o.b - o.a); o.cars = []; o.junc = []; o.bikes = []; lanes.push(o); return o; }
  function pOf(L, c) { return (c - L.a) * L.dir; }
  function covers(L, c, m) { var p = pOf(L, c); return p >= (m || 0) && p <= L.len - (m || 0); }
  function offsets(a) { return a.w >= 16 ? [2, 6] : a.w >= 14 ? [1.75, 5.25] : [3]; }
  function buildNetwork() {
    AVS = plan.AV.filter(function (a) { return a.z > ZN + 20 && a.z < ZS - 20; });
    STS = plan.ST.filter(function (s) { return Math.abs(s.x) <= SXR; });
    var bridges = plan.bridges || [];
    AVS.forEach(function (A) {
      var offs = offsets(A), last = offs.length - 1, v0 = A.main ? 12.5 : A.w >= 14 ? 13.5 : 11.5;
      A.wl = []; A.el = []; A.offOuter = offs[last];
      offs.forEach(function (off, k) {
        var w = mkLane({ ax: 0, c: A.z - off, dir: -1, a: XR, b: -XR, kind: "ave", road: A, outer: k === last, inner: k === 0 && offs.length > 1, v0: v0 });
        var e = mkLane({ ax: 0, c: A.z + off, dir: 1, a: -XR, b: XR, kind: "ave", road: A, outer: k === last, inner: k === 0 && offs.length > 1, v0: v0 });
        w.next = e; e.next = w; A.wl.push(w); A.el.push(e);
      });
    });
    STS.forEach(function (S) {
      var br = bridges.indexOf(S.x) > -1;
      S.south = []; S.north = [];
      var sb = mkLane({ ax: 1, c: S.x - 3, dir: 1, a: ZN, b: br ? ZS : 125, kind: "st", road: S, outer: true, v0: 9.5, bridge: br });
      var nb = mkLane({ ax: 1, c: S.x + 3, dir: -1, a: br ? ZS : 125, b: ZN, kind: "st", road: S, outer: true, v0: 9.5, bridge: br });
      nb.next = sb; if (br) sb.next = nb;
      S.south.push(sb); S.north.push(nb);
      if (!br) {
        var fs = mkLane({ ax: 1, c: S.x - 3, dir: 1, a: 252, b: ZS, kind: "st", road: S, outer: true, v0: 9 });
        var fn = mkLane({ ax: 1, c: S.x + 3, dir: -1, a: ZS, b: 252, kind: "st", road: S, outer: true, v0: 9 });
        fs.next = fn;
        S.south.push(fs); S.north.push(fn);
      }
    });
    // junctions along every lane, with the right turn each one offers
    lanes.forEach(function (L) {
      if (L.ax === 0) {
        plan.ST.forEach(function (S) {
          if (Math.abs(S.x) > XR - 15) return;
          var j = { cross: pOf(L, S.x), stopP: pOf(L, S.x - L.dir * (S.w / 2 + 4.1)), ix: S.x, iz: L.road.z, group: 0, turn: null, prob: 0.1 };
          if (L.outer && S.south) {
            var tgtList = L.dir > 0 ? S.south : S.north, zEnd = L.c + L.dir * R_TURN;
            var T2 = tgtList.filter(function (q) { return covers(q, zEnd, 1) && q.len - pOf(q, zEnd) > 30; })[0];
            if (T2) j.turn = turnOf(L, T2, [T2.c, L.c], [L.dir, 0]);
            if (L.road.z === 125 && L.dir < 0) j.prob = 0.3;
          }
          L.junc.push(j);
        });
      } else {
        AVS.forEach(function (A) {
          var pc = pOf(L, A.z);
          if (pc < 2 || pc > L.len + 0.5) return;
          var j = { cross: pc, stopP: pOf(L, A.z - L.dir * (A.w / 2 + 4.1)), ix: L.road.x, iz: A.z, group: 1, turn: null, prob: 0.12 };
          var T2 = L.dir > 0 ? A.wl[A.wl.length - 1] : A.el[A.el.length - 1];
          j.turn = turnOf(L, T2, [L.c, T2.c], [0, L.dir]);
          // streets that stop at the river bank must turn
          if (pc > L.len - 0.5) j.forced = true;
          L.junc.push(j);
        });
      }
      L.junc = L.junc.filter(function (j) { return j.stopP > 0 && j.stopP < L.len; });
      L.junc.sort(function (a, b) { return a.stopP - b.stopP; });
    });
  }
  function turnOf(L, T2, X, dIn) {
    var dOut = [-dIn[1], dIn[0]];
    var start = L.ax === 0 ? X[0] - dIn[0] * R_TURN : X[1] - dIn[1] * R_TURN;
    var endC = T2.ax === 0 ? X[0] + dOut[0] * R_TURN : X[1] + dOut[1] * R_TURN;
    return { lane: T2, X: X, dIn: dIn, dOut: dOut, startP: pOf(L, start), endP: pOf(T2, endC), cx: X[0] - dIn[0] * R_TURN + dOut[0] * R_TURN, cz: X[1] - dIn[1] * R_TURN + dOut[1] * R_TURN };
  }
  function laneXZ(L, p) { var c = L.a + p * L.dir; return L.ax === 0 ? [c, L.c] : [L.c, c]; }
  function laneYaw(L) { return L.ax === 0 ? (L.dir > 0 ? 0 : PI) : (L.dir > 0 ? -PI / 2 : PI / 2); }

  /* ---------------- vehicle models (they face +x; white marks the paint) ---------------- */
  var PAINT = "#ffffff", GLS = "#141b24", BLK = "#17191c";
  function wheels(p, xs, W, r) {
    xs.forEach(function (x) {
      [-1, 1].forEach(function (s) {
        p.push(C(r, r, 0.24, x, r, s * (W / 2 - 0.1), "#111214", 9, PI / 2));
        p.push(C(r * 0.58, r * 0.58, 0.25, x, r, s * (W / 2 - 0.1), "#9da2a8", 6, PI / 2));
      });
    });
  }
  function lamps(p, L, W, y) {
    [-1, 1].forEach(function (s) {
      p.push(B(0.06, 0.12, 0.34, L / 2 + 0.01, y, s * (W / 2 - 0.3), "#f4f1e2"));
      p.push(B(0.06, 0.13, 0.3, -L / 2 - 0.01, y + 0.06, s * (W / 2 - 0.28), "#a3101a"));
    });
  }
  function carParts(t) {
    var p = [], L = t.L, W = t.W, h0 = 0.3, hb = t.hb, hr = t.hr;
    p.push(prism([[-L / 2, h0], [L / 2, h0], [L / 2, hb - 0.2], [L / 2 - 0.45, hb], [-L / 2 + 0.25, hb], [-L / 2, hb - 0.1]], W, PAINT));
    var f0 = L * t.g[0], f1 = L * t.g[1], r1 = L * t.g[2], r0 = L * t.g[3];
    p.push(prism([[r0, hb - 0.02], [f0, hb - 0.02], [f1, hr], [r1, hr]], W - 0.16, GLS));
    p.push(B(f1 - r1 + 0.06, 0.07, W - 0.12, (f1 + r1) / 2, hr + 0.03, 0, PAINT));
    p.push(B(0.14, hr - hb, W - 0.13, r1 + (f1 - r1) * 0.42, (hr + hb) / 2, 0, PAINT));
    p.push(B(0.14, 0.2, W - 0.04, L / 2 + 0.03, h0 + 0.1, 0, BLK), B(0.14, 0.2, W - 0.04, -L / 2 - 0.03, h0 + 0.1, 0, BLK));
    p.push(B(0.04, 0.15, W * 0.42, L / 2 + 0.02, hb - 0.32, 0, "#0f1012"));
    [-1, 1].forEach(function (s) { p.push(B(0.18, 0.1, 0.16, f0 - 0.1, hb + 0.06, s * (W / 2 + 0.06), BLK)); });
    lamps(p, L, W, hb - 0.24);
    wheels(p, [t.wb / 2, -t.wb / 2], W, t.wr || 0.33);
    if (t.cab) {
      p.push(B(0.9, 0.3, 0.3, (f1 + r1) / 2, hr + 0.22, 0, "#f6f3e8"), B(0.95, 0.06, 0.34, (f1 + r1) / 2, hr + 0.08, 0, BLK));
      p.push(B(L * 0.62, 0.1, W + 0.02, -L * 0.05, hb - 0.3, 0, "#1b1b1b"));
    }
    return p;
  }
  function vanParts() {
    var p = [], L = 5.3, W = 2.0, hb = 1.0, hr = 2.3, xf = L * 0.12;
    p.push(prism([[-L / 2, 0.32], [L / 2, 0.32], [L / 2, 0.82], [L / 2 - 0.3, hb], [-L / 2, hb]], W, PAINT));
    p.push(B(xf + L / 2, hr - hb, W, (xf - L / 2) / 2, (hb + hr) / 2, 0, PAINT));
    p.push(prism([[xf, hb - 0.02], [L * 0.36, hb - 0.02], [L * 0.16, hr - 0.12], [xf, hr - 0.12]], W - 0.1, GLS));
    p.push(B(L * 0.18, 0.12, W - 0.06, L * 0.2, hr - 0.07, 0, PAINT));
    p.push(B(0.14, 0.22, W - 0.04, L / 2 + 0.03, 0.42, 0, BLK), B(0.14, 0.22, W - 0.04, -L / 2 - 0.03, 0.42, 0, BLK));
    p.push(B(L * 0.5, 0.5, W + 0.02, -L * 0.18, 1.5, 0, "#2f6fae"));
    lamps(p, L, W, 0.78);
    wheels(p, [1.7, -1.7], W, 0.36);
    return p;
  }
  function busParts() {
    var p = [], L = 12, W = 2.55;
    p.push(B(L, 2.75, W, 0, 1.7, 0, PAINT));
    p.push(B(L + 0.02, 0.55, W + 0.02, 0, 0.62, 0, "#13706d"));
    p.push(B(L - 1.6, 1.05, W + 0.03, -0.5, 2.15, 0, GLS));
    p.push(B(0.06, 1.35, W - 0.25, L / 2 + 0.01, 2.0, 0, GLS));
    p.push(B(0.07, 0.32, W - 0.6, L / 2 + 0.03, 2.86, 0, "#ffb54a"));
    p.push(B(3.2, 0.38, W - 0.6, -2.5, 3.26, 0, "#d9d9d6"), B(0.2, 0.3, W - 0.2, L / 2 + 0.05, 0.5, 0, BLK), B(0.2, 0.3, W - 0.2, -L / 2 - 0.05, 0.5, 0, BLK));
    [-1, 1].forEach(function (s) { p.push(B(0.08, 0.14, 0.3, L / 2 + 0.02, 0.85, s * (W / 2 - 0.3), "#f4f1e2"), B(0.08, 0.2, 0.26, -L / 2 - 0.02, 0.95, s * (W / 2 - 0.3), "#a3101a")); });
    wheels(p, [L / 2 - 2.5, -L / 2 + 3.2], W, 0.5);
    return p;
  }
  // far vehicles: a handful of boxes in the same colours (white takes the paint colour)
  function lowParts(t) {
    var L = t.L, W = t.W, p = [];
    if (t.id === "bus") return [B(L, 2.75, W, 0, 1.7, 0, PAINT), B(L + 0.02, 0.55, W + 0.02, 0, 0.62, 0, "#13706d"), B(L - 1.6, 1.05, W + 0.03, -0.5, 2.15, 0, GLS), B(L * 0.8, 0.5, W + 0.04, 0, 0.3, 0, BLK)];
    if (t.id === "van") return [B(L, 0.7, W, 0, 0.67, 0, PAINT), B(L * 0.62, 1.3, W, -L * 0.19, 1.65, 0, PAINT), B(L * 0.24, 1.1, W - 0.1, L * 0.24, 1.55, 0, GLS), B(L * 0.8, 0.5, W + 0.04, 0, 0.3, 0, BLK)];
    var hb = t.hb, hr = t.hr, f1 = L * t.g[1], r1 = L * t.g[2];
    p.push(B(L, hb - 0.3, W, 0, (hb + 0.3) / 2, 0, PAINT), B(f1 - r1 + 0.3, hr - hb, W - 0.16, (f1 + r1) / 2, (hr + hb) / 2, 0, GLS));
    p.push(B(f1 - r1, 0.07, W - 0.12, (f1 + r1) / 2, hr + 0.03, 0, PAINT), B(L * 0.82, 0.55, W + 0.04, 0, 0.3, 0, BLK));
    if (t.cab) p.push(B(0.9, 0.3, 0.3, (f1 + r1) / 2, hr + 0.22, 0, "#f6f3e8"));
    return p;
  }
  var CTYPES = [
    { id: "sedan", L: 4.65, W: 1.84, hb: 0.95, hr: 1.42, g: [0.17, -0.02, -0.27, -0.42], wb: 2.75, w: 9 },
    { id: "hatch", L: 4.05, W: 1.78, hb: 0.92, hr: 1.45, g: [0.2, 0.0, -0.4, -0.47], wb: 2.5, w: 5 },
    { id: "suv", L: 4.85, W: 1.92, hb: 1.1, hr: 1.76, g: [0.2, 0.04, -0.42, -0.46], wb: 2.85, wr: 0.38, w: 6 },
    { id: "cab", L: 4.65, W: 1.84, hb: 0.95, hr: 1.42, g: [0.17, -0.02, -0.27, -0.42], wb: 2.75, cab: true, w: 4 },
    { id: "van", L: 5.3, W: 2.0, w: 2 },
    { id: "bus", L: 12, W: 2.55, w: 1.2 },
  ];
  var CAR_COLS = [["#f2f2f0", 5], ["#1d1f23", 5], ["#b9bdc2", 4], ["#6e737a", 4], ["#1f3556", 2], ["#9e1b22", 2], ["#2e4a3a", 1], ["#c8b79a", 1], ["#6a8fb3", 1], ["#4a2f2a", 1]];
  function carColour(t) {
    if (t.id === "cab") return "#f3c316";
    if (t.id === "bus") return "#efece4";
    if (t.id === "van") return rr() < 0.6 ? "#f4f4f2" : pick(["#c9ccd0", "#20365a"]);
    var tot = 0; CAR_COLS.forEach(function (c) { tot += c[1]; });
    var r = rr() * tot;
    for (var i = 0; i < CAR_COLS.length; i++) { r -= CAR_COLS[i][1]; if (r <= 0) return CAR_COLS[i][0]; }
    return CAR_COLS[0][0];
  }
  function paintMaterial() {
    var m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.35 });
    m.onBeforeCompile = function (sh) {
      sh.vertexShader = sh.vertexShader.replace("#include <color_vertex>", [
        "#ifdef USE_COLOR", " vColor = color;",
        "#ifdef USE_INSTANCING_COLOR", " if (color.r + color.g + color.b > 2.97) vColor = instanceColor;", "#endif",
        "#endif",
      ].join("\n"));
    };
    m.customProgramCacheKey = function () { return "lifepaint"; };
    return m;
  }
  function tramParts() {
    var p = [], L = 28, W = 2.65, WH = "#eceff0", TL = "#12807a";
    p.push(B(L, 0.65, W, 0, 0.68, 0, TL), B(L, 2.3, W, 0, 2.15, 0, WH), B(L - 0.4, 0.14, W - 0.3, 0, 3.37, 0, "#cfd3d7"));
    [-1, 1].forEach(function (s) {
      var nose = prism([[0, 0.35], [1.2, 0.35], [1.25, 1.1], [0.75, 3.2], [0, 3.3]], W, WH);
      K.xf([nose], new T.Matrix4().makeRotationY(s > 0 ? 0 : PI).premultiply(new T.Matrix4().makeTranslation(s * L / 2, 0, 0)));
      p.push(nose);
      p.push(B(0.1, 1.45, W - 0.5, s * (L / 2 + 0.95), 2.2, 0, GLS));
      p.push(B(0.12, 0.3, W - 0.8, s * (L / 2 + 0.85), 3.05, 0, "#ffb54a"));
    });
    [-L / 6, L / 6].forEach(function (x) { p.push(B(0.6, 2.9, W - 0.1, x, 1.85, 0, "#2a2d31")); });
    for (var k = -1; k <= 1; k++) p.push(B(3.4, 0.5, 1.6, k * L / 3, 3.6, 0, "#bfc3c7"));
    // pantograph on the middle module, up to the contact wire
    var px = 0, py = 3.85;
    p.push(B(1.6, 0.18, 1.2, px, py, 0, "#3b4148"));
    p.push(rod([px - 0.7, py, 0], [px + 0.2, 5.0, 0], 0.04, "#3b4148"), rod([px + 0.2, 5.0, 0], [px - 0.3, 5.92, 0], 0.04, "#3b4148"), B(0.2, 0.06, 1.6, px - 0.3, 5.95, 0, "#3b4148"));
    return p;
  }
  function tramWindows() {
    var p = [], L = 28, W = 2.65;
    for (var k = -1; k <= 1; k++) p.push(B(L / 3 - 1.2, 1.15, W + 0.03, k * L / 3, 2.15, 0, "#ffe3b0"));
    return p;
  }
  function trainParts(nCars, Lc, gap) {
    var body = [], win = [], W = 2.9, SL = "#cfd3d8", TL = "#1a8a86", tot = nCars * Lc + (nCars - 1) * gap;
    for (var i = 0; i < nCars; i++) {
      var cx = -tot / 2 + Lc / 2 + i * (Lc + gap), end = i === 0 ? -1 : i === nCars - 1 ? 1 : 0, Lb = end ? Lc - 2 : Lc, bx = cx - end * 1;
      body.push(B(Lb, 3.1, W, bx, 2.0, 0, SL), B(Lb + 0.02, 0.24, W + 0.02, bx, 1.15, 0, TL), B(Lb, 0.5, W - 0.2, bx, 0.7, 0, "#3a3f45"));
      var rf = new T.CylinderGeometry(W / 2, W / 2, Lb, 14, 1, false, 0, PI); rf.rotateZ(PI / 2); rf.rotateX(PI / 2); rf.scale(1, 0.22, 1);
      body.push(K.P(rf, "#b9bec4", K.mat(bx, 3.55, 0)));
      win.push(B(Lb - 1.6, 0.95, W + 0.03, bx, 2.1, 0, "#ffe3b0"));
      for (var d = -1; d <= 1; d += 2) body.push(B(1.3, 2.3, W + 0.04, bx + d * Lb * 0.28, 1.95, 0, "#8d9298"));
      if (end) {
        var nose = prism([[0, 0.45], [2.0, 0.45], [2.1, 1.4], [1.0, 3.4], [0, 3.55]], W, SL);
        K.xf([nose], new T.Matrix4().makeRotationY(end > 0 ? 0 : PI).premultiply(new T.Matrix4().makeTranslation(bx + end * Lb / 2, 0, 0)));
        body.push(nose);
        body.push(B(0.1, 1.0, W - 0.6, cx + end * (Lc / 2 - 0.45), 2.55, 0, GLS));
      }
      if (i < nCars - 1) body.push(B(gap + 0.2, 2.6, W - 0.5, cx + Lc / 2 + gap / 2, 1.95, 0, "#2a2d31"));
    }
    return { body: body, win: win, len: tot };
  }

  /* ---------------- vehicles: spawn, simulate, draw ---------------- */
  var veh = [], arcs = [], vMeshes = [], vTypes = [], vSpr = null, pools = null, blobs = null;
  var TIER_FRAC = { low: 0.4, med: 0.66, high: 1 };
  var stopXs = [-300, -100, 100, 300];
  function spawnVehicles() {
    var spacing = 46, wsum = 0;
    CTYPES.forEach(function (t) { wsum += t.w; });
    function typeFor(L) {
      var r = rr() * wsum;
      for (var i = 0; i < CTYPES.length; i++) { r -= CTYPES[i].w; if (r <= 0) break; }
      var t = CTYPES[Math.min(i, CTYPES.length - 1)];
      if (t.id === "bus" && !(L.ax === 0 && L.outer && L.road.w >= 14)) t = CTYPES[0];
      return t;
    }
    lanes.forEach(function (L) {
      var w = L.ax === 0 ? clamp(1.15 - Math.abs(L.c) / 470, 0.2, 1) : clamp(1.15 - Math.abs(L.c) / 520, 0.28, 1) * (L.a >= 252 || L.b >= 252 && !L.bridge ? 0.6 : 1);
      var n = Math.round(L.len / spacing * w);
      for (var k = 0; k < n; k++) {
        var t = typeFor(L);
        var v = { t: t, half: t.L / 2, W: t.W, lane: L, p: (k + 0.5 + (rr() - 0.5) * 0.5) * L.len / n, v: 0, acc: 1.6 + rr() * 0.9, v0k: 0.86 + rr() * 0.22, rank: rr(), arc: null, tj: null, ji: 0, brake: 0, col: carColour(t) };
        v.v = L.v0 * v.v0k * 0.6;
        if (t.id === "bus") { v.noTurn = true; v.dwellT = 8; }
        veh.push(v);
      }
    });
    // trams on the inner lanes of the main avenue
    var main = AVS.filter(function (a) { return a.main; })[0];
    if (main) [main.wl[0], main.el[0]].forEach(function (L) {
      for (var k = 0; k < 2; k++) {
        veh.push({ t: { id: "tram", L: 30, W: 2.65 }, half: 15, W: 2.65, lane: L, p: (k + 0.3) * L.len / 2, v: 6, acc: 0.9, v0k: 0.95, rank: k === 0 ? 0 : 0.5, arc: null, tj: null, ji: 0, brake: 0, noTurn: true, dwellT: 14, tram: true, col: "#ffffff" });
      }
    });
    // instance slots per type, ordered by rank so a lower tier draws the first part of each list
    var groups = {};
    veh.forEach(function (v) { (groups[v.t.id] = groups[v.t.id] || []).push(v); });
    var pm = paintMaterial(); (ctx.reflective = ctx.reflective || []).push(pm);
    var winM = new T.MeshBasicMaterial({ vertexColors: true }); ctx.glow.push({ m: winM, day: 0.07, night: 0.95 });
    Object.keys(groups).forEach(function (id) {
      var list = groups[id].sort(function (a, b) { return a.rank - b.rank; });
      var t = list[0].t, geo;
      if (id === "van") geo = K.merge(vanParts()); else if (id === "bus") geo = K.merge(busParts()); else if (id === "tram") geo = K.merge(tramParts()); else geo = K.merge(carParts(t));
      var im = new T.InstancedMesh(geo, id === "tram" ? ctx.MAT.vcG : pm, list.length);
      im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true;
      im.instanceMatrix.setUsage(T.DynamicDrawUsage);
      var wm = null;
      if (id === "tram") { wm = new T.InstancedMesh(K.merge(tramWindows()), winM, list.length); wm.frustumCulled = false; wm.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(wm); }
      var lo = null;
      if (id !== "tram") {
        lo = new T.InstancedMesh(K.merge(lowParts(t)), pm, list.length);
        lo.frustumCulled = false; lo.castShadow = false; lo.receiveShadow = true; lo.instanceMatrix.setUsage(T.DynamicDrawUsage);
        scene.add(lo);
      }
      var grp = { im: im, wm: wm, lo: lo, list: list, n: 0, nl: 0 };
      list.forEach(function (v, i) { v.g = grp; v.cl = lin(v.col); im.setColorAt(i, v.cl); if (lo) lo.setColorAt(i, v.cl); });
      [im, lo].forEach(function (o) { if (o) { o.instanceColor.setUsage(T.DynamicDrawUsage); o.count = 0; } });
      if (wm) wm.count = 0;
      scene.add(im);
      vMeshes.push(grp);
    });
    // glow sprites, light pools and contact shadows
    vSpr = new Sprites(veh.length * 4 + 64);
    var pg = new T.PlaneGeometry(1, 1); pg.rotateX(-PI / 2);
    var pt = K.ctex(128, 64, function (g, w, h) {
      var img = g.createImageData(w, h);
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var u = x / (w - 1), v2 = (y / (h - 1) - 0.5) * 2, spread = 0.35 + u * 0.65;
        var a = Math.max(0, 1 - Math.abs(v2) / spread) * Math.pow(1 - u, 1.4) * Math.min(1, u * 8);
        var i = (y * w + x) * 4; img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(255 * a * a); img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    });
    pools = new T.InstancedMesh(pg, new T.MeshBasicMaterial({ map: pt, color: 0x000000, transparent: true, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), veh.length);
    pools.frustumCulled = false; pools.renderOrder = 2; pools.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(pools);
    var bt = K.ctex(64, 64, function (g, w, h) {
      var rg = g.createRadialGradient(32, 32, 4, 32, 32, 32); rg.addColorStop(0, "rgba(0,0,0,0.85)"); rg.addColorStop(0.55, "rgba(0,0,0,0.45)"); rg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = rg; g.fillRect(0, 0, w, h);
    });
    blobs = new T.InstancedMesh(pg, new T.MeshBasicMaterial({ map: bt, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), veh.length + 1600);
    blobs.frustumCulled = false; blobs.renderOrder = 1; blobs.instanceMatrix.setUsage(T.DynamicDrawUsage); blobs.count = 0;
    scene.add(blobs);
    applyVehicleTier();
  }
  var vActive = [];
  function applyVehicleTier() {
    var f = TIER_FRAC[ctx.tierKey] || 0.4;
    lanes.forEach(function (L) { L.cars = []; L.inc = 0; });
    arcs = [];
    vActive = [];
    veh.forEach(function (v) {
      // trams always run; everything else follows the tier
      v.on = v.tram ? (f > 0.5 || v.rank < 0.5) : v.rank < f;
      if (!v.on) return;
      if (v.arc) { v.p = v.arc.turn.endP; v.lane = v.arc.turn.lane; v.arc = null; }
      v.lane.cars.push(v); vActive.push(v); enterLane(v, v.lane, v.p);
    });
  }
  function enterLane(v, L, p) {
    v.lane = L; v.p = p; v.tj = null;
    var J = L.junc, f = p + v.half;
    v.ji = 0; while (v.ji < J.length && J[v.ji].stopP < f - 0.8) v.ji++;
    decideTurn(v);
    if (v.dwellT) {
      v.stops = [];
      if (L.ax === 0 && (v.tram ? L.inner && L.road.main : L.outer && Math.abs(L.road.z) < 200)) stopXs.forEach(function (x) { var sp = pOf(L, x); if (sp > p + 1) v.stops.push(sp); });
      v.stops.sort(function (a, b) { return a - b; }); v.si = 0; v.dwell = 0;
    }
  }
  function decideTurn(v) {
    var J = v.lane.junc[v.ji];
    if (!J || !J.turn || v.noTurn || v.tj) return;
    if (J.forced || rr() < J.prob) v.tj = J;
  }
  function idm(v, gap, vl, v0) {
    var a = v.acc, s0 = 2, ss = s0 + Math.max(0, v.v * 1.15 + v.v * (v.v - vl) / (2 * Math.sqrt(a * 3.2))), g = Math.max(gap, 0.05);
    return a * (1 - Math.pow(v.v / v0, 4) - (ss / g) * (ss / g));
  }
  function laneClearAt(L, p, v) {
    if (L.inc > 0) return false;
    for (var i = 0; i < L.cars.length; i++) {
      var q = L.cars[i], d = q.p - p;
      if (d > -(q.half + v.half + 12) && d < q.half + v.half + 3) return false;
    }
    return true;
  }
  var moved = [];
  function stepCar(v, lead, dt) {
    var L = v.lane, J = L.junc, f = v.p + v.half, v0 = L.v0 * v.v0k;
    while (v.ji < J.length && J[v.ji].stopP < f - 0.8) { v.ji++; decideTurn(v); }
    var acc = v.acc * (1 - Math.pow(v.v / v0, 4));
    function obst(gap, vl, vv) { var a = idm(v, gap, vl, vv || v0); if (a < acc) acc = a; }
    if (lead) obst(lead.p - lead.half - f, lead.v);
    var nj = J[v.ji];
    if (nj) {
      var d = nj.stopP - f;
      if (d < 70) {
        var ph = phaseAt(nj.ix, nj.iz), st = nj.group === 0 ? aveState(ph) : stState(ph);
        if (st === 2 || (st === 1 && d > Math.max(2.5, v.v * v.v / 7))) obst(d - 0.4, 0);
      }
    }
    var turning = false;
    if (v.tj) {
      var tr = v.tj.turn, dts = tr.startP - v.p;
      v0 = Math.min(v0, Math.sqrt(25 + 3.6 * Math.max(0, dts)));
      acc = Math.min(acc, v.acc * (1 - Math.pow(v.v / v0, 4)));
      var clear = dts > 22 || laneClearAt(tr.lane, tr.endP, v);
      if (!clear) obst(dts + 1.7, 0);
      else if (dts <= 0) turning = true;
    }
    if (v.stops && v.si < v.stops.length) {
      var ds = v.stops[v.si] - v.p;
      if (v.dwell > 0) { v.dwell -= dt; v.v = 0; acc = 0; if (v.dwell <= 0) v.si++; }
      else if (ds < 60) { obst(ds + 1.8, 0); if (ds < 0.9 && v.v < 0.5) v.dwell = v.dwellT; }
    }
    if (L.next && L.len - v.p < 30) {
      var nx = L.next, last = nx.cars[nx.cars.length - 1];
      if (last && last.p - last.half < v.half + 6) obst(L.len - f, 0);
    }
    acc = Math.max(acc, -9);
    v.v = Math.max(0, v.v + acc * dt);
    v.p += v.v * dt;
    var bk = acc < -1 ? Math.min(1, -acc / 3) : v.v < 0.4 ? 1 : 0;
    v.brake += (bk - v.brake) * Math.min(1, dt * 10);
    if (turning) { moved.push([v, "arc"]); return; }
    if (v.p >= L.len) moved.push([v, "next"]);
  }
  function stepArc(v, dt) {
    var tr = v.arc.turn;
    v.v = clamp(v.v + 1.5 * dt, 2.5, 6.5);
    v.arc.th += v.v * dt / R_TURN;
    v.brake += (0 - v.brake) * Math.min(1, dt * 6);
    if (v.arc.th >= PI / 2) {
      var extra = (v.arc.th - PI / 2) * R_TURN;
      tr.lane.inc--; v.arc = null;
      tr.lane.cars.push(v); enterLane(v, tr.lane, tr.endP + extra);
      return true;
    }
    return false;
  }
  function simVehicles(dt) {
    lanes.forEach(function (L) { if (L.cars.length > 1) L.cars.sort(function (a, b) { return b.p - a.p; }); });
    moved.length = 0;
    lanes.forEach(function (L) { var cs = L.cars; for (var i = 0; i < cs.length; i++) stepCar(cs[i], i ? cs[i - 1] : null, dt); });
    moved.forEach(function (mv) {
      var v = mv[0], L = v.lane, i = L.cars.indexOf(v);
      if (i > -1) L.cars.splice(i, 1);
      if (mv[1] === "arc") { v.arc = { turn: v.tj.turn, th: Math.max(0, (v.p - v.tj.turn.startP) / R_TURN) }; v.tj.turn.lane.inc++; v.tj = null; arcs.push(v); }
      else if (L.next) { var p2 = v.p - L.len; L.next.cars.push(v); enterLane(v, L.next, p2); }
      else { var R0 = pick(lanes.filter(function (q) { return q.ax === 0; })); R0.cars.push(v); enterLane(v, R0, 0); }
    });
    if (arcs.length) arcs = arcs.filter(function (v) { return !stepArc(v, dt); });
  }
  var VL = { sedan: 0.72, hatch: 0.7, suv: 0.84, cab: 0.72, van: 0.8, bus: 0.86, tram: 1.05 };
  function drawVehicles(night, day) {
    vSpr.begin();
    var np = 0, nb = 0, poolsOn = night > 0.04, Ld = lodNow(), near2 = Ld[0] * Ld[0], far2 = Ld[2] * Ld[2];
    vMeshes.forEach(function (g) { g.n = 0; g.nl = 0; });
    for (var i = 0; i < vActive.length; i++) {
      var v = vActive[i], x, z, y = 0.06, yaw, pitch = 0;
      if (v.arc) {
        var tr = v.arc.turn, c = Math.cos(v.arc.th), s = Math.sin(v.arc.th);
        x = tr.cx - tr.dOut[0] * R_TURN * c + tr.dIn[0] * R_TURN * s;
        z = tr.cz - tr.dOut[1] * R_TURN * c + tr.dIn[1] * R_TURN * s;
        var hx = tr.dIn[0] * c + tr.dOut[0] * s, hz = tr.dIn[1] * c + tr.dOut[1] * s;
        yaw = Math.atan2(-hz, hx);
      } else {
        var L = v.lane, xz = laneXZ(L, v.p); x = xz[0]; z = xz[1]; yaw = laneYaw(L);
        if (L.bridge) { y = deckY(z); pitch = Math.atan((deckY(z + 0.5) - deckY(z - 0.5)) * L.dir); }
      }
      var dx = x - camP.x, dy = y - camP.y, dz = z - camP.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > far2 || !seen(x, y + 1, z, v.half + 8)) continue;
      _e.set(0, yaw, pitch); _q.setFromEuler(_e); _p.set(x, y, z);
      _m.compose(_p, _q, _s);
      var g = v.g;
      if (g.lo && d2 > near2) { g.lo.setMatrixAt(g.nl, _m); g.lo.setColorAt(g.nl, v.cl); g.nl++; }
      else { g.im.setMatrixAt(g.n, _m); g.im.setColorAt(g.n, v.cl); if (g.wm) g.wm.setMatrixAt(g.n, _m); g.n++; }
      var fx = Math.cos(yaw), fz = -Math.sin(yaw), rx = Math.sin(yaw), rz = Math.cos(yaw);
      var hl = VL[v.t.id] || 0.72, hw = v.W / 2 - 0.32, fy = y + hl + Math.sin(pitch) * v.half, by = y + hl + 0.05 - Math.sin(pitch) * v.half;
      var hk = 0.22 + 3.4 * night, tk = 0.28 + 1.4 * night + 3.2 * v.brake;
      for (var sd = -1; sd <= 1; sd += 2) {
        vSpr.put(x + fx * (v.half + 0.08) + rx * hw * sd, fy, z + fz * (v.half + 0.08) + rz * hw * sd, hk, hk * 0.92, hk * 0.78, fx, 0, fz, 0.55);
        vSpr.put(x - fx * (v.half + 0.08) + rx * (hw + 0.02) * sd, by, z - fz * (v.half + 0.08) + rz * (hw + 0.02) * sd, tk, tk * 0.05, tk * 0.03, -fx, 0, -fz, 0.42);
      }
      if (poolsOn && d2 < 160000) { _p.set(x + fx * (v.half + 6.5), y + 0.05, z + fz * (v.half + 6.5)); _m.compose(_p, _q, _p2.set(12, 1, 6.5)); pools.setMatrixAt(np++, _m); }
      if (d2 < 62500) { _p.set(x, y + 0.035, z); _m.compose(_p, _q, _p2.set(v.half * 2.25, 1, v.W * 1.4)); blobs.setMatrixAt(nb++, _m); }
    }
    pools.count = np; pools.visible = poolsOn;
    pools.material.color.setRGB(1, 0.86, 0.66).multiplyScalar(night * (ctx.tier && ctx.tier.post ? 0.5 : 0.32) * (1 + U.wet.value * 0.8));
    if (np) pools.instanceMatrix.needsUpdate = true;
    vMeshes.forEach(function (g) {
      g.im.count = g.n; if (g.wm) g.wm.count = g.n; if (g.lo) g.lo.count = g.nl;
      if (g.n) { g.im.instanceMatrix.needsUpdate = true; g.im.instanceColor.needsUpdate = true; if (g.wm) g.wm.instanceMatrix.needsUpdate = true; }
      if (g.nl) { g.lo.instanceMatrix.needsUpdate = true; g.lo.instanceColor.needsUpdate = true; }
    });
    return nb;
  }
  var _p2 = new T.Vector3();

  /* ---------------- the tram's overhead line ---------------- */
  function catenary() {
    var main = AVS.filter(function (a) { return a.main; })[0]; if (!main) return;
    var p = [], z = main.z, D = "#3b4148";
    for (var x = -XR + 20; x < XR; x += 40) {
      if (plan.ST.some(function (s) { return Math.abs(x - s.x) < 14; })) continue;
      p.push(C(0.12, 0.15, 6.7, x, 3.35, z, D, 8), B(0.1, 0.1, 5.0, x, 6.35, z, D));
      [-2, 2].forEach(function (o) { p.push(B(0.06, 0.3, 0.06, x, 6.18, z + o, D)); });
    }
    [-2, 2].forEach(function (o) { for (var x0 = -XR; x0 < XR; x0 += 95) p.push(B(95, 0.025, 0.025, x0 + 47.5, 6.0, z + o, "#2a2d31")); });
    scene.add(K.mesh(p, ctx.MAT.vcM, false, false));
  }

  /* ---------------- trains on the Harbour Line ---------------- */
  var trains = [];
  function buildTrains() {
    var R = plan.rail; if (!R) return;
    var tp = trainParts(4, 20.5, 0.8), winM = new T.MeshBasicMaterial({ vertexColors: true });
    ctx.glow.push({ m: winM, day: 0.08, night: 0.95 });
    var bg = K.merge(tp.body), wg = K.merge(tp.win);
    [[1, -420], [-1, 640]].forEach(function (cfg) {
      var g = new T.Group();
      var b = new T.Mesh(bg, ctx.MAT.vcG); b.receiveShadow = true; g.add(b);
      g.add(new T.Mesh(wg, winM));
      g.rotation.y = cfg[0] > 0 ? 0 : PI;
      scene.add(g);
      trains.push({ g: g, dir: cfg[0], x: cfg[1], v: 14, z: cfg[0] > 0 ? R.tracks[1] : R.tracks[0], y: R.y, half: tp.len / 2, served: false, dwell: 0, stopX: (R.station[0] + R.station[1]) / 2 });
    });
  }
  function simTrains(dt) {
    trains.forEach(function (t) {
      if (t.dwell > 0) { t.dwell -= dt; if (t.dwell <= 0) t.served = true; t.v = 0; }
      else {
        var vmax = 17;
        if (!t.served) { var d = (t.stopX - t.x) * t.dir; if (d > 0) vmax = Math.min(vmax, Math.sqrt(2 * 0.85 * d) + 0.2); if (d <= 0.25) { t.dwell = 24; t.v = 0; } }
        t.v = t.dwell > 0 ? 0 : Math.min(vmax, t.v + 0.7 * dt);
        t.x += t.dir * t.v * dt;
        if (t.x * t.dir > 1150) { t.x = -t.dir * 1150; t.served = false; }
      }
      t.g.position.set(t.x, t.y, t.z);
    });
  }
  function drawTrainLights(night) {
    trains.forEach(function (t) {
      var hk = 0.3 + 3.2 * night, tk = 0.3 + 1.6 * night;
      for (var sd = -1; sd <= 1; sd += 2) {
        vSpr.put(t.x + t.dir * (t.half + 0.1), t.y + 1.0, t.z + sd * 0.95, hk, hk * 0.93, hk * 0.8, t.dir, 0, 0, 0.6);
        vSpr.put(t.x - t.dir * (t.half + 0.1), t.y + 1.0, t.z + sd * 0.95, tk, tk * 0.05, tk * 0.03, -t.dir, 0, 0, 0.45);
      }
    });
  }

  /* ---------------- people: one shader for walkers and riders ---------------- */
  var TOPC = "#ffffff", LOWC = "#ff00ff", SKINC = "#00ffff", HAIRC = "#ffff00", SHOE = "#1a1a1a";
  function limb(part, f, py, px) { part.limb = [f, py, px || 0]; return part; }
  function personParts(kind) {
    var p = [];
    [-1, 1].forEach(function (s) {
      p.push(limb(B(0.15, 0.84, 0.15, 0, 0.42, s * 0.1, kind === 1 ? SKINC : LOWC), 0.5 * s, 0.86));
      p.push(limb(B(0.26, 0.07, 0.14, 0.05, 0.035, s * 0.1, SHOE), 0.5 * s, 0.86));
      p.push(limb(B(0.1, 0.55, 0.1, 0, 1.14, s * 0.27, TOPC), -0.55 * s, 1.42));
      p.push(limb(B(0.09, 0.11, 0.09, 0, 0.84, s * 0.27, SKINC), -0.55 * s, 1.42));
    });
    if (kind === 1) p.push(C(0.2, 0.28, 0.46, 0, 0.8, 0, LOWC, 10));
    p.push(K.P(new T.CylinderGeometry(0.21, 0.17, 0.58, 10), TOPC, K.mat(0, 1.15, 0, 0, 0, 0, 0.62, 1, 1)));
    p.push(C(0.05, 0.055, 0.1, 0, 1.49, 0, SKINC, 6));
    p.push(K.Sp(0.115, 0, 1.63, 0, SKINC, 1, 1.12, 1, 7));
    p.push(K.Sp(0.122, -0.02, 1.68, 0, HAIRC, 1.02, 0.8, 1.02, 7));
    if (kind === 1) p.push(B(0.08, 0.3, 0.22, -0.1, 1.52, 0, HAIRC));
    if (kind === 0) p.push(B(0.06, 0.3, 0.06, 0.02, 0.98, 0.33, "#2b2118"), B(0.32, 0.24, 0.08, 0.02, 0.72, 0.33, "#3a2c20"));
    return p;
  }
  function riderParts() {
    var p = [], FR = "#30343a";
    // the bicycle
    [0.55, -0.55].forEach(function (x) {
      var tg = new T.TorusGeometry(0.34, 0.035, 4, 12); p.push(K.P(tg, "#141414", K.mat(x, 0.34, 0)));
    });
    p.push(rod([-0.55, 0.34, 0], [0, 0.3, 0], 0.025, FR), rod([0, 0.3, 0], [-0.2, 0.95, 0], 0.03, FR), rod([-0.55, 0.34, 0], [-0.2, 0.95, 0], 0.025, FR));
    p.push(rod([0, 0.3, 0], [0.42, 0.92, 0], 0.03, FR), rod([-0.2, 0.92, 0], [0.42, 0.92, 0], 0.028, FR), rod([0.55, 0.34, 0], [0.44, 1.05, 0], 0.025, FR));
    p.push(B(0.26, 0.06, 0.12, -0.22, 0.99, 0, "#111"), B(0.05, 0.05, 0.56, 0.45, 1.08, 0, "#222"));
    // the rider, leaning forward
    [-1, 1].forEach(function (s) {
      p.push(limb(rod([-0.16, 1.0, s * 0.1], [0.04, 0.34, s * 0.1], 0.075, LOWC, 6), 0.6 * s, 1.0, -0.16));
      p.push(limb(B(0.24, 0.07, 0.12, 0.06, 0.3, s * 0.1, SHOE), 0.6 * s, 1.0, -0.16));
      p.push(rod([0.14, 1.5, s * 0.2], [0.44, 1.1, s * 0.26], 0.05, TOPC, 6));
    });
    p.push(K.P(new T.CylinderGeometry(0.2, 0.16, 0.58, 10), TOPC, K.mat(-0.03, 1.26, 0, 0, 0, -0.5, 0.62, 1, 1)));
    p.push(K.Sp(0.115, 0.24, 1.66, 0, SKINC, 1, 1.12, 1, 7), K.Sp(0.125, 0.22, 1.71, 0, HAIRC, 1.05, 0.75, 1.05, 7));
    return p;
  }
  function peopleMaterial() {
    var m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
    m.onBeforeCompile = function (sh) {
      sh.uniforms.u_time = U.time;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float u_time; attribute vec3 aLimb; attribute vec4 aWalk; attribute vec3 aLow; attribute vec3 aSkin; attribute vec3 aHair;")
        .replace("#include <begin_vertex>", [
          "#include <begin_vertex>",
          "float swg = sin(u_time * aWalk.z + aWalk.x);",
          "if (abs(aLimb.x) > 0.01) {",
          "  float ang = aLimb.x * swg * aWalk.y; float cs = cos(ang), sn = sin(ang);",
          "  vec2 d = transformed.xy - vec2(aLimb.z, aLimb.y);",
          "  transformed.xy = vec2(aLimb.z, aLimb.y) + vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs);",
          "}",
          "transformed.y += abs(swg) * 0.03 * aWalk.y * aWalk.w;",
        ].join("\n"))
        .replace("#include <color_vertex>", [
          "#ifdef USE_COLOR",
          " vColor = color;",
          "#ifdef USE_INSTANCING_COLOR",
          " if (color.r > 0.99 && color.g > 0.99 && color.b > 0.99) vColor = instanceColor;",
          " else if (color.r > 0.99 && color.g < 0.01 && color.b > 0.99) vColor = aLow;",
          " else if (color.r < 0.01 && color.g > 0.99 && color.b > 0.99) vColor = aSkin;",
          " else if (color.r > 0.99 && color.g > 0.99 && color.b < 0.01) vColor = aHair;",
          "#endif",
          "#endif",
        ].join("\n"));
    };
    m.customProgramCacheKey = function () { return "lifepeople"; };
    return m;
  }
  var SKINS = ["#f1c9a5", "#e0ac83", "#c68b62", "#a86f48", "#8a5536", "#5e3a24", "#f5d6bd"];
  var HAIRS = ["#1c1610", "#2e2118", "#4a3322", "#6b4a2b", "#a8834f", "#d9c08a", "#8d8d8d", "#121212"];
  var TOPS = ["#20242c", "#2b3a55", "#3c3f45", "#f2efe8", "#7f1d24", "#c7a46a", "#4a6b8a", "#6d7a5a", "#e7d9c4", "#1d4d4a", "#b85c38", "#5b4a7a", "#d4d7db"];
  var LOWS = ["#1d2128", "#2a2f38", "#3b3f46", "#273a5c", "#5a4a3a", "#7a6a56", "#15171b", "#4e5866"];
  // Instanced people packed each frame: only the visible ones are written, near ones to the detailed mesh and
  // far ones to a few boxes. Each person carries its own colours and walk phase (see paint()).
  function crowdPart(parts, n) {
    var g = mergeX(parts, { name: "aLimb", key: "limb", size: 3, def: [0, 0, 0] });
    var aw = new Float32Array(n * 4), al = new Float32Array(n * 3), as = new Float32Array(n * 3), ah = new Float32Array(n * 3);
    var A = [new T.InstancedBufferAttribute(aw, 4), new T.InstancedBufferAttribute(al, 3), new T.InstancedBufferAttribute(as, 3), new T.InstancedBufferAttribute(ah, 3)];
    A.forEach(function (a) { a.setUsage(T.DynamicDrawUsage); });
    g.setAttribute("aWalk", A[0]); g.setAttribute("aLow", A[1]); g.setAttribute("aSkin", A[2]); g.setAttribute("aHair", A[3]);
    var im = new T.InstancedMesh(g, PM, n);
    for (var j = 0; j < n; j++) im.setColorAt(j, _c.setRGB(1, 1, 1));
    im.instanceColor.setUsage(T.DynamicDrawUsage);
    im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.count = 0;
    im.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(im);
    return { im: im, aw: aw, al: al, as: as, ah: ah, A: A, n: 0, tri: (g.index ? g.index.count : g.attributes.position.count) / 3 };
  }
  function Crowd(parts, n, loParts) { this.hi = crowdPart(parts, n); this.lo = loParts ? crowdPart(loParts, n) : null; }
  Crowd.prototype.begin = function () { this.hi.n = 0; if (this.lo) this.lo.n = 0; };
  Crowd.prototype.put = function (q, far, m) {
    var S = far && this.lo ? this.lo : this.hi, i = S.n++;
    S.im.setMatrixAt(i, m); S.im.setColorAt(i, q.cT);
    S.aw[i * 4] = q.ph; S.aw[i * 4 + 1] = q.amp; S.aw[i * 4 + 2] = q.fr; S.aw[i * 4 + 3] = q.bob;
    S.al[i * 3] = q.cL.r; S.al[i * 3 + 1] = q.cL.g; S.al[i * 3 + 2] = q.cL.b;
    S.as[i * 3] = q.cS.r; S.as[i * 3 + 1] = q.cS.g; S.as[i * 3 + 2] = q.cS.b;
    S.ah[i * 3] = q.cH.r; S.ah[i * 3 + 1] = q.cH.g; S.ah[i * 3 + 2] = q.cH.b;
  };
  Crowd.prototype.end = function () {
    [this.hi, this.lo].forEach(function (S) {
      if (!S) return;
      S.im.count = S.n;
      if (S.n) { S.im.instanceMatrix.needsUpdate = true; S.im.instanceColor.needsUpdate = true; S.A.forEach(function (a) { a.needsUpdate = true; }); }
    });
  };
  Crowd.prototype.meshes = function () { return this.lo ? [this.hi.im, this.lo.im] : [this.hi.im]; };
  function paint(q, bob) {
    q.cT = lin(pick(TOPS)); q.cL = lin(pick(LOWS)); q.cS = lin(pick(SKINS)); q.cH = lin(pick(HAIRS));
    q.ph = rr() * 6.28; q.bob = bob; if (q.amp == null) q.amp = 0; if (!q.fr) q.fr = 7;
  }
  // far walkers: a few boxes in the same marker colours, no limbs
  function personLo(kind) {
    var p = [B(0.3, 0.84, 0.2, 0, 0.42, 0, kind === 1 ? SKINC : LOWC), B(0.36, 0.62, 0.24, 0, 1.15, 0, TOPC), B(0.2, 0.24, 0.2, 0, 1.6, 0, SKINC), B(0.22, 0.08, 0.22, 0, 1.75, 0, HAIRC)];
    if (kind === 1) p.push(B(0.38, 0.42, 0.28, 0, 0.8, 0, LOWC));
    return p;
  }
  // view frustum and LOD distances, refreshed once a frame
  var FR = new T.Frustum(), _pm = new T.Matrix4(), _vm = new T.Matrix4(), _sph = new T.Sphere(), camP = new T.Vector3();
  var LOD = { low: [90, 70, 600], med: [130, 95, 800], high: [170, 125, 950] };
  function lodNow() { return LOD[ctx.tierKey] || LOD.low; }
  function seen(x, y, z, r) { _sph.center.set(x, y, z); _sph.radius = r; return FR.intersectsSphere(_sph); }
  var PM = null;

  /* ---------------- cyclists on the avenues ---------------- */
  var bikes = [], bikeLanes = [], riders = null;
  function buildBikes() {
    AVS.forEach(function (A) {
      if (A.w < 14 || Math.abs(A.z) > 300) return;
      var off = A.w / 2 - 1.0;
      var w = { c: A.z - off, dir: -1, a: XR, b: -XR, len: 2 * XR, road: A, list: [] }, e = { c: A.z + off, dir: 1, a: -XR, b: XR, len: 2 * XR, road: A, list: [] };
      w.next = e; e.next = w;
      [w, e].forEach(function (L) {
        L.stops = plan.ST.filter(function (S) { return Math.abs(S.x) < XR - 15; }).map(function (S) { return { stopP: (S.x - L.dir * (S.w / 2 + 4.1) - L.a) * L.dir, ix: S.x, iz: A.z }; }).sort(function (a, b) { return a.stopP - b.stopP; });
        bikeLanes.push(L);
        var n = Math.round(L.len / 70 * clamp(1.1 - Math.abs(A.z) / 330, 0.3, 1));
        for (var k = 0; k < n; k++) bikes.push({ L: L, p: (k + rr() * 0.6) * L.len / n, v: 4, v0: 4.6 + rr() * 2.2, rank: rr(), ji: 0 });
      });
    });
    bikes.sort(function (a, b) { return a.rank - b.rank; });
    if (!bikes.length) return;
    riders = new Crowd(riderParts(), bikes.length, null);
    bikes.forEach(function (b) { b.fr = 8.5; b.amp = 1; paint(b, 0); });
  }
  var bActive = [];
  function applyBikeTier() {
    var f = TIER_FRAC[ctx.tierKey] || 0.4;
    bikeLanes.forEach(function (L) { L.list = []; });
    bActive = bikes.filter(function (b) { return b.rank < f; });
    bActive.forEach(function (b) { b.L.list.push(b); b.ji = 0; });
  }
  function simBikes(dt) {
    bikeLanes.forEach(function (L) {
      var ls = L.list; if (ls.length > 1) ls.sort(function (a, b) { return b.p - a.p; });
      for (var i = 0; i < ls.length; i++) {
        var b = ls[i], lead = i ? ls[i - 1] : null, f = b.p + 0.9;
        while (b.ji < L.stops.length && L.stops[b.ji].stopP < f - 0.5) b.ji++;
        var acc = 1.2 * (1 - Math.pow(b.v / b.v0, 4));
        var gaps = [];
        if (lead) gaps.push([lead.p - 0.9 - f, lead.v]);
        var nj = L.stops[b.ji];
        if (nj && nj.stopP - f < 40) { var st = aveState(phaseAt(nj.ix, nj.iz)); if (st === 2 || (st === 1 && nj.stopP - f > 4)) gaps.push([nj.stopP - f - 0.3, 0]); }
        gaps.forEach(function (gp) {
          var ss = 1.4 + Math.max(0, b.v * 0.9 + b.v * (b.v - gp[1]) / (2 * Math.sqrt(1.2 * 2.5))), g = Math.max(gp[0], 0.05);
          var a = 1.2 * (1 - Math.pow(b.v / b.v0, 4) - (ss / g) * (ss / g)); if (a < acc) acc = a;
        });
        b.v = Math.max(0, b.v + Math.max(acc, -5) * dt); b.p += b.v * dt;
      }
      for (var k = ls.length - 1; k >= 0; k--) {
        var q = ls[k];
        if (q.p >= L.len) { ls.splice(k, 1); q.p -= L.len; q.L = L.next; q.ji = 0; L.next.list.push(q); }
      }
    });
  }
  function drawBikes(nb) {
    if (!riders) return nb;
    var far = lodNow()[1] * 1.6;
    riders.begin();
    for (var i = 0; i < bActive.length; i++) {
      var b = bActive[i], L = b.L, x = L.a + b.p * L.dir, yaw = L.dir > 0 ? 0 : PI;
      var dx = x - camP.x, dz = L.c - camP.z;
      if (dx * dx + dz * dz > far * far || !seen(x, 1, L.c, 1.6)) continue;
      _e.set(0, yaw, 0); _q.setFromEuler(_e); _p.set(x, 0.07, L.c); _m.compose(_p, _q, _s);
      b.amp = b.v > 0.3 ? 1 : 0;
      riders.put(b, false, _m);
      _p.set(x, 0.1, L.c); _m.compose(_p, _q, _p2.set(1.9, 1, 0.7)); blobs.setMatrixAt(nb++, _m);
    }
    riders.end();
    return nb;
  }

  /* ---------------- pedestrians ----------------
     Walkers go round the blocks on the sidewalks, wait at the curb for the walk phase and cross on the zebras.
     Others stroll round the fountain, stand watching the price screen, or walk the riverside promenade. */
  var peds = [], pedCrowds = [], walkBlocks = [];
  function walkable(b) { return b && !b.farBank && !b.prom && ["lot", "landmark", "tower", "square", "park"].indexOf(b.kind) > -1 && Math.abs(b.cx) < 390 && b.cz > -350 && b.cz < 120; }
  function prepBlocks() {
    walkBlocks = plan.blocks.filter(walkable);
    walkBlocks.forEach(function (b) {
      b.avN = plan.AV.filter(function (a) { return Math.abs(a.z + a.w / 2 - b.z0) < 0.6; })[0];
      b.avS = plan.AV.filter(function (a) { return Math.abs(a.z - a.w / 2 - b.z1) < 0.6; })[0];
    });
    walkBlocks.forEach(function (b) {
      b.nE = walkBlocks.filter(function (q) { return Math.abs(q.x0 - (b.x1 + 12)) < 0.6 && Math.abs(q.z0 - b.z0) < 0.6; })[0];
      b.nW = walkBlocks.filter(function (q) { return Math.abs(q.x1 - (b.x0 - 12)) < 0.6 && Math.abs(q.z0 - b.z0) < 0.6; })[0];
      b.nN = b.avN && walkBlocks.filter(function (q) { return Math.abs(q.x0 - b.x0) < 0.6 && Math.abs(q.z1 - (b.z0 - b.avN.w)) < 0.6; })[0];
      b.nS = b.avS && walkBlocks.filter(function (q) { return Math.abs(q.x0 - b.x0) < 0.6 && Math.abs(q.z0 - (b.z1 + b.avS.w)) < 0.6; })[0];
    });
  }
  function nbr(b, d) { return d[0] > 0 ? b.nE : d[0] < 0 ? b.nW : d[1] > 0 ? b.nS : b.nN; }
  function aimCorner(q) {
    var b = q.b, o = q.o;
    if (q.hx > 0) { q.tx = b.x1 - o; q.tz = q.z; } else if (q.hx < 0) { q.tx = b.x0 + o; q.tz = q.z; }
    else if (q.hz > 0) { q.tx = q.x; q.tz = b.z1 - o; } else { q.tx = q.x; q.tz = b.z0 + o; }
  }
  function decide(q) {
    var b = q.b, o = q.o, east = q.x > (b.x0 + b.x1) / 2, south = q.z > (b.z0 + b.z1) / 2;
    var outX = east ? 1 : -1, outZ = south ? 1 : -1;
    var ahead = q.hx !== 0 ? [q.hx, 0] : [0, q.hz], side = q.hx !== 0 ? [0, outZ] : [outX, 0], inward = q.hx !== 0 ? [0, -outZ] : [-outX, 0];
    var opts = [["turn", inward, 0.46]], nA = nbr(b, ahead), nS = nbr(b, side);
    if (nA) opts.push(["cross", ahead, 0.32, nA]);
    if (nS) opts.push(["cross", side, 0.22, nS]);
    var tot = 0; opts.forEach(function (op) { tot += op[2]; });
    var r = rr() * tot, ch = opts[0];
    for (var i = 0; i < opts.length; i++) { r -= opts[i][2]; if (r <= 0) { ch = opts[i]; break; } }
    q.hx = ch[1][0]; q.hz = ch[1][1];
    if (ch[0] === "turn") { aimCorner(q); return; }
    var nb = ch[3];
    q.crossing = true; q.nb = nb;
    if (q.hx !== 0) { q.tx = q.hx > 0 ? nb.x0 + o : nb.x1 - o; q.tz = q.z; } else { q.tx = q.x; q.tz = q.hz > 0 ? nb.z0 + o : nb.z1 - o; }
    q.gx = q.x + q.hx * (o - 0.45); q.gz = q.z + q.hz * (o - 0.45); q.gate = true;
    q.ix = east ? b.x1 + 6 : b.x0 - 6;
    var av = south ? b.avS : b.avN; q.iz = av ? av.z : q.z;
    q.overAve = q.hz !== 0;
  }
  function walkOK(q) { var ph = phaseAt(q.ix, q.iz); return q.overAve ? walkAcrossAvenue(ph) : walkAcrossStreet(ph); }
  function newWalker(kindRank) {
    var b = pick(walkBlocks), o = 2.3 + rr() * 1.2, q = { mode: "block", b: b, o: o, v: 1.15 + rr() * 0.4, state: "walk", rank: kindRank };
    var e = Math.floor(rr() * 4), dir = rr() < 0.5 ? 1 : -1;
    if (e === 0) { q.z = b.z0 + o; q.x = b.x0 + o + rr() * (b.x1 - b.x0 - 2 * o); q.hx = dir; q.hz = 0; }
    else if (e === 1) { q.z = b.z1 - o; q.x = b.x0 + o + rr() * (b.x1 - b.x0 - 2 * o); q.hx = dir; q.hz = 0; }
    else if (e === 2) { q.x = b.x0 + o; q.z = b.z0 + o + rr() * (b.z1 - b.z0 - 2 * o); q.hx = 0; q.hz = dir; }
    else { q.x = b.x1 - o; q.z = b.z0 + o + rr() * (b.z1 - b.z0 - 2 * o); q.hx = 0; q.hz = dir; }
    aimCorner(q);
    return q;
  }
  function buildPeds() {
    prepBlocks();
    var list = [];
    if (walkBlocks.length) for (var i = 0; i < 400; i++) list.push(newWalker(rr()));
    // strollers round the fountain, a crowd at the price screen, walkers on the promenade
    for (var k = 0; k < 36; k++) list.push({ mode: "stroll", cx: 0, cz: 72, r: 17.5 + rr() * 4, th: rr() * PI * 2, w: (rr() < 0.5 ? -1 : 1), v: 0.9 + rr() * 0.4, pause: rr() * 6, rank: rr(), state: "walk" });
    for (var s2 = 0; s2 < 9; s2++) {
      var a = 0.1 + rr() * 1.0, d = 7 + rr() * 3.5;
      list.push({ mode: "idle", x: SCREEN.x + Math.sin(SCREEN.ry) * d + Math.cos(SCREEN.ry) * a * 6, z: SCREEN.z + Math.cos(SCREEN.ry) * d - Math.sin(SCREEN.ry) * a * 6, yaw: SCREEN.ry + PI / 2 + (rr() - 0.5) * 0.4, rank: rr(), state: "wait" });
    }
    for (var w2 = 0; w2 < 40; w2++) {
      var seg = rr() < 0.75 ? [-300, 36] : [64, 166];
      list.push({ mode: "prom", x0: seg[0], x1: seg[1], x: seg[0] + rr() * (seg[1] - seg[0]), z: 147.3 + rr() * 1.4, hx: rr() < 0.5 ? 1 : -1, v: 1.0 + rr() * 0.45, rank: rr(), state: "walk" });
    }
    // two body shapes, each its own instanced mesh; within a mesh the lowest ranks come first
    var byKind = [[], []];
    list.forEach(function (q) { q.kind = rr() < 0.36 ? 1 : 0; byKind[q.kind].push(q); });
    byKind.forEach(function (L2, kind) {
      var cr = new Crowd(personParts(kind), Math.max(1, L2.length), personLo(kind));
      L2.forEach(function (q) { q.cr = cr; q.fr = q.v ? 6.28 * q.v / 1.45 : 4; q.amp = q.state === "walk" ? 1 : 0; paint(q, 1); });
      pedCrowds.push(cr);
    });
    peds = list;
  }
  var pActive = [];
  function applyPedTier() {
    var f = TIER_FRAC[ctx.tierKey] || 0.4;
    pActive = peds.filter(function (q) { return q.mode !== "block" || q.rank < f; });
  }
  function setAmp(q, a) { q.amp = a; }
  function stepPed(q, dt) {
    if (q.mode === "idle") return;
    if (q.mode === "stroll") {
      if (q.pause > 0) { q.pause -= dt; setAmp(q, 0); return; }
      setAmp(q, 1);
      q.th += q.w * q.v * dt / q.r;
      if (rr() < dt * 0.04) q.pause = 2 + rr() * 6;
      if (rr() < dt * 0.02) q.w = -q.w;
      return;
    }
    if (q.mode === "prom") {
      q.x += q.hx * q.v * dt;
      if (q.x > q.x1) { q.x = q.x1; q.hx = -1; } else if (q.x < q.x0) { q.x = q.x0; q.hx = 1; }
      return;
    }
    if (q.state === "wait") {
      if (walkOK(q)) { q.state = "walk"; q.gate = false; setAmp(q, 1); }
      return;
    }
    var stepL = q.v * (q.crossing && !q.gate ? 1.3 : 1) * dt;
    if (q.gate) {
      var dg = (q.gx - q.x) * q.hx + (q.gz - q.z) * q.hz;
      if (dg <= stepL) {
        q.x = q.gx; q.z = q.gz;
        if (!walkOK(q)) { q.state = "wait"; setAmp(q, 0); return; }
        q.gate = false;
      }
    }
    var d = Math.abs(q.tx - q.x) + Math.abs(q.tz - q.z);
    if (stepL >= d) {
      q.x = q.tx; q.z = q.tz;
      if (q.crossing) { q.crossing = false; q.b = q.nb; aimCorner(q); }
      else decide(q);
    } else { q.x += q.hx * stepL; q.z += q.hz * stepL; }
  }
  function inside(b, x, z) { return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1; }
  function drawPeds(nb) {
    var Ld = lodNow(), near2 = Ld[1] * Ld[1], far2 = Math.min(Ld[2], 460) * Math.min(Ld[2], 460);
    pedCrowds.forEach(function (c) { c.begin(); });
    for (var i = 0; i < pActive.length; i++) {
      var q = pActive[i], x, z, yaw, y = G;
      if (q.mode === "stroll") { x = q.cx + Math.cos(q.th) * q.r; z = q.cz + Math.sin(q.th) * q.r; var hx = -Math.sin(q.th) * q.w, hz = Math.cos(q.th) * q.w; yaw = Math.atan2(-hz, hx); }
      else if (q.mode === "idle") { x = q.x; z = q.z; yaw = q.yaw; }
      else if (q.mode === "prom") { x = q.x; z = q.z; yaw = q.hx > 0 ? 0 : PI; }
      else { x = q.x; z = q.z; yaw = Math.atan2(-q.hz, q.hx); if (q.crossing && !inside(q.b, x, z) && !inside(q.nb, x, z)) y = 0.06; }
      var dx = x - camP.x, dy = y - camP.y, dz = z - camP.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > far2 || !seen(x, y + 0.9, z, 1.2)) continue;
      _e.set(0, yaw, 0); _q.setFromEuler(_e); _p.set(x, y, z); _m.compose(_p, _q, _s);
      q.cr.put(q, d2 > near2, _m);
      if (d2 < 22500) { _p.y = y + 0.02; _m.compose(_p, _q, _p2.set(0.75, 1, 0.75)); blobs.setMatrixAt(nb++, _m); }
    }
    pedCrowds.forEach(function (c) { c.end(); });
    return nb;
  }

  /* ---------------- traffic lights ---------------- */
  var heads = [], sigSpr = null;
  function buildSignals() {
    var p = [], D = "#2c3036", lim = ctx.tierKey === "low" ? 260 : 360;
    AVS.forEach(function (A) {
      if (A.z < -390 || A.z > 360) return;
      plan.ST.forEach(function (S) {
        if (Math.abs(S.x) > lim) return;
        var hw = A.w / 2;
        // [pole x, pole z, arm end x, arm end z, head x, head z, facing x, facing z, group]
        var defs = [
          [S.x + 6.75, A.z + hw + 0.85, S.x + 6.75, A.z + 0.8, S.x + 6.75, A.z + hw / 2, -1, 0, 0],
          [S.x - 6.75, A.z - hw - 0.85, S.x - 6.75, A.z - 0.8, S.x - 6.75, A.z - hw / 2, 1, 0, 0],
          [S.x - 6.75, A.z + hw + 0.85, S.x - 0.8, A.z + hw + 0.85, S.x - 3, A.z + hw + 0.85, 0, -1, 1],
          [S.x + 6.75, A.z - hw - 0.85, S.x + 0.8, A.z - hw - 0.85, S.x + 3, A.z - hw - 0.85, 0, 1, 1],
        ];
        defs.forEach(function (d) {
          p.push(C(0.1, 0.13, 6.1, d[0], G + 3.05, d[1], D, 8));
          p.push(rod([d[0], G + 5.85, d[1]], [d[2], G + 5.85, d[3]], 0.06, D, 6));
          var hy = G + 5.2;
          p.push(B(Math.abs(d[6]) ? 0.34 : 0.36, 1.05, Math.abs(d[6]) ? 0.36 : 0.34, d[4], hy, d[5], "#1d2024"));
          p.push(B(Math.abs(d[6]) ? 0.05 : 0.62, 1.3, Math.abs(d[6]) ? 0.62 : 0.05, d[4] - d[6] * 0.2, hy, d[5] - d[7] * 0.2, "#111315"));
          for (var k = -1; k <= 1; k++) p.push(B(Math.abs(d[6]) ? 0.04 : 0.2, 0.2, Math.abs(d[6]) ? 0.2 : 0.04, d[4] + d[6] * 0.19, hy + k * 0.33, d[5] + d[7] * 0.19, "#0c0d0e"));
          // a small pedestrian signal low on the pole
          p.push(B(0.22, 0.32, 0.22, d[0], G + 2.6, d[1], "#1d2024"));
          heads.push({ x: d[4] + d[6] * 0.23, y: hy, z: d[5] + d[7] * 0.23, fx: d[6], fz: d[7], g: d[8], ix: S.x, iz: A.z });
        });
      });
    });
    if (!p.length) return;
    scene.add(K.mesh(p, ctx.MAT.vc, false, true));
    sigSpr = new Sprites(heads.length);
  }
  function updateSignals(night) {
    if (!sigSpr) return;
    sigSpr.begin();
    var k = 1.4 + 3.2 * night;
    for (var i = 0; i < heads.length; i++) {
      var h = heads[i], ph = phaseAt(h.ix, h.iz), st = h.g === 0 ? aveState(ph) : stState(ph);
      var oy = st === 0 ? -0.33 : st === 1 ? 0 : 0.33;
      if (st === 0) sigSpr.put(h.x, h.y + oy, h.z, 0.15 * k, 1 * k, 0.6 * k, h.fx, 0, h.fz, 0.5);
      else if (st === 1) sigSpr.put(h.x, h.y + oy, h.z, 1 * k, 0.55 * k, 0.05 * k, h.fx, 0, h.fz, 0.5);
      else sigSpr.put(h.x, h.y + oy, h.z, 1 * k, 0.08 * k, 0.04 * k, h.fx, 0, h.fz, 0.5);
    }
    sigSpr.end();
  }

  /* ---------------- street furniture: benches, bus shelters, food carts, awnings ---------------- */
  var treeGrid = {};
  function gridKey(x, z) { return Math.floor(x / 10) + "," + Math.floor(z / 10); }
  function indexTrees() {
    (plan.trees || []).forEach(function (t) { var k = gridKey(t[0], t[1]); (treeGrid[k] = treeGrid[k] || []).push(t); });
    (plan.lamps || []).forEach(function (t) { var k = gridKey(t[0], t[1]); (treeGrid[k] = treeGrid[k] || []).push([t[0], t[1], 0.5]); });
  }
  function nearTree(x, z, r) {
    for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) {
      var L = treeGrid[(Math.floor(x / 10) + i) + "," + (Math.floor(z / 10) + j)];
      if (L) for (var k = 0; k < L.length; k++) if (Math.hypot(L[k][0] - x, L[k][1] - z) < r) return true;
    }
    return false;
  }
  function clearFoot(x0, x1, z0, z1) { plan.foot.push({ x0: x0, x1: x1, z0: z0, z1: z1, k: 0.001, soft: 0.5 }); }
  function bench(p, x, z, ry) {
    var q = [B(1.8, 0.07, 0.48, 0, 0.47, 0.02, "#8a6a4a"), B(1.8, 0.36, 0.06, 0, 0.78, -0.22, "#8a6a4a"), B(0.08, 0.47, 0.5, -0.78, 0.235, 0, "#2f3338"), B(0.08, 0.47, 0.5, 0.78, 0.235, 0, "#2f3338"), B(0.08, 0.4, 0.06, -0.78, 0.7, -0.24, "#2f3338"), B(0.08, 0.4, 0.06, 0.78, 0.7, -0.24, "#2f3338")];
    K.xf(q, K.mat(x, G, z, 0, ry, 0)); q.forEach(function (o) { p.push(o); });
  }
  function adAtlas() {
    var ads = [["STRONGBOX", "Savings & Trust · vaults since 1909", "#1d2a3a", "#f3d48a"], ["COMPOUND", "Interest works. So does practice.", "#0f5f5b", "#ffffff"],
      ["HARBOUR LINE", "Every 6 minutes to the waterfront", "#f2efe8", "#12807a"], ["LEDGER EXCHANGE", "Open 9:30 to 16:00 · Exchange Square", "#7f1d24", "#f6efe0"]];
    return K.ctex(512, 1024, function (g) {
      ads.forEach(function (a, i) {
        var y = i * 256;
        var gr = g.createLinearGradient(0, y, 0, y + 256); gr.addColorStop(0, a[2]); gr.addColorStop(1, "#000000");
        g.fillStyle = a[2]; g.fillRect(0, y, 512, 256); g.globalAlpha = 0.25; g.fillStyle = gr; g.fillRect(0, y, 512, 256); g.globalAlpha = 1;
        g.fillStyle = a[3]; g.textAlign = "center"; g.font = "600 58px " + K.SERIF; g.fillText(a[0], 256, y + 112);
        g.font = "500 24px " + K.SANS; g.fillText(a[1], 256, y + 168);
        g.fillRect(186, y + 196, 140, 4);
      });
    });
  }
  function buildFurniture() {
    indexTrees();
    var p = [], seat = [], glassP = [], adP = [], lim = ctx.tierKey === "low" ? 220 : 300;
    // bus shelters at the stops on the avenues near the tower
    AVS.forEach(function (A) {
      if (Math.abs(A.z) >= 200) return;
      stopXs.forEach(function (x) {
        if (Math.abs(x) > lim + 60) return;
        [-1, 1].forEach(function (sd) {
          var ze = A.z + sd * A.w / 2, zc = ze + sd * 1.3, ry = sd > 0 ? 0 : PI;
          clearFoot(x - 3.6, x + 3.6, Math.min(ze, ze + sd * 2.4), Math.max(ze, ze + sd * 2.4));
          var q = [B(4.6, 0.1, 1.55, 0, 2.55, 0, "#3b4148"), B(0.08, 2.5, 0.08, -2.2, 1.25, 0.65, "#3b4148"), B(0.08, 2.5, 0.08, 2.2, 1.25, 0.65, "#3b4148"), B(0.08, 2.5, 0.08, -2.2, 1.25, -0.65, "#3b4148"), B(0.08, 2.5, 0.08, 2.2, 1.25, -0.65, "#3b4148")];
          q.push(B(1.8, 0.06, 0.4, 0.6, 0.46, 0.45, "#7a7f86"), B(0.08, 3.2, 0.08, 3.1, 1.6, -0.6, "#3b4148"), B(0.5, 0.5, 0.06, 3.1, 3.0, -0.6, "#12807a"));
          var g2 = [B(4.4, 2.2, 0.04, 0, 1.3, 0.7, "#ffffff"), B(4.5, 0.06, 1.5, 0, 2.62, 0, "#ffffff")];
          var ad = [B(0.12, 1.8, 1.25, -2.2, 1.25, 0, "#ffffff")];
          var mtx = K.mat(x, G, zc, 0, ry, 0);
          [q, g2, ad].forEach(function (L) { K.xf(L, mtx); });
          // shelter faces the road: its back pane sits on the building side
          q.forEach(function (o) { p.push(o); }); g2.forEach(function (o) { glassP.push(o); }); adP.push(ad[0]);
          adP[adP.length - 1].cell = Math.floor(rr() * 4);
          if (rr() < 0.7) seat = seat.concat(K.person({ x: x + 0.3 + (rr() - 0.5) * 1.2, y: G, z: zc + sd * 0.25, ry: sd > 0 ? PI : 0, seated: true }));
        });
      });
    });
    // benches along the sidewalks, clear of trees and lamps
    walkBlocks.forEach(function (b) {
      if (Math.abs(b.cx) > lim || b.cz < -280) return;
      var edges = [[b.x0, b.z0 + 1.05, b.x1, b.z0 + 1.05, PI], [b.x0, b.z1 - 1.05, b.x1, b.z1 - 1.05, 0], [b.x0 + 1.05, b.z0, b.x0 + 1.05, b.z1, -PI / 2], [b.x1 - 1.05, b.z0, b.x1 - 1.05, b.z1, PI / 2]];
      edges.forEach(function (e) {
        var Ln = Math.hypot(e[2] - e[0], e[3] - e[1]);
        for (var t = 18; t < Ln - 18; t += 26 + rr() * 14) {
          var f = t / Ln, x = e[0] + (e[2] - e[0]) * f, z = e[1] + (e[3] - e[1]) * f, ok = false;
          for (var tries = 0; tries < 4 && !ok; tries++) {
            var sh = (tries - 1.5) * 3;
            var x2 = e[0] === e[2] ? x : x + sh, z2 = e[0] === e[2] ? z + sh : z;
            if (!nearTree(x2, z2, 2.3) && !plan.foot.some(function (fo) { return x2 > fo.x0 - 1 && x2 < fo.x1 + 1 && z2 > fo.z0 - 1 && z2 < fo.z1 + 1; })) { x = x2; z = z2; ok = true; }
          }
          if (!ok) continue;
          // the bench's back is to the road, so the sitter faces the shops
          bench(p, x, z, e[4] + PI);
          if (rr() < 0.32) seat = seat.concat(K.person({ x: x + (rr() - 0.5) * 0.9 * Math.abs(Math.cos(e[4])), y: G, z: z + (rr() - 0.5) * 0.9 * Math.abs(Math.sin(e[4])), ry: e[4] + PI, seated: true }));
        }
      });
    });
    // food carts on Exchange Square and the tower plaza
    var carts = [[-33, 50, 0.2, 0], [33, 50, -0.2, 1], [-31, 8, PI, 2], [31, 8, PI, 3]], umb = [];
    var UMB = [["#c8102e", "#f5f1e8"], ["#12807a", "#f5f1e8"], ["#e0a526", "#3b2a1a"], ["#1f3556", "#f5f1e8"]];
    carts.forEach(function (c, i) {
      var q = [B(2.2, 1.0, 1.0, 0, 0.75, 0, "#c9ccd0"), B(2.3, 0.06, 1.1, 0, 1.28, 0, "#9aa0a6"), B(0.5, 0.35, 0.5, 0.6, 1.48, 0, "#8d9298"), B(0.5, 0.4, 0.06, -0.6, 1.5, 0.2, "#e8e2d4")];
      [-0.8, 0.8].forEach(function (wx) { q.push(C(0.24, 0.24, 0.08, wx, 0.24, 0.52, "#1a1a1a", 10, PI / 2), C(0.24, 0.24, 0.08, wx, 0.24, -0.52, "#1a1a1a", 10, PI / 2)); });
      q.push(B(0.05, 0.05, 0.8, -1.3, 0.85, 0, "#3a3f46"), C(0.03, 0.03, 2.3, 0, 2.35, 0, "#3a3f46", 6));
      for (var k = 0; k < 8; k++) {
        var a0 = k / 8 * PI * 2, a1 = (k + 1) / 8 * PI * 2, R2 = 1.55, g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute([0, 3.25, 0, Math.cos(a1) * R2, 2.75, Math.sin(a1) * R2, Math.cos(a0) * R2, 2.75, Math.sin(a0) * R2], 3));
        g.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2)); g.computeVertexNormals();
        q.push(K.P(g, UMB[i][k % 2]));
      }
      var m4 = K.mat(c[0], G, c[1], 0, c[2], 0);
      K.xf(q, m4); q.forEach(function (o) { p.push(o); });
      clearFoot(c[0] - 2, c[0] + 2, c[1] - 1.8, c[1] + 1.8);
      var fz = Math.cos(c[2]), fx = Math.sin(c[2]);
      seat = seat.concat(K.person({ x: c[0] - fx * 0.9, y: G, z: c[1] - fz * 0.9, ry: c[2], arms: "hold", holdC: "#f2ead6" }));
      for (var cu = 0; cu < 2 + (i % 2); cu++) seat = seat.concat(K.person({ x: c[0] + fx * (1.3 + cu * 0.75) + (rr() - 0.5) * 0.6, y: G, z: c[1] + fz * (1.3 + cu * 0.75) + (rr() - 0.5) * 0.6, ry: c[2] + PI + (rr() - 0.5) * 0.5, arms: cu === 0 ? "phone" : "down" }));
    });
    // awnings over shops on older buildings near the centre
    var aw = [];
    (plan.buildings || []).forEach(function (bd) {
      var l = bd.lot, b = l.block;
      if (!b || bd.special || ["brick", "stone", "ribbon"].indexOf(bd.st) < 0 || Math.abs(l.cx) > lim + 40 || l.cz < -300 || l.cz > 120 || rr() > 0.6) return;
      var t0 = bd.tiers[0], d = [b.x1 - t0.x1, t0.x0 - b.x0, b.z1 - t0.z1, t0.z0 - b.z0], k = 0;
      for (var i = 1; i < 4; i++) if (d[i] < d[k]) k = i;
      if (d[k] > 7) return;
      var lob = { brick: 4.9, stone: 5.4, ribbon: 5.4 }[bd.st], y1 = G + lob - 1.35, along = k < 2 ? t0.z1 - t0.z0 : t0.x1 - t0.x0;
      var n = Math.max(1, Math.min(3, Math.floor(along / 9))), wdt = Math.min(7.5, along / n - 1.6), cell = Math.floor(rr() * 4);
      for (var s = 0; s < n; s++) {
        var c0 = -along / 2 + (s + 0.5) * along / n, o = [];
        o.push(K.P(new T.PlaneGeometry(wdt, 1.75), "#ffffff", K.mat(0, y1 - 0.32, 0.78, -1.2, 0, 0)));
        o.push(K.P(new T.PlaneGeometry(wdt, 0.28), "#ffffff", K.mat(0, y1 - 0.8, 1.55, 0, 0, 0)));
        o.forEach(function (q2) { var uv = q2.g.attributes.uv; for (var u = 0; u < uv.count; u++) uv.setXY(u, uv.getX(u) * wdt / 1.2, (cell + 0.1 + uv.getY(u) * 0.8) / 4); });
        // k: 0 faces +x, 1 -x, 2 +z, 3 -z
        var ry = [PI / 2, -PI / 2, 0, PI][k], fx = [t0.x1, t0.x0, 0, 0][k], fz = [0, 0, t0.z1, t0.z0][k];
        var mx = k < 2 ? fx : (t0.x0 + t0.x1) / 2 + c0, mz = k < 2 ? (t0.z0 + t0.z1) / 2 + c0 : fz;
        K.xf(o, K.mat(mx, 0, mz, 0, ry, 0)); o.forEach(function (q2) { aw.push(q2); });
      }
    });
    scene.add(K.mesh(p, ctx.MAT.vc, true, true));
    if (seat.length) scene.add(K.mesh(seat, ctx.MAT.vc, false, true));
    if (glassP.length) { var gm = new T.Mesh(K.merge(glassP), ctx.MAT.glassIn); gm.renderOrder = 3; scene.add(gm); }
    if (adP.length) {
      var at = adAtlas(), am = new T.MeshBasicMaterial({ map: at }); ctx.glow.push({ m: am, day: 0.95, night: 1.25 });
      adP.forEach(function (q2) { var uv = q2.g.attributes.uv; for (var u = 0; u < uv.count; u++) uv.setY(u, (3 - q2.cell + uv.getY(u)) / 4); });
      scene.add(new T.Mesh(K.merge(adP), am));
    }
    if (aw.length) {
      var stripes = K.ctex(256, 256, function (g) {
        var sch = [["#1d4d4a", "#efe9dc"], ["#7f1d24", "#efe9dc"], ["#2b3a55", "#efe9dc"], ["#3b5a3a", "#e9dfc6"]];
        sch.forEach(function (c, i) { for (var x = 0; x < 256; x += 32) { g.fillStyle = c[0]; g.fillRect(x, i * 64, 16, 64); g.fillStyle = c[1]; g.fillRect(x + 16, i * 64, 16, 64); } });
      }, true);
      stripes.wrapT = T.ClampToEdgeWrapping;
      var amat = new T.MeshStandardMaterial({ map: stripes, roughness: 0.85, side: T.DoubleSide });
      var me = new T.Mesh(K.merge(aw), amat); me.castShadow = true; me.receiveShadow = true; scene.add(me);
    }
  }

  /* ---------------- birds: small flocks circling the towers by day ---------------- */
  var flocks = [], birdIM = null, BIRDS_PER = 14;
  function buildBirds() {
    var g = new T.BufferGeometry();
    // faces +x, wings along z; aWing marks the tips that flap
    var P2 = [0.35, 0, 0, -0.3, 0, 0, 0, 0.02, 0.5, 0.35, 0, 0, 0, 0.02, -0.5, -0.3, 0, 0, -0.3, 0, 0, -0.45, 0, 0.12, -0.45, 0, -0.12];
    var W = [0, 0, 1, 0, 1, 0, 0, 0, 0];
    g.setAttribute("position", new T.Float32BufferAttribute(P2, 3)); g.setAttribute("aWing", new T.Float32BufferAttribute(W, 1));
    g.computeVertexNormals();
    var nF = 7, total = nF * BIRDS_PER, ph = new Float32Array(total);
    for (var i = 0; i < total; i++) ph[i] = rr() * 6.28;
    g.setAttribute("aPh", new T.InstancedBufferAttribute(ph, 1));
    var m = new T.MeshBasicMaterial({ color: "#26282c", side: T.DoubleSide });
    m.onBeforeCompile = function (sh) {
      sh.uniforms.u_time = U.time;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float u_time; attribute float aWing; attribute float aPh;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.y += aWing * sin(u_time * 10.5 + aPh) * 0.32;");
    };
    m.customProgramCacheKey = function () { return "lifebirds"; };
    birdIM = new T.InstancedMesh(g, m, total); birdIM.frustumCulled = false; birdIM.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(birdIM);
    for (var f = 0; f < nF; f++) {
      var fl = { cx: (rr() - 0.5) * 320, cz: (rr() - 0.5) * 300 - 40, rx: 70 + rr() * 110, rz: 60 + rr() * 90, h: 38 + rr() * 70, w: (0.05 + rr() * 0.05) * (rr() < 0.5 ? -1 : 1), a: rr() * 6.28, b: [] };
      for (var k = 0; k < BIRDS_PER; k++) fl.b.push({ ox: -rr() * 14, oy: (rr() - 0.5) * 3, oz: (rr() - 0.5) * 12, s: 1.3 + rr() * 0.5, wob: rr() * 6.28 });
      flocks.push(fl);
    }
  }
  function updateBirds(dt, day) {
    if (!birdIM) return;
    var nF = { low: 3, med: 5, high: 7 }[ctx.tierKey] || 3, show = day > 0.18 && !ctx.reduced;
    birdIM.visible = show; if (!show) return;
    birdIM.count = nF * BIRDS_PER;
    var t = simT;
    for (var f = 0; f < nF; f++) {
      var fl = flocks[f]; fl.a += fl.w * dt;
      var x = fl.cx + Math.cos(fl.a) * fl.rx, z = fl.cz + Math.sin(fl.a) * fl.rz, y = fl.h + Math.sin(fl.a * 2.3) * 6;
      var hx = -Math.sin(fl.a) * fl.rx * fl.w, hz = Math.cos(fl.a) * fl.rz * fl.w, yaw = Math.atan2(-hz, hx), cy = Math.cos(yaw), sy = Math.sin(yaw);
      for (var k = 0; k < BIRDS_PER; k++) {
        var b = fl.b[k], ox = b.ox + Math.sin(t * 0.7 + b.wob) * 1.2, oz = b.oz + Math.cos(t * 0.6 + b.wob) * 1.4;
        _p.set(x + ox * cy + oz * sy, y + b.oy + Math.sin(t * 0.9 + b.wob) * 0.8, z - ox * sy + oz * cy);
        _e.set(0, yaw + Math.sin(t + b.wob) * 0.15, 0); _q.setFromEuler(_e);
        _m.compose(_p, _q, _p2.set(b.s, b.s, b.s)); birdIM.setMatrixAt(f * BIRDS_PER + k, _m);
      }
    }
    birdIM.instanceMatrix.needsUpdate = true;
  }

  /* ---------------- the helicopter: rests on a helipad, then flies a loop round the city ---------------- */
  var heli = null, lSpr = null;
  function buildHeli() {
    var LIV = "#1f3550", L2 = "#d8dde3", p = [];
    p.push(K.Sp(1.2, 0, 1.3, 0, LIV, 1.75, 1.0, 0.95, 14), K.Sp(1.0, 0.85, 1.42, 0, GLS, 0.85, 0.8, 0.86, 12));
    p.push(B(2.6, 0.28, 1.6, -0.1, 0.62, 0, L2), B(1.9, 0.55, 1.0, -0.5, 2.15, 0, LIV), C(0.12, 0.12, 0.5, 0, 2.55, 0, "#2b2e33", 8));
    p.push(rod([-1.5, 1.45, 0], [-6.6, 1.85, 0], 0.22, LIV, 8), B(1.0, 1.5, 0.08, -6.6, 2.45, 0, LIV), B(0.55, 0.06, 1.8, -5.9, 1.8, 0, LIV));
    p.push(B(2.0, 0.1, 0.03, -1.8, 1.55, 0.92, L2), B(2.0, 0.1, 0.03, -1.8, 1.55, -0.92, L2));
    [-1, 1].forEach(function (s) {
      p.push(B(3.6, 0.08, 0.09, 0.1, 0.05, s * 0.98, "#1b1d20"));
      p.push(rod([0.85, 0.05, s * 0.98], [0.6, 0.75, s * 0.62], 0.04, "#1b1d20", 5), rod([-0.75, 0.05, s * 0.98], [-0.6, 0.75, s * 0.62], 0.04, "#1b1d20", 5));
    });
    var g = new T.Group(); g.rotation.order = "YZX";
    var body = K.mesh(p, ctx.MAT.vcM, false, false); g.add(body);
    var rotor = new T.Group(); rotor.position.set(0, 2.82, 0);
    rotor.add(K.mesh([B(10.4, 0.05, 0.3, 0, 0, 0, "#17191c"), B(0.3, 0.05, 10.4, 0, 0, 0, "#17191c"), C(0.22, 0.22, 0.22, 0, 0, 0, "#2b2e33", 10)], ctx.MAT.vc, false, false));
    g.add(rotor);
    var disc = new T.Mesh(new T.CircleGeometry(5.2, 40), new T.MeshBasicMaterial({ color: "#111317", transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
    disc.rotation.x = -PI / 2; disc.position.y = 2.84; g.add(disc);
    var tail = new T.Group(); tail.position.set(-6.65, 2.0, 0.14);
    tail.add(K.mesh([B(1.5, 0.12, 0.04, 0, 0, 0, "#17191c"), B(0.12, 1.5, 0.04, 0, 0, 0, "#17191c")], ctx.MAT.vc, false, false));
    g.add(tail);
    scene.add(g);
    var pads = (plan.pads || []).filter(function (q) { return Math.hypot(q[0], q[2]) < 330; }).sort(function (a, b) { return Math.hypot(a[0], a[2]) - Math.hypot(b[0], b[2]); });
    var pad = pads[0] || null;
    heli = { g: g, rotor: rotor, tail: tail, disc: disc, pad: pad, spin: 0, s: 0, v: 0, yaw: 0, roll: 0, state: pad ? "idle" : "fly", t: 8 + rr() * 10 };
    makeHeliPath();
    var p0 = heli.curve.getPointAt(0); g.position.copy(p0);
    if (pad) heli.yaw = Math.atan2(pad[2], -pad[0]);
  }
  function makeHeliPath() {
    var h = heli, pad = h.pad, pts = [], a0 = pad ? Math.atan2(pad[2], pad[0]) : 0, n = 9;
    for (var i = 0; i <= n; i++) {
      var a = a0 + 0.35 + i / n * PI * 2 * 0.94, R = 250 + Math.sin(i * 1.7) * 40;
      pts.push(new T.Vector3(Math.cos(a) * R, 140 + Math.sin(i * 2.1) * 22, Math.sin(a) * R - 30));
    }
    if (pad) {
      var px = pad[0], py = pad[1], pz = pad[2];
      var dir = new T.Vector3(pts[0].x - px, 0, pts[0].z - pz).normalize(), back = new T.Vector3(pts[n].x - px, 0, pts[n].z - pz).normalize();
      pts = [new T.Vector3(px, py, pz), new T.Vector3(px, py + 7, pz), new T.Vector3(px + dir.x * 25, py + 30, pz + dir.z * 25)].concat(pts,
        [new T.Vector3(px + back.x * 45, py + 38, pz + back.z * 45), new T.Vector3(px + back.x * 6, py + 10, pz + back.z * 6), new T.Vector3(px, py + 3, pz), new T.Vector3(px, py, pz)]);
      h.curve = new T.CatmullRomCurve3(pts, false, "centripetal");
    } else h.curve = new T.CatmullRomCurve3(pts, true, "centripetal");
    h.len = h.curve.getLength();
  }
  var _hv = new T.Vector3();
  function updateHeli(dt, night) {
    var h = heli; if (!h) return;
    var target = 0;
    if (h.state === "idle") { h.t -= dt; if (h.t <= 0 && !ctx.reduced) { h.state = "spool"; h.t = 6; } }
    else if (h.state === "spool") { target = 1; h.t -= dt; if (h.t <= 0) { h.state = "fly"; h.s = 0; h.v = 0.8; } }
    else {
      target = 1;
      var vmax = 30, rem = h.pad ? h.len - h.s : 1e9, near = Math.min(h.pad ? h.s : 1e9, rem);
      var vt = Math.min(vmax, 0.8 + Math.sqrt(2 * 1.4 * Math.max(0, near)));
      h.v += clamp(vt - h.v, -3 * dt, 2.2 * dt); h.s += h.v * dt;
      if (h.pad && h.s >= h.len) { h.s = h.len; h.state = "idle"; h.t = 30 + rr() * 30; }
      if (!h.pad) h.s %= h.len;
      var u = h.s / h.len;
      h.curve.getPointAt(Math.min(1, u), h.g.position);
      h.curve.getTangentAt(Math.min(1, u), _hv);
      var yawRate = 0;
      if (Math.hypot(_hv.x, _hv.z) > 0.35) {
        var ty = Math.atan2(-_hv.z, _hv.x), d = ty - h.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        var step = d * Math.min(1, dt * 1.6); yawRate = step / Math.max(dt, 1e-3); h.yaw += step;
      }
      h.roll += (clamp(-yawRate * h.v * 0.03, -0.42, 0.42) - h.roll) * Math.min(1, dt * 2);
    }
    if (h.state !== "fly") h.roll *= 0.9;
    h.spin += (target - h.spin) * Math.min(1, dt * (target ? 0.45 : 0.25));
    var pitch = h.state === "fly" ? -0.13 * h.v / 30 : 0;
    h.g.rotation.set(h.roll, h.yaw, pitch);
    var w = h.spin * 26 * dt;
    h.rotor.rotation.y += w; h.tail.rotation.z += w * 2.6;
    h.disc.material.opacity = clamp((h.spin - 0.4) * 0.3, 0, 0.18);
    // navigation lights and the red anti-collision strobe
    var mw = h.g.matrixWorld; h.g.updateMatrixWorld();
    var k = 0.35 + 2.6 * night, strobe = (simT % 1.1) < 0.09 ? 2.4 + 3 * night : 0;
    function put(x, y, z, r, g2, b, s) { _p.set(x, y, z).applyMatrix4(mw); lSpr.put(_p.x, _p.y, _p.z, r, g2, b, 0, 0, 0, s); }
    put(-0.4, 0.75, -1.0, k, 0.04 * k, 0.03 * k, 0.32); put(-0.4, 0.75, 1.0, 0.05 * k, k, 0.25 * k, 0.32); put(-6.7, 3.25, 0, k * 0.9, k * 0.9, k * 0.85, 0.28);
    if (strobe && h.spin > 0.2) { put(-0.5, 2.5, 0, strobe, 0.06 * strobe, 0.04 * strobe, 0.7); put(0, 0.35, 0, strobe, 0.06 * strobe, 0.04 * strobe, 0.6); }
  }

  /* ---------------- steam from street vents and rooftop plant ---------------- */
  var steam = null;
  // soft billboards, alpha blended; one instance per puff
  var STEAM_VS = [
    "attribute vec3 iPos; attribute vec3 iSA; varying vec2 vQ; varying float vA; varying float vFD; varying float vS;",
    "void main(){ vec4 mv = viewMatrix * vec4(iPos, 1.); mv.xy += position.xy * iSA.x; vQ = position.xy; vA = iSA.y; vS = iSA.z; vFD = -mv.z; gl_Position = projectionMatrix * mv; }",
  ].join("\n");
  var STEAM_FS = [
    "uniform vec3 uCol; varying vec2 vQ; varying float vA; varying float vFD; varying float vS;",
    "#ifdef USE_FOG\nuniform float fogDensity; uniform vec3 fogColor;\n#endif",
    "void main(){",
    " float r = dot(vQ, vQ) * 4.; if (r > 1.) discard;",
    " float w = 0.6 + 0.4 * sin(vQ.x * 9. + vS) * sin(vQ.y * 7.5 + vS * 1.7);",
    " float a = (1. - r) * (1. - r) * w * vA; vec3 c = uCol * (0.92 + 0.08 * w);",
    "#ifdef USE_FOG\n c = mix(fogColor, c, exp(-fogDensity * fogDensity * vFD * vFD));\n#endif",
    " gl_FragColor = vec4(c, a);",
    " #include <tonemapping_fragment>",
    " #include <encodings_fragment>",
    "}",
  ].join("\n");
  function buildSteam() {
    var em = [], vents = [[-48.5, -40], [48.5, -52], [-148.5, -2], [148.5, -24], [-48.5, -128], [151.5, -118], [-251.5, -30], [251.5, -60]];
    var p = [];
    vents.forEach(function (v) { em.push({ x: v[0], y: 0.1, z: v[1], n: 30, life: 5.5, rise: 1.25, s0: 1.1, s1: 6.0, a: 0.85, roof: false }); p.push(C(0.42, 0.42, 0.03, v[0], 0.075, v[1], "#26282b", 14)); });
    (plan.buildings || []).filter(function (b) { return !b.special && b.h > 45 && b.h < 150 && Math.hypot(b.lot.cx, b.lot.cz) < 260 && Math.hypot(b.lot.cx, b.lot.cz) > 60; }).slice(0, 7).forEach(function (b) {
      var t = b.tiers[b.tiers.length - 1];
      em.push({ x: (t.x0 + t.x1) / 2 + (t.x1 - t.x0) * 0.22, y: G + t.y1 + 2.5, z: (t.z0 + t.z1) / 2 - (t.z1 - t.z0) * 0.2, n: 20, life: 7, rise: 1.6, s0: 2.5, s1: 10, a: 0.6, roof: true });
    });
    if (p.length) scene.add(K.mesh(p, ctx.MAT.vcM, false, true));
    var N = 0; em.forEach(function (e) { e.i0 = N; N += e.n; });
    var g = new T.InstancedBufferGeometry(), pos = new Float32Array(N * 3), sa = new Float32Array(N * 3), age = new Float32Array(N), jit = new Float32Array(N * 2);
    em.forEach(function (e) { for (var i = 0; i < e.n; i++) { age[e.i0 + i] = (i / e.n) * e.life; jit[(e.i0 + i) * 2] = rr() - 0.5; jit[(e.i0 + i) * 2 + 1] = rr() - 0.5; } });
    g.setAttribute("position", new T.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    var aP = new T.InstancedBufferAttribute(pos, 3), aS = new T.InstancedBufferAttribute(sa, 3);
    aP.setUsage(T.DynamicDrawUsage); aS.setUsage(T.DynamicDrawUsage);
    g.setAttribute("iPos", aP); g.setAttribute("iSA", aS); g.instanceCount = N;
    var m = new T.ShaderMaterial({ uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { uCol: { value: new T.Color(1, 1, 1) } }]), vertexShader: STEAM_VS, fragmentShader: STEAM_FS, transparent: true, depthWrite: false, fog: true });
    var pts = new T.Mesh(g, m); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
    steam = { em: em, g: g, pos: pos, sa: sa, aP: aP, aS: aS, age: age, jit: jit, m: m, pts: pts };
  }
  function updateSteam(dt, day, night) {
    if (!steam) return;
    var S = steam, wet = U.wet ? U.wet.value : 0, wind = 0.7;
    // white by day; at night lit warm from below by the street lamps
    S.m.uniforms.uCol.value.setRGB(0.5, 0.45, 0.38).lerp(_c.setRGB(0.93, 0.94, 0.96), day).convertSRGBToLinear();
    S.em.forEach(function (e) {
      for (var i = 0; i < e.n; i++) {
        var j = e.i0 + i, a = S.age[j] + dt;
        if (a > e.life) { a -= e.life; S.jit[j * 2] = rr() - 0.5; S.jit[j * 2 + 1] = rr() - 0.5; }
        S.age[j] = a;
        var f = a / e.life, jx = S.jit[j * 2], jz = S.jit[j * 2 + 1];
        S.pos[j * 3] = e.x + jx * (0.6 + f * 3) + wind * a; S.pos[j * 3 + 1] = e.y + e.rise * a * (1 - f * 0.35); S.pos[j * 3 + 2] = e.z + jz * (0.6 + f * 3) + wind * 0.3 * a;
        S.sa[j * 3] = (e.s0 + (e.s1 - e.s0) * f) * (e.roof ? 1 : 0.9 + wet * 0.35);
        S.sa[j * 3 + 1] = Math.min(1, e.a * Math.sin(PI * Math.min(1, f * 1.15)) * (1 - f) * (e.roof ? 1 : 1 + wet * 0.6));
        S.sa[j * 3 + 2] = j * 2.39996;
      }
    });
    S.aP.needsUpdate = S.aS.needsUpdate = true;
  }

  /* ---------------- finance details: ticker boards, the plaza price screen, the skyline progress sign ---------------- */
  var QUOTES = ["FNX", "LDGR", "STBX", "CMPD", "HRBR", "DURA", "CNVX", "YLDC", "AMRT", "ACCR", "PVTL", "CPNR", "GRWT", "BETA", "ALFA", "NPVX", "IRRX", "WACC"];
  var quotes = QUOTES.map(function (n) { return { n: n, p: 20 + rr() * 380, c: (rr() - 0.45) * 3 }; });
  var tickTex = null, tickers = [];
  function drawTicker(g, w, h) {
    g.fillStyle = "#050607"; g.fillRect(0, 0, w, h);
    g.font = "700 40px " + K.MONO; g.textBaseline = "middle";
    var x = 12;
    while (x < w) {
      quotes.forEach(function (q) {
        if (x > w) return;
        g.fillStyle = "#ffb547"; g.fillText(q.n, x, h / 2 + 2); x += g.measureText(q.n).width + 14;
        var s = q.p.toFixed(2); g.fillStyle = "#e8e8e8"; g.fillText(s, x, h / 2 + 2); x += g.measureText(s).width + 12;
        var up = q.c >= 0, cs = (up ? "▲" : "▼") + Math.abs(q.c).toFixed(2) + "%";
        g.fillStyle = up ? "#36d399" : "#ff5c6c"; g.fillText(cs, x, h / 2 + 2); x += g.measureText(cs).width + 46;
      });
    }
    // LED pitch
    g.fillStyle = "rgba(0,0,0,0.5)";
    for (var y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
    for (var xx = 0; xx < w; xx += 4) g.fillRect(xx, 0, 1, h);
  }
  function buildTickers() {
    tickTex = K.ctex(2048, 64, drawTicker, true);
    tickTex.wrapT = T.ClampToEdgeWrapping;
    var MPT = 2048 / 64 * 1.05; // metres of board per texture repeat
    var boards = [], housing = [];
    function board(x, y, z, ry, w, h) {
      var pl = new T.PlaneGeometry(w, h), uv = pl.attributes.uv, off = rr();
      for (var i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * w / MPT + off);
      var o = K.P(pl, "#ffffff", K.mat(x, y, z, 0, ry, 0)); boards.push(o);
      var hz = K.B(w + 0.3, h + 0.3, 0.35, 0, 0, -0.19, "#1b1d20"); K.xf([hz], K.mat(x, y, z, 0, ry, 0)); housing.push(hz);
    }
    var LOBH = { glass: 6.2, ribbon: 5.4, stone: 5.4, brick: 4.9, dark: 6.2 }, n = 0;
    (plan.buildings || []).forEach(function (bd) {
      var l = bd.lot, b = l.block, t0 = bd.tiers[0];
      if (!b || bd.special || n >= 16 || Math.abs(l.cx) > 320) return;
      var y = G + (LOBH[bd.st] || 5.4) - 0.62, w = Math.min(t0.x1 - t0.x0 - 3, 26);
      if (w < 8) return;
      if (Math.abs(b.z1 - 25) < 0.6 && b.z1 - t0.z1 < 7) { board((t0.x0 + t0.x1) / 2, y, t0.z1 + 0.4, 0, w, 0.95); bd.ticker = true; n++; }
      else if (Math.abs(b.z0 - 41) < 0.6 && t0.z0 - b.z0 < 7) { board((t0.x0 + t0.x1) / 2, y, t0.z0 - 0.4, PI, w, 0.95); bd.ticker = true; n++; }
      else if (Math.abs(b.z1 + 68) < 0.6 && b.z1 - t0.z1 < 7 && Math.abs(l.cx) < 200 && n < 12) { board((t0.x0 + t0.x1) / 2, y, t0.z1 + 0.4, 0, w, 0.95); bd.ticker = true; n++; }
    });
    // a long band along the Ledger Exchange's north side, facing the main avenue
    board(-107, G + 1.82 + 2.3, 49.0, PI, 50, 1.15);
    var mtl = new T.MeshBasicMaterial({ map: tickTex }); ctx.glow.push({ m: mtl, day: 0.95, night: 1.7 });
    scene.add(new T.Mesh(K.merge(boards), mtl));
    scene.add(K.mesh(housing, ctx.MAT.vcM, false, true));
    tickers = boards;
  }
  var SCREEN = { x: -32, z: 88, ry: 0.6, w: 14, h: 7.9 };
  var screen = null, fnx = { v: 1248.6, open: 1238.2, hist: [] };
  for (var hi = 0; hi < 96; hi++) { fnx.v *= 1 + (Math.sin(hi * 0.37) * 0.5 + (rr() - 0.47)) * 0.0022; fnx.hist.push(fnx.v); }
  function drawScreen(g, w, h) {
    var bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, "#0b1322"); bg.addColorStop(1, "#0f1d33");
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = "#13233d"; g.fillRect(0, 0, w, 64);
    g.textBaseline = "middle"; g.font = "600 30px " + K.SANS; g.fillStyle = "#9fb3c8"; g.textAlign = "left";
    g.fillText("EXCHANGE SQUARE  ·  MARKETS", 28, 33);
    var st = ctx.api && ctx.api.state ? ctx.api.state() : null, hr = st ? st.hour : 12;
    var hh = Math.floor(hr), mm = Math.floor((hr - hh) * 60);
    g.textAlign = "right"; g.fillText((hh < 10 ? "0" : "") + hh + ":" + (mm < 10 ? "0" : "") + mm, w - 28, 33);
    var ch = (fnx.v / fnx.open - 1) * 100, up = ch >= 0, col = up ? "#36d399" : "#ff5c6c";
    g.textAlign = "left"; g.fillStyle = "#cfd8e3"; g.font = "600 34px " + K.SANS; g.fillText("FNX 100 INDEX", 30, 112);
    g.fillStyle = "#ffffff"; g.font = "700 92px " + K.SANS; g.fillText(fnx.v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","), 26, 190);
    g.fillStyle = col; g.font = "700 40px " + K.SANS; g.fillText((up ? "▲ +" : "▼ ") + ch.toFixed(2) + "%", 30, 262);
    // the day's chart
    var x0 = 30, x1 = 640, y0 = 300, y1 = 540, H = fnx.hist, lo = Math.min.apply(null, H), hi2 = Math.max.apply(null, H), r = (hi2 - lo) || 1;
    g.strokeStyle = "rgba(159,179,200,0.18)"; g.lineWidth = 1;
    for (var k = 0; k <= 4; k++) { var gy = y0 + (y1 - y0) * k / 4; g.beginPath(); g.moveTo(x0, gy); g.lineTo(x1, gy); g.stroke(); }
    g.beginPath();
    H.forEach(function (v, i) { var x = x0 + (x1 - x0) * i / (H.length - 1), y = y1 - (v - lo) / r * (y1 - y0) * 0.9 - 10; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    g.lineWidth = 4; g.strokeStyle = col; g.stroke();
    g.lineTo(x1, y1); g.lineTo(x0, y1); g.closePath();
    var fg = g.createLinearGradient(0, y0, 0, y1); fg.addColorStop(0, up ? "rgba(54,211,153,0.35)" : "rgba(255,92,108,0.35)"); fg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = fg; g.fill();
    // quotes table
    g.font = "600 30px " + K.MONO;
    for (var i = 0; i < 8; i++) {
      var q = quotes[(i + Math.floor(simT / 9)) % quotes.length], y = 112 + i * 56;
      g.fillStyle = i % 2 ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.06)"; g.fillRect(680, y - 26, 316, 52);
      g.textAlign = "left"; g.fillStyle = "#ffb547"; g.fillText(q.n, 694, y);
      g.textAlign = "right"; g.fillStyle = "#e8edf3"; g.fillText(q.p.toFixed(2), 880, y);
      g.fillStyle = q.c >= 0 ? "#36d399" : "#ff5c6c"; g.fillText((q.c >= 0 ? "+" : "") + q.c.toFixed(2), 990, y);
    }
    g.textAlign = "left";
  }
  function buildScreen() {
    var S = SCREEN, gp = [];
    var tex = K.ctex(1024, 576, drawScreen);
    var mtl = new T.MeshBasicMaterial({ map: tex }); ctx.glow.push({ m: mtl, day: 1.0, night: 1.3 });
    var y0 = G + 3.4, ym = y0 + S.h / 2;
    gp.push(B(S.w + 0.7, S.h + 0.7, 0.55, 0, ym, -0.32, "#1c1f24"), B(S.w + 0.2, 0.35, 0.7, 0, y0 + S.h + 0.5, -0.3, "#2a2e34"));
    [-1, 1].forEach(function (s) { gp.push(B(0.6, y0 + 0.2, 0.6, s * S.w * 0.32, (y0 + 0.2) / 2, -0.35, "#2a2e34"), B(1.4, 0.3, 1.4, s * S.w * 0.32, G + 0.15, -0.35, "#3a3f46")); });
    var mtx = K.mat(S.x, 0, S.z, 0, S.ry, 0);
    K.xf(gp, mtx); scene.add(K.mesh(gp, ctx.MAT.vcM, true, true));
    var pl = new T.Mesh(new T.PlaneGeometry(S.w, S.h), mtl); pl.position.set(S.x, ym, S.z); pl.rotation.y = S.ry;
    scene.add(pl);
    clearFoot(S.x - 8, S.x + 8, S.z - 5, S.z + 5);
    screen = { tex: tex, t: 0 };
  }
  function updateScreen(dt) {
    if (!screen) return;
    screen.t -= dt;
    if (screen.t > 0) return;
    screen.t = ctx.reduced ? 6 : 1.5;
    fnx.v *= 1 + (rr() - 0.485) * 0.0016; fnx.hist.push(fnx.v); if (fnx.hist.length > 96) fnx.hist.shift();
    quotes.forEach(function (q) { var d = (rr() - 0.49) * 0.004; q.p *= 1 + d; q.c += d * 100; q.c = clamp(q.c, -6, 6); });
    var c = screen.tex.image, g = c.getContext("2d"); drawScreen(g, c.width, c.height); screen.tex.needsUpdate = true;
    if (rr() < 0.25) { var cv = tickTex.image; drawTicker(cv.getContext("2d"), cv.width, cv.height); tickTex.needsUpdate = true; }
  }
  // the progress sign stands on a roof that the default overview camera can see, turned to face it
  var sign = null;
  function overviewCam() {
    var th = 0.24, ph = 1.64, r = 240, cam = new T.PerspectiveCamera(ctx.camera.fov || 40, 16 / 9, 1, 3000);
    cam.position.set(r * Math.sin(ph) * Math.sin(th), 70 + r * Math.cos(ph), r * Math.sin(ph) * Math.cos(th)); cam.lookAt(0, 70, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    return cam;
  }
  function pickSignRoof(cam) {
    var best = null, bs = -1e9, v = new T.Vector3();
    (plan.buildings || []).forEach(function (b) {
      if (b.special || b.helipad || b.h < 45 || b.h > 150) return;
      var t = b.tiers[b.tiers.length - 1];
      if (t.x1 - t.x0 < 16 || t.z1 - t.z0 < 12) return;
      v.set((t.x0 + t.x1) / 2, G + t.y1 + 6, (t.z0 + t.z1) / 2).project(cam);
      if (v.z > 1 || Math.abs(v.x) < 0.34 || Math.abs(v.x) > 0.8 || v.y < -0.05 || v.y > 0.6) return;
      var d = cam.position.distanceTo(_p.set((t.x0 + t.x1) / 2, t.y1, (t.z0 + t.z1) / 2));
      var s = v.y * 2 - d / 250 - Math.abs(Math.abs(v.x) - 0.55);
      if (s > bs) { bs = s; best = { b: b, t: t }; }
    });
    return best;
  }
  function drawSign(g, w, h, info) {
    info = info || (ctx.progress ? ctx.progress() : { overall: 0, floors: [] });
    var fl = info.floors || [], mast = fl.filter(function (f) { return f.mastered; }).length, pct = Math.round((info.overall || 0) * 100);
    g.fillStyle = "#0b1220"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#c9a24f"; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    g.textBaseline = "alphabetic"; g.textAlign = "left";
    g.fillStyle = "#f3d48a"; g.font = "600 70px " + K.SERIF; g.fillText("FINANCE NINJA", 38, 104);
    g.fillStyle = "#9fb3c8"; g.font = "600 28px " + K.SANS; g.fillText("CFA LEVEL I  ·  STUDY PROGRESS", 42, 148);
    g.fillStyle = "#dfe7f1"; g.font = "500 34px " + K.SANS; g.fillText(mast + " of " + (fl.length || 28) + " floors mastered", 42, 204);
    g.textAlign = "right"; g.fillStyle = "#ffffff"; g.font = "700 168px " + K.SANS; g.fillText(pct + "%", w - 36, 196);
    var n = fl.length || 28, x0 = 38, x1 = w - 38, y0 = 236, y1 = h - 34, sw = (x1 - x0) / n;
    for (var i = 0; i < n; i++) {
      var f = fl[i] || { c: "#556", p: 0 }, x = x0 + i * sw + 2, ww = sw - 4;
      g.globalAlpha = 0.22; g.fillStyle = f.c || "#556"; g.fillRect(x, y0, ww, y1 - y0);
      g.globalAlpha = 1; var hh = (y1 - y0) * clamp(f.p || 0, 0, 1); g.fillRect(x, y1 - hh, ww, hh);
      if (f.mastered) { g.fillStyle = "#ffffff"; g.fillRect(x, y0 - 6, ww, 4); }
    }
  }
  function buildSign() {
    var cam = overviewCam(), pick2 = pickSignRoof(cam); if (!pick2) return;
    var t = pick2.t, cx = (t.x0 + t.x1) / 2, cz = (t.z0 + t.z1) / 2, y = G + t.y1, W = 24, H = 8.5, R0 = 6.2; // R0 lifts the face clear of the rooftop plant
    var ry = Math.atan2(cam.position.x - cx, cam.position.z - cz);
    var tex = K.ctex(1024, 362, function (g, w, h) { drawSign(g, w, h); });
    var mtl = new T.MeshBasicMaterial({ map: tex }); ctx.glow.push({ m: mtl, day: 1.0, night: 1.55 });
    var p = [];
    [-1, 0, 1].forEach(function (s) { p.push(B(0.35, R0 + H, 0.35, s * W * 0.42, (R0 + H) / 2, -0.6, "#3a3f46"), rod([s * W * 0.42, 0, -3.2], [s * W * 0.42, R0 + H * 0.8, -0.6], 0.12, "#3a3f46", 6)); });
    [R0 - 0.2, R0 + H / 2, R0 + H].forEach(function (yy) { p.push(B(W, 0.25, 0.25, 0, yy, -0.6, "#3a3f46")); });
    p.push(B(W + 0.5, H + 0.5, 0.3, 0, R0 + H / 2, -0.3, "#15181d"), B(W + 0.6, 0.12, 1.2, 0, R0 - 0.2, 0.1, "#2a2e34"));
    K.xf(p, K.mat(cx, y, cz, 0, ry, 0)); scene.add(K.mesh(p, ctx.MAT.vcM, true, true));
    var pl = new T.Mesh(new T.PlaneGeometry(W, H), mtl); pl.position.set(cx, y + R0 + H / 2, cz); pl.rotation.y = ry; scene.add(pl);
    sign = { tex: tex, b: pick2.b, at: [cx, y + R0 + H / 2, cz] };
  }
  function redrawSign(info) {
    if (!sign) return;
    var c = sign.tex.image; drawSign(c.getContext("2d"), c.width, c.height, info); sign.tex.needsUpdate = true;
  }

  /* ---------------- the visitor lift: a glass car running up the west face of the tower ---------------- */
  var lift = null;
  function buildLift() {
    if (typeof ctx.base !== "function" || !ctx.NF) return;
    var EX = -(ctx.EX || 16.9), EZ = ctx.EZ || 2.6, ES = 3.2, NF = ctx.NF, H = ctx.TOPY + 7, steel = [], gl = [];
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { steel.push(B(0.26, H, 0.26, EX + c[0] * ES / 2, H / 2, EZ + c[1] * ES / 2, "#6b7583")); });
    for (var i = -1; i <= NF; i++) {
      var y = i < 0 ? 0.3 : ctx.base(i);
      steel.push(B(ES + 0.3, 0.14, 0.14, EX, y - 0.1, EZ + ES / 2, "#7d8794"), B(ES + 0.3, 0.14, 0.14, EX, y - 0.1, EZ - ES / 2, "#7d8794"), B(0.14, 0.14, ES, EX - ES / 2, y - 0.1, EZ, "#7d8794"));
      if (i >= 0 && i < NF) {
        var w = ctx.Wd(i), L = -EX - ES / 2 - w / 2;
        if (L > 0.2) { steel.push(B(L + 0.2, 0.45, 2.8, -(w / 2 + L / 2), y - 0.225, EZ, "#c4c6c9")); gl.push(B(L, 1.05, 0.05, -(w / 2 + L / 2), y + 0.52, EZ + 1.4), B(L, 1.05, 0.05, -(w / 2 + L / 2), y + 0.52, EZ - 1.4)); }
      }
    }
    steel.push(B(ES + 0.6, 0.6, ES + 0.6, EX, H, EZ, "#2f3640"));
    gl.push(B(0.05, H, ES, EX - ES / 2, H / 2, EZ), B(ES, H, 0.05, EX, H / 2, EZ + ES / 2), B(ES, H, 0.05, EX, H / 2, EZ - ES / 2));
    scene.add(K.mesh(steel, ctx.MAT.vcM, true, true));
    var gm = new T.Mesh(K.merge(gl.map(function (o) { o.c = "#ffffff"; return o; })), ctx.MAT.glassIn); gm.renderOrder = 3; scene.add(gm);
    var cab = new T.Group(), cp = [B(2.9, 0.18, 2.9, 0, 0.09, 0, "#22262d"), B(2.9, 0.2, 2.9, 0, 3.2, 0, "#22262d")];
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { cp.push(B(0.1, 3.1, 0.1, c[0] * 1.4, 1.62, c[1] * 1.4, "#c0c6cf")); });
    cp.push(B(2.6, 0.04, 0.05, 0, 1.0, 1.42, "#c0c6cf"), B(2.6, 0.04, 0.05, 0, 1.0, -1.42, "#c0c6cf"));
    cp = cp.concat(K.person({ x: -0.5, z: 0.3, ry: -PI / 2, arms: "phone" }), K.person({ x: 0.55, z: -0.5, ry: -PI / 2 + 0.5, arms: "down" }));
    cab.add(K.mesh(cp, ctx.MAT.vc, false, false));
    cab.add(K.mesh([B(2.2, 0.04, 2.2, 0, 3.08, 0, "#fff3d8")], ctx.MAT.vcE, false, false));
    cab.add(new T.Mesh(K.merge([B(2.8, 3, 0.04, 0, 1.6, 1.41), B(2.8, 3, 0.04, 0, 1.6, -1.41), B(0.04, 3, 2.8, -1.41, 1.6, 0)].map(function (o) { o.c = "#fff"; return o; })), ctx.MAT.glassIn));
    cab.position.set(EX, 0.3, EZ); scene.add(cab);
    lift = { cab: cab, y: 0.3, goal: 0.3, v: 0, wait: 3, floors: [0.3].concat(Array.from({ length: NF }, function (_, k) { return ctx.base(k); })) };
  }
  function updateLift(dt) {
    if (!lift) return;
    var L = lift;
    if (L.wait > 0) { L.wait -= dt; if (L.wait <= 0) { var g; do { g = pick(L.floors); } while (Math.abs(g - L.y) < 1); L.goal = g; } return; }
    var d = L.goal - L.y, vt = Math.sign(d) * Math.min(3.2, Math.sqrt(2 * 1.1 * Math.abs(d)));
    L.v += clamp(vt - L.v, -1.4 * dt, 1.4 * dt); L.y += L.v * dt;
    if (Math.abs(d) < 0.02) { L.y = L.goal; L.v = 0; L.wait = 4 + rr() * 6; }
    L.cab.position.y = L.y;
  }

  /* ---------------- hooks ---------------- */
  var acc = 0;
  M.setup = function (c) {
    ctx = c; scene = c.scene; U = c.U; K = c.kit; plan = c.city;
    if (!plan || !U || !plan.AV || !plan.ST) { M.dead = true; return; }
    var t0 = performance.now();
    PM = peopleMaterial();
    buildNetwork();
    spawnVehicles();
    catenary();
    buildTrains();
    buildBikes(); applyBikeTier();
    buildPeds(); applyPedTier();
    buildSignals();
    buildTickers();
    buildFurniture();
    buildBirds();
    lSpr = new Sprites(32);
    buildHeli();
    buildSteam();
    buildScreen();
    buildSign();
    buildLift();
    if (plan.staticPeople) plan.staticPeople.visible = false;
    // the reflection passes skip the small movers: people, riders, contact shadows, birds and steam
    var hide0 = ctx.hideRooms;
    ctx.hideRooms = function () {
      var r0 = hide0(), list = [].concat.apply([], pedCrowds.map(function (c) { return c.meshes(); })).concat(riders ? riders.meshes() : [], [blobs, birdIM, steam && steam.pts]).filter(Boolean), vis = list.map(function (o) { return o.visible; });
      list.forEach(function (o) { o.visible = false; });
      return function () { list.forEach(function (o, i) { o.visible = vis[i]; }); r0(); };
    };
    plan.lifeMs = Math.round(performance.now() - t0);
    ctx.api.heliTo = heliTo;
    // triangles drawn per instanced group, for the performance tests
    ctx.api.lifeTris = function () {
      var o = { total: 0 }, tri = function (g) { return (g.index ? g.index.count : g.attributes.position.count) / 3; };
      function add(k, m) { if (!m || !m.count) return; o[k] = [tri(m.geometry), m.count]; o.total += tri(m.geometry) * m.count; }
      vMeshes.forEach(function (v) { var k = v.list[0].t.id; add(k, v.im); add(k + "Lo", v.lo); add(k + "Win", v.wm); });
      pedCrowds.forEach(function (c, i) { add("ped" + i, c.hi.im); add("ped" + i + "Lo", c.lo.im); });
      if (riders) add("riders", riders.hi.im);
      return o;
    };
    ctx.api.life = function () {
      return { vehicles: vActive.length, all: veh.length, peds: pActive.length, bikes: bActive.length, trains: trains.length, signals: heads.length, tickers: tickers.length,
        heli: heli && { state: heli.state, x: +heli.g.position.x.toFixed(1), y: +heli.g.position.y.toFixed(1), z: +heli.g.position.z.toFixed(1), pad: heli.pad }, lift: lift && +lift.y.toFixed(1),
        sign: sign && sign.at, steam: steam && steam.em.length, waiting: pActive.filter(function (q) { return q.state === "wait"; }).length, crossing: pActive.filter(function (q) { return q.crossing && !q.gate; }).length, ms: plan.lifeMs, t: +simT.toFixed(1) };
    };
  };
  // jump the helicopter to a point of its flight (0..1), for camera tours and tests
  function heliTo(u) {
    if (!heli) return;
    heli.state = "fly"; heli.spin = 1; heli.s = clamp(u, 0, 1) * heli.len; heli.v = 25;
  }
  M.update = function (dt) {
    if (!veh.length && !peds.length) return;
    dt = Math.min(dt, 0.1);
    simT += dt;
    var day = U.day ? U.day.value : 1, night = U.lamps ? U.lamps.value : 1 - day;
    // fixed sub-steps keep the car-following stable when the frame rate drops
    acc += dt; var n = 0;
    while (acc >= 1 / 30 && n < 4) { simVehicles(1 / 30); simBikes(1 / 30); acc -= 1 / 30; n++; }
    if (n === 4) acc = 0;
    simTrains(dt);
    for (var i = 0; i < pActive.length; i++) stepPed(pActive[i], dt);
    var cm = ctx.camera; cm.updateMatrixWorld(); camP.setFromMatrixPosition(cm.matrixWorld);
    _vm.copy(cm.matrixWorld).invert(); _pm.multiplyMatrices(cm.projectionMatrix, _vm); FR.setFromProjectionMatrix(_pm);
    var nb = drawVehicles(night, day);
    drawTrainLights(night);
    vSpr.end();
    nb = drawBikes(nb);
    nb = drawPeds(nb);
    blobs.count = nb; blobs.instanceMatrix.needsUpdate = true;
    blobs.material.opacity = 0.18 + 0.4 * day;
    updateSignals(night);
    updateBirds(dt, day);
    lSpr.begin(); updateHeli(dt, night); lSpr.end();
    updateSteam(dt, day, night);
    if (tickTex) tickTex.offset.x = (tickTex.offset.x + dt * (ctx.reduced ? 0 : 2.4) / (2048 / 64 * 1.05)) % 1;
    updateScreen(dt);
    updateLift(dt);
  };
  M.tier = function () {
    applyVehicleTier(); applyBikeTier(); applyPedTier();
  };
  M.progress = function (info) { redrawSign(info); };

})();
