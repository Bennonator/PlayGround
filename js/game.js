/* =========================================================================
   ASCHENFRONT — boot, input, render loop
   ========================================================================= */
'use strict';

const keys = new Set();
let lastFrame = performance.now();
let lastUI = 0;
let portraitAutoPause = false;
let endToken = 0;

/* --------------------------------- canvas -------------------------------- */
function resizeCanvas() {
  W = Math.max(320, innerWidth);
  H = Math.max(240, innerHeight);
  const maxDPR = matchMedia('(pointer: coarse)').matches ? 1.5 : 2;
  DPR = Math.min(window.devicePixelRatio || 1, maxDPR);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  fogCanvas.width = Math.ceil(W);
  fogCanvas.height = Math.ceil(H);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  clampCamera();
  if (H > W && game.state === 'playing') {
    portraitAutoPause = true;
    pauseGame();
  } else if (W > H && portraitAutoPause && game.state === 'paused') {
    portraitAutoPause = false;
    resumeGame();
  }
}
window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 180));

/* -------------------------------- lifecycle ------------------------------ */
function startGame() {
  SFX.init();
  SFX.deploy();
  hideStart();
  hidePause();
  hideHelp();
  UI.endOverlay.classList.add('is-hidden');
  endToken++;
  resetGame();
  game.state = 'playing';
  lastFrame = performance.now();
  selectUnit(game.units[0]);
  updateHUD(0, performance.now());
  setTimeout(() => {
    if (game.state !== 'playing') return;
    showAlert('ZIEL: FEINDLICHES HQ ZERSTÖREN', 'enemy', 4600);
    setTimeout(() => {
      if (game.state !== 'playing') return;
      showAlert('VERSTÄRKUNG ÜBER DIE LEISTE ANFORDERN', '', 4200);
    }, 1800);
  }, 300);
  setTimeout(() => {
    if (game.state !== 'playing' || game.time < 2) return;
    showAlert('1 FINGER KAMERA · 2 FINGER ZOOM · TIPPEN BEFEHL', '', 3900);
  }, 5200);
}
function pauseGame() {
  if (game.state !== 'playing') return;
  game.state = 'paused';
  showPause();
  SFX.click();
}
function resumeGame() {
  if (game.state !== 'paused') return;
  game.state = 'playing';
  hidePause();
  hideHelp();
  lastFrame = performance.now();
  SFX.click();
}
function togglePause() {
  if (game.state === 'playing') pauseGame();
  else if (game.state === 'paused') resumeGame();
}
function endGame(victory) {
  if (game.state === 'ended') return;
  game.state = 'ended';
  exitDirectControl();
  game.targetMode = null;
  UI.targetHint.classList.add('is-hidden');
  SFX.alarm();
  const token = ++endToken;
  const stats = {
    time: game.time,
    kills: game.kills,
    lost: game.lost,
    sectors: game.sectors.filter(s => s.owner === 'player').length,
    victory
  };
  setTimeout(() => {
    if (game.state === 'ended' && token === endToken) showEnd(victory, stats);
  }, 900);
}

/* ------------------------------ reinforcement ---------------------------- */
function requestReinforcement(type) {
  if (game.state !== 'playing') return;
  const def = UNIT_DEFS[type];
  if (!def) return;
  if ((game.cardCd[type] || 0) > 0) {
    showAlert(`VERSTÄRKUNG BEREIT IN ${Math.ceil(game.cardCd[type])}s`, '', 1600);
    return;
  }
  if (game.cp < def.cost) {
    showAlert('NICHT GENUG KOMMANDOPUNKTE', 'enemy', 1800);
    SFX.tone(140, .12, .04, 'square', -30);
    return;
  }
  const own = game.units.filter(u => u.alive && u.team === 'player');
  if (own.length >= 14) { showAlert('EINHEITENLIMIT ERREICHT', '', 1700); return; }
  let spawn = PLAYER_SPAWNS[0], best = Infinity;
  for (const s of PLAYER_SPAWNS) {
    let crowd = 0;
    for (const u of own) if (dist(u.x, u.y, s.x, s.y) < 52) crowd++;
    const score = crowd * 100 + dist(s.x, s.y, game.cam.x, game.cam.y) * .05 + rnd(0, 8);
    if (score < best) { best = score; spawn = s; }
  }
  const pos = nearestOpen(spawn.x + rnd(-11, 11), spawn.y + rnd(-11, 11));
  const u = spawnUnit('player', type, pos.x, pos.y);
  u.angle = -Math.PI / 2; u.turret = -Math.PI / 2;
  u.spawnT = 1.1;
  game.cp -= def.cost;
  game.cardCd[type] = def.cd;
  addEffect({ type: 'flare', x: pos.x, y: pos.y, life: 1.1, maxLife: 1.1, color: '#8fffc3' });
  addEffect({ type: 'ring', x: pos.x, y: pos.y, radius: 42, life: .8, maxLife: .8, color: FRIENDLY });
  addEffect({ type: 'text', x: pos.x, y: pos.y - 26, text: def.short, color: '#bff4ff', life: 1.1, maxLife: 1.1 });
  selectUnit(u);
  game.camTarget = { x: u.x, y: u.y };
  SFX.deploy();
  showAlert(`${def.label.toUpperCase()} ANGEFORDERT · -${def.cost} CP`, 'good', 2500);
  updateCards();
  updateSelectedPanel();
}

/* --------------------------------- input --------------------------------- */
const mapPointers = new Map();
let drag = null;
let pinch = null;

function setupInput() {
  canvas.addEventListener('pointerdown', e => {
    if (game.state !== 'playing' || game.dcUnit) return;
    e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    mapPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (mapPointers.size === 1) {
      drag = { lastX: e.clientX, lastY: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0, t: performance.now() };
      pinch = null;
      game.pointerWorld = screenToWorld(e.clientX, e.clientY);
    } else if (mapPointers.size === 2) {
      const pts = [...mapPointers.values()];
      const mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2;
      pinch = {
        d: Math.max(30, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)),
        midX: mx, midY: my, zoom: game.cam.zoom,
        anchor: screenToWorld(mx, my)
      };
      if (drag) drag.moved += 20;
    }
  });
  canvas.addEventListener('pointermove', e => {
    if (game.state !== 'playing') return;
    if (game.targetMode) game.pointerWorld = screenToWorld(e.clientX, e.clientY);
    if (!mapPointers.has(e.pointerId)) return;
    e.preventDefault();
    mapPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (mapPointers.size >= 2 && pinch) {
      const pts = [...mapPointers.values()];
      const mX = (pts[0].x + pts[1].x) / 2, mY = (pts[0].y + pts[1].y) / 2;
      const d = Math.max(30, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
      const nz = clamp(pinch.zoom * (d / pinch.d), .48, 1.46);
      game.cam.zoom = nz;
      game.cam.x = pinch.anchor.x - (mX - W / 2) / nz;
      game.cam.y = pinch.anchor.y - (mY - H / 2) / nz;
      clampCamera();
      if (drag) drag.moved += 30;
    } else if (mapPointers.size === 1 && drag) {
      const dx = e.clientX - drag.lastX, dy = e.clientY - drag.lastY;
      drag.lastX = e.clientX; drag.lastY = e.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      game.cam.x -= dx / game.cam.zoom;
      game.cam.y -= dy / game.cam.zoom;
      game.camTarget = null;
      clampCamera();
    }
  });
  const endPointer = e => {
    if (!mapPointers.has(e.pointerId)) return;
    const wasSingle = mapPointers.size === 1;
    mapPointers.delete(e.pointerId);
    if (e.type === 'pointerup' && wasSingle && drag && !pinch && drag.moved < 12 && performance.now() - drag.t < 650) {
      const w = screenToWorld(e.clientX, e.clientY);
      handleWorldTap(w.x, w.y);
    }
    if (mapPointers.size < 2) pinch = null;
    if (mapPointers.size === 0) drag = null;
    else if (mapPointers.size === 1) {
      const p = [...mapPointers.values()][0];
      drag = { lastX: p.x, lastY: p.y, sx: p.x, sy: p.y, moved: 40, t: performance.now() };
    }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('wheel', e => {
    if (game.state !== 'playing') return;
    e.preventDefault();
    zoomAt(e.clientX, e.clientY, e.deltaY > 0 ? .9 : 1.1);
  }, { passive: false });

  setupDirectInput();
  window.addEventListener('keydown', e => {
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
}
function zoomAt(mx, my, factor) {
  const before = screenToWorld(mx, my);
  game.cam.zoom = clamp(game.cam.zoom * factor, .48, 1.46);
  const after = screenToWorld(mx, my);
  game.cam.x += before.x - after.x;
  game.cam.y += before.y - after.y;
  clampCamera();
}

function pickUnitAt(wx, wy) {
  let friendly = null, enemy = null, bf = Infinity, be = Infinity;
  const pickR = Math.max(22, 22 / game.cam.zoom);
  for (const u of game.units) {
    if (!u.alive) continue;
    const d = dist(wx, wy, u.x, u.y);
    if (d > u.radius + pickR) continue;
    if (u.team === 'player' && d < bf) { bf = d; friendly = u; }
    else if (u.team === 'enemy' && game.visibleEnemies.has(u.id) && d < be) { be = d; enemy = u; }
  }
  return friendly || enemy;
}

function enemyHQAt(wx, wy) {
  const hq = game.hqs.find(h => h.team === 'enemy' && h.alive);
  if (hq && pointInRect(wx, wy, hq, 12)) return hq;
  return null;
}

function handleWorldTap(wx, wy) {
  const w = { x: clamp(wx, 0, WORLD.w), y: clamp(wy, 0, WORLD.h) };
  game.pointerWorld = w;
  if (game.targetMode === 'grenade') {
    const u = game.selected;
    if (u && u.alive) {
      if (throwGrenade(u, w.x, w.y)) {
        game.targetMode = null;
        updateAbilityUI();
      }
    }
    return;
  }
  const picked = pickUnitAt(w.x, w.y);
  if (picked && picked.team === 'player') {
    selectUnit(picked);
    if (game.dcUnit && game.dcUnit !== picked) {
      exitDirectControl();
    }
    SFX.click();
    return;
  }
  if (picked && picked.team === 'enemy') {
    const u = game.selected;
    if (u && u.alive) { orderAttack(u, picked); showAlert('ANGRIFFSBEFEHL', '', 1400); }
    else showAlert('EIGENE EINHEIT AUSWÄHLEN', '', 1600);
    return;
  }
  const ehq = enemyHQAt(w.x, w.y);
  if (ehq) {
    const u = game.selected;
    if (u && u.alive) { orderAttack(u, ehq); showAlert('ZIEL: FEINDLICHES HQ', 'enemy', 1700); }
    return;
  }
  const u = game.selected;
  if (!u) { showAlert('EINHEIT ANTIPPEN ZUM AUSWÄHLEN', '', 1800); return; }
  if (u.kind === 'vehicle' && !uCanPath(u, w.x, w.y)) {
    showAlert('KEIN FAHRWEG', '', 1300);
  }
  issueMove(u, w.x, w.y);
}
function uCanPath(u, x, y) {
  const p = nearestOpen(x, y);
  return !!p;
}

/* ---------------------------- direct control ----------------------------- */
function setupDirectInput() {
  let joyId = null;
  const startJoy = e => {
    if (!game.dcUnit || game.state !== 'playing') return;
    e.preventDefault(); e.stopPropagation();
    joyId = e.pointerId;
    UI.joystickZone.setPointerCapture?.(e.pointerId);
    updateJoy(e);
  };
  const moveJoy = e => {
    if (e.pointerId !== joyId) return;
    e.preventDefault();
    updateJoy(e);
  };
  const updateJoy = e => {
    const r = UI.joystickZone.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const max = r.width * .34;
    const len = Math.hypot(dx, dy);
    if (len > max) { dx = dx / len * max; dy = dy / len * max; }
    game.joystick = { x: dx / max, y: dy / max };
    UI.joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  const endJoy = e => {
    if (e.pointerId !== joyId) return;
    joyId = null;
    game.joystick = { x: 0, y: 0 };
    UI.joyKnob.style.transform = 'translate(0px, 0px)';
  };
  UI.joystickZone.addEventListener('pointerdown', startJoy);
  UI.joystickZone.addEventListener('pointermove', moveJoy);
  UI.joystickZone.addEventListener('pointerup', endJoy);
  UI.joystickZone.addEventListener('pointercancel', endJoy);

  const fireStart = e => {
    if (!game.dcUnit || game.state !== 'playing') return;
    e.preventDefault(); e.stopPropagation();
    game.dcFire = true;
    UI.fireBtn.classList.add('firing');
    UI.fireBtn.setPointerCapture?.(e.pointerId);
    SFX.click();
  };
  const fireEnd = e => {
    game.dcFire = false;
    UI.fireBtn.classList.remove('firing');
  };
  UI.fireBtn.addEventListener('pointerdown', fireStart);
  UI.fireBtn.addEventListener('pointerup', fireEnd);
  UI.fireBtn.addEventListener('pointercancel', fireEnd);
  window.addEventListener('pointerup', () => {
    if (!game.dcUnit) return;
    game.dcFire = false;
    UI.fireBtn.classList.remove('firing');
  });
}

/* -------------------------------- rendering ------------------------------ */
function applyCamera(shakeX = 0, shakeY = 0) {
  ctx.translate(W / 2 + shakeX, H / 2 + shakeY);
  ctx.scale(game.cam.zoom, game.cam.zoom);
  ctx.translate(-game.cam.x, -game.cam.y);
}

function drawProjectiles() {
  for (const p of game.projectiles) {
    if (p.type === 'autocannon') continue;
    const trail = p.type === 'shell' ? 22 : 16;
    const a = p.angle;
    const col = p.team === 'player' ? '#dff8ff' : '#ffd0a3';
    ctx.strokeStyle = hexA(col, .8); ctx.lineWidth = p.type === 'shell' ? 2.4 : 1.8;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - Math.cos(a) * trail, p.y - Math.sin(a) * trail); ctx.stroke();
    ctx.fillStyle = '#fff0c8';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.type === 'shell' ? 2.4 : 1.6, 0, TAU); ctx.fill();
    if (p.type === 'rocket') {
      ctx.strokeStyle = 'rgba(200,200,190,.28)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(p.x - Math.cos(a) * 16, p.y - Math.sin(a) * 16); ctx.lineTo(p.x - Math.cos(a) * 36, p.y - Math.sin(a) * 36); ctx.stroke();
    }
  }
}

function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#05080a';
  ctx.fillRect(0, 0, W, H);

  const shake = game.shake;
  const shx = shake ? rnd(-shake, shake) : 0;
  const shy = shake ? rnd(-shake, shake) : 0;
  ctx.save();
  applyCamera(shx, shy);
  ctx.drawImage(bgCanvas, 0, 0);
  drawDecals();
  drawFireSmoke();

  if (game.state !== 'menu') {
    for (const s of game.sectors) drawSector(s);
    for (const c of game.covers) drawCover(c);
    for (const h of game.hqs) drawHqSafe(h);
    const visibleUnits = game.units.filter(u => u.alive && (u.team === 'player' || game.visibleEnemies.has(u.id)));
    visibleUnits.sort((a, b) => a.y - b.y);
    for (const u of visibleUnits) drawUnit(u);
    drawProjectiles();
    drawParticles();
  } else {
    for (const s of game.sectors) drawSector(s);
    for (const c of game.covers) drawCover(c);
    for (const h of game.hqs) drawHqSafe(h);
    drawParticles();
  }
  ctx.restore();

  if (game.state !== 'menu') {
    drawFog();
    // Above fog: friendly selection and world-space ability UI
    ctx.save();
    applyCamera();
    drawAbilityRange();
    drawWorldMarkers();
    for (const u of game.units) {
      if (u.alive && u.team === 'player') {
        if (u.selected) drawSelectionRing(u);
        if (u.coverFlash > 0) { u.coverFlash -= .016; }
      }
    }
    ctx.restore();
    for (const u of game.units) {
      if (!u.alive) continue;
      if (u.team === 'enemy' && !game.visibleEnemies.has(u.id)) continue;
      drawUnitOverlay(u);
    }
    drawTargetIndicators();
    updateReticle();
    // screen tint
    const g = ctx.createRadialGradient(W * .5, H * .48, Math.min(W, H) * .18, W * .5, H * .5, Math.max(W, H) * .72);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.7, 'rgba(0,0,0,.05)'); g.addColorStop(1, 'rgba(0,0,0,.28)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
}
function drawHqSafe(h) {
  if (!h.alive) return;
  drawHQ(h);
}
function updateReticle() {
  const el = UI.reticle;
  if (!el) return;
  const u = game.dcUnit;
  const t = u && u.alive ? u.attackTarget : null;
  if (t && t.alive) {
    const c = targetCenter(t);
    const sp = worldToScreen(c.x, c.y);
    if (sp.x > -30 && sp.x < W + 30 && sp.y > -30 && sp.y < H + 30) {
      el.style.left = `${sp.x}px`;
      el.style.top = `${sp.y}px`;
      el.classList.remove('is-hidden');
      return;
    }
  }
  el.classList.add('is-hidden');
}

/* ---------------------------------- loop --------------------------------- */
function frame(now) {
  const dt = Math.min(.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (game.state === 'playing') updateGame(dt);
  else if (game.state === 'menu') updateMenu(dt);
  else if (game.state === 'paused' || game.state === 'ended') {
    game.time += 0;
    game.shake = Math.max(0, game.shake - dt * 8);
  }
  render();
  if (game.state !== 'menu' && now - lastUI > 85) {
    updateHUD(dt, now);
    lastUI = now;
  }
  requestAnimationFrame(frame);
}

/* ---------------------------------- boot --------------------------------- */
let booted = false;
function boot() {
  if (booted) return;
  booted = true;
  resizeCanvas();
  buildBackground();
  buildNav();
  setupWorld();
  game.state = 'menu';
  game.cam = { x: 1480, y: 1000, zoom: .56 };
  game.menuT = 0;
  buildCards();
  attachUI();
  setupInput();
  showStart();
  updateHUD(0, performance.now());
  requestAnimationFrame(frame);
  // expose a tiny test surface for automated play checks
  window.__ASCHENFRONT__ = { game, startGame, resetGame, spawnUnit, selectUnit, issueMove, requestReinforcement, explode, enterDirectControl, exitDirectControl };
}

document.addEventListener('DOMContentLoaded', boot);
if (document.readyState !== 'loading') boot();
