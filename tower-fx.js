/* Finance Ninja tower: render pipeline.
   Quality tiers (Low / Medium / High, auto-detected), an HDR scene target with hand-written post effects
   for three.js r149 (bloom, screen-space ambient occlusion, ACES tone mapping, vignette, film grain),
   a planar mirror for wet roads and water, and the shader patches the city materials share.
   Loaded before tower.js; it registers itself in window.FNTowerExt. */
(function () {
  "use strict";
  var T = window.THREE;
  if (!T) return;
  var M = { name: "fx", order: 0 };
  (window.FNTowerExt = window.FNTowerExt || []).push(M);

  var ctx, renderer, scene, camera, U;

  /* ---------------- quality tiers ---------------- */
  var TIERS = {
    low: { label: "Low", post: false, ssao: false, mirror: false, cube: false, pr: 1.25, prPhone: 1.5, shadow: 1024, rain: 900, detail: 0.45 },
    med: { label: "Medium", post: true, ssao: false, mirror: false, cube: false, pr: 1.5, shadow: 2048, rain: 2600, detail: 0.75 },
    high: { label: "High", post: true, ssao: true, mirror: true, cube: true, pr: 2, shadow: 2048, rain: 5200, detail: 1 },
  };
  function gpuName(r) {
    try {
      var gl = r.getContext(), ext = gl.getExtension("WEBGL_debug_renderer_info");
      return (ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || "";
    } catch (e) { return ""; }
  }
  // phones and software renderers start on Low; laptops on integrated graphics on Medium; the rest on High
  function detect(r) {
    var name = gpuName(r);
    if (ctx.phone) return "low";
    if (/swiftshader|llvmpipe|software|basic render|softpipe/i.test(name)) return "low";
    if (!r.capabilities.isWebGL2 || !floatOK(r)) return "low";
    var cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8;
    if (/intel|mali|adreno|powervr|apple gpu|vivante/i.test(name) || cores <= 4 || mem <= 4) return "med";
    return "high";
  }
  function floatOK(r) { return r.capabilities.isWebGL2 && !!r.extensions.has("EXT_color_buffer_float"); }
  var tierKey = "low", tier = TIERS.low, autoTier = "low";
  function chooseTier() {
    autoTier = detect(renderer);
    // a tier the frame-rate governor stepped down to on this device caps the automatic choice
    var RANK = { low: 0, med: 1, high: 2 };
    if (ctx.pref.qa && RANK[ctx.pref.qa] < RANK[autoTier]) autoTier = ctx.pref.qa;
    var want = ctx.pref.q && TIERS[ctx.pref.q] ? ctx.pref.q : autoTier;
    if (TIERS[want].post && !floatOK(renderer)) want = "low";
    return want;
  }

  /* ---------------- shared uniforms ---------------- */
  function makeUniforms() {
    return {
      time: { value: 0 }, wet: { value: 0 }, rain: { value: 0 }, lightsOn: { value: 0.15 }, lamps: { value: 0 }, day: { value: 1 },
      mirror: { value: null }, mirrorMat: { value: new T.Matrix4() }, mirrorOn: { value: 0 },
      gAO: { value: null }, gAOBox: { value: new T.Vector4(0, 0, 1, 1) }, gAOOn: { value: 0 },
    };
  }

  /* ---------------- full-screen passes ---------------- */
  var FS_VS = "varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  var fsScene, fsCam, fsMesh;
  function passMat(frag, uniforms, additive) {
    return new T.ShaderMaterial({
      uniforms: uniforms, vertexShader: FS_VS, fragmentShader: frag, depthTest: false, depthWrite: false,
      blending: additive ? T.AdditiveBlending : T.NoBlending, transparent: !!additive, toneMapped: false,
    });
  }
  function pass(m, target, keep) {
    fsMesh.material = m;
    renderer.setRenderTarget(target);
    var ac = renderer.autoClear;
    renderer.autoClear = !keep;
    renderer.render(fsScene, fsCam);
    renderer.autoClear = ac;
  }
  var GL_COMMON = [
    "float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }",
  ].join("\n");

  // bright pass: 4 bilinear taps (a 4x4 box), soft knee threshold, firefly clamp
  var BRIGHT_FS = [
    "uniform sampler2D tSrc; uniform vec2 texel; uniform float thr, knee, exposure; varying vec2 vUv;",
    "void main(){",
    " vec3 c = texture2D(tSrc, vUv + texel * vec2(-1., -1.)).rgb + texture2D(tSrc, vUv + texel * vec2(1., -1.)).rgb",
    "        + texture2D(tSrc, vUv + texel * vec2(-1., 1.)).rgb + texture2D(tSrc, vUv + texel * vec2(1., 1.)).rgb;",
    " c *= 0.25 * exposure;",
    " float br = max(c.r, max(c.g, c.b));",
    " float soft = clamp(br - thr + knee, 0., 2. * knee); soft = soft * soft / (4. * knee + 1e-4);",
    " c *= max(soft, br - thr) / max(br, 1e-4);",
    " gl_FragColor = vec4(min(c, vec3(24.)), 1.);",
    "}",
  ].join("\n");
  // dual-filter blur: 5-tap down, 8-tap up (added onto the level below)
  var DOWN_FS = [
    "uniform sampler2D tSrc; uniform vec2 texel; varying vec2 vUv;",
    "void main(){",
    " vec3 s = texture2D(tSrc, vUv).rgb * 4.;",
    " s += texture2D(tSrc, vUv - texel).rgb + texture2D(tSrc, vUv + texel).rgb;",
    " s += texture2D(tSrc, vUv + vec2(texel.x, -texel.y)).rgb + texture2D(tSrc, vUv - vec2(texel.x, -texel.y)).rgb;",
    " gl_FragColor = vec4(s / 8., 1.);",
    "}",
  ].join("\n");
  var UP_FS = [
    "uniform sampler2D tSrc; uniform vec2 texel; uniform float k; varying vec2 vUv;",
    "void main(){ vec2 o = texel;",
    " vec3 s = texture2D(tSrc, vUv + vec2(-o.x * 2., 0.)).rgb + texture2D(tSrc, vUv + vec2(o.x * 2., 0.)).rgb;",
    " s += texture2D(tSrc, vUv + vec2(0., o.y * 2.)).rgb + texture2D(tSrc, vUv + vec2(0., -o.y * 2.)).rgb;",
    " s += (texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb",
    "     + texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb) * 2.;",
    " gl_FragColor = vec4(s / 12. * k, 1.);",
    "}",
  ].join("\n");
  // screen-space ambient occlusion from the resolved depth buffer (half resolution)
  var SSAO_FS = [
    "uniform sampler2D tDepth; uniform mat4 projInv, proj; uniform vec2 res; uniform vec3 kern[12]; uniform float radius;",
    "varying vec2 vUv;",
    GL_COMMON,
    "vec3 vpos(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 p = projInv * vec4(uv * 2. - 1., d * 2. - 1., 1.); return p.xyz / p.w; }",
    "void main(){",
    " float d0 = texture2D(tDepth, vUv).x;",
    " if (d0 >= 0.99999) { gl_FragColor = vec4(1.); return; }",
    " vec3 P = vpos(vUv);",
    " vec2 px = 1. / res;",
    " vec3 N = normalize(cross(vpos(vUv + vec2(px.x, 0.)) - P, vpos(vUv + vec2(0., px.y)) - P));",
    " if (dot(N, P) > 0.) N = -N;",
    " float dist = -P.z;",
    " float r = radius * clamp(dist / 45., 0.6, 5.);",
    " float a = hash12(mod(floor(vUv * res), 4.)) * 6.2831;",
    " vec3 rv = vec3(cos(a), sin(a), 0.);",
    " vec3 Tn = normalize(rv - N * dot(rv, N)); vec3 Bn = cross(N, Tn); mat3 tbn = mat3(Tn, Bn, N);",
    " float occ = 0.;",
    " for (int i = 0; i < 12; i++) {",
    "  vec3 S = P + tbn * kern[i] * r;",
    "  vec4 o = proj * vec4(S, 1.); vec2 suv = o.xy / o.w * 0.5 + 0.5;",
    "  float sz = vpos(suv).z;",
    "  float rc = smoothstep(0., 1., r / max(abs(P.z - sz), 1e-3));",
    "  occ += (sz >= S.z + 0.03 * r ? 1. : 0.) * rc;",
    " }",
    " float ao = 1. - occ / 12.;",
    " ao = mix(ao, 1., smoothstep(380., 900., dist));",
    " gl_FragColor = vec4(vec3(ao), 1.);",
    "}",
  ].join("\n");
  var BLUR_FS = [
    "uniform sampler2D tSrc; uniform vec2 texel; varying vec2 vUv;",
    // four bilinear taps average exactly the 4x4 block that the rotation pattern repeats over
    "void main(){ float s = texture2D(tSrc, vUv + texel * vec2(-1., -1.)).r + texture2D(tSrc, vUv + texel * vec2(1., -1.)).r",
    " + texture2D(tSrc, vUv + texel * vec2(-1., 1.)).r + texture2D(tSrc, vUv + texel * vec2(1., 1.)).r;",
    " gl_FragColor = vec4(vec3(s / 4.), 1.); }",
  ].join("\n");
  // composite: AO, bloom, exposure, ACES (same curve as three.js), grading, sRGB, vignette, grain
  var COMP_FS = [
    "uniform sampler2D tScene, tBloom, tAO; uniform float bloomK, exposure, vig, grain, time, aoK, useAO, sat, showAO; uniform vec2 res; uniform vec3 tint;",
    "varying vec2 vUv;",
    GL_COMMON,
    "vec3 RRTAndODTFit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }",
    "vec3 aces(vec3 c){",
    " const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));",
    " const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));",
    " c = I * (c / 0.6); c = RRTAndODTFit(c); c = O * c; return clamp(c, 0., 1.); }",
    "vec3 srgb(vec3 c){ return mix(pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }",
    "void main(){",
    " vec3 c = texture2D(tScene, vUv).rgb;",
    " if (useAO > 0.5) { float ao = texture2D(tAO, vUv).r; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= mix(1., ao, aoK * (1. - smoothstep(0.5, 2.5, l))); }",
    " c += texture2D(tBloom, vUv).rgb * bloomK;",
    " c = aces(c * exposure * tint);",
    " float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l2), c, sat);",
    " c = srgb(c);",
    " vec2 q = vUv - 0.5; q.x *= res.x / res.y;",
    " c *= 1. - vig * smoothstep(0.35, 1.05, length(q));",
    " if (showAO > 0.5) c = vec3(texture2D(tAO, vUv).r);",
    " float n = hash12(vUv * res + fract(time * 7.13) * vec2(311.7, 183.3)) - 0.5;",
    " c += n * grain * (1.15 - c);",
    " gl_FragColor = vec4(c, 1.);",
    "}",
  ].join("\n");

  var rt = null, aoRT = null, aoRT2 = null, mips = [], NM = 5;
  var mBright, mDown, mUp, mSSAO, mBlur, mComp;
  var kernel = [];
  function makeKernel() {
    kernel = [];
    var s = 7;
    function r() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
    for (var i = 0; i < 12; i++) {
      var v = new T.Vector3(r() * 2 - 1, r() * 2 - 1, 0.15 + r() * 0.85).normalize();
      var sc = i / 12; sc = 0.12 + sc * sc * 0.88;
      kernel.push(v.multiplyScalar(sc * (0.6 + r() * 0.4)));
    }
  }
  function hdrRT(w, h, o) {
    var t = new T.WebGLRenderTarget(w, h, Object.assign({ type: T.HalfFloatType, depthBuffer: false, stencilBuffer: false }, o || {}));
    t.texture.minFilter = t.texture.magFilter = T.LinearFilter;
    t.texture.generateMipmaps = false;
    return t;
  }
  function freeTargets() {
    [rt, aoRT, aoRT2].concat(mips).forEach(function (t) { if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } });
    rt = aoRT = aoRT2 = null; mips = [];
  }
  var W = 1, H = 1;
  function makeTargets() {
    freeTargets();
    if (!tier.post) return;
    var pr = renderer.getPixelRatio();
    W = Math.max(2, Math.floor(ctx.host.clientWidth * pr)); H = Math.max(2, Math.floor(ctx.host.clientHeight * pr));
    rt = hdrRT(W, H, { depthBuffer: true, samples: 4 });
    if (tier.ssao) {
      rt.depthTexture = new T.DepthTexture(W, H);
      rt.depthTexture.type = T.UnsignedIntType;
      var aw = Math.max(2, W >> 1), ah = Math.max(2, H >> 1);
      aoRT = new T.WebGLRenderTarget(aw, ah, { depthBuffer: false }); aoRT2 = new T.WebGLRenderTarget(aw, ah, { depthBuffer: false });
    }
    var w = W, h = H;
    for (var i = 0; i < NM; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); mips.push(hdrRT(w, h)); }
  }
  function makePasses() {
    var tri = new T.BufferGeometry();
    tri.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    fsMesh = new T.Mesh(tri, null); fsMesh.frustumCulled = false;
    fsScene = new T.Scene(); fsScene.add(fsMesh);
    fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    mBright = passMat(BRIGHT_FS, { tSrc: { value: null }, texel: { value: new T.Vector2() }, thr: { value: 1.2 }, knee: { value: 0.5 }, exposure: { value: 1 } });
    mDown = passMat(DOWN_FS, { tSrc: { value: null }, texel: { value: new T.Vector2() } });
    mUp = passMat(UP_FS, { tSrc: { value: null }, texel: { value: new T.Vector2() }, k: { value: 1 } }, true);
    makeKernel();
    mSSAO = passMat(SSAO_FS, { tDepth: { value: null }, projInv: { value: new T.Matrix4() }, proj: { value: new T.Matrix4() }, res: { value: new T.Vector2() }, kern: { value: kernel }, radius: { value: 1.1 } });
    mBlur = passMat(BLUR_FS, { tSrc: { value: null }, texel: { value: new T.Vector2() } });
    mComp = passMat(COMP_FS, {
      tScene: { value: null }, tBloom: { value: null }, tAO: { value: null }, bloomK: { value: 0.5 }, exposure: { value: 1 }, vig: { value: 0.3 },
      grain: { value: 0.035 }, time: { value: 0 }, aoK: { value: 0.75 }, useAO: { value: 0 }, showAO: { value: 0 }, sat: { value: 1 }, res: { value: new T.Vector2(1, 1) }, tint: { value: new T.Vector3(1, 1, 1) },
    });
  }

  /* ---------------- planar mirror (wet roads, river) ---------------- */
  // wet: streets are wet (mirror at road level); water: the river is in view (mirror at water level)
  var mir = { rt: null, cam: new T.PerspectiveCamera(), wet: false, water: false, waterY: -1.6, roadY: 0.02, y: 0.02 };
  function mirrorNeeded() { if (!tier.mirror || !(mir.wet || mir.water)) return false; mir.y = mir.wet ? mir.roadY : mir.waterY; return true; }
  var _v = new T.Vector3(), _n = new T.Vector3(0, 1, 0), _p = new T.Vector3(), _t = new T.Vector3(), _rm = new T.Matrix4(), _pl = new T.Plane(), _c4 = new T.Vector4(), _q4 = new T.Vector4();
  function renderMirror() {
    var w = Math.max(2, W >> 1), h = Math.max(2, H >> 1);
    if (!mir.rt || mir.rt.width !== w || mir.rt.height !== h) {
      if (mir.rt) mir.rt.dispose();
      mir.rt = hdrRT(w, h, { depthBuffer: true });
      U.mirror.value = mir.rt.texture;
    }
    var cam = camera, vc = mir.cam;
    _p.set(0, mir.y, 0);
    _v.setFromMatrixPosition(cam.matrixWorld);
    if (_v.y <= mir.y + 0.05) { U.mirrorOn.value = 0; return; }
    vc.copy(cam);
    var cp = _v.clone();
    _v.y = 2 * mir.y - _v.y;
    _rm.extractRotation(cam.matrixWorld);
    _t.set(0, 0, -1).applyMatrix4(_rm).add(cp);
    _t.y = 2 * mir.y - _t.y;
    vc.position.copy(_v);
    vc.up.set(0, 1, 0).applyMatrix4(_rm); vc.up.y = -vc.up.y;
    vc.lookAt(_t);
    vc.updateMatrixWorld();
    vc.projectionMatrix.copy(cam.projectionMatrix);
    U.mirrorMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    // oblique near plane so nothing under the mirror is drawn
    _pl.setFromNormalAndCoplanarPoint(_n, _p).applyMatrix4(vc.matrixWorldInverse);
    _c4.set(_pl.normal.x, _pl.normal.y, _pl.normal.z, _pl.constant);
    var e = vc.projectionMatrix.elements;
    _q4.set((Math.sign(_c4.x) + e[8]) / e[0], (Math.sign(_c4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    _c4.multiplyScalar(2 / _c4.dot(_q4));
    e[2] = _c4.x; e[6] = _c4.y; e[10] = _c4.z + 1; e[14] = _c4.w;
    vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
    // the mirror texture is unbound while drawing into it, so surfaces that sample it cannot loop
    var restore = ctx.hideRooms();
    var sp = ctx.sky.position.clone();
    ctx.sky.position.copy(vc.position);
    U.mirrorOn.value = 0; U.mirror.value = null;
    renderer.setRenderTarget(mir.rt);
    renderer.render(scene, vc);
    U.mirror.value = mir.rt.texture;
    ctx.sky.position.copy(sp);
    restore();
    U.mirrorOn.value = 1;
  }

  /* ---------------- shader patches shared by the city ---------------- */
  var NOISE = [
    "float fxh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }",
    "float fxn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);",
    " return mix(mix(fxh(i), fxh(i + vec2(1., 0.)), f.x), mix(fxh(i + vec2(0., 1.)), fxh(i + vec2(1., 1.)), f.x), f.y); }",
    // expanding rain rings on puddles
    "vec2 fxRipple(vec2 p, float t){ vec2 acc = vec2(0.); for (int k = 0; k < 2; k++) { vec2 q = p * (2.3 + float(k) * 1.7) + float(k) * 7.1; vec2 c = floor(q); vec2 f = fract(q) - 0.5;",
    "  float h = fxh(c + float(k)); vec2 o = vec2(fxh(c + 3.1), fxh(c + 5.7)) - 0.5; vec2 d = f - o * 0.6; float ph = fract(t * (0.9 + h * 0.6) + h);",
    "  float r = length(d); float ring = sin((r - ph * 0.55) * 42.) * smoothstep(0.08, 0., abs(r - ph * 0.55)) * (1. - ph); acc += d / max(r, 1e-3) * ring; } return acc; }",
  ].join("\n");
  function addWorldPos(sh) {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
      .replace("#include <project_vertex>", "#include <project_vertex>\n{ vec4 wp4 = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n wp4 = instanceMatrix * wp4;\n#endif\n vWP = (modelMatrix * wp4).xyz; }");
  }
  /* Ground-like surfaces: world-space macro variation (no visible tiling), the ground AO map, wetness with
     puddles, rain ripples and planar reflections. o: { macro: 0..1, wetBase: 0..1, puddles: bool, mirror: bool } */
  function patchSurface(m, o) {
    o = o || {};
    m.onBeforeCompile = function (sh) {
      ["time", "wet", "rain", "mirror", "mirrorMat", "mirrorOn", "gAO", "gAOBox", "gAOOn"].forEach(function (k) { sh.uniforms["u_" + k] = U[k]; });
      addWorldPos(sh);
      var mac = (o.macro == null ? 0.22 : o.macro).toFixed(3), wb = (o.wetBase == null ? 0.55 : o.wetBase).toFixed(3);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", [
          "#include <common>", "varying vec3 vWP;",
          "uniform float u_time, u_wet, u_rain, u_mirrorOn, u_gAOOn; uniform sampler2D u_mirror, u_gAO; uniform mat4 u_mirrorMat; uniform vec4 u_gAOBox;",
          NOISE, "float wetM = 0., pud = 0.;",
        ].join("\n"))
        .replace("#include <map_fragment>", [
          "#include <map_fragment>",
          "{ float mn = fxn(vWP.xz * 0.043) * 0.6 + fxn(vWP.xz * 0.21 + 9.) * 0.4; diffuseColor.rgb *= mix(1. - " + mac + ", 1. + " + mac + " * 0.5, mn); }",
          "if (u_gAOOn > 0.5) { vec2 aq = (vWP.xz - u_gAOBox.xy) / u_gAOBox.zw; if (aq.x > 0. && aq.x < 1. && aq.y > 0. && aq.y < 1.) diffuseColor.rgb *= texture2D(u_gAO, aq).r; }",
          o.puddles === false ? "" : "pud = smoothstep(0.56, 0.7, fxn(vWP.xz * 0.09 + 3.1) * 0.72 + fxn(vWP.xz * 0.47) * 0.28);",
          "wetM = u_wet * mix(" + wb + ", 1., pud);",
          "diffuseColor.rgb *= 1. - 0.45 * wetM;",
        ].join("\n"))
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.05, wetM * mix(0.75, 1., pud));")
        .replace("#include <normal_fragment_maps>", [
          "#include <normal_fragment_maps>",
          "if (u_rain > 0.01) { vec2 rp = fxRipple(vWP.xz, u_time); normal = normalize(normal + (viewMatrix * vec4(rp.x, 0., rp.y, 0.)).xyz * u_rain * (0.15 + pud) * 0.55); }",
        ].join("\n"))
        .replace("#include <output_fragment>", [
          o.mirror === false ? "" : [
            "if (u_mirrorOn > 0.5 && wetM > 0.01) {",
            " vec4 mp = u_mirrorMat * vec4(vWP, 1.); vec2 muv = mp.xy / mp.w + normal.xy * 0.035;",
            " vec3 vd = normalize(vViewPosition); float fr = 0.06 + 0.94 * pow(1. - clamp(dot(vd, normal), 0., 1.), 4.);",
            " outgoingLight = mix(outgoingLight, outgoingLight * 0.35 + texture2D(u_mirror, muv).rgb, wetM * mix(0.35, 0.9, pud) * fr * 1.6);",
            "}",
          ].join("\n"),
          "#include <output_fragment>",
        ].join("\n"));
    };
    m.customProgramCacheKey = function () { return "surf" + (o.macro || 0) + (o.wetBase || 0) + (o.puddles === false) + (o.mirror === false); };
    return m;
  }
  /* Office windows that switch on one by one at dusk. The emissive map stores brightness in red and a random
     id in green; a window is lit when its id is below u_lightsOn. Each instance gets its own id offset. */
  function patchWindows(m) {
    if (m.emissiveMap) m.emissiveMap.encoding = T.LinearEncoding;
    m.onBeforeCompile = function (sh) {
      sh.uniforms.u_lightsOn = U.lightsOn;
      sh.uniforms.u_time = U.time;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying float vSeed;")
        .replace("#include <project_vertex>", "#include <project_vertex>\n#ifdef USE_INSTANCING\n vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);\n#else\n vSeed = fract(sin(dot(modelMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);\n#endif");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vSeed; uniform float u_lightsOn, u_time;")
        .replace("#include <emissivemap_fragment>", [
          "#ifdef USE_EMISSIVEMAP",
          " vec4 emC = texture2D(emissiveMap, vUv);",
          " float wid = fract(emC.g + vSeed);",
          " float on = smoothstep(wid - 0.015, wid, u_lightsOn);",
          // a few lights flicker: fluorescent tubes on their way out
          " float fl = step(0.985, fract(wid * 91.7)) * step(0.5, fract(sin(floor(u_time * 9.) + wid * 311.) * 4375.85));",
          // blue channel: cool white offices versus warm ones
          " totalEmissiveRadiance *= emC.r * on * (1. - fl * 0.85) * mix(vec3(1.0, 0.74, 0.46), vec3(0.78, 0.88, 1.0), emC.b);",
          "#endif",
        ].join("\n"));
    };
    m.customProgramCacheKey = function () { return "win"; };
    return m;
  }

  /* ---------------- module hooks ---------------- */
  var vigEl = null;
  function applyTier(key, first) {
    tierKey = key; tier = TIERS[key];
    ctx.tier = tier; ctx.tierKey = key;
    var dpr = window.devicePixelRatio || 1;
    renderer.setPixelRatio(Math.min(dpr, ctx.phone && tier.prPhone ? tier.prPhone : tier.pr, !ctx.pref.q && ctx.pref.qpr ? ctx.pref.qpr : 9));
    renderer.toneMapping = tier.post ? T.NoToneMapping : T.ACESFilmicToneMapping;
    ctx.shadowSize = ctx.phone ? 1024 : tier.shadow;
    if (!first) {
      var w = ctx.host.clientWidth, h = ctx.host.clientHeight;
      if (w && h) renderer.setSize(w, h, false);
      makeTargets();
      if (!tier.mirror) U.mirrorOn.value = 0;
      ctx.hook("tier", key);
    }
    if (vigEl) vigEl.hidden = tier.post;
  }
  M.setup = function (c) {
    ctx = c; renderer = c.renderer; scene = c.scene; camera = c.camera;
    U = ctx.U = makeUniforms();
    ctx.patchSurface = patchSurface;
    ctx.patchWindows = patchWindows;
    ctx.mirror = mir;
    ctx.exposure = 1; ctx.bloom = { k: 0.5, thr: 1.4 }; ctx.grade = { sat: 1, tint: new T.Vector3(1, 1, 1) };
    renderer.info.autoReset = false;
    makePasses();
    // a cheap CSS vignette for the Low tier, which skips the post effects
    vigEl = document.createElement("div");
    vigEl.className = "tw-vig";
    ctx.canvas.insertAdjacentElement("afterend", vigEl);
    applyTier(chooseTier(), true);
    ctx.api.quality = function (k) {
      if (k === undefined) return { key: tierKey, auto: autoTier, pref: ctx.pref.q || "auto", tiers: Object.keys(TIERS), stepped: ctx.pref.qa || (ctx.pref.qpr ? "pr" : null), governed: ctx.governed || null };
      ctx.pref.q = k === "auto" ? undefined : k;
      // choosing Auto again forgets what the governor learned, so the device gets a fresh try
      if (k === "auto") { delete ctx.pref.qa; delete ctx.pref.qpr; gov.bad = 0; gov.wait = 4; }
      ctx.savePref();
      applyTier(chooseTier(), false);
      return tierKey;
    };
    // debugging aid: show the ambient occlusion buffer on its own
    ctx.api.showAO = function (on) { mComp.uniforms.showAO.value = on ? 1 : 0; };
  };
  M.resize = function () { makeTargets(); };
  /* ---------------- frame-rate governor ----------------
     Only while the tier is on Auto: if full-rate frames stay under 40 fps (24 on a phone, which is capped at 30)
     for two 3-second windows in a row, step down a tier, and on Low drop the pixel ratio to 1. The step is
     remembered in the prefs (qa, qpr) so the next visit starts there. */
  var gov = { n: 0, sum: 0, bad: 0, wait: 5, last: 0 };
  function governor() {
    // real time between rendered frames (the loop's dt is clamped, which would hide a very slow device)
    var t = performance.now() / 1000, dt = gov.last ? t - gov.last : 0, cap = ctx.frameCap || 0;
    gov.last = t;
    if (ctx.pref.q || cap > 1 / 26 || document.hidden || !dt || dt > 1.5) { gov.n = 0; gov.sum = 0; return; }
    if (gov.wait > 0) { gov.wait -= dt; return; }
    gov.sum += dt; gov.n++;
    if (gov.sum < 3) return;
    var fps = gov.n / gov.sum, floor = cap > 0 ? 0.8 / cap : 40;
    gov.n = 0; gov.sum = 0;
    gov.bad = fps < floor ? gov.bad + 1 : 0;
    if (gov.bad < 2) return;
    gov.bad = 0; gov.wait = 6;
    var next = tierKey === "high" ? "med" : tierKey === "med" ? "low" : null;
    if (next) ctx.pref.qa = next;
    else if (!ctx.pref.qpr) ctx.pref.qpr = 1;
    else return;
    ctx.savePref();
    applyTier(chooseTier(), false);
    ctx.governed = { at: Math.round(fps), to: tierKey, pr: renderer.getPixelRatio() };
  }
  M.render = function (dt, now) {
    governor();
    renderer.info.reset();
    U.time.value = now;
    renderer.toneMappingExposure = ctx.exposure;
    if (!tier.post || !rt) {
      // Low tier: straight to the screen with three's own tone mapping
      if (mirrorNeeded()) renderMirror(); else U.mirrorOn.value = 0;
      return false;
    }
    if (mirrorNeeded()) renderMirror(); else U.mirrorOn.value = 0;
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    var useAO = tier.ssao && aoRT && rt.depthTexture;
    if (useAO) {
      var su = mSSAO.uniforms;
      su.tDepth.value = rt.depthTexture;
      su.projInv.value.copy(camera.projectionMatrixInverse);
      su.proj.value.copy(camera.projectionMatrix);
      su.res.value.set(aoRT.width, aoRT.height);
      pass(mSSAO, aoRT);
      mBlur.uniforms.tSrc.value = aoRT.texture; mBlur.uniforms.texel.value.set(1 / aoRT.width, 1 / aoRT.height);
      pass(mBlur, aoRT2);
    }
    // bloom
    var b = mBright.uniforms;
    b.tSrc.value = rt.texture; b.texel.value.set(1 / W, 1 / H); b.thr.value = ctx.bloom.thr; b.exposure.value = ctx.exposure;
    pass(mBright, mips[0]);
    for (var i = 1; i < NM; i++) {
      mDown.uniforms.tSrc.value = mips[i - 1].texture; mDown.uniforms.texel.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height);
      pass(mDown, mips[i]);
    }
    for (var j = NM - 1; j > 0; j--) {
      mUp.uniforms.tSrc.value = mips[j].texture; mUp.uniforms.texel.value.set(0.5 / mips[j].width, 0.5 / mips[j].height); mUp.uniforms.k.value = 0.85;
      pass(mUp, mips[j - 1], true);
    }
    var cu = mComp.uniforms;
    cu.tScene.value = rt.texture; cu.tBloom.value = mips[0].texture; cu.tAO.value = useAO ? aoRT2.texture : null; cu.useAO.value = useAO ? 1 : 0;
    cu.bloomK.value = ctx.bloom.k; cu.exposure.value = ctx.exposure; cu.time.value = ctx.reduced ? 0 : now;
    cu.res.value.set(W, H); cu.sat.value = ctx.grade.sat; cu.tint.value.copy(ctx.grade.tint);
    cu.grain.value = ctx.reduced ? 0.02 : 0.035;
    pass(mComp, null);
    return true;
  };
})();
