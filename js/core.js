/* =========================================================================
   ASCHENFRONT — core simulation
   ========================================================================= */
'use strict';

let unitSeq = 1;
const game = {
  state: 'menu',
  time: 0,
  cam: { x: 1450, y: 1000, zoom: .6 },
  camTarget: null,
  units: [],
  projectiles: [],
  effects: [],
  decals: [],
  covers: [],
  sectors: [],
  hqs: [],
  blockers: [],
  visibleEnemies: new Set(),
  selected: null,
  targetMode: null,
  dcUnit: null,
  dcFire: false,
  joystick: { x: 0, y: 0 },
  cp: 300,
  maxCp: 620,
  cardCd: {},
  nextWave: 50,
  waveIndex: 0,
  kills: 0,
  lost: 0,
  shake: 0,
  inventory: { grenades: 4, medkits: 3 },
  pointerWorld: null,
  seenEnemyHq: false,
  menuT: 0,
  wind: 17,
  lastAlertAt: 0
};

function cloneCovers() {
  return COVER_DEFS.map((c, i) => ({
    ...c,
    maxHp: COVER_TYPES[c.type].hp,
    hp: COVER_TYPES[c.type].hp,
    destroyed: false,
    seed: i * 13 % 17
  }));
}
function cloneSectors() {
  const owners = { A: 'enemy', B: 'neutral', C: 'enemy' };
  return SECTOR_DEFS.map(d => ({
    ...d,
    owner: owners[d.id],
    progress: owners[d.id] === 'enemy' ? -100 : owners[d.id] === 'player' ? 100 : 0,
    contested: false,
    presence: { player: 0, enemy: 0 }
  }));
}
function cloneHqs() {
  return HQ_DEFS.map(d => ({ ...d, hp: d.hp, maxHp: d.hp, alive: true }));
}

function setupWorld() {
  game.covers = cloneCovers();
  game.sectors = cloneSectors();
  game.hqs = cloneHqs();
  game.units = [];
  game.projectiles = [];
  game.effects = [];
  game.decals = [];
  game.visibleEnemies.clear();
  game.blockers = sightBlockers();
  game.selected = null;
  game.targetMode = null;
  game.dcUnit = null;
}

function resetGame() {
  game.state = 'playing';
  game.time = 0;
  game.cp = 300;
  game.cardCd = {};
  game.nextWave = 48;
  game.waveIndex = 0;
  game.kills = 0;
  game.lost = 0;
  game.shake = 0;
  game.inventory = { grenades: 4, medkits: 3 };
  game.pointerWorld = null;
  game.lastAlertAt = 0;
  game.camTarget = null;
  game.dcFire = false;
  game.joystick = { x: 0, y: 0 };
  setupWorld();
  game.cam.zoom = clamp(Math.min(W / 1600, H / 850), .58, .9);
  game.cam.x = 620; game.cam.y = 1630;
  clampCamera();

  spawnUnit('player', 'rifle', 520, 1790);
  spawnUnit('player', 'mg', 635, 1725);
  spawnUnit('player', 'tank', 430, 1590);
  spawnUnit('enemy', 'rifle', 762, 995, { guardSector: 'A' });
  spawnUnit('enemy', 'mg', 900, 1055, { guardSector: 'A' });
  spawnUnit('enemy', 'at', 1490, 920, { guardSector: 'B' });
  spawnUnit('enemy', 'rifle', 1435, 1060, { guardSector: 'B' });
  spawnUnit('enemy', 'at', 2160, 748, { guardSector: 'C' });
  spawnUnit('enemy', 'rifle', 2285, 890, { guardSector: 'C' });
  spawnUnit('enemy', 'rifle', 2540, 500, { guardSector: 'HQ' });
  spawnUnit('enemy', 'tank', 2465, 585, { guardSector: 'HQ', aiPassive: true });
  selectUnit(game.units[0]);
  updateVisibility(true);
  refreshBlockers();
}

function spawnUnit(team, type, x, y, opts = {}) {
  const def = UNIT_DEFS[type];
  const angle = opts.angle ?? (team === 'player' ? -Math.PI / 2 : Math.PI / 2);
  const u = {
    id: unitSeq++,
    team, type, def, kind: def.kind,
    x, y, angle, turret: angle,
    hp: def.hp, maxHp: def.hp,
    sight: def.sight, range: def.range,
    damage: def.damage, rate: def.rate, accuracy: def.accuracy,
    radius: def.radius, members: def.members || 1,
    stance: 0,
    cooldown: rnd(.25, .9),
    flash: 0, recoil: 0, walkPhase: rnd(0, TAU),
    spawnT: .9,
    alive: true,
    selected: false,
    moving: false,
    path: [], moveTarget: null, attackTarget: null,
    retarget: rnd(.1, .5), aiTick: rnd(.2, 1.2), coverTick: rnd(1, 4),
    inCover: false, nearCover: null, autoCover: false,
    immobilized: 0, aiPassive: !!opts.aiPassive,
    guardSector: opts.guardSector || null,
    objective: null, orderKind: null,
    lastHitAt: -99, killedBy: null,
    abilityCd: { grenade: 0, medkit: 0 },
    abilityMax: { grenade: 13, medkit: 24 },
    direct: false, walkAnim: 0
  };
  game.units.push(u);
  addEffect({ type: 'ring', x, y, radius: 28, life: .55, maxLife: .55, color: team === 'player' ? FRIENDLY : ENEMY });
  addEffect({ type: 'dust', x, y, size: 16, life: .7, maxLife: .7, color: '#a49a82' });
  return u;
}

function addEffect(e) { game.effects.push(e); return e; }
function addTracer(x1, y1, x2, y2, color, width = 1.2, life = .09) {
  addEffect({ type: 'tracer', x1, y1, x2, y2, color, width, life, maxLife: life });
}
function addExplosion(x, y, radius, power = 1) {
  addEffect({ type: 'explosion', x, y, radius, life: .52, maxLife: .52 });
  for (let i = 0; i < 13 * power; i++) {
    const a = rnd(0, TAU), sp = rnd(25, 150) * power;
    addEffect({ type: 'smoke', x: x + rnd(-8, 8), y: y + rnd(-8, 8), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rise: rnd(30, 90), size: rnd(8, 24), life: rnd(.6, 1.5), maxLife: 1.5, color: i % 3 ? '#48473e' : '#242622', seed: rnd(0, 10) });
  }
  for (let i = 0; i < 18 * power; i++) {
    const a = rnd(0, TAU), sp = rnd(30, 280) * power;
    addEffect({ type: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(.18, .6), maxLife: .6, color: i % 2 ? '#ffd08a' : '#ff9d52' });
  }
  game.shake = Math.max(game.shake, 4 + power * 3.5);
}
function addImpact(x, y, color = '#ffd08a', small = true) {
  for (let i = 0; i < (small ? 3 : 7); i++) {
    const a = rnd(0, TAU), sp = rnd(10, small ? 65 : 120);
    addEffect({ type: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(.15, .4), maxLife: .4, color });
  }
  addEffect({ type: 'dust', x, y, size: small ? 5 : 10, life: .4, maxLife: .4, color: '#9b9077' });
}
function addDecal(x, y, r, type = 'crater') {
  game.decals.push({ x, y, r, type, a: rnd(0, TAU), t: game.time });
  if (game.decals.length > 70) game.decals.shift();
}

/* ------------------------------- geometry -------------------------------- */
function refreshBlockers() {
  game.blockers = sightBlockers();
}
function losBlocked(x1, y1, x2, y2) {
  for (const b of game.blockers) {
    if (segRect(x1, y1, x2, y2, b)) return true;
  }
  return false;
}
function unitCanSee(u, t) {
  const d = dist(u.x, u.y, t.x, t.y);
  if (d > u.sight) return false;
  return !losBlocked(u.x, u.y, t.x, t.y);
}
function teamCanSee(team, x, y, range = 1000) {
  for (const u of game.units) {
    if (!u.alive || u.team !== team) continue;
    if (dist(u.x, u.y, x, y) > Math.min(u.sight, range)) continue;
    if (!losBlocked(u.x, u.y, x, y)) return u;
  }
  return null;
}
function updateVisibility(force = false) {
  game.visibleEnemies.clear();
  for (const u of game.units) {
    if (!u.alive || u.team !== 'enemy') continue;
    if (teamCanSee('player', u.x, u.y)) game.visibleEnemies.add(u.id);
  }
  // enemy HQ is always known as objective marker, but units are not.
}
function nearestCover(x, y, radius, forTeam) {
  let best = null, bd = Infinity;
  for (const c of game.covers) {
    if (c.destroyed) continue;
    const d = pointRectDist(x, y, c);
    if (d < radius && d < bd) { bd = d; best = c; }
  }
  return best;
}
function coverBetween(t, source) {
  for (const c of game.covers) {
    if (c.destroyed) continue;
    if (pointRectDist(t.x, t.y, c) > 34) continue;
    if (segRect(t.x, t.y, source.x, source.y, c)) return c;
  }
  return null;
}
function defenderCover(u) {
  if (!u || u.kind !== 'inf') return null;
  return nearestCover(u.x, u.y, 33, u.team);
}
function coverSpot(c, threatX, threatY) {
  const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
  const dx = cx - threatX, dy = cy - threatY;
  const l = Math.hypot(dx, dy) || 1;
  const r = Math.max(c.w, c.h) / 2 + 25;
  const p = nearestOpen(cx + dx / l * r, cy + dy / l * r);
  return p;
}

/* ------------------------------- sectors --------------------------------- */
function updateSectors(dt) {
  for (const s of game.sectors) {
    let player = 0, enemy = 0;
    for (const u of game.units) {
      if (!u.alive) continue;
      if (dist2(u.x, u.y, s.x, s.y) < (s.radius + 12) ** 2) {
        if (u.team === 'player') player++; else enemy++;
      }
    }
    s.presence.player = player; s.presence.enemy = enemy;
    s.contested = player > 0 && enemy > 0;
    const oldOwner = s.owner;
    if (player > 0 && enemy === 0) s.progress = clamp(s.progress + dt * 13, -100, 100);
    else if (enemy > 0 && player === 0) s.progress = clamp(s.progress - dt * 13, -100, 100);
    else if (player > 0 && enemy > 0) {
      // contested: grind toward the stronger side slowly
      if (player > enemy) s.progress = clamp(s.progress + dt * 3, -100, 100);
      else if (enemy > player) s.progress = clamp(s.progress - dt * 3, -100, 100);
    } else {
      s.progress += (s.owner === 'player' ? 100 : s.owner === 'enemy' ? -100 : 0) * dt * .012;
      s.progress = clamp(s.progress, -100, 100);
    }
    if (s.progress >= 100 && s.owner !== 'player') {
      s.owner = 'player';
      game.cp = clamp(game.cp + 40, 0, game.maxCp);
      showAlert(`SEKTOR ${s.id} GESICHERT · +40 CP`, 'good', 3600);
      SFX.radio();
      addEffect({ type: 'ring', x: s.x, y: s.y, radius: s.radius, life: .9, maxLife: .9, color: FRIENDLY });
    } else if (s.progress <= -100 && s.owner !== 'enemy') {
      s.owner = 'enemy';
      showAlert(`SEKTOR ${s.id} AN FEIND VERLOREN`, 'enemy', 3600);
      SFX.alarm();
    }
    if (oldOwner !== s.owner && s.owner === 'player' && player + enemy > 0 && Math.random() < .2) {
      for (const u of game.units) if (u.alive && u.team === 'player' && dist(u.x, u.y, s.x, s.y) < s.radius + 30) {
        u.abilityCd.medkit = Math.min(u.abilityCd.medkit, 2);
      }
    }
    if (s.owner === 'player' && !s._announcedBonus && game.time > 2) {
      s._announcedBonus = true;
    }
  }
}

function commandRate() {
  const own = game.sectors.filter(s => s.owner === 'player').length;
  return 6.4 + own * 2.0;
}

/* ------------------------------- targeting ------------------------------- */
function targetCenter(t) { return t.kind === 'hq' ? { x: t.x + t.w / 2, y: t.y + t.h / 2 } : { x: t.x, y: t.y }; }
function targetAlive(t) { return t && t.alive; }

function acquireTarget(u) {
  let best = null, bestScore = Infinity;
  for (const t of game.units) {
    if (!t.alive || t.team === u.team) continue;
    const d = dist(u.x, u.y, t.x, t.y);
    if (d > u.sight * 1.04) continue;
    if (losBlocked(u.x, u.y, t.x, t.y)) continue;
    let score = d;
    if (u.def.antiArmor && t.kind === 'vehicle') score -= 230;
    if (u.type === 'tank') { if (t.kind === 'inf') score += 95; if (t.kind === 'vehicle') score -= 40; }
    if (u.type === 'mg' && t.kind === 'vehicle') score += 160;
    if (u.type === 'scout') score += t.kind === 'vehicle' ? 120 : 0;
    if (t.attackTarget === u) score -= 25;
    if (score < bestScore) { bestScore = score; best = t; }
  }
  // HQs become valid targets when in range and with line of sight
  for (const hq of game.hqs) {
    if (!hq.alive || hq.team === u.team) continue;
    const tc = targetCenter(hq);
    const d = dist(u.x, u.y, tc.x, tc.y);
    if (d > u.range * 1.1) continue;
    if (losBlocked(u.x, u.y, tc.x, tc.y)) continue;
    let score = d + 130;
    if (u.def.antiArmor) score -= 40;
    if (score < bestScore) { bestScore = score; best = hq; }
  }
  return best;
}

function validCombatTarget(u, t) {
  if (!t || !t.alive) return false;
  if (t.team === u.team) return false;
  const c = targetCenter(t);
  if (dist2(u.x, u.y, c.x, c.y) > u.range * u.range) return false;
  return !losBlocked(u.x, u.y, c.x, c.y);
}

/* -------------------------------- combat --------------------------------- */
function tryFire(u, target) {
  if (u.cooldown > 0) return false;
  if (u.immobilized > 0 && u.kind === 'vehicle') return false;
  if (!validCombatTarget(u, target)) return false;
  const tc = targetCenter(target);
  const aim = angleTo(u.x, u.y, tc.x, tc.y);
  const facing = u.kind === 'vehicle' ? u.turret : u.angle;
  if (Math.abs(angleDiff(facing, aim)) > (u.kind === 'vehicle' ? .17 : .55)) return false;
  u.cooldown = u.rate * rnd(.9, 1.12) + (u.kind === 'inf' ? .02 : 0);
  u.flash = .075;
  if (u.kind === 'vehicle') u.recoil = u.type === 'tank' ? 5 : 2;

  const muzzle = muzzlePoint(u, aim);
  const heavy = u.kind === 'vehicle' || u.def.projectile === 'rocket' || u.def.projectile === 'shell';
  SFX.shot(u.x, u.y, heavy);

  if (!u.def.projectile) {
    // hitscan small arms
    let chance = u.accuracy * (STANCES[u.stance] ? STANCES[u.stance].accuracy : 1) * (u.moving ? .63 : 1);
    chance *= 1 - clamp(dist(u.x, u.y, tc.x, tc.y) / u.range, 0, 1) * .36;
    const hit = Math.random() < chance;
    const spread = hit ? 3 : rnd(16, 42);
    const endX = tc.x + rnd(-spread, spread), endY = tc.y + rnd(-spread, spread);
    addTracer(muzzle.x, muzzle.y, endX, endY, u.team === 'player' ? '#d9fbff' : '#ffd0a3', u.type === 'mg' ? 1.4 : 1, .09);
    if (hit) {
      addImpact(tc.x, tc.y, u.team === 'player' ? '#bff7ff' : '#ffb073', true);
      damageUnit(target, u.damage * rnd(.85, 1.15), u, 'small', muzzle);
    } else {
      addImpact(endX, endY, '#b1a88d', true);
    }
    return true;
  }

  // physical projectile
  const speed = u.def.projectile === 'shell' ? 760 : u.def.projectile === 'rocket' ? 360 : 900;
  const lead = target.kind === 'hq' ? 0 : (dist(u.x, u.y, tc.x, tc.y) / speed);
  const tx = tc.x + (target.vx || 0) * lead, ty = tc.y + (target.vy || 0) * lead;
  const p = {
    x: muzzle.x, y: muzzle.y, tx, ty, target,
    speed, life: 2.2,
    team: u.team, source: u,
    type: u.def.projectile,
    damage: u.type === 'tank' ? 150 : u.type === 'at' ? 110 : 26,
    splash: u.type === 'tank' ? 58 : u.type === 'at' ? 38 : 0,
    splashRadius: u.type === 'tank' ? 62 : 42,
    angle: aim,
    homing: u.def.projectile === 'rocket'
  };
  game.projectiles.push(p);
  addTracer(muzzle.x, muzzle.y, muzzle.x + Math.cos(aim) * 26, muzzle.y + Math.sin(aim) * 26, '#ffe0a0', 2, .06);
  return true;
}

function muzzlePoint(u, aim) {
  const len = u.kind === 'vehicle' ? (u.type === 'tank' ? 43 : 33) : 16;
  return { x: u.x + Math.cos(aim) * len, y: u.y + Math.sin(aim) * len };
}

function updateProjectiles(dt) {
  for (const p of game.projectiles) {
    if (p.dead) continue;
    p.life -= dt;
    const tc = targetAlive(p.target) ? targetCenter(p.target) : { x: p.tx, y: p.ty };
    if (p.homing && p.target && p.target.alive) {
      const desired = angleTo(p.x, p.y, tc.x, tc.y);
      p.angle += clamp(angleDiff(p.angle, desired), -3.4 * dt, 3.4 * dt);
    } else if (p.target && p.target.alive && p.type !== 'autocannon') {
      p.tx = tc.x; p.ty = tc.y;
      p.angle = angleTo(p.x, p.y, p.tx, p.ty);
    }
    const step = p.speed * dt;
    p.x += Math.cos(p.angle) * step;
    p.y += Math.sin(p.angle) * step;
    if (p.type === 'autocannon') {
      addTracer(p.x, p.y, p.x - Math.cos(p.angle) * 12, p.y - Math.sin(p.angle) * 12, '#ffe8aa', 1.6, .05);
    }
    if (p.x < 0 || p.y < 0 || p.x > WORLD.w || p.y > WORLD.h) { p.dead = true; continue; }
    let hit = false;
    if (p.type === 'shell' || p.type === 'rocket') {
      if (isBlockedPoint(p.x, p.y, 1)) hit = true;
      for (const u of game.units) {
        if (!u.alive || u.team === p.team) continue;
        if (dist2(p.x, p.y, u.x, u.y) < (u.radius + 4) ** 2) { hit = true; break; }
      }
      for (const h of game.hqs) {
        if (!h.alive || h.team === p.team) continue;
        if (pointInRect(p.x, p.y, h, 2)) { hit = true; break; }
      }
    } else {
      if (targetAlive(p.target) && dist2(p.x, p.y, tc.x, tc.y) < 22 ** 2) hit = true;
      if (isBlockedPoint(p.x, p.y, 1)) hit = true;
    }
    if (hit || p.life <= 0) {
      p.dead = true;
      if (p.type === 'autocannon') {
        addImpact(p.x, p.y, '#ffd397', true);
        if (targetAlive(p.target) && dist2(p.x, p.y, tc.x, tc.y) < 26 ** 2) {
          damageUnit(p.target, p.damage * rnd(.8, 1.2), p.source, 'small', p);
        }
      } else {
        explode(p.x, p.y, p.splashRadius || 48, p.damage, p.team, p.source, p.type === 'rocket' ? .8 : 1);
      }
    }
  }
  game.projectiles = game.projectiles.filter(p => !p.dead);
}

function explode(x, y, radius, damage, team, source, power = 1) {
  addExplosion(x, y, radius, power);
  addDecal(x, y, radius * .5, 'crater');
  SFX.explosion(x, y, power);
  game.shake = Math.max(game.shake, 5 * power + 2);
  for (const u of game.units) {
    if (!u.alive) continue;
    const d = dist(x, y, u.x, u.y);
    if (d > radius + u.radius) continue;
    const falloff = 1 - clamp((d - 8) / radius, 0, 1) * .62;
    let dmg = damage * falloff;
    if (u.team === team) dmg *= .28;
    damageUnit(u, dmg, source, 'explosion', { x, y });
  }
  for (const hq of game.hqs) {
    if (!hq.alive) continue;
    const cx = hq.x + hq.w / 2, cy = hq.y + hq.h / 2;
    const d = dist(x, y, cx, cy);
    if (d < radius + Math.max(hq.w, hq.h) * .42) {
      const falloff = 1 - clamp(d / (radius + 50), 0, 1) * .55;
      damageHQ(hq, damage * falloff * .9, team);
    }
  }
  for (const c of game.covers) {
    if (c.destroyed) continue;
    const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
    const d = dist(x, y, cx, cy);
    if (d < radius + Math.max(c.w, c.h) * .45) {
      const before = c.hp;
      c.hp -= damage * (1 - clamp(d / (radius + 30), 0, 1) * .55) * 1.6;
      if (c.hp <= 0) {
        c.destroyed = true;
        refreshBlockers();
        addEffect({ type: 'dust', x: cx, y: cy, size: 24, life: .9, maxLife: .9, color: '#968b72' });
        addDecal(cx, cy, Math.max(c.w, c.h) * .45, 'scorch');
        showAlert(`DECKUNG ZERSTÖRT · ${COVER_LABEL[c.type]}`, 'enemy', 2600);
        SFX.explosion(cx, cy, .35);
      } else if (before > 0) {
        addEffect({ type: 'dust', x: cx + rnd(-8, 8), y: cy + rnd(-8, 8), size: 10, life: .6, maxLife: .6, color: '#8d826a' });
      }
    }
  }
}

function damageUnit(target, amount, source, kind = 'small', origin = null) {
  if (!target.alive || amount <= 0) return;
  let dmg = amount;
  if (target.kind === 'vehicle') {
    if (kind === 'small') dmg *= .075;
    const ar = target.def.armor || { front: .4, side: 1, rear: 1.5 };
    const src = origin || source;
    let mult = 1;
    if (src) {
      const a = angleTo(target.x, target.y, src.x, src.y);
      const c = Math.cos(angleDiff(target.angle, a));
      if (c > .46) mult = ar.front;
      else if (c < -.42) mult = ar.rear;
      else mult = ar.side;
      if (kind === 'explosion') mult = (mult + 1) * .5;
    }
    dmg *= mult;
    if (dmg > 34 && kind !== 'small') {
      const chance = kind === 'rocket' ? .32 : kind === 'explosion' ? .16 : .2;
      if (Math.random() < chance && target.immobilized <= 0) {
        target.immobilized = rnd(9, 14);
        addEffect({ type: 'ring', x: target.x, y: target.y, radius: 34, life: .6, maxLife: .6, color: '#ff8a55' });
        if (target.team === 'player' || target.selected) showAlert('KETTE GETROFFEN · FAHRZEUG IMMOBIL', 'enemy', 3200);
        for (let i = 0; i < 7; i++) addEffect({ type: 'spark', x: target.x + rnd(-14, 14), y: target.y + rnd(-14, 14), vx: rnd(-80, 80), vy: rnd(-90, 20), life: .4, maxLife: .4, color: '#ffb065' });
      }
    }
    addImpact(target.x + rnd(-8, 8), target.y + rnd(-8, 8), '#ffd397', true);
  } else {
    if (kind === 'explosion') dmg *= .9;
    if (source) {
      const cover = coverBetween(target, origin || source);
      if (cover) {
        dmg *= (1 - COVER_TYPES[cover.type].protection);
        target.coverFlash = .35;
      }
      dmg *= 1 - (STANCES[target.stance]?.cover || 0);
    }
  }
  target.hp -= dmg;
  target.lastHitAt = game.time;
  if (target.team === 'player' && target.selected && dmg > 18) {
    addEffect({ type: 'text', x: target.x, y: target.y - 20, text: `-${Math.round(dmg)}`, color: '#ff9b80', life: .7, maxLife: .7 });
  }
  if (target.hp <= 0) killUnit(target, source);
}

function killUnit(u, source) {
  if (!u.alive) return;
  u.alive = false;
  u.hp = 0;
  u.path = [];
  u.moveTarget = null;
  u.attackTarget = null;
  if (u.kind === 'vehicle') {
    addExplosion(u.x, u.y, 38, .8);
    addDecal(u.x, u.y, 24, 'scorch');
    for (let i = 0; i < 7; i++) addEffect({ type: 'smoke', x: u.x + rnd(-12, 12), y: u.y + rnd(-12, 12), size: rnd(9, 20), rise: rnd(30, 75), life: rnd(1, 2.4), maxLife: 2.4, color: '#2c2d27', seed: rnd(0, 9) });
    SFX.explosion(u.x, u.y, .8);
  } else {
    addEffect({ type: 'dust', x: u.x, y: u.y, size: 12, life: .8, maxLife: .8, color: '#8e8066' });
    for (let i = 0; i < 3; i++) addEffect({ type: 'smoke', x: u.x, y: u.y, size: rnd(5, 9), rise: 25, life: rnd(.5, 1), maxLife: 1, color: '#4b4a40', seed: rnd(0, 9) });
    addDecal(u.x, u.y, 9, 'scorch');
  }
  if (u.team === 'enemy') {
    game.kills++;
    const reward = Math.round(12 + u.def.cost * .08);
    game.cp = clamp(game.cp + reward, 0, game.maxCp);
    addEffect({ type: 'text', x: u.x, y: u.y - 16, text: `+${reward} CP`, color: '#ffcf87', life: 1.1, maxLife: 1.1 });
    if (u.type === 'tank' || u.type === 'ifv') showAlert('FEINDLICHES FAHRZEUG ZERSTÖRT', 'good', 2800);
  } else {
    game.lost++;
    showAlert('EIGENE EINHEIT AUSGEFALLEN', 'enemy', 3000);
    SFX.alarm();
  }
  if (game.selected === u) {
    game.selected = null;
    if (game.dcUnit === u) exitDirectControl();
  }
  if (game.dcUnit === u) exitDirectControl();
}

function damageHQ(hq, amount, team) {
  if (!hq.alive) return;
  hq.hp = Math.max(0, hq.hp - amount);
  addImpact(hq.x + hq.w / 2 + rnd(-30, 30), hq.y + hq.h / 2 + rnd(-20, 20), '#ffd08a', false);
  if (hq.hp <= 0) {
    hq.alive = false;
    refreshBlockers();
    addExplosion(hq.x + hq.w / 2, hq.y + hq.h / 2, 90, 2);
    for (let i = 0; i < 18; i++) addEffect({ type: 'smoke', x: hq.x + hq.w / 2 + rnd(-45, 45), y: hq.y + hq.h / 2 + rnd(-35, 35), size: rnd(15, 35), rise: rnd(50, 130), life: rnd(1.5, 3), maxLife: 3, color: '#2b2b26', seed: rnd(0, 9) });
    if (hq.team === 'enemy') {
      showAlert('FEINDLICHES HQ ZERSTÖRT', 'good', 5000);
      endGame(true);
    } else {
      showAlert('EIGENES HQ GEFALLEN', 'enemy', 5000);
      endGame(false);
    }
  }
}

/* ------------------------------- unit logic ------------------------------- */
function rotateToward(a, b, maxStep) {
  const d = angleDiff(a, b);
  return a + clamp(d, -maxStep, maxStep);
}

function updateUnits(dt) {
  for (const u of game.units) {
    if (!u.alive) continue;
    if (u.spawnT > 0) u.spawnT = Math.max(0, u.spawnT - dt);
    if (u.flash > 0) u.flash = Math.max(0, u.flash - dt);
    if (u.recoil > 0) u.recoil = Math.max(0, u.recoil - dt * 40);
    if (u.cooldown > 0) u.cooldown -= dt;
    if (u.immobilized > 0) {
      u.immobilized = Math.max(0, u.immobilized - dt);
      if (u.immobilized === 0 && u.kind === 'vehicle') {
        if (u.team === 'player') showAlert('KETTE NOTDÜRFTIG REPARIERT', 'good', 2200);
        addEffect({ type: 'dust', x: u.x, y: u.y, size: 14, life: .6, maxLife: .6, color: '#8d826a' });
      }
    }
    u.abilityCd.grenade = Math.max(0, u.abilityCd.grenade - dt);
    u.abilityCd.medkit = Math.max(0, u.abilityCd.medkit - dt);
    u.retarget -= dt; u.aiTick -= dt; u.coverTick -= dt;
    u.moving = false;
    if (u.spawnT > .55) continue;

    if (u === game.dcUnit) {
      updateDirectUnit(u, dt);
    } else if (u.team === 'player') {
      playerThink(u, dt);
      moveAlongPath(u, dt);
    } else {
      enemyThink(u, dt);
      moveAlongPath(u, dt);
    }

    // aiming + firing
    updateAimAndFire(u, dt);

    // close cover check
    u.nearCover = defenderCover(u);
    u.inCover = !!u.nearCover;
    if (u.coverTick <= 0) {
      u.coverTick = rnd(2.8, 4.2);
      if (u.kind === 'inf' && !u.inCover && !u.moving && !u.path.length && u.spawnT <= 0) {
        trySeekCover(u);
      }
    }
  }
  resolveUnitCollisions();
  // update visual squad size
  for (const u of game.units) {
    if (u.kind === 'inf') u.members = Math.max(1, Math.ceil((u.hp / u.maxHp) * (u.def.members || 3)));
  }
}

function playerThink(u, dt) {
  if (u.retarget <= 0) {
    u.retarget = rnd(.22, .42);
    if (!targetAlive(u.attackTarget) || (!unitCanSee(u, u.attackTarget) && !unitInRangeLOS(u, u.attackTarget))) {
      u.attackTarget = acquireTarget(u);
    } else if (Math.random() < .2) {
      const nt = acquireTarget(u);
      if (nt && (!u.attackTarget || nt.kind === 'vehicle' && u.def.antiArmor)) u.attackTarget = nt;
    }
  }
  if (u.attackTarget && (!u.attackTarget.alive)) u.attackTarget = null;
  // If an enemy is close and the player is idle, automatically take a firing position.
  if (!u.moving && !u.path.length && u.attackTarget && u.coverTick <= .1 && u.kind === 'inf' && u.team === 'player') {
    // no movement: hold position; cover seeking is handled in updateUnits
  }
}

function unitInRangeLOS(u, t) {
  if (!t || !t.alive) return false;
  const c = targetCenter(t);
  return dist2(u.x, u.y, c.x, c.y) < (u.range * 1.05) ** 2 && !losBlocked(u.x, u.y, c.x, c.y);
}

function enemyThink(u, dt) {
  if (u.aiPassive && !u.attackTarget) {
    // base guard: only engage visible targets, otherwise stay put
    if (u.retarget <= 0) { u.retarget = .5; u.attackTarget = acquireTarget(u); }
    return;
  }
  if (u.aiTick <= 0) {
    u.aiTick = rnd(.9, 1.5);
    if (!targetAlive(u.attackTarget) || (!unitCanSee(u, u.attackTarget) && !unitInRangeLOS(u, u.attackTarget) && u.attackTarget.kind !== 'hq')) {
      u.attackTarget = acquireTarget(u);
    }
    const t = u.attackTarget;
    if (t && t.alive) {
      let leash = null;
      if (u.guardSector && u.guardSector !== 'HQ') {
        const s = game.sectors.find(x => x.id === u.guardSector);
        if (s) leash = { x: s.x, y: s.y };
      }
      const tc = targetCenter(t);
      if (leash && dist(tc.x, tc.y, leash.x, leash.y) > 340) {
        u.attackTarget = null;
        u.path = [];
      } else {
        const d = dist(u.x, u.y, tc.x, tc.y);
        if (d > u.range * .82) {
          if (!u.path.length || u.pathGoal !== t.id) {
            const p = findPath(u.x, u.y, tc.x, tc.y);
            u.path = p; u.pathGoal = t.id;
          }
        } else {
          u.path = [];
        }
      }
    } else {
      let goal = null;
      if (u.guardSector && u.guardSector !== 'HQ') {
        const s = game.sectors.find(x => x.id === u.guardSector);
        if (s && s.owner !== 'enemy') goal = { x: s.x, y: s.y };
        else if (s && dist(u.x, u.y, s.x, s.y) > s.radius * .72) goal = { x: s.x, y: s.y };
      }
      if (!goal) {
        const candidates = game.sectors.filter(s => s.owner === 'player');
        const targetSector = candidates.sort((a, b) => dist(u.x, u.y, a.x, a.y) - dist(u.x, u.y, b.x, b.y))[0];
        if (targetSector) goal = { x: targetSector.x, y: targetSector.y };
        else {
          const ph = game.hqs.find(h => h.team === 'player');
          if (ph) goal = { x: ph.x + ph.w / 2, y: ph.y + ph.h / 2 };
        }
      }
      if (goal && dist(u.x, u.y, goal.x, goal.y) > 70) {
        if (!u.path.length) { u.path = findPath(u.x, u.y, goal.x, goal.y); u.pathGoal = 'obj'; }
      } else {
        u.path = [];
      }
    }
  }
}

function moveAlongPath(u, dt) {
  if (!u.path.length) { u.moving = false; return; }
  if (u.immobilized > 0 && u.kind === 'vehicle') { u.moving = false; return; }
  const node = u.path[0];
  const d = dist(u.x, u.y, node.x, node.y);
  if (d < 9) {
    u.path.shift();
    if (!u.path.length) {
      u.moveTarget = null;
      if (u.autoCover) {
        u.autoCover = false;
        u.coverTick = 2;
      }
    }
    return;
  }
  const speed = u.def.speed * (STANCES[u.stance]?.speed || 1);
  const step = Math.min(speed * dt, d);
  const a = angleTo(u.x, u.y, node.x, node.y);
  const nx = u.x + Math.cos(a) * step, ny = u.y + Math.sin(a) * step;
  if (!isBlockedPoint(nx, ny, u.radius * .55)) { u.x = nx; u.y = ny; }
  else if (!isBlockedPoint(nx, u.y, u.radius * .55)) u.x = nx;
  else if (!isBlockedPoint(u.x, ny, u.radius * .55)) u.y = ny;
  else {
    u.path = [];
    u.stuckT = (u.stuckT || 0) + dt;
    if (u.stuckT > 1.2) { u.stuckT = 0; const t = u.moveTarget || node; u.path = findPath(u.x, u.y, t.x, t.y); }
  }
  u.moving = true;
  u.vx = Math.cos(a) * speed; u.vy = Math.sin(a) * speed;
  u.angle = rotateToward(u.angle, a, (u.kind === 'vehicle' ? 2.4 : 5.5) * dt);
  u.walkPhase += step * .18;
}

function updateAimAndFire(u, dt) {
  const target = u.attackTarget;
  let aim = u.angle;
  if (target && target.alive) {
    const tc = targetCenter(target);
    aim = angleTo(u.x, u.y, tc.x, tc.y);
    if (u.kind === 'inf') {
      if (!u.moving || dist(u.x, u.y, tc.x, tc.y) < u.range * .8) u.angle = rotateToward(u.angle, aim, 7 * dt);
    } else {
      u.turret = rotateToward(u.turret, aim, 2.8 * dt);
    }
  } else if (u.kind === 'vehicle') {
    if (u.moving) u.turret = rotateToward(u.turret, u.angle, 1.1 * dt);
  } else if (u.moving) {
    // body faces movement already
  }
  if (target && target.alive) {
    const tc = targetCenter(target);
    const inRange = dist2(u.x, u.y, tc.x, tc.y) < u.range * u.range;
    if (inRange && !losBlocked(u.x, u.y, tc.x, tc.y)) tryFire(u, target);
  } else if (u.cooldown <= 0 && u.retarget <= 0) {
    u.retarget = .3;
    const t = acquireTarget(u);
    if (t) u.attackTarget = t;
  }
}

function trySeekCover(u) {
  if (u.attackTarget && !u.attackTarget.alive) u.attackTarget = null;
  const threat = u.attackTarget && u.attackTarget.alive ? u.attackTarget : null;
  if (!threat) return;
  const tc = targetCenter(threat);
  let best = null, bd = Infinity;
  for (const c of game.covers) {
    if (c.destroyed) continue;
    const d = pointRectDist(u.x, u.y, c) + dist(c.x + c.w / 2, c.y + c.h / 2, u.x, u.y) * .35;
    if (pointRectDist(u.x, u.y, c) < 190 && d < bd) { bd = d; best = c; }
  }
  if (!best) return;
  const spot = coverSpot(best, tc.x, tc.y);
  if (dist(u.x, u.y, spot.x, spot.y) < 20) return;
  u.path = findPath(u.x, u.y, spot.x, spot.y);
  u.autoCover = true;
  u.pathGoal = 'cover';
}

function updateDirectUnit(u, dt) {
  if (!u.alive) { exitDirectControl(); return; }
  const j = game.joystick;
  const mag = Math.hypot(j.x, j.y);
  const blockedByTrack = u.immobilized > 0 && u.kind === 'vehicle';
  if (mag > .08 && !blockedByTrack) {
    const speed = u.def.speed * (u.stance === 2 ? .65 : 1);
    const a = Math.atan2(j.y, j.x);
    const step = speed * Math.min(1, mag) * dt;
    const nx = u.x + Math.cos(a) * step, ny = u.y + Math.sin(a) * step;
    if (!isBlockedPoint(nx, ny, u.radius * .55)) { u.x = nx; u.y = ny; }
    else if (!isBlockedPoint(nx, u.y, u.radius * .55)) u.x = nx;
    else if (!isBlockedPoint(u.x, ny, u.radius * .55)) u.y = ny;
    u.angle = rotateToward(u.angle, a, (u.kind === 'vehicle' ? 3.3 : 8) * dt);
    u.moving = true;
    u.walkPhase += step * .2;
    u.vx = Math.cos(a) * speed; u.vy = Math.sin(a) * speed;
  }
  if (blockedByTrack) { u.moving = false; u.vx = 0; u.vy = 0; }
  // aim at visible enemy
  if (!u.attackTarget || !u.attackTarget.alive || !unitCanSee(u, u.attackTarget)) {
    u.attackTarget = acquireTarget(u);
  }
  const t = u.attackTarget;
  if (t && t.alive) {
    const tc = targetCenter(t);
    const a = angleTo(u.x, u.y, tc.x, tc.y);
    if (u.kind === 'vehicle') u.turret = rotateToward(u.turret, a, 3.3 * dt);
    else if (!u.moving) u.angle = rotateToward(u.angle, a, 8 * dt);
    if (game.dcFire && validCombatTarget(u, t)) tryFire(u, t);
  } else if (u.kind === 'vehicle') {
    u.turret = rotateToward(u.turret, u.angle, 2.2 * dt);
  }
}

function resolveUnitCollisions() {
  const alive = game.units.filter(u => u.alive);
  for (let i = 0; i < alive.length; i++) {
    const a = alive[i];
    for (let j = i + 1; j < alive.length; j++) {
      const b = alive[j];
      const d = dist(a.x, a.y, b.x, b.y);
      const min = a.radius + b.radius - 3;
      if (d > 0 && d < min) {
        const push = (min - d) * .5;
        const nx = (b.x - a.x) / d, ny = (b.y - a.y) / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
  for (const u of alive) resolveBuildingCollision(u);
}
function resolveBuildingCollision(u) {
  for (const b of BUILDINGS) {
    if (!rectsOverlap({ x: u.x - u.radius, y: u.y - u.radius, w: u.radius * 2, h: u.radius * 2 }, b)) continue;
    const pad = u.radius * .55;
    const left = u.x - (b.x - pad), right = (b.x + b.w + pad) - u.x;
    const top = u.y - (b.y - pad), bottom = (b.y + b.h + pad) - u.y;
    const m = Math.min(left, right, top, bottom);
    if (m === left) u.x = b.x - pad;
    else if (m === right) u.x = b.x + b.w + pad;
    else if (m === top) u.y = b.y - pad;
    else u.y = b.y + b.h + pad;
  }
  u.x = clamp(u.x, 20, WORLD.w - 20);
  u.y = clamp(u.y, 20, WORLD.h - 20);
}

/* ------------------------------- effects --------------------------------- */
function updateEffects(dt) {
  for (const e of game.effects) {
    e.life -= dt;
    if (e.type === 'grenade') {
      const t = 1 - e.life / e.maxLife;
      e.x = lerp(e.sx, e.tx, clamp(t, 0, 1));
      e.y = lerp(e.sy, e.ty, clamp(t, 0, 1));
      e.z = Math.sin(clamp(t, 0, 1) * Math.PI) * 55;
      if (e.life <= 0 && !e.exploded) {
        e.exploded = true;
        explode(e.tx, e.ty, 92, 92, e.team, e.source, 1.1);
        addEffect({ type: 'ring', x: e.tx, y: e.ty, radius: 110, life: .7, maxLife: .7, color: '#ffd08a' });
      }
    } else if (e.type === 'spark') {
      e.x += e.vx * dt; e.y += e.vy * dt;
      e.vy += 120 * dt;
    } else if (e.type === 'smoke') {
      e.x += (e.vx || 0) * dt; e.y += (e.vy || 0) * dt - (e.rise || 0) * dt;
    } else if (e.type === 'dust') {
      e.x += (e.vx || 0) * dt; e.y += (e.vy || 0) * dt;
    }
  }
  game.effects = game.effects.filter(e => e.life > 0 || (e.type === 'grenade' && !e.exploded && e.life > -.1));
  if (game.effects.length > 700) game.effects.splice(0, game.effects.length - 700);
  game.shake = Math.max(0, game.shake - dt * 20);
}

/* -------------------------------- waves ---------------------------------- */
function updateWaves(dt) {
  game.nextWave -= dt;
  if (game.nextWave <= 0) {
    spawnEnemyWave();
    game.nextWave = Math.max(32, 50 - game.time / 70);
  }
}

function spawnEnemyWave() {
  const enemyCount = game.units.filter(u => u.alive && u.team === 'enemy').length;
  if (enemyCount > 21) return;
  game.waveIndex++;
  const i = game.waveIndex;
  const types = i === 1 ? ['rifle', 'at'] : i === 2 ? ['rifle', 'mg', 'ifv'] : i % 3 === 0 ? ['rifle', 'at', 'tank'] : ['rifle', 'ifv', 'rifle'];
  const spawns = [...ENEMY_SPAWNS];
  for (let k = 0; k < types.length; k++) {
    const s = spawns[(k + i) % spawns.length];
    const u = spawnUnit('enemy', types[k], s.x + rnd(-15, 15), s.y + rnd(-15, 15));
    u.guardSector = null;
    u.aiPassive = false;
  }
  showAlert('FEINDLICHE VERSTÄRKUNG IM ANMARSCH', 'enemy', 4000);
  SFX.alarm();
}

/* ------------------------------- abilities -------------------------------- */
function throwGrenade(u, x, y) {
  if (!u || !u.alive || u.kind !== 'inf') return false;
  if (u.abilityCd.grenade > 0) { showAlert(`GRANATE BEREIT IN ${Math.ceil(u.abilityCd.grenade)}s`, '', 1800); return false; }
  const d = dist(u.x, u.y, x, y);
  if (d > 430) { showAlert('ZIEL AUSSER REICHWEITE', 'enemy', 1800); SFX.click(); return false; }
  u.abilityCd.grenade = u.abilityMax.grenade;
  addEffect({ type: 'grenade', x: u.x, y: u.y, sx: u.x, sy: u.y, tx: x, ty: y, z: 0, life: .95, maxLife: .95, team: u.team, source: u });
  addEffect({ type: 'ring', x, y, radius: 48, life: .5, maxLife: .5, color: '#ffb56d' });
  SFX.tone(380, .08, .04, 'square', 160);
  return true;
}

function useMedkit() {
  const u = game.selected;
  if (!u || !u.alive) return;
  if (u.kind !== 'inf') { showAlert('MEDKIT NUR FÜR INFANTERIE', '', 1800); return; }
  if (u.abilityCd.medkit > 0) { showAlert(`MEDKIT BEREIT IN ${Math.ceil(u.abilityCd.medkit)}s`, '', 1700); return; }
  if (u.hp >= u.maxHp - 2) { showAlert('EINHEIT NICHT VERWUNDET', '', 1700); return; }
  const heal = Math.min(72, u.maxHp - u.hp);
  u.hp += heal;
  u.abilityCd.medkit = u.abilityMax.medkit;
  addEffect({ type: 'ring', x: u.x, y: u.y, radius: 28, life: .8, maxLife: .8, color: '#8df0b1' });
  for (let i = 0; i < 7; i++) addEffect({ type: 'spark', x: u.x + rnd(-10, 10), y: u.y + rnd(-10, 10), vx: rnd(-8, 8), vy: rnd(-35, -10), life: .7, maxLife: .7, color: '#a0ffc1' });
  addEffect({ type: 'text', x: u.x, y: u.y - 22, text: `+${Math.round(heal)} HP`, color: '#98ffc4', life: 1, maxLife: 1 });
  SFX.radio();
  showAlert('VERBANDKASTEN ANGEWENDET', 'good', 2000);
}

function cycleStance() {
  const u = game.selected;
  if (!u || !u.alive) return;
  if (u.kind !== 'inf') { showAlert('HALTUNG NUR FÜR INFANTERIE', '', 1700); return; }
  u.stance = (u.stance + 1) % STANCES.length;
  SFX.click();
  addEffect({ type: 'ring', x: u.x, y: u.y, radius: 20, life: .4, maxLife: .4, color: '#ffd298' });
}

/* --------------------------------- update -------------------------------- */
function updateGame(dt) {
  game.time += dt;
  game.cp = Math.min(game.maxCp, game.cp + commandRate() * dt);
  for (const type of CARD_ORDER) game.cardCd[type] = Math.max(0, (game.cardCd[type] || 0) - dt);
  updateSectors(dt);
  updateUnits(dt);
  updateProjectiles(dt);
  updateEffects(dt);
  updateWaves(dt);
  updateVisibility();
  game.shake = Math.max(0, game.shake - dt * 6);
  updateCamera(dt);
}

function updateMenu(dt) {
  game.time += dt;
  game.menuT += dt;
  game.cam.x = 1500 + Math.sin(game.menuT * .055) * 300;
  game.cam.y = 1000 + Math.cos(game.menuT * .04) * 155;
  game.cam.zoom = .55 + Math.sin(game.menuT * .03) * .03;
  for (const e of game.effects) e.life -= dt;
  game.effects = game.effects.filter(e => e.life > 0);
  updateEffects(dt);
}

/* --------------------------------- camera -------------------------------- */
function clampCamera() {
  const halfW = W / (2 * game.cam.zoom), halfH = H / (2 * game.cam.zoom);
  if (halfW * 2 >= WORLD.w) game.cam.x = WORLD.w / 2;
  else game.cam.x = clamp(game.cam.x, halfW, WORLD.w - halfW);
  if (halfH * 2 >= WORLD.h) game.cam.y = WORLD.h / 2;
  else game.cam.y = clamp(game.cam.y, halfH, WORLD.h - halfH);
}

function updateCamera(dt) {
  if (game.dcUnit && game.dcUnit.alive) {
    const u = game.dcUnit;
    const targetX = u.x + Math.cos(u.angle) * 35 / game.cam.zoom * .18;
    const targetY = u.y + Math.sin(u.angle) * 35 / game.cam.zoom * .18;
    game.cam.x = lerp(game.cam.x, targetX, clamp(dt * 3.4, 0, 1));
    game.cam.y = lerp(game.cam.y, targetY, clamp(dt * 3.4, 0, 1));
  } else if (game.camTarget) {
    game.cam.x = lerp(game.cam.x, game.camTarget.x, clamp(dt * 4, 0, 1));
    game.cam.y = lerp(game.cam.y, game.camTarget.y, clamp(dt * 4, 0, 1));
    if (dist(game.cam.x, game.cam.y, game.camTarget.x, game.camTarget.y) < 4) game.camTarget = null;
  }
  // keyboard camera panning
  const speed = 550 / game.cam.zoom * dt;
  if (keys.has('KeyW') || keys.has('ArrowUp')) game.cam.y -= speed;
  if (keys.has('KeyS') || keys.has('ArrowDown')) game.cam.y += speed;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) game.cam.x -= speed;
  if (keys.has('KeyD') || keys.has('ArrowRight')) game.cam.x += speed;
  clampCamera();
}

/* -------------------------------- helpers -------------------------------- */
function selectUnit(u) {
  for (const x of game.units) x.selected = false;
  game.selected = u;
  if (u) {
    u.selected = true;
    if (game.dcUnit && game.dcUnit !== u) exitDirectControl();
  } else if (game.dcUnit) exitDirectControl();
}
function exitDirectControl() {
  if (game.dcUnit) game.dcUnit.direct = false;
  game.dcUnit = null;
  game.dcFire = false;
  game.joystick = { x: 0, y: 0 };
  UI.directLayers.classList.add('is-hidden');
  UI.directBtn.classList.remove('active');
  UI.joyKnob.style.transform = '';
  UI.fireBtn.classList.remove('firing');
}
function enterDirectControl() {
  const u = game.selected;
  if (!u || !u.alive || u.team !== 'player') { showAlert('EINHEIT AUSWÄHLEN', '', 1700); return; }
  if (game.dcUnit === u) { exitDirectControl(); return; }
  exitDirectControl();
  game.dcUnit = u;
  u.direct = true;
  u.path = [];
  u.moveTarget = null;
  game.targetMode = null;
  game.cam.zoom = clamp(Math.max(game.cam.zoom, W < 900 ? .78 : .9), .5, 1.25);
  UI.directLayers.classList.remove('is-hidden');
  UI.directBtn.classList.add('active');
  updateAbilityUI();
  showAlert('DIRECT CONTROL AKTIV · JOYSTICK + FEUER', 'good', 3200);
  SFX.radio();
}
function toggleDirectControl() {
  if (game.dcUnit) exitDirectControl();
  else enterDirectControl();
}
function toggleGrenadeMode() {
  const u = game.selected;
  if (!u || !u.alive) return;
  if (u.kind !== 'inf') { showAlert('GRANATE NUR FÜR INFANTERIE', '', 1700); return; }
  if (u.abilityCd.grenade > 0) { showAlert(`GRANATE BEREIT IN ${Math.ceil(u.abilityCd.grenade)}s`, '', 1700); return; }
  game.targetMode = game.targetMode === 'grenade' ? null : 'grenade';
  SFX.click();
  updateAbilityUI();
}
function issueMove(u, x, y) {
  if (!u || !u.alive) return;
  let target = nearestOpen(x, y);
  // Automatic cover: if the destination is near a cover, use the protected side.
  let bestCover = null, bestD = Infinity;
  for (const c of game.covers) {
    if (c.destroyed) continue;
    const d = pointRectDist(target.x, target.y, c);
    if (d < 82 && d < bestD) { bestD = d; bestCover = c; }
  }
  if (bestCover) {
    const spot = coverSpot(bestCover, u.x, u.y);
    target = spot;
  }
  u.path = findPath(u.x, u.y, target.x, target.y);
  u.moveTarget = target;
  u.attackTarget = null;
  u.autoCover = false;
  u.pathGoal = 'move';
  addEffect({ type: 'marker', x: target.x, y: target.y, life: .8, maxLife: .8, color: u.team === 'player' ? FRIENDLY : ENEMY });
  SFX.click();
}
function orderAttack(u, target) {
  if (!u || !u.alive || !target) return;
  u.attackTarget = target;
  u.moveTarget = null;
  const tc = targetCenter(target);
  const d = dist(u.x, u.y, tc.x, tc.y);
  if (d > u.range * .9) {
    u.path = findPath(u.x, u.y, tc.x, tc.y);
    u.pathGoal = 'attack';
  } else { u.path = []; }
  addEffect({ type: 'marker', x: tc.x, y: tc.y, life: .7, maxLife: .7, color: ENEMY });
  SFX.radio();
}
