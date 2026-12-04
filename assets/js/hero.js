/* Landing page explorations (25 Nov 2026) — preview only.
   Runs the hero pictures from Hero asset creation/ (F9, F10, F11 and their variations) behind eight
   landing layouts. Nothing in that folder is changed: the painting's shader gets three small additions
   here, on the way into Kit.run:
     words   type drawn inside the picture, between the clouds and the hills
     clear   the clouds dissolve where the words need plain sky
     shift   the scene moved down, with more sky above it
   ?l=1..8 layout · ?pic=frog|rs|side|sy|empty (+T = tea gardens) |v2|v5|v6 · ?h=0..24 hour · ?t=3 freeze · ?bar=0 no review bar */
(function () {
  'use strict';
  var H = document.documentElement, Q = LDQ(), L = +H.getAttribute('data-l') || 1;
  /* ?push=css (4 Dec): the scroll push-in done by the browser (#ldc scale), so the painting can stand still while the page scrolls */
  var CSSPUSH = Q.get('push') === 'css'; if (CSSPUSH) { H.classList.add('ld-pushcss'); }
  var A = 'assets/hero/';
  var still = Q.has('t') || matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- layouts: which picture each was composed for, and what it asks of the sky ---------- */
  var phone = innerWidth < 760;
  var LAY = {
    1: { pic: 'syT', words: 1, shift: phone ? -0.15 : 0 },
    2: { pic: 'frog', shift: phone ? 0.20 : 0.165, sx: 1.10, sy: phone ? 1.25 : 1.6, clr: [0, 0, phone ? 0.42 : 0.36, phone ? 0.62 : 0.60] },
    3: { pic: 'rs', shift: phone ? 0.16 : 0.05, clr: phone ? [0, 0, 0.36, 0.62] : [0.40, 0.66, 0, 0] },
    4: { pic: 'side', shift: phone ? -0.17 : -0.055 },
    5: { pic: 'syT' },
    6: { pic: 'rs' },
    7: { pic: 'side', hour: 20.6, shift: phone ? -0.205 : 0 },
    8: { pic: 'frog', shift: phone ? -0.075 : -0.095, clr: phone ? [0, 0, 0.30, 0.5] : [0.36, 0.64, 0, 0] }
  };
  var C = LAY[L] || LAY[1];
  var PICS = [['frog', 'Frog'], ['rs', 'RS, behind'], ['side', 'RS, side'], ['sy', 'SY416'], ['empty', 'Empty hill'],
              ['frogT', 'Frog, tea gardens'], ['rsT', 'RS behind, tea gardens'], ['sideT', 'RS side, tea gardens'], ['syT', 'SY416, tea gardens'],
              ['v2', 'F10 v2: SY416, all code'], ['v5', 'F10 v5: RS behind, all code'], ['v6', 'F10 v6: RS side, all code']];
  /* ?s= is a look copied from the F11 editor: its subject, land, hour and every knob, under this layout */
  var LOOK = null; try { if (Q.get('s')) { LOOK = JSON.parse(atob(Q.get('s').replace(/-/g, '+').replace(/_/g, '/'))); } } catch (e) {}
  if (LOOK) { C.pic = ({ frog: 'frog', rs: 'rs', side: 'side', sy: 'sy', none: 'empty' }[LOOK.subject || 'rs'] || 'rs') + (LOOK.land && LOOK.subject !== 'none' ? 'T' : ''); }
  var pic = Q.get('pic'); if (!PICS.some(function (p) { return p[0] === pic; })) { pic = C.pic; }
  H.setAttribute('data-pic', pic);
  var f10 = /^v\d$/.test(pic), tea = /T$/.test(pic), sub = pic.replace(/T$/, '');
  var CAR = { rs: 'rs', side: 'side', sy: 'sy', empty: 'none' }[sub];

  /* ---------- the hour ---------- */
  var clock = function () { var d = new Date(); return d.getHours() + d.getMinutes() / 60; };
  var own = C.hour === undefined && !Q.has('h'), pick = Q.has('h') ? parseFloat(Q.get('h')) : C.hour !== undefined ? C.hour : LOOK && LOOK.hour >= 0 ? LOOK.hour : null;
  var base = function () { return pick === null ? clock() : pick; };
  /* ?cycle=N (4 Dec, his idea): the page passes through dawn, day, golden hour, dusk and night, each held N seconds; the visitor's real
     time only once they pick "your time" on the pill; a click on the pill stops it at the next sky, and after "your time" it cycles again */
  var CYC = /^\d+(\.\d+)?$/.test(Q.get('cycle') || '') && !Q.has('h') ? +Q.get('cycle') : 0, cyc = CYC > 0, cycT = 0, cycI = 2, ctw = null;
  if (cyc && pick === null) { pick = 17.6; }
  /* Openings (3 Dec 2026): ?open=golden makes golden the hour the page opens at; ?open=seq1 runs night to golden in one pass,
     ?open=seq2 night to morning, a pause, then on to golden. In a sequence the words wait (html.ld-opening, CSS in _land-gem.css)
     and the page colours follow the painting's hour. ?theme=dusk opens at dusk. An ?h= in the address wins over all of these. */
  var OPEN = Q.get('open'), STAGES = null, stage = 0, sT = 0, sT0 = null;
  if (!Q.has('h') && /^(golden|seq1|seq2)$/.test(OPEN)) { pick = 17.6; }
  if (!Q.has('h') && /^dusk(-light)?$/.test(Q.get('theme') || '')) { pick = 18.8; }
  /* round 2 (3 Dec, after watching them run): the sky blends the light sets themselves, night → dawn → golden, so it never passes
     through the flat day; the page opens dark; the words come in as one group (seq1 at the end, seq2 the name at dawn, the rest at golden). */
  var OPAL = null;
  if (!still && !Q.has('h') && OPEN === 'seq1') { STAGES = [{ a: 'night', b: 'dawn', dur: 1.9 }, { a: 'dawn', b: 'golden', dur: 2.3 }]; }
  if (!still && !Q.has('h') && OPEN === 'seq2') { STAGES = [{ a: 'night', b: 'dawn', dur: 2.0 }, { hold: 1.0, on: 'ld-o1' }, { a: 'dawn', b: 'golden', dur: 2.4 }]; }
  /* ?open=rise (3 Dec, his ask: golden by default, one smooth opening; smoothness and function first) */
  var seenRise = false; try { seenRise = sessionStorage.getItem('ld-rise') === '1'; } catch (e) {}
  if (!Q.has('h') && (OPEN === 'rise' || OPEN === 'calm')) { pick = 17.6; }   // calm and rise open at golden (?post=day changes only the blur, his pick 4 Dec)   // ?open=calm (4 Dec): golden, no light sequence
  if (!still && !Q.has('h') && OPEN === 'rise' && !seenRise) { STAGES = [{ a: 'glow0', b: 'golden', na: 'golden', nb: 'golden', dur: 2.8, lead: 0.5, wait: 1 }]; }
  if (STAGES) { setTimeout(function () { if (STAGES) { STAGES = null; endOpening(); } }, 16000); } else { H.classList.remove('ld-opening'); }
  function endOpening() { OPAL = null; shown = base(); if (OPEN === 'rise') { try { sessionStorage.setItem('ld-rise', '1'); } catch (e) {} } theme(); requestAnimationFrame(function () { requestAnimationFrame(function () { H.classList.add('ld-o1'); H.classList.remove('ld-opening'); }); }); }   // colours settle first, then the words come in
  var stateOf = function (h) { return h >= 19.35 || h < 5.3 ? 'night' : h < 7.1 ? 'dawn' : h < 16.7 ? 'day' : h < 18.2 ? 'golden' : 'dusk'; };
  var shown = STAGES ? (OPEN === 'rise' ? 17.6 : 22) : base(), sweep = still || STAGES ? -1 : 0, from = 0, to = 0;
  var wordUntil = 0, ctl = null, drawWords = null, pal = null, sink = 0, wb = null, bar = null;
  var postEl = null;
  function poster() {                       // a still of this layout, shown until the picture is running
    return;   // site build: no still; the page waits on its own paper colour and the painting fades in
    if (LOOK || pic !== C.pic || H.classList.contains('ld-ready') || (STAGES && OPEN === 'rise') || OPEN === 'calm') { return; }   // the rise opens on plain paper, no still
    var cv = document.getElementById('ldc'); if (!postEl) { postEl = document.createElement('div'); postEl.className = 'ld-poster'; cv.before(postEl); }
    postEl.style.backgroundImage = 'url("assets/img/hero/l' + L + '-' + H.getAttribute('data-sky') + (phone ? '-p' : '') + '.webp")';
  }
  function theme() { H.setAttribute('data-sky', STAGES ? (H.getAttribute('data-sky') || 'night') : stateOf(still || !ctl ? base() : shown)); paintChip(); poster(); if (drawWords) { drawWords(); } }
  function startSweep() { var h = base(), s = stateOf(h); from = s === 'night' ? 18.4 : s === 'dawn' ? h - 1.1 : s === 'day' ? 6.3 : s === 'golden' ? 15.9 : 17.4; to = h < from ? h + 24 : h; if (L === 7) { sweep = -1; } }
  var ease = function (x) { return x * x * (3 - 2 * x); };
  var DCY = Q.get('days') === 'cycle' ? [2, 4, 5, 6] : null, dcT = 0;
  if (DCY) { H.setAttribute('data-days', 'cycle'); }
  function dayDrift(dt) {
    if (!DCY) { return; } dcT += still ? 0 : dt; var per = 24, fade = 8, n = DCY.length, t = dcT % (per * n), i = Math.floor(t / per), k = Math.max(0, (t - i * per - (per - fade)) / fade);
    var A = DAYS[DCY[i]], B = DAYS[DCY[(i + 1) % n]], kk = ease(k), o = {}; for (var key in A) { o[key] = mixv(A[key], B[key], kk); } LP.day = o;
  }
  function tick(dt) {
    dayDrift(dt);
    if (still) { shown = base(); return; }
    if (STAGES) {
      var S = STAGES[stage], e2 = function (x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }; if (sT0 === null) { sT0 = 0; sT = 0; } else { sT += Math.min(dt, 0.05); }
      if (S.hold) { if (S.on) { H.classList.add(S.on); } if (sT >= S.hold) { stage++; sT0 = null; } }
      else if (S.wait && !H.classList.contains('ld-ready')) { OPAL = LP[S.a]; sT0 = null; }
      else { var kk = e2(Math.min(1, Math.max(0, sT - (S.lead || 0)) / S.dur)), A = LP[S.a], B = LP[S.b], o = {}; for (var key in A) { o[key] = mixv(A[key], B[key], kk); } OPAL = o; var nm = kk < 0.5 ? (S.na || S.a) : (S.nb || S.b); if (H.getAttribute('data-sky') !== nm) { H.setAttribute('data-sky', nm); } if (sT >= S.dur + (S.lead || 0)) { stage++; sT0 = null; } }
      if (stage >= STAGES.length) { STAGES = null; endOpening(); }
      return;
    }
    if (sweep >= 0) { sweep += dt / 3.4; var k = Math.min(1, sweep); shown = (from + (to - from) * (1 - Math.pow(1 - k, 3)) + 24) % 24; if (k >= 1) { sweep = -1; } var ns0 = stateOf(shown); if (H.getAttribute('data-sky') !== ns0) { H.setAttribute('data-sky', ns0); } return; }
    if (cyc && !STAGES && !still && sweep < 0) {   // his note (4 Dec): 3 s on each sky (cycle=3), 3 s between them
      if (ctw) { ctw.t += dt; var kc = Math.min(1, ctw.t / 3); kc = kc * kc * (3 - 2 * kc); shown = warpAt(ctw, kc); var nc = stateOf(shown); if (H.getAttribute('data-sky') !== nc) { H.setAttribute('data-sky', nc); paintChip(); } if (kc >= 1) { ctw = null; cycT = 0; } return; }
      cycT += dt; if (cycT >= CYC) { cycI = (cycI + 1) % 5; pick = HOURS[cycI]; ctw = warp(shown, ((pick - shown) % 24 + 24) % 24); paintChip(); return; }
    }
    var d = ((base() - shown + 36) % 24) - 12; shown = (shown + d * Math.min(1, dt * 1.6) + 24) % 24;
    var ns = stateOf(shown); if (H.getAttribute('data-sky') !== ns) { H.setAttribute('data-sky', ns); paintChip(); }
  }
  var chip = document.querySelector('.ld-chip');
  var fmt = function (h) { var a = Math.floor(h), m = Math.floor((h - a) * 60), p = a < 12 ? 'am' : 'pm'; a = a % 12 || 12; return a + ':' + (m < 10 ? '0' : '') + m + ' ' + p; };
  function paintChip() {
    if (!chip) { return; }
    var h = base(), n = stateOf(h) === 'night', ic = n ? '<path d="M15.5 12.6A6.5 6.5 0 0 1 7.4 4.5 6.5 6.5 0 1 0 15.5 12.6z"/>' : '<circle cx="10" cy="10" r="3.6"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.5 1.5M14.2 14.2l1.5 1.5M15.7 4.3l-1.5 1.5M5.8 14.2l-1.5 1.5"/>';
    var own = pick === null, nm = stateOf(h) === 'golden' ? 'golden hour' : stateOf(h);
    chip.innerHTML = '<svg viewBox="0 0 20 20" fill="' + (n ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">' + ic + '</svg><span>' + (own ? fmt(h) + ' <em>your time</em>' : nm + (cyc ? ' <em>cycling</em>' : ' <em>sky</em>')) + '</span>';
    chip.title = 'The sky follows your clock. Click for another hour.'; chip.setAttribute('aria-label', fmt(h) + '. Change the time of day');
  }
  var HOURS = [6.2, 12, 17.6, 18.8, 22], NAMES = ['dawn', 'day', 'golden', 'dusk', 'night'];
  /* a move between two skies is paced by how much the picture changes, not by the clock (4 Dec, his note on the middle of the
     transitions): night looks the same from about 8 pm to 5 am, so an even pace spent most of the 3 s on nothing and then jumped */
  function warp(a, d) {
    var N = 120, acc = [0], tot = 0, prev = LIGHT(a);
    for (var i = 1; i <= N; i++) { var L2 = LIGHT(a + d * i / N), dv = 0;
      ['skyTop', 'skyBot', 'cLit', 'hi'].forEach(function (k) { for (var j = 0; j < 3; j++) { dv += Math.abs(L2[k][j] - prev[k][j]); } });
      dv += (Math.abs(L2.sun[0] - prev.sun[0]) + Math.abs(L2.sun[1] - prev.sun[1])) * L2.sun[2] + Math.abs(L2.sun[2] - prev.sun[2]) + Math.abs((L2.night || 0) - (prev.night || 0));
      tot += dv + 1e-5; acc.push(tot); prev = L2; }
    return { a: a, d: d, acc: acc, tot: tot, N: N, t: 0 };
  }
  function warpAt(w, k) { var g = k * w.tot, i = 1; while (i < w.N && w.acc[i] < g) { i++; } var f = (g - w.acc[i - 1]) / Math.max(1e-9, w.acc[i] - w.acc[i - 1]); return (w.a + w.d * (i - 1 + Math.min(1, f)) / w.N) % 24; }
  function setHour(h) { pick = h; sweep = -1; cyc = false; ctw = null; if (STAGES) { STAGES = null; endOpening(); } theme(); barSync(); }
  /* for the time-of-day controls in the nav (_land-gem.js): set an hour, or null to follow the visitor's clock again */
  window.LDsky = { set: function (h) { setHour(h); }, state: function () { return stateOf(base()); }, hour: function () { return base(); }, auto: function () { return pick === null; }, HOURS: HOURS, NAMES: NAMES };
  if (chip) { chip.onclick = function () { var i = NAMES.indexOf(stateOf(base()));
    if (CYC) { if (cyc) { setHour(HOURS[(i + 1) % 5]); } else if (pick === null) { var h0 = clock(), nx = 0; while (nx < 5 && HOURS[nx] <= h0) { nx++; } cyc = true; cycT = 0; ctw = null; pick = h0; cycI = (nx % 5 + 4) % 5; theme(); } /* his note (4 Dec): the cycle carries on from the visitor's own time, to the next sky after it */ else if (i === 4) { setHour(null); } else { setHour(HOURS[(i + 1) % 5]); } return; } if (pick !== null && i === 4) { setHour(null); } else { setHour(HOURS[(i + 1) % 5]); } }; chip.addEventListener('pointerdown', function (e) { e.stopPropagation(); }); }

  /* ---------- additions to the shader ---------- */
  var FN = '\nuniform sampler2D uWords; uniform vec4 uWordC, uWordB, uL, uClr; uniform vec3 uWordH;\n' +
    'vec2 ldPage(){ return vec2(gl_FragCoord.x / uRes.x, 1.0 - gl_FragCoord.y / uRes.y); }\n' +
    'vec2 ldSky(vec2 s){ return vec2(0.5, 0.585) + (s - vec2(0.5, 0.585)) * vec2(uL.y, uL.z); }\n' +
    'float ldClear(vec2 cs){ float m = 1.0; vec2 p = ldPage(); float n = (fbm3(cs * vec2(7.0, 11.0)) - 0.5) * 0.30;\n' +
    '  if (uClr.y > uClr.x) m *= smoothstep(uClr.x, uClr.y, p.x + n);\n' +
    '  if (uClr.w > uClr.z) m *= smoothstep(uClr.z, uClr.w, p.y + n * 0.6);\n' +
    '  if (uL.x != 0.0 || uL.z > 1.01) m *= smoothstep(0.004, 0.05, cs.y);\n' +
    '  return m; }\n' +
    'vec3 ldWords(vec3 col, vec2 cam){ if (uWordC.a <= 0.0) return col; vec2 p = ldPage();\n' +
    '  p -= cam * uL.w / (uMap.xy * uRes); p.y -= uWordB.z;\n' +
    '  if (p.y < 0.0 || p.y > 1.0) return col; float a = texture(uWords, p).r * uWordC.a;\n' +
    '  float k = smoothstep(uWordB.x, uWordB.y, p.y); return mix(col, mix(uWordC.rgb, uWordH, k * k * uWordB.w), a); }\n';
  function patch(frag) {
    var miss = [], rep = function (a, b) { if (frag.indexOf(a) < 0) { miss.push(a.slice(0, 40)); } frag = frag.replace(a, function () { return b; }); };
    rep('vec2 uv0 = sceneUV();', 'vec2 uv0 = sceneUV() - vec2(0.0, uL.x);');
    if (f10) {
      rep('vec3 backdrop(vec2 uv,', FN + 'vec3 backdrop(vec2 uv,');
      rep('vec2 cs = s2 - vec2(cloudDrift(s2.y), 0.0)', 'vec2 cs = ldSky(s2) - vec2(cloudDrift(s2.y), 0.0)');
      rep('vec4 ct = layer(uClouds, cs, 0.0, 0.64);', 'vec4 ct = layer(uClouds, cs, 0.0, 0.64); ct.a *= ldClear(cs);');
      rep('  // ================= far ridges', '  col = ldWords(col, cam);\n  // ================= far ridges');
    } else {
      rep('// everything above the land:', FN + '// everything above the land:');
      rep('vec2 cs = cloudSrc(s1);', 'vec2 cs = cloudSrc(ldSky(s1));');
      rep('  vec3 cloudO = skyO', '  { float lm = ldClear(cs); if (uL.z > 1.01) lm *= smoothstep(0.020, 0.0, over); c = mix(k, c, lm); ca *= lm; }\n  vec3 cloudO = skyO');
      rep('  // the mountain\n', '  col = ldWords(col, cam);\n  // the mountain\n');
    }
    if (miss.length) { console.error('_land: shader text moved: ' + miss.join(' | ')); }
    return frag;
  }
  var BLANK = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
  var INK = [0.02, 0.145, 0.17], PLUM = [0.11, 0.06, 0.17], CREAM = [0.985, 0.965, 0.90];
  function wrapRun() {
    var run = Kit.run;
    Kit.run = function (o) {
      o.frag = patch(o.frag);
      o.textures = o.textures.concat([{ name: 'uWords', src: BLANK, wrap: 'clamp' }]);
      var inner = o.uniforms;
      o.uniforms = function (gl, U, t, dt, k) {
        inner(gl, U, t, dt, k);
        gl.uniform4f(U.uL, C.shift || 0, C.sx || 1, C.sy || 1, 0.09);
        var c = C.clr || [0, 0, 0, 0]; gl.uniform4f(U.uClr, c[0], c[1], c[2], c[3]);
        sink = CSSPUSH ? 0 : Math.min(1, scrollY / innerHeight) * 0.34;
        var sky = H.getAttribute('data-sky'), dark = sky === 'night', w = dark ? CREAM : sky === 'dusk' ? PLUM : INK;
        gl.uniform4f(U.uWordC, w[0], w[1], w[2], C.words && wb ? 1 : 0);
        gl.uniform3fv(U.uWordH, pal ? pal.skyBot : [1, 1, 1]);
        gl.uniform4f(U.uWordB, wb ? wb[0] : 0, wb ? wb[1] : 1, sink, dark ? 0.35 : 0.42);
      };
      var r = run(o);
      if (r && C.shift) { var ts = r.toScene, tp = r.toPage; r.toScene = function (x, y) { var s = ts(x, y); return [s[0], s[1] - C.shift]; }; r.toPage = function (u, v) { return tp(u, v + C.shift); }; }
      return r;
    };
  }

  /* ---------- type that stands inside the picture (layout 1) ---------- */
  function setupWords() {
    if (!C.words) { return; }
    var cv = document.createElement('canvas'), x = cv.getContext('2d'), txt = document.querySelector('.hero__name').textContent.trim();
    drawWords = function () {
      var u = ctl && (ctl.texUnits || []).find(function (t) { return t.name === 'uWords'; }); if (!u || !ctl.ready) { return; }
      var r = ctl.canvas.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); if (r.width * k > 4096) { k = 4096 / r.width; }
      var W = Math.round(r.width * k), Hh = Math.round(r.height * k);
      cv.width = W; cv.height = Hh; x.fillStyle = '#000'; x.fillRect(0, 0, W, Hh);
      var cs = getComputedStyle(document.querySelector('.hero__inner')), l = parseFloat(cs.paddingLeft) * k, w = W - l - parseFloat(cs.paddingRight) * k, fs = 200;
      var font = function (s) { x.font = 'italic 800 ' + s + 'px Archivo, sans-serif'; if ('letterSpacing' in x) { x.letterSpacing = (-0.04 * s) + 'px'; } };
      font(fs); var m = x.measureText(txt); fs = fs * w / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft); font(fs); m = x.measureText(txt);
      var ridge = f10 ? 0.575 : tea ? 0.567 : 0.640, by = (ctl.toPage(0.5, 0.62 + (ridge - (phone && !f10 ? 0.020 : 0) - 0.62) * 1.04)[1] - r.top) * k + fs * (phone ? 0.04 : 0.10);
      x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.fillText(txt, l + m.actualBoundingBoxLeft, by);
      wb = [(by - fs * 0.74) / Hh, by / Hh];
      var gl = ctl.gl; gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(gl.TEXTURE_2D, u.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D);
    };
    addEventListener('resize', function () { setTimeout(drawWords, 60); });
    (document.fonts ? document.fonts.load('italic 800 100px Archivo', txt) : Promise.resolve()).then(function () { drawWords(); });
  }

  /* ---------- pictures ---------- */
  function scripts(list) { return list.reduce(function (p, s) { return p.then(function () { return new Promise(function (ok, no) { if (typeof s === 'function') { s(); return ok(); } var e = document.createElement('script'); e.src = A + s; e.onload = ok; e.onerror = function () { no(new Error(s)); }; document.head.append(e); }); }); }, Promise.resolve()); }
  var KN = { windMode: 1, wind: 1, windSpeed: 1, windAng: 8, blades: 0.5, sheen: 1, click: 2, clickAmt: 1, puff: 0, shadows: 1, birds: 1, seeds: 1, flies: 1, clouds: 1, depth: 0.010, frogFps: 9, lamps: -1, head: 1, tail: 1, fog: 1, beam: 1, aim: 0, glow: 1, warm: 0.5, body: 1, refl: 1, lift: 1, flash: 0, blink: 0, rev: 0, pushK: 1, part: 0, trail: CAR && CAR !== 'none' ? 1 : 0, cx: 0, cy: 0, size: 1, tilt: 0, turn: 0 };
  if (LOOK) { ['wind', 'windSpeed', 'windAng', 'windMode', 'blades', 'sheen', 'click', 'clickAmt', 'puff', 'shadows', 'birds', 'seeds', 'flies', 'clouds', 'depth', 'frogFps', 'lamps', 'head', 'tail', 'fog', 'beam', 'aim', 'glow', 'warm', 'body', 'refl', 'lift', 'pushK', 'cx', 'cy', 'size', 'tilt', 'turn'].forEach(function (k) { if (typeof LOOK[k] === 'number') { KN[k] = LOOK[k]; } }); }
  var CARV = Q.get('car');
  var place = null, seq = -1, headOn = still || L !== 7 ? 1 : 0;
  function knobs() { var o = Object.assign({}, KN, CARFX); o.flash = Math.max(KN.flash || 0, CARFX.flash); o.cx = (o.cx || 0) + JIT[0]; o.cy = (o.cy || 0) + JIT[1]; o.tilt = (o.tilt || 0) + JIT[2]; if (tea && place) { o.cx += phone ? 0.075 : 0.135; o.cy += phone ? 0.021 : 0.016; o.tilt += place.side ? -5 : -2.3; } if (L === 7) { o.beam = 1.6; o.lamps = headOn; o.head = 1.5; o.aim = 3; if (!tea) { o.cx += phone ? 0.02 : 0.05; o.cy += phone ? 0.012 : 0.030; o.tilt -= phone ? 2 : 5; } }
    if (CARV === '2') { o.tilt -= 2.3; } if (CARV === '3') { o.size *= 1.29; o.tilt -= 2.25; }   // ?car= (4 Dec, his ask): 2 tilted 2.3°, 3 his Look 2
    if (phone && L === 3 && !tea) { o.cx += 0.04; o.cy += 0.018; o.tilt -= 2; } return o; }
  function hit(s) {
    if (!place || place.none) { return false; }
    var p = [0.40 + (s[0] - 0.40) / 1.04, 0.62 + (s[1] - 0.62) / 1.04], b = place.box, m = (b[2] - b[0]) * 0.05, N = knobs();
    var cs = [[b[0] + m, b[1] + m], [b[2] - m, b[3] - m], [b[0] + m, b[3] - m], [b[2] - m, b[1] + m]].map(function (q) { return Painting.carAt(q, place.anchor, N); });
    var xs = cs.map(function (q) { return q[0]; }), ys = cs.map(function (q) { return q[1]; });
    return p[0] > Math.min.apply(0, xs) && p[0] < Math.max.apply(0, xs) && p[1] > Math.min.apply(0, ys) && p[1] < Math.max.apply(0, ys);
  }

  /* ---------- the car, as in Hero asset creation f11 (4 Dec, his ask): press and hold to rev it (his own engine recordings, loaded on
     the first hold), a click unlocks it (blinkers twice, lights glow) and the next locks it (one blink); two quick clicks flash the headlights ---------- */
  var ASSET = A, CARFX = { blink: 0, rev: 0, flash: 0 }, JIT = [0, 0, 0], locked = true, cseq = null, press = 0, revving = false, lastClick = 0;
  const Eng = (() => { // your recordings (the playground's): a real rise, a real fall, a real idle
    let AX = null, out = null, ready = null, cur = null, buf = {}, seg = {}, t0 = 0, timers = [], turbo = false, boost0 = 0, spool = null;
    function loadPack() { return window.ENGINE_PACK ? Promise.resolve() : new Promise((ok, no) => { const e = document.createElement('script'); e.src = ASSET + 'f11/media/engine-pack.js'; e.onload = ok; e.onerror = no; document.head.append(e); }); }
    function init() {
      AX = AX || new (window.AudioContext || window.webkitAudioContext)(); AX.resume(); if (!out) { out = AX.createGain(); out.gain.value = 0.55; out.connect(AX.destination); }
      return ready = ready || loadPack().then(() => Promise.all(Object.keys(ENGINE_PACK.audio).map(n => { const b = atob(ENGINE_PACK.audio[n]), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Promise((ok, no) => AX.decodeAudioData(u.buffer, ok, no)).then(d => buf[n] = d); }))).then(() => {
        const all = []; for (const n in buf) { const m = ENGINE_PACK.map[n]; let i = 0; while (i < m.length) { const k = m[i + 2]; let j = i; while (j + 3 < m.length && m[j + 5] === k && m[j + 3] - m[j] < 0.3) j += 3; let pk = i; for (let a = i; a <= j; a += 3) if (m[a + 1] > m[pk + 1]) pk = a; all.push({ n, k, m, i, j, pk, f0: m[i + 1], f1: m[j + 1], top: m[pk + 1], d: m[j] - m[i] }); i = j + 3; } }
        const best = (l, f) => l.sort((a, b) => f(b) - f(a))[0], sy = all.filter(g => /^sy/.test(g.n));
        seg.rise = best(sy.filter(g => g.k === 1), g => g.top - g.f0); seg.pull = best(all.filter(g => /ameo/.test(g.n) && g.k === 1), g => g.top - g.f0); seg.fall = best(sy.filter(g => g.k === 2), g => g.f0 - g.f1); seg.idle = best(sy.filter(g => g.k === 0), g => g.d);
      });
    }
    function play(g, at, rate, loop, xf) {
      const s = AX.createBufferSource(), v = AX.createGain(), now = AX.currentTime; s.buffer = buf[g.n]; s.playbackRate.value = rate; v.gain.setValueAtTime(0.0001, now); v.gain.linearRampToValueAtTime(g.k === 0 ? 1.7 : 1, now + (xf || 0.05));
      if (loop) { s.loop = true; s.loopStart = loop[0]; s.loopEnd = loop[1]; } s.connect(v).connect(out); s.start(now, at);
      if (cur) { const o = cur; o.v.gain.cancelScheduledValues(now); o.v.gain.setValueAtTime(o.v.gain.value, now); o.v.gain.linearRampToValueAtTime(0.0001, now + (xf || 0.05)); o.s.stop(now + (xf || 0.05) + 0.02); }
      cur = { s, v, g, at, rate, t: now }; return cur;
    }
    const fNow = () => { if (!cur) return 45; const m = cur.g.m, t = cur.held ? m[cur.g.pk] : cur.at + (AX.currentTime - cur.t) * cur.rate; let a = cur.g.i; while (a < cur.g.j && m[a] < t) a += 3; return m[a + 1] * cur.rate; };
    const later = (f, s) => timers.push(setTimeout(f, s * 1000)), clear = () => { timers.forEach(clearTimeout); timers = []; };
    function top(g) { const p = g.m[g.pk]; const c = play(g, Math.max(0, p - 0.3), 1, [Math.max(0, p - 0.3), p], 0.07); c.held = 1; c.s.playbackRate.linearRampToValueAtTime(1.12, AX.currentTime + 1.2); }
    function noise(len) { const b = AX.createBuffer(1, AX.sampleRate * len, AX.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = AX.createBufferSource(); s.buffer = b; return s; }
    function wshh(k) { const t = AX.currentTime, s = noise(0.9), f = AX.createBiquadFilter(), hp = AX.createBiquadFilter(), v = AX.createGain(); hp.type = 'highpass'; hp.frequency.value = 900; f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(1500, t + 0.6); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(0.5 * k, t + 0.025); v.gain.exponentialRampToValueAtTime(0.0006, t + 0.75); s.connect(hp).connect(f).connect(v).connect(out); s.start(); }
    return {
      down(t) { turbo = t; clear(); init().then(() => { if (!revving) return; boost0 = AX.currentTime; const g = seg.rise, f = fNow(); let a = g.i; while (a < g.pk && g.m[a + 1] < f) a += 3; play(g, g.m[a], 1, null, 0.06); const left = Math.max(0.05, g.m[g.pk] - g.m[a]); later(() => { if (turbo && seg.pull) { const p = seg.pull; play(p, p.m[p.i], 1.15, null, 0.09); later(() => top(p), Math.max(0.1, (p.m[p.pk] - p.m[p.i]) / 1.15 - 0.1)); } else top(g); }, left - 0.04);
        if (turbo) { const s = noise(6), bp = AX.createBiquadFilter(), v = AX.createGain(); bp.type = 'bandpass'; bp.Q.value = 5; bp.frequency.setValueAtTime(1800, AX.currentTime); bp.frequency.exponentialRampToValueAtTime(6200, AX.currentTime + 1.8); v.gain.setValueAtTime(0.0001, AX.currentTime); v.gain.linearRampToValueAtTime(0.06, AX.currentTime + 1.6); s.connect(bp).connect(v).connect(out); s.start(); spool = { s, v }; } }).catch(() => {}); },
      up() { if (!AX || !cur) return; clear(); const f = fNow(), g = seg.fall; let a = g.i; while (a < g.j && g.m[a + 1] > f) a += 3; const r = Math.min(1.8, Math.max(0.85, f / g.m[a + 1])), c = play(g, g.m[a], r, null, 0.05); c.s.playbackRate.linearRampToValueAtTime(1, AX.currentTime + 0.8);
        if (spool) { spool.v.gain.cancelScheduledValues(AX.currentTime); spool.v.gain.linearRampToValueAtTime(0.0001, AX.currentTime + 0.06); spool.s.stop(AX.currentTime + 0.1); spool = null; }
        const held = AX.currentTime - boost0; if (turbo && held > 0.35) wshh(Math.min(1, held / 1.2));
        later(() => { const i = seg.idle, s = i.m[i.i]; play(i, s + 0.1, 1, [s + 0.1, s + Math.max(0.6, i.d - 0.2)], 0.15); later(() => { const v = cur.v.gain, n = AX.currentTime; v.cancelScheduledValues(n); v.setValueAtTime(v.value, n); v.linearRampToValueAtTime(0.0001, n + 1.2); const o = cur; later(() => { try { o.s.stop(); } catch (e) {} if (cur === o) cur = null; }, 1.3); }, 1.4); }, Math.max(0.2, (g.m[g.j] - g.m[a]) / Math.sqrt(r) - 0.1)); }
    };
  })();

  function poke() {
    var now = performance.now();
    if (now - lastClick < 380) { cseq = { kind: 'flash', t: 0 }; lastClick = 0; return; }
    lastClick = now; locked = !locked; cseq = { kind: locked ? 'lock' : 'unlock', t: 0 };
  }
  function stepCar(dt) {
    var b = 0, f = 0;
    if (cseq) { cseq.t += dt; var t = cseq.t;
      if (cseq.kind === 'lock') { b = t < 0.45 ? 1 : 0; if (t > 1) { cseq = null; } }
      else if (cseq.kind === 'unlock') { b = t < 0.32 || (t > 0.64 && t < 0.96) ? 1 : 0; f = t < 2.6 ? 0.55 : 0; if (t > 4) { cseq = null; } }
      else if (cseq.kind === 'flash') { f = t < 0.16 || (t > 0.32 && t < 0.52) ? 1 : 0; if (t > 1.2) { cseq = null; } } }
    var e = function (v, to, up, dn) { return v + (to - v) * Math.min(1, dt * (to > v ? up : dn)); };
    CARFX.blink = e(CARFX.blink, b, 22, 12); CARFX.flash = e(CARFX.flash, f, 24, f ? 12 : 5); if (CARFX.blink < 0.004) { CARFX.blink = 0; } if (CARFX.flash < 0.004) { CARFX.flash = 0; }
    if (press && !revving && performance.now() - press > 230) { revving = true; Eng.down(CAR !== 'sy'); }
    CARFX.rev += ((revving ? 1 : 0) - CARFX.rev) * Math.min(1, dt * (revving ? 2.4 : 3.2)); if (CARFX.rev < 0.004) { CARFX.rev = 0; }
    var tt = performance.now() / 1000, r = CARFX.rev; JIT = r ? [Math.sin(tt * 71) * 0.00022 * r, Math.sin(tt * 93) * 0.00030 * r + 0.0006 * r, (Math.sin(tt * 63) * 0.10 - 0.25) * r * (KN.turn ? -1 : 1)] : [0, 0, 0];
  }
  addEventListener('pointerdown', function (e) {
    if (!ctl || !CAR || CAR === 'none' || e.button > 0 || e.target.closest('a, button, input, .g-sky')) { return; }
    var r = ctl.canvas.getBoundingClientRect(); if (e.clientY > r.bottom || e.clientY < r.top) { return; }
    if (hit(ctl.toScene(e.clientX, e.clientY))) { press = performance.now(); e.preventDefault(); }
  });
  window.LDcar = function () { return { blink: +CARFX.blink.toFixed(2), flash: +CARFX.flash.toFixed(2), rev: +CARFX.rev.toFixed(2), locked: locked, revving: revving, pack: !!window.ENGINE_PACK }; };   // read-out for testing
  var release = function () { if (!press) { return; } if (revving) { revving = false; Eng.up(); } else { poke(); } press = 0; };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', function () { if (revving) { release(); } press = 0; });
  addEventListener('blur', function () { if (revving) { release(); } press = 0; });
  addEventListener('pointermove', function (e) { if (!ctl || !CAR || CAR === 'none' || e.target !== ctl.canvas) { return; } ctl.canvas.style.cursor = hit(ctl.toScene(e.clientX, e.clientY)) ? 'pointer' : ''; }, { passive: true });
  function flash() { if (seq < 0) { seq = 0; } }
  function stepFlash(dt) { if (seq >= 0) { seq += dt; var f = seq < 0.16 || (seq > 0.32 && seq < 0.52) ? 1 : 0; KN.flash += (f - KN.flash) * Math.min(1, dt * (f ? 24 : 6)); if (seq > 1.2) { seq = -1; KN.flash = 0; } H.style.setProperty('--flash', KN.flash.toFixed(3)); } }
  function onPaint(c) {
    ctl = c; window.LDctl = c;   // for the site build's self-tuning (assets/js/hero-gem.js)
    c.canvas.addEventListener('pointermove', function (e) { c.canvas.style.cursor = hit(c.toScene(e.clientX, e.clientY)) ? 'pointer' : ''; });
    var wait = setInterval(function () {
      if (!c.ready) { return; } clearInterval(wait); try { drawTrail(c); } catch (e) {} H.classList.add('ld-ready'); if (postEl) { var pe = postEl; setTimeout(function () { pe.remove(); }, 700); } if (drawWords) { drawWords(); }
      if (L === 7 && !still) { setTimeout(function () { headOn = 1; H.classList.add('ld-lit'); }, 500); } else { H.classList.add('ld-lit'); }
    }, 40);
  }
  function mountPainting() {
    wrapRun(); startSweep();
    onPaint(Painting.mount(document.getElementById('ldc'), { weather: 0.55, scroll: !CSSPUSH, car: CAR ? Object.assign({ media: CARS[CAR] }, place) : null, knobs: knobs, frogFps: 9,
      land: tea ? { mid: F10_MEDIA.mid, near: F10_MEDIA.near, crest: F10_SCENE.crest } : null,
      onClick: function (p, k) { if (hit(p)) { k.clicks.shift(); } },   // the car: pointer handlers above
      light: function (t, dt) { tick(dt); stepFlash(dt); stepCar(dt); pal = OPAL || LIGHT(shown); return pal; } }));
  }
  function drawTrail(ctl) {
    if (!place || place.none || !place.tracks || !place.tracks.length || !KN.trail) { return; }
    var u = (ctl.texUnits || []).find(function (t) { return t.name === 'uTrail'; }); if (!u) { return; }
    var E = knobs(), W = 1600, Hh = 900, c = document.createElement('canvas'); c.width = W; c.height = Hh; var x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, Hh); x.globalCompositeOperation = 'lighter';
    var sd = 7, rnd = function () { return (sd = (sd * 16807) % 2147483647) / 2147483647; }, dir = E.turn ? 1 : -1, LEN = 0.7, TW = 1.25, side = !!place.side;
    var T = place.tracks.map(function (t) { return Painting.carAt(t, place.anchor, E); });
    T.forEach(function (p, n) {
      var far = n === 1, gap = T[0][0] - T[1][0], o = side ? (far ? 0.024 : 0) : (far ? Math.abs(gap) * 0.35 : 0);
      var P0 = [p[0] * W, p[1] * Hh], P1 = [(p[0] + dir * 0.10) * W, (p[1] + (side ? 0.012 : 0.035)) * Hh], P2 = [(T[0][0] + dir * (0.17 + o)) * W, (T[0][1] + 0.10 - (far ? 0.035 : 0)) * Hh], P3 = [(T[0][0] + dir * (0.15 + o * 2.2)) * W, (T[0][1] + 0.33) * Hh];
      var at = function (t) { var a = 1 - t; return [0, 1].map(function (i) { return a * a * a * P0[i] + 3 * a * a * t * P1[i] + 3 * a * t * t * P2[i] + t * t * t * P3[i]; }); };
      for (var j = 0, N = 520; j < N; j++) {
        var t = j / N * LEN, A = at(t), B = at(t + 0.006), dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
        var dep = Math.max(0, (A[1] / Hh - 0.66) / 0.34), w = (3.0 + 10 * dep) * TW * (E.size || 1), fade = Math.pow(1 - j / N, 0.7) * Math.min(1, j / 10);
        for (var m = 0; m < 5; m++) { var k = rnd() * 2 - 1, rr = (0.4 + rnd() * 0.6) * fade; x.strokeStyle = 'rgba(255,0,0,' + (0.34 * rr * (1 - Math.abs(k) * 0.45)).toFixed(3) + ')'; x.lineWidth = Math.max(0.8, w * 0.28); x.beginPath(); x.moveTo(A[0] + nx * k * w, A[1] + ny * k * w); x.lineTo(B[0] + nx * (k + rnd() * 0.2 - 0.1) * w + dx * 0.6, B[1] + ny * k * w + dy * 0.6); x.stroke(); }
        [-1, 1].forEach(function (e) { if (rnd() < 0.5) { var l = (2 + 7 * dep) * rnd(); x.strokeStyle = 'rgba(0,255,0,' + (0.5 * fade * rnd()).toFixed(3) + ')'; x.lineWidth = 0.8 + dep; x.beginPath(); x.moveTo(A[0] + nx * e * w * 1.15, A[1] + ny * e * w * 1.15); x.lineTo(A[0] + nx * e * (w * 1.15 + l * 0.6), A[1] + ny * e * w * 1.15 - l); x.stroke(); } });
      }
    });
    var gl = ctl.gl; gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(gl.TEXTURE_2D, u.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
  }
  function placeCar() {
    var S = F10_SCENE, FRONT = { rsPainting: [374, 254], rsSideP: [150, 376], syP: [826, 194] }, DROP = { rsPainting: 0.045, rsSideP: 0.055, syP: 0.048 }, EXH = { rsPainting: [119, 367], rsSideP: [897, 455], syP: [4, 268] };
    var name = { rs: 'rsPainting', side: 'rsSideP', sy: 'syP', none: 'rsPainting' }[CAR]; if (!name) { return; }
    S.placeTraced(name); var l = S.lamps, at = function (q) { return S.carPt(q[0], q[1]); };
    var TRACKS = { rsPainting: [[228, 392], [62, 378]], rsSideP: [[716, 520], [716, 498]], syP: [[169, 324], [169, 310]] };
    place = { tracks: (TRACKS[name] || []).map(at), box: S.car.box.slice(), anchor: at(S.traced.anchor), head: at(l.head), tail: at(l.tail), front: at(FRONT[name]), drop: DROP[name], exh: at(EXH[name]), side: CAR === 'side' || CAR === 'sy' };
    if (CAR === 'none') { place.none = 1; window.CARS = window.CARS || {}; CARS.none = { car: BLANK, carMat: BLANK, carLamp: BLANK, tuft: BLANK }; }
  }
  var LP = {
    night: { relight: 1, skyTop: [0.020, 0.045, 0.13], skyBot: [0.07, 0.15, 0.27], cLit: [0.25, 0.30, 0.44], cShade: [0.10, 0.13, 0.23], cRim: [0.55, 0.62, 0.80], hi: [0.30, 0.38, 0.58], lo: [0.10, 0.15, 0.30], expo: 1.0, sat: 0.75, night: 1, mist: 0.05, sun: [0.92, 0.74, 0.0, 0.0], sunCol: [0.6, 0.7, 1.0] },
    dawn: { relight: 1, skyTop: [0.30, 0.45, 0.63], skyBot: [1.00, 0.78, 0.70], cLit: [1.00, 0.82, 0.76], cShade: [0.55, 0.55, 0.70], cRim: [1.00, 0.80, 0.66], hi: [1.02, 0.93, 0.90], lo: [0.64, 0.67, 0.84], expo: 0.95, sat: 0.88, night: 0, mist: 0.85, sun: [0.07, 0.585, 0.85, 0.032], sunCol: [1.0, 0.72, 0.56] },
    day: { relight: 0, skyTop: [0.17, 0.69, 0.69], skyBot: [0.30, 0.78, 0.75], cLit: [0.90, 0.95, 0.84], cShade: [0.52, 0.78, 0.76], cRim: [0, 0, 0], hi: [1, 1, 1], lo: [1, 1, 1], expo: 1, sat: 1, night: 0, mist: 0, sun: [0.74, 0.08, 0.0, 0.03], sunCol: [1.0, 0.92, 0.75] },
    golden: { relight: 1, skyTop: [0.30, 0.60, 0.70], skyBot: [0.99, 0.80, 0.54], cLit: [1.00, 0.91, 0.70], cShade: [0.63, 0.62, 0.66], cRim: [1.00, 0.80, 0.45], hi: [1.03, 0.90, 0.70], lo: [0.70, 0.70, 0.86], expo: 0.98, sat: 0.92, night: 0, mist: 0.10, sun: [0.835, 0.625, 0.95, 0.030], sunCol: [1.0, 0.72, 0.36] },
    dusk: { relight: 1, skyTop: [0.15, 0.17, 0.39], skyBot: [0.98, 0.54, 0.42], cLit: [0.97, 0.64, 0.58], cShade: [0.34, 0.31, 0.50], cRim: [1.00, 0.54, 0.40], hi: [0.78, 0.60, 0.70], lo: [0.40, 0.39, 0.62], expo: 0.86, sat: 0.9, night: 0.3, mist: 0.15, sun: [0.92, 0.715, 0.55, 0.030], sunCol: [1.0, 0.46, 0.32] }
  };
  /* New days (3 Dec 2026): his note "Day is my least favourite, looks meh next to dusk and golden". The old day leaves the painting
     unlit (relight 0: one flat teal, no sun, white clouds). These light it the way golden and dusk do. ?day=1…6; none = the old day. */
  var DAYS = {
    1: { relight: 1, skyTop: [0.10, 0.36, 0.72], skyBot: [0.62, 0.82, 0.93], cLit: [1.00, 0.99, 0.96], cShade: [0.56, 0.66, 0.82], cRim: [1.00, 1.00, 0.94], hi: [1.03, 1.03, 0.97], lo: [0.72, 0.80, 0.95], expo: 1.0, sat: 1.0, night: 0, mist: 0.18, sun: [0.06, 0.02, 0.60, 0.0], sunCol: [1.0, 0.97, 0.86] },   // clear blue
    2: { relight: 1, skyTop: [0.30, 0.58, 0.82], skyBot: [0.98, 0.93, 0.84], cLit: [1.00, 0.97, 0.90], cShade: [0.64, 0.67, 0.78], cRim: [1.00, 0.94, 0.80], hi: [1.05, 1.01, 0.92], lo: [0.74, 0.77, 0.90], expo: 1.0, sat: 0.95, night: 0, mist: 0.35, sun: [0.40, 0.07, 0.70, 0.026], sunCol: [1.0, 0.93, 0.76] }, // late morning
    3: { relight: 1, skyTop: [0.00, 0.17, 0.56], skyBot: [0.38, 0.72, 0.97], cLit: [1.02, 1.02, 1.00], cShade: [0.46, 0.55, 0.82], cRim: [1.00, 1.00, 1.00], hi: [1.04, 1.10, 0.88], lo: [0.52, 0.66, 0.96], expo: 1.04, sat: 1.28, night: 0, mist: 0.04, sun: [0.04, 0.0, 0.55, 0.0], sunCol: [1.0, 0.98, 0.90] }, // deep summer
    4: { relight: 1, skyTop: [0.50, 0.74, 0.90], skyBot: [0.97, 0.97, 0.93], cLit: [1.03, 1.02, 0.98], cShade: [0.74, 0.78, 0.86], cRim: [1.00, 1.00, 0.95], hi: [1.10, 1.08, 0.90], lo: [0.82, 0.86, 0.92], expo: 1.06, sat: 0.92, night: 0, mist: 0.45, sun: [0.08, 0.03, 1.00, 0.0], sunCol: [1.0, 0.98, 0.88] }, // summer heat
    5: { relight: 1, skyTop: [0.05, 0.47, 0.58], skyBot: [0.72, 0.93, 0.86], cLit: [1.00, 0.98, 0.90], cShade: [0.44, 0.66, 0.70], cRim: [1.00, 0.96, 0.84], hi: [1.04, 1.02, 0.94], lo: [0.64, 0.80, 0.84], expo: 1.0, sat: 1.0, night: 0, mist: 0.22, sun: [0.06, 0.04, 0.65, 0.0], sunCol: [1.0, 0.96, 0.82] },  // the teal, lit
    6: { relight: 1, skyTop: [0.20, 0.30, 0.44], skyBot: [0.76, 0.82, 0.85], cLit: [0.96, 0.97, 0.99], cShade: [0.30, 0.34, 0.44], cRim: [0.98, 0.99, 1.00], hi: [0.98, 1.04, 1.00], lo: [0.44, 0.56, 0.68], expo: 0.96, sat: 1.12, night: 0, mist: 0.20, sun: [0.06, 0.0, 0.40, 0.0], sunCol: [0.98, 0.98, 1.0] }   // after rain
  };
  if (DAYS[Q.get('day')]) { LP.day = DAYS[Q.get('day')]; }
  LP.rise = DAYS[2];
  LP.glow0 = Object.assign({}, LP.golden, { expo: 0.80, sat: 0.62, mist: 0.75, sun: [LP.golden.sun[0], LP.golden.sun[1], 0.25, LP.golden.sun[3]] });
  var KEYS = [[0, 'night'], [4.8, 'night'], [6.0, 'dawn'], [7.6, 'day'], [16.0, 'day'], [17.6, 'golden'], [18.7, 'dusk'], [19.9, 'night'], [24, 'night']];
  function mixv(a, b, k) { return Array.isArray(a) ? a.map(function (v, i) { return v + (b[i] - v) * k; }) : a + (b - a) * k; }
  /* the sun's path by the hour (4 Dec, his note: through a full cycle the sun appeared where it had set and ran across the sky to rise):
     it comes up on one side at dawn, is high at noon, goes down on the other side through golden hour and dusk, and moves back only at
     night, while it can't be seen. Golden, dawn and dusk keep their own spots; only the way between them changed */
  var SUNPATH = [[4.8, 0.07, 0.70], [6.0, 0.07, 0.585], [7.6, 0.18, 0.30], [12, 0.40, 0.07], [16.0, 0.72, 0.36], [17.6, 0.835, 0.625], [18.7, 0.92, 0.715], [19.9, 0.95, 0.80]];
  function sunPath(h) { h = ((h % 24) + 24) % 24; var P = SUNPATH, n = P.length; if (h <= P[0][0]) { return [P[0][1], P[0][2]]; } if (h >= P[n - 1][0]) { return [P[n - 1][1], P[n - 1][2]]; }
    for (var i = 0; i < n - 1; i++) { if (h < P[i + 1][0]) { var k = (h - P[i][0]) / (P[i + 1][0] - P[i][0]); return [P[i][1] + (P[i + 1][1] - P[i][1]) * k, P[i][2] + (P[i + 1][2] - P[i][2]) * k]; } } return [P[n - 1][1], P[n - 1][2]]; }
  function LIGHT(h) {
    h = ((h % 24) + 24) % 24; var i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) { i++; }
    var k = ease(Math.min(1, Math.max(0, (h - KEYS[i][0]) / Math.max(1e-6, KEYS[i + 1][0] - KEYS[i][0])))), a = LP[KEYS[i][1]], b = LP[KEYS[i + 1][1]], o = {};
    for (var key in a) { o[key] = mixv(a[key], b[key], k); }
    if (o.sun) { var sp = sunPath(h); o.sun = [sp[0], sp[1], o.sun[2], o.sun[3]]; }
    return o;
  }
  function mountF10() {
    wrapRun(); startSweep();
    var opts = { v2: {}, v5: { real: true, behind: true, fog: [1.0, 0.94, 0.84] }, v6: { real: true, fog: [1.0, 0.96, 0.90] } }[pic];
    onPaint(F10Hill.mount(document.getElementById('ldc'), Object.assign({ parallax: 0.012, weather: 0.7, scroll: true, light: function (t, dt) { tick(dt); pal = F10Hill.lightAt(shown); return pal; } }, opts)));
  }
  var list;
  if (f10) {
    list = pic === 'v2' ? ['f10/media/v2.js', 'f10/scene-v2.js'] : ['f10/media/env.js', 'f10/media/car-' + pic + '.js', 'f10/scene-v2.js', 'f10/scene-car.js', function () { F10_SCENE.placeTraced(pic === 'v5' ? 'rsRear' : 'rsSide'); }];
    list = list.concat(['frog/kit.js', 'f10/hill.js', mountF10]);
  } else {
    list = [CAR ? 'f10/media/still-4k-clean.js' : 'frog/media/still-4k.js'];
    if (!CAR) { list.push('frog/media/frog-loop.js'); }
    if (CAR && CAR !== 'none') { list.push({ rs: 'f11/media/rs.js', side: 'f11/media/rs-side.js', sy: 'f11/media/sy.js' }[CAR]); }
    if (tea) { list.push('f10/media/env.js'); }
    if (CAR || tea) { list.push('f10/scene-v2.js', 'f10/scene-car.js', placeCar); }
    list = list.concat(['frog/kit.js', 'frog/painting.js', mountPainting]);
  }
  setupWords();
  theme();
  scripts(list).catch(function (e) { H.classList.add('ld-err'); console.error('_land: could not load ' + e.message); });
  if (own) { setInterval(function () { if (pick === null) { theme(); } }, 60000); }

  /* ---------- small touches ---------- */
  /* pointing at "touching grass" sends a gust across the hill; the buttons of layout 7 flash the headlights */
  document.querySelectorAll('[data-gust]').forEach(function (el) { el.addEventListener('pointerenter', function () { if (ctl && !still) { var s = ctl.toScene(innerWidth * 0.42, innerHeight * 0.8); ctl.clicks.unshift({ x: s[0], y: s[1], t: ctl.time }); ctl.clicks.length = Math.min(4, ctl.clicks.length); } }); });
  if (L === 7) { document.querySelectorAll('.hero__actions a').forEach(function (a) { a.addEventListener('pointerenter', flash); }); }

  /* ---------- review bar: below the page, never over it ---------- */
  function barSync() { if (bar) { var s = stateOf(base()); bar.querySelectorAll('[data-hr]').forEach(function (b) { b.setAttribute('aria-pressed', pick === null ? b.dataset.hr === 'now' : NAMES.indexOf(s) + '' === b.dataset.hr); }); } }
  if (H.classList.contains('ld-bar')) {
    bar = document.createElement('div'); bar.className = 'ldb'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Review controls');
    var url = function (k, v) { var q = LDQ(); q.set(k, v); if (k === 'l') { q.delete('pic'); q.delete('h'); } if (k === 'pic' && pick !== null && C.hour === undefined) { q.set('h', pick); } return location.pathname.split('/').pop() + '?' + q; };
    var inside = self !== top;      /* inside the desk the option is already chosen there */
    bar.innerHTML = '<a class="ldb__home" href="_landing.html"' + (inside ? ' target="_blank"' : '') + '>All landings</a><span class="ldb__g"' + (inside || H.classList.contains('ld-f') ? ' hidden' : '') + '>' + [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return '<a href="' + url('l', n) + '"' + (n === L ? ' aria-current="page"' : '') + '>L' + n + '</a>'; }).join('') + '</span>' +
      '<label>Picture <select>' + PICS.map(function (p) { return '<option value="' + p[0] + '"' + (p[0] === pic ? ' selected' : '') + '>' + p[1] + (p[0] === C.pic ? ' (made for)' : '') + '</option>'; }).join('') + '</select></label>' +
      '<span class="ldb__g"><button data-hr="now">Now</button>' + ['Dawn', 'Day', 'Golden', 'Dusk', 'Night'].map(function (n, i) { return '<button data-hr="' + i + '">' + n + '</button>'; }).join('') + '</span>' + '<label>F11 look <input class="ldb__s" type="text" placeholder="paste its link" aria-label="Paste a look link copied from the F11 editor"' + (LOOK ? ' value="on"' : '') + '></label>' + (LOOK ? '<a href="' + url('s', '') + '">Clear</a>' : '');
    document.body.append(bar);
    bar.querySelector('.ldb__s').addEventListener('input', function (e) { var m = /[?&]s=([w-]+)/.exec(e.target.value) || /^([w-]{8,})$/.exec(e.target.value.trim()); if (m) { var q = LDQ(); q.set('s', m[1]); q.delete('pic'); location.search = q; } });
    bar.querySelector('select').onchange = function (e) { location.href = url('pic', e.target.value); };
    bar.querySelectorAll('[data-hr]').forEach(function (b) { b.onclick = function () { setHour(b.dataset.hr === 'now' ? null : HOURS[+b.dataset.hr]); }; });
    bar.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    barSync();
  }
})();
