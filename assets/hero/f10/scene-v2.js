/* F10 · the scene's shape, shared by the painter (bake.html) and the live
   page. Everything is in scene uv: x 0..1 across a 16:9 frame, y 0..1 down.
   Tables are 17 heights at x = 0, 1/16 … 1, joined with Catmull-Rom curves. */
(function () {
  'use strict';
  const ASP = 16 / 9;

  // small seeded random, so every bake comes out the same
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function tbl(x, t) {
    const f = Math.min(Math.max(x, 0), 1) * 16, i = Math.min(Math.floor(f), 15), u = f - i;
    const p0 = t[Math.max(i - 1, 0)], p1 = t[i], p2 = t[i + 1], p3 = t[Math.min(i + 2, 16)];
    return p1 + 0.5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0)));
  }

  const S = {
    ASP,
    W: 3200, H: 1800,                 // the painter's full frame in px
    // the near hill: a grassy crest with a flat top where the car stands, falling away to the right
    crest: [0.738, 0.728, 0.719, 0.711, 0.7055, 0.7025, 0.7012, 0.7010, 0.7022, 0.7060, 0.7150, 0.7310, 0.7560, 0.7900, 0.8330, 0.8850, 0.9450],
    // the middle distance: a far row of hills (m1) and a nearer one (m2) with the tea rows and the road
    m1: [0.636, 0.633, 0.628, 0.621, 0.615, 0.613, 0.615, 0.619, 0.617, 0.608, 0.600, 0.601, 0.608, 0.611, 0.604, 0.598, 0.601],
    m2: [0.688, 0.683, 0.679, 0.676, 0.675, 0.677, 0.682, 0.689, 0.694, 0.691, 0.682, 0.671, 0.663, 0.664, 0.672, 0.677, 0.673],
    // the car: a 1999-2007 Suzuki Baleno sedan (his SY416), side on, facing right
    car: { x0: 0.262, len: 0.150, mLen: 4.195, mH: 1.34, rearAxle: 0.845, frontAxle: 3.447, wheelR: 0.271 },   // v2: proportions traced from a side-on photo of the Baleno sedan
    tbl, rng
  };

  // where the car stands: wheels on the crest, body tilted to match
  (function placeCar() {
    const c = S.car, k = c.len / c.mLen;              // scene-x per metre
    const xr = c.x0 + c.rearAxle * k, xf = c.x0 + c.frontAxle * k;
    const yr = tbl(xr, S.crest), yf = tbl(xf, S.crest);
    c.k = k;                                          // metres -> scene x
    c.ky = k * ASP;                                   // metres -> scene y (same physical size)
    c.xr = xr; c.xf = xf; c.yr = yr; c.yf = yf;
    c.tilt = Math.atan2(yf - yr, (xf - xr) * ASP);    // radians, + = nose down
    c.ground = (yr + yf) / 2;
    // bounding box in scene uv, with room for the roof and a little air
    c.box = [c.x0 - 0.006, c.ground - c.mH * c.ky - 0.012, c.x0 + c.len + 0.006, c.ground + 0.006];
  })();

  // a point on the car (metres from the rear bumper, metres up) -> scene uv
  S.carPt = function (mx, my) {
    const c = S.car, cx = (mx - c.rearAxle), cy = my - c.wheelR;
    const ca = Math.cos(c.tilt), sa = Math.sin(c.tilt);
    // rotate in physical units (x scaled by ASP), about the rear wheel centre
    const px = cx * c.k * ASP, py = -cy * c.ky;
    const rx = px * ca - py * sa, ry = px * sa + py * ca;
    return [c.xr + rx / ASP, c.yr - c.wheelR * c.ky + ry];
  };

  // the road up the m2 hill: hairpins, from behind the near hill to off the right edge
  S.road = [[0.585, 0.835], [0.640, 0.790], [0.700, 0.768], [0.760, 0.757], [0.800, 0.749], [0.812, 0.741],
            [0.790, 0.733], [0.735, 0.725], [0.705, 0.716], [0.712, 0.707], [0.760, 0.700], [0.840, 0.694],
            [0.920, 0.690], [1.030, 0.688]];

  // houses on the m2 hill (x, y of the wall's bottom-middle, size)
  (function houses() {
    const r = rng(7), out = [];
    const spots = [[0.655, 0.786], [0.690, 0.772], [0.742, 0.770], [0.772, 0.751], [0.827, 0.748], [0.700, 0.729],
                   [0.758, 0.720], [0.790, 0.703], [0.868, 0.703], [0.905, 0.697], [0.955, 0.707], [0.982, 0.692],
                   [0.615, 0.742], [0.640, 0.733]];
    // nearer houses (lower on the hill) are drawn bigger
    spots.forEach(([x, y]) => out.push({ x: x + (r() - 0.5) * 0.004, y, w: (0.0045 + r() * 0.0025) * (1 + 0.9 * Math.max(0, Math.min(1, (y - 0.69) / 0.10))), roof: r() < 0.75 ? 0 : 1, lit: r() < 0.8 }));
    S.houses = out;
  })();

  // coconut palms along the hills (x, base y, height, lean)
  (function palms() {
    const r = rng(11), out = [];
    // palms grow in groves: a few together, mixed heights, some down the slope
    const grove = (cx, n, spread, table, h, lift) => {
      for (let i = 0; i < n; i++) {
        const x = cx + (r() - 0.5) * spread;
        out.push({ x, y: tbl(x, table) + lift * (0.4 + r() * 1.6), h: h * (0.65 + r() * 0.55), lean: (r() - 0.5) * 0.7, seed: r(), far: table === S.m1 ? 1 : 0 });
      }
    };
    grove(0.475, 2, 0.015, S.m1, 0.012, 0.003);
    grove(0.625, 4, 0.030, S.m1, 0.013, 0.003);
    grove(0.700, 2, 0.012, S.m1, 0.011, 0.004);
    grove(0.835, 4, 0.028, S.m1, 0.012, 0.004);
    grove(0.955, 3, 0.020, S.m1, 0.011, 0.003);
    grove(0.660, 3, 0.034, S.m2, 0.020, 0.010);      // round the houses, a little down the near row
    grove(0.775, 4, 0.036, S.m2, 0.022, 0.008);
    grove(0.885, 3, 0.034, S.m2, 0.021, 0.006);
    grove(0.975, 2, 0.020, S.m2, 0.020, 0.005);
    out.sort((a, b) => a.y - b.y);
    S.palms = out;
  })();

  // clouds: puffs in aspect space (x 0..1.78, y 0..1), r, base y of the cloud
  (function clouds() {
    const r = rng(23), puffs = [];
    // tower(cx, base, width, height): big masses under a dome, then smaller billows on its surface
    function tower(cx, base, w, h, detail) {
      const big = [];
      const n = Math.round(w / 0.07);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n * 2 - 1;                       // -1..1 across
        const top = base - h * Math.pow(Math.max(0, 1 - t * t), 0.55) * (0.75 + 0.35 * r());
        const rad = 0.05 + 0.05 * r() + 0.04 * (1 - Math.abs(t));
        let y = base - rad * 0.55;
        // stack masses up to the profile
        while (y - rad * 0.6 > top) { big.push([cx + t * w / 2 + (r() - 0.5) * 0.03, y, rad]); y -= rad * (0.75 + 0.2 * r()); }
        big.push([cx + t * w / 2 + (r() - 0.5) * 0.02, Math.max(top + rad * 0.55, y), rad * (0.8 + 0.3 * r())]);
      }
      big.forEach(p => puffs.push([p[0], p[1], p[2], base]));
      // billows: medium puffs on the upper and side surface, then small ones on those
      let layer = big;
      for (let lvl = 0; lvl < detail; lvl++) {
        const next = [];
        layer.forEach(p => {
          const m = lvl === 0 ? 4 : 3;
          for (let j = 0; j < m; j++) {
            const ang = -Math.PI * (0.08 + 0.84 * r());       // upper half (y up is negative)
            const rr = p[2] * (lvl === 0 ? 0.42 + 0.18 * r() : 0.40 + 0.2 * r());
            const x = p[0] + Math.cos(ang) * (p[2] - rr * 0.55), y = p[1] + Math.sin(ang) * (p[2] - rr * 0.55);
            if (y + rr * 0.3 > base) continue;
            next.push([x, y, rr]);
          }
        });
        next.forEach(p => puffs.push([p[0], p[1], p[2], base]));
        layer = next;
      }
    }
    tower(1.30, 0.505, 0.78, 0.40, 2);       // the big one, right of centre
    tower(1.66, 0.470, 0.30, 0.16, 1);       // its shoulder at the right edge
    tower(0.40, 0.375, 0.46, 0.15, 1);       // left
    tower(0.86, 0.300, 0.16, 0.05, 1);       // a small one between
    tower(0.10, 0.300, 0.16, 0.06, 1);       // and one at the far left
    // a few low, flat clumps along the horizon, mostly behind the mountains, with gaps between
    [0.06, 0.50, 0.95, 1.74].forEach(x => tower(x + (r() - 0.5) * 0.05, 0.580, 0.16 + r() * 0.10, 0.025 + r() * 0.03, 1));
    S.puffs = puffs;
  })();

  // lamp centres on the car (metres) for glows
  S.lamps = { head: [4.10, 0.635], fog: [4.17, 0.30], tail: [0.115, 0.77] };

  window.F10_SCENE = S;
})();
