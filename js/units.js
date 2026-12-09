/* =========================================================================
   ASCHENFRONT — unit rendering
   ========================================================================= */
'use strict';

const TEAM_PALETTE = {
  player: {
    uniform: '#415b5f', uniformDark: '#293a3c', uniformLight: '#607e82',
    accent: '#67dcfa', skin: '#b08d6e', metal: '#4a6060', metalLight: '#7e9995',
    hull: '#465f5e', hullLight: '#6c8985', hullDark: '#293b3a', track: '#202a27',
    marking: '#84e9ff'
  },
  enemy: {
    uniform: '#684941', uniformDark: '#422f29', uniformLight: '#876357',
    accent: '#ff6852', skin: '#a37d61', metal: '#5c4c42', metalLight: '#806b5a',
    hull: '#654c42', hullLight: '#87695a', hullDark: '#3b2b24', track: '#251e1a',
    marking: '#ff8d78'
  }
};

function drawShadow(c, x, y, rx, ry, alpha = .3) {
  c.fillStyle = `rgba(0,0,0,${alpha})`;
  c.beginPath(); c.ellipse(x + 4, y + 6, rx, ry, 0, 0, TAU); c.fill();
}

function drawUnit(u) {
  if (!u.alive) return;
  const p = TEAM_PALETTE[u.team];
  ctx.save();
  let scale = 1;
  if (u.spawnT > 0) {
    const t = 1 - u.spawnT / .9;
    scale = .4 + easeOut(clamp(t, 0, 1)) * .6;
    ctx.globalAlpha = clamp(t * 1.6, 0, 1);
    ctx.translate(u.x, u.y); ctx.scale(scale, scale); ctx.translate(-u.x, -u.y);
  }
  if (u.kind === 'vehicle') drawVehicle(u, p);
  else drawInfantry(u, p);
  // damage smoke
  if (u.hp / u.maxHp < .4) {
    const k = 1 - u.hp / u.maxHp;
    ctx.fillStyle = `rgba(25,25,22,${.14 + k * .2})`;
    ctx.beginPath(); ctx.arc(u.x + Math.sin(game.time * 2 + u.id) * 4, u.y - 12 - (game.time * 8 % 20), 8 + k * 9, 0, TAU); ctx.fill();
    if (Math.random() < .04) {
      game.effects.push({ type: 'spark', x: u.x + rnd(-8, 8), y: u.y + rnd(-8, 8), vx: rnd(-20, 20), vy: rnd(-30, -8), life: .3, maxLife: .3, color: '#ff9c52' });
    }
  }
  if (u.immobilized > 0) {
    const side = u.angle + Math.PI / 2;
    const sx = u.x + Math.cos(side) * 18, sy = u.y + Math.sin(side) * 18;
    if (Math.random() < .18) {
      ctx.fillStyle = 'rgba(255,120,60,.5)';
      ctx.beginPath(); ctx.arc(sx, sy, 1.6, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(24,20,17,.75)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(sx - 5, sy - 3); ctx.lineTo(sx + 4, sy + 4); ctx.stroke();
  }
  ctx.restore();
}

function drawVehicle(u, p) {
  const cx = u.x, cy = u.y;
  const isTank = u.type === 'tank';
  const hullL = isTank ? 35 : 29;
  const hullW = isTank ? 18.5 : 15;
  drawShadow(ctx, cx, cy, hullL + 4, hullW + 4, .34);

  // tracks / wheels, under hull
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(u.angle);
  for (const side of [-1, 1]) {
    const ty = side * (hullW + 2);
    ctx.fillStyle = p.track;
    rr(ctx, -hullL + 1, ty - 4, hullL * 2 - 2, 8, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(110,115,101,.22)'; ctx.lineWidth = .7;
    for (let tx = -hullL + 4; tx < hullL - 2; tx += 7) {
      ctx.beginPath(); ctx.moveTo(tx, ty - 3.4); ctx.lineTo(tx, ty + 3.4); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.fillRect(-hullL, ty - 1, hullL * 2, 1);
  }
  // hull
  const g = ctx.createLinearGradient(-hullL, -hullW, hullL, hullW);
  g.addColorStop(0, p.hullDark); g.addColorStop(.5, p.hull); g.addColorStop(1, p.hullLight);
  ctx.fillStyle = g;
  ctx.beginPath();
  if (isTank) {
    ctx.moveTo(-hullL + 2, -hullW + 2);
    ctx.lineTo(hullL - 11, -hullW + 2);
    ctx.lineTo(hullL + 1, -hullW + 7);
    ctx.lineTo(hullL + 1, hullW - 7);
    ctx.lineTo(hullL - 11, hullW - 2);
    ctx.lineTo(-hullL + 2, hullW - 2);
    ctx.lineTo(-hullL - 1, hullW - 7);
    ctx.lineTo(-hullL - 1, -hullW + 7);
  } else {
    ctx.moveTo(-hullL + 2, -hullW + 2);
    ctx.lineTo(hullL - 8, -hullW + 2);
    ctx.lineTo(hullL + 1, -hullW + 6);
    ctx.lineTo(hullL + 1, hullW - 6);
    ctx.lineTo(hullL - 8, hullW - 2);
    ctx.lineTo(-hullL + 2, hullW - 2);
    ctx.lineTo(-hullL - 1, hullW - 5);
    ctx.lineTo(-hullL - 1, -hullW + 5);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(13,17,15,.7)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.strokeStyle = hexA(p.marking, .32); ctx.lineWidth = 1.1; ctx.stroke();
  // deck panels
  ctx.strokeStyle = 'rgba(173,190,176,.12)'; ctx.lineWidth = .8;
  ctx.beginPath(); ctx.moveTo(-hullL + 7, -hullW + 3); ctx.lineTo(-hullL + 7, hullW - 3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-hullL + 11, -hullW + 3); ctx.lineTo(-hullL + 11, hullW - 3); ctx.stroke();
  // engine grilles
  ctx.fillStyle = 'rgba(16,21,19,.45)';
  for (let i = 0; i < 4; i++) ctx.fillRect(-hullL + 3 + i * 4, -hullW + 5, 2.5, hullW * 2 - 10);
  // marking chevron
  ctx.strokeStyle = p.marking; ctx.lineWidth = 1.4; ctx.globalAlpha = .7;
  ctx.beginPath();
  ctx.moveTo(-4, -5); ctx.lineTo(1, 0); ctx.lineTo(-4, 5); ctx.stroke();
  ctx.globalAlpha = 1;
  // headlight strips
  ctx.fillStyle = 'rgba(240,230,190,.35)';
  ctx.fillRect(hullL - 5, -hullW + 5, 2, 3);
  ctx.fillRect(hullL - 5, hullW - 8, 2, 3);
  // wheels for IFV
  if (!isTank) {
    ctx.fillStyle = '#171c1a';
    for (const wx of [-17, -9, 0, 9, 17]) {
      ctx.beginPath(); ctx.arc(wx, -hullW - 2, 4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(wx, hullW + 2, 4, 0, TAU); ctx.fill();
    }
  }
  // stowage
  ctx.fillStyle = 'rgba(95,84,61,.6)';
  rr(ctx, -hullL + 13, -hullW + 3, 8, 5, 1); ctx.fill();
  ctx.strokeStyle = 'rgba(30,32,26,.6)'; ctx.stroke();
  ctx.restore();

  // turret
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(u.turret);
  const recoil = u.recoil || 0;
  const barrelLen = isTank ? 38 : 28;
  const barrelW = isTank ? 5.2 : 3.3;
  // barrel shadow
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect(5, -barrelW / 2 + 2, barrelLen - recoil, barrelW);
  const bg = ctx.createLinearGradient(0, -3, 0, 3);
  bg.addColorStop(0, p.metalLight); bg.addColorStop(.5, p.metal); bg.addColorStop(1, p.hullDark);
  ctx.fillStyle = bg;
  ctx.fillRect(5 - recoil, -barrelW / 2, barrelLen, barrelW);
  // muzzle brake
  ctx.fillStyle = p.hullDark;
  ctx.fillRect(5 + barrelLen - recoil - 6, -barrelW / 2 - 1.4, 7, barrelW + 2.8);
  ctx.fillStyle = 'rgba(190,200,182,.25)';
  ctx.fillRect(5 + barrelLen - recoil - 5, -barrelW / 2 + .2, 4, .8);
  // turret body
  const tg = ctx.createRadialGradient(-2, -3, 1, 0, 0, isTank ? 15 : 12);
  tg.addColorStop(0, p.hullLight); tg.addColorStop(.75, p.hull); tg.addColorStop(1, p.hullDark);
  ctx.fillStyle = tg;
  ctx.beginPath();
  if (isTank) {
    ctx.ellipse(0, 0, 14, 11.5, 0, 0, TAU);
  } else {
    ctx.ellipse(0, 0, 11, 9, 0, 0, TAU);
  }
  ctx.fill();
  ctx.strokeStyle = 'rgba(13,17,15,.7)'; ctx.lineWidth = 1; ctx.stroke();
  // hatch
  ctx.fillStyle = 'rgba(27,34,31,.75)'; ctx.beginPath(); ctx.arc(-3, -2, 3.6, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(160,174,158,.3)'; ctx.lineWidth = .7; ctx.stroke();
  // optics
  ctx.fillStyle = 'rgba(95,235,245,.65)';
  ctx.fillRect(5, 3.8, 5, 2);
  // team band
  ctx.strokeStyle = hexA(p.marking, .55); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, isTank ? 9 : 7.5, .2, 1.8); ctx.stroke();
  // muzzle flash
  if (u.flash > 0) {
    const a = u.flash / .08;
    ctx.fillStyle = `rgba(255,227,160,${a * .95})`;
    ctx.beginPath();
    const mx = 5 + barrelLen - recoil;
    ctx.moveTo(mx, 0);
    ctx.lineTo(mx + 10 + a * 10, -7 * a); ctx.lineTo(mx + 22 + a * 8, 0); ctx.lineTo(mx + 10 + a * 10, 7 * a);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(255,142,66,${a * .45})`;
    ctx.beginPath(); ctx.arc(mx + 8, 0, 10 * a, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawInfantry(u, p) {
  const count = Math.max(1, u.members || 4);
  const formation = count === 1 ? [[0, 0]] : count === 2 ? [[-5, -5], [5, 5]] : count === 3 ? [[-8, -4], [7, -6], [-2, 8]] : [[-9, -7], [7, -8], [-5, 7], [10, 7]];
  const stance = STANCES[u.stance] || STANCES[0];
  const moving = u.moving;
  const walk = u.walkPhase || 0;
  const face = u.angle;
  for (let i = 0; i < formation.length; i++) {
    const [ox, oy] = formation[i];
    const rot = rotatePoint(ox, oy, 0, 0, face);
    const bob = moving ? Math.sin(walk + i * 1.7) * 1.2 : Math.sin(game.time * 1.2 + i) * .35;
    drawSoldier(u, p, u.x + rot.x, u.y + rot.y + bob, face, stance, i, moving ? Math.sin(walk + i * 1.7 + Math.PI) : 0, u.flash);
  }
}

function drawSoldier(u, p, x, y, face, stance, idx, stride, flash) {
  ctx.save();
  drawShadow(ctx, x, y, stance.key === 'prone' ? 9 : 6, stance.key === 'prone' ? 3.5 : 4.5, .28);
  ctx.translate(x, y);
  ctx.rotate(face);
  if (stance.key === 'prone') {
    // legs
    ctx.strokeStyle = p.uniformDark; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(-13, -3 + stride * .8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, 2); ctx.lineTo(-13, 3 - stride * .8); ctx.stroke();
    // torso
    ctx.fillStyle = p.uniform; ctx.beginPath(); ctx.ellipse(-2, 0, 8, 3.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = p.uniformLight; ctx.beginPath(); ctx.ellipse(0, -.8, 4.5, 2.6, 0, 0, TAU); ctx.fill();
    // pack
    ctx.fillStyle = 'rgba(54,49,37,.7)'; rr(ctx, -6, -3.4, 5, 6.8, 1); ctx.fill();
    // helmet
    ctx.fillStyle = p.uniformDark; ctx.beginPath(); ctx.arc(3.4, 0, 3.1, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(150,161,142,.25)'; ctx.beginPath(); ctx.arc(3.7, -.6, 1.8, 0, TAU); ctx.fill();
    // rifle
    ctx.strokeStyle = '#20241e'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(3, 1.7); ctx.lineTo(16, 2.3); ctx.stroke();
    ctx.fillStyle = p.accent; ctx.fillRect(5, 1.4, 2.4, .8);
    if (flash > 0 && (idx === 0 || u.members === 1)) drawRifleFlash(ctx, 16, 2.3, flash);
  } else {
    const crouch = stance.key === 'crouch';
    // legs
    ctx.strokeStyle = p.uniformDark; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    const legOff = crouch ? 3 : 0;
    ctx.beginPath(); ctx.moveTo(-2, -2.2); ctx.lineTo(-7 - legOff + stride * 1.5, -3.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-2, 2.2); ctx.lineTo(-7 - legOff - stride * 1.5, 3.2); ctx.stroke();
    // torso
    ctx.fillStyle = p.uniform;
    ctx.beginPath(); ctx.ellipse(crouch ? -2 : 0, 0, crouch ? 5.2 : 6, crouch ? 4.2 : 4.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = p.uniformLight;
    ctx.beginPath(); ctx.ellipse(crouch ? -1 : 1, -1, 3.8, 2.8, 0, 0, TAU); ctx.fill();
    // pack / vest
    ctx.fillStyle = 'rgba(49,45,34,.7)'; rr(ctx, -5, -3, 3.5, 6, 1); ctx.fill();
    ctx.fillStyle = p.accent; ctx.globalAlpha = .7; ctx.fillRect(2.5, -3.6, 1.7, 1.7); ctx.globalAlpha = 1;
    // arms holding rifle
    ctx.strokeStyle = p.uniformDark; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(1, -2); ctx.lineTo(6, 2.2); ctx.stroke();
    // helmet
    ctx.fillStyle = p.uniformDark;
    ctx.beginPath(); ctx.arc(crouch ? 1.5 : 2, 0, 3.3, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(156,170,149,.2)'; ctx.beginPath(); ctx.arc(2.4, -.7, 1.9, 0, TAU); ctx.fill();
    // rifle
    ctx.strokeStyle = '#1e221d'; ctx.lineWidth = 1.25;
    ctx.beginPath(); ctx.moveTo(3, 1.9); ctx.lineTo(15, 2.4); ctx.stroke();
    ctx.fillStyle = '#3b4038'; ctx.fillRect(5, 1.4, 4, 1.5);
    // flash
    if (flash > 0 && (idx === 0 || u.members === 1)) drawRifleFlash(ctx, 15, 2.4, flash);
  }
  ctx.restore();
}

function drawRifleFlash(c, x, y, flash) {
  const a = clamp(flash / .08, 0, 1);
  c.fillStyle = `rgba(255,235,170,${a})`;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + 5 + a * 3, y - 3.5 * a);
  c.lineTo(x + 11 + a * 3, y);
  c.lineTo(x + 5 + a * 3, y + 3.5 * a);
  c.closePath(); c.fill();
  c.fillStyle = `rgba(255,148,65,${a * .4})`;
  c.beginPath(); c.arc(x + 2, y, 6 * a, 0, TAU); c.fill();
}

function unitIcon(type) {
  const def = UNIT_DEFS[type];
  return ICONS[def.icon] || ICONS.rifle;
}
