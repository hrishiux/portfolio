/* Living painting — the real 4K frame of the picnic video, split into depth
   layers in the shader and re-lit. Used by 08 (depth + weather) and
   09 (your time of day). Needs kit.js, media/still-4k.js, media/frog-loop.js.

   Painting.mount(canvas, opts) -> controller
     opts.parallax  how far the nearest layer slides at full pointer travel (scene uv)
     opts.weather   0..1 cloud shadows, drifting seeds, birds
     opts.light     () => palette object (see LIGHT in 09), read every frame; omit for the original colours
     opts.frogFps   the frog's chew speed (12 = as filmed; slower ones fade between frames)
     opts.car       a car in the picnic's place: { media, box, head, tail }
     opts.scroll    true: scrolling the page dollies the camera in

   How the layers are found (no mask image): the sky in the painting is one
   flat teal, so cloud = how far red rises above it; land vs sky, mountain,
   far hills and the near hill come from silhouettes traced off the 4K frame
   (HT, FT, FL) refined by colour along each edge. Anything a layer uncovers
   when it slides is filled from that layer's own edge (clouds extend down
   behind the hill, hills extend under their neighbours).

   24 Nov, speed pass, same picture:
   - what the cloud relighting reads (soft masses, outlines, brush detail) never
     changes, so it is worked out once into two textures instead of every frame;
   - layers are resolved front to back, so nothing hidden behind a hill is computed;
   - seeds and fireflies are placed once per frame in JS; each pixel only
     measures the ones near it. */
(function () {
  'use strict';

  // ---- shared by the frame and the one-off cloud pass ----
  const COMMON = `
uniform sampler2D uStill;
const vec3 SKY = vec3(0.17, 0.69, 0.69);
const vec3 HAZE = vec3(0.30, 0.78, 0.75);
// ---------- traced silhouettes (scene uv) ----------
const float HT[17] = float[17](0.572, 0.563, 0.568, 0.586, 0.596, 0.614, 0.660, 0.679, 0.679,
                               0.679, 0.688, 0.669, 0.645, 0.640, 0.652, 0.680, 0.679);
const float FT[17] = float[17](0.680, 0.680, 0.680, 0.680, 0.680, 0.680, 0.680, 0.680, 0.680,
                               0.682, 0.688, 0.711, 0.731, 0.727, 0.723, 0.692, 0.681);
const float FL[18] = float[18](0.378, 0.406, 0.428, 0.454, 0.477, 0.492, 0.512, 0.527, 0.542,
                               0.558, 0.579, 0.600, 0.626, 0.648, 0.661, 0.677, 0.693, 0.712);
float horizonY(float x){            // land (or mountain) against sky
  float f = clamp(x, 0.0, 1.0) * 16.0; int i = int(min(floor(f), 15.0)); return mix(HT[i], HT[i + 1], f - float(i));
}
float farTopY(float x){             // top of the far hills (bottom of the mountain)
  float f = clamp(x, 0.0, 1.0) * 16.0; int i = int(min(floor(f), 15.0)); return mix(FT[i], FT[i + 1], f - float(i));
}
float flankX(float y){              // right edge of the near hill, y 0.66..1.0
  float f = clamp((y - 0.66) / 0.02, 0.0, 16.999); int i = int(floor(f));
  return mix(FL[i], FL[i + 1], f - float(i));
}
float lum(vec3 c){ return dot(c, vec3(0.30, 0.59, 0.11)); }
float skyColour(vec3 c){ return smoothstep(0.84, 0.90, c.b / max(c.g, 1e-3)); }
// cloud paint: sky-coloured, or bright enough that it can't be grass (some cloud strokes lean green)
float cloudish(vec3 c){ return max(skyColour(c), smoothstep(0.56, 0.68, c.r)); }
vec3 skyOrig(float y){ return mix(SKY, HAZE, smoothstep(0.52, 0.70, y)); }
// cloud coverage read from a blurrier mip (for soft shading and silhouettes)
float cloudAlphaLod(vec2 s, float lod){
  float top = horizonY(s.x) - 0.016;          // behind the hills: extend the cloud base down, blurred
  float over = max(0.0, s.y - top);
  s.y = min(s.y, top);
  vec3 c = textureLod(uStill, s, max(lod, clamp(over * 260.0, 0.0, 4.5))).rgb;
  vec3 k = skyOrig(s.y);
  // strokes high in a cloud that lean green or sky-coloured still count as cloud (30 Nov: they showed as
  // sky-coloured holes once the light changed, from golden hour into the night)
  return clamp((c.r - k.r) / (0.90 - k.r), 0.0, 1.0) * max(cloudish(c), smoothstep(0.50, 0.42, s.y));
}
// the part of the scene the cloud pass covers
const vec2 CP0 = vec2(-0.08, -0.04), CPS = vec2(1.16, 0.80);
`;

  // What the relighting needs to know about the clouds, once: soft masses at
  // three widths + the soft brightness (1), and the outline's direction (2).
  const CLOUDPASS = COMMON + `
layout(location = 1) out vec4 outGrad;
void main(){
  vec2 cs = CP0 + gl_FragCoord.xy / uRes * CPS;
  float e = 0.012;
  outColor = vec4(cloudAlphaLod(cs, 1.4), cloudAlphaLod(cs, 4.5), cloudAlphaLod(cs, 2.5), lum(textureLod(uStill, cs, 2.2).rgb));
  outGrad = vec4(cloudAlphaLod(cs + vec2(e, 0.0), 4.5) - cloudAlphaLod(cs - vec2(e, 0.0), 4.5),
                 cloudAlphaLod(cs + vec2(0.0, e), 4.5) - cloudAlphaLod(cs - vec2(0.0, e), 4.5), 0.0, 1.0);
}`;

  const FRAG = COMMON + `
uniform sampler2D uFrog;
uniform highp sampler2D uCl1, uCl2;
uniform vec2 uCam;            // eased pointer, -1..1
uniform float uPar;           // parallax at depth 1, in scene uv
uniform float uPush;          // 0..1 dolly-in (scroll)
uniform float uWeather;
uniform float uRelight;       // 0 = the painting's own colours
uniform vec3 uSkyTop, uSkyBot, uCLit, uCShade, uCRim, uHi, uLo;
uniform float uExpo, uSat, uNight, uMist;
uniform vec4 uSun;            // xy scene uv, z strength, w disc radius (aspect units)
uniform vec3 uSunCol;
uniform float uBirdT;
#ifdef LAND2
uniform sampler2D uMid, uNear; uniform float uCrest[17];
const vec2 LSH = vec2(0.135, 0.078);      // where the picnic goes on this land
float landY(float x){
  float f = clamp(x, 0.0, 1.0) * 16.0; int i = int(min(floor(f), 15.0)); float u = f - float(i);
  float p0 = uCrest[max(i - 1, 0)], p1 = uCrest[i], p2 = uCrest[i + 1], p3 = uCrest[min(i + 2, 16)];
  return p1 + 0.5 * u * (p2 - p0 + u * (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3 + u * (3.0 * (p1 - p2) + p3 - p0)));
}
#define NEARX 9.0
const vec3 LTINT = vec3(0.86, 0.97, 0.98);
#else
#define landY horizonY
#define NEARX (flankX(max(s4.y, 0.66)) + 0.09)
const vec2 LSH = vec2(0.0);
#endif
uniform float uPushK, uPart;          // scroll: how far in it pushes, how far the layers part
uniform float uWindMode, uWind, uWindT, uCloudT, uBlades, uSheen, uClickMode, uClickAmt, uPuff, uShadow, uBirds, uFliesK, uSeedK;
uniform vec2 uWd;                     // where the wind blows to (aspect space)
uniform float uFrogFps, uFrogBlend;   // chew speed; 1 = fade between frames (for slower speeds)
#ifdef CAR
uniform sampler2D uCar, uCarMat, uCarLamp, uTuft;
uniform sampler2D uTrail;
uniform vec4 uCarBox, uCarA; uniform vec3 uCarM; uniform vec2 uHeadP, uTailP, uFrontP; uniform float uLamp, uBehind, uTrailK, uHeadK, uTailK, uFogK, uBeamL, uBeamA, uGroundA, uDrop, uGlow, uBody, uRefl, uLift, uBlink, uRev;
uniform vec2 uExh;
uniform vec3 uHeadC; uniform sampler2D uBlinkT;
#endif
uniform vec4 uSeeds[18];      // xy where it is, z radius, w turn
uniform vec3 uFlies[30];      // xy where it is, z how bright

const vec4 FROG = vec4(0.16146, 0.58333, 0.072917, 0.11111);
const vec2 FOCUS = vec2(0.40, 0.62);
#define NOCLICK (uClickMode < 0.5)

// The frame, with the frog's real chew loop feathered in.
vec3 src(vec2 s, float lod){
  vec3 c = textureLod(uStill, s, lod).rgb;
#ifndef CAR
  vec2 f = (s - FROG.xy) / FROG.zw;
  if (lod < 1.5 && f.x > 0.0 && f.x < 1.0 && f.y > 0.0 && f.y < 1.0){
    float ft = uTime * uFrogFps;
    float fr = mod(floor(ft), 23.0);
    vec2 cell = vec2(mod(fr, 6.0), floor(fr / 6.0));
    vec3 fc = textureLod(uFrog, (cell + f) / vec2(6.0, 4.0), 0.0).rgb;
    if (uFrogBlend > 0.0){ float f2 = mod(fr + 1.0, 23.0); vec2 c2 = vec2(mod(f2, 6.0), floor(f2 / 6.0)); fc = mix(fc, textureLod(uFrog, (c2 + f) / vec2(6.0, 4.0), 0.0).rgb, smoothstep(0.35, 1.0, fract(ft))); }
    float w = smoothstep(0.0, 0.16, f.x) * smoothstep(1.0, 0.84, f.x) * smoothstep(0.10, 0.30, f.y) * smoothstep(1.0, 0.86, f.y);
    c = mix(c, fc, w);
  }
#endif
  return c;
}

// ---------- sky + clouds ----------
vec3 skyNew(float y){ return mix(uSkyTop, uSkyBot, smoothstep(0.0, 0.70, y)); }
float cloudDrift(float y){
  float d = 0.035 * sin(uCloudT * 6.2831 / 140.0) + 0.012 * sin(uCloudT * 6.2831 / 53.0);
  return d * (0.8 + 0.4 * smoothstep(0.62, 0.25, y));
}
vec2 cloudSrc(vec2 uv){
  vec2 bw = (vec2(fbm3(uv * 4.0 + uCloudT * 0.03), fbm3(uv * 4.0 + 9.1 - uCloudT * 0.025)) - 0.5) * 0.010;
  return uv - vec2(cloudDrift(uv.y), 0.0) + bw;
}

// ---------- land grading (time of day) ----------
vec3 gradeLand(vec3 c, vec2 s){
  if (uRelight <= 0.0) return c;
  float L = lum(c);
  vec3 g = c * mix(uLo, uHi, smoothstep(0.22, 0.62, L)) * uExpo;
  float gl = lum(g);
  g = mix(vec3(gl), g, uSat);
  if (uSun.z > 0.0){
    // warm light falling from the sun's side of the frame
    vec2 a = (s - uSun.xy) * vec2(1.2, 2.0), b = (s - uSun.xy) * vec2(1.0, 1.6);
    g += uSunCol * exp(-dot(a, a) * 1.6) * uSun.z * 0.22 * smoothstep(0.15, 0.6, L);
    // a low sun leaves the land far from it in its own shade
    g *= 1.0 - 0.30 * uSun.z * (1.0 - exp(-dot(b, b) * 0.9)) * smoothstep(0.3, 0.9, 1.0 - uSun.y + 0.5);
  }
  return mix(c, g, uRelight);
}

// everything above the land: sky, sun or moon, stars, clouds, birds, the mountain
vec3 skyScene(vec2 uv, vec2 cam, vec2 asp, float t){
  vec2 s1 = uv - cam * 0.04;
  vec3 skyO = skyOrig(s1.y), skyN = skyNew(s1.y);
  vec3 sky = mix(skyO, skyN, uRelight);
  // sun / moon disc + glow, behind the clouds
  if (uSun.z > 0.0){
    vec2 sp = (s1 - uSun.xy) * asp;
    float sd2 = dot(sp, sp), sd = sqrt(sd2);
    sky += uSunCol * uSun.z * (exp(-sd2 / 0.05) * 0.26 + exp(-sd2 / 0.0025) * 0.10);
    float disc = (1.0 - smoothstep(uSun.w * 0.88, uSun.w, sd)) * min(1.0, uSun.z * 1.2) * step(0.001, uSun.w);
    sky = mix(sky, vec3(1.25, 1.18, 1.02), disc);        // hotter than white; the shoulder at the end rolls it off
  }
  // moon (night only), then stars
  if (uNight > 0.0){
    vec2 mv = (s1 - vec2(0.78, 0.14)) * asp;
    float md2 = dot(mv, mv);
    vec2 mq = mv / 0.017;
    sky += vec3(0.55, 0.62, 0.80) * exp(-md2 / 0.012) * 0.22 * uNight;
    float ml = length(mq);
    if (ml < 1.0){
      float disc = 1.0 - smoothstep(0.96, 1.0, ml);
      float lit = 1.0 - smoothstep(0.9, 1.05, length(mq - vec2(0.42, -0.18)));      // a waxing gibbous: the shadow is a sliver on one side
      vec3 moon = vec3(0.95, 0.94, 0.86) * mix(0.18, 1.0, lit) * (0.92 + 0.08 * fbm3(mq * 3.0));
      sky = mix(sky, moon, disc * uNight);
    }
    vec2 sg = s1 * asp * 110.0, sc = floor(sg); vec2 sh = hash2(sc);
    if (sh.x >= 0.972){
      float star = 1.0 - smoothstep(0.0, 0.12, length(fract(sg) - 0.5 - (sh - 0.5) * 0.6) - 0.02);
      star *= 0.5 + 0.5 * sin(t * (0.8 + sh.y * 2.0) + sh.x * 50.0);
      sky += vec3(0.85, 0.90, 1.0) * star * uNight * smoothstep(0.66, 0.30, s1.y) * (0.6 + sh.y);
    }
  }
  // clouds: drift + billow, then relit. Premultiplied, in the painting's own palette, + coverage
  vec2 cs = cloudSrc(s1);
  float top = horizonY(cs.x) - 0.016;          // behind the hills: extend the cloud base down, blurred
  float over = max(0.0, cs.y - top);
  vec2 cc = vec2(cs.x, min(cs.y, top));
  vec3 c = textureLod(uStill, cc, clamp(over * 260.0, 0.0, 4.5)).rgb;
  vec3 k = skyOrig(cc.y);
  float ca = clamp((c.r - k.r) / (0.90 - k.r), 0.0, 1.0) * max(cloudish(c), smoothstep(0.50, 0.42, cc.y));   // see cloudAlphaLod
  ca *= mix(1.0, smoothstep(0.075, 0.0, over), min(1.0, uPush * uPart));      // layers parting: the clouds melt into the sky below their base
  vec3 cloudO = skyO * (1.0 - ca) + (c - k * (1.0 - ca));
  vec3 col = cloudO + (sky - skyO) * (1.0 - ca);
  if (uRelight > 0.0){
    // body: the painting's own light and shade, mapped onto the hour's colours
    // (read slightly softened so the brushwork doesn't turn into embossing).
    // In the painting, how far a pixel rises above the teal is its brightness:
    // lit tops ~1, shaded bellies ~0.2-0.5. Use it as the light value and
    // keep shaded interiors solid (coverage from the blurred mass).
    vec2 cu = (cs - CP0) / CPS;
    vec4 d1 = textureLod(uCl1, cu, 0.0);       // soft alpha, outline alpha, mass alpha, soft brightness
    float tl = smoothstep(0.08, 1.0, d1.x);
    vec3 relit = mix(uCShade, uCLit, tl);
    // put the brushwork back: fine detail = sharp read minus a soft read
    float sharp = over > 0.0 ? lum(textureLod(uStill, cs, 0.0).rgb) : lum(c);
    relit *= 1.0 + (sharp - d1.w) * 1.6 * smoothstep(0.2, 0.6, ca);
    // rim: only on the cloud's outer silhouette (heavily blurred alpha), on the side facing the light
    // (4 Dec, his note: before sunrise the light moved sideways across the sky) the sun and the moon each light the clouds from where
    // they are, and fade in and out; before, one light slid between the two positions as night came and went
    float sunK = uSun.z, moonK = uNight * 0.7 * (1.0 - min(1.0, uSun.z * 1.4));
    if (sunK + moonK > 0.0){
      vec2 ga = textureLod(uCl2, cu, 0.0).xy;
      vec2 gn = -normalize(ga + 1e-5);
      float edge = 4.0 * d1.y * (1.0 - d1.y) * smoothstep(0.02, 0.10, length(ga));
      vec2 lvS = (uSun.xy - s1) * asp, lvM = (vec2(0.78, 0.14) - s1) * asp;
      float rimS = edge * max(0.0, dot(gn, normalize(lvS + 1e-4))), rimM = edge * max(0.0, dot(gn, normalize(lvM + 1e-4)));
      // thin cloud near the light glows through
      float nearS = exp(-dot(lvS, lvS) / 0.06), nearM = exp(-dot(lvM, lvM) / 0.06);
      relit += uCRim * (sunK * (rimS * 0.75 + nearS * (1.0 - ca) * 0.6) + moonK * (rimM * 0.75 + nearM * (1.0 - ca) * 0.6));
    }
    float cov = max(ca, smoothstep(0.28, 0.58, d1.z) * smoothstep(0.03, 0.14, ca));
    relit = mix(relit, skyN, 0.20 * (1.0 - smoothstep(0.0, 0.6, cov)));   // thin edges take the sky's colour
    col = mix(col, mix(sky, relit, cov), uRelight);
  }

  // birds, far away
  if (uWeather * uBirds > 0.0 && uNight < 1.0){
    float bt = mod(t + uBirdT, 46.0);
    for (int i = 0; i < 5; i++){
      float fi = float(i);
      vec2 pos = vec2(-0.08 + bt * 0.030 + fi * 0.016 - abs(fi - 2.0) * 0.004, 0.22 + abs(fi - 2.0) * 0.012 + 0.01 * sin(bt * 0.5 + fi));
      vec2 q = (s1 - pos) * asp / 0.0055;
      if (abs(q.x) > 1.5 || abs(q.y) > 1.2) continue;
      float flap = sin(t * 9.0 + fi * 1.7) * 0.45;
      float l = sdSeg(q, vec2(-1.0, -0.15 - flap), vec2(0.0, 0.15));
      float r = sdSeg(q, vec2(0.0, 0.15), vec2(1.0, -0.15 - flap));
      float bird = 1.0 - smoothstep(0.12, 0.30, min(l, r));
      col = mix(col, mix(vec3(0.12, 0.33, 0.36), vec3(0.05, 0.08, 0.14), uNight), bird * 0.8 * min(1.0, uWeather * uBirds) * (1.0 - uNight));
    }
  }

  // the mountain
#ifdef LAND2
  { vec2 r = uv - cam * 0.10;
    float ra = 0.574 - 0.050 * exp(-pow((r.x - 0.70) / 0.085, 2.0)) - 0.022 * exp(-pow((r.x - 0.875) / 0.05, 2.0)) - 0.014 * exp(-pow((r.x - 0.30) / 0.10, 2.0)) + 0.011 * (fbm3(vec2(r.x * 7.0, 0.5)) - 0.5);
    float rb = 0.598 - 0.016 * exp(-pow((r.x - 0.55) / 0.09, 2.0)) - 0.020 * exp(-pow((r.x - 0.97) / 0.07, 2.0)) - 0.012 * exp(-pow((r.x - 0.12) / 0.08, 2.0)) + 0.009 * (fbm3(vec2(r.x * 11.0, 3.0)) - 0.5);
    vec3 hz = mix(HAZE, uSkyBot, uRelight);
    col = mix(col, mix(gradeLand(vec3(0.33, 0.62, 0.64), r), hz, 0.45 + uMist * 0.3), smoothstep(ra - 0.0012, ra + 0.0012, r.y));
    col = mix(col, mix(gradeLand(vec3(0.24, 0.56, 0.52), r), hz, 0.28 + uMist * 0.3), smoothstep(rb - 0.0012, rb + 0.0012, r.y)); }
#else
  vec2 s2 = uv - cam * 0.14;
  if (s2.x > 0.62 && s2.x < 0.96 && s2.y > 0.60){
    float m2 = smoothstep(horizonY(s2.x) - 0.002, horizonY(s2.x) + 0.002, s2.y) * smoothstep(0.62, 0.645, s2.x) * smoothstep(0.96, 0.935, s2.x);
    if (m2 > 0.0){
      float ft = farTopY(s2.x);
      vec2 m2s = vec2(s2.x, min(s2.y, ft - 0.006));            // extend down behind the far hills
      vec3 mc = src(m2s, clamp(max(0.0, s2.y - ft + 0.006) * 300.0, 0.0, 3.0));
      mc = gradeLand(mc, m2s);
      mc = mix(mc, mix(HAZE, uSkyBot, uRelight), 0.15 + uMist * 0.35);      // aerial haze
      col = mix(col, mc, m2);
    }
  }
#endif
  return col;
}

void main(){
  vec2 uv0 = sceneUV();
  float t = uTime;
  vec2 asp = vec2(ASP, 1.0);
  // overscan a little so sliding layers never show an edge; scrolling pushes in
  float zoom = 1.04 + 0.07 * uPush * uPushK;
  vec2 uv = FOCUS + (uv0 - FOCUS) / zoom + vec2(0.0, 0.015 * uPush * uPushK);
  vec2 cam = uCam * uPar + vec2(0.0, 0.055 * uPush * uPart);

  // ================= near hill + picnic (worked out first: it hides the rest) =================
  vec2 s4 = uv;
  for (int k = 0; k < 2; k++){
    float d4 = 0.70 + 0.55 * smoothstep(0.56, 1.0, s4.y) + 0.15 * smoothstep(0.25, 0.0, s4.x) * smoothstep(0.7, 0.95, s4.y);
    s4 = uv - cam * d4;
  }
  float m4 = 0.0; vec3 nc = vec3(0.0);
  float line = landY(s4.x);
  float below = s4.y - line;
  if (below > -0.09 && s4.x < NEARX){
    // wind: grass leans in gusts, away from the pointer, and rings from clicks
    float tips = 1.0 + 1.6 * (1.0 - smoothstep(0.0, 0.05, abs(below)));
    float gust = smoothstep(0.42, 0.78, fbm3(vec2(s4.x * 3.2 - t * 0.22, s4.y * 5.0 + t * 0.03)));
    float flutter = vnoise(vec2(s4.x * 90.0 - t * 2.2, s4.y * 160.0)) - 0.5;
    float nearW = mix(0.35, 1.0, smoothstep(0.55, 1.0, s4.y));
    vec2 disp = vec2(gust * 0.0016 + flutter * 0.0007, -gust * 0.0004) * nearW * tips;
    vec2 dm = (s4 - (FOCUS + (uMouse.xy - FOCUS) / zoom)) * asp;
    disp += (dm / max(length(dm), 1e-4)) * vec2(1.0, 0.4) * 0.0035 * exp(-dot(dm, dm) / 0.0035) * uMouse.z;
    float sheen = gust * 0.05, hold = 1.0;
    vec2 pp = s4 * asp;
    if (uWindMode > 0.5){
      // gusts: long fronts that cross the hill, each a little ragged inside
      vec2 wp = vec2(-uWd.y, uWd.x);
      float al = dot(pp, uWd), ac = dot(pp, wp);
      float n1 = fbm3(vec2(al * 3.4 - uWindT * 0.62, ac * 1.5 + uWindT * 0.04));
      float n2 = fbm3(vec2(al * 9.0 - uWindT * 1.15, ac * 4.0 + 5.0));
      gust = smoothstep(0.40, 0.74, n1) * (0.45 + 0.9 * n2);
      for (int i = 0; i < 4; i++){          // a click lets one more gust go, downwind
        vec4 C = uClicks[i]; if (C.w < 0.5 || C.z > 5.0 || uClickMode < 1.5) continue;
        vec2 d = (s4 - (FOCUS + (C.xy - FOCUS) / zoom)) * asp;
        float age = C.z, env = smoothstep(0.0, 0.5, age) * smoothstep(5.0, 1.6, age);
        if (uClickMode < 2.5){
          float a = dot(d, uWd) + 0.05 * (n2 - 0.4), b = dot(d, wp);
          gust += exp(-pow((a - age * 0.20) / (0.055 + 0.030 * age), 2.0)) * exp(-pow(b / (0.07 + 0.09 * age), 2.0)) * env * 1.25 * uClickAmt;
        } else {
          gust += exp(-pow((length(d) + 0.05 * (n2 - 0.4) - age * 0.13) / (0.05 + 0.02 * age), 2.0)) * env * 0.6 * uClickAmt;
        }
      }
#ifdef CAR
      if (uRev > 0.0){ vec2 xq = (s4 - uExh) * asp; gust += uRev * 1.5 * exp(-dot(xq, xq) / 0.0030) * (0.7 + 0.3 * sin(uTime * 31.0)); }
#endif
      // tufts rock on their own time, harder inside a gust
      float ph = vnoise(pp * 22.0) * 9.0;
      float sway = sin(uWindT * 2.7 + ph + al * 16.0) * 0.6 + sin(uWindT * 4.3 + ph * 1.7) * 0.4;
      disp = uWd / asp * (gust * 0.0042 + sway * (0.0005 + 0.0016 * gust)) * uWind * nearW * min(tips, 1.3) * (0.25 + 0.75 * smoothstep(0.0, 0.04, below));      // crestK: the crest only stirs
      float streak = vnoise(vec2(pp.x * 170.0 - gust * 3.0, pp.y * 80.0));
      sheen = gust * uSheen * (0.06 + 0.10 * streak * streak * 1.6);
      disp += (dm / max(length(dm), 1e-4)) * vec2(1.0, 0.4) * 0.0035 * exp(-dot(dm, dm) / 0.0035) * uMouse.z;
#ifndef CAR
      // everything eases to stillness round the picnic, so the cut-out never shows
      hold = smoothstep(0.100, 0.200, length((s4 - LSH - vec2(0.209, 0.676)) * asp * vec2(0.62, 1.25)));
#endif
    } else
    for (int i = 0; i < 4; i++){
      vec4 C = uClicks[i]; if (C.w < 0.5 || NOCLICK || uClickMode > 1.5) continue;
      vec2 cp = FOCUS + (C.xy - FOCUS) / zoom;
      vec2 d = (s4 - cp) * asp; float dl = length(d);
      float ring = exp(-pow((dl - C.z * 0.42) / 0.045, 2.0)) * exp(-C.z * 1.1);
      disp += d / max(dl, 1e-4) * vec2(1.0, 0.35) * 0.010 * ring;
      sheen += ring * 0.14;
    }
    // the blanket, box and frog stay still
#ifndef CAR
    if (uWindMode < 0.5){
      vec2 f = (s4 - FROG.xy) / FROG.zw;
      float frogR = step(0.0, f.x) * step(f.x, 1.0) * step(0.0, f.y) * step(f.y, 1.0);
      vec2 bc = (s4 - vec2(0.209, 0.693)) * asp;
      float blanket = 1.0 - smoothstep(0.10, 0.13, length(bc * vec2(0.75, 1.6)));
      hold = 1.0 - max(frogR, blanket);
    }
#endif
    vec2 g4 = s4 + disp * smoothstep(-0.03, 0.0, below) * hold;
    float geoN = smoothstep(line - 0.03, line - 0.02, g4.y);
    if (geoN > 0.0){
#ifdef LAND2
      vec4 nt = texture(uNear, vec2(g4.x, max(0.0, (g4.y - 0.66) / 0.34))) * step(0.662, g4.y);   // sampled everywhere, so the edge has no dashed hairline
      nc = nt.rgb * LTINT;
#else
      nc = src(g4, 0.0);
#endif
      // what belongs to the near hill: below its crest, left of its flank,
      // minus sky-coloured pixels between the grass tips
      float fx4 = flankX(max(g4.y, 0.66));
      float side = abs(g4.x - fx4) < 0.012 ? 1.0 - smoothstep(0.68, 0.73, nc.b / max(nc.g, 1e-3)) : step(g4.x, fx4);
      m4 = geoN * side * (1.0 - skyColour(nc) * (1.0 - smoothstep(0.0, 0.02, below)));
#ifdef LAND2
      m4 = nt.a;
#endif
      if (m4 > 0.0){
        vec3 raw = nc;
#ifdef CAR
        vec4 tr = uTrailK > 0.0 ? texture(uTrail, s4) * uTrailK : vec4(0.0);
        nc = mix(nc, nc * vec3(0.60, 0.74, 0.56) + vec3(0.035, 0.022, 0.0), tr.r);
        nc += vec3(0.07, 0.07, 0.02) * tr.g;
        float flat_ = 1.0 - min(1.0, tr.r * 1.5);
#else
        float flat_ = 1.0;
#endif
        // blades of grass that really bend
        if (uBlades > 0.0 && uWindMode > 0.5 && below > 0.010){
          vec2 c0 = floor(pp / 0.018); float aa = fwidth(pp.x);
          for (int j = 0; j < 4; j++) for (int i = -2; i <= 2; i++){
            vec2 c = c0 + vec2(float(i), float(j));
            if (hash1(c + 7.1) > uBlades * 0.75) continue;
            vec2 h = hash2(c * 1.31 + 2.0), root = (c + h) * 0.018;
            float sc = mix(0.45, 1.35, smoothstep(0.58, 1.0, root.y)), hh = 0.026 * sc * (0.55 + 0.7 * fract(h.x * 13.0)), u = (root.y - pp.y) / hh;
            if (u < 0.0 || u > 1.0 || root.y - landY(root.x / ASP) < 0.012) continue;
            float bend = uWd.x * (0.12 + gust * 0.85) * uWind + sin(uWindT * 2.3 + h.x * 20.0 + root.x * 14.0) * (0.10 + 0.14 * gust) * uWind + (h.y - 0.5) * 0.45;
            float w = 0.0013 * sc * (1.0 - u) + 0.0002;
            float cov = 1.0 - smoothstep(w - aa, w + aa, abs(pp.x - root.x - bend * hh * u * u));
            nc = mix(nc, nc * (h.y < 0.55 ? vec3(0.74, 0.86, 0.80) : vec3(1.20, 1.13, 1.04)), cov * 0.8 * hold * flat_ * smoothstep(0.0, 0.25, u + 0.1));
          }
        }
        nc *= 1.0 + sheen * hold;
        float sh4 = smoothstep(0.50, 0.68, fbm3(s4 * vec2(2.2, 4.5) + vec2(-t * 0.011, 0.3)));
        nc *= mix(vec3(1.0), vec3(0.78, 0.84, 0.90), sh4 * uWeather * uShadow);
        nc = gradeLand(nc, s4);
        nc = mix(nc, mix(HAZE, uSkyBot, uRelight), uMist * 0.18 * smoothstep(0.75, 1.0, s4.y));
#ifdef CAR
        if (uLamp + uBlink > 0.0){                 // headlamps on the grass ahead, tail lamps on the grass behind
          // the light falls on the grass the way the car points
          vec2 hq = (s4 - uHeadP - vec2(0.0, uDrop)) * asp; hq.x *= uCarM.z;
          float gc = cos(uGroundA), gs = sin(uGroundA), la = hq.x * gc + hq.y * gs, pe = -hq.x * gs + hq.y * gc;
          float ahead = smoothstep(mix(-0.025, -0.03, uBehind), mix(0.05, 0.13, uBehind), la) * exp(-max(la, 0.0) / (0.20 * uBeamL)) * exp(-pow(pe / (mix(0.014, 0.034, uBehind) + max(la, 0.0) * 0.10), 2.0));
          nc += uHeadC * ahead * uLamp * uHeadK * (0.2 + 0.8 * lum(raw)) * 0.85;
          vec2 tq = (s4 - uTailP - vec2(-0.02 * uCarM.z, 0.075)) * asp;
          nc += vec3(1.0, 0.12, 0.08) * exp(-dot(tq * vec2(0.8, 2.0), tq * vec2(0.8, 2.0)) / 0.0030) * uLamp * uTailK * 0.22;
          vec2 bq = (s4 - uFrontP - vec2(0.0, uDrop)) * asp;
          nc += vec3(1.0, 0.55, 0.12) * uBlink * (exp(-dot(tq * vec2(0.8, 2.0), tq * vec2(0.8, 2.0)) / 0.0030) + exp(-dot(bq * vec2(0.8, 2.0), bq * vec2(0.8, 2.0)) / 0.0030)) * 0.22 * (0.4 + lum(raw));
        }
#else
        // night: fireflies light the picnic
        if (uNight > 0.0){
          vec2 pv = (s4 - LSH - vec2(0.205, 0.668)) * asp;
          nc += vec3(1.0, 0.78, 0.42) * exp(-dot(pv, pv) / 0.0045) * uNight * (0.35 + 0.65 * lum(raw)) * 0.55;
        }
#endif
      }
    }
  }

#if defined(LAND2) && !defined(CAR)
  { // the picnic, lifted from the painting on to this land
    vec2 fs = s4 - LSH, e = (fs - vec2(0.1975, 0.6410)) / vec2(0.0182, 0.0335);
    vec2 A = vec2(0.1225, 0.6875), B = vec2(0.1800, 0.6395), C = vec2(0.2965, 0.6765), D = vec2(0.2405, 0.7520);
    #define EDGE(P, Q) dot(fs - P, normalize(vec2(-(Q - P).y, (Q - P).x)))
    float q = min(min(EDGE(A, B), EDGE(B, C)), min(EDGE(C, D), EDGE(D, A)));
    float a = max(smoothstep(-0.0012, 0.0008, q), 1.0 - smoothstep(0.92, 1.0, length(e)));
    if (a > 0.0){
      vec3 raw = src(fs, 0.0), pc = gradeLand(raw, s4); vec2 pv = (fs - vec2(0.205, 0.668)) * asp;
      pc += vec3(1.0, 0.78, 0.42) * exp(-dot(pv, pv) / 0.0045) * uNight * (0.35 + 0.65 * lum(raw)) * 0.55;
      nc = mix(nc, pc, a); m4 = max(m4, a);
    } else nc *= 1.0 - 0.35 * exp(q / 0.006) * step(0.5, m4);
  }
#endif
  vec3 col = nc;
  if (m4 < 0.9995){
    // ================= far hills =================
    float d3 = 0.30 + 0.25 * smoothstep(0.68, 1.0, uv.y);
    vec2 s3 = uv - cam * d3;
#ifdef LAND2
    vec4 mt = texture(uMid, vec2(s3.x, max(0.0, (s3.y - 0.57) / 0.43))) * step(0.571, s3.y);   // sampled everywhere: a read skipped on one side of the line left a dashed hairline along the horizon
    float m3 = mt.a; vec3 fc = mt.rgb * LTINT;
    if (m3 > 0.0){
      fc *= mix(vec3(1.0), vec3(0.80, 0.86, 0.92), smoothstep(0.50, 0.68, fbm3(s3 * vec2(2.2, 4.5) + vec2(-t * 0.011, 0.3))) * uWeather * uShadow * 0.8);
      fc = mix(gradeLand(fc, s3), mix(HAZE, uSkyBot, uRelight), 0.10 + uMist * 0.25 * (1.0 - smoothstep(0.62, 0.78, s3.y)));
    }
#else
    float ft3 = farTopY(s3.x);
    float m3 = smoothstep(ft3 - 0.0025, ft3 + 0.0025, s3.y);
    vec3 fc = vec3(0.0);
    if (m3 > 0.0){
      // behind the near hill: extend the far hills sideways from the flank
      float fx = flankX(s3.y) + 0.006;
      float hidden = max(0.0, fx - s3.x);
      vec2 s3s = vec2(max(s3.x, fx), s3.y);
      fc = src(s3s, clamp(hidden * 260.0, 0.0, 3.5));
      // cloud shadows and wind sheen
      float sh = smoothstep(0.50, 0.68, fbm3(s3 * vec2(2.2, 4.5) + vec2(-t * 0.011, 0.3)));
      fc *= mix(vec3(1.0), vec3(0.80, 0.86, 0.92), sh * uWeather * uShadow * 0.8);
      if (uWindMode > 0.5) fc *= 1.0 + 0.10 * uSheen * smoothstep(0.42, 0.75, fbm3(vec2(dot(s3 * asp, uWd) * 6.0 - uWindT * 0.45, s3.y * 14.0)));
      fc = gradeLand(fc, s3);
      float mist = uMist * (0.55 * (1.0 - smoothstep(0.0, 0.10, s3.y - ft3)) + 0.25 * smoothstep(0.85, 1.0, s3.y));
      fc = mix(fc, mix(HAZE, uSkyBot, uRelight) * 1.02, mist);
    }
#endif
    vec3 back = fc;
    if (m3 < 0.9995) back = mix(skyScene(uv, cam, asp, t), fc, m3);
    col = mix(back, nc, m4);
  }

#ifdef CAR
  // ================= the car =================
  {
    vec2 s7 = uv - cam * 0.83; float carA7 = 0.0;
    vec2 rq = (s7 - uCarA.xy - uCarM.xy) * asp; float cr = cos(uCarA.z), sr = sin(uCarA.z);
    rq = vec2(rq.x * cr + rq.y * sr, -rq.x * sr + rq.y * cr) / uCarA.w; rq.x *= uCarM.z;
    vec2 sc7 = uCarA.xy + rq / asp, cu = (sc7 - uCarBox.xy) / (uCarBox.zw - uCarBox.xy);
    if (cu.x > 0.0 && cu.x < 1.0 && cu.y > 0.0 && cu.y < 1.0){
      vec4 cb = texture(uCar, cu);
      vec3 amb = mix(vec3(1.0), mix(uLo, uHi, 0.5) * uExpo, uRelight);
      if (cb.a > 0.002){
        vec3 cm = texture(uCarMat, cu).rgb, cl = texture(uCarLamp, cu).rgb;
        vec3 cc = cb.rgb * amb * 1.25 * uBody + mix(uSkyBot, uSkyTop, cm.b) * cm.r * cm.r * 0.92 * uRefl;
        cc += gradeLand(vec3(0.24, 0.52, 0.32), s7) * cm.g * 0.42;
        cc += uSunCol * uSun.z * smoothstep(0.80, 1.0, cm.r) * 0.35;
        cc += uCRim * uNight * cm.r * cm.r * cm.r * 0.16;
        cc += vec3(0.020, 0.060, 0.058) * amb * uLift;                      // the painting has no pure black
        cc += mix(vec3(1.0, 0.10, 0.06), vec3(1.0, 0.30, 0.22), smoothstep(0.5, 1.0, cl.b)) * cl.b * uLamp * 1.05 * uTailK;
        cc += uHeadC * cl.r * uLamp * 1.4 * uHeadK + vec3(1.0, 0.92, 0.72) * cl.g * uLamp * 1.2 * uFogK;
        if (uBlink > 0.0) cc += vec3(1.0, 0.50, 0.06) * texture(uBlinkT, cu).r * uBlink * 1.6;
        col = mix(col, cc, cb.a); carA7 = cb.a;
      }
      vec2 tu = cu; tu.x += (vnoise(vec2(s7.x * 60.0 - t * 1.4, 2.0)) - 0.5) * 0.006 * (1.0 - cu.y);
      vec4 tf = texture(uTuft, tu);
      if (tf.a > 0.002) col = mix(col, gradeLand(tf.rgb * vec3(0.52, 0.90, 0.98), s7), tf.a);
    }
    if (uRev > 0.0){                      // exhaust: soft puffs rolling out behind
      for (int i = 0; i < 7; i++){
        float a = fract(uTime * 0.9 + float(i) / 7.0); vec2 h = hash2(vec2(float(i), floor(uTime * 0.9 + float(i) / 7.0)));
        vec2 pq = (s7 - uExh) * asp; pq.x *= uCarM.z; pq -= vec2(-(0.010 + 0.085 * a) * (0.6 + 0.6 * h.x), 0.004 - 0.030 * a * a + (h.y - 0.5) * 0.012);
        float r = 0.004 + 0.020 * a;
        col = mix(col, mix(vec3(0.86, 0.90, 0.90), mix(vec3(1.0), uSkyBot, 0.5), uRelight) * mix(1.0, 0.45, uNight), exp(-dot(pq, pq) / (r * r)) * (1.0 - a) * 0.34 * uRev);
      }
    }
    if (uLamp + uBlink > 0.0){
      vec2 hq = (s7 - uHeadP) * asp; hq.x *= uCarM.z; vec2 tq = (s7 - uTailP) * asp;
      col += vec3(1.0, 0.94, 0.80) * uLamp * uHeadK * uGlow * (1.0 - uBehind) * (exp(-dot(hq, hq) / 0.00006) * 0.6 + exp(-dot(hq, hq) / 0.0010) * 0.14);
      // light in the air: a soft spill as wide as the car's nose from the start, never a cone from a point
      float bc = cos(uBeamA), bs = sin(uBeamA); vec2 bo = mix(hq, hq - vec2(0.0, 0.012), uBehind);
      float bl = bo.x * bc + bo.y * bs, bp = -bo.x * bs + bo.y * bc, bw = mix(0.012, 0.042, uBehind) + max(bl, 0.0) * 0.15;
      float air = smoothstep(mix(-0.004, -0.06, uBehind), mix(0.05, 0.14, uBehind), bl) * exp(-max(bl, 0.0) / (mix(0.17, 0.13, uBehind) * uBeamL)) * exp(-bp * bp / (bw * bw));
      air += uBehind * 0.9 * exp(-dot(hq * vec2(1.0, 1.3), hq * vec2(1.0, 1.3)) / 0.0022);      // the halo round the nose
      col += uHeadC * uLamp * uHeadK * uGlow * air * (1.0 - carA7 * uBehind) * (0.085 + uMist * 0.12);
      vec2 bq = (s7 - uFrontP) * asp;
      col += vec3(1.0, 0.50, 0.10) * uBlink * uGlow * (exp(-dot(tq, tq) / 0.0005) * 0.20 + exp(-dot(bq, bq) / 0.0003) * 0.25);
      col += vec3(1.0, 0.12, 0.08) * uLamp * uTailK * uGlow * (exp(-dot(tq, tq) / 0.0005) * 0.16 + exp(-dot(tq, tq) / 0.004) * 0.06);
    }
  }
#endif
  // ================= air: seeds, fireflies, the sun's haze =================
  // drifting seeds at several depths; the nearest are out of focus
  if (uWeather * uSeedK > 0.0){
    for (int i = 0; i < 18; i++){
      vec4 S = uSeeds[i];
      vec2 q = (uv - S.xy) * asp;
      float d2 = dot(q, q), r = S.z;
      if (d2 > r * r * 9.0) continue;
      float d = sqrt(d2);
      if (i < 4){                                            // a soft disc of light
        float a = (1.0 - smoothstep(r * 0.45, r, d)) * 0.20 + (1.0 - smoothstep(r * 0.86, r, d)) * smoothstep(r * 0.6, r * 0.9, d) * 0.10;
        col = mix(col, mix(vec3(1.0, 0.98, 0.90), uCLit, uRelight * 0.5), a * min(1.0, uWeather * uSeedK) * (1.0 - uNight * 0.8));
      } else {                                               // fluff: a bright core and fine radiating hairs
        float ang = atan(q.y, q.x) + S.w;
        float hairs = pow(0.5 + 0.5 * cos(ang * 16.0), 4.0) * (1.0 - smoothstep(r * 0.3, r * 1.25, d)) * smoothstep(r * 0.08, r * 0.3, d);
        float core = exp(-d2 / (r * r * 0.025));
        float halo = exp(-d2 / (r * r * 0.45)) * 0.30;
        float a = clamp(core * 0.95 + hairs * 0.50 + halo, 0.0, 1.0) * 0.9;
        vec2 stalk = q - vec2(0.0, r * 0.9);
#ifdef CAR
        a = clamp(core * 0.75 + halo * 0.6, 0.0, 1.0) * 0.7;
#else
        a = max(a, (1.0 - smoothstep(0.0, 0.0006, abs(stalk.x))) * step(0.0, stalk.y) * step(stalk.y, r * 0.8) * 0.5);
#endif
        col = mix(col, mix(vec3(1.0, 0.99, 0.94), uCLit, uRelight * 0.5), a * min(1.0, uWeather * uSeedK) * (1.0 - uNight * 0.85));
      }
    }
    // a puff of seeds from each click
    for (int i = 0; i < 4; i++){
      vec4 C = uClicks[i]; if (C.w < 0.5 || C.z > 6.0 || NOCLICK || uPuff < 0.5) continue;
      for (int k = 0; k < 9; k++){
        vec2 h = hash2(vec2(float(k), float(i) + 0.5));
        float ang = h.x * 6.2831;
        vec2 v = vec2(cos(ang), sin(ang) * 0.6 - 0.5) * (0.04 + 0.05 * h.y);
        float age = C.z;
        vec2 pos = C.xy + v * (1.0 - exp(-age * 1.6)) / 1.6 + vec2(age * 0.012, -age * 0.006);
        pos = FOCUS + (pos - FOCUS) / zoom;
        float d = length((uv - pos) * asp);
        float a = (1.0 - smoothstep(0.0009, 0.0022, d)) * smoothstep(6.0, 3.5, age);
        col = mix(col, vec3(1.0, 0.98, 0.92), a * 0.9);
      }
    }
  }
  if (uNight > 0.0){
    vec3 g = vec3(0.0);
    for (int i = 0; i < 30; i++){
      vec2 q = (uv - uFlies[i].xy) * asp;
      float d2 = dot(q, q);
      if (d2 > 0.0035) continue;
      g += vec3(1.0, 0.92, 0.50) * uFlies[i].z * ((1.0 - smoothstep(0.0012, 0.003, sqrt(d2))) + exp(-d2 / 0.00025) * 0.30);
    }
    col += g * uNight * uFliesK;
  }
  // light in the air from the sun's side
  if (uSun.z > 0.0){
    vec2 sp2 = (uv - uSun.xy) * asp;
    col += uSunCol * uSun.z * exp(-dot(sp2, sp2) / 0.09) * 0.10 * uRelight;
  }

  // finish: soft vignette + fine grain
  vec2 vq = (uv0 - 0.5) * vec2(1.0, 1.2);
  col *= 1.0 - 0.10 * smoothstep(0.35, 0.85, length(vq));
  col += (hash1(gl_FragCoord.xy + fract(t) * 97.0) - 0.5) * 0.018;
  // soft shoulder so bright light rolls off instead of clipping
  col = mix(col, 1.0 - 0.2 * exp(-(col - 0.8) / 0.2), step(0.8, col));
  outColor = vec4(col, 1.0);
}`;

  // the same small hash the shader uses, in single precision
  const f32 = Math.fround, fract = x => f32(x - Math.floor(x));
  function hash1(x, y) {
    x = fract(f32(f32(x) * f32(123.34))); y = fract(f32(f32(y) * f32(456.21)));
    const d = f32(f32(x * f32(x + f32(45.32))) + f32(y * f32(y + f32(45.32))));
    x = f32(x + d); y = f32(y + d);
    return fract(f32(x * y));
  }
  function hash2(x, y) { const n = hash1(x, y), k = f32(n + f32(17.17)); return [n, hash1(f32(f32(x) + k), f32(f32(y) + k))]; }
  const SEEDS = [], FLIES = [];
  for (let i = 0; i < 18; i++) SEEDS.push(hash2(i, 3.1));
  for (let i = 0; i < 30; i++) FLIES.push(hash2(i, 9.1));
  const fr = x => x - Math.floor(x);

  // the cloud pass: two textures the frame reads instead of nine blurred reads a pixel
  function cloudPass(gl, kit) {
    const W = 2560, H = Math.round(W * (0.80 / 1.16) / (16 / 9));
    const half = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    const tex = float => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + 7); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, float ? gl.RGBA16F : gl.RGBA8, W, H, 0, gl.RGBA, float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]));
      return t;
    };
    const t1 = tex(half), t2 = tex(half);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t1, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, t2, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    const p = kit.program(kit.prelude.replace('out vec4 outColor;', 'layout(location = 0) out vec4 outColor;') + kit.noise + CLOUDPASS);
    gl.useProgram(p); gl.viewport(0, 0, W, H);
    gl.uniform2f(gl.getUniformLocation(p, 'uRes'), W, H);
    const still = kit.textures.find(t => t.name === 'uStill');
    gl.activeTexture(gl.TEXTURE0 + still.unit); gl.bindTexture(gl.TEXTURE_2D, still.tex);
    gl.uniform1i(gl.getUniformLocation(p, 'uStill'), still.unit);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteProgram(p);
    return [{ name: 'uCl1', tex: t1 }, { name: 'uCl2', tex: t2 }];
  }

  const BLANK = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
  function mount(canvas, o) {
    let windT = 0, cloudT = 0;
    const K0 = { windMode: 0, wind: 1, windSpeed: 1, windAng: 8, blades: 0, sheen: 1, click: o && o.car ? 0 : 1, clickAmt: 1, puff: 1, shadows: 1, birds: 1, flies: 1, seeds: 1, clouds: 1, lamps: -1, head: 1, tail: 1, fog: 1, beam: 1, aim: 0, glow: 1, warm: 0.5, body: 1, refl: 1, lift: 1, flash: 0, blink: 0, rev: 0, pushK: 1, part: 0, trail: 0, cx: 0, cy: 0, size: 1, tilt: 0, turn: 0 };
    o = o || {};
    const cam = [0, 0], vel = [0, 0];
    let target = [0, 0], over = false, push = 0;
    const flip = Kit.MIRROR ? -1 : 1;          // the scene is shown the other way round, so the camera's left is its right
    addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { over = false; return; }
      over = true;
      target = [(((e.clientX - r.left) / r.width) * 2 - 1) * flip, ((e.clientY - r.top) / r.height) * 2 - 1];
    }, { passive: true });
    document.addEventListener('mouseout', e => { if (!e.relatedTarget) over = false; });
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const seeds = new Float32Array(18 * 4), flies = new Float32Array(30 * 3), ASP = 16 / 9;
    let mouse = [0.5, 0.5, 0];
    const ctl = Kit.run({
      canvas,
      frag: (o.car ? '#define CAR\n' : '') + (o.land ? '#define LAND2\n' : '') + FRAG,
      // wide screens frame the whole scene; tall ones slide left to keep the frog in
      focus: (w, h) => { const a = w / h; return [a >= 1.3 ? 0.40 : 0.24 + 0.16 * Math.max(0, (a - 0.45) / 0.85), 0.62]; },
      dpr: 2,
      maxPixels: 1.2e6,
      fps: 24,
      textures: [
        { name: 'uStill', src: FROG_MEDIA.still4k, wrap: 'mirror' },
      ].concat(o.car ? ['car', 'carMat', 'carLamp', 'tuft'].map((k, i) => ({ name: ['uCar', 'uCarMat', 'uCarLamp', 'uTuft'][i], src: o.car.media[k], wrap: 'clamp' })).concat([{ name: 'uTrail', src: BLANK, wrap: 'clamp' }, { name: 'uBlinkT', src: o.car.media.blink || BLANK, wrap: 'clamp' }])
                     : [{ name: 'uFrog', src: FROG_MEDIA.frogLoop, wrap: 'clamp' }])
       .concat(o.land ? [{ name: 'uMid', src: o.land.mid, wrap: 'clamp' }, { name: 'uNear', src: o.land.near, wrap: 'clamp' }] : []),
      onClick: o.onClick,
      prepass: cloudPass,
      uniforms(gl, U, t, dt, k) {
        // camera: springs toward the pointer; when idle, a slow drift
        const idle = [Math.sin(t * 0.13) * 0.45, Math.sin(t * 0.09 + 1.3) * 0.30];
        const goal = over ? target : idle;
        const kk = 7, damp = 2 * Math.sqrt(kk) * 0.9;
        for (let i = 0; i < 2; i++) {
          vel[i] += ((goal[i] - cam[i]) * kk - vel[i] * damp) * dt;
          cam[i] += vel[i] * dt;
        }
        if (Kit.FROZEN !== null) { cam[0] = o.cam ? o.cam[0] : 0; cam[1] = o.cam ? o.cam[1] : 0; }
        if (o.scroll) push += (Kit.scrolled() - push) * Math.min(1, dt * 8);
        const par = reduce ? 0 : (o.knobs && o.knobs().depth !== undefined ? o.knobs().depth : o.parallax || 0.010);
        gl.uniform2f(U.uCam, cam[0], cam[1]);
        gl.uniform1f(U.uPar, par);
        const N = Object.assign({}, K0, o.knobs ? o.knobs() : null);
        if (Kit.FROZEN !== null) { windT = t * N.windSpeed; cloudT = t * N.clouds; } else if (windT === 0) { windT = t; cloudT = t; } else { windT += dt * N.windSpeed * (reduce ? 0.2 : 1); cloudT += dt * N.clouds; }
        const wa = N.windAng * Math.PI / 180;
        gl.uniform2f(U.uWd, Math.cos(wa), Math.sin(wa));
        [['uWindMode', N.windMode], ['uWind', N.wind], ['uWindT', windT], ['uCloudT', cloudT], ['uBlades', N.blades], ['uSheen', N.sheen], ['uClickMode', N.click], ['uClickAmt', N.clickAmt], ['uPuff', N.puff], ['uShadow', N.shadows], ['uBirds', N.birds], ['uFliesK', N.flies], ['uSeedK', N.seeds], ['uTrailK', N.trail], ['uPushK', N.pushK], ['uPart', N.part]].forEach(k => gl.uniform1f(U[k[0]], k[1]));
        gl.uniform1f(U.uPush, push);
        gl.uniform1f(U.uWeather, o.weather || 0);
        gl.uniform1f(U.uBirdT, 18);
        const ff = N.frogFps || o.frogFps || 12; gl.uniform1f(U.uFrogFps, ff); gl.uniform1f(U.uFrogBlend, ff < 12 ? 1 : 0);
        const L = o.light ? o.light(t, dt) : null;
        const P = L || DAY;
        gl.uniform1f(U.uRelight, P.relight);
        gl.uniform3fv(U.uSkyTop, P.skyTop); gl.uniform3fv(U.uSkyBot, P.skyBot);
        gl.uniform3fv(U.uCLit, P.cLit); gl.uniform3fv(U.uCShade, P.cShade); gl.uniform3fv(U.uCRim, P.cRim);
        gl.uniform3fv(U.uHi, P.hi); gl.uniform3fv(U.uLo, P.lo);
        gl.uniform1f(U.uExpo, P.expo); gl.uniform1f(U.uSat, P.sat);
        gl.uniform1f(U.uNight, P.night); gl.uniform1f(U.uMist, P.mist);
        gl.uniform4fv(U.uSun, P.sun); gl.uniform3fv(U.uSunCol, P.sunCol);

        if (o.land) gl.uniform1fv(U.uCrest, o.land.crest);
        if (o.car) {
          const b = o.car.box; gl.uniform4f(U.uCarBox, b[0], b[1], b[2], b[3]);
          const a = o.car.anchor || [(b[0] + b[2]) / 2, b[3]], T = p => carAt(p, a, N), h = T(o.car.head), l = T(o.car.tail);
          gl.uniform4f(U.uCarA, a[0], a[1], N.tilt * Math.PI / 180, N.size); gl.uniform3f(U.uCarM, N.cx, N.cy, N.turn ? -1 : 1);
          gl.uniform2f(U.uHeadP, h[0], h[1]); gl.uniform2f(U.uTailP, l[0], l[1]);
          gl.uniform1f(U.uBehind, o.car.side ? 0 : 1);
          const f = T(o.car.front || o.car.head); gl.uniform2f(U.uFrontP, f[0], f[1]);
          const ex = T(o.car.exh || o.car.tail); gl.uniform2f(U.uExh, ex[0], ex[1]);
          const on = N.lamps < 0 ? Math.min(1, P.night * 3) : N.lamps, rad = Math.PI / 180;
          gl.uniform1f(U.uLamp, o.car.none ? 0 : Math.max(on, N.flash));
          const ang = (o.car.side ? 5 : -8) + N.tilt * (N.turn ? -1 : 1) + N.aim;
          gl.uniform1f(U.uBeamA, ang * rad); gl.uniform1f(U.uGroundA, (ang + (o.car.side ? 6 : 11)) * rad); gl.uniform1f(U.uDrop, (o.car.drop || 0.045) * N.size);
          gl.uniform3f(U.uHeadC, 1, 0.98 - 0.11 * N.warm, 1.06 - 0.52 * N.warm);
          [['uHeadK', Math.max(N.head, N.flash * 1.5)], ['uTailK', N.tail], ['uFogK', N.fog], ['uBeamL', N.beam], ['uGlow', N.glow], ['uBody', N.body], ['uRefl', N.refl], ['uLift', N.lift], ['uBlink', N.blink], ['uRev', N.rev]].forEach(k => gl.uniform1f(U[k[0]], k[1]));
        }
        // seeds: most are mid-distance; a few float right past the lens, out of focus
        for (let i = 0; i < 18; i++) {
          const h = SEEDS[i], depth = i < 4 ? 1.55 + 0.45 * h[0] : 0.45 + 0.7 * h[0], speed = 0.008 + 0.010 * depth;
          const bx = fr(h[1] + t * speed / 1.3) * 1.3 - 0.15;
          const by = 0.28 + 0.66 * fr(h[1] * 7.3 + h[0]) + 0.025 * Math.sin(t * (0.35 + 0.3 * h[0]) + i) + 0.006 * Math.sin(t * 1.9 + i * 3);
          seeds[i * 4] = bx - cam[0] * par * depth; seeds[i * 4 + 1] = by - cam[1] * par * depth;
          seeds[i * 4 + 2] = i < 4 ? 0.022 + 0.018 * h[1] : 0.0050 + 0.0042 * depth;
          seeds[i * 4 + 3] = t * (0.3 + h[0]) + i;
        }
        gl.uniform4fv(U.uSeeds, seeds);
        // fireflies: a cluster round the picnic, the rest over the hill; they lean toward the pointer
        if (P.night > 0) {
          mouse = k.mouse || mouse;
          const zoom = 1.04 + 0.07 * push, mp = [0.40 + (mouse[0] - 0.40) / zoom, 0.62 + (mouse[1] - 0.62) / zoom];
          for (let i = 0; i < 30; i++) {
            const h = FLIES[i], near = i < 9 && !o.car, rad = near ? 0.015 : 0.045;
            const LX = near && o.land ? 0.135 : 0, LY = near && o.land ? 0.078 : 0; let x = LX + (near ? 0.205 + (h[0] - 0.5) * 0.09 : 0.02 + h[0] * 0.96), y = LY + (near ? 0.655 + (h[1] - 0.5) * 0.06 : 0.60 + h[1] * 0.38);
            x += Math.sin(t * 0.31 + i * 1.7) * rad; y += Math.sin(t * 0.47 + i * 2.3) * 0.6 * rad;
            const dx = mp[0] - x, dy = mp[1] - y, d2 = dx * dx * ASP * ASP + dy * dy, pull = mouse[2] * 0.6 * Math.exp(-d2 / 0.04);
            flies[i * 3] = x + dx * pull - cam[0] * par * 0.9; flies[i * 3 + 1] = y + dy * pull - cam[1] * par * 0.9;
            flies[i * 3 + 2] = Math.pow(0.5 + 0.5 * Math.sin(t * (1.1 + h[0]) + i * 4), 3);
          }
          gl.uniform3fv(U.uFlies, flies);
        }
      }
    });
    return ctl;
  }

  // a point on the car, after it has been moved, sized, tilted or turned
  function carAt(p, a, N) {
    const A = 16 / 9, r = N.tilt * Math.PI / 180, x = (p[0] - a[0]) * A * (N.turn ? -1 : 1) * N.size, y = (p[1] - a[1]) * N.size;
    return [a[0] + N.cx + (x * Math.cos(r) - y * Math.sin(r)) / A, a[1] + N.cy + x * Math.sin(r) + y * Math.cos(r)];
  }
  // The painting's own light (no relight).
  const DAY = {
    relight: 0, skyTop: [0.17, 0.69, 0.69], skyBot: [0.30, 0.78, 0.75],
    cLit: [0.90, 0.95, 0.84], cShade: [0.52, 0.78, 0.76], cRim: [0, 0, 0],
    hi: [1, 1, 1], lo: [1, 1, 1], expo: 1, sat: 1, night: 0, mist: 0,
    sun: [0.10, 0.05, 0.0, 0.0], sunCol: [1, 1, 1]
  };

  window.Painting = { mount, DAY, carAt };
})();
