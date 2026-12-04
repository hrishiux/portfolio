/* F10 · puts one of the traced cars (cars.js) into the scene. Load after
   scene-v2.js, then call F10_SCENE.placeTraced(name). A car's own coordinates
   are its reference photo's pixels; this maps them onto the hill. */
(function () {
  'use strict';
  const S = window.F10_SCENE, ASP = S.ASP;
  const PLACES = {
    // the same view, standing where the picnic was in F9's painting
    rsPainting: { car: 'rsRear', box: [-14, 198, 436, 410], anchor: [236, 391], x: 0.1960, y: 0.7220, sx: 0.186 / 412, rot: 0.085, flip: false,
              lamps: { head: [416, 300], fog: [416, 326], tail: [134, 286] } },
    syP: { car: 'sySide', box: [-34, 34, 874, 352], anchor: [430, 321], x: 0.1960, y: 0.7180, sx: 0.180 / 840, rot: 0.085, flip: false,
              lamps: { head: [806, 192], fog: [834, 260], tail: [22, 166] } },
    rsSideP: { car: 'rsSide', box: [64, 222, 918, 540], anchor: [467, 521], x: 0.1960, y: 0.7180, sx: 0.196 / 811, rot: 0.085, flip: true,
              lamps: { head: [120, 388], fog: [100, 440], tail: [870, 350] } },
    // from behind: the near rear tyre stands a little in front of the crest, nose dipping with the slope
    rsRear: { box: [-14, 198, 436, 410], anchor: [236, 391], x: 0.3405, y: 0.7370, sx: 0.196 / 412, rot: 0.045, flip: false,
              lamps: { head: [416, 300], fog: [416, 326], tail: [134, 286] } },
    // side on: nose to the right here, so to the left as shown; standing just below the crest line
    rsSide: { box: [64, 222, 918, 540], anchor: [467, 521], x: 0.333, y: null, drop: 0.0150, sx: 0.204 / 811, rot: null, flip: true,
              lamps: { head: [120, 388], fog: [100, 440], tail: [870, 350] } }
  };
  S.placeTraced = function (name) {
    const P = PLACES[name], c = S.car;
    const f = P.flip ? -1 : 1;
    let { x, y, rot } = P;
    if (y === null) {                                   // stand on the crest under both wheels
      const wb = 498 * P.sx / 2, yl = S.tbl(x - wb, S.crest), yr = S.tbl(x + wb, S.crest);
      y = (yl + yr) / 2 + P.drop; rot = Math.atan2(yr - yl, 2 * wb * ASP);
    }
    const ca = Math.cos(rot), sa = Math.sin(rot);
    S.traced = { name, x, y, rot, sx: P.sx, flip: P.flip, anchor: P.anchor };
    S.carPt = function (px, py) {
      const k = P.sx * ASP, dx = (px - P.anchor[0]) * k * f, dy = (py - P.anchor[1]) * k;
      return [x + (dx * ca - dy * sa) / ASP, y + dx * sa + dy * ca];
    };
    const b = P.box, pts = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].map(p => S.carPt(p[0], p[1]));
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    c.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    c.tuft = c.box;
    S.lamps = P.lamps;
  };
})();
