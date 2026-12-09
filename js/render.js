/* =========================================================================
   ASCHENFRONT — dynamic world rendering, fog, effects, minimap
   ========================================================================= */
'use strict';

const worldToScreen = (x, y) => ({ x: (x - game.cam.x) * game.cam.zoom + W / 2, y: (y - game.cam.y) * game.cam.zoom + H / 2 });
const screenToWorld = (x, y) => ({ x: (x - W / 2) / game.cam.zoom + game.cam.x, y: (y - H / 2) / game.cam.zoom + game.cam.y });
const cSave = () => ctx.save();
const cRestore = () => ctx.restore();

function drawCover(cv) {
  const cx = cv.x + cv.w / 2, cy = cv.y + cv.h / 2;
  const horizontal = cv.w >= cv.h;
  const len = horizontal ? cv.w : cv.h;
  const thick = horizontal ? cv.h : cv.w;
  if (cv.destroyed) {
    // charred debris pile
    cSave();
    ctx.translate(cx, cy);
    if (!horizontal) ctx.rotate(Math.PI / 2);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.ellipse(3, 4, len * .48, thick * .9, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = ['#3b3b31', '#4a4536', '#252a24', '#57503e'][i % 4];
      const px = -len / 2 + (i / 11) * len + cv.seed * (i % 3);
      const py = (i % 2 ? 1 : -1) * (1 + (i * 7) % 8);
      ctx.fillRect(px - 5, py - 2, 9 + (i % 4) * 3, 4 + (i % 3) * 2);
    }
    ctx.strokeStyle = 'rgba(14,16,13,.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-len * .4, 0); ctx.lineTo(len * .35, 2); ctx.stroke();
    cRestore();
    return;
  }
  const hurt = 1 - cv.hp / cv.maxHp;
  cSave();
  ctx.translate(cx, cy);
  if (!horizontal) ctx.rotate(Math.PI / 2);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(4, 7, len * .51, thick * .78, 0, 0, TAU); ctx.fill();

  if (cv.type === 'sandbag') {
    const n = Math.max(3, Math.round(len / 20));
    for (let i = 0; i < n; i++) {
      const bx = -len / 2 + (i + .5) * (len / n);
      const tone = ['#8d7d5d', '#807152', '#9a8863', '#74674c'][i % 4];
      ctx.fillStyle = tone;
      rr(ctx, bx - len / n / 2 + 1, -thick / 2 + 1, len / n - 2, thick - 2, thick * .42); ctx.fill();
      ctx.strokeStyle = 'rgba(52,46,35,.5)'; ctx.lineWidth = .8; ctx.stroke();
      ctx.strokeStyle = 'rgba(32,30,22,.6)';
      ctx.beginPath(); ctx.moveTo(bx - 3, -thick / 2 + 3); ctx.lineTo(bx - 2, thick / 2 - 3); ctx.stroke();
      ctx.fillStyle = 'rgba(196,178,136,.14)';
      ctx.fillRect(bx - len / n / 2 + 4, -thick / 2 + 3, len / n - 9, 2);
    }
    if (hurt > .4) {
      ctx.strokeStyle = 'rgba(30,26,19,.7)'; ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-len * .3 + i * 17, -thick * .35); ctx.lineTo(-len * .25 + i * 17, thick * .4); ctx.stroke(); }
    }
  } else if (cv.type === 'barrier') {
    ctx.fillStyle = '#72786c';
    ctx.beginPath();
    ctx.moveTo(-len / 2, -thick / 2 + 3);
    ctx.lineTo(-len / 2 + 5, thick / 2);
    ctx.lineTo(len / 2 - 5, thick / 2);
    ctx.lineTo(len / 2, -thick / 2 + 3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(173,177,158,.18)'; ctx.fillRect(-len / 2 + 7, -thick / 2 + 5, len - 14, 3);
    ctx.fillStyle = '#4e554b'; ctx.fillRect(-len / 2 + 8, thick / 2 - 3, len - 16, 3);
    for (let i = 0; i < 3; i++) {
      const bx = -len * .3 + i * len * .3;
      ctx.fillStyle = 'rgba(224,193,114,.45)';
      ctx.beginPath(); ctx.moveTo(bx, -thick * .1); ctx.lineTo(bx + 8, -thick * .1); ctx.lineTo(bx + 3, thick * .1); ctx.lineTo(bx - 4, thick * .1); ctx.fill();
    }
    if (hurt > .3) {
      ctx.strokeStyle = 'rgba(31,35,30,.7)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-len * .1, -thick / 2); ctx.lineTo(-len * .03, 0); ctx.lineTo(-len * .11, thick / 2); ctx.stroke();
    }
  } else if (cv.type === 'wreck') {
    // burnt car
    ctx.fillStyle = '#5c5144';
    rr(ctx, -len / 2, -thick / 2, len, thick, 5); ctx.fill();
    ctx.fillStyle = '#3e3a32';
    rr(ctx, -len / 2 + 13, -thick / 2 + 4, len * .42, thick - 8, 4); ctx.fill();
    ctx.fillStyle = '#242a28';
    rr(ctx, -len * .04, -thick / 2 + 5, len * .28, thick - 10, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(17,19,16,.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-len * .24, -thick / 2 + 1); ctx.lineTo(-len * .06, thick / 2 - 1); ctx.stroke();
    ctx.fillStyle = '#171a18';
    for (const wx of [-len * .3, len * .28]) { ctx.beginPath(); ctx.ellipse(wx, -thick / 2, 6, 4, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,124,50,.12)';
    ctx.beginPath(); ctx.ellipse(len * .1, 0, len * .11, thick * .4, 0, 0, TAU); ctx.fill();
  } else { // wall
    const n = 3;
    for (let i = 0; i < n; i++) {
      const bw = len / n - 2;
      const bh = thick * (.82 + (i % 2) * .18);
      ctx.fillStyle = ['#686b5c', '#5b5e50', '#737565'][i % 3];
      ctx.fillRect(-len / 2 + i * (len / n) + 1, -bh / 2, bw, bh);
      ctx.fillStyle = 'rgba(183,181,151,.18)'; ctx.fillRect(-len / 2 + i * (len / n) + 2, -bh / 2 + 1, bw - 2, 2);
      ctx.fillStyle = 'rgba(35,38,32,.32)'; ctx.fillRect(-len / 2 + i * (len / n) + 3, bh / 2 - 3, bw - 6, 2);
    }
    if (hurt > .15) {
      ctx.strokeStyle = 'rgba(30,33,28,.8)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-len * .2, -thick / 2); ctx.lineTo(-len * .14, 1); ctx.lineTo(-len * .3, thick / 2); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(82,72,55,.83)'; ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(len * .1 + i * 4, -thick / 2); ctx.lineTo(len * .14 + i * 4, -thick / 2 - 7); ctx.stroke(); }
  }
  // damage state overlay
  if (hurt > .68) {
    ctx.fillStyle = 'rgba(18,18,14,.38)';
    rr(ctx, -len / 2, -thick / 2, len, thick, 5); ctx.fill();
  }
  cRestore();
}

function drawSector(s) {
  if (s.owner === 'player') var col = FRIENDLY;
  else if (s.owner === 'enemy') var col = ENEMY;
  else var col = '#c9c3a8';
  const contested = s.contested;
  ctx.save();
  ctx.translate(s.x, s.y);
  const pulse = 1 + Math.sin(game.time * 2.4 + s.id.charCodeAt(0)) * .015;
  ctx.scale(pulse, pulse);
  // ground wash
  const g = ctx.createRadialGradient(0, 0, 10, 0, 0, s.radius);
  g.addColorStop(0, hexA(col, contested ? .14 : .08));
  g.addColorStop(.72, hexA(col, .025));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, s.radius, 0, TAU); ctx.fill();
  // dashed perimeter
  ctx.setLineDash([13, 11]);
  ctx.lineDashOffset = -game.time * 10;
  ctx.strokeStyle = hexA(col, .42); ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, s.radius, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  // progress arc
  if (Math.abs(s.progress) > .2 && s.owner !== 'player') {
    ctx.strokeStyle = s.progress > 0 ? FRIENDLY : ENEMY; ctx.lineWidth = 4; ctx.globalAlpha = .7;
    const start = -Math.PI / 2, end = start + (Math.abs(s.progress) / 100) * TAU;
    ctx.beginPath(); ctx.arc(0, 0, s.radius - 8, start, end); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // painted letter
  ctx.save();
  ctx.rotate(-.09);
  ctx.font = '700 150px "Barlow Condensed", Arial';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = hexA(col, .13);
  ctx.fillText(s.id, 0, 5);
  ctx.strokeStyle = hexA(col, .1); ctx.lineWidth = 2; ctx.strokeText(s.id, 0, 5);
  ctx.restore();
  // outer ticks
  ctx.strokeStyle = hexA(col, .24); ctx.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (s.radius + 8), Math.sin(a) * (s.radius + 8));
    ctx.lineTo(Math.cos(a) * (s.radius + 16), Math.sin(a) * (s.radius + 16));
    ctx.stroke();
  }
  // flag pole
  const fx = 0, fy = -s.radius * .44;
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(fx + 2, fy + 3, 3, 42);
  ctx.fillStyle = '#5e6358'; ctx.fillRect(fx, fy, 3, 42);
  const wave = Math.sin(game.time * 3.2 + s.x) * 3;
  ctx.fillStyle = hexA(col, .9);
  ctx.beginPath(); ctx.moveTo(fx + 3, fy + 1); ctx.lineTo(fx + 27, fy + 5 + wave); ctx.lineTo(fx + 3, fy + 15); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.2)';
  ctx.beginPath(); ctx.moveTo(fx + 3, fy + 8); ctx.lineTo(fx + 23, fy + 9 + wave * .7); ctx.lineTo(fx + 3, fy + 15); ctx.closePath(); ctx.fill();
  if (contested) {
    ctx.fillStyle = hexA(AMBER, .9);
    ctx.font = '700 10px "Barlow Condensed"'; ctx.textAlign = 'center';
    ctx.fillText('UMKÄMPFT', 0, -18);
  }
  ctx.restore();
}

function hexA(hex, a) {
  if (hex.startsWith('rgba')) return hex;
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function drawHQ(hq) {
  const { x, y, w, h, team } = hq;
  const cx = x + w / 2, cy = y + h / 2;
  const col = team === 'player' ? FRIENDLY : ENEMY;
  ctx.save();
  // foundation
  ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.fillRect(x + 11, y + 13, w, h);
  ctx.fillStyle = '#2f352f'; ctx.fillRect(x - 5, y - 5, w + 10, h + 10);
  ctx.fillStyle = '#3b423a'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#1b201b'; ctx.lineWidth = 3; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

  // command bunker / mobile HQ
  ctx.fillStyle = team === 'player' ? '#46595a' : '#5a413b';
  rr(ctx, x + 27, y + 38, w - 64, h - 64, 4); ctx.fill();
  ctx.fillStyle = 'rgba(190,205,192,.12)'; ctx.fillRect(x + 29, y + 40, w - 68, 4);
  ctx.fillStyle = '#20271f';
  ctx.fillRect(x + 38, y + 52, w - 86, 24);
  ctx.fillStyle = hexA(col, .16); ctx.fillRect(x + 42, y + 56, w - 94, 4);
  // door
  ctx.fillStyle = '#181d19'; ctx.fillRect(cx - 11, y + h - 33, 22, 21);
  ctx.fillStyle = hexA(col, .3); ctx.fillRect(cx - 8, y + h - 30, 16, 2);

  // sandbag ring
  const bagCol = team === 'player' ? '#7f755d' : '#816b58';
  for (let i = 0; i < 20; i++) {
    const a = i / 20 * TAU;
    const bx = cx + Math.cos(a) * (w * .59), by = cy + Math.sin(a) * (h * .68);
    if (i > 3 && i < 7) continue;
    ctx.fillStyle = bagCol;
    ctx.beginPath(); ctx.ellipse(bx, by, 10, 5, a + Math.PI / 2, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(36,32,24,.4)'; ctx.lineWidth = .7; ctx.stroke();
  }
  // antenna / radar
  ctx.strokeStyle = '#727d70'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + w - 34, y + 30); ctx.lineTo(x + w - 34, y - 22); ctx.stroke();
  ctx.fillStyle = hexA(col, .75);
  ctx.beginPath(); ctx.moveTo(x + w - 34, y - 22); ctx.lineTo(x + w - 19, y - 17); ctx.lineTo(x + w - 34, y - 12); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = hexA(col, .55); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(x + w - 34, y + 18, 16, -.6, 1.2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w - 34, y + 18, 24, -.4, 1.0); ctx.stroke();
  // radio dish
  ctx.save(); ctx.translate(x + 25, y + 20); ctx.rotate(-.45);
  ctx.fillStyle = '#5e665d'; ctx.beginPath(); ctx.ellipse(0, 0, 12, 7, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2a3029'; ctx.beginPath(); ctx.ellipse(0, 0, 8, 4.3, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#7b8376'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, 7); ctx.lineTo(0, 15); ctx.stroke();
  ctx.restore();

  // crates / tents
  ctx.fillStyle = '#4e4c3b';
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(x + w - 18, y + h - 55 + i * 14, 12, 10);
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.strokeRect(x + w - 18, y + h - 55 + i * 14, 12, 10);
  }
  // damage smoke
  const hurt = 1 - hq.hp / hq.maxHp;
  if (hurt > .22) {
    const p = 1 + Math.sin(game.time * 1.7 + x) * .2;
    ctx.fillStyle = `rgba(22,22,19,${.14 + hurt * .22})`;
    ctx.beginPath(); ctx.ellipse(cx + 16, cy - 30 - (game.time * 15 % 30), 21 * p + hurt * 15, 13 * p, .2, 0, TAU); ctx.fill();
    ctx.fillStyle = `rgba(88,48,30,${.1 + hurt * .15})`;
    ctx.beginPath(); ctx.ellipse(cx + 6, cy - 10, 12, 8, 0, 0, TAU); ctx.fill();
  }
  // health bar
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(cx - 38, y - 18, 76, 4);
  ctx.fillStyle = team === 'player' ? '#64cfe8' : '#e85445';
  ctx.fillRect(cx - 37, y - 17, 74 * (hq.hp / hq.maxHp), 2);
  ctx.fillStyle = hexA(col, .85); ctx.font = '700 8px "Barlow Condensed"'; ctx.textAlign = 'center';
  ctx.fillText(team === 'player' ? 'EIGENES HQ' : 'FEINDLICHES HQ', cx, y - 22);
  ctx.restore();
}

function drawAbilityRange() {
  const u = game.selected;
  if (!u || !u.alive || game.targetMode !== 'grenade') return;
  ctx.save();
  const col = AMBER;
  ctx.strokeStyle = hexA(col, .42); ctx.lineWidth = 2 / game.cam.zoom;
  ctx.setLineDash([12 / game.cam.zoom, 9 / game.cam.zoom]); ctx.lineDashOffset = -game.time * 20;
  ctx.beginPath(); ctx.arc(u.x, u.y, 420, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = hexA(col, .025);
  ctx.beginPath(); ctx.arc(u.x, u.y, 420, 0, TAU); ctx.fill();
  if (game.pointerWorld) {
    const p = game.pointerWorld;
    const d = dist(u.x, u.y, p.x, p.y);
    ctx.strokeStyle = hexA(d <= 420 ? col : ENEMY, d <= 420 ? .8 : .4); ctx.lineWidth = 1.5 / game.cam.zoom;
    ctx.beginPath(); ctx.arc(p.x, p.y, 17 / game.cam.zoom, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.x - 26 / game.cam.zoom, p.y); ctx.lineTo(p.x - 8 / game.cam.zoom, p.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.x + 8 / game.cam.zoom, p.y); ctx.lineTo(p.x + 26 / game.cam.zoom, p.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 26 / game.cam.zoom); ctx.lineTo(p.x, p.y - 8 / game.cam.zoom); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p.x, p.y + 8 / game.cam.zoom); ctx.lineTo(p.x, p.y + 26 / game.cam.zoom); ctx.stroke();
  }
  ctx.restore();
}

function drawParticles() {
  for (const e of game.effects) {
    if (e.type === 'tracer') {
      const a = clamp(e.life / e.maxLife, 0, 1);
      ctx.strokeStyle = hexA(e.color, a * .8); ctx.lineWidth = e.width || 1.2;
      ctx.beginPath(); ctx.moveTo(e.x1, e.y1); ctx.lineTo(e.x2, e.y2); ctx.stroke();
      if (a > .45) {
        ctx.strokeStyle = hexA('#ffe4ae', a * .45); ctx.lineWidth = .6;
        ctx.beginPath(); ctx.moveTo(e.x1, e.y1); ctx.lineTo(e.x2, e.y2); ctx.stroke();
      }
    } else if (e.type === 'explosion') {
      const t = 1 - e.life / e.maxLife;
      const fade = e.life / e.maxLife;
      const rad = e.radius * easeOut(t);
      const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, Math.max(1, rad));
      g.addColorStop(0, hexA('#fff4cb', fade * .95));
      g.addColorStop(.2, hexA('#ffc763', fade * .8));
      g.addColorStop(.5, hexA('#ff6a2e', fade * .48));
      g.addColorStop(.8, hexA('#49291e', fade * .2));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.x, e.y, rad, 0, TAU); ctx.fill();
      ctx.strokeStyle = hexA('#ffd99a', fade * .4); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x, e.y, rad * 1.08, 0, TAU); ctx.stroke();
    } else if (e.type === 'smoke') {
      const t = 1 - e.life / e.maxLife;
      const a = Math.sin(clamp(e.life / e.maxLife, 0, 1) * Math.PI) * .38;
      ctx.fillStyle = hexA(e.color || '#3a3b35', a);
      ctx.beginPath(); ctx.arc(e.x + Math.sin(t * 6 + e.seed) * 6, e.y - t * e.rise, e.size * (.5 + t), 0, TAU); ctx.fill();
    } else if (e.type === 'spark') {
      const a = e.life / e.maxLife;
      ctx.strokeStyle = hexA(e.color || '#ffd18a', a);
      ctx.lineWidth = Math.max(.5, 2 * a);
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x - e.vx * .018, e.y - e.vy * .018); ctx.stroke();
    } else if (e.type === 'dust') {
      const a = e.life / e.maxLife;
      ctx.fillStyle = hexA(e.color || '#8a806a', a * .16);
      ctx.beginPath(); ctx.arc(e.x, e.y, e.size * (1.2 - a * .4), 0, TAU); ctx.fill();
    } else if (e.type === 'grenade') {
      const z = e.z + Math.sin((1 - e.life / e.maxLife) * Math.PI) * 26;
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.beginPath(); ctx.ellipse(e.x, e.y + 4, 4, 2, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#434a3a'; ctx.beginPath(); ctx.arc(e.x, e.y - z, 4.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#8d9a71'; ctx.fillRect(e.x - 2, e.y - z - 6, 4, 3);
      ctx.strokeStyle = 'rgba(196,206,156,.4)'; ctx.lineWidth = .8;
      ctx.beginPath(); ctx.arc(e.x, e.y - z, 4, 0, TAU); ctx.stroke();
    } else if (e.type === 'marker') {
      const t = 1 - e.life / e.maxLife;
      const a = 1 - t;
      ctx.strokeStyle = hexA(e.color || FRIENDLY, a * .8); ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.arc(e.x, e.y, 8 + t * 24, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = hexA(e.color || FRIENDLY, a * .5);
      ctx.beginPath(); ctx.moveTo(e.x - 12, e.y); ctx.lineTo(e.x + 12, e.y); ctx.moveTo(e.x, e.y - 12); ctx.lineTo(e.x, e.y + 12); ctx.stroke();
    } else if (e.type === 'ring') {
      const t = 1 - e.life / e.maxLife;
      ctx.strokeStyle = hexA(e.color || '#ffcf87', (1 - t) * .65); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.radius * easeOut(t), 0, TAU); ctx.stroke();
    } else if (e.type === 'flare') {
      const t = 1 - e.life / e.maxLife;
      const a = e.life / e.maxLife;
      ctx.fillStyle = hexA(e.color || '#8fffc3', a * .9);
      ctx.beginPath(); ctx.arc(e.x, e.y - 18 - t * 55, 3, 0, TAU); ctx.fill();
      ctx.fillStyle = hexA(e.color || '#8fffc3', a * .1);
      ctx.beginPath(); ctx.arc(e.x, e.y - 18 - t * 55, 14 + Math.sin(t * 15) * 3, 0, TAU); ctx.fill();
      ctx.strokeStyle = hexA(e.color || '#8fffc3', a * .2); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(e.x, e.y + 4); ctx.lineTo(e.x, e.y - 35 - t * 40); ctx.stroke();
    } else if (e.type === 'text') {
      const a = clamp(e.life / e.maxLife * 1.6, 0, 1);
      ctx.font = '700 10px "Barlow Condensed"'; ctx.textAlign = 'center';
      ctx.fillStyle = hexA(e.color || '#fff', a);
      ctx.fillText(e.text, e.x, e.y - (1 - e.life / e.maxLife) * 18);
    }
  }
}
function fade(e) { return clamp(e.life / e.maxLife, 0, 1); }

function drawFog() {
  const f = fogCtx;
  f.setTransform(1, 0, 0, 1, 0, 0);
  f.clearRect(0, 0, fogCanvas.width, fogCanvas.height);
  f.fillStyle = 'rgba(3,7,9,.67)';
  f.fillRect(0, 0, W, H);
  f.globalCompositeOperation = 'destination-out';
  const vis = [];
  for (const u of game.units) {
    if (u.team !== 'player' || !u.alive) continue;
    vis.push(u);
  }
  const ownHQ = game.hqs.find(h => h.team === 'player' && h.alive);
  if (ownHQ) vis.push({ x: ownHQ.x + ownHQ.w / 2, y: ownHQ.y + ownHQ.h / 2, sight: 300, hq: true });
  const blockers = game.blockers;
  for (const u of vis) {
    const sx = (u.x - game.cam.x) * game.cam.zoom + W / 2;
    const sy = (u.y - game.cam.y) * game.cam.zoom + H / 2;
    const radius = u.sight * game.cam.zoom;
    if (sx + radius < -80 || sx - radius > W + 80 || sy + radius < -80 || sy - radius > H + 80) continue;
    const poly = visibilityPolygon(u, blockers);
    if (poly.length < 3) continue;
    f.save();
    f.beginPath();
    f.moveTo((poly[0].x - game.cam.x) * game.cam.zoom + W / 2, (poly[0].y - game.cam.y) * game.cam.zoom + H / 2);
    for (let i = 1; i < poly.length; i++) f.lineTo((poly[i].x - game.cam.x) * game.cam.zoom + W / 2, (poly[i].y - game.cam.y) * game.cam.zoom + H / 2);
    f.closePath();
    f.clip();
    const g = f.createRadialGradient(sx, sy, Math.min(12, radius * .1), sx, sy, Math.max(16, radius));
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(.58, 'rgba(0,0,0,.98)');
    g.addColorStop(.82, 'rgba(0,0,0,.75)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    f.fillStyle = g;
    f.fillRect(sx - radius - 2, sy - radius - 2, radius * 2 + 4, radius * 2 + 4);
    f.restore();
  }
  f.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.drawImage(fogCanvas, 0, 0);
  // subtle lift inside friendly vision so units stay readable against ash
  ctx.globalCompositeOperation = 'screen';
  for (const u of vis) {
    const sx = (u.x - game.cam.x) * game.cam.zoom + W / 2;
    const sy = (u.y - game.cam.y) * game.cam.zoom + H / 2;
    const r = Math.min(300, u.sight * game.cam.zoom * .55);
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, 'rgba(68,105,96,.10)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}

function sightBlockers() {
  const out = [];
  for (const b of BUILDINGS) out.push(b);
  for (const h of game.hqs) if (h.alive) out.push({ x: h.x + 8, y: h.y + 8, w: h.w - 16, h: h.h - 16 });
  for (const c of game.covers) {
    if (c.destroyed) continue;
    if (COVER_TYPES[c.type].sight) out.push({ x: c.x + 2, y: c.y + 2, w: c.w - 4, h: c.h - 4 });
  }
  return out;
}

function visibilityPolygon(u, blockers) {
  const pts = [];
  const N = 72;
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU + .002;
    const dx = Math.cos(a), dy = Math.sin(a);
    let t = u.sight;
    for (const b of blockers) {
      const hit = rayRect(u.x, u.y, dx, dy, b, t);
      if (hit < t) t = hit;
    }
    pts.push({ x: u.x + dx * t, y: u.y + dy * t });
  }
  return pts;
}

function drawMinimap() {
  const c = mmCtx, mw = minimap.width, mh = minimap.height;
  const sx = (mw - 8) / WORLD.w, sy = (mh - 8) / WORLD.h, ox = 4, oy = 4;
  c.clearRect(0, 0, mw, mh);
  c.fillStyle = '#141a17'; c.fillRect(0, 0, mw, mh);
  // roads
  c.fillStyle = '#272f29';
  for (const r of ROADS) c.fillRect(ox + r.x * sx, oy + r.y * sy, r.w * sx, r.h * sy);
  // buildings
  for (const b of BUILDINGS) {
    c.fillStyle = b.type === 'ruin' ? '#3d4238' : '#495044';
    c.fillRect(ox + b.x * sx, oy + b.y * sy, b.w * sx, b.h * sy);
    c.strokeStyle = 'rgba(10,13,11,.4)'; c.lineWidth = .5;
    c.strokeRect(ox + b.x * sx, oy + b.y * sy, b.w * sx, b.h * sy);
  }
  // sectors
  for (const s of game.sectors) {
    const col = s.owner === 'player' ? FRIENDLY : s.owner === 'enemy' ? ENEMY : '#b9b39b';
    c.strokeStyle = hexA(col, .65); c.lineWidth = 1;
    c.beginPath(); c.arc(ox + s.x * sx, oy + s.y * sy, s.radius * sx, 0, TAU); c.stroke();
    c.fillStyle = hexA(col, .8); c.font = '700 7px "Barlow Condensed"'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(s.id, ox + s.x * sx, oy + s.y * sy);
  }
  // HQs
  for (const h of game.hqs) {
    const col = h.team === 'player' ? FRIENDLY : ENEMY;
    c.fillStyle = hexA(col, .9);
    c.fillRect(ox + h.x * sx, oy + h.y * sy, Math.max(4, h.w * sx), Math.max(3, h.h * sy));
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = .5; c.strokeRect(ox + h.x * sx, oy + h.y * sy, Math.max(4, h.w * sx), Math.max(3, h.h * sy));
  }
  // units
  for (const u of game.units) {
    if (!u.alive) continue;
    if (u.team === 'enemy' && !game.visibleEnemies.has(u.id)) continue;
    c.fillStyle = u.team === 'player' ? FRIENDLY : ENEMY;
    const px = ox + u.x * sx, py = oy + u.y * sy;
    c.beginPath(); c.arc(px, py, u.selected ? 3.2 : 2, 0, TAU); c.fill();
    if (u.selected) { c.strokeStyle = '#fff'; c.lineWidth = .8; c.beginPath(); c.arc(px, py, 4.8, 0, TAU); c.stroke(); }
  }
  // camera rectangle
  const vw = W / game.cam.zoom, vh = H / game.cam.zoom;
  c.strokeStyle = 'rgba(232,240,232,.52)'; c.lineWidth = .8;
  c.strokeRect(ox + (game.cam.x - vw / 2) * sx, oy + (game.cam.y - vh / 2) * sy, vw * sx, vh * sy);
  // scanline / vignette
  c.fillStyle = 'rgba(6,10,9,.16)';
  for (let y = 0; y < mh; y += 4) c.fillRect(0, y, mw, 1);
}

function drawFireSmoke() {
  if (game.state === 'menu') return;
  const spots = [[920, 1070, .7], [2038, 860, .8], [1670, 610, .9], [610, 1435, .6], [2595, 930, 1], [2500, 1300, .6], [1210, 300, .5]];
  for (let i = 0; i < spots.length; i++) {
    const [x, y, s] = spots[i];
    const t = game.time * .32 + i * 1.7;
    for (let k = 0; k < 3; k++) {
      const p = ((t + k * .33) % 1);
      const px = x + Math.sin(t * .9 + k) * 9 * p + (game.wind || 14) * p;
      const py = y - p * 120 * s;
      const a = (1 - p) * .09 * s;
      ctx.fillStyle = `rgba(27,29,26,${a})`;
      ctx.beginPath(); ctx.arc(px, py, (10 + p * 36) * s, 0, TAU); ctx.fill();
    }
    if (i < 4) {
      const fl = .5 + Math.sin(game.time * 8 + i * 4) * .2;
      ctx.fillStyle = `rgba(255,128,52,${.03 * fl})`;
      ctx.beginPath(); ctx.arc(x, y - 4, 18 * s, 0, TAU); ctx.fill();
    }
  }
}

function drawWorldMarkers() {
  // order lines for selected
  const u = game.selected;
  if (u && u.alive) {
    ctx.save();
    ctx.strokeStyle = hexA(FRIENDLY, .18); ctx.lineWidth = 1 / game.cam.zoom;
    ctx.setLineDash([5 / game.cam.zoom, 7 / game.cam.zoom]);
    if (u.path && u.path.length) {
      const last = u.path[u.path.length - 1];
      ctx.beginPath(); ctx.moveTo(u.x, u.y); ctx.lineTo(last.x, last.y); ctx.stroke();
    }
    ctx.restore();
  }
  // HQs labels when on screen
  for (const hq of game.hqs) {
    if (!hq.alive) continue;
    const p = worldToScreen(hq.x + hq.w / 2, hq.y - 33);
    if (p.x < -100 || p.x > W + 100 || p.y < -50 || p.y > H + 50) continue;
    const col = hq.team === 'player' ? FRIENDLY : ENEMY;
    ctx.save();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = hexA(col, .8);
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 4); ctx.lineTo(p.x + 5, p.y); ctx.lineTo(p.x, p.y + 4); ctx.lineTo(p.x - 5, p.y); ctx.fill();
    ctx.font = '700 8px "Barlow Condensed"'; ctx.textAlign = 'center';
    ctx.fillStyle = hexA(col, .7);
    ctx.fillText(hq.team === 'enemy' ? 'ZIEL // FEINDLICHES HQ' : 'EIGENES HQ', p.x, p.y - 9);
    ctx.restore();
  }
  // direct control bracket
  if (game.dcUnit && game.dcUnit.alive) {
    const du = game.dcUnit;
    const p = worldToScreen(du.x, du.y);
    ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const s = 27 + Math.sin(game.time * 5) * 2;
    ctx.strokeStyle = hexA(AMBER, .7); ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y - s + 6); ctx.lineTo(p.x - s, p.y - s); ctx.lineTo(p.x - s + 6, p.y - s);
    ctx.moveTo(p.x + s - 6, p.y - s); ctx.lineTo(p.x + s, p.y - s); ctx.lineTo(p.x + s, p.y - s + 6);
    ctx.moveTo(p.x - s, p.y + s - 6); ctx.lineTo(p.x - s, p.y + s); ctx.lineTo(p.x - s + 6, p.y + s);
    ctx.moveTo(p.x + s - 6, p.y + s); ctx.lineTo(p.x + s, p.y + s); ctx.lineTo(p.x + s, p.y + s - 6);
    ctx.stroke();
    ctx.restore();
  }
}

function drawSelectionRing(u) {
  if (!u.alive) return;
  const col = u.team === 'player' ? FRIENDLY : ENEMY;
  ctx.save();
  ctx.translate(u.x, u.y);
  const r = u.radius + 10;
  ctx.strokeStyle = hexA(col, .72); ctx.lineWidth = 1.6 / game.cam.zoom;
  ctx.setLineDash([7 / game.cam.zoom, 5 / game.cam.zoom]);
  ctx.lineDashOffset = -game.time * 20;
  ctx.beginPath(); ctx.ellipse(0, 0, r, r * .72, 0, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  // four corner ticks
  ctx.strokeStyle = hexA(col, .9); ctx.lineWidth = 2 / game.cam.zoom;
  for (const [a, len] of [[.2, 6], [Math.PI / 2, 5], [Math.PI, 6], [Math.PI * 1.5, 5]]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - .2) * (r + 4), Math.sin(a - .2) * (r + 4) * .72);
    ctx.arc(0, 0, r + 4, a - .22, a + .22);
    ctx.stroke();
  }
  if (u.team === 'vehicle' || u.kind === 'vehicle') {
    // barrel direction tick
    ctx.strokeStyle = hexA(col, .4); ctx.lineWidth = 1 / game.cam.zoom;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(u.turret) * (r + 8), Math.sin(u.turret) * (r + 8)); ctx.stroke();
  }
  ctx.restore();
}

function drawUnitOverlay(u) {
  if (!u.alive) return;
  const col = u.team === 'player' ? FRIENDLY : ENEMY;
  const yOff = u.kind === 'vehicle' ? u.radius + 19 : 25;
  const p = worldToScreen(u.x, u.y - yOff);
  const barW = u.kind === 'vehicle' ? 38 : 30;
  ctx.save();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // health bar only when damaged/selected/nearby
  if (u.selected || u.hp < u.maxHp || u.team === 'enemy') {
    ctx.fillStyle = 'rgba(2,5,6,.74)';
    ctx.fillRect(p.x - barW / 2, p.y - 4, barW, 4);
    const ratio = clamp(u.hp / u.maxHp, 0, 1);
    ctx.fillStyle = ratio < .3 ? '#ff5a4a' : ratio < .6 ? '#f0b75e' : (u.team === 'player' ? '#68e0a0' : '#e45b4c');
    ctx.fillRect(p.x - barW / 2 + .5, p.y - 3.5, (barW - 1) * ratio, 3);
    if (u.selected) {
      ctx.fillStyle = hexA(col, .9);
      ctx.font = '700 7px "Barlow Condensed"';
      ctx.textAlign = 'center';
      ctx.fillText(u.def.short, p.x, p.y - 7);
    }
  }
  // state icons
  const icons = [];
  if (u.immobilized > 0) icons.push({ text: 'KETTE', col: '#ff765f' });
  else if (u.inCover) icons.push({ text: 'DECKUNG', col: '#86e6a4' });
  if (u.stance === 1) icons.push({ text: 'HOCKT', col: '#c9d5cc' });
  if (u.stance === 2) icons.push({ text: 'LIEGT', col: '#c9d5cc' });
  if (icons.length && (u.selected || u.inCover)) {
    let ix = p.x - (icons.length * 21) / 2;
    for (const ic of icons) {
      ctx.fillStyle = 'rgba(4,8,8,.7)';
      ctx.fillRect(ix, p.y + 3, 19, 7);
      ctx.fillStyle = ic.col; ctx.font = '600 5.5px "Barlow Condensed"'; ctx.textAlign = 'center';
      ctx.fillText(ic.text, ix + 9.5, p.y + 8);
      ix += 21;
    }
  }
  ctx.restore();
}

function drawTargetIndicators() {
  // targeted enemy marker
  const u = game.selected;
  if (!u || !u.alive || !u.attackTarget || !u.attackTarget.alive) return;
  const t = u.attackTarget;
  const p = worldToScreen(t.x, t.y);
  ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.strokeStyle = hexA(ENEMY, .55); ctx.lineWidth = 1;
  const s = 13 + Math.sin(game.time * 5) * 2;
  ctx.beginPath();
  ctx.moveTo(p.x - s, p.y - 8); ctx.lineTo(p.x - s, p.y - s); ctx.lineTo(p.x - 8, p.y - s);
  ctx.moveTo(p.x + 8, p.y - s); ctx.lineTo(p.x + s, p.y - s); ctx.lineTo(p.x + s, p.y - 8);
  ctx.moveTo(p.x - s, p.y + 8); ctx.lineTo(p.x - s, p.y + s); ctx.lineTo(p.x - 8, p.y + s);
  ctx.moveTo(p.x + 8, p.y + s); ctx.lineTo(p.x + s, p.y + s); ctx.lineTo(p.x + s, p.y + 8);
  ctx.stroke();
  ctx.restore();
}

function drawDecals() {
  for (const d of game.decals) {
    const a = clamp(1 - (game.time - d.t) / 80, 0, 1);
    ctx.save(); ctx.translate(d.x, d.y);
    if (d.type === 'crater') {
      ctx.fillStyle = `rgba(14,15,12,${.5 * a})`;
      ctx.beginPath(); ctx.ellipse(0, 0, d.r, d.r * .62, d.a, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(45,39,29,${.25 * a})`;
      ctx.beginPath(); ctx.ellipse(0, 0, d.r * .72, d.r * .4, d.a, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(93,83,60,${.18 * a})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(0, 0, d.r * 1.18, d.r * .77, d.a, 0, TAU); ctx.stroke();
    } else if (d.type === 'scorch') {
      ctx.fillStyle = `rgba(12,12,10,${.3 * a})`;
      ctx.beginPath(); ctx.ellipse(0, 0, d.r, d.r * .52, d.a, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
}
