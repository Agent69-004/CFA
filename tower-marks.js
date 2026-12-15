/* Finance Ninja tower: landmarks and districts.
   Exchange Square (fountain, bull, metro entrances), the Ledger Exchange, the Ledger Reserve Bank with its dome,
   the Strongbox Savings & Trust vault bank, the Compound Towers with their skybridge, the Ledger Bridge, the marina
   and the container port, and the elevated Harbour Line with Exchange Square station. All names are invented.
   Runs after the ground (tower-city.js) and before the buildings (tower-build.js), so it can reserve land. */
(function () {
  "use strict";
  var T = window.THREE;
  if (!T) return;
  var M = { name: "marks", order: 25 };
  (window.FNTowerExt = window.FNTowerExt || []).push(M);

  var ctx, scene, U, K, CK, plan, Q = 1, G = 0.16;
  var seed = 1337;
  function rr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  var PI = Math.PI;

  /* ---------------- materials ---------------- */
  var floodU = { value: 0 }, winU = { value: 0 }, MK = {}, parts = {};
  var STONE_NOISE = [
    "float mh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }",
    "float mn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mh(i), mh(i + vec2(1., 0.)), f.x), mix(mh(i + vec2(0., 1.)), mh(i + vec2(1., 1.)), f.x), f.y); }",
  ].join("\n");
  /* Stone and painted steel: world-space grain so big surfaces never look flat, darker when wet, and warm
     floodlights from below after dark. */
  function monument(o) {
    var m = new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.7, metalness: 0 }, o.base || {}));
    var grain = (o.grain == null ? 0.22 : o.grain).toFixed(3), flood = (o.flood == null ? 1 : o.flood).toFixed(3);
    m.onBeforeCompile = function (sh) {
      sh.uniforms.u_flood = floodU; sh.uniforms.u_wet = U.wet;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWPm; varying vec3 vWNm;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWPm = (modelMatrix * vec4(transformed, 1.)).xyz; vWNm = normalize(mat3(modelMatrix) * objectNormal);");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWPm; varying vec3 vWNm; uniform float u_flood, u_wet;\n" + STONE_NOISE)
        .replace("#include <color_fragment>", [
          "#include <color_fragment>",
          "{ vec3 an = abs(vWNm); vec2 uv = an.y > max(an.x, an.z) ? vWPm.xz : (an.x > an.z ? vWPm.zy : vWPm.xy);",
          "  float sn = mn(uv * 0.45) * 0.5 + mn(uv * 2.1) * 0.3 + mn(uv * 9.) * 0.2;",
          "  diffuseColor.rgb *= 1. - " + grain + " + " + grain + " * 2. * sn;",
          "  diffuseColor.rgb *= 1. - 0.25 * u_wet; }",
        ].join("\n"))
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor *= 1. - 0.4 * u_wet;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1., 0.84, 0.62) * u_flood * " + flood + " * (0.16 + 0.42 * exp(-max(vWPm.y - 0.3, 0.) / 9.)) * (0.6 + 0.4 * max(vWNm.y, 0.) + 0.4 * (1. - abs(vWNm.y)));");
    };
    m.customProgramCacheKey = function () { return "mon" + grain + flood; };
    return m;
  }
  function makeMaterials() {
    MK.stone = monument({ base: { roughness: 0.66 } });
    MK.dark = monument({ base: { roughness: 0.42 }, grain: 0.12, flood: 0.5 });
    MK.paint = monument({ base: { roughness: 0.48, metalness: 0.25 }, grain: 0.04, flood: 0.8 });
    MK.copper = monument({ base: { roughness: 0.5, metalness: 0.3 }, grain: 0.3, flood: 0.9 });
    MK.metal = ctx.MAT.vcM;
    MK.plain = ctx.MAT.vc;
    MK.glow = new T.MeshBasicMaterial({ vertexColors: true });
    ctx.glow.push({ m: MK.glow, day: 1, night: 1.9 });
    MK.glass = new T.MeshStandardMaterial({ color: "#9fb8c9", metalness: 0.9, roughness: 0.06, transparent: true, opacity: 0.35, depthWrite: false });
    // windows: dark reflective glass by day, the vertex colour is the room light that shows after dusk
    MK.win = new T.MeshStandardMaterial({ color: "#1e262e", vertexColors: true, metalness: 0.6, roughness: 0.12 });
    MK.win.onBeforeCompile = function (sh) {
      sh.uniforms.u_win = winU;
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float u_win;")
        .replace("#include <color_fragment>", "")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor * (0.035 + 1.3 * u_win);");
    };
    MK.win.customProgramCacheKey = function () { return "markwin"; };
    ctx.reflective = ctx.reflective || []; ctx.reflective.push(MK.glass, MK.win);
    Object.keys(MK).forEach(function (k) { parts[k] = []; });
  }
  function add(k, p) { if (Array.isArray(p)) p.forEach(function (q) { parts[k].push(q); }); else parts[k].push(p); }
  function flush() {
    Object.keys(parts).forEach(function (k) {
      if (!parts[k].length) return;
      var me = K.mesh(parts[k], MK[k], k !== "glow" && k !== "glass", k !== "glow");
      if (k === "glass") me.renderOrder = 2;
      scene.add(me);
      parts[k] = [];
    });
  }

  /* ---------------- geometry helpers ---------------- */
  var B = function () { return K.B.apply(null, arguments); }, C = function () { return K.C.apply(null, arguments); };
  var up = new T.Vector3(0, 1, 0), zA = new T.Vector3(0, 0, 1);
  // a box from a to b (centre line), w across and h up
  function beam(a, b, w, h, col) {
    var A = new T.Vector3(a[0], a[1], a[2]), Bv = new T.Vector3(b[0], b[1], b[2]), d = Bv.clone().sub(A), L = d.length();
    var q = new T.Quaternion().setFromUnitVectors(zA, d.normalize());
    var m = new T.Matrix4().compose(A.add(Bv).multiplyScalar(0.5), q, new T.Vector3(1, 1, 1));
    return K.P(new T.BoxGeometry(w, h, L), col, m);
  }
  function rod(a, b, r, col, seg) {
    var A = new T.Vector3(a[0], a[1], a[2]), Bv = new T.Vector3(b[0], b[1], b[2]), d = Bv.clone().sub(A), L = d.length();
    var q = new T.Quaternion().setFromUnitVectors(up, d.normalize());
    return K.P(new T.CylinderGeometry(r, r, L, seg || 6), col, new T.Matrix4().compose(A.add(Bv).multiplyScalar(0.5), q, new T.Vector3(1, 1, 1)));
  }
  // a classical column: plinth, base, fluted shaft with a slight taper, capital and abacus
  function column(x, y, z, h, r, col, capCol) {
    var out = [], sh = h - 1.9;
    out.push(B(r * 2.5, 0.4, r * 2.5, x, y + 0.2, z, col));
    out.push(C(r * 1.2, r * 1.3, 0.35, x, y + 0.58, z, col, 24));
    var g = new T.CylinderGeometry(r * 0.86, r, sh, 48, 1, false), pa = g.attributes.position;
    for (var i = 0; i < pa.count; i++) {
      var px = pa.getX(i), pz = pa.getZ(i), a = Math.atan2(pz, px), k = 1 - 0.045 * Math.pow(Math.abs(Math.cos(a * 12)), 0.6);
      pa.setX(i, px * k); pa.setZ(i, pz * k);
    }
    g.computeVertexNormals();
    out.push(K.P(g, col, K.mat(x, y + 0.75 + sh / 2, z)));
    out.push(C(r * 1.3, r * 0.88, 0.75, x, y + 0.75 + sh + 0.37, z, capCol || col, 24));
    out.push(B(r * 2.7, 0.4, r * 2.7, x, y + h - 0.2, z, capCol || col));
    return out;
  }
  // turn a surface inside out (for tunnels seen from within)
  function inward(g) {
    var ix = g.index.array;
    for (var i = 0; i < ix.length; i += 3) { var t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    var n = g.attributes.normal.array; for (var j = 0; j < n.length; j++) n[j] = -n[j];
    return g;
  }
  function plane(w, h, x, y, z, ry, mat) {
    var me = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    me.position.set(x, y, z); me.rotation.y = ry || 0;
    scene.add(me);
    return me;
  }
  function carved(text, w, h, stone, opt) {
    opt = opt || {};
    return K.ctex(w, h, function (g) {
      g.fillStyle = stone; g.fillRect(0, 0, w, h);
      var fs = h * (opt.size || 0.56);
      g.font = (opt.weight || "500") + " " + fs + "px " + K.SERIF;
      try { g.letterSpacing = Math.round(fs * (opt.track || 0.18)) + "px"; } catch (e) {}
      g.textAlign = "center"; g.textBaseline = "middle";
      // incised letters: a dark cut with a light lower lip
      g.fillStyle = "rgba(255,255,255,0.35)"; g.fillText(text, w / 2, h * 0.53 + 2);
      g.fillStyle = opt.ink || "rgba(40,32,24,0.85)"; g.fillText(text, w / 2, h * 0.53);
    });
  }

  /* ---------------- textures ---------------- */
  function tradingTex() {
    return K.ctex(1024, 512, function (g, w, h) {
      var bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, "#2a2318"); bg.addColorStop(1, "#4a3a26");
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      // the big board at the back: index lines and prices
      g.fillStyle = "#070a10"; g.fillRect(40, 40, w - 80, 170);
      for (var k = 0; k < 3; k++) {
        g.strokeStyle = ["#36e58c", "#ff5a6a", "#ffb020"][k]; g.lineWidth = 3; g.beginPath();
        var x0 = 60 + k * 320, y = 140;
        for (var x = 0; x < 290; x += 6) { y += (rr() - 0.48) * 9; y = Math.max(60, Math.min(195, y)); if (!x) g.moveTo(x0 + x, y); else g.lineTo(x0 + x, y); }
        g.stroke();
      }
      g.font = "600 22px " + K.MONO; g.fillStyle = "#ffb020";
      ["LDX 4 812.40 ▲0.62%", "NJA 212.18 ▲1.94%", "KTN 88.02 ▼0.41%", "QNT 141.70 ▲0.35%"].forEach(function (s, i) { g.fillText(s, 60 + i * 235, 76); });
      // warm ceiling lights
      for (var cx = 40; cx < w; cx += 90) { var rg = g.createRadialGradient(cx, 236, 2, cx, 236, 40); rg.addColorStop(0, "rgba(255,230,180,0.9)"); rg.addColorStop(1, "rgba(255,230,180,0)"); g.fillStyle = rg; g.fillRect(cx - 40, 196, 80, 80); }
      // rows of trading desks with screens and traders
      for (var row = 0; row < 3; row++) {
        var yy = 290 + row * 72, sc = 0.7 + row * 0.2;
        for (var d = 20 + (row % 2) * 30; d < w - 20; d += 62 * sc) {
          g.fillStyle = "#15120e"; g.fillRect(d, yy + 30 * sc, 54 * sc, 12 * sc);
          for (var s = 0; s < 2; s++) {
            g.fillStyle = "#0b0f16"; g.fillRect(d + 4 * sc + s * 25 * sc, yy, 22 * sc, 16 * sc);
            g.fillStyle = ["#2ee07e", "#ff5468", "#59a6ff", "#ffc24a"][Math.floor(rr() * 4)]; g.globalAlpha = 0.85;
            g.fillRect(d + 6 * sc + s * 25 * sc, yy + 3 * sc, 18 * sc, 10 * sc); g.globalAlpha = 1;
          }
          if (rr() < 0.7) { g.fillStyle = ["#1d2433", "#2b2f3a", "#3a2a22", "#f2f0ea"][Math.floor(rr() * 4)]; g.fillRect(d + 18 * sc, yy + 18 * sc, 14 * sc, 22 * sc); g.fillStyle = "#c99a74"; g.beginPath(); g.arc(d + 25 * sc, yy + 14 * sc, 5 * sc, 0, 7); g.fill(); }
        }
      }
    });
  }
  function reliefTex() {
    // the pediment's sculpture: a seated figure holding scales, flanked by figures with ledgers and coins
    return K.ctex(1024, 256, function (g, w, h) {
      g.fillStyle = "#cfc3ae"; g.fillRect(0, 0, w, h);
      function fig(x, s, lean) {
        var gr = g.createLinearGradient(x - 30 * s, 0, x + 30 * s, 0); gr.addColorStop(0, "#efe6d6"); gr.addColorStop(1, "#a89a83");
        g.fillStyle = gr;
        g.beginPath(); g.ellipse(x, h - 70 * s, 26 * s, 60 * s, lean, 0, 7); g.fill();
        g.beginPath(); g.arc(x + lean * 40 * s, h - 140 * s, 13 * s, 0, 7); g.fill();
        g.beginPath(); g.ellipse(x + 20 * s, h - 20 * s, 44 * s, 16 * s, 0, 0, 7); g.fill();
      }
      fig(512, 1.45, 0); fig(380, 1.15, 0.25); fig(644, 1.15, -0.25); fig(260, 0.85, 0.5); fig(764, 0.85, -0.5); fig(160, 0.55, 0.9); fig(864, 0.55, -0.9);
      // the scales
      g.strokeStyle = "#8f816b"; g.lineWidth = 4; g.beginPath(); g.moveTo(470, 58); g.lineTo(554, 58); g.moveTo(512, 40); g.lineTo(512, 100); g.stroke();
      g.beginPath(); g.arc(470, 80, 14, 0, PI); g.arc(554, 80, 14, 0, PI); g.stroke();
      g.fillStyle = "rgba(0,0,0,0.08)"; for (var i = 0; i < 400; i++) g.fillRect(rr() * w, rr() * h, 2, 2);
    });
  }
  function flagTex(kind) {
    return K.ctex(256, 160, function (g, w, h) {
      if (kind === 0) { // the city flag: teal and gold with a ledger book
        g.fillStyle = "#11585a"; g.fillRect(0, 0, w, h); g.fillStyle = "#d9b24c"; g.fillRect(0, h * 0.42, w, h * 0.16);
        g.fillStyle = "#f4ecd8"; g.fillRect(w * 0.38, h * 0.22, w * 0.24, h * 0.56); g.fillStyle = "#11585a"; g.fillRect(w * 0.495, h * 0.22, w * 0.01, h * 0.56);
      } else if (kind === 1) { // Finance Ninja: the tower's own mark
        g.fillStyle = "#151a22"; g.fillRect(0, 0, w, h); K.drawLogo(g, w / 2, h / 2, h * 0.34, "#f0c76a");
      } else { // the exchange: deep red with a gold bull's head outline
        g.fillStyle = "#7c1f27"; g.fillRect(0, 0, w, h); g.strokeStyle = "#e8c46a"; g.lineWidth = 7;
        g.beginPath(); g.arc(w / 2, h * 0.58, h * 0.2, 0, 7); g.moveTo(w / 2 - h * 0.2, h * 0.5); g.quadraticCurveTo(w / 2 - h * 0.42, h * 0.32, w / 2 - h * 0.32, h * 0.16); g.moveTo(w / 2 + h * 0.2, h * 0.5); g.quadraticCurveTo(w / 2 + h * 0.42, h * 0.32, w / 2 + h * 0.32, h * 0.16); g.stroke();
      }
    });
  }

  /* ---------------- flags that wave ---------------- */
  var flagMats = [];
  function flag(x, y, z, ry, kind, poleH) {
    add("metal", C(0.09, 0.13, poleH, x, y + poleH / 2, z, "#c9ccd0", 8));
    add("metal", K.Sp(0.18, x, y + poleH + 0.1, z, "#d8b45a"));
    var m = new T.MeshStandardMaterial({ map: flagTex(kind), side: T.DoubleSide, roughness: 0.8 });
    m.onBeforeCompile = function (sh) {
      sh.uniforms.u_time = U.time;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float u_time;")
        .replace("#include <begin_vertex>", [
          "#include <begin_vertex>",
          "float fx = position.x + 1.6; float wv = sin(fx * 1.9 - u_time * 5.2 + position.y * 0.6) * 0.22 + sin(fx * 3.7 - u_time * 7.9) * 0.07;",
          "transformed.z += wv * smoothstep(0., 3.2, fx); transformed.y -= fx * fx * 0.02;",
        ].join("\n"))
        .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n{ float fx = position.x + 1.6; objectNormal = normalize(vec3(-cos(fx * 1.9 - u_time * 5.2 + position.y * 0.6) * 0.42 * smoothstep(0., 3.2, fx), 0., 1.)); }");
    };
    m.customProgramCacheKey = function () { return "flag"; };
    flagMats.push(m);
    var me = new T.Mesh(new T.PlaneGeometry(3.2, 2, 14, 4), m);
    me.position.set(x, y + poleH - 1.1, z); me.rotation.y = ry;
    me.translateX(1.65);
    me.castShadow = true;
    scene.add(me);
  }

  /* ---------------- Exchange Square: fountain, bull, metro entrances ---------------- */
  var JET_VS = [
    "attribute float aT; varying float vT; varying float vA; uniform float u_time;",
    "void main(){ vT = aT; vA = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; }",
  ].join("\n");
  var JET_FS = [
    "varying float vT; varying float vA; uniform float u_time; uniform float u_k;",
    "void main(){",
    " float s = fract(vT * 6. - u_time * 1.6 + vA * 0.5);",
    " float a = (0.35 + 0.65 * smoothstep(0.0, 0.5, s) * (1. - smoothstep(0.6, 1., s))) * (1. - smoothstep(0.82, 1., vT)) * u_k;",
    " gl_FragColor = vec4(vec3(0.82, 0.9, 1.0) * a, a);",
    " #include <tonemapping_fragment>",
    " #include <encodings_fragment>",
    "}",
  ].join("\n");
  var waterMat = null, jetMat = null;
  function fountain(cx, cz) {
    var y = G + 0.02;
    // basin: a granite rim, a lower step and the pool
    add("stone", C(9.6, 9.8, 0.25, cx, y + 0.12, cz, "#b9b2a6", 64));
    var rim = new T.TorusGeometry(9.05, 0.42, 8, 72); rim.rotateX(PI / 2); rim.scale(1, 1.6, 1);
    add("stone", K.P(rim, "#d6cfc3", K.mat(cx, y + 0.62, cz)));
    add("dark", C(8.7, 8.7, 0.5, cx, y + 0.25, cz, "#2c3a3e", 64));
    // tiers: pedestal, two bowls and a finial
    add("stone", C(1.1, 1.6, 2.4, cx, y + 1.2, cz, "#d2cabd", 24));
    var bowl = new T.LatheGeometry([new T.Vector2(0.2, 0), new T.Vector2(2.6, 0.35), new T.Vector2(3.4, 0.9), new T.Vector2(3.5, 1.05), new T.Vector2(3.2, 1.0), new T.Vector2(0.3, 0.6)], 40);
    add("stone", K.P(bowl, "#dcd4c6", K.mat(cx, y + 2.3, cz)));
    add("stone", C(0.45, 0.7, 1.6, cx, y + 4.1, cz, "#d2cabd", 16));
    add("stone", K.P(bowl.clone().scale(0.55, 0.7, 0.55), "#dcd4c6", K.mat(cx, y + 4.9, cz)));
    add("stone", C(0.18, 0.3, 1.2, cx, y + 6.0, cz, "#d2cabd", 12));
    // water surfaces with moving ripples
    waterMat = new T.MeshStandardMaterial({ color: "#1d4048", roughness: 0.04, metalness: 0.1, envMapIntensity: 1.3 });
    waterMat.onBeforeCompile = function (sh) {
      sh.uniforms.u_time = U.time;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWPw;").replace("#include <project_vertex>", "#include <project_vertex>\nvWPw = (modelMatrix * vec4(transformed, 1.)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWPw; uniform float u_time;")
        .replace("#include <normal_fragment_maps>", [
          "#include <normal_fragment_maps>",
          "{ vec2 q = vWPw.xz; float r = length(q - vec2(" + cx.toFixed(1) + "," + cz.toFixed(1) + "));",
          "  vec2 g = vec2(sin(q.x * 3.1 + u_time * 2.3) + sin(q.x * 1.3 - q.y * 2.2 + u_time * 1.7), cos(q.y * 2.9 - u_time * 2.1) + sin(r * 5. - u_time * 6.) * 1.4) * 0.07;",
          "  normal = normalize(normal + (viewMatrix * vec4(g.x, 0., g.y, 0.)).xyz); }",
        ].join("\n"));
    };
    waterMat.customProgramCacheKey = function () { return "fountainwater"; };
    var pool = new T.Mesh(new T.CircleGeometry(8.7, 64), waterMat); pool.rotation.x = -PI / 2; pool.position.set(cx, y + 0.56, cz); scene.add(pool);
    var b1 = new T.Mesh(new T.CircleGeometry(3.25, 40), waterMat); b1.rotation.x = -PI / 2; b1.position.set(cx, y + 3.3, cz); scene.add(b1);
    // jets: sixteen arcs from the rim to the middle and a plume, drawn as glowing streaks
    var pos = [], tt = [], uvs = [], idx = [];
    function arc(x0, z0, x1, z1, hgt, w) {
      var n = 24, base = pos.length / 3;
      for (var i = 0; i <= n; i++) {
        var t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, yy = y + 0.75 + hgt * 4 * t * (1 - t) + (0.6 - 0.75) * t;
        var dx = z1 - z0, dz = -(x1 - x0), l = Math.hypot(dx, dz) || 1; dx = dx / l * w; dz = dz / l * w;
        pos.push(x - dx, yy, z - dz, x + dx, yy, z + dz); tt.push(t, t); uvs.push(0, rr(), 1, rr());
        if (i) idx.push(base + i * 2 - 2, base + i * 2 - 1, base + i * 2, base + i * 2 - 1, base + i * 2 + 1, base + i * 2);
      }
    }
    for (var j = 0; j < 16; j++) { var a = j / 16 * PI * 2; arc(cx + Math.cos(a) * 8.6, cz + Math.sin(a) * 8.6, cx + Math.cos(a) * 3.8, cz + Math.sin(a) * 3.8, 2.6, 0.07); }
    for (var k = 0; k < 6; k++) { var a2 = k / 6 * PI * 2; arc(cx, cz, cx + Math.cos(a2) * 2.9, cz + Math.sin(a2) * 2.9, 3.2 + 2.6, 0.06); }
    var g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("aT", new T.Float32BufferAttribute(tt, 1)); g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2)); g.setIndex(idx);
    jetMat = new T.ShaderMaterial({ uniforms: { u_time: U.time, u_k: { value: 1 } }, vertexShader: JET_VS, fragmentShader: JET_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
    var jets = new T.Mesh(g, jetMat); jets.renderOrder = 4; scene.add(jets);
    // underwater lights for the evening
    for (var l = 0; l < 12; l++) { var a3 = l / 12 * PI * 2; add("glow", B(0.5, 0.06, 0.5, cx + Math.cos(a3) * 7.6, y + 0.53, cz + Math.sin(a3) * 7.6, "#9fd8ff")); }
    plan.foot.push({ x0: cx - 10, x1: cx + 10, z0: cz - 10, z1: cz + 10, k: 0.25, soft: 3 });
  }
  // a charging bull in bronze, built from rounded masses
  function bull(cx, cz, ry) {
    var p = [], BR = "#6b4a2c", BD = "#4e3420", HN = "#d9c08a";
    function S(r, x, y, z, sx, sy, sz, c) { p.push(K.Sp(r, x, y, z, c || BR, sx, sy, sz, 18)); }
    // plinth
    add("stone", B(6.6, 1.2, 3.4, cx, G + 0.6, cz, "#4a4c50"));
    var y0 = G + 1.2;
    S(1, 0.6, y0 + 1.75, 0, 1.55, 0.95, 0.95); // chest and shoulders
    S(1, -1.1, y0 + 1.65, 0, 1.35, 0.85, 0.85); // body
    S(1, -2.1, y0 + 1.6, 0, 0.85, 0.8, 0.8, BD); // haunches
    S(0.75, 0.9, y0 + 2.55, 0, 1.0, 0.55, 0.75); // hump
    S(0.7, 2.25, y0 + 1.45, 0, 0.75, 0.62, 0.55); // head, lowered to charge
    S(0.42, 2.85, y0 + 1.05, 0, 0.55, 0.48, 0.45, BD); // muzzle
    [-1, 1].forEach(function (s) {
      var horn = new T.TorusGeometry(0.62, 0.11, 6, 12, PI * 0.75); horn.rotateY(PI / 2); horn.rotateX(s * 0.5);
      p.push(K.P(horn, HN, K.mat(2.15, y0 + 1.95, s * 0.55, 0, 0, s * 0.3)));
      p.push(K.Sp(0.16, 2.0, y0 + 1.85, s * 0.6, BD, 1.2, 0.6, 1, 8)); // ears
    });
    // legs, mid-stride
    [[1.0, 0.5, -0.5], [1.4, -0.5, 0.35], [-1.9, 0.5, 0.45], [-2.3, -0.5, -0.3]].forEach(function (l) {
      p.push(K.C(0.26, 0.17, 1.5, l[0], y0 + 0.78, l[1] * 0.9, BR, 8, 0, l[2]));
      p.push(K.C(0.15, 0.18, 0.18, l[0] - Math.sin(l[2]) * 0.75, y0 + 0.08, l[1] * 0.9, BD, 8));
    });
    // tail, swishing
    p.push(rod([-2.9, y0 + 2.0, 0], [-3.5, y0 + 2.6, 0.3], 0.07, BR, 6), K.Sp(0.16, -3.55, y0 + 2.65, 0.32, BD));
    var m = new T.Matrix4().compose(new T.Vector3(cx, 0, cz), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new T.Vector3(1, 1, 1));
    K.xf(p, m);
    add("metal", p);
    plan.foot.push({ x0: cx - 3.5, x1: cx + 3.5, z0: cz - 2, z1: cz + 2, k: 0.3, soft: 2 });
  }
  function metroSign() {
    return K.ctex(256, 256, function (g, w, h) {
      g.fillStyle = "#0f6b68"; g.beginPath(); g.moveTo(40, 8); g.arcTo(248, 8, 248, 248, 34); g.arcTo(248, 248, 8, 248, 34); g.arcTo(8, 248, 8, 8, 34); g.arcTo(8, 8, 248, 8, 34); g.fill();
      g.strokeStyle = "#ffffff"; g.lineWidth = 16; g.lineCap = "round";
      g.beginPath(); g.moveTo(70, 190); g.bezierCurveTo(70, 90, 186, 166, 186, 66); g.stroke();
      g.beginPath(); g.moveTo(110, 200); g.bezierCurveTo(110, 120, 226, 176, 220, 90); g.stroke();
      g.fillStyle = "#f3d27a"; g.beginPath(); g.arc(70, 66, 16, 0, 7); g.fill();
    });
  }
  function metroEntrance(cx, cz, signMat) {
    // a glass canopy over stairs going down
    var y = G + 0.02;
    add("dark", B(3.6, 0.5, 9, cx - 2.5, y + 0.25, cz, "#3c4045"), B(3.6, 0.5, 9, cx + 2.5, y + 0.25, cz, "#3c4045"));
    add("plain", B(4.4, 0.02, 9, cx, y + 0.01, cz, "#0d0f12"));
    for (var s = 0; s < 7; s++) add("plain", B(4.4, 0.06, 0.32, cx, y - s * 0.02 + 0.03, cz - 4.2 + s * 1.3, "#1b1e22"));
    add("metal", B(0.12, 3, 0.12, cx - 2.3, y + 1.6, cz - 4.4, "#2b3036"), B(0.12, 3, 0.12, cx + 2.3, y + 1.6, cz - 4.4, "#2b3036"), B(0.12, 3, 0.12, cx - 2.3, y + 1.6, cz + 4.4, "#2b3036"), B(0.12, 3, 0.12, cx + 2.3, y + 1.6, cz + 4.4, "#2b3036"));
    add("metal", B(5.2, 0.18, 9.6, cx, y + 3.15, cz, "#2b3036"));
    add("glass", B(5.0, 0.06, 9.4, cx, y + 3.28, cz, "#ffffff"));
    add("glass", B(0.05, 2.4, 8.6, cx - 2.3, y + 1.8, cz, "#ffffff"), B(0.05, 2.4, 8.6, cx + 2.3, y + 1.8, cz, "#ffffff"));
    // sign on a post, lit inside
    add("metal", C(0.08, 0.08, 4.2, cx + 3.2, y + 2.1, cz + 4.6, "#2b3036", 8));
    var sg = new T.Mesh(new T.BoxGeometry(1.1, 1.1, 0.12), [signMat, signMat, signMat, signMat, signMat, signMat]);
    sg.position.set(cx + 3.2, y + 4.6, cz + 4.6); scene.add(sg);
    plan.foot.push({ x0: cx - 3, x1: cx + 3.6, z0: cz - 5, z1: cz + 5, k: 0.2, soft: 2 });
  }
  function square() {
    fountain(0, 72);
    bull(-21, 56, 0.55);
    var sm = new T.MeshStandardMaterial({ map: metroSign(), emissive: new T.Color("#ffffff"), emissiveMap: null, emissiveIntensity: 0.25, roughness: 0.4 });
    sm.emissiveMap = sm.map; ctx.glow.push({ m: sm, day: 0.25, night: 1.4 });
    metroEntrance(-28, 104, sm); metroEntrance(28, 104, sm);
    // planters and benches around the fountain
    for (var k = 0; k < 8; k++) {
      var a = k / 8 * PI * 2 + PI / 8, x = Math.cos(a) * 15, z = 72 + Math.sin(a) * 15;
      add("stone", B(2.6, 0.55, 2.6, x, G + 0.3, z, "#a59d91"));
      plan.trees.push([x, z, 0.85, 0, true]);
      var bx = Math.cos(a + PI / 8) * 13.5, bz = 72 + Math.sin(a + PI / 8) * 13.5, br = -(a + PI / 8) + PI / 2;
      add("plain", B(2.4, 0.1, 0.6, bx, G + 0.47, bz, "#8a6a4a", br), B(0.12, 0.45, 0.5, bx - Math.cos(br) * 1.0, G + 0.24, bz + Math.sin(br) * 1.0, "#2f3338", br), B(0.12, 0.45, 0.5, bx + Math.cos(br) * 1.0, G + 0.24, bz - Math.sin(br) * 1.0, "#2f3338", br));
      // a backrest on the side away from the fountain, so people sit facing the water
      var ox = Math.cos(a + PI / 8) * 0.27, oz = Math.sin(a + PI / 8) * 0.27;
      add("plain", B(2.4, 0.36, 0.06, bx + ox, G + 0.8, bz + oz, "#8a6a4a", br),
        B(0.08, 0.42, 0.06, bx + ox - Math.cos(br) * 1.0, G + 0.72, bz + oz + Math.sin(br) * 1.0, "#2f3338", br),
        B(0.08, 0.42, 0.06, bx + ox + Math.cos(br) * 1.0, G + 0.72, bz + oz - Math.sin(br) * 1.0, "#2f3338", br));
    }
    // dark granite bands across the paving, centred on the fountain
    var A = new CK.Acc();
    for (var i = -3; i <= 3; i++) A.top(-39.5, 72 + i * 6 - 0.35, 39.5, 72 + i * 6 + 0.35, G + 0.024, 1 / 6, 0.62);
    for (var j = -6; j <= 6; j++) A.top(j * 6 - 0.35, 45.6, j * 6 + 0.35, 113.4, G + 0.025, 1 / 6, 0.62);
    var gm = CK.MT.granite.clone(); gm.polygonOffset = true; gm.polygonOffsetFactor = -1; gm.polygonOffsetUnits = -1;
    gm.onBeforeCompile = CK.MT.granite.onBeforeCompile; gm.customProgramCacheKey = CK.MT.granite.customProgramCacheKey;
    var me = new T.Mesh(A.geo(), gm); me.receiveShadow = true; scene.add(me);
    // flags along the plaza's south edge
    flag(-12, G, 110, PI / 2, 0, 10); flag(0, G, 110, PI / 2, 1, 10); flag(12, G, 110, PI / 2, 2, 10);
  }

  /* ---------------- the Ledger Exchange (faces east onto the square) ---------------- */
  function exchange() {
    var S0 = "#ddd3c1", S1 = "#cfc4b0", S2 = "#e8e0d0";
    var xF = -66, x0 = -138, xw = -76, z0 = 50, z1 = 110, zc = 80;
    var st = 7, rise = 0.26, ys = G + st * rise; // stylobate top
    // steps across the front and the podium
    for (var s = 0; s < st; s++) add("stone", B(5.5 - s * 0.785 + 0.02, rise, 60, xF + (5.5 - s * 0.785) / 2, G + rise * (s + 0.5), zc, s % 2 ? S1 : S2));
    add("stone", B(xF - x0, ys - G, z1 - z0, (xF + x0) / 2, (ys + G) / 2, zc, S1));
    // cheek walls by the steps
    add("stone", B(6.2, 2.4, 2.2, xF + 2.6, G + 1.2, z0 + 1.1, S0), B(6.2, 2.4, 2.2, xF + 2.6, G + 1.2, z1 - 1.1, S0));
    // portico columns
    var colH = 15.7, xc = -70;
    for (var i = 0; i < 8; i++) add("stone", column(xc, ys, zc + (i - 3.5) * 6.4, colH, 0.85, S2, S0));
    // corner piers of the hall and side walls
    var yT = ys + colH; // top of capitals
    add("stone", B(xw - x0, yT - ys, z1 - z0, (xw + x0) / 2, (ys + yT) / 2, zc, S0));
    // pilasters and tall windows on the side walls
    for (var px = x0 + 4; px <= xw - 3; px += 6.4) {
      [z0 - 0.35, z1 + 0.35].forEach(function (pz) { add("stone", B(1.4, yT - ys, 0.7, px, (ys + yT) / 2, pz, S2)); });
    }
    for (var wx = x0 + 7.2; wx < xw - 3; wx += 6.4) {
      [[z0 - 0.06, PI], [z1 + 0.06, 0]].forEach(function (q) {
        add("win", B(3.2, 8.6, 0.06, wx, ys + 8.2, q[0], "#e9b86c"));
        for (var m = 0; m < 3; m++) add("dark", B(3.4, 0.14, 0.14, wx, ys + 4 + m * 4.2, q[0] + (q[1] ? -0.04 : 0.04), "#2a2520"));
        add("dark", B(0.12, 8.6, 0.14, wx, ys + 8.2, q[0] + (q[1] ? -0.04 : 0.04), "#2a2520"));
        add("stone", B(4.2, 0.4, 0.5, wx, ys + 3.7, q[0], S2), B(4.0, 0.9, 0.5, wx, ys + 13.1, q[0], S2));
      });
    }
    // rusticated base courses
    for (var r = 0; r < 4; r++) add("stone", B(xw - x0 + 1.0, 0.12, z1 - z0 + 1.0, (xw + x0) / 2, ys + 0.8 + r * 0.9, zc, "#b8ad99"));
    // the trading floor window behind the columns, glowing, with bronze mullions
    var tt = tradingTex(), tm = new T.MeshBasicMaterial({ map: tt, toneMapped: true });
    ctx.glow.push({ m: tm, day: 0.85, night: 1.6 });
    plane(44, 10.4, xw + 0.06, ys + 8.4, zc, PI / 2, tm);
    for (var mz = -22; mz <= 22; mz += 4.4) add("dark", B(0.3, 10.6, 0.22, xw + 0.2, ys + 8.4, zc + mz, "#3a2f22"));
    for (var my = 0; my <= 2; my++) add("dark", B(0.3, 0.22, 44.4, xw + 0.2, ys + 3.2 + my * 5.2, zc, "#3a2f22"));
    // three bronze doors below
    [-10, 0, 10].forEach(function (dz) {
      add("dark", B(0.3, 2.6, 4.2, xw + 0.15, ys + 1.3, zc + dz, "#5a4026"));
      add("stone", B(0.6, 0.5, 5.2, xw + 0.3, ys + 2.85, zc + dz, S2));
    });
    // portico ceiling and entablature: architrave, frieze with the name, cornice
    add("stone", B(xF - xw + 1.2, 0.6, z1 - z0 - 2, (xF + xw) / 2 - 0.6, yT + 0.3, zc, S1));
    var a0 = yT, a1 = a0 + 1.5, f1 = a1 + 1.9, c1 = f1 + 0.9;
    add("stone", B(xF - x0 + 0.4, a1 - a0, z1 - z0 + 0.4, (xF + x0) / 2 + 0.2, (a0 + a1) / 2, zc, S2));
    add("stone", B(xF - x0, f1 - a1, z1 - z0, (xF + x0) / 2, (a1 + f1) / 2, zc, S0));
    add("stone", B(xF - x0 + 1.8, c1 - f1, z1 - z0 + 1.8, (xF + x0) / 2 + 0.9, (f1 + c1) / 2, zc, S2));
    // dentils under the cornice
    for (var dz = z0 + 0.5; dz < z1; dz += 1.1) add("stone", B(0.5, 0.35, 0.5, xF + 0.35, f1 - 0.18, dz, S2));
    var fr = new T.MeshStandardMaterial({ map: carved("THE LEDGER EXCHANGE", 1600, 96, "#ddd3c1"), roughness: 0.7 });
    plane(46, 1.7, xF + 0.02, (a1 + f1) / 2, zc, PI / 2, fr);
    // the pediment with its sculpture
    var ph = 7.4, hw = (z1 - z0) / 2;
    var sh = new T.Shape(); sh.moveTo(-hw - 0.9, 0); sh.lineTo(hw + 0.9, 0); sh.lineTo(0, ph); sh.closePath();
    var pg = new T.ExtrudeGeometry(sh, { depth: xF - xw + 0.9, bevelEnabled: false });
    pg.rotateY(PI / 2); // extrude along +x
    add("stone", K.P(pg, S0, K.mat(xw - 0.9, c1, zc)));
    var tri = new T.BufferGeometry(), tw = hw - 1.6, th = ph - 1.5;
    tri.setAttribute("position", new T.Float32BufferAttribute([0, 0, tw, 0, 0, -tw, 0, th, 0], 3));
    tri.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2)); tri.computeVertexNormals();
    var rm = new T.MeshStandardMaterial({ map: reliefTex(), roughness: 0.75 });
    var tme = new T.Mesh(tri, rm); tme.position.set(xF + 0.06, c1 + 0.55, zc); scene.add(tme);
    // raking cornices
    add("stone", beam([xF + 0.5, c1 + 0.2, zc - hw - 1.2], [xF + 0.5, c1 + ph + 0.35, zc], 1.4, 0.8, S2));
    add("stone", beam([xF + 0.5, c1 + 0.2, zc + hw + 1.2], [xF + 0.5, c1 + ph + 0.35, zc], 1.4, 0.8, S2));
    // the roof: a lead-grey gable over the portico and a glazed lantern over the trading floor
    add("stone", B(xw - x0 - 4, 1.0, z1 - z0 - 4, (xw + x0) / 2, c1 + 0.5, zc, "#8f8a82"));
    for (var bz = z0 + 1.5; bz <= z1 - 1.5; bz += 1.2) [x0 + 0.8].forEach(function (bx) { add("stone", C(0.18, 0.22, 1.1, bx, c1 + 0.55, bz, S2, 8)); });
    var lx0 = x0 + 12, lx1 = xw - 10, lz0 = z0 + 14, lz1 = z1 - 14;
    add("glass", B(lx1 - lx0, 3.2, lz1 - lz0, (lx0 + lx1) / 2, c1 + 2.6, zc, "#ffffff"));
    add("glow", B(lx1 - lx0 - 1, 0.1, lz1 - lz0 - 1, (lx0 + lx1) / 2, c1 + 1.05, zc, "#f3cf8a"));
    for (var rx = lx0; rx <= lx1 + 0.01; rx += (lx1 - lx0) / 8) add("dark", B(0.2, 3.3, lz1 - lz0 + 0.2, rx, c1 + 2.6, zc, "#2c2f33"));
    // flags on the stylobate corners
    flag(xF + 1.2, ys, z0 + 3, 0, 2, 13); flag(xF + 1.2, ys, z1 - 3, 0, 0, 13);
    plan.foot.push({ x0: x0, x1: xF + 5, z0: z0, z1: z1 });
    return { x: (x0 + xF) / 2, z: zc };
  }

  /* ---------------- the Ledger Reserve Bank (faces west onto the square, dome on top) ---------------- */
  function reserveBank() {
    var S0 = "#d8d0c2", S1 = "#c9c0b0", S2 = "#e6dfd2", RU = "#b9ae9b";
    var x0 = 68, x1 = 136, z0 = 50, z1 = 110, zc = 80, xc = 102;
    var yb = G + 7.4, ym = G + 22, yc = ym + 2.4;
    // rusticated base with banded courses on the west and south fronts
    add("stone", B(x1 - x0, yb - G, z1 - z0, (x0 + x1) / 2, (G + yb) / 2, zc, RU));
    for (var r = 0; r < 10; r++) {
      var yy = G + 0.35 + r * 0.72;
      add("stone", B(0.12, 0.58, z1 - z0 + 0.24, x0 - 0.06, yy, zc, S1), B(x1 - x0 + 0.24, 0.58, 0.12, (x0 + x1) / 2, yy, z1 + 0.06, S1));
    }
    // arched ground-floor windows
    for (var wz = z0 + 5; wz <= z1 - 5; wz += 6) if (Math.abs(wz - zc) > 8) add("win", B(0.1, 2.6, 2.0, x0 - 0.12, G + 3.6, wz, "#e2b36c"));
    for (var wx = x0 + 5; wx <= x1 - 5; wx += 6) add("win", B(2.0, 2.6, 0.1, wx, G + 3.6, z1 + 0.12, "#e2b36c"));
    // main storey with giant engaged columns and tall windows
    add("stone", B(x1 - x0 - 1, ym - yb, z1 - z0 - 1, (x0 + x1) / 2, (yb + ym) / 2, zc, S0));
    for (var cz = z0 + 2; cz <= z1 - 2; cz += 6) if (Math.abs(cz - zc) > 9) add("stone", column(x0 - 0.1, yb, cz, ym - yb, 0.7, S2, S0).map(function (p) { return p; }));
    for (var cx = x0 + 4; cx <= x1 - 2; cx += 6) add("stone", column(cx, yb, z1 + 0.1, ym - yb, 0.7, S2, S0));
    for (var gz = z0 + 5; gz <= z1 - 5; gz += 6) if (Math.abs(gz - zc) > 9) { add("win", B(0.1, 8.2, 2.4, x0 + 0.42, yb + 6.6, gz, "#f0c27c")); add("dark", B(0.08, 8.2, 0.12, x0 + 0.36, yb + 6.6, gz, "#3d3a35"), B(0.08, 0.12, 2.4, x0 + 0.36, yb + 4.4, gz, "#3d3a35"), B(0.08, 0.12, 2.4, x0 + 0.36, yb + 8.4, gz, "#3d3a35")); add("stone", B(0.5, 0.6, 3.4, x0 + 0.2, yb + 11.1, gz, S2)); }
    for (var gx = x0 + 7; gx <= x1 - 5; gx += 6) { add("win", B(2.4, 8.2, 0.1, gx, yb + 6.6, z1 - 0.42, "#f0c27c")); add("dark", B(0.12, 8.2, 0.08, gx, yb + 6.6, z1 - 0.36, "#3d3a35"), B(2.4, 0.12, 0.08, gx, yb + 4.4, z1 - 0.36, "#3d3a35"), B(2.4, 0.12, 0.08, gx, yb + 8.4, z1 - 0.36, "#3d3a35")); add("stone", B(3.4, 0.6, 0.5, gx, yb + 11.1, z1 - 0.2, S2)); }
    // the entrance portico on the west: four columns, steps and a pediment
    var pxF = 62.5;
    for (var s = 0; s < 6; s++) { var sh0 = 1.7 - s * 0.28; add("stone", B(0.52, sh0, 22 + s * 0.4, pxF - (s + 0.5) * 0.5, G + sh0 / 2, zc, s % 2 ? S1 : S2)); }
    add("stone", B(x0 - pxF + 0.5, 1.7, 22, (x0 + pxF) / 2, G + 0.85, zc, S1));
    [-7.2, -2.4, 2.4, 7.2].forEach(function (dz) { add("stone", column(pxF + 1.4, G + 1.7, zc + dz, ym - G - 1.7, 0.85, S2, S0)); });
    add("stone", B(x0 - pxF + 1, 2.4, 20, (x0 + pxF) / 2, ym + 1.2, zc, S2));
    var sh = new T.Shape(); sh.moveTo(-11, 0); sh.lineTo(11, 0); sh.lineTo(0, 4.6); sh.closePath();
    var pg = new T.ExtrudeGeometry(sh, { depth: x0 - pxF + 1.5, bevelEnabled: false }); pg.rotateY(PI / 2);
    add("stone", K.P(pg, S0, K.mat(pxF - 0.5, yc, zc)));
    add("dark", B(0.3, 6.8, 5.2, x0 + 0.1, G + 1.7 + 3.4, zc, "#4c3a26"));
    var fr = new T.MeshStandardMaterial({ map: carved("LEDGER RESERVE BANK", 1400, 96, "#e6dfd2"), roughness: 0.7 });
    plane(19, 1.3, pxF - 0.45, ym + 1.2, zc, -PI / 2, fr);
    // entablature, cornice and balustrade all round
    add("stone", B(x1 - x0 + 0.8, 2.4, z1 - z0 + 0.8, (x0 + x1) / 2, ym + 1.2, zc, S2));
    add("stone", B(x1 - x0 + 2, 0.6, z1 - z0 + 2, (x0 + x1) / 2, yc + 0.3, zc, S0));
    var by = yc + 0.6;
    add("stone", B(x1 - x0 + 1.4, 0.2, 0.6, (x0 + x1) / 2, by + 1.05, z1 + 0.4, S2), B(0.6, 0.2, z1 - z0 + 1.4, x0 - 0.4, by + 1.05, zc, S2));
    add("stone", B(x1 - x0 + 1.4, 0.2, 0.6, (x0 + x1) / 2, by + 1.05, z0 - 0.4, S2), B(0.6, 0.2, z1 - z0 + 1.4, x1 + 0.4, by + 1.05, zc, S2));
    if (Q > 0.5) {
      for (var bx = x0; bx <= x1; bx += 0.9) { add("stone", C(0.14, 0.2, 0.95, bx, by + 0.48, z1 + 0.4, S2, 6), C(0.14, 0.2, 0.95, bx, by + 0.48, z0 - 0.4, S2, 6)); }
      for (var bz = z0; bz <= z1; bz += 0.9) { add("stone", C(0.14, 0.2, 0.95, x0 - 0.4, by + 0.48, bz, S2, 6), C(0.14, 0.2, 0.95, x1 + 0.4, by + 0.48, bz, S2, 6)); }
    }
    // roof, drum with columns and windows, dome, lantern and finial
    add("plain", B(x1 - x0 - 2, 0.4, z1 - z0 - 2, (x0 + x1) / 2, yc + 0.8, zc, "#7c7a76"));
    var dy = yc + 1, R = 12.5;
    add("stone", C(R + 1.6, R + 1.8, 1.4, xc, dy + 0.7, zc, S1, 48));
    add("stone", C(R, R, 8.2, xc, dy + 1.4 + 4.1, zc, S0, 48));
    for (var k = 0; k < 20; k++) {
      var a = k / 20 * PI * 2, cxk = xc + Math.cos(a) * (R + 0.55), czk = zc + Math.sin(a) * (R + 0.55);
      add("stone", C(0.45, 0.5, 7.4, cxk, dy + 1.4 + 3.7, czk, S2, 10));
      var wa = a + PI / 20;
      add("win", K.P(new T.PlaneGeometry(1.6, 4.4), "#f4cd8a", K.mat(xc + Math.cos(wa) * (R + 0.02), dy + 5.4, zc + Math.sin(wa) * (R + 0.02), 0, PI / 2 - wa, 0)));
    }
    add("stone", C(R + 1.1, R + 1.1, 0.9, xc, dy + 10.05, zc, S2, 48));
    var dome = new T.SphereGeometry(R + 0.4, 48, 20, 0, PI * 2, 0, PI / 2); dome.scale(1, 1.08, 1);
    add("copper", K.P(dome, "#6fa892", K.mat(xc, dy + 10.4, zc)));
    for (var rb = 0; rb < 16; rb++) {
      // a quarter ring in the vertical plane through the dome's axis
      var ra = rb / 16 * PI * 2, g2 = new T.TorusGeometry(R + 0.45, 0.16, 4, 24, PI / 2); g2.scale(1, 1.08, 1);
      add("copper", K.P(g2, "#5d917d", K.mat(xc, dy + 10.4, zc, 0, ra, 0)));
    }
    var ly = dy + 10.4 + (R + 0.4) * 1.08;
    add("stone", C(2.4, 2.6, 3.8, xc, ly + 1.6, zc, S2, 16));
    for (var lk = 0; lk < 8; lk++) { var la = lk / 8 * PI * 2; add("glow", K.P(new T.PlaneGeometry(0.9, 2.2), "#ffd690", K.mat(xc + Math.cos(la) * 2.42, ly + 1.7, zc + Math.sin(la) * 2.42, 0, PI / 2 - la, 0))); }
    var ld = new T.SphereGeometry(2.8, 20, 8, 0, PI * 2, 0, PI / 2);
    add("copper", K.P(ld, "#6fa892", K.mat(xc, ly + 3.5, zc)));
    add("metal", C(0.12, 0.2, 3.4, xc, ly + 7.6, zc, "#d8b45a", 8), K.Sp(0.45, xc, ly + 6.2, zc, "#d8b45a"));
    flag(x0 + 2, yc + 1, z0 + 2, PI, 0, 9); flag(x0 + 2, yc + 1, z1 - 2, PI, 0, 9);
    plan.foot.push({ x0: pxF - 1, x1: x1, z0: z0, z1: z1 });
    plan.aviation.push([xc, ly + 9.6, zc]);
    return { top: ly + 9.3 };
  }

  /* ---------------- Strongbox Savings & Trust: a granite vault with a round door ---------------- */
  function vaultBank() {
    var x0 = 64, x1 = 118, z0 = -22, z1 = 11, xc = 91, H = 26, D = "#3b3f45", D2 = "#2c3035";
    var cy = G + 6.4, R = 4.6, FD = 2.2; // the round opening and the depth of the front wall
    add("dark", B(x1 - x0, H, z1 - FD - z0, xc, G + H / 2, (z0 + z1 - FD) / 2, D));
    // the front wall is a slab with a round hole in it, so the vault behind can be seen
    var fs = new T.Shape(); fs.moveTo(x0 - xc, 0); fs.lineTo(x1 - xc, 0); fs.lineTo(x1 - xc, H); fs.lineTo(x0 - xc, H); fs.closePath();
    var hole = new T.Path(); hole.absarc(0, cy - G, R, 0, PI * 2, true); fs.holes.push(hole);
    add("dark", K.P(new T.ExtrudeGeometry(fs, { depth: FD, bevelEnabled: false, curveSegments: 40 }), D, K.mat(xc, G, z1 - FD)));
    // vertical fins on the street fronts, slit windows between
    for (var fx = x0 + 1.5; fx <= x1 - 1.4; fx += 3) {
      if (Math.abs(fx - xc) < 9.5) continue;
      add("dark", B(0.9, H - 2, 0.5, fx, G + (H - 2) / 2 + 1, z1 + 0.25, D2));
      if (fx + 1.5 < x1 - 1) add("win", B(0.5, 9, 0.06, fx + 1.5, G + 17, z1 + 0.04, "#f0b867"));
    }
    for (var fz = z0 + 1.5; fz <= z1 - 1.4; fz += 3) { add("dark", B(0.5, H - 2, 0.9, x0 - 0.25, G + (H - 2) / 2 + 1, fz, D2)); add("win", B(0.06, 9, 0.5, x0 - 0.04, G + 17, fz + 1.5, "#f0b867")); }
    add("dark", B(x1 - x0 + 1.4, 1.4, z1 - z0 + 1.4, xc, G + H - 0.7, (z0 + z1) / 2, "#4a4e55"));
    add("dark", B(x1 - x0 + 0.6, 0.8, z1 - z0 + 0.6, xc, G + 0.4, (z0 + z1) / 2, "#24272b"));
    // portal: a stepped square frame around the round opening
    var PF = R + 1.6, PC = "#565b62";
    add("dark", B(2 * PF + 1.4, 1.4, 1.4, xc, cy + PF, z1 + 0.7, PC), B(1.4, 2 * PF + 1.4, 1.4, xc - PF, cy, z1 + 0.7, PC), B(1.4, 2 * PF + 1.4, 1.4, xc + PF, cy, z1 + 0.7, PC));
    add("dark", B(2 * PF + 1.4, 0.5, 2.4, xc, G + 0.25, z1 + 1.2, PC));
    var ring = new T.TorusGeometry(R + 0.3, 0.45, 12, 64);
    add("metal", K.P(ring, "#9aa0a6", K.mat(xc, cy, z1 + 0.25)));
    // the lining of the opening and the vault room behind: a back wall of deposit boxes, lit warm
    add("metal", K.P(inward(new T.CylinderGeometry(R, R, FD + 0.1, 48, 1, true)), "#8d9299", K.mat(xc, cy, z1 - FD / 2, PI / 2, 0, 0)));
    var inside = new T.Mesh(new T.PlaneGeometry(2 * R + 2, 2 * R + 2), new T.MeshBasicMaterial({ map: K.ctex(256, 256, function (g, w, h) {
      var rg = g.createRadialGradient(128, 140, 8, 128, 128, 150); rg.addColorStop(0, "#ffe7b4"); rg.addColorStop(0.5, "#c8904e"); rg.addColorStop(1, "#2c1d10");
      g.fillStyle = rg; g.fillRect(0, 0, w, h);
      for (var j = 0; j < 9; j++) for (var k = 0; k < 11; k++) {
        g.fillStyle = "rgba(70,44,22,0.55)"; g.fillRect(14 + j * 26, 16 + k * 21, 23, 18);
        g.fillStyle = "rgba(255,236,190,0.55)"; g.fillRect(15 + j * 26, 17 + k * 21, 21, 15);
        g.fillStyle = "rgba(60,36,18,0.8)"; g.fillRect(24 + j * 26, 23 + k * 21, 3, 3);
      }
      g.fillStyle = "rgba(40,24,12,0.65)"; g.fillRect(0, 226, w, 30);
    }) }));
    inside.position.set(xc, cy, z1 - FD + 0.04); scene.add(inside);
    ctx.glow.push({ m: inside.material, day: 0.8, night: 1.5 });
    // the door: a thick polished disc, swung open outwards on its hinge, with bolts, rings and a wheel
    var door = [], th = 1.3;
    door.push(C(R - 0.05, R - 0.05, th, 0, 0, 0, "#b8bdc3", 64, PI / 2));
    [R - 0.7, R - 2.0].forEach(function (rr2) { var tg = new T.TorusGeometry(rr2, 0.13, 6, 64); door.push(K.P(tg, "#8d9299", K.mat(0, 0, th / 2 + 0.04))); });
    for (var b2 = 0; b2 < 16; b2++) { var a2 = b2 / 16 * PI * 2; door.push(rod([Math.cos(a2) * (R - 0.15), Math.sin(a2) * (R - 0.15), 0], [Math.cos(a2) * (R + 0.45), Math.sin(a2) * (R + 0.45), 0], 0.2, "#d0d4d8", 10)); }
    var wheel = new T.TorusGeometry(1.3, 0.12, 8, 40); door.push(K.P(wheel, "#d8b45a", K.mat(0, 0, th / 2 + 0.65)));
    for (var sp = 0; sp < 6; sp++) { var sa = sp / 6 * PI * 2; door.push(rod([0, 0, th / 2 + 0.65], [Math.cos(sa) * 1.3, Math.sin(sa) * 1.3, th / 2 + 0.65], 0.07, "#d8b45a", 6)); }
    door.push(C(0.4, 0.4, 0.7, 0, 0, th / 2 + 0.35, "#d8b45a", 16, PI / 2));
    // the back: a mechanism plate and the bars that drive the bolts
    door.push(C(1.6, 1.6, 0.3, 0, 0, -th / 2 - 0.15, "#a2a7ad", 32, PI / 2));
    for (var mb = 0; mb < 8; mb++) { var ma = mb / 8 * PI * 2; door.push(rod([Math.cos(ma) * 1.4, Math.sin(ma) * 1.4, -th / 2 - 0.2], [Math.cos(ma) * (R - 0.5), Math.sin(ma) * (R - 0.5), -th / 2 - 0.2], 0.14, "#c9ced3", 6)); }
    [-1, 1].forEach(function (s2) { door.push(B(1.4, 0.7, 0.8, R + 0.2, s2 * 2.2, 0, "#8d9299")); });
    var ang = 1.25, hx = xc + R + 0.4, hz = z1 + 0.75;
    add("metal", C(0.45, 0.45, 2 * R + 0.6, hx, cy, hz, "#8d9299", 16));
    var hinge = new T.Matrix4().compose(new T.Vector3(hx, cy, hz), new T.Quaternion().setFromEuler(new T.Euler(0, ang, 0)), new T.Vector3(1, 1, 1));
    K.xf(door, new T.Matrix4().makeTranslation(-(R + 0.4), 0, 0)); K.xf(door, hinge);
    add("metal", door);
    // forecourt, name in bronze letters and two lanterns
    add("dark", B(30, 0.12, 6.2, xc, G + 0.06, z1 + 3.6, "#3a3c40"));
    var nm = new T.MeshStandardMaterial({ map: K.ctex(1024, 160, function (g, w, h) {
      g.fillStyle = "#3b3f45"; g.fillRect(0, 0, w, h);
      g.font = "600 86px " + K.SERIF; g.textAlign = "center"; g.textBaseline = "middle";
      try { g.letterSpacing = "16px"; } catch (e) {}
      var gr = g.createLinearGradient(0, 30, 0, 120); gr.addColorStop(0, "#f3d48a"); gr.addColorStop(1, "#a9792f");
      g.fillStyle = gr; g.fillText("STRONGBOX", w / 2, 64);
      g.font = "500 28px " + K.SANS; try { g.letterSpacing = "8px"; } catch (e) {}
      g.fillText("SAVINGS & TRUST  ·  EST. 1909", w / 2, 132);
    }), roughness: 0.45, metalness: 0.4, emissive: new T.Color("#ffffff"), emissiveIntensity: 0.0 });
    nm.emissiveMap = nm.map; ctx.glow.push({ m: nm, day: 0.0, night: 0.5 });
    plane(20, 3.1, xc, G + 19.6, z1 + 1.45, 0, nm);
    [-10.5, 10.5].forEach(function (dx) {
      add("metal", C(0.1, 0.14, 3.6, xc + dx, G + 1.8, z1 + 1.4, "#3a2c1a", 8));
      add("glow", B(0.55, 0.8, 0.55, xc + dx, G + 3.9, z1 + 1.4, "#ffd08a"));
      add("metal", C(0.05, 0.45, 0.35, xc + dx, G + 4.45, z1 + 1.4, "#3a2c1a", 4));
    });
    plan.foot.push({ x0: x0, x1: x1, z0: z0, z1: z1 + 1 });
    plan.foot.push({ x0: xc - 8, x1: xc + 12, z0: z1 + 1, z1: 26, k: 0.001 }); // keep trees and lamps clear of the door
    plan.reserved.push({ x0: x0 - 2, x1: x1 + 2, z0: z0 - 2, z1: 20.6 });
  }

  /* ---------------- the Compound Towers and their skybridge ---------------- */
  var BRIDGE_FLOOR = 6.2 + 15 * 3.9;
  function compound() {
    var y0 = 0, pod = 6.2 + 2 * 3.9 + 1.2, top = 6.2 + 26 * 3.9 + 1.2, crown = top + 2 * 3.9 + 1.2;
    [[8, 40], [60, 92]].forEach(function (xs, i) {
      var l = { x0: xs[0], x1: xs[1], z0: -250, z1: -214 };
      plan.special.push(Object.assign({ style: "glass", helipad: i === 0, h: crown, tiers: [
        { x0: l.x0, x1: l.x1, z0: l.z0, z1: l.z1, y0: 0, y1: pod, st: "dark" },
        { x0: l.x0 + 2.5, x1: l.x1 - 2.5, z0: l.z0 + 2.5, z1: l.z1 - 2.5, y0: pod, y1: top, st: "glass" },
        { x0: l.x0 + 5, x1: l.x1 - 5, z0: l.z0 + 5, z1: l.z1 - 5, y0: top, y1: crown, st: "dark" },
      ] }, l));
      plan.reserved.push({ x0: l.x0 - 1, x1: l.x1 + 1, z0: l.z0 - 1, z1: l.z1 + 1 });
    });
    // the skybridge: a glazed steel truss between the towers
    var bx0 = 40 - 2.5, bx1 = 60 + 2.5, zc = -232, w = 9, yb = G + BRIDGE_FLOOR - 0.6, h = 4.6;
    add("dark", B(bx1 - bx0, 0.7, w, (bx0 + bx1) / 2, yb, zc, "#2d3238"));
    add("dark", B(bx1 - bx0, 0.5, w, (bx0 + bx1) / 2, yb + h, zc, "#2d3238"));
    add("glass", B(bx1 - bx0, h - 0.5, 0.06, (bx0 + bx1) / 2, yb + h / 2, zc - w / 2 + 0.1, "#ffffff"), B(bx1 - bx0, h - 0.5, 0.06, (bx0 + bx1) / 2, yb + h / 2, zc + w / 2 - 0.1, "#ffffff"));
    add("glow", B(bx1 - bx0 - 1, 0.08, w - 2, (bx0 + bx1) / 2, yb + h - 0.3, zc, "#fff1d6"));
    add("plain", B(bx1 - bx0, 0.05, w - 0.4, (bx0 + bx1) / 2, yb + 0.37, zc, "#8b7d6a"));
    [-1, 1].forEach(function (s) {
      var z = zc + s * (w / 2 + 0.1);
      for (var k = 0; k < 6; k++) {
        var xa = bx0 + 1 + k * (bx1 - bx0 - 2) / 6, xb = xa + (bx1 - bx0 - 2) / 6;
        add("metal", beam([xa, yb + 0.3, z], [xb, yb + h - 0.2, z], 0.22, 0.22, "#5e666f"));
        add("metal", B(0.25, h, 0.25, xa, yb + h / 2, z, "#5e666f"));
      }
    });
    plan.foot.push({ x0: 8, x1: 92, z0: -250, z1: -214, k: 0.001 });
    return { y: yb + h / 2 };
  }

  /* ---------------- the Ledger Bridge: a steel tied arch across the river ---------------- */
  function deckY(z) { return z < 132 || z > 246 ? 0.08 : 0.08 + 3.4 * Math.sin(PI * (z - 132) / 114); }
  function bridge(bx) {
    var A = { asp: new CK.Acc(), pav: new CK.Acc(), pnt: new CK.Acc() };
    var zA = 132, zB = 246, n = 57, x0 = bx - 6, x1 = bx + 6, sw = 3;
    for (var i = 0; i < n; i++) {
      var za = zA + (zB - zA) * i / n, zb = zA + (zB - zA) * (i + 1) / n, ya = deckY(za), yb = deckY(zb), s = 1 / 7;
      A.asp.quad([x0, ya, za], [x0, yb, zb], [x1, yb, zb], [x1, ya, za], [x0 * s, za * s], [x0 * s, zb * s], [x1 * s, zb * s], [x1 * s, za * s], 1, 1, 1, 1);
      [[x0 - sw, x0], [x1, x1 + sw]].forEach(function (q) {
        A.pav.quad([q[0], ya + 0.18, za], [q[0], yb + 0.18, zb], [q[1], yb + 0.18, zb], [q[1], ya + 0.18, za], [q[0] / 4, za / 4], [q[0] / 4, zb / 4], [q[1] / 4, zb / 4], [q[1] / 4, za / 4], 1, 1, 1, 1);
      });
      // kerbs facing the road
      A.pav.quad([x0, ya, za], [x0, yb, zb], [x0, yb + 0.18, zb], [x0, ya + 0.18, za], [0, 0], [1, 0], [1, 0.05], [0, 0.05], 0.8, 0.8, 0.8, 0.8);
      A.pav.quad([x1, ya, za], [x1, ya + 0.18, za], [x1, yb + 0.18, zb], [x1, yb, zb], [0, 0], [0, 0.05], [1, 0.05], [1, 0], 0.8, 0.8, 0.8, 0.8);
      // centre line, dashed
      if (i % 2 === 0) A.pnt.quad([bx - 0.08, ya + 0.012, za], [bx - 0.08, yb + 0.012, zb], [bx + 0.08, yb + 0.012, zb], [bx + 0.08, ya + 0.012, za], [0.5, 0], [0.5, 1], [0.55, 1], [0.55, 0], 2, 2, 2, 2);
      // parapets and the deck edge girders
      var pa = [x0 - sw - 0.15, ya + 0.6, za], pb = [x0 - sw - 0.15, yb + 0.6, zb];
      add("paint", beam(pa, pb, 0.3, 0.9, "#2f6f73"), beam([x1 + sw + 0.15, ya + 0.6, za], [x1 + sw + 0.15, yb + 0.6, zb], 0.3, 0.9, "#2f6f73"));
      add("paint", beam([bx, ya - 0.8, za], [bx, yb - 0.8, zb], 2 * (6 + sw), 1.4, "#2a5e62"));
    }
    var mA = new T.Mesh(A.asp.geo(), CK.MT.asphalt); mA.receiveShadow = true; scene.add(mA);
    var mP = new T.Mesh(A.pav.geo(), CK.MT.pavers); mP.receiveShadow = true; scene.add(mP);
    var mL = new T.Mesh(A.pnt.geo(), CK.MT.paint); mL.renderOrder = 1; scene.add(mL);
    // abutments down to the water and the walls along the ramps over the promenades
    [[132, 150], [236, 246]].forEach(function (r) {
      for (var z = r[0]; z < r[1]; z += 2) add("stone", B(2 * (6 + sw) + 0.6, deckY(z + 1) + 0.6, 2, bx, (deckY(z + 1) - 0.6) / 2 + 0.05, z + 1, "#9a948a"));
    });
    [151.5, 234.5].forEach(function (pz) { var top = deckY(pz) - 1.5, bot = -3.4; add("stone", B(2 * (6 + sw) + 3, top - bot, 6, bx, (top + bot) / 2, pz, "#8f897f")); });
    // two arch ribs, hangers and wind bracing
    var zs = 151, ze = 235, zm = (zs + ze) / 2, ys = deckY(zs) + 0.2, ya2 = deckY(zm) + 21, xr = [x0 - 0.2, x1 + 0.2];
    function archY(z) { var t = (z - zm) / (ze - zm); return ys + (ya2 - ys) * (1 - t * t); }
    var seg = 28;
    xr.forEach(function (x) {
      for (var k = 0; k < seg; k++) {
        var za = zs + (ze - zs) * k / seg, zb = zs + (ze - zs) * (k + 1) / seg;
        add("paint", beam([x, archY(za), za], [x, archY(zb), zb], 1.1, 1.5, "#2f6f73"));
      }
      for (var hz = zs + 4.2; hz < ze - 2; hz += 4.2) add("metal", rod([x, archY(hz) - 0.6, hz], [x, deckY(hz) + 0.2, hz], 0.07, "#c3c8cd", 5));
      // a string of lights along the rib
      for (var lz = zs + 1.5; lz < ze - 1; lz += 3) add("glow", K.Sp(0.18, x, archY(lz) + 0.85, lz, "#ffe7b8", 1, 1, 1, 6));
    });
    for (var bz = zm - 30; bz <= zm + 30; bz += 7.5) {
      var yy = archY(bz);
      if (yy - deckY(bz) < 7) continue;
      add("paint", beam([xr[0], yy, bz], [xr[1], yy, bz], 0.6, 0.8, "#2a5e62"));
      if (bz + 7.5 <= zm + 30) { add("paint", beam([xr[0], yy, bz], [xr[1], archY(bz + 7.5), bz + 7.5], 0.35, 0.35, "#2a5e62"), beam([xr[1], yy, bz], [xr[0], archY(bz + 7.5), bz + 7.5], 0.35, 0.35, "#2a5e62")); }
    }
    // lamp posts on both sidewalks
    for (var pz = zA + 6; pz < zB - 2; pz += 14) [x0 - sw + 0.4, x1 + sw - 0.4].forEach(function (px) {
      var y = deckY(pz) + 0.18;
      add("metal", C(0.07, 0.1, 5.2, px, y + 2.6, pz, "#2c3138", 8));
      add("glow", K.Sp(0.28, px, y + 5.3, pz, "#ffe2b0", 1, 1, 1, 8));
    });
    plan.foot.push({ x0: x0 - sw - 1, x1: x1 + sw + 1, z0: zA, z1: zB, k: 0.001, soft: 1 });
    return { z: zm };
  }

  /* ---------------- harbour: the marina on the north bank and the container port ---------------- */
  function boat(x, z, ry, kind) {
    var p = [], L = kind === 2 ? 14 : 9 + rr() * 4, W = L * 0.32, hull = kind === 1 ? "#f2f2ee" : rr() < 0.5 ? "#1f3550" : "#f4f1ea";
    p.push(B(L * 0.72, 1.3, W, -L * 0.1, 0, 0, hull));
    var bow = new T.CylinderGeometry(W * 0.707, 0.02, L * 0.32, 4, 1); bow.rotateY(PI / 4); bow.rotateZ(PI / 2); bow.scale(1, 1.3 / W, 1);
    p.push(K.P(bow, hull, K.mat(L * 0.42, 0, 0)));
    p.push(B(L * 0.72 + 0.1, 0.18, W + 0.08, -L * 0.1, -0.45, 0, "#8b2b2b"));
    p.push(B(L * 0.5, 0.08, W - 0.3, -L * 0.05, 0.66, 0, "#b89a72"));
    if (kind === 1) { // a sailing boat
      p.push(B(L * 0.26, 0.7, W * 0.6, -L * 0.12, 1.0, 0, "#f6f5f0"));
      p.push(C(0.08, 0.1, L * 1.25, L * 0.05, L * 0.62, 0, "#d9dcdf", 6), rod([L * 0.05, 1.6, 0], [-L * 0.35, 1.6, 0], 0.06, "#d9dcdf"));
    } else {
      p.push(B(L * 0.34, 1.1, W * 0.78, -L * 0.12, 1.2, 0, "#f6f5f0"), B(L * 0.3, 0.5, W * 0.74, -L * 0.1, 1.95, 0, "#20262d"));
      if (kind === 2) p.push(B(L * 0.22, 0.8, W * 0.6, -L * 0.16, 2.5, 0, "#f6f5f0"));
    }
    K.xf(p, new T.Matrix4().compose(new T.Vector3(x, plan.RIVER.y + 0.55, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new T.Vector3(1, 1, 1)));
    add("plain", p);
  }
  function marina() {
    var wy = plan.RIVER.y + 0.25, x0 = 170, x1 = 400, zN = plan.RIVER.n;
    // a long floating walkway along the wall, fingers out into the river, ramps down from the promenade
    add("plain", B(x1 - x0, 0.45, 3, (x0 + x1) / 2, wy, zN + 2.2, "#8c7a62"));
    for (var px = x0 + 10; px < x1; px += 46) {
      add("plain", B(3, 0.45, 26, px, wy, zN + 3.7 + 13, "#8c7a62"));
      for (var fz = zN + 8; fz < zN + 29; fz += 6.5) [-1, 1].forEach(function (s) {
        add("plain", B(9, 0.4, 1.4, px + s * 6, wy, fz, "#8c7a62"));
        add("metal", C(0.18, 0.18, 2.6, px + s * 10.6, wy + 0.4, fz, "#5a5e63", 6));
        if (rr() < 0.82) boat(px + s * 7, fz + 3.25, s > 0 ? 0 : PI, rr() < 0.45 ? 1 : rr() < 0.2 ? 2 : 0);
      });
      add("metal", C(0.18, 0.18, 2.6, px, wy + 0.4, zN + 29.5, "#5a5e63", 6));
      add("glow", K.Sp(0.2, px, wy + 1.85, zN + 29.5, "#9df0b0", 1, 1, 1, 6));
    }
    [x0 + 4, x1 - 4].forEach(function (rx) { add("metal", beam([rx, G + 0.3, zN - 3], [rx, wy + 0.3, zN + 3.5], 1.4, 0.15, "#6b6f74")); });
    // a harbour master's lookout on the promenade
    var hx = x0 - 8, hz = zN - 6.5;
    add("plain", B(6, 3.2, 5, hx, G + 1.6, hz, "#e8e4da"), B(4.2, 2.2, 3.6, hx, G + 4.3, hz, "#2d3640"), B(6.6, 0.3, 5.6, hx, G + 3.35, hz, "#3b4550"), B(4.8, 0.3, 4.2, hx, G + 5.55, hz, "#3b4550"));
    add("glow", B(4.25, 1.2, 3.65, hx, G + 4.5, hz, "#cfe7ff"));
    flag(hx + 2.6, G + 5.7, hz, 0, 0, 5);
    plan.foot.push({ x0: hx - 3.2, x1: hx + 3.2, z0: hz - 2.7, z1: hz + 2.7 });
  }
  function port() {
    // the container yard on a far-bank block, two ship-to-shore cranes on the quay and a ship alongside
    var blk = plan.blocks.filter(function (b) { return b.kind === "lot" && b.farBank && b.x0 < -500 && b.x1 > -500 && b.z0 < 270; })[0];
    if (blk) {
      blk.kind = "landmark";
      var yx0 = blk.x0 + plan.SW + 1, yx1 = blk.x1 - plan.SW - 1, yz0 = blk.z0 + plan.SW + 1, yz1 = blk.z1 - plan.SW - 1;
      var cols = ["#b5452f", "#2f6fae", "#d9a62b", "#3f8a55", "#8a8f96", "#c96a2a", "#6a3f8a", "#e6e2d8"];
      var boxes = [];
      // stacks in blocks of 5 bays by 6 rows, with driving lanes between the blocks and the odd empty slot
      var NB = 4, NR = 5, bayX = 6.4, rowZ = 2.6, laneX = 4.5, laneZ = 5, blockW = NB * bayX + laneX, blockD = NR * rowZ + laneZ;
      for (var bx0 = yx0 + 4; bx0 + NB * bayX < yx1 - 2; bx0 += blockW) for (var bz0 = yz0 + 4; bz0 + NR * rowZ < yz1 - 14; bz0 += blockD) {
        var bh = 1 + Math.floor(rr() * 3);
        for (var bi = 0; bi < NB; bi++) for (var bj = 0; bj < NR; bj++) {
          var hgt = Math.max(0, Math.min(4, bh + Math.floor(rr() * 3) - 1));
          if (rr() < 0.08) hgt = 0;
          for (var k = 0; k < hgt; k++) boxes.push(B(6.06, 2.55, 2.44, bx0 + bi * bayX + bayX / 2, G + 1.3 + k * 2.6, bz0 + bj * rowZ + rowZ / 2, cols[Math.floor(rr() * cols.length)]));
        }
        // a gantry crane straddling every other block
        if (rr() < 0.4) {
          var gx = bx0 + NB * bayX / 2, gz0 = bz0 - 1.2, gz1 = bz0 + NR * rowZ + 1.2, gh = 14;
          [bx0 - 1.2, bx0 + NB * bayX + 1.2].forEach(function (lx) { add("paint", B(0.7, gh, 0.7, lx, G + gh / 2, gz0, "#d9a62b"), B(0.7, gh, 0.7, lx, G + gh / 2, gz1, "#d9a62b"), B(0.8, 0.8, gz1 - gz0 + 1, lx, G + 0.4, (gz0 + gz1) / 2, "#d9a62b")); });
          add("paint", B(NB * bayX + 3.2, 1.1, 1.0, gx, G + gh, gz0, "#d9a62b"), B(NB * bayX + 3.2, 1.1, 1.0, gx, G + gh, gz1, "#d9a62b"), B(3, 1.6, gz1 - gz0, gx + (rr() - 0.5) * 16, G + gh + 0.4, (gz0 + gz1) / 2, "#b5452f"));
        }
      }
      add("plain", boxes);
      add("plain", B(yx1 - yx0, 8, 12, (yx0 + yx1) / 2, G + 4, yz1 - 6, "#a9a49a"), B(yx1 - yx0 + 0.6, 0.5, 12.6, (yx0 + yx1) / 2, G + 8.2, yz1 - 6, "#6b6f74"));
      plan.foot.push({ x0: yx0, x1: yx1, z0: yz0, z1: yz1, k: 0.25 });
    }
    // the ship
    var sx = -545, sz = plan.RIVER.s - 11, L = 120, Wd = 19, sy = plan.RIVER.y;
    var ship = [];
    ship.push(B(L, 7, Wd, sx, sy + 1.6, sz, "#23262b"), B(L, 2.6, Wd + 0.1, sx, sy - 1.2, sz, "#8b2b2b"), B(L + 0.2, 0.5, Wd + 0.2, sx, sy + 5.2, sz, "#d8d4cc"));
    var bow = new T.CylinderGeometry(Wd * 0.707, 0.2, 16, 4, 1); bow.rotateY(PI / 4); bow.rotateZ(PI / 2); bow.scale(1, 7 / Wd, 1);
    ship.push(K.P(bow, "#23262b", K.mat(sx + L / 2 + 8, sy + 1.6, sz)));
    ship.push(B(14, 14, Wd - 2, sx - L / 2 + 10, sy + 12, sz, "#f2f0ea"), B(16, 1.2, Wd + 2, sx - L / 2 + 10, sy + 18.4, sz, "#f2f0ea"), C(1.3, 1.6, 7, sx - L / 2 + 4, sy + 13, sz, "#b5452f", 12));
    add("plain", ship);
    add("glow", B(0.1, 1.2, Wd - 3, sx - L / 2 + 17.06, sy + 17, sz, "#dfeaff"));
    var cc = ["#b5452f", "#2f6fae", "#d9a62b", "#3f8a55", "#8a8f96", "#e6e2d8"], cn = [];
    for (var cx = sx - L / 2 + 22; cx < sx + L / 2 - 8; cx += 6.4) for (var cz = sz - 7.3; cz <= sz + 7.4; cz += 2.45) {
      var h2 = 1 + Math.floor(rr() * 4);
      for (var k2 = 0; k2 < h2; k2++) cn.push(B(6.1, 2.55, 2.4, cx, sy + 6.7 + k2 * 2.6, cz, cc[Math.floor(rr() * cc.length)]));
    }
    add("plain", cn);
    // cranes: portal legs on the quay, a boom reaching over the ship
    [-575, -505].forEach(function (cx2) {
      var qz = plan.RIVER.s + 1.5, legs = [[cx2 - 7, qz], [cx2 + 7, qz], [cx2 - 7, qz + 7.5], [cx2 + 7, qz + 7.5]], CC = "#2f6fae";
      legs.forEach(function (l) { add("paint", B(1.2, 34, 1.2, l[0], G + 17, l[1], CC)); });
      add("paint", B(16, 2.2, 1.6, cx2, G + 34, qz, CC), B(16, 2.2, 1.6, cx2, G + 34, qz + 7.5, CC), B(1.6, 2.2, 9, cx2 - 7, G + 12, qz + 3.75, CC), B(1.6, 2.2, 9, cx2 + 7, G + 12, qz + 3.75, CC));
      add("paint", B(4.5, 2.6, 62, cx2, G + 36.4, qz - 14, "#e6e2d8"), B(7, 5, 8, cx2, G + 40.2, qz + 6, "#e6e2d8"));
      add("paint", beam([cx2, G + 37, qz - 44], [cx2, G + 50, qz + 3.5], 0.5, 0.5, CC), beam([cx2, G + 50, qz + 3.5], [cx2, G + 37, qz + 16], 0.5, 0.5, CC), B(1.5, 14, 1.5, cx2, G + 43, qz + 3.5, CC));
      add("metal", rod([cx2, G + 35.3, qz - 30], [cx2, G + 15, qz - 30], 0.05, "#2a2a2a"), B(3, 0.6, 6.2, cx2, G + 14.7, qz - 30, "#d9a62b"));
      plan.aviation.push([cx2, G + 51, qz + 3.5]);
    });
    plan.foot.push({ x0: -600, x1: -480, z0: plan.RIVER.s, z1: plan.RIVER.s + 10, k: 0.001 });
  }

  /* ---------------- the Harbour Line: an elevated railway along the north bank ---------------- */
  function railway() {
    var zc = 140.25, w = 8.4, y = G + 8.6, X = plan.X_MAX, st0 = 60, st1 = 152;
    var span = 30, D = "#a8a59f", Dd = "#8f8c86";
    for (var x = -X; x < X; x += span) {
      var xa = x, xb = Math.min(X, x + span), mid = (xa + xb) / 2;
      add("stone", B(xb - xa, 1.4, w, mid, y - 0.7, zc, D));
      add("stone", B(xb - xa, 0.9, 0.3, mid, y + 0.45, zc - w / 2 + 0.15, Dd), B(xb - xa, 0.9, 0.3, mid, y + 0.45, zc + w / 2 - 0.15, Dd));
      // piers on the lawn, a T head under the deck
      add("stone", B(1.6, y - 1.4 - G, 2.4, xa, (y - 1.4 + G) / 2, zc, D), B(1.8, 0.8, w - 0.6, xa, y - 1.8, zc, Dd));
      // catenary masts
      add("metal", C(0.11, 0.13, 6.2, xa, y + 3.1, zc - w / 2 + 0.55, "#5a5f66", 6), B(0.12, 0.12, 5.6, xa, y + 5.9, zc - 1.6, "#5a5f66"));
    }
    // track bed, rails and the overhead wires
    add("plain", B(2 * X, 0.25, w - 0.8, 0, y + 0.12, zc, "#5b564f"));
    [-1.95, 1.95].forEach(function (tz) {
      [-0.72, 0.72].forEach(function (o) { add("metal", B(2 * X, 0.16, 0.08, 0, y + 0.33, zc + tz + o, "#a7adb3")); });
      add("metal", B(2 * X, 0.03, 0.03, 0, y + 5.7, zc + tz, "#2b2f35"));
    });
    // Exchange Square station: platforms, canopy on ribs, stairs down to the promenade, name boards
    var sw = 16, sz = zc;
    add("stone", B(st1 - st0, 1.0, 3.6, (st0 + st1) / 2, y + 0.5, sz - w / 2 - 1.6, D), B(st1 - st0, 1.0, 3.6, (st0 + st1) / 2, y + 0.5, sz + w / 2 + 1.6, D));
    add("plain", B(st1 - st0, 0.06, 0.4, (st0 + st1) / 2, y + 1.03, sz - w / 2 + 0.3, "#e6c43c"), B(st1 - st0, 0.06, 0.4, (st0 + st1) / 2, y + 1.03, sz + w / 2 - 0.3, "#e6c43c"));
    for (var rx = st0; rx <= st1; rx += 6.5) {
      [-1, 1].forEach(function (s) { add("metal", B(0.3, 5.2, 0.3, rx, y + 3.6, sz + s * (sw / 2 - 0.4), "#3b4148")); });
      var pts = [];
      for (var k = 0; k <= 10; k++) { var t = k / 10; pts.push([rx, y + 6.2 + Math.sin(t * PI) * 1.6, sz - sw / 2 + t * sw]); }
      for (var k2 = 0; k2 < 10; k2++) add("metal", beam(pts[k2], pts[k2 + 1], 0.25, 0.4, "#3b4148"));
    }
    for (var k3 = 0; k3 < 10; k3++) {
      var ta = k3 / 10, tb = (k3 + 1) / 10, za = sz - sw / 2 + ta * sw, zb = sz - sw / 2 + tb * sw, ya = y + 6.35 + Math.sin(ta * PI) * 1.6, yb = y + 6.35 + Math.sin(tb * PI) * 1.6;
      add("glass", K.P(new T.BoxGeometry(st1 - st0 + 1, 0.05, Math.hypot(zb - za, yb - ya) + 0.05), "#ffffff", K.mat((st0 + st1) / 2, (ya + yb) / 2, (za + zb) / 2, -Math.atan2(yb - ya, zb - za), 0, 0)));
    }
    for (var lx = st0 + 4; lx < st1; lx += 8) [-1, 1].forEach(function (s) { add("glow", B(2.2, 0.08, 0.5, lx, y + 5.95, sz + s * (sw / 2 - 2.2), "#fff4dc")); });
    [st0 - 6, st1 + 6].forEach(function (sx, i) {
      var dir = i ? 1 : -1;
      for (var s2 = 0; s2 < 22; s2++) add("stone", B(0.42, 0.4, 3, sx - dir * (s2 * 0.42), G + y - G - s2 * 0.4 - 0.2, sz - w / 2 - 1.6, D));
    });
    var nb = new T.MeshStandardMaterial({ map: K.ctex(1024, 128, function (g, w2, h) {
      g.fillStyle = "#0f6b68"; g.fillRect(0, 0, w2, h);
      g.fillStyle = "#ffffff"; g.font = "600 64px " + K.SANS; g.textBaseline = "middle"; g.fillText("Exchange Square", 150, 68);
      g.font = "500 30px " + K.SANS; g.textAlign = "right"; g.fillText("HARBOUR LINE", w2 - 40, 68);
      g.strokeStyle = "#ffffff"; g.lineWidth = 9; g.lineCap = "round"; g.beginPath(); g.moveTo(40, 100); g.bezierCurveTo(40, 40, 110, 88, 110, 28); g.stroke();
    }), roughness: 0.5, emissive: new T.Color("#ffffff"), emissiveIntensity: 0.2 });
    nb.emissiveMap = nb.map; ctx.glow.push({ m: nb, day: 0.2, night: 1.0 });
    [st0 + 20, st1 - 20].forEach(function (x2) { plane(12, 1.5, x2, y + 4.4, sz + sw / 2 + 0.05, 0, nb); });
    plan.foot.push({ x0: -X, x1: X, z0: zc - 1.3, z1: zc + 1.3, k: 0.001 });
    plan.rail = { z: zc, y: y + 0.4, tracks: [zc - 1.95, zc + 1.95], station: [st0, st1] };
  }

  /* ---------------- districts: named viewpoints for the camera tours ---------------- */
  var DISTRICTS = [
    { id: "square", name: "Exchange Square", t: [0, 6, 72], r: 74, th: 0.82, ph: 1.36 },
    { id: "exchange", name: "The Ledger Exchange", t: [-82, 13, 80], r: 82, th: 1.2, ph: 1.43 },
    { id: "reserve", name: "Ledger Reserve Bank", t: [100, 20, 82], r: 104, th: -0.62, ph: 1.32 },
    { id: "strongbox", name: "Strongbox Savings & Trust", t: [91, 11, 14], r: 52, th: 0.22, ph: 1.47 },
    { id: "compound", name: "Compound Towers", t: [50, 66, -232], r: 175, th: 0.2, ph: 1.44 },
    { id: "bridge", name: "Ledger Bridge", t: [50, 8, 192], r: 135, th: 1.05, ph: 1.32 },
    { id: "marina", name: "The Marina", t: [285, 1, 170], r: 105, th: 0.55, ph: 1.22 },
    { id: "port", name: "Container Port", t: [-540, 14, 240], r: 140, th: 2.1, ph: 1.25 },
    { id: "station", name: "Exchange Square Station", t: [105, 10, 140], r: 70, th: 0.45, ph: 1.38 },
  ];

  M.setup = function (c) {
    ctx = c; scene = c.scene; U = c.U; K = c.kit; CK = c.cityKit; plan = c.city;
    if (!plan || !CK || !U) { M.dead = true; return; }
    Q = ctx.tier ? ctx.tier.detail : 1;
    plan.reserved = plan.reserved || []; plan.special = plan.special || []; plan.aviation = plan.aviation || [];
    var t0 = performance.now();
    makeMaterials();
    // whole blocks given to landmarks
    plan.blocks.forEach(function (b) {
      if (b.kind === "lot" && !b.farBank && b.z0 > 30 && b.z1 < 126 && (Math.abs(b.cx + 100) < 2 || Math.abs(b.cx - 100) < 2)) b.kind = "landmark";
    });
    square(); flush();
    exchange(); flush();
    reserveBank(); flush();
    vaultBank(); flush();
    compound(); flush();
    (plan.bridges || []).forEach(function (bx) { bridge(bx); }); flush();
    marina(); port(); flush();
    railway(); flush();
    ctx.districts = DISTRICTS;
    plan.marksMs = Math.round(performance.now() - t0);
    ctx.api.districts = function () { return DISTRICTS.map(function (d) { return { id: d.id, name: d.name }; }); };
    ctx.api.district = function (id) {
      var d = DISTRICTS.filter(function (q) { return q.id === id; })[0];
      if (!d) return false;
      var g = ctx.goal, th = d.th;
      while (th - ctx.rig.th > PI) th -= PI * 2;
      while (ctx.rig.th - th > PI) th += PI * 2;
      g.x = d.t[0]; g.y = d.t[1]; g.z = d.t[2]; g.r = d.r; g.th = th; g.ph = d.ph;
      ctx.interact();
      return d.name;
    };
  };
  M.update = function () {
    floodU.value = Math.max(0, 1 - U.day.value * 3);
    winU.value = Math.min(1, Math.max(0, 1 - U.day.value * 2.2));
  };
})();
