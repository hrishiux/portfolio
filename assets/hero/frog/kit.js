/* Frog hill v2 — shared runner for the pages in this folder.

   Kit.run({ canvas, frag, textures, uniforms, focus, dpr }) draws one
   full-screen WebGL2 fragment shader. Every shader gets:
     uRes      canvas size in px
     uTime     seconds (paused while the page is hidden or the canvas is offscreen)
     uMap      scene mapping: sceneUV = fragPx * uMap.xy + uMap.zw
               (16:9 scene, cover-fit, y down, so it matches image rows)
     uMouse    xy = pointer in scene uv, z = presence (eases 0..1)
     uClicks   last 4 clicks: xy = scene uv, z = age in s, w = 1 if used
   Pages opened from disk (file://) work because every image arrives as a
   data URL (media/*.js), never a file path.

   URL params: ?t=12 freezes time at 12 s (for screenshots), ?embed=1 hides
   page chrome (used by the showcase cards). */
(function () {
  'use strict';
  const Q = new URLSearchParams(location.search);
  const FROZEN = Q.has('t') ? parseFloat(Q.get('t')) : null;
  const ASPECT = 16 / 9;
  // The scenes were drawn with their subject on the left. Every page now shows them the other
  // way round (subject right, the words' side open on the left), done in the scene mapping so
  // pointer and clicks follow. ?mirror=0 shows the drawing as it was made.
  const MIRROR = Q.get('mirror') !== '0';
  if (Q.has('embed')) document.documentElement.classList.add('embed');
  if (FROZEN !== null) document.documentElement.classList.add('frozen');   // test shots: no fade-in

  // Inside the on-site preview the page is a frame: the page around it says how far it has
  // scrolled (0..1 of a screen) and which hour to show (a number, or null for the visitor's clock).
  const host = { scroll: null, hour: undefined };
  addEventListener('message', e => {
    const d = e.data; if (!d || d.heroHost !== 1) return;
    if ('scroll' in d) host.scroll = host.ext = d.scroll;
    if ('hour' in d) host.hour = d.hour;
  });
  const scrolled = () => host.scroll !== null ? host.scroll : Math.min(1, scrollY / Math.max(1, innerHeight));

  const VS = `#version 300 es
in vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const PRELUDE = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec4 uMap;
uniform vec3 uMouse; uniform vec4 uClicks[4];
out vec4 outColor;
const float ASP = 16.0 / 9.0;
vec2 sceneUV(){ return vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) * uMap.xy + uMap.zw; }
// one px in scene uv (for anti-aliasing widths)
float pxUV(){ return uMap.y; }
`;

  // Noise + fbm, shared by every page.
  const NOISE = `
float hash1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 hash2(vec2 p){ float n = hash1(p); return vec2(n, hash1(p + n + 17.17)); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash1(i), hash1(i + vec2(1, 0)), u.x), mix(hash1(i + vec2(0, 1)), hash1(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
float fbm3(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++){ s += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
// Piecewise-linear lookup in a 17-entry table over x = 0..1.
float table17(float x, float t[17]){ float f = clamp(x, 0.0, 1.0) * 16.0; int i = int(min(floor(f), 15.0)); return mix(t[i], t[i + 1], f - float(i)); }
`;

  // Painted cumulus. Each puff is a paraboloid bump (circle in aspect space:
  // x * ASP, y); the cloud surface is their smooth max (log-sum-exp), so
  // billows merge with soft creases and the surface normal comes out
  // analytically in the same pass. Lit from the upper left, darker toward
  // a flattened base, with dabbed texture and ragged edges. Puff data comes
  // from JS (Kit.clouds) so clouds can drift and wrap as whole units.
  const CLOUDS = `
uniform vec4 uPuffs[72];   // x, y, r, base y of its cloud
uniform float uPuffZ[72];  // pushes a cloud back so the one in front wins where they overlap
uniform int uPuffCount;
uniform vec3 uCloudLit, uCloudMid, uCloudShade;
// small billows: a field of bumps (inverted cell distance) and its gradient
vec3 billows(vec2 q){
  vec2 c = floor(q), f = fract(q); float best = 9.0; vec2 bv = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    vec2 o = vec2(float(i), float(j)); vec2 v = o + hash2(c + o) - f;
    float d = dot(v, v); if (d < best){ best = d; bv = v; }
  }
  float r = sqrt(best);
  return vec3(1.0 - r, bv / max(r, 1e-4));   // height, gradient (points uphill)
}
vec4 paintClouds(vec2 p, vec3 sky, float t){
  vec2 q = p + (vec2(fbm3(p * 4.0 + vec2(t * 0.010, 0.0)), fbm3(p * 4.0 + 7.3 - vec2(0.0, t * 0.008))) - 0.5) * 0.035;
  const float K = 0.034;
  float S = 0.0, B = 0.0; vec2 G = vec2(0.0);
  for (int i = 0; i < 72; i++){
    if (i >= uPuffCount) break;
    vec4 P = uPuffs[i];
    vec2 d = q - P.xy; float r = P.z;
    float d2 = dot(d, d) / (r * r);
    if (d2 > 2.4) continue;
    float h = r * (1.0 - d2) - uPuffZ[i];
    vec2 g = -2.0 * d / r;
    float under = q.y - P.w;                       // flatten the base
    if (under > 0.0){ h -= under * 5.0; g.y -= 5.0; }
    float e = exp(min(h / K, 30.0));
    S += e; G += e * g; B += e * P.w;
  }
  if (S < 1e-7) return vec4(sky, 0.0);
  float H = K * log(S); G /= S; float base = B / S;
  vec3 bl = billows(q * 42.0 + vec2(0.0, t * 0.02));
  H += bl.x * 0.006; G += bl.yz * 0.05;
  float wisp = fbm3(q * vec2(34.0, 24.0) + t * 0.015);
  float a = smoothstep(-0.003, 0.012, H + (wisp - 0.5) * 0.020);
  if (a <= 0.0) return vec4(sky, 0.0);
  vec3 n = normalize(vec3(-G * 0.55, 1.0));
  vec3 L = normalize(vec3(-0.55, -0.85, 0.40));
  float lift = smoothstep(0.0, 0.30, base - q.y);   // higher in the cloud = brighter
  float lit = dot(n, L) * 0.90 - 0.12 + lift * 0.40;
  // dabbed brushwork: short strokes that follow the billow's curve
  vec2 tang = normalize(vec2(-G.y, G.x) + 1e-4);
  float dab = fbm3(vec2(dot(q, tang) * 42.0, dot(q, vec2(-tang.y, tang.x)) * 16.0));
  lit += (dab - 0.5) * 0.22 * smoothstep(0.15, 0.6, length(G));
  vec3 c = mix(uCloudShade, uCloudMid, smoothstep(0.10, 0.45, lit));
  c = mix(c, uCloudLit, smoothstep(0.50, 0.82, lit));
  c = mix(c, sky, 0.30 * (1.0 - smoothstep(0.0, 0.035, H)));   // thin edges let the sky through
  return vec4(mix(sky, c, a), a);
}
`;

  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      const lines = src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n');
      console.error(log + '\n' + lines);
      throw new Error(log);
    }
    return s;
  }

  function program(gl, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }

  function loadImage(src) {
    return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  }

  function uploadTexture(gl, img, wrap, unit) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const w = wrap === 'mirror' ? gl.MIRRORED_REPEAT : wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    return t;
  }

  // Shared pointer state, in page px; each runner maps it to its own scene.
  const pointer = { x: -1, y: -1, inside: false, downs: [] };
  addEventListener('pointermove', e => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.inside = true; }, { passive: true });
  addEventListener('pointerdown', e => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.downs.push({ x: e.clientX, y: e.clientY }); }, { passive: true });
  document.addEventListener('mouseout', e => { if (!e.relatedTarget) pointer.inside = false; });
  addEventListener('blur', () => { pointer.inside = false; });

  function run(o) {
    const canvas = o.canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: !!o.preserve || FROZEN !== null });
    if (!gl) { canvas.insertAdjacentHTML('afterend', '<p class="kit-err">This needs WebGL2.</p>'); return null; }
    const fs = PRELUDE + NOISE + (o.clouds ? CLOUDS : '') + o.frag;
    let prog;
    try { prog = program(gl, fs); }
    catch (err) { if (Q.has('probe')) document.body.insertAdjacentHTML('beforeend', '<pre style="position:fixed;inset:0;z-index:99;background:#fff;color:#900;padding:16px;white-space:pre-wrap">' + String(err.message || err).replace(/</g, '&lt;') + '</pre>'); throw err; }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const U = {};
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(prog, i);
      const name = info.name.replace(/\[0\]$/, '');
      U[name] = gl.getUniformLocation(prog, info.name);
    }

    // ?zoom=4&focus=0.2,0.64 to inspect a detail
    // o.focus may be a function of the canvas size (e.g. keep the frog in a tall frame)
    const focusAt = (w, h) => Q.has('focus') ? Q.get('focus').split(',').map(Number)
      : typeof o.focus === 'function' ? o.focus(w, h) : (o.focus || [0.5, 0.5]);
    const zoom = Q.has('zoom') ? parseFloat(Q.get('zoom')) : 1;
    const mirror = MIRROR && o.mirror !== false;
    const dprMax = o.dpr || 1.5;
    let W = 0, H = 0, map = [1, 1, 0, 0], sceneW = 1, sceneH = 1, offX = 0, offY = 0, cssW = 1, cssH = 1;
    function resize() {
      const r = canvas.getBoundingClientRect();
      cssW = Math.max(1, r.width); cssH = Math.max(1, r.height);
      // cap the backing store around 3.2 MP so 4K screens stay smooth
      let dpr = Math.min(devicePixelRatio || 1, dprMax) * (host.k || 1);
      const maxPx = o.maxPixels || 3.2e6;
      if (cssW * cssH * dpr * dpr > maxPx) dpr = Math.sqrt(maxPx / (cssW * cssH));
      W = Math.round(cssW * dpr); H = Math.round(cssH * dpr);
      canvas.width = W; canvas.height = H;
      gl.viewport(0, 0, W, H);
      sceneW = Math.max(W, H * ASPECT) * zoom; sceneH = sceneW / ASPECT;
      const focus = focusAt(cssW, cssH);
      offX = Math.min(Math.max(focus[0] - (W / 2) / sceneW, 0), 1 - W / sceneW);
      offY = Math.min(Math.max(focus[1] - (H / 2) / sceneH, 0), 1 - H / sceneH);
      map = mirror ? [-1 / sceneW, 1 / sceneH, offX + W / sceneW, offY] : [1 / sceneW, 1 / sceneH, offX, offY];
    }
    new ResizeObserver(resize).observe(canvas);
    resize();

    const ctl = {
      gl, prog, U, canvas,
      // page px -> scene uv
      toScene(px, py) {
        const r = canvas.getBoundingClientRect();
        return [((px - r.left) / cssW) * W * map[0] + map[2], ((py - r.top) / cssH) * H / sceneH + offY];
      },
      toPage(u, v) { const r = canvas.getBoundingClientRect(); return [r.left + (u - map[2]) / map[0] / W * cssW, r.top + (v - offY) * sceneH / H * cssH]; },
      time: FROZEN || 0,
      clicks: [],
      ready: false
    };

    ctl.resize = resize; ctl.opts = o;   // site build: hero-gem.js can lower maxPixels and resize
    const texUnits = ctl.texUnits = [];
    let dead = false;
    ctl.dispose = () => { dead = true; const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); canvas.remove(); };
    const loads = (o.textures || []).map((t, i) => loadImage(t.src).then(img => {
      texUnits.push({ name: t.name, unit: i, tex: uploadTexture(gl, img, t.wrap, i), img });
    }));

    let visible = true, last = performance.now(), mouse = [0.5, 0.5, 0];
    ctl.mouse = mouse;
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(canvas);

    function frame(now) {
      if (dead) return;
      requestAnimationFrame(frame);
      if (o.fps && window.__ldPauseScroll && window.__ldScroll && now - window.__ldScroll < 220) { last = now; return; }   // site build: the pause while scrolling, off for his test (4 Dec): set window.__ldPauseScroll to bring it back
      if (o.fps && now - last < 1000 / o.fps - 2) return;
      if (o.fps) { var vr = canvas.getBoundingClientRect(); if (vr.bottom < innerHeight * 0.18) { last = now; return; } }   // mostly scrolled away: stop
      const dt = Math.min(0.07, (now - last) / 1000); last = now;
      if (!ctl.ready || document.hidden || !visible) return;
      if (FROZEN === null) ctl.time += dt * (o.speed || 1);

      // pointer -> scene
      const rect = canvas.getBoundingClientRect();
      const over = pointer.inside && pointer.x >= rect.left && pointer.x <= rect.right && pointer.y >= rect.top && pointer.y <= rect.bottom;
      if (pointer.x >= 0) { const s = ctl.toScene(pointer.x, pointer.y); mouse[0] = s[0]; mouse[1] = s[1]; }
      mouse[2] += ((over ? 1 : 0) - mouse[2]) * Math.min(1, dt * 4);
      while (pointer.downs.length) {
        const d = pointer.downs.shift();
        if (d.x < rect.left || d.x > rect.right || d.y < rect.top || d.y > rect.bottom) continue;
        const s = ctl.toScene(d.x, d.y);
        ctl.clicks.unshift({ x: s[0], y: s[1], t: ctl.time });
        ctl.clicks.length = Math.min(ctl.clicks.length, 4);
        if (o.onClick) o.onClick(s, ctl);
      }

      gl.useProgram(prog);
      gl.uniform2f(U.uRes, W, H);
      gl.uniform1f(U.uTime, ctl.time);
      gl.uniform4f(U.uMap, map[0], map[1], map[2], map[3]);
      gl.uniform3f(U.uMouse, mouse[0], mouse[1], mouse[2]);
      if (U.uClicks) {
        const a = new Float32Array(16);
        ctl.clicks.forEach((c, i) => { a[i * 4] = c.x; a[i * 4 + 1] = c.y; a[i * 4 + 2] = ctl.time - c.t; a[i * 4 + 3] = 1; });
        gl.uniform4fv(U.uClicks, a);
      }
      texUnits.forEach(t => {
        gl.activeTexture(gl.TEXTURE0 + t.unit); gl.bindTexture(gl.TEXTURE_2D, t.tex);
        if (U[t.name]) gl.uniform1i(U[t.name], t.unit);
      });
      if (o.cloudSet) o.cloudSet.upload(gl, U, ctl.time);
      if (o.uniforms) o.uniforms(gl, U, ctl.time, dt, ctl);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (ctl.shot) { const f = ctl.shot; ctl.shot = null; f(canvas); }
    }

    Promise.all(loads).then(() => {
      // one-off work that the frame can then just read: o.prepass(gl, kit) -> [{ name, tex }]
      if (o.prepass) {
        const made = o.prepass(gl, { prelude: PRELUDE, noise: NOISE, program: fs => program(gl, fs), textures: texUnits }) || [];
        made.forEach(m => texUnits.push({ name: m.name, unit: texUnits.length, tex: m.tex }));
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      }
      ctl.ready = true; canvas.classList.add('ready'); if (o.onReady) o.onReady(ctl); });
    requestAnimationFrame(frame);
    return ctl;
  }

  // A drifting set of clouds. defs: [{ puffs: [[x, y, r], ...] in aspect
  // space (x 0..1.78), base, speed }]. Each cloud wraps as a whole once it
  // has fully left the frame.
  function clouds(defs, colors) {
    const list = defs.map(d => {
      let minX = Infinity, maxX = -Infinity;
      d.puffs.forEach(p => { minX = Math.min(minX, p[0] - p[2]); maxX = Math.max(maxX, p[0] + p[2]); });
      // sort top first so lower puffs overlap the ones above them
      const puffs = d.puffs.slice().sort((a, b) => a[1] - b[1]);
      return { puffs, base: d.base, z: d.z || 0, speed: d.speed || 0.004, minX, maxX };
    });
    const span = ASPECT + 0.9;
    const data = new Float32Array(72 * 4), zs = new Float32Array(72);
    const set = {
      colors: colors || { lit: [0.90, 0.95, 0.84], mid: [0.72, 0.87, 0.80], shade: [0.50, 0.77, 0.75] },
      upload(gl, U, t) {
        let k = 0;
        list.forEach(c => {
          // shift so the cloud re-enters from the left after leaving on the right
          let off = c.speed * t;
          const width = c.maxX - c.minX;
          const travel = span + width;
          off = ((c.minX + off + width + 0.45) % travel + travel) % travel - (c.minX + width + 0.45);
          c.puffs.forEach(p => {
            if (k >= 72) return;
            data[k * 4] = p[0] + off; data[k * 4 + 1] = p[1]; data[k * 4 + 2] = p[2]; data[k * 4 + 3] = c.base;
            zs[k] = c.z;
            k++;
          });
        });
        gl.uniform4fv(U.uPuffs, data);
        if (U.uPuffZ) gl.uniform1fv(U.uPuffZ, zs);
        gl.uniform1i(U.uPuffCount, k);
        const col = set.colors;
        gl.uniform3fv(U.uCloudLit, col.lit); gl.uniform3fv(U.uCloudMid, col.mid); gl.uniform3fv(U.uCloudShade, col.shade);
      }
    };
    return set;
  }

  window.Kit = { run, clouds, loadImage, FROZEN, Q, MIRROR, host, scrolled };
})();
