/* Finance Ninja tower: sky, time of day and weather.
   A moving sun and moon, drifting two-layer clouds, stars, haze that matches the horizon, a day/night cycle
   (office windows and street lamps switch on at dusk), optional rain with wet streets, and environment
   reflections that follow the sky (plus a live city reflection probe for glass on High).
   Settings live in the tower prefs: pref.time ("cycle" | "clock" | hour number) and pref.rain. */
(function () {
  "use strict";
  var T = window.THREE;
  if (!T) return;
  var M = { name: "sky", order: 10, replaces: ["env"] };
  (window.FNTowerExt = window.FNTowerExt || []).push(M);

  var ctx, renderer, scene, U;
  var CYCLE_SEC_PER_HOUR = 40; // a full day in 16 minutes
  var START_HOUR = 17.0;

  /* ---------------- palettes by sun elevation ---------------- */
  // e = sun height (sin of elevation). Colours are what the eye should see; the sky shader and fog undo the
  // tone curve so these land on screen as written, whatever the exposure.
  var P = [
    { e: -0.35, top: "#03060f", mid: "#0a1222", horS: "#1f2534", horA: "#171c2a", glow: "#000000", light: "#a8bde8", li: 0.22, hs: "#2a3a5c", hg: "#1a1512", hi: 0.24, exp: 1.3, lights: 0.32, lamps: 1, stars: 1, cl: "#2a3142", cs: "#0e121b" },
    { e: -0.12, top: "#0b1838", mid: "#273a68", horS: "#c97c6a", horA: "#3f4b74", glow: "#ff9466", light: "#a8bde8", li: 0.14, hs: "#4a5a8a", hg: "#2a2220", hi: 0.32, exp: 1.25, lights: 0.34, lamps: 1, stars: 0.35, cl: "#a87878", cs: "#2a3150" },
    { e: 0.0, top: "#28417d", mid: "#c07e8a", horS: "#ff9658", horA: "#b48892", glow: "#ffae6c", light: "#ff9a52", li: 1.15, hs: "#8a8fc0", hg: "#6a4a3a", hi: 0.48, exp: 1.12, lights: 0.3, lamps: 0.85, stars: 0, cl: "#ffaf88", cs: "#644c6c" },
    { e: 0.11, top: "#35569f", mid: "#e9a3a2", horS: "#ffc58e", horA: "#e6b6a8", glow: "#ffe1b0", light: "#ffd2a0", li: 2.35, hs: "#c4d2ff", hg: "#8a6a58", hi: 0.62, exp: 1.0, lights: 0.18, lamps: 0, stars: 0, cl: "#fff0dc", cs: "#a2879a" },
    { e: 0.36, top: "#3a6cbe", mid: "#8db4e4", horS: "#dce8f2", horA: "#cddded", glow: "#fff2dc", light: "#fff0da", li: 2.6, hs: "#bcd4ff", hg: "#7a6a5a", hi: 0.7, exp: 0.92, lights: 0.14, lamps: 0, stars: 0, cl: "#ffffff", cs: "#a9b3c3" },
    { e: 0.8, top: "#2c5fb5", mid: "#7ca7de", horS: "#d2e2f1", horA: "#c9dbee", glow: "#fffaf0", light: "#fff8ec", li: 2.8, hs: "#c2d8ff", hg: "#7a6e60", hi: 0.75, exp: 0.88, lights: 0.12, lamps: 0, stars: 0, cl: "#ffffff", cs: "#aeb9c9" },
  ];
  var COLS = ["top", "mid", "horS", "horA", "glow", "light", "hs", "hg", "cl", "cs"];
  var NUMS = ["li", "hi", "exp", "lights", "lamps", "stars"];
  P.forEach(function (p) { COLS.forEach(function (k) { p[k] = new T.Color(p[k]); }); });
  // current blended state (display-space colours)
  var S = {};
  COLS.forEach(function (k) { S[k] = new T.Color(); });
  function blend(e) {
    var i = 0;
    while (i < P.length - 2 && e > P[i + 1].e) i++;
    var a = P[i], b = P[i + 1], k = Math.max(0, Math.min(1, (e - a.e) / (b.e - a.e)));
    k = k * k * (3 - 2 * k);
    COLS.forEach(function (c) { S[c].copy(a[c]).lerp(b[c], k); });
    NUMS.forEach(function (n) { S[n] = a[n] + (b[n] - a[n]) * k; });
  }
  // inverse of three's ACES curve for a grey value: which scene value shows up as display value s (sRGB)
  function invTone(s) {
    var y = Math.pow(Math.max(0, s), 2.2);
    y = Math.min(0.97, y);
    var a = 1 - 0.983729 * y, b = 0.0245786 - 0.432951 * y, c = -(0.000090537 + 0.238081 * y);
    return 0.6 * (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a);
  }

  /* ---------------- sky shader ---------------- */
  var SKY_VS = "varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }";
  function skyFS(oct) {
    return [
      "uniform vec3 top, mid, horS, horA, glow, cl, cs, sunDir, moonDir, sunC;",
      "uniform float time, cover, stars, exposure, isEnv, night, rain, flash;",
      "varying vec3 vDir;",
      "float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }",
      "float h13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }",
      "float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h12(i), h12(i + vec2(1., 0.)), f.x), mix(h12(i + vec2(0., 1.)), h12(i + vec2(1., 1.)), f.x), f.y); }",
      "float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < " + oct + "; i++) { v += a * vn(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return v; }",
      "vec3 invTone(vec3 s){ vec3 y = min(pow(max(s, 0.), vec3(2.2)), 0.97);",
      " vec3 a = 1. - 0.983729 * y, b = 0.0245786 - 0.432951 * y, c = -(0.000090537 + 0.238081 * y);",
      " return 0.6 * (-b + sqrt(max(b * b - 4. * a * c, 0.))) / (2. * a); }",
      "void main(){",
      " vec3 d = normalize(vDir); float h = d.y;",
      " float tw = dot(normalize(d.xz + 1e-4), normalize(sunDir.xz + 1e-4)) * 0.5 + 0.5;",
      " vec3 hor = mix(horA, horS, tw * tw);",
      " vec3 col = mix(hor, mid, smoothstep(0.0, 0.24, h));",
      " col = mix(col, top, smoothstep(0.12, 0.85, h));",
      " if (h < 0.) col = mix(hor, hor * 0.6, smoothstep(0., -0.3, h));",
      " float s = max(dot(d, sunDir), 0.);",
      " col += glow * (pow(s, 24.) * 0.35 + pow(s, 5.) * 0.15) * (1. - rain * 0.75);",
      // stars that twinkle, hidden by cloud
      " float cc = 0.;",
      " if (h > 0.) {",
      "  vec2 uv = d.xz / (h + 0.12);",
      "  vec2 w = vec2(time * 0.0065, time * 0.0024);",
      "  float n = fbm(uv * 1.05 + w + vec2(3., 1.));",
      "  float n2 = fbm(uv * 2.6 - w * 1.6 + 7.);",
      "  float dens = n * 0.72 + n2 * 0.36;",
      "  cc = smoothstep(1.02 - cover, 1.3 - cover * 0.9, dens) * smoothstep(0.0, 0.14, h);",
      "  if (stars > 0.01) { vec3 sd = d * 210.; vec3 cell = floor(sd); float hs = h13(cell); vec3 f = fract(sd) - 0.5;",
      "   float st = step(0.987, hs) * smoothstep(0.2, 0., length(f)) * (0.55 + 0.45 * sin(time * 2.7 + hs * 91.));",
      "   col += vec3(0.9, 0.93, 1.) * st * stars * smoothstep(0.02, 0.3, h) * (1. - cc); }",
      "  float lit = clamp(0.55 + (n - n2) * 1.7, 0., 1.);",
      "  vec3 ccol = mix(cs, cl, lit * 0.75 + pow(s, 3.) * 0.45);",
      "  ccol += glow * pow(s, 7.) * 0.55 * (1. - cc);",
      "  ccol += vec3(0.32, 0.18, 0.1) * night * (1. - lit) * 0.8;",
      "  col = mix(col, ccol, cc * 0.93);",
      " }",
      // city glow on the horizon at night, and lightning
      " col += vec3(0.4, 0.23, 0.12) * night * exp(-max(h, 0.) * 8.) * 0.5;",
      " col += vec3(0.75, 0.8, 1.) * flash * (0.4 + cc);",
      " col = invTone(col) / exposure;",
      // HDR discs so the sun and moon bloom
      " col += sunC * pow(s, 1800.) * 40. * (1. - cc * 0.85) * (1. - rain * 0.9);",
      " float m = max(dot(d, moonDir), 0.);",
      " col += vec3(0.85, 0.9, 1.) * (smoothstep(0.99975, 0.99985, m) * 3. + pow(m, 400.) * 0.25) * night * (1. - cc * 0.8) / exposure;",
      " if (isEnv > 0.5) col = min(col, vec3(16.));",
      " gl_FragColor = vec4(col, 1.);",
      " #include <tonemapping_fragment>",
      " #include <encodings_fragment>",
      "}",
    ].join("\n");
  }
  var SU;
  function makeSkyUniforms() {
    return {
      top: { value: new T.Color() }, mid: { value: new T.Color() }, horS: { value: new T.Color() }, horA: { value: new T.Color() },
      glow: { value: new T.Color() }, cl: { value: new T.Color() }, cs: { value: new T.Color() }, sunC: { value: new T.Color(1, 0.92, 0.8) },
      sunDir: { value: new T.Vector3(0, 1, 0) }, moonDir: { value: new T.Vector3(0, 1, 0) },
      time: { value: 0 }, cover: { value: 0.42 }, stars: { value: 0 }, exposure: { value: 1 }, isEnv: { value: 0 }, night: { value: 0 }, rain: { value: 0 }, flash: { value: 0 },
    };
  }
  function skyMaterial(uniforms, oct) {
    return new T.ShaderMaterial({ uniforms: uniforms, vertexShader: SKY_VS, fragmentShader: skyFS(oct), side: T.BackSide, depthWrite: false, fog: false });
  }

  /* ---------------- environment (image based light + reflections) ---------------- */
  var pm = null, envScene = null, envSky = null, envLit = null, envRT = null, envSig = "", envT = 99;
  function makeEnvScene() {
    envScene = new T.Scene();
    var eu = Object.assign({}, SU, { isEnv: { value: 1 } });
    envSky = new T.Mesh(new T.SphereGeometry(50, 32, 16), skyMaterial(eu, 4));
    envScene.add(envSky);
    var silM = new T.MeshBasicMaterial({ color: new T.Color(0.04, 0.045, 0.06) });
    envLit = new T.MeshBasicMaterial({ color: new T.Color(0.9, 0.55, 0.3) });
    var s = 11;
    function r() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
    for (var i = 0; i < 54; i++) {
      var a = (i / 54) * Math.PI * 2, rr = 33 + r() * 9, hh = 2 + r() * 11;
      var bx = new T.Mesh(new T.BoxGeometry(3 + r() * 4, hh, 3), r() < 0.2 ? envLit : silM);
      bx.position.set(Math.sin(a) * rr, hh / 2 - 1.5, Math.cos(a) * rr); bx.lookAt(0, hh / 2 - 1.5, 0); envScene.add(bx);
    }
    var eg = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshBasicMaterial({ color: new T.Color(0.1, 0.09, 0.085) }));
    eg.rotation.x = -Math.PI / 2; eg.position.y = -1.5; envScene.add(eg);
    envScene.userData.ground = eg.material;
  }
  function regenEnv() {
    if (!pm) pm = new T.PMREMGenerator(renderer);
    var tm = renderer.toneMapping;
    envLit.color.setRGB(0.9, 0.55, 0.3).multiplyScalar(0.35 + nightK * 2.2);
    envScene.userData.ground.color.setRGB(0.1, 0.09, 0.085).multiplyScalar(1 / ctx.exposure * (1 - wet * 0.3));
    var old = envRT;
    envRT = pm.fromScene(envScene, 0.02, 0.1, 100);
    renderer.toneMapping = tm;
    scene.environment = envRT.texture;
    if (old) old.dispose();
  }
  // High tier: a probe in front of the tower that sees the real city, for glass reflections
  var probe = null, probeT = 99, probeSig = "";
  function makeProbe() {
    var crt = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: false });
    probe = new T.CubeCamera(2, 3200, crt);
    probe.position.set(0, 62, 74);
    scene.add(probe);
  }
  function updateProbe() {
    var restore = ctx.hideRooms();
    var rainVis = rainObj && rainObj.visible;
    if (rainObj) rainObj.visible = false;
    var sp = ctx.sky.position.clone();
    ctx.sky.position.copy(probe.position);
    var mo = U.mirrorOn.value; U.mirrorOn.value = 0;
    probe.update(renderer, scene);
    U.mirrorOn.value = mo;
    ctx.sky.position.copy(sp);
    if (rainObj) rainObj.visible = rainVis;
    restore();
    (ctx.reflective || []).forEach(function (m) {
      if (m.envMap !== probe.renderTarget.texture) { m.envMap = probe.renderTarget.texture; m.needsUpdate = true; }
    });
  }
  function dropProbe() {
    (ctx.reflective || []).forEach(function (m) { if (m.envMap) { m.envMap = null; m.needsUpdate = true; } });
    if (probe) { scene.remove(probe); probe.renderTarget.dispose(); probe = null; }
  }

  /* ---------------- rain ---------------- */
  var rainObj = null, RAIN_BOX = new T.Vector3(110, 70, 110);
  var RAIN_VS = [
    "attribute vec4 seed; uniform float time, speed; uniform vec3 cam, box, wind; varying float vA;",
    "void main(){",
    " vec3 p = seed.xyz * box - vec3(wind.x, speed, wind.z) * time;",
    " p = mod(p - cam + box * 0.5, box) + cam - box * 0.5;",
    " vec3 vel = normalize(vec3(wind.x, -speed, wind.z));",
    " p -= vel * seed.w * 1.4;",
    " vA = 1. - seed.w * 0.85;",
    " vec4 mv = modelViewMatrix * vec4(p, 1.);",
    " vA *= smoothstep(2., 8., -mv.z) * (1. - smoothstep(40., 75., -mv.z));",
    " gl_Position = projectionMatrix * mv;",
    "}",
  ].join("\n");
  var RAIN_FS = "uniform vec3 col; uniform float alpha; varying float vA; void main(){ gl_FragColor = vec4(col, alpha * vA); }";
  function makeRain(n) {
    if (rainObj) { scene.remove(rainObj); rainObj.geometry.dispose(); rainObj.material.dispose(); rainObj = null; }
    var seeds = new Float32Array(n * 8), pos = new Float32Array(n * 6);
    for (var i = 0; i < n; i++) {
      var x = Math.random(), y = Math.random(), z = Math.random();
      seeds.set([x, y, z, 0, x, y, z, 1], i * 8);
    }
    var g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.setAttribute("seed", new T.BufferAttribute(seeds, 4));
    var m = new T.ShaderMaterial({
      uniforms: { time: { value: 0 }, speed: { value: 26 }, cam: { value: new T.Vector3() }, box: { value: RAIN_BOX }, wind: { value: new T.Vector3(3, 0, 1.5) }, col: { value: new T.Color(0.7, 0.75, 0.82) }, alpha: { value: 0 } },
      vertexShader: RAIN_VS, fragmentShader: RAIN_FS, transparent: true, depthWrite: false, fog: false, toneMapped: false,
    });
    rainObj = new T.LineSegments(g, m);
    rainObj.frustumCulled = false; rainObj.renderOrder = 5; rainObj.visible = false;
    scene.add(rainObj);
  }

  /* ---------------- time ---------------- */
  var hour = START_HOUR, nightK = 0, wet = 0, rainK = 0, flash = 0, flashT = 6;
  var sunV = new T.Vector3(), moonV = new T.Vector3(), lightV = new T.Vector3(), lastLight = new T.Vector3(), shadowT = 0;
  function mode() {
    var t = ctx.pref.time;
    if (typeof t === "number") return "fixed";
    if (t === "clock") return "clock";
    return ctx.reduced ? "fixed" : "cycle";
  }
  function sunAt(hr, out) {
    var h = ((hr - 12) / 12) * Math.PI;
    return out.set(-Math.sin(h), Math.cos(h) * 0.86 + 0.06, 0.72).normalize();
  }
  function moonAt(hr, out) {
    var h = ((hr - 12) / 12) * Math.PI;
    return out.set(Math.sin(h) * 0.7, 0.45 + Math.max(0, -Math.cos(h)) * 0.35, 0.8).normalize();
  }
  function clockHour() { var d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; }
  function smooth(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  var tmpC = new T.Color(), grey = new T.Color();
  function applySky(dt) {
    sunAt(hour, sunV); moonAt(hour, moonV);
    var e = sunV.y;
    blend(e);
    nightK = smooth(0.06, -0.14, e);
    // rain: greyer, darker, lower contrast
    var rk = rainK;
    if (rk > 0) {
      ["top", "mid", "horS", "horA", "cl", "cs"].forEach(function (k) {
        var c = S[k], l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
        grey.setRGB(l, l, l * 1.04).multiplyScalar(0.78);
        c.lerp(grey, rk * 0.8);
      });
      S.glow.multiplyScalar(1 - rk * 0.7);
    }
    var exp = S.exp * (1 + rk * 0.12);
    ctx.exposure = exp;
    var u = SU;
    u.top.value.copy(S.top); u.mid.value.copy(S.mid); u.horS.value.copy(S.horS); u.horA.value.copy(S.horA);
    u.glow.value.copy(S.glow); u.cl.value.copy(S.cl); u.cs.value.copy(S.cs);
    u.sunDir.value.copy(sunV); u.moonDir.value.copy(moonV);
    u.sunC.value.copy(S.light);
    u.stars.value = S.stars; u.exposure.value = exp; u.night.value = nightK; u.rain.value = rk;
    u.cover.value = 0.42 + rk * 0.55; u.flash.value = flash;
    // haze that blends into the horizon
    var hz = tmpC.copy(S.horA).lerp(S.horS, 0.35);
    var fog = scene.fog;
    if (ctx.tier && ctx.tier.post) fog.color.setRGB(invTone(hz.r) / exp, invTone(hz.g) / exp, invTone(hz.b) / exp);
    else fog.color.copy(hz);
    fog.density = 0.00082 + rk * 0.0011 + nightK * -0.00012;
    // sun by day, moon by night: one shadow-casting light that hands over while it is dim
    var sunI = S.li * smooth(-0.035, 0.03, e) * (1 - rk * 0.72);
    var moonI = S.li * smooth(-0.03, -0.12, e) * (1 - rk * 0.6);
    var useMoon = e < -0.035;
    lightV.copy(useMoon ? moonV : sunV);
    var sun = ctx.sun;
    sun.color.copy(useMoon ? tmpC.setRGB(0.66, 0.74, 0.91) : S.light);
    sun.intensity = useMoon ? moonI : sunI;
    sun.position.copy(lightV).multiplyScalar(320).add(sun.target.position);
    shadowT += dt;
    if (lightV.angleTo(lastLight) > 0.004 && shadowT > 0.25) { lastLight.copy(lightV); shadowT = 0; ctx.shadows(); }
    var hemi = ctx.hemi;
    hemi.color.copy(S.hs); hemi.groundColor.copy(S.hg);
    hemi.intensity = S.hi * (1 - rk * 0.15) + flash * 2.5;
    // windows: lights come on at dusk; after 23:00 offices empty out until the early shift
    var late = hour >= 23 || hour < 6 ? smooth(23, 26, hour < 12 ? hour + 24 : hour) * (1 - smooth(5, 6.5, hour < 12 ? hour : 0)) : 0;
    U.lightsOn.value = Math.max(0.08, S.lights - late * 0.18);
    U.lamps.value = Math.max(S.lamps, rk * 0.6);
    // daylight reaching into rooms behind the glass
    U.day.value = smooth(-0.06, 0.3, e) * (1 - rk * 0.3);
    // bloom and grading
    ctx.bloom.k = 0.2 + nightK * 0.3 + rk * 0.08;
    ctx.bloom.thr = 1.75 - nightK * 0.6;
    ctx.grade.sat = 1 - rk * 0.25;
    ctx.grade.tint.set(1 - nightK * 0.04, 1, 1 + nightK * 0.06);
    // signs and lit materials registered by the other modules
    ctx.glow.forEach(function (g) {
      var v = g.day + (g.night - g.day) * nightK;
      if (g.m.isMeshBasicMaterial) g.m.color.setScalar(v); else g.m.emissiveIntensity = v;
    });
  }

  /* ---------------- module hooks ---------------- */
  M.setup = function (c) {
    ctx = c; renderer = c.renderer; scene = c.scene; U = c.U;
    SU = makeSkyUniforms();
    var low = !ctx.tier || !ctx.tier.post;
    ctx.sky.material.dispose();
    ctx.sky.material = skyMaterial(SU, low ? 4 : 5);
    scene.fog = new T.FogExp2(new T.Color(1, 0.8, 0.6), 0.00082);
    ctx.reflective = ctx.reflective || [];
    if (ctx.MAT.glass) ctx.reflective.push(ctx.MAT.glass);
    makeEnvScene();
    hour = mode() === "fixed" ? (typeof ctx.pref.time === "number" ? ctx.pref.time : START_HOUR) : mode() === "clock" ? clockHour() : (typeof ctx.pref.cycleAt === "number" ? ctx.pref.cycleAt : START_HOUR);
    rainK = wet = ctx.pref.rain ? 1 : 0;
    applySky(0);
    regenEnv();
    makeRain(ctx.tier ? ctx.tier.rain : 900);
    ctx.api.time = function (h) {
      if (h === undefined) return { hour: hour, mode: mode(), pref: ctx.pref.time == null ? "cycle" : ctx.pref.time };
      if (h === "cycle" || h === "clock") ctx.pref.time = h === "cycle" ? undefined : h;
      else { ctx.pref.time = ((+h % 24) + 24) % 24; hour = ctx.pref.time; }
      if (h === "clock") hour = clockHour();
      ctx.savePref();
      envT = 99; probeT = 99;
      applySky(0); ctx.shadows(); ctx.kick && ctx.kick();
      return mode();
    };
    ctx.api.rain = function (on) {
      if (on === undefined) return !!ctx.pref.rain;
      ctx.pref.rain = !!on; ctx.savePref();
      return ctx.pref.rain;
    };
    // tests and screenshots: jump straight to the end of a weather change
    ctx.api.settle = function () { rainK = wet = ctx.pref.rain ? 1 : 0; envT = 99; probeT = 99; applySky(0); };
    ctx.api.state = function () { return { hour: +hour.toFixed(2), night: +nightK.toFixed(2), wet: +wet.toFixed(2), rain: +rainK.toFixed(2), exposure: +ctx.exposure.toFixed(2), lightsOn: +U.lightsOn.value.toFixed(2), lamps: +U.lamps.value.toFixed(2) }; };
  };
  M.built = function () {
    if (ctx.tier && ctx.tier.cube) { makeProbe(); }
  };
  M.tier = function (key) {
    makeRain(ctx.tier.rain);
    if (ctx.tier.cube && !probe) makeProbe();
    if (!ctx.tier.cube && probe) dropProbe();
    ctx.sky.material.dispose();
    ctx.sky.material = skyMaterial(SU, ctx.tier.post ? 5 : 4);
    envT = 99; probeT = 99;
  };
  var saveT = 0;
  M.update = function (dt, now) {
    var md = mode();
    if (md === "cycle") {
      hour = (hour + dt / CYCLE_SEC_PER_HOUR) % 24;
      saveT += dt;
      if (saveT > 15) { saveT = 0; ctx.pref.cycleAt = +hour.toFixed(3); ctx.savePref(); }
    } else if (md === "clock") hour = clockHour();
    // weather eases in and out; streets dry slower than they get wet
    var wantRain = ctx.pref.rain ? 1 : 0;
    rainK += Math.max(-dt / 6, Math.min(dt / 5, wantRain - rainK));
    wet += Math.max(-dt / 45, Math.min(dt / 9, wantRain - wet));
    U.wet.value = wet; U.rain.value = rainK;
    ctx.mirror.wet = wet > 0.02;
    // lightning now and then at night in the rain
    flash = Math.max(0, flash - dt * 4);
    if (rainK > 0.8 && nightK > 0.5 && !ctx.reduced) { flashT -= dt; if (flashT < 0) { flash = 1; flashT = 9 + Math.random() * 18; } }
    SU.time.value = ctx.reduced ? 40 : now;
    applySky(dt);
    if (rainObj) {
      rainObj.visible = rainK > 0.02;
      var ru = rainObj.material.uniforms;
      ru.time.value = now; ru.cam.value.copy(ctx.camera.position);
      ru.alpha.value = rainK * (0.28 + nightK * 0.12);
      ru.col.value.setRGB(0.62, 0.67, 0.75).multiplyScalar(ctx.tier && ctx.tier.post ? 1.6 / ctx.exposure : 1);
      ru.speed.value = ctx.reduced ? 6 : 26;
    }
    // refresh reflections when the light has changed enough
    envT += dt; probeT += dt;
    var sig = (Math.round(sunV.y * 40) / 40) + ":" + Math.round(wet * 6) + ":" + (ctx.tier && ctx.tier.post ? 1 : 0);
    if (sig !== envSig && envT > (ctx.tier && ctx.tier.post ? 2 : 6)) { envSig = sig; envT = 0; regenEnv(); }
    if (probe && (probeT > 12 || (sig !== probeSig && probeT > 4))) { probeSig = sig; probeT = 0; updateProbe(); }
    return md === "cycle" || rainK > 0.01;
  };
})();
