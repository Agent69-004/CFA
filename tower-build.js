/* Finance Ninja tower: city buildings.
   Every block becomes a set of buildings with setbacks. Facades are drawn by one shader per style from world
   coordinates, so windows keep a real size on any building: curtain walls with mullions and spandrels, ribbon
   windows, punched windows in stone or brick, lobbies and shopfronts you can see into (interior mapping), office
   lights that switch on at dusk. Geometry adds fins, cornices, canopies, rooftop plant, helipads, antennas and
   blinking aviation lights. Fictional names only; nothing is loaded from outside. */
(function () {
  "use strict";
  var T = window.THREE;
  if (!T) return;
  var M = { name: "build", order: 30, replaces: ["skyline"] };
  (window.FNTowerExt = window.FNTowerExt || []).push(M);

  var ctx, scene, U, K, plan, Q = 1, low = false;
  var GROUND = 0.16;
  var seed = 4711;
  function rr() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function pick(a) { return a[Math.floor(rr() * a.length)]; }

  /* ---------------- facade styles ---------------- */
  // k: shader kind, bay: window module (m), flh: floor height, lobby: street floor height, cm: corner pier
  var STY = {
    glass: { k: 0, bay: 1.5, flh: 3.9, lobby: 6.2, cm: 0.3, tint: ["#6c93b4", "#709a95", "#8f9aa6", "#5f84ab", "#7d8b99", "#88a7bd"] },
    ribbon: { k: 1, bay: 1.8, flh: 3.8, lobby: 5.4, cm: 0.7, tint: ["#c4beb4", "#b3b5b7", "#cbc3b5", "#a39d93", "#bdb6a8"] },
    stone: { k: 2, bay: 3.1, flh: 3.7, lobby: 5.4, cm: 1.1, tint: ["#e2d4ba", "#d6c4a6", "#e8dfcf", "#cbbda4", "#dccbab", "#c9c2b6"] },
    brick: { k: 3, bay: 2.8, flh: 3.4, lobby: 4.9, cm: 0.9, tint: ["#8a4f3d", "#94604a", "#7a4637", "#9c6b52", "#6f5144", "#84604e"] },
    dark: { k: 4, bay: 1.6, flh: 3.9, lobby: 6.2, cm: 0.35, tint: ["#5b6670", "#566069", "#6a6459", "#4f5b66"] },
  };
  var KEYS = Object.keys(STY);

  var FS_COMMON = [
    "uniform float u_lightsOn, u_time, u_day, u_wet;",
    "varying vec3 vWP; varying vec3 vON; varying vec3 vIP; varying vec3 vIS; varying float vSeed;",
    "float fh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }",
    "float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(fh(i), fh(i + vec2(1., 0.)), f.x), mix(fh(i + vec2(0., 1.)), fh(i + vec2(1., 1.)), f.x), f.y); }",
    // a filtered box pulse: 1 between a and b; fades to its average once a pixel covers a large part of a cell
    "float pulse(float a, float b, float x, float fw){ fw = max(fw, 1e-4); float m = smoothstep(a - fw, a + fw, x) - smoothstep(b - fw, b + fw, x); return clamp(mix(m, b - a, smoothstep(0.35, 0.7, fw)), 0., 1.); }",
    "vec3 fAlb; float fRough; float fMetal; vec3 fWN; vec3 fEm; float SEED;",
    /* Interior mapping: the view ray continues into a box-shaped room behind the glass. p: point on the glass in
       room space (metres, x across, y up), d: view ray (z out of the building), rm: room size, lob: lobby or shop. */
    "vec3 roomCol(vec2 p, vec3 d, vec3 rm, float id, float lit, vec3 lc, float gain, float lob){",
    " d.x = abs(d.x) < 1e-3 ? 1e-3 : d.x; d.y = abs(d.y) < 1e-3 ? 1e-3 : d.y; d.z = min(d.z, -1e-3);",
    " vec3 inv = 1. / d;",
    " float tx = ((d.x > 0. ? rm.x : 0.) - p.x) * inv.x, ty = ((d.y > 0. ? rm.y : 0.) - p.y) * inv.y, tz = -rm.z * inv.z;",
    " float t = min(min(tx, ty), tz);",
    " vec3 h = vec3(p, 0.) + d * t; vec3 alb; float em = 0.;",
    " if (t == ty && d.y > 0.) {",
    "  alb = vec3(0.68);",
    "  vec2 cg = fract(vec2(h.x / 1.8 + 0.25, h.z / 2.4 + 0.1));",
    "  em = lob > 0.5 ? step(length(cg - 0.5), 0.13) : step(0.3, cg.x) * step(cg.x, 0.7) * step(0.38, cg.y) * step(cg.y, 0.62);",
    " } else if (t == ty) {",
    "  alb = lob > 0.5 ? vec3(0.5, 0.47, 0.43) : mix(vec3(0.12, 0.13, 0.16), vec3(0.3, 0.25, 0.19), fract(id * 7.13));",
    " } else if (t == tx) {",
    "  alb = mix(vec3(0.7, 0.69, 0.66), vec3(0.52, 0.58, 0.64), fract(id * 3.71));",
    " } else {",
    "  alb = lob > 0.5 ? vec3(0.4, 0.27, 0.17) : mix(vec3(0.6, 0.58, 0.54), vec3(0.36, 0.42, 0.5), fract(id * 5.37));",
    "  if (lob > 0.5) em = step(abs(h.y - rm.y * 0.62), 0.14) * step(abs(h.x - rm.x * 0.5), rm.x * 0.32) * 0.7;",
    " }",
    // a band of furniture: desks with screens, or the lobby's front desk
    " float zf = rm.z * (lob > 0.5 ? 0.42 : 0.28 + 0.25 * fract(id * 11.3));",
    " float tf = -zf * inv.z;",
    " if (tf < t) {",
    "  vec3 hf = vec3(p, 0.) + d * tf; float sx = hf.x / 1.7 + id * 3., seg = fract(sx);",
    "  bool desk = lob > 0.5 ? (hf.y < 1.1 && abs(hf.x - rm.x * 0.5) < rm.x * 0.3) : (hf.y < 0.95 && seg < 0.8);",
    "  if (desk) { alb = lob > 0.5 ? vec3(0.42, 0.3, 0.19) : vec3(0.1, 0.1, 0.11); em = lob > 0.5 ? 0. : step(0.7, hf.y) * step(seg, 0.32) * 0.3 * step(0.35, fract(id * 17.1 + floor(sx) * 0.37)); h = hf; }",
    " }",
    " float depth = clamp(-h.z / rm.z, 0., 1.);",
    " vec3 L = lc * (0.5 + 0.5 * clamp(h.y / rm.y, 0., 1.)) * lit * gain;",
    " vec3 DL = vec3(0.8, 0.86, 0.95) * u_day * 0.2 * exp(-depth * 1.8);",
    " return alb * (L + DL) + lc * em * (lob > 0.5 ? 2.2 : 3.0) * lit * gain;",
    "}",
    "void facade(vec3 tint){",
    " SEED = floor(vSeed + 0.5) / 1024.;",
    " vec3 n = normalize(vON);",
    " fWN = n; fEm = vec3(0.); fRough = 0.85; fMetal = 0.; fAlb = tint;",
    " float dist = length(cameraPosition - vWP);",
    " if (n.y > 0.5) {",
    "  vec2 e = vIS.xz * 0.5 - abs(vWP.xz - vIP.xz); float edge = min(e.x, e.y);",
    "  float green = step(0.84, fract(SEED * 13.1)) * step(vIS.y + vIP.y, 40.);",
    "  fAlb = mix(vec3(0.33, 0.33, 0.32), vec3(0.15, 0.23, 0.09), green) * (0.84 + 0.16 * vn(vWP.xz * 0.2 + SEED * 40.));",
    "  fAlb = mix(fAlb, tint * 0.8, step(edge, 0.4)); fRough = 0.9;",
    "  return;",
    " }",
    " if (n.y < -0.5) { fAlb = vec3(0.2); return; }",
    " vec3 Tt = vec3(n.z, 0., -n.x);",
    " float W = abs(n.x) > 0.5 ? vIS.z : vIS.x;",
    " float a = dot(vWP, Tt) - (dot(vIP, Tt) - W * 0.5);",
    " float y = vWP.y - 0.16, yb = vIP.y - 0.16, yt = yb + vIS.y;",
    " float fwa = fwidth(a), fwy = fwidth(y);",
    " float fid = n.x > 0.5 ? 0. : n.x < -0.5 ? 1. : n.z > 0.5 ? 2. : 3.;",
    " vec3 V = normalize(vWP - cameraPosition);",
    " vec3 dv = vec3(dot(V, Tt), V.y, dot(V, n));",
    " float F = pow(1. - clamp(-dv.z, 0., 1.), 5.);",
    " float near = 1. - smoothstep(330., 520., dist);",
    " float gain = mix(1., 0.12, u_day);",
    " float ao = mix(0.62, 1., smoothstep(0., 4., y));",
    // ---- street level: lobbies (towers) and shopfronts (older buildings) ----
    " if (yb < 0.3 && y < LOBBY) {",
    "  float nl = max(1., floor(W / 4.6 + 0.5)), lb = W / nl;",
    "  float la = a / lb, lu = fract(la), li = floor(la), fwl = fwa / lb;",
    "  float g = pulse(0.07 / lb, 1. - 0.07 / lb, lu, fwl) * pulse(0.3, LOBBY - 0.95, y, fwy);",
    "  float id = fh(vec2(li + fid * 57., SEED * 91.));",
    "  float shop = KIND >= 2 ? 1. : 0.;",
    "  vec3 lc = shop > 0.5 ? mix(vec3(1., 0.78, 0.55), vec3(0.86, 0.93, 1.), step(0.6, id)) : vec3(1., 0.83, 0.64);",
    "  float lit = step(id * 0.45, u_lightsOn + 0.6);",
    "  vec3 ic = lc * lit * 0.42 * mix(1., 0.3, u_day);",
    "#ifndef FACADE_LOW",
    "  if (g > 0.01 && near > 0.01) ic = mix(ic, roomCol(vec2(lu * lb, y - 0.3), dv, vec3(lb, LOBBY - 1.25, 7. + 5. * fract(SEED * 3.)), id, lit, lc, mix(1., 0.3, u_day), 1. - shop) * (shop > 0.5 ? (0.65 + 0.7 * vec3(fh(vec2(id, 4.)), fh(vec2(id, 5.)), fh(vec2(id, 6.)))) : vec3(1.)), near);",
    "#endif",
    "  float fascia = pulse(LOBBY - 0.95, LOBBY - 0.1, y, fwy) * (1. - g);",
    "  vec3 sc = (0.25 + 0.75 * vec3(fh(vec2(id, 1.)), fh(vec2(id, 2.)), fh(vec2(id, 3.)))) * 0.55;",
    "  vec3 fasc = shop > 0.5 ? mix(vec3(0.07), sc, step(0.3, id)) : tint * 0.6;",
    "  vec3 frame = shop > 0.5 ? vec3(0.06, 0.065, 0.07) : vec3(0.3, 0.31, 0.33);",
    "  fAlb = mix(frame, vec3(0.07, 0.08, 0.085), g); fAlb = mix(fAlb, fasc, fascia); fAlb = mix(fAlb, vec3(0.07), step(y, 0.3));",
    "  fMetal = mix(0.6, 1., g); fRough = mix(0.4, 0.06, g);",
    "  fEm = ic * g * (1. - F);",
    // shop names: a lit strip of letters on the fascia after dark
    "  float letters = step(0.45, vn(vec2(a * 2.2, y * 3.) + id * 50.)) * pulse(LOBBY - 0.75, LOBBY - 0.3, y, fwy) * pulse(0.2, 0.8, lu, fwl);",
    "  fEm += mix(sc * 2.5, vec3(1., 0.9, 0.75), 0.4) * letters * fascia * shop * step(0.3, id) * (1. - u_day * 0.85) * 0.9;",
    "  fAlb *= mix(ao, 1., g);",
    "  return;",
    " }",
    // ---- office floors ----
    " float fy = (y - LOBBY) / FLH, fl = floor(fy), fv = fract(fy), fwv = fwy / FLH;",
    " float inner = max(W - 2. * CM, 1.), nb = max(1., floor(inner / BAY + 0.5)), bw = inner / nb;",
    " float au = (a - CM) / bw, fu = fract(au), cu = floor(au), fwu = fwa / bw;",
    " float body = pulse(0., nb, au, fwu);",
    " float para = smoothstep(yt - 1.25 - fwy, yt - 1.25 + fwy, y);",
    " float depthR = 5. + 4. * fract(SEED * 7.31);",
    " float win = 0.; vec2 rp; vec3 rm; float rid; vec3 solidC = tint; float solidM = 0., solidR = 0.85;",
    "#if KIND == 0 || KIND == 4",
    " float spl = KIND == 4 ? 0.7 : 0.76, mw = KIND == 4 ? 0.05 : 0.03;",
    " float vis = pulse(0., spl, fv, fwv), mul = 1. - pulse(mw, 1. - mw, fu, fwu);",
    " win = vis * (1. - mul);",
    " float spd = (1. - vis) * (1. - mul);",
    " float ru = floor(cu / 3.);",
    " rp = vec2((au - ru * 3.) * bw, fv * FLH); rm = vec3(3. * bw, spl * FLH, depthR);",
    " rid = fh(vec2(ru + fid * 131., fl) + SEED * 97.);",
    " float p1 = fh(vec2(cu, fl) + SEED * 13.), p2 = fh(vec2(cu + 7., fl) + SEED * 17.);",
    " fWN = normalize(n + (Tt * (p1 - 0.5) + vec3(0., p2 - 0.5, 0.)) * 0.04 * (win + spd));",
    " vec3 glassC = mix(vec3(dot(tint, vec3(0.3, 0.59, 0.11))), tint, 0.55) * (0.2 + 0.16 * fract(SEED * 5.3));",
    " vec3 spC = tint * 0.12 + 0.012;",
    " vec3 frC = KIND == 4 ? vec3(0.2, 0.15, 0.1) : mix(vec3(0.52, 0.54, 0.57), vec3(0.11, 0.12, 0.13), step(0.6, fract(SEED * 3.7)));",
    " fAlb = frC; fMetal = 0.9; fRough = 0.35;",
    " fAlb = mix(fAlb, spC, spd); fRough = mix(fRough, 0.18, spd); fMetal = mix(fMetal, 1., spd);",
    " fAlb = mix(fAlb, glassC, win); fRough = mix(fRough, 0.05, win); fMetal = mix(fMetal, 1., win);",
    " solidC = frC; solidM = 0.85; solidR = 0.4;",
    "#elif KIND == 1",
    " float vy = pulse(0.36, 0.93, fv, fwv), mul = 1. - pulse(0.022, 0.978, fu, fwu);",
    " win = vy * (1. - mul);",
    " float ru = floor(cu / 2.);",
    " rp = vec2((au - ru * 2.) * bw, (fv - 0.36) * FLH + 0.85); rm = vec3(2. * bw, 2.95, depthR);",
    " rid = fh(vec2(ru + fid * 131., fl) + SEED * 97.);",
    " bool alu = fract(SEED * 9.1) > 0.55;",
    " vec3 panel = tint * (0.9 + 0.1 * vn(vec2(a * 0.4, y * 0.3) + SEED * 20.)) * (1. - 0.25 * step(fract(a / 1.5), 0.02));",
    " fAlb = mix(panel, vec3(0.09, 0.1, 0.11), mul * vy); fMetal = alu ? 0.6 : 0.; fRough = alu ? 0.35 : 0.7;",
    " fAlb = mix(fAlb, vec3(0.05, 0.06, 0.07), win); fMetal = mix(fMetal, 1., win); fRough = mix(fRough, 0.06, win);",
    " solidC = panel; solidM = fMetal * (1. - win); solidR = alu ? 0.35 : 0.7;",
    "#else",
    // punched windows in stone or brick, with frames, glazing bars, sills, lintels and dirt streaks
    " float wl = KIND == 2 ? 0.24 : 0.28;",
    " float wx = pulse(wl, 1. - wl, fu, fwu), wy = pulse(0.2, 0.84, fv, fwv);",
    " float wu = (fu - wl) / (1. - 2. * wl), wvv = (fv - 0.2) / 0.64;",
    " float fr = 1. - pulse(0.05, 0.95, wu, fwu * 2.5) * pulse(0.04, 0.96, wvv, fwv * 1.6);",
    " fr = max(fr, 1. - pulse(0.018, 1., abs(wu - 0.5), fwu * 2.5));",
    " fr = max(fr, 1. - pulse(0.018, 1., abs(wvv - 0.68), fwv * 1.6));",
    " win = wx * wy * (1. - fr);",
    " float frame = wx * wy * fr;",
    " rp = vec2(fu * bw, fv * FLH); rm = vec3(bw, FLH * 0.86, depthR);",
    " rid = fh(vec2(cu + fid * 131., fl) + SEED * 97.);",
    " vec3 wall;",
    " if (KIND == 3) {",
    "  float by = y / 0.075, row = floor(by), bx = a / 0.24 + 0.5 * mod(row, 2.);",
    "  float mort = max(1. - pulse(0.1, 1., fract(by), fwy / 0.075), 1. - pulse(0.05, 1., fract(bx), fwa / 0.24));",
    "  vec3 brick = tint * (0.82 + 0.32 * fh(vec2(floor(bx), row) + SEED));",
    "  wall = mix(mix(brick, vec3(0.5, 0.48, 0.45), mort * 0.75), tint * 0.98, smoothstep(40., 110., dist));",
    " } else {",
    "  float jy = y / 0.62, jx = a / 1.25 + 0.5 * mod(floor(jy), 2.);",
    "  float joint = max(1. - pulse(0.03, 1., fract(jy), fwy / 0.62), 1. - pulse(0.015, 1., fract(jx), fwa / 1.25));",
    "  wall = tint * (0.9 + 0.1 * vn(vec2(a * 0.6, y * 0.18) + SEED * 30.)) * (1. - joint * 0.12 * (1. - smoothstep(60., 140., dist)));",
    " }",
    " float streak = wx * step(fv, 0.17) * smoothstep(0.0, 0.17, fv) * 0.16;",
    " float sill = pulse(wl - 0.03, 1. - wl + 0.03, fu, fwu) * pulse(0.165, 0.2, fv, fwv);",
    " float lintel = wx * pulse(0.84, 0.91, fv, fwv);",
    " wall *= 1. - streak; wall = mix(wall, wall * 1.12 + 0.02, max(sill, lintel));",
    " vec3 frc = KIND == 2 ? vec3(0.09, 0.1, 0.1) : vec3(0.75, 0.74, 0.7);",
    " fAlb = mix(wall, frc, frame); fRough = mix(0.82, 0.5, frame);",
    " fAlb = mix(fAlb, vec3(0.05, 0.055, 0.06), win); fMetal = win; fRough = mix(fRough, 0.06, win);",
    " fWN = normalize(n + vec3(0., 0.6, 0.) * sill);",
    " solidC = wall; solidM = 0.; solidR = 0.82;",
    "#endif",
    " float lit = step(rid, u_lightsOn);",
    " float flick = step(0.985, fract(rid * 91.7)) * step(0.5, fract(sin(floor(u_time * 9.) + rid * 311.) * 4375.85));",
    " lit *= 1. - flick * 0.85;",
    " vec3 lc = mix(vec3(1., 0.76, 0.5), vec3(0.8, 0.88, 1.), step(0.45, fract(rid * 5.13)));",
    " vec3 ic = lc * lit * gain * 0.6 + vec3(0.8, 0.86, 0.95) * u_day * 0.05;",
    "#ifndef FACADE_LOW",
    " if (win > 0.01 && near > 0.01) ic = mix(ic, roomCol(rp, dv, rm, rid, lit, lc, gain, 0.), near);",
    "#endif",
    // blinds: some windows have them part way down
    " float bl = step(0.62, fract(rid * 23.7)) * (0.2 + 0.6 * fract(rid * 41.3));",
    " float blind = step(1. - bl, rp.y / rm.y);",
    " ic = mix(ic, vec3(0.62, 0.58, 0.5) * (lc * lit * gain * 0.75 + u_day * 0.09), blind);",
    " float solid = max(1. - body, para);",
    " fAlb = mix(fAlb, solidC, solid); fMetal = mix(fMetal, solidM, solid); fRough = mix(fRough, solidR, solid); fWN = normalize(mix(fWN, n, solid));",
    " fEm = ic * win * (1. - F) * (1. - solid);",
    " if (KIND >= 1) { fAlb *= mix(ao, 1., win); fAlb *= 1. - 0.28 * u_wet * (1. - win); fRough *= 1. - 0.45 * u_wet * (1. - win); }",
    "}",
  ].join("\n");

  function facadeMaterial(key) {
    var S = STY[key];
    var m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0, envMapIntensity: 1 });
    m.extensions = { derivatives: true };
    var defs = "#define KIND " + S.k + "\n#define BAY " + S.bay.toFixed(2) + "\n#define FLH " + S.flh.toFixed(2) + "\n#define LOBBY " + S.lobby.toFixed(2) + "\n#define CM " + S.cm.toFixed(2) + "\n" + (low ? "#define FACADE_LOW\n" : "");
    m.onBeforeCompile = function (sh) {
      sh.uniforms.u_lightsOn = U.lightsOn; sh.uniforms.u_time = U.time; sh.uniforms.u_day = U.day; sh.uniforms.u_wet = U.wet;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vON; varying vec3 vIP; varying vec3 vIS; varying float vSeed;")
        .replace("#include <project_vertex>", [
          "#include <project_vertex>",
          "vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz; vON = normal;",
          "vIP = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz;",
          "vIS = vec3(instanceMatrix[0][0], instanceMatrix[1][1], instanceMatrix[2][2]);",
          // an integer seed: interpolation jitter must never reach the hashes in the fragment shader
          "vSeed = floor(fract(sin(dot(vIP.xz * 0.0137, vec2(12.9898, 78.233))) * 43758.5453) * 1024.);",
        ].join("\n"));
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\n" + defs + FS_COMMON)
        .replace("#include <color_fragment>", "#include <color_fragment>\nfacade(diffuseColor.rgb); diffuseColor.rgb = fAlb;")
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = fRough;")
        .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = fMetal;")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(fWN, 0.)).xyz);")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance = fEm;");
    };
    m.customProgramCacheKey = function () { return "facade" + S.k + (low ? "L" : ""); };
    return m;
  }

  /* ---------------- lots and building plans ---------------- */
  function overlaps(a, b, m) { m = m || 0; return a.x0 < b.x1 + m && a.x1 > b.x0 - m && a.z0 < b.z1 + m && a.z1 > b.z0 - m; }
  function split(r, depth, out, maxD) {
    var w = r.x1 - r.x0, d = r.z1 - r.z0, big = Math.max(w, d);
    if (depth < maxD && big > 30 && (depth === 0 || rr() < 0.72)) {
      var f = 0.36 + rr() * 0.28, gap = rr() < 0.55 ? 0 : 1.6;
      if (w >= d) {
        var xm = r.x0 + w * f;
        split({ x0: r.x0, x1: xm - gap / 2, z0: r.z0, z1: r.z1 }, depth + 1, out, maxD);
        split({ x0: xm + gap / 2, x1: r.x1, z0: r.z0, z1: r.z1 }, depth + 1, out, maxD);
      } else {
        var zm = r.z0 + d * f;
        split({ x0: r.x0, x1: r.x1, z0: r.z0, z1: zm - gap / 2 }, depth + 1, out, maxD);
        split({ x0: r.x0, x1: r.x1, z0: zm + gap / 2, z1: r.z1 }, depth + 1, out, maxD);
      }
    } else out.push(r);
  }
  function lotHeight(l) {
    var d = Math.hypot(l.cx, l.cz), r = rr(), big = Math.min(l.x1 - l.x0, l.z1 - l.z0) > 30;
    if (l.far) return Math.abs(l.cx) < 260 ? 13 + r * 30 : 16 + Math.pow(r, 2) * (big ? 100 : 46);
    if (l.cz > 30) return 16 + r * 30; // the front row stays low: keep the view of the tower open
    if (d < 320) return Math.min(112, 30 + Math.pow(r, 1.3) * (big ? 86 : 60));
    if (d < 720) return 26 + Math.pow(r, 1.9) * (big ? 185 : 84);
    return 22 + Math.pow(r, 2.3) * (big ? 160 : 70);
  }
  function pickStyle(l, h) {
    var r = rr();
    if (l.far) return r < 0.42 ? "brick" : r < 0.66 ? "stone" : r < 0.86 ? "ribbon" : "glass";
    if (h > 95) return r < 0.6 ? "glass" : r < 0.84 ? "dark" : "ribbon";
    if (h > 55) return r < 0.38 ? "glass" : r < 0.6 ? "ribbon" : r < 0.75 ? "dark" : "stone";
    return r < 0.36 ? "stone" : r < 0.6 ? "brick" : r < 0.82 ? "ribbon" : "glass";
  }
  function snapH(h, S, ground) { var n = Math.max(1, Math.round((h - (ground ? S.lobby : 0) - 1.2) / S.flh)); return (ground ? S.lobby : 0) + n * S.flh + 1.2; }

  // a building is a list of tiers: { x0, x1, z0, z1, y0, y1, st }
  function planBuilding(l, o) {
    o = o || {};
    var w = l.x1 - l.x0, d = l.z1 - l.z0, st = o.style || pickStyle(l, l.h), S = STY[st];
    var H = o.h ? o.h : snapH(l.h, S, true), tiers = [], b = { lot: l, st: st, tiers: tiers, h: H };
    var podSt = st === "glass" || st === "dark" ? (rr() < 0.5 ? st : pick(["stone", "dark", "ribbon"])) : st;
    if (o.tiers) { o.tiers.forEach(function (t) { tiers.push(Object.assign({ st: st }, t)); }); b.top = tiers[tiers.length - 1]; return b; }
    if (H > 52 && Math.min(w, d) > 22) {
      var ph = snapH(9 + rr() * 9, STY[podSt], true);
      tiers.push({ x0: l.x0, x1: l.x1, z0: l.z0, z1: l.z1, y0: 0, y1: ph, st: podSt });
      // the shaft sits back from the street, more at the back than the front
      var ix = Math.min(w * 0.18, 2 + rr() * 4), iz0 = Math.min(d * 0.2, 2 + rr() * 5), iz1 = Math.min(d * 0.2, 2 + rr() * 3);
      var s = { x0: l.x0 + ix, x1: l.x1 - ix, z0: l.z0 + iz0, z1: l.z1 - iz1 };
      if (H > 105 && rr() < 0.75) {
        var mid = ph + snapH((H - ph) * (0.55 + rr() * 0.2), S, false);
        tiers.push(Object.assign({ y0: ph, y1: mid, st: st }, s));
        var k = 2.5 + rr() * 3;
        var s2 = { x0: s.x0 + k, x1: s.x1 - k, z0: s.z0 + k * (0.6 + rr()), z1: s.z1 - k * (0.6 + rr()) };
        if (s2.x1 - s2.x0 > 10 && s2.z1 - s2.z0 > 10) tiers.push(Object.assign({ y0: mid, y1: ph + snapH(H - ph, S, false), st: st }, s2));
        else tiers[tiers.length - 1].y1 = ph + snapH(H - ph, S, false);
      } else tiers.push(Object.assign({ y0: ph, y1: ph + snapH(H - ph, S, false), st: st }, s));
    } else {
      tiers.push({ x0: l.x0, x1: l.x1, z0: l.z0, z1: l.z1, y0: 0, y1: H, st: st });
      // older buildings: a set-back attic storey
      if ((st === "stone" || st === "brick") && H > 20 && rr() < 0.4 && Math.min(w, d) > 14) {
        var a = 1.8;
        tiers.push({ x0: l.x0 + a, x1: l.x1 - a, z0: l.z0 + a, z1: l.z1 - a, y0: H, y1: H + S.flh + 1.2, st: st, attic: true });
      }
    }
    b.top = tiers[tiers.length - 1];
    return b;
  }

  function collectLots() {
    var out = [], res = plan.reserved || [];
    var nearCut = Q < 0.6 ? 900 : 99999;
    plan.blocks.forEach(function (b) {
      if (b.kind !== "lot") return;
      if (Math.hypot(b.cx, b.cz) > nearCut) return;
      var r = { x0: b.x0 + plan.SW + 0.6, x1: b.x1 - plan.SW - 0.6, z0: b.z0 + plan.SW + 0.6, z1: b.z1 - plan.SW - 0.6 };
      var hit = res.filter(function (q) { return overlaps(q, r); });
      var d = Math.hypot(b.cx, b.cz), list = [];
      // a few whole-block towers in the business district
      if (!hit.length && !b.farBank && b.cz < 0 && d > 140 && d < 720 && rr() < 0.3) list.push(r);
      else split(r, 0, list, hit.length ? 4 : 3);
      list.forEach(function (l) {
        if (l.x1 - l.x0 < 7 || l.z1 - l.z0 < 7) return;
        if (hit.some(function (q) { return overlaps(q, l, 1); })) return;
        l.cx = (l.x0 + l.x1) / 2; l.cz = (l.z0 + l.z1) / 2; l.far = !!b.farBank; l.block = b;
        l.h = lotHeight(l);
        out.push(l);
      });
    });
    return out;
  }

  /* ---------------- building geometry ---------------- */
  var box = null;
  function unitBox() {
    if (box) return box;
    box = new T.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    // drop the bottom face: nobody sees it
    var idx = box.index.array, keep = [];
    box.groups.forEach(function (g, gi) { if (gi !== 3) for (var i = g.start; i < g.start + g.count; i++) keep.push(idx[i]); });
    box.setIndex(keep); box.clearGroups();
    return box;
  }
  var mats = {}, inst = {}, trims = [], fins = [], plant = [], lights = [], pads = [];
  var tmpM = new T.Matrix4(), tmpC = new T.Color(), tmpQ = new T.Quaternion(), tmpS = new T.Vector3(), tmpP = new T.Vector3();
  function lin(hex) { return new T.Color(hex).convertSRGBToLinear(); }

  function addTier(t, tint) {
    (inst[t.st] = inst[t.st] || []).push({ t: t, c: tint });
  }
  function streetSide(l) {
    // the face of the lot closest to its block's edge looks onto the street
    var b = l.block; if (!b) return 2;
    var d = [b.x1 - l.x1, l.x0 - b.x0, b.z1 - l.z1, l.z0 - b.z0];
    var k = 0; for (var i = 1; i < 4; i++) if (d[i] < d[k]) k = i;
    return k; // 0 +x, 1 -x, 2 +z, 3 -z
  }
  function buildOne(bd, detail) {
    var l = bd.lot, st = bd.st, S = STY[st];
    var tint = pick(S.tint), podTint = null;
    bd.tiers.forEach(function (t, i) {
      var S2 = STY[t.st];
      var c = t.st === st ? tint : (podTint = podTint || pick(S2.tint));
      addTier(t, c);
      var w = t.x1 - t.x0, d = t.z1 - t.z0, cx = (t.x0 + t.x1) / 2, cz = (t.z0 + t.z1) / 2;
      var y1 = GROUND + t.y1, stoneish = t.st === "stone" || t.st === "brick";
      // cornices and copings
      if (stoneish) {
        var ov = t.attic ? 0.25 : 0.7;
        trims.push([cx, y1 - 0.75, cz, w + ov * 2, 0.55, d + ov * 2, lin(c).multiplyScalar(1.08)]);
        trims.push([cx, y1 - 0.95, cz, w + ov, 0.22, d + ov, lin(c).multiplyScalar(0.95)]);
        if (t.y0 === 0) trims.push([cx, GROUND + S2.lobby - 0.3, cz, w + 0.35, 0.32, d + 0.35, lin(c).multiplyScalar(1.05)]);
      } else {
        trims.push([cx, y1 - 0.15, cz, w + 0.18, 0.3, d + 0.18, lin(t.st === "dark" ? "#2a2622" : "#8c9096")]);
      }
      // the entrance canopy on the street side of the ground floor
      if (t.y0 === 0 && detail > 0) {
        var sd = streetSide(l), along = sd < 2 ? d : w, cw = Math.min(9, along * 0.4), yy = GROUND + S2.lobby - 1.55;
        var cc = lin(stoneish ? "#3b3631" : "#30353b");
        if (sd === 0) trims.push([t.x1 + 1.3, yy, cz, 2.6, 0.3, cw, cc]);
        else if (sd === 1) trims.push([t.x0 - 1.3, yy, cz, 2.6, 0.3, cw, cc]);
        else if (sd === 2) trims.push([cx, yy, t.z1 + 1.3, cw, 0.3, 2.6, cc]);
        else trims.push([cx, yy, t.z0 - 1.3, cw, 0.3, 2.6, cc]);
      }
      // vertical fins on near curtain walls, lined up with the shader's mullions
      if (detail > 1 && (t.st === "glass" || t.st === "dark") && t.y1 - t.y0 > 8) {
        var every = t.st === "dark" ? 1 : 2, dep = t.st === "dark" ? 0.42 : 0.22, y0 = GROUND + (t.y0 === 0 ? S2.lobby : t.y0), h = GROUND + t.y1 - 1.25 - y0;
        var fc = t.st === "dark" ? lin("#2b241c") : lin(rr() < 0.5 ? "#9aa1a9" : "#2c3036");
        [[w, 2], [w, 3], [d, 0], [d, 1]].forEach(function (fw) {
          var W = fw[0], side = fw[1], inner = Math.max(W - 2 * S2.cm, 1), nb = Math.max(1, Math.round(inner / S2.bay)), bw = inner / nb;
          for (var k = 0; k <= nb; k += every) {
            var a = S2.cm + k * bw - W / 2; // along the face, from its centre
            if (side === 2) fins.push([cx + a, y0 + h / 2, t.z1 + dep / 2, 0.1, h, dep, fc]);
            else if (side === 3) fins.push([cx - a, y0 + h / 2, t.z0 - dep / 2, 0.1, h, dep, fc]);
            else if (side === 0) fins.push([t.x1 + dep / 2, y0 + h / 2, cz - a, dep, h, 0.1, fc]);
            else fins.push([t.x0 - dep / 2, y0 + h / 2, cz + a, dep, h, 0.1, fc]);
          }
        });
      }
    });
    roof(bd, detail);
    // footprint for the ground occlusion map
    plan.foot.push({ x0: l.x0, x1: l.x1, z0: l.z0, z1: l.z1 });
  }

  function roof(bd, detail) {
    var t = bd.top, st = t.st, w = t.x1 - t.x0, d = t.z1 - t.z0, cx = (t.x0 + t.x1) / 2, cz = (t.z0 + t.z1) / 2, y = GROUND + t.y1;
    var K2 = K, P = plant;
    var tall = t.y1 > 62, glassy = st === "glass" || st === "dark";
    function at(fx, fz) { return [t.x0 + w * fx, t.z0 + d * fz]; }
    // mechanical penthouse
    if (w > 10 && d > 10) {
      var pw = w * (0.3 + rr() * 0.22), pd = d * (0.3 + rr() * 0.22), ph = 3 + rr() * 1.8, p = at(0.3 + rr() * 0.4, 0.3 + rr() * 0.4);
      P.push(K2.B(pw, ph, pd, p[0], y + ph / 2, p[1], glassy ? "#5c6168" : "#7d776d"));
      P.push(K2.B(pw + 0.3, 0.25, pd + 0.3, p[0], y + ph + 0.12, p[1], "#3f4246"));
      if (detail > 0) for (var lv = 0; lv < 3; lv++) P.push(K2.B(pw + 0.04, 0.12, pd * 0.7, p[0], y + 0.9 + lv * 0.55, p[1], "#2c2f33"));
    }
    if (detail < 1) return;
    // air handling units with fans
    var nh = 1 + Math.floor(rr() * (w * d > 900 ? 4 : 2));
    for (var i = 0; i < nh; i++) {
      var q = at(0.15 + rr() * 0.7, 0.15 + rr() * 0.7), aw = 2 + rr() * 2.5, ad = 1.6 + rr() * 1.6, ah = 1.4 + rr();
      if (Math.abs(q[0] - cx) > w / 2 - aw / 2 - 0.6 || Math.abs(q[1] - cz) > d / 2 - ad / 2 - 0.6) continue;
      P.push(K2.B(aw, ah, ad, q[0], y + ah / 2, q[1], pick(["#b9bcbf", "#a6aaae", "#c8c6c0"])));
      P.push(K2.C(Math.min(aw, ad) * 0.32, Math.min(aw, ad) * 0.32, 0.18, q[0], y + ah + 0.09, q[1], "#2a2d30", 10));
    }
    // a timber water tank on older buildings
    if (!glassy && t.y1 < 75 && rr() < 0.4 && w > 9 && d > 9) {
      var wt = at(0.2 + rr() * 0.6, 0.2 + rr() * 0.6);
      for (var lg = 0; lg < 4; lg++) P.push(K2.C(0.1, 0.1, 3, wt[0] + Math.cos(lg * 1.571 + 0.78) * 1.3, y + 1.5, wt[1] + Math.sin(lg * 1.571 + 0.78) * 1.3, "#3a3a3a", 4));
      P.push(K2.C(1.9, 1.9, 3.6, wt[0], y + 4.8, wt[1], "#7a5a3e", 14));
      P.push(K2.C(0.2, 2.1, 1.3, wt[0], y + 7.25, wt[1], "#4d3a2a", 14));
      for (var hb = 0; hb < 3; hb++) P.push(K2.C(1.93, 1.93, 0.08, wt[0], y + 3.6 + hb * 1.2, wt[1], "#2d2d2d", 14));
    }
    // a cooling tower
    if (rr() < 0.3 && w > 14) {
      var ct = at(0.2 + rr() * 0.6, 0.2 + rr() * 0.6);
      P.push(K2.B(3.4, 2.8, 3.4, ct[0], y + 1.4, ct[1], "#8e949a"));
      P.push(K2.C(1.3, 1.3, 0.7, ct[0], y + 3.15, ct[1], "#4a4f55", 12));
    }
    // window-cleaning rails on curtain walls
    if (glassy && tall) {
      P.push(K2.B(w - 1.2, 0.35, 0.35, cx, y + 0.18, t.z0 + 0.8, "#3a3d41"), K2.B(w - 1.2, 0.35, 0.35, cx, y + 0.18, t.z1 - 0.8, "#3a3d41"));
      P.push(K2.B(1.2, 1.8, 2.4, t.x0 + 2.5, y + 1.1, t.z1 - 1.6, "#d9d6cf"));
    }
    // helipad, antennas and aviation warning lights on tall towers
    var hasPad = glassy && t.y1 > 98 && w > 21 && d > 21 && (bd.helipad || rr() < 0.45);
    if (hasPad && bd.helipad !== false) {
      var r = Math.min(w, d) * 0.42, py = y + 2.6;
      P.push(K2.C(r, r * 0.97, 0.45, cx, py - 0.22, cz, "#33363a", 28));
      for (var s = 0; s < 6; s++) P.push(K2.C(0.22, 0.22, 2.4, cx + Math.cos(s * 1.047) * r * 0.75, y + 1.2, cz + Math.sin(s * 1.047) * r * 0.75, "#2a2c2f", 6));
      for (var rl = 0; rl < 28; rl++) { var aa = rl / 28 * Math.PI * 2; P.push(K2.B(0.06, 0.9, 0.06, cx + Math.cos(aa) * (r + 0.2), py + 0.45, cz + Math.sin(aa) * (r + 0.2), "#9aa0a6")); }
      pads.push([cx, py + 0.02, cz, r * 0.92]);
      for (var gl = 0; gl < 12; gl++) { var ga = gl / 12 * Math.PI * 2; lights.push([cx + Math.cos(ga) * r * 0.95, py + 0.12, cz + Math.sin(ga) * r * 0.95, 1, bd.id]); }
    } else if (tall && rr() < 0.55) {
      var ah2 = 8 + rr() * (t.y1 > 120 ? 26 : 12), ap = at(0.25 + rr() * 0.5, 0.25 + rr() * 0.5);
      P.push(K2.C(0.12, 0.32, ah2, ap[0], y + ah2 / 2, ap[1], "#c9cdd2", 6));
      for (var cb = 1; cb < 4; cb++) P.push(K2.B(1.6 - cb * 0.3, 0.08, 0.08, ap[0], y + ah2 * cb / 4, ap[1], "#c9cdd2"));
      if (rr() < 0.5) P.push(K2.C(0.55, 0.55, 0.9, ap[0], y + ah2 * 0.55, ap[1], "#e6e6e2", 10));
      lights.push([ap[0], y + ah2 + 0.3, ap[1], 0, bd.id]);
    }
    if (tall) [[t.x0 + 0.4, t.z0 + 0.4], [t.x1 - 0.4, t.z0 + 0.4], [t.x0 + 0.4, t.z1 - 0.4], [t.x1 - 0.4, t.z1 - 0.4]].forEach(function (c) { lights.push([c[0], y + 0.5, c[1], 0, bd.id]); });
  }

  /* ---------------- aviation lights: billboards that blink in step per building ---------------- */
  var LIGHT_VS = [
    "attribute float aPh; uniform float u_time, u_night; varying vec2 vQ; varying vec3 vC; varying float vFD;",
    "void main(){",
    " vec3 ip = instanceMatrix[3].xyz;",
    " float steady = instanceColor.g > 0.5 ? 1. : 0.;",
    " float blink = mix(smoothstep(0.55, 0.6, fract(u_time * 0.72 + aPh)) * (1. - smoothstep(0.86, 0.92, fract(u_time * 0.72 + aPh))), 1., steady);",
    " vC = instanceColor * blink * mix(1.2, 9., u_night) * (steady > 0.5 ? mix(0.15, 0.5, u_night) : 1.);",
    " vec4 mv = modelViewMatrix * vec4(ip, 1.);",
    " float s = max(1.6, -mv.z * 0.007) * mix(0.6, 1., u_night);",
    " mv.xy += position.xy * s; vQ = position.xy; vFD = -mv.z;",
    " gl_Position = projectionMatrix * mv;",
    "}",
  ].join("\n");
  var LIGHT_FS = [
    "varying vec2 vQ; varying vec3 vC; varying float vFD;",
    "#ifdef USE_FOG\nuniform float fogDensity;\n#endif",
    "void main(){",
    " float r = length(vQ) * 2.; float core = 1. - smoothstep(0.08, 0.22, r); float halo = pow(max(0., 1. - r), 3.) * 0.3;",
    " vec3 c = vC * (core + halo);",
    "#ifdef USE_FOG\n c *= exp(-fogDensity * fogDensity * vFD * vFD);\n#endif",
    " gl_FragColor = vec4(c, 1.);",
    " #include <tonemapping_fragment>",
    " #include <encodings_fragment>",
    "}",
  ].join("\n");
  var lightMat = null, nightU = { value: 0 };
  function buildLights() {
    // landmarks hand over their tall points (cranes, the dome's finial)
    (plan.aviation || []).forEach(function (p, i) { lights.push([p[0], p[1], p[2], 0, "lm" + i]); });
    if (!lights.length) return;
    var g = new T.PlaneGeometry(1, 1), n = lights.length;
    var ph = new Float32Array(n), phase = {};
    lightMat = new T.ShaderMaterial({
      uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { u_time: { value: 0 }, u_night: { value: 0 } }]),
      vertexShader: LIGHT_VS, fragmentShader: LIGHT_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: true,
    });
    lightMat.uniforms.u_time = U.time; lightMat.uniforms.u_night = nightU;
    var im = new T.InstancedMesh(g, lightMat, n);
    lights.forEach(function (L, i) {
      tmpM.makeTranslation(L[0], L[1], L[2]); im.setMatrixAt(i, tmpM);
      im.setColorAt(i, L[3] ? tmpC.setRGB(0.25, 1, 0.45) : tmpC.setRGB(1, 0.07, 0.04));
      ph[i] = phase[L[4]] == null ? (phase[L[4]] = rr()) : phase[L[4]];
    });
    g.setAttribute("aPh", new T.InstancedBufferAttribute(ph, 1));
    im.frustumCulled = false; im.renderOrder = 3;
    scene.add(im);
  }

  function helipadTex() {
    return K.ctex(256, 256, function (g, w, h) {
      g.fillStyle = "#3a3d42"; g.fillRect(0, 0, w, h);
      g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fillStyle = "#43474d"; g.fill();
      g.lineWidth = 9; g.strokeStyle = "#e8c23a"; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke();
      g.lineWidth = 4; g.strokeStyle = "#f2f2ee"; g.beginPath(); g.arc(128, 128, 76, 0, 7); g.stroke();
      g.fillStyle = "#f2f2ee"; g.fillRect(92, 78, 18, 100); g.fillRect(146, 78, 18, 100); g.fillRect(92, 119, 72, 18);
    });
  }

  function instanced(list, geo, mat, cast) {
    if (!list.length) return null;
    var im = new T.InstancedMesh(geo, mat, list.length);
    list.forEach(function (o, i) {
      // entries give the centre; the shared box stands on its base
      tmpM.compose(tmpP.set(o[0], o[1] - o[4] / 2, o[2]), tmpQ.identity(), tmpS.set(o[3], o[4], o[5])); im.setMatrixAt(i, tmpM);
      im.setColorAt(i, o[6]);
    });
    im.castShadow = cast !== false; im.receiveShadow = true;
    scene.add(im);
    return im;
  }

  /* ---------------- build ---------------- */
  function build() {
    var t0 = performance.now();
    plan.foot = plan.foot || [];
    var lots = collectLots(), bl = [];
    plan.lots = lots;
    (plan.special || []).forEach(function (sp, i) {
      sp.cx = (sp.x0 + sp.x1) / 2; sp.cz = (sp.z0 + sp.z1) / 2;
      var b = planBuilding(sp, { style: sp.style, h: sp.h, tiers: sp.tiers }); b.helipad = sp.helipad; b.special = sp; bl.push(b);
    });
    lots.forEach(function (l) { bl.push(planBuilding(l)); });
    plan.buildings = bl;
    plan.pads = pads; // [x, y, z, r] of each rooftop helipad, filled in by buildOne
    bl.forEach(function (b, i) {
      b.id = i;
      var d = Math.hypot(b.lot.cx, b.lot.cz), detail = d < (Q < 0.6 ? 220 : 340) ? 2 : d < (Q < 0.6 ? 420 : 700) ? 1 : 0;
      buildOne(b, detail);
    });
    // facade instances, one draw per style
    var geo = unitBox();
    ctx.reflective = ctx.reflective || [];
    KEYS.forEach(function (k) {
      var list = inst[k]; if (!list || !list.length) return;
      var m = mats[k] = facadeMaterial(k);
      if (k === "glass" || k === "dark") ctx.reflective.push(m);
      var im = new T.InstancedMesh(geo, m, list.length);
      list.forEach(function (o, i) {
        var t = o.t;
        tmpM.compose(tmpP.set((t.x0 + t.x1) / 2, GROUND + t.y0, (t.z0 + t.z1) / 2), tmpQ.identity(), tmpS.set(t.x1 - t.x0, t.y1 - t.y0, t.z1 - t.z0));
        im.setMatrixAt(i, tmpM); im.setColorAt(i, lin(o.c));
      });
      im.castShadow = true; im.receiveShadow = true;
      scene.add(im);
    });
    var trimMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.05 });
    instanced(trims, geo, trimMat, true);
    var finMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.38, metalness: 0.75 });
    instanced(fins, geo, finMat, false);
    if (plant.length) scene.add(K.mesh(plant, ctx.MAT.vc, true, true));
    if (pads.length) {
      var pm = new T.MeshStandardMaterial({ map: helipadTex(), roughness: 0.8 }), pp = [];
      pads.forEach(function (p) { pp.push(K.P(new T.CircleGeometry(p[3], 32), "#ffffff", K.mat(p[0], p[1], p[2], -Math.PI / 2, 0, 0))); });
      var me = K.mesh(pp, pm, false, true); scene.add(me);
    }
    buildLights();
    plan.buildMs = Math.round(performance.now() - t0);
    plan.stats = { buildings: bl.length, tiers: Object.keys(inst).reduce(function (s, k) { return s + inst[k].length; }, 0), trims: trims.length, fins: fins.length, plant: plant.length, lights: lights.length };
  }

  M.setup = function (c) {
    ctx = c; scene = c.scene; U = c.U; K = c.kit; plan = c.city;
    if (!plan || !U) { M.dead = true; return; }
    Q = ctx.tier ? ctx.tier.detail : 1;
    low = !ctx.tier || !ctx.tier.post;
    if (!U.day) U.day = { value: 1 };
    build();
    // read-only access for the camera tours and tests
    ctx.api.plan = function () { return plan; };
  };
  M.tier = function () {
    // the facade shader has a cheaper variant without interiors for the low tier
    var nl = !ctx.tier || !ctx.tier.post;
    if (nl === low) return;
    low = nl;
    Object.keys(mats).forEach(function (k) { mats[k].needsUpdate = true; });
  };
  M.update = function () {
    if (lightMat) nightU.value = 1 - Math.min(1, U.day.value * 1.4);
  };
})();
