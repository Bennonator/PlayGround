/* =========================================================================
   ASCHENFRONT — static world art
   ========================================================================= */
'use strict';

function rr(c, x, y, w, h, r) {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function buildBackground() {
  bgCanvas.width = WORLD.w;
  bgCanvas.height = WORLD.h;
  const c = bgCtx;
  const R = mulberry32(4471);
  c.clearRect(0, 0, WORLD.w, WORLD.h);

  // ash and broken earth
  c.fillStyle = '#20251f';
  c.fillRect(0, 0, WORLD.w, WORLD.h);
  for (let i = 0; i < 760; i++) {
    const x = R() * WORLD.w, y = R() * WORLD.h, rad = 10 + R() * 110;
    c.fillStyle = ['rgba(54,58,47,.17)', 'rgba(15,18,16,.18)', 'rgba(72,63,47,.10)', 'rgba(45,52,44,.16)'][(R() * 4) | 0];
    c.beginPath(); c.ellipse(x, y, rad, rad * (.35 + R() * .8), R() * TAU, 0, TAU); c.fill();
  }
  // fine grain
  for (let i = 0; i < 7000; i++) {
    const x = R() * WORLD.w, y = R() * WORLD.h;
    c.fillStyle = R() > .55 ? 'rgba(175,169,140,.06)' : 'rgba(0,0,0,.12)';
    c.fillRect(x, y, 1 + R() * 2, 1 + R() * 2);
  }

  // broad park / soil lots
  const lots = [
    [1335, 720, 250, 130], [1740, 390, 390, 90], [430, 380, 210, 110],
    [1040, 1630, 300, 80], [2320, 1370, 160, 130], [2140, 320, 190, 110]
  ];
  for (const [x, y, w, h] of lots) {
    c.fillStyle = 'rgba(56,61,47,.42)';
    c.fillRect(x, y, w, h);
    for (let i = 0; i < 90; i++) {
      c.fillStyle = R() > .5 ? 'rgba(94,101,72,.16)' : 'rgba(22,26,20,.2)';
      c.fillRect(x + R() * w, y + R() * h, 2 + R() * 4, 2 + R() * 3);
    }
  }

  drawRoadNetwork(c, R);

  // building pads first, so roads read as cut through the blocks
  for (const b of BUILDINGS) {
    c.fillStyle = '#30362f';
    c.fillRect(b.x - 15, b.y - 15, b.w + 30, b.h + 30);
    c.fillStyle = 'rgba(83,90,78,.22)';
    c.fillRect(b.x - 15, b.y - 15, b.w + 30, 4);
    c.fillStyle = 'rgba(0,0,0,.14)';
    c.fillRect(b.x - 15, b.y + b.h + 11, b.w + 30, 4);
    // pavement cracks
    c.strokeStyle = 'rgba(16,19,17,.35)'; c.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const sx = b.x - 13 + R() * (b.w + 26), sy = b.y - 12 + R() * (b.h + 24);
      c.beginPath(); c.moveTo(sx, sy);
      for (let k = 0; k < 3; k++) c.lineTo(sx + R() * 30 - 15, sy + R() * 24 - 12);
      c.stroke();
    }
  }

  // building shadows + structures
  for (const b of BUILDINGS) {
    c.fillStyle = 'rgba(0,0,0,.38)';
    c.fillRect(b.x + 12, b.y + 16, b.w, b.h);
  }
  for (const b of BUILDINGS) drawBuilding(c, b, R);

  // rubble fields around facades
  for (const b of BUILDINGS) {
    for (let i = 0; i < 26; i++) {
      const side = (R() * 4) | 0;
      let x, y;
      if (side === 0) { x = b.x + R() * b.w; y = b.y - 20 - R() * 18; }
      else if (side === 1) { x = b.x + b.w + 12 + R() * 22; y = b.y + R() * b.h; }
      else if (side === 2) { x = b.x + R() * b.w; y = b.y + b.h + 14 + R() * 20; }
      else { x = b.x - 20 - R() * 18; y = b.y + R() * b.h; }
      c.fillStyle = R() > .3 ? '#474a40' : '#5b5543';
      c.fillRect(x, y, 3 + R() * 9, 2 + R() * 5);
    }
  }

  // city clutter: wrecks, dead trees, poles, craters
  const props = [
    [590, 340, 'tree', 1.1], [1280, 520, 'tree', .9], [1710, 790, 'tree', 1.2], [2080, 970, 'tree', .8],
    [2400, 1100, 'tree', 1], [1050, 1110, 'tree', .85], [530, 1100, 'tree', .75], [1860, 1480, 'tree', 1.1],
    [760, 1490, 'tree', .8], [2820, 1050, 'tree', 1], [1450, 1550, 'tree', .9], [2540, 980, 'tree', .7],
    [480, 870, 'pole', 1], [990, 870, 'pole', 1], [1850, 870, 'pole', 1], [2440, 870, 'pole', .8],
    [1300, 600, 'pole', .8], [1300, 1380, 'pole', .8], [2180, 430, 'pole', .9], [720, 1600, 'pole', .8]
  ];
  for (const [x, y, kind, s] of props) {
    if (kind === 'tree') drawDeadTree(c, x, y, s, R);
    else drawPole(c, x, y, s);
  }
  for (const [x, y, r] of [[980, 1260, 44], [2035, 860, 38], [1230, 1510, 31], [2610, 930, 46], [610, 1440, 28], [1810, 480, 33], [2250, 1420, 35]]) {
    drawCrater(c, x, y, r, R);
  }

  // stray ash drift and scorch
  for (let i = 0; i < 120; i++) {
    c.fillStyle = `rgba(8,10,9,${.05 + R() * .12})`;
    c.beginPath(); c.ellipse(R() * WORLD.w, R() * WORLD.h, 12 + R() * 45, 4 + R() * 16, R() * TAU, 0, TAU); c.fill();
  }
}

function drawRoadNetwork(c, R) {
  // road shoulders
  for (const r of ROADS) {
    c.fillStyle = '#353a33';
    c.fillRect(r.x - 11, r.y - 11, r.w + 22, r.h + 22);
  }
  for (const r of ROADS) {
    const horizontal = r.w > r.h;
    const g = horizontal
      ? c.createLinearGradient(0, r.y, 0, r.y + r.h)
      : c.createLinearGradient(r.x, 0, r.x + r.w, 0);
    g.addColorStop(0, '#202521'); g.addColorStop(.44, '#282d28'); g.addColorStop(1, '#1b201d');
    c.fillStyle = g;
    c.fillRect(r.x, r.y, r.w, r.h);
    // edge wear
    c.fillStyle = 'rgba(115,112,91,.12)';
    if (horizontal) { c.fillRect(r.x, r.y, r.w, 2); c.fillRect(r.x, r.y + r.h - 2, r.w, 2); }
    else { c.fillRect(r.x, r.y, 2, r.h); c.fillRect(r.x + r.w - 2, r.y, 2, r.h); }
  }

  // lane markings
  c.save();
  for (const r of ROADS) {
    const horizontal = r.w > r.h;
    const main = r.main;
    c.strokeStyle = main ? 'rgba(193,181,133,.24)' : 'rgba(168,164,132,.13)';
    c.lineWidth = main ? 2.4 : 1.6;
    c.setLineDash(main ? [38, 30] : [24, 26]);
    c.lineDashOffset = (r.x * .7 + r.y * .3) % 100;
    if (horizontal) {
      c.beginPath(); c.moveTo(r.x, r.y + r.h / 2); c.lineTo(r.x + r.w, r.y + r.h / 2); c.stroke();
      if (main) {
        c.beginPath(); c.moveTo(r.x, r.y + 15); c.lineTo(r.x + r.w, r.y + 15); c.stroke();
        c.beginPath(); c.moveTo(r.x, r.y + r.h - 15); c.lineTo(r.x + r.w, r.y + r.h - 15); c.stroke();
      }
    } else {
      c.beginPath(); c.moveTo(r.x + r.w / 2, r.y); c.lineTo(r.x + r.w / 2, r.y + r.h); c.stroke();
      if (main) {
        c.beginPath(); c.moveTo(r.x + 15, r.y); c.lineTo(r.x + 15, r.y + r.h); c.stroke();
        c.beginPath(); c.moveTo(r.x + r.w - 15, r.y); c.lineTo(r.x + r.w - 15, r.y + r.h); c.stroke();
      }
    }
  }
  c.restore();

  // crosswalks at the big junction
  const cross = [[1370, 900, 900], [1370, 1075, 900]];
  c.fillStyle = 'rgba(208,203,177,.18)';
  for (let i = 0; i < 8; i++) {
    c.fillRect(1405 + i * 16, 902, 8, 54);
    c.fillRect(1405 + i * 16, 1024, 8, 49);
    c.fillRect(1220 + i * 16, 940, 8, 52);
    c.fillRect(1220 + i * 16, 1000, 8, 36);
  }
  // zebra at left road
  for (let i = 0; i < 5; i++) c.fillRect(658 + i * 15, 922, 7, 132);

  // asphalt patches, cracks, oil
  for (const r of ROADS) {
    for (let i = 0; i < 24; i++) {
      const x = r.x + R() * r.w, y = r.y + R() * r.h;
      c.fillStyle = R() > .5 ? 'rgba(8,11,10,.23)' : 'rgba(91,92,79,.08)';
      c.beginPath(); c.ellipse(x, y, 7 + R() * 28, 3 + R() * 10, R() * TAU, 0, TAU); c.fill();
    }
    c.strokeStyle = 'rgba(6,8,7,.44)'; c.lineWidth = 1;
    for (let i = 0; i < 10; i++) {
      let x = r.x + R() * r.w, y = r.y + R() * r.h;
      c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += R() * 34 - 17; y += R() * 26 - 13; c.lineTo(x, y); }
      c.stroke();
    }
  }
  // tire skids
  c.strokeStyle = 'rgba(8,9,8,.32)'; c.lineWidth = 3;
  for (const [x, y, a] of [[1110, 1015, .3], [1780, 990, -.18], [2240, 840, .5], [420, 1010, -.1]]) {
    c.save(); c.translate(x, y); c.rotate(a);
    c.beginPath(); c.moveTo(-60, 0); c.bezierCurveTo(-30, -12, 20, 9, 69, -1); c.stroke();
    c.beginPath(); c.moveTo(-60, 10); c.bezierCurveTo(-20, -2, 24, 20, 69, 8); c.stroke();
    c.restore();
  }
}

function drawBuilding(c, b, R) {
  const { x, y, w, h, type } = b;
  // foundation shadow inside
  c.fillStyle = '#242924';
  c.fillRect(x, y, w, h);
  c.strokeStyle = '#181c18'; c.lineWidth = 3; c.strokeRect(x + 1, y + 1, w - 2, h - 2);

  // floor
  c.fillStyle = type === 'ruin' ? '#2d312b' : '#2a302b';
  c.fillRect(x + 6, y + 6, w - 12, h - 12);

  if (type === 'ruin') drawRuinInterior(c, x, y, w, h, R);
  if (type === 'warehouse') drawWarehouseRoof(c, x, y, w, h, R);
  if (type === 'block') drawBlockRoof(c, x, y, w, h, R);

  // perimeter walls with broken sections
  const gaps = type === 'ruin' ? 3 : 1;
  const segments = [];
  const gapAt = [];
  for (let i = 0; i < gaps; i++) gapAt.push(R());
  const addWall = (x1, y1, x2, y2) => segments.push([x1, y1, x2, y2]);
  // top / bottom / left / right, split into catches around gaps
  const gapSpots = [
    { edge: 0, p: R() }, { edge: 2, p: R() }, { edge: 1, p: R() }, { edge: 3, p: R() }
  ];
  const broken = type === 'ruin' ? gapSpots : gapSpots.slice(0, 1);
  for (const g of broken) {
    const size = g.edge < 2 ? 24 + R() * 32 : 22 + R() * 28;
    if (g.edge === 0 || g.edge === 2) {
      const yy = g.edge === 0 ? y : y + h;
      const gx = x + 10 + g.p * (w - 44);
      addWall(x + 6, yy, gx, yy);
      addWall(gx + size, yy, x + w - 6, yy);
    } else {
      const xx = g.edge === 1 ? x : x + w;
      const gy = y + 10 + g.p * (h - 44);
      addWall(xx, y + 6, xx, gy);
      addWall(xx, gy + size, xx, y + h - 6);
    }
  }
  if (type !== 'ruin') {
    addWall(x + 6, y, x + w - 6, y);
    addWall(x + 6, y + h, x + w - 6, y + h);
    addWall(x, y + 6, x, y + h - 6);
    addWall(x + w, y + 6, x + w, y + h - 6);
  } else {
    // fill unbroken walls where gaps not applied
    const edges = [0, 1, 2, 3].filter(e => !broken.some(bg => bg.edge === e));
    for (const e of edges) {
      if (e === 0) addWall(x + 6, y, x + w - 6, y);
      if (e === 2) addWall(x + 6, y + h, x + w - 6, y + h);
      if (e === 1) addWall(x, y + 6, x, y + h - 6);
      if (e === 3) addWall(x + w, y + 6, x + w, y + h - 6);
    }
  }
  for (const [x1, y1, x2, y2] of segments) {
    c.strokeStyle = '#111512'; c.lineWidth = 14; c.lineCap = 'butt';
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.strokeStyle = '#4b5148'; c.lineWidth = 10;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    c.strokeStyle = 'rgba(127,131,111,.3)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  }
  // wall stumps at gaps
  for (const g of broken) {
    let px, py;
    if (g.edge === 0) { px = x + 10 + g.p * (w - 44); py = y; }
    if (g.edge === 2) { px = x + 10 + g.p * (w - 44); py = y + h; }
    if (g.edge === 1) { px = x; py = y + 10 + g.p * (h - 44); }
    if (g.edge === 3) { px = x + w; py = y + 10 + g.p * (h - 44); }
    c.fillStyle = '#232823';
    c.fillRect(px - 3, py - 8, 6, 16);
  }

  // rubble just inside broken walls
  for (let i = 0; i < (type === 'ruin' ? 45 : 15); i++) {
    const xx = x + 12 + R() * (w - 24), yy = y + 12 + R() * (h - 24);
    const edgeDist = Math.min(xx - x, x + w - xx, yy - y, y + h - yy);
    if (type !== 'ruin' && edgeDist > 12) continue;
    c.fillStyle = ['#3d4138', '#4b4c3e', '#565242', '#2b2f29'][(R() * 4) | 0];
    c.fillRect(xx, yy, 2 + R() * 7, 2 + R() * 5);
  }
}

function drawRuinInterior(c, x, y, w, h, R) {
  // exposed slab and collapsed floor
  c.fillStyle = '#30342d';
  c.fillRect(x + 9, y + 9, w - 18, h - 18);
  // remaining roof chunk
  const rw = w * (.22 + R() * .3), rh = h * (.22 + R() * .3);
  const rx = x + (R() > .5 ? 8 : w - rw - 8), ry = y + (R() > .5 ? 8 : h - rh - 8);
  c.fillStyle = '#40453d'; c.fillRect(rx, ry, rw, rh);
  c.fillStyle = 'rgba(150,153,132,.12)'; c.fillRect(rx, ry, rw, 3);
  c.strokeStyle = 'rgba(17,20,17,.5)'; c.lineWidth = 1;
  for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(rx + R() * rw, ry); c.lineTo(rx + R() * rw, ry + rh); c.stroke(); }
  // blown hole
  c.fillStyle = '#181d19';
  c.beginPath();
  const cx = x + w * .55, cy = y + h * .55, rr0 = Math.min(w, h) * (.16 + R() * .1);
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * TAU, rd = rr0 * (.62 + R() * .55);
    const px = cx + Math.cos(a) * rd, py = cy + Math.sin(a) * rd;
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.closePath(); c.fill();
  // rebar
  c.strokeStyle = 'rgba(79,70,55,.85)'; c.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    const px = x + 20 + R() * (w - 40), py = y + 20 + R() * (h - 40);
    c.beginPath(); c.moveTo(px, py); c.lineTo(px + R() * 18 - 9, py + R() * 18 - 9); c.stroke();
  }
  // scattered interior debris
  for (let i = 0; i < 30; i++) {
    c.fillStyle = R() > .5 ? '#4e5044' : '#5f5745';
    c.fillRect(x + 14 + R() * (w - 28), y + 14 + R() * (h - 28), 2 + R() * 6, 2 + R() * 4);
  }
}

function drawBlockRoof(c, x, y, w, h, R) {
  c.fillStyle = '#3b413a';
  c.fillRect(x + 8, y + 8, w - 16, h - 16);
  c.fillStyle = 'rgba(117,126,109,.13)';
  c.fillRect(x + 8, y + 8, w - 16, 4);
  // roof panels
  c.strokeStyle = 'rgba(25,29,25,.4)'; c.lineWidth = 1;
  for (let xx = x + 25; xx < x + w - 8; xx += 24) {
    c.beginPath(); c.moveTo(xx, y + 8); c.lineTo(xx, y + h - 8); c.stroke();
  }
  // roof hole
  const cx = x + w * .66, cy = y + h * .62, rad = Math.min(w, h) * .16;
  c.fillStyle = '#1b201b';
  c.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU, rd = rad * (.7 + R() * .5);
    const px = cx + Math.cos(a) * rd, py = cy + Math.sin(a) * rd;
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.closePath(); c.fill();
  c.strokeStyle = '#55584a'; c.lineWidth = 2; c.stroke();
  // AC / vents / hatch
  const units = 2 + (R() * 3 | 0);
  for (let i = 0; i < units; i++) {
    const ux = x + 18 + R() * (w - 60), uy = y + 18 + R() * (h - 55);
    c.fillStyle = '#262b26'; c.fillRect(ux + 3, uy + 4, 24, 17);
    c.fillStyle = '#62675b'; c.fillRect(ux, uy, 24, 17);
    c.fillStyle = '#353a33'; c.fillRect(ux + 3, uy + 3, 18, 11);
    c.strokeStyle = '#74786a'; c.lineWidth = 1;
    for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(ux + 5, uy + 5 + k * 3); c.lineTo(ux + 19, uy + 5 + k * 3); c.stroke(); }
  }
  // skylight
  c.fillStyle = 'rgba(22,31,33,.55)'; c.fillRect(x + 24, y + 26, 36, 22);
  c.strokeStyle = 'rgba(100,120,113,.25)'; c.strokeRect(x + 24, y + 26, 36, 22);
  // cracks
  c.strokeStyle = 'rgba(14,17,14,.4)'; c.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    let px = x + 12 + R() * (w - 24), py = y + 12 + R() * (h - 24);
    c.beginPath(); c.moveTo(px, py);
    for (let k = 0; k < 3; k++) { px += R() * 25 - 12; py += R() * 20 - 10; c.lineTo(px, py); }
    c.stroke();
  }
}

function drawWarehouseRoof(c, x, y, w, h, R) {
  c.fillStyle = '#363f3b';
  c.fillRect(x + 8, y + 8, w - 16, h - 16);
  // corrugated ribs
  c.strokeStyle = 'rgba(14,20,18,.35)'; c.lineWidth = 1;
  for (let yy = y + 20; yy < y + h - 8; yy += 13) {
    c.beginPath(); c.moveTo(x + 8, yy); c.lineTo(x + w - 8, yy); c.stroke();
  }
  c.fillStyle = 'rgba(119,134,124,.13)';
  c.fillRect(x + 8, y + 8, w - 16, 5);
  // big roof vent
  c.fillStyle = '#252b27'; c.fillRect(x + w * .55, y + h * .22, 38, 26);
  c.fillStyle = '#555b50'; c.fillRect(x + w * .55, y + h * .22, 38, 4);
  for (let i = 0; i < 4; i++) { c.fillStyle = '#1d231f'; c.fillRect(x + w * .55 + 4 + i * 8, y + h * .22 + 8, 4, 13); }
  // skylight rows
  c.fillStyle = 'rgba(38,56,57,.38)';
  for (let i = 0; i < 3; i++) c.fillRect(x + 22 + i * 23, y + 21, 14, 24);
  c.strokeStyle = 'rgba(149,161,140,.14)'; c.strokeRect(x + 22, y + 21, 60, 24);
  // blown section
  const cx = x + w * .35, cy = y + h * .68;
  c.fillStyle = '#181d1a';
  c.beginPath(); c.ellipse(cx, cy, w * .17, h * .13, .2, 0, TAU); c.fill();
  c.strokeStyle = '#5b5b4b'; c.lineWidth = 1.5; c.stroke();
  c.strokeStyle = 'rgba(90,80,60,.6)';
  for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + R() * 50 - 25, cy + R() * 34 - 17); c.stroke(); }
}

function drawDeadTree(c, x, y, s, R) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.strokeStyle = 'rgba(49,44,35,.9)'; c.lineCap = 'round';
  c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(-2, -27); c.stroke();
  c.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const sy = -12 - i * 2.4, dx = (i % 2 ? 1 : -1) * (7 + R() * 10);
    c.beginPath(); c.moveTo(-2, sy); c.lineTo(dx, sy - 9 - R() * 8); c.stroke();
    if (i % 2) { c.beginPath(); c.moveTo(dx * .6, sy - 5); c.lineTo(dx * .9, sy - 14); c.stroke(); }
  }
  c.fillStyle = 'rgba(23,27,20,.55)';
  c.beginPath(); c.ellipse(1, 2, 15, 5, -.15, 0, TAU); c.fill();
  c.restore();
}

function drawPole(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(4, 2, 3, 25);
  c.fillStyle = '#4a4b40'; c.fillRect(0, 0, 3, 25);
  c.fillStyle = '#5b5b4a'; c.fillRect(-7, 1, 17, 2);
  c.strokeStyle = 'rgba(26,28,23,.55)'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(-7, 2); c.bezierCurveTo(-20, 12, -30, 12, -55, 1); c.stroke();
  c.restore();
}

function drawCrater(c, x, y, r, R) {
  c.fillStyle = 'rgba(39,36,29,.65)';
  c.beginPath(); c.ellipse(x, y, r, r * .72, R() * TAU, 0, TAU); c.fill();
  c.fillStyle = 'rgba(13,15,13,.55)';
  c.beginPath(); c.ellipse(x, y, r * .62, r * .45, R() * TAU, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(78,71,53,.3)'; c.lineWidth = 2;
  c.beginPath(); c.ellipse(x, y, r * .86, r * .6, 0, 0, TAU); c.stroke();
  for (let i = 0; i < 18; i++) {
    const a = R() * TAU, d = r * (.7 + R() * .8);
    c.fillStyle = R() > .5 ? '#575240' : '#34362d';
    c.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 2 + R() * 6, 2 + R() * 4);
  }
}
