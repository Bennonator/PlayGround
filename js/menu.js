/* =========================================================================
   ASCHENFRONT — main menu, mission planning, arsenal and settings
   ========================================================================= */
'use strict';

const Menu = {
  visible: false,
  view: 'main',
  selectedMission: MISSIONS[0].id,
  arsenalCat: 'infantry',
  arsenalItem: 'rifle',
  sceneT: 0,
  clockT: 0,
  returning: false,
  mapDirty: true,
  sceneW: 0,
  sceneH: 0
};

const menuEls = {};
let menuSceneCanvas = null, menuSceneCtx = null, menuSceneDPR = 1;
let missionCanvas = null, missionCtx = null, missionDPR = 1;
let arsenalCanvas = null, arsenalCtx = null, arsenalDPR = 1;
let missionMapTransform = { scale: 1, ox: 0, oy: 0 };

const SCENE = {
  embers: [], ash: [], rubble: [], skyline: [], windows: [], fires: [], nextBoom: 2.4, flash: 0,
  init: false
};

/* ------------------------------- boot/menu -------------------------------- */
function initMenu() {
  menuEls.root = document.getElementById('startScreen');
  menuEls.scene = document.getElementById('menuScene');
  menuEls.resume = document.getElementById('resumeBattleBtn');
  menuEls.clock = document.getElementById('menuClock');
  menuEls.viewMain = document.getElementById('viewMain');
  menuEls.viewMissions = document.getElementById('viewMissions');
  menuEls.viewArsenal = document.getElementById('viewArsenal');
  menuEls.viewSettings = document.getElementById('viewSettings');
  menuEls.markers = document.getElementById('missionMarkers');
  menuEls.missionList = document.getElementById('missionList');
  menuEls.missionMap = document.getElementById('missionMap');
  menuEls.arsenalRoster = document.getElementById('arsenalRoster');
  menuEls.arsenalStats = document.getElementById('arsenalStats');
  menuEls.arsenalCanvas = document.getElementById('arsenalCanvas');
  menuEls.previewTag = document.getElementById('previewTag');
  menuEls.previewName = document.getElementById('previewName');
  menuEls.previewHint = document.getElementById('previewHint');
  menuEls.arsenalCount = document.getElementById('arsenalCount');

  menuSceneCanvas = menuEls.scene;
  menuSceneCtx = menuSceneCanvas.getContext('2d', { alpha: false });
  missionCanvas = menuEls.missionMap;
  missionCtx = missionCanvas.getContext('2d');
  arsenalCanvas = menuEls.arsenalCanvas;
  arsenalCtx = arsenalCanvas.getContext('2d');

  buildSceneSeed();
  buildMissionUI();
  buildArsenalUI();
  bindMenuEvents();
  syncSettingsUI();
  resizeMenu();
}

function resizeMenu() {
  if (!menuEls.root) return;
  const rect = menuEls.root.getBoundingClientRect();
  const w = Math.max(320, Math.round(rect.width || innerWidth));
  const h = Math.max(240, Math.round(rect.height || innerHeight));
  Menu.sceneW = w; Menu.sceneH = h;
  menuSceneDPR = Math.min(window.devicePixelRatio || 1, 2);
  menuSceneCanvas.width = Math.round(w * menuSceneDPR);
  menuSceneCanvas.height = Math.round(h * menuSceneDPR);
  resizeMissionCanvas(true);
  resizeArsenalCanvas();
  Menu.mapDirty = true;
}

function resizeMissionCanvas(force) {
  if (!missionCanvas) return false;
  const w = missionCanvas.clientWidth, h = missionCanvas.clientHeight;
  if (w < 30 || h < 30) return false;
  missionDPR = Math.min(window.devicePixelRatio || 1, 2);
  const nw = Math.round(w * missionDPR), nh = Math.round(h * missionDPR);
  if (force || missionCanvas.width !== nw || missionCanvas.height !== nh) {
    missionCanvas.width = nw;
    missionCanvas.height = nh;
    Menu.mapDirty = true;
    return true;
  }
  return false;
}

function resizeArsenalCanvas() {
  if (!arsenalCanvas) return false;
  const w = arsenalCanvas.clientWidth, h = arsenalCanvas.clientHeight;
  if (w < 30 || h < 30) return false;
  arsenalDPR = Math.min(window.devicePixelRatio || 1, 2);
  const nw = Math.round(w * arsenalDPR), nh = Math.round(h * arsenalDPR);
  if (arsenalCanvas.width !== nw || arsenalCanvas.height !== nh) {
    arsenalCanvas.width = nw;
    arsenalCanvas.height = nh;
    return true;
  }
  return false;
}

Menu.open = function (returning) {
  Menu.visible = true;
  Menu.returning = !!returning;
  Menu.sceneT = Menu.sceneT || 0;
  menuEls.root.classList.remove('is-hidden');
  document.body.classList.add('menu-open');
  const hud = document.getElementById('hud');
  if (hud) hud.classList.add('is-hidden');
  const canResume = !!returning && typeof game !== 'undefined' && game.state !== 'ended' && game.units && game.units.length > 0;
  menuEls.resume.classList.toggle('is-hidden', !canResume);
  Menu.setView('main');
  updateMenuClock();
  resizeMenu();
  if (typeof SFX !== 'undefined') {
    SFX.muted = !!SETTINGS.muted;
    const sBtn = document.getElementById('soundBtn');
    if (sBtn) sBtn.classList.toggle('muted', SFX.muted);
  }
};

Menu.close = function () {
  Menu.visible = false;
  menuEls.root.classList.add('is-hidden');
  document.body.classList.remove('menu-open');
};

Menu.setView = function (view) {
  Menu.view = view;
  const map = { main: menuEls.viewMain, missions: menuEls.viewMissions, arsenal: menuEls.viewArsenal, settings: menuEls.viewSettings };
  for (const key of Object.keys(map)) map[key].classList.toggle('is-hidden', key !== view);
  if (view === 'missions') {
    updateMissionBrief();
    updateMissionSelection();
    requestAnimationFrame(() => { resizeMissionCanvas(true); Menu.mapDirty = true; });
  } else if (view === 'arsenal') {
    requestAnimationFrame(() => { resizeArsenalCanvas(); });
  } else if (view === 'settings') {
    syncSettingsUI();
  }
  if (typeof SFX !== 'undefined' && SFX.ctx) SFX.click();
};

Menu.update = function (dt) {
  if (!Menu.visible) return;
  Menu.sceneT += dt;
  Menu.clockT -= dt;
  if (Menu.clockT <= 0) { Menu.clockT = 1; updateMenuClock(); }
  SCENE.nextBoom -= dt;
  if (SCENE.nextBoom <= 0) {
    SCENE.nextBoom = rnd(4.5, 10);
    SCENE.flash = 1;
  }
  SCENE.flash = Math.max(0, SCENE.flash - dt * .85);
  drawMenuScene();
  if (Menu.view === 'missions') {
    if (resizeMissionCanvas(false) || Menu.mapDirty) { drawMissionMap(); Menu.mapDirty = false; }
  } else if (Menu.view === 'arsenal') {
    resizeArsenalCanvas();
    drawArsenalPreview();
  }
};

function updateMenuClock() {
  if (!menuEls.clock) return;
  const d = new Date();
  menuEls.clock.textContent = `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

/* ------------------------------- menu events ------------------------------ */
function bindMenuEvents() {
  document.querySelectorAll('[data-menu-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (typeof SFX !== 'undefined') { SFX.init(); SFX.applyVolume(); SFX.click(); }
      const action = btn.dataset.menuAction;
      if (action === 'missions') Menu.setView('missions');
      else if (action === 'arsenal') Menu.setView('arsenal');
      else if (action === 'settings') Menu.setView('settings');
      else if (action === 'back') Menu.setView('main');
      else if (action === 'resume') { if (typeof resumeBattle === 'function') resumeBattle(); }
    });
  });

  document.getElementById('launchMissionBtn').addEventListener('click', () => {
    if (typeof SFX !== 'undefined') { SFX.init(); SFX.deploy(); }
    if (typeof startGame === 'function') startGame(Menu.selectedMission);
  });

  document.querySelectorAll('.arsenal-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      setArsenalCategory(tab.dataset.arsCat);
      if (typeof SFX !== 'undefined' && SFX.ctx) SFX.click();
    });
  });

  const volume = document.getElementById('setVolume');
  const touch = document.getElementById('setTouch');
  const zoom = document.getElementById('setZoom');
  volume.addEventListener('input', () => {
    SETTINGS.volume = clamp(Number(volume.value) / 100, 0, 1);
    if (typeof SFX !== 'undefined') { SFX.init(); SFX.applyVolume(); }
    updateSettingsOutputs();
    saveSettings();
  });
  touch.addEventListener('input', () => {
    SETTINGS.touchSensitivity = Number(touch.value) / 100;
    updateSettingsOutputs(); saveSettings();
  });
  zoom.addEventListener('input', () => {
    SETTINGS.zoomSensitivity = Number(zoom.value) / 100;
    updateSettingsOutputs(); saveSettings();
  });
  document.getElementById('setAudioToggle').addEventListener('click', () => {
    SETTINGS.muted = !SETTINGS.muted;
    if (typeof SFX !== 'undefined') {
      SFX.init();
      SFX.muted = SETTINGS.muted;
      SFX.applyVolume();
      if (!SFX.muted) SFX.click();
    }
    const hudSound = document.getElementById('soundBtn');
    if (hudSound) hudSound.classList.toggle('muted', SETTINGS.muted);
    syncSettingsUI(); saveSettings();
  });
  document.getElementById('setShakeToggle').addEventListener('click', () => {
    SETTINGS.screenShake = !SETTINGS.screenShake;
    syncSettingsUI(); saveSettings();
    if (typeof SFX !== 'undefined' && SFX.ctx) SFX.click();
  });
  document.getElementById('resetSettingsBtn').addEventListener('click', () => {
    Object.assign(SETTINGS, DEFAULT_SETTINGS);
    if (typeof SFX !== 'undefined') {
      SFX.muted = SETTINGS.muted;
      SFX.applyVolume();
      SFX.click();
    }
    const hudSound = document.getElementById('soundBtn');
    if (hudSound) hudSound.classList.toggle('muted', SETTINGS.muted);
    syncSettingsUI(); saveSettings();
  });

  window.addEventListener('resize', () => resizeMenu());
  window.addEventListener('orientationchange', () => setTimeout(resizeMenu, 180));
  window.addEventListener('keydown', (e) => {
    if (!Menu.visible) return;
    if (e.code === 'Escape' && Menu.view !== 'main') Menu.setView('main');
  });
}

/* ------------------------------ mission view ------------------------------ */
function buildMissionUI() {
  menuEls.markers.innerHTML = '';
  menuEls.missionList.innerHTML = '';
  MISSIONS.forEach((m, i) => {
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'mission-pin';
    pin.dataset.mission = m.id;
    pin.innerHTML = `<span class="pin-num">${pad2(i + 1)}</span><b>${m.short}</b>`;
    pin.addEventListener('click', () => selectMission(m.id));
    menuEls.markers.appendChild(pin);

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'mission-list-btn';
    card.dataset.mission = m.id;
    card.innerHTML = `<b>${pad2(i + 1)} · ${m.name}</b><small>${m.difficulty} · ${m.startCp} CP</small>`;
    card.addEventListener('click', () => selectMission(m.id));
    menuEls.missionList.appendChild(card);
  });
}

function selectMission(id) {
  if (!MISSION_BY_ID[id]) return;
  Menu.selectedMission = id;
  Menu.mapDirty = true;
  updateMissionSelection();
  updateMissionBrief();
  if (typeof SFX !== 'undefined' && SFX.ctx) SFX.click();
}

function updateMissionSelection() {
  document.querySelectorAll('[data-mission]').forEach(el => {
    el.classList.toggle('is-selected', el.dataset.mission === Menu.selectedMission);
  });
}

function updateMissionBrief() {
  const m = MISSION_BY_ID[Menu.selectedMission] || MISSIONS[0];
  document.getElementById('briefCode').textContent = m.code;
  const diff = document.getElementById('briefDiff');
  diff.textContent = m.difficulty;
  diff.className = `diff ${m.difficultyClass}`;
  document.getElementById('briefName').textContent = m.name;
  document.getElementById('briefText').textContent = m.briefing;
  document.getElementById('briefCp').textContent = `${m.startCp} CP`;
  document.getElementById('briefEnemies').textContent = m.enemyLabel;
  document.getElementById('briefFriendlies').textContent = m.friendlyLabel;
  document.getElementById('briefObjective').textContent = m.objectiveText;
  document.getElementById('briefTip').textContent = m.tip;
}

function drawMissionMap() {
  if (!missionCtx) return;
  const w = missionCanvas.clientWidth, h = missionCanvas.clientHeight;
  if (w < 30 || h < 30) return;
  resizeMissionCanvas(false);
  const dpr = missionDPR;
  const c = missionCtx;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);

  const scale = Math.min((w - 22) / WORLD.w, (h - 22) / WORLD.h);
  const ox = (w - WORLD.w * scale) / 2;
  const oy = (h - WORLD.h * scale) / 2;
  missionMapTransform = { scale, ox, oy };

  c.fillStyle = '#0a100e';
  c.fillRect(0, 0, w, h);
  // map ground
  const g = c.createLinearGradient(0, oy, 0, oy + WORLD.h * scale);
  g.addColorStop(0, '#18211c');
  g.addColorStop(.48, '#141b17');
  g.addColorStop(1, '#111815');
  c.fillStyle = g;
  c.fillRect(ox, oy, WORLD.w * scale, WORLD.h * scale);

  // grid
  c.save();
  c.strokeStyle = 'rgba(139,168,148,.13)';
  c.lineWidth = 1;
  for (let x = 0; x <= WORLD.w; x += 200) {
    c.beginPath(); c.moveTo(ox + x * scale, oy); c.lineTo(ox + x * scale, oy + WORLD.h * scale); c.stroke();
  }
  for (let y = 0; y <= WORLD.h; y += 200) {
    c.beginPath(); c.moveTo(ox, oy + y * scale); c.lineTo(ox + WORLD.w * scale, oy + y * scale); c.stroke();
  }
  c.restore();

  // roads
  for (const r of ROADS) {
    c.fillStyle = r.main ? 'rgba(95,108,93,.43)' : 'rgba(77,88,77,.32)';
    c.fillRect(ox + (r.x - 6) * scale, oy + (r.y - 6) * scale, (r.w + 12) * scale, (r.h + 12) * scale);
    c.fillStyle = 'rgba(38,48,41,.55)';
    c.fillRect(ox + r.x * scale, oy + r.y * scale, r.w * scale, r.h * scale);
  }

  // buildings
  for (const b of BUILDINGS) {
    c.fillStyle = b.type === 'ruin' ? 'rgba(65,76,64,.78)' : 'rgba(80,91,77,.82)';
    c.fillRect(ox + b.x * scale, oy + b.y * scale, b.w * scale, b.h * scale);
    c.strokeStyle = 'rgba(19,27,22,.75)';
    c.lineWidth = .8;
    c.strokeRect(ox + b.x * scale, oy + b.y * scale, b.w * scale, b.h * scale);
    c.fillStyle = 'rgba(159,177,153,.16)';
    c.fillRect(ox + b.x * scale, oy + b.y * scale, b.w * scale, Math.max(1, 2 * scale));
  }

  // sector rings
  for (const s of SECTOR_DEFS) {
    c.strokeStyle = 'rgba(214,195,142,.42)';
    c.setLineDash([5, 4]);
    c.lineWidth = 1;
    c.beginPath();
    c.arc(ox + s.x * scale, oy + s.y * scale, s.radius * scale, 0, TAU);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = 'rgba(222,211,171,.65)';
    c.font = '700 9px "Barlow Condensed", Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(s.id, ox + s.x * scale, oy + s.y * scale);
  }

  // HQs
  for (const h of HQ_DEFS) {
    const col = h.team === 'player' ? FRIENDLY : ENEMY;
    c.fillStyle = hexA(col, .85);
    c.fillRect(ox + h.x * scale, oy + h.y * scale, Math.max(5, h.w * scale), Math.max(4, h.h * scale));
    c.strokeStyle = hexA(col, .5);
    c.lineWidth = 1;
    c.strokeRect(ox + h.x * scale - 2, oy + h.y * scale - 2, Math.max(5, h.w * scale) + 4, Math.max(4, h.h * scale) + 4);
  }

  // routes
  const own = HQ_DEFS.find(h => h.team === 'player');
  const start = { x: own.x + own.w / 2, y: own.y + own.h / 2 };
  for (const m of MISSIONS) {
    const selected = m.id === Menu.selectedMission;
    const sx = ox + start.x * scale, sy = oy + start.y * scale;
    const tx = ox + m.mapTarget.x * scale, ty = oy + m.mapTarget.y * scale;
    const mx = (sx + tx) / 2 + (ty - sy) * .13;
    const my = (sy + ty) / 2 - (tx - sx) * .13;
    c.strokeStyle = hexA(selected ? AMBER : '#8fa59a', selected ? .85 : .32);
    c.lineWidth = selected ? 2 : 1;
    c.setLineDash(selected ? [7, 5] : [3, 6]);
    c.lineDashOffset = selected ? -Menu.sceneT * 18 : 0;
    c.beginPath();
    c.moveTo(sx, sy);
    c.quadraticCurveTo(mx, my, tx, ty);
    c.stroke();
    c.setLineDash([]);
    // arrow
    const a = angleTo(mx, my, tx, ty);
    c.save(); c.translate(tx, ty); c.rotate(a);
    c.fillStyle = hexA(selected ? AMBER : '#8fa59a', selected ? .9 : .35);
    c.beginPath(); c.moveTo(-6, -4); c.lineTo(0, 0); c.lineTo(-6, 4); c.closePath(); c.fill();
    c.restore();
  }

  // labels and compass rose
  c.fillStyle = 'rgba(167,185,169,.45)';
  c.font = '500 7px "Barlow Condensed", Arial';
  c.textAlign = 'left';
  c.fillText('EIGENE LINIE', ox + 14, oy + WORLD.h * scale - 16);
  c.fillStyle = 'rgba(255,116,98,.45)';
  c.textAlign = 'right';
  c.fillText('FEINDLICHE LINIE', ox + WORLD.w * scale - 14, oy + 16);

  // static map speckle
  const R = mulberry32(1741);
  for (let i = 0; i < 120; i++) {
    c.fillStyle = R() > .5 ? 'rgba(177,193,173,.05)' : 'rgba(0,0,0,.14)';
    c.fillRect(ox + R() * WORLD.w * scale, oy + R() * WORLD.h * scale, 1 + R() * 2, 1 + R() * 2);
  }

  positionMissionPins();
}

function positionMissionPins() {
  if (!menuEls.markers) return;
  const { scale, ox, oy } = missionMapTransform;
  menuEls.markers.querySelectorAll('.mission-pin').forEach(pin => {
    const m = MISSION_BY_ID[pin.dataset.mission];
    if (!m) return;
    pin.style.left = `${ox + m.mapTarget.x * scale}px`;
    pin.style.top = `${oy + m.mapTarget.y * scale}px`;
  });
}

/* ------------------------------- arsenal view ----------------------------- */
function buildArsenalUI() {
  setArsenalCategory(Menu.arsenalCat, true);
}

function setArsenalCategory(cat, silent) {
  if (!ARSENAL_CATEGORIES[cat]) return;
  Menu.arsenalCat = cat;
  document.querySelectorAll('.arsenal-tab').forEach(tab => tab.classList.toggle('is-active', tab.dataset.arsCat === cat));
  const list = ARSENAL_CATEGORIES[cat];
  menuEls.arsenalCount.textContent = `${list.length} EINTRÄGE`;
  menuEls.arsenalRoster.innerHTML = '';
  list.forEach((id, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'roster-item';
    b.dataset.item = id;
    const name = UNIT_DEFS[id] ? UNIT_DEFS[id].label : ARSENAL_EQUIPMENT[id].label;
    const sub = UNIT_DEFS[id] ? UNIT_DEFS[id].category : ARSENAL_EQUIPMENT[id].category;
    b.innerHTML = `<span class="ri-icon">${arsenalIcon(id)}</span><span class="ri-copy"><b>${name}</b><small>${sub}</small></span>`;
    b.addEventListener('click', () => selectArsenalItem(id));
    menuEls.arsenalRoster.appendChild(b);
  });
  if (!silent) {
    const current = list.includes(Menu.arsenalItem) ? Menu.arsenalItem : list[0];
    selectArsenalItem(current);
  }
}

function selectArsenalItem(id) {
  Menu.arsenalItem = id;
  document.querySelectorAll('.roster-item').forEach(el => el.classList.toggle('is-selected', el.dataset.item === id));
  renderArsenalStats();
  if (typeof SFX !== 'undefined' && SFX.ctx) SFX.click();
}

function arsenalIcon(id) {
  if (UNIT_DEFS[id]) return unitIcon(id);
  const e = ARSENAL_EQUIPMENT[id];
  if (!e) return ICONS.rifle;
  if (e.icon === 'grenade') return EQUIP_ICONS.grenade;
  if (e.icon === 'medkit') return EQUIP_ICONS.medkit;
  if (e.icon === 'tank') return ICONS.tank;
  if (e.icon === 'ifv') return ICONS.ifv;
  if (e.icon === 'sandbag') return `<svg viewBox="0 0 48 28"><g fill="currentColor"><rect x="4" y="9" width="13" height="10" rx="4"/><rect x="17" y="9" width="13" height="10" rx="4"/><rect x="30" y="9" width="13" height="10" rx="4"/><rect x="10" y="17" width="13" height="8" rx="3" opacity=".7"/><rect x="24" y="17" width="13" height="8" rx="3" opacity=".7"/></g></svg>`;
  if (e.icon === 'barrier') return `<svg viewBox="0 0 48 28"><g fill="currentColor"><path d="M6 19 10 8h28l5 11z"/><path d="M8 20h33v4H8z" opacity=".55"/><path d="M17 11l2 7M25 11l1 7M33 11l-1 7" stroke="currentColor" stroke-width="1.2" opacity=".5"/></g></svg>`;
  if (e.icon === 'wreck') return `<svg viewBox="0 0 48 28"><g fill="currentColor"><path d="M5 14h31l6 5-3 4H8z"/><path d="M15 9h13l4 5H14z" opacity=".7"/><circle cx="13" cy="20" r="3"/><circle cx="35" cy="20" r="3"/><path d="M22 6c3-3 7 1 5 4-2 2-6 0-5-4z" opacity=".5"/></g></svg>`;
  if (e.icon === 'wall') return `<svg viewBox="0 0 48 28"><g fill="currentColor"><path d="M4 18h40v7H4z"/><path d="M4 10h12v8H4zM18 10h12v8H18zM32 10h12v8H32z" opacity=".8"/><path d="M10 10V6h10v4M28 10V4h9v6" opacity=".45"/></g></svg>`;
  return ICONS.rifle;
}

function renderArsenalStats() {
  const id = Menu.arsenalItem;
  const box = menuEls.arsenalStats;
  if (UNIT_DEFS[id]) {
    const d = UNIT_DEFS[id];
    const info = ARSENAL_INFO[id];
    const isVeh = d.kind === 'vehicle';
    menuEls.previewTag.textContent = isVeh ? 'FAHRZEUGVORSCHAU' : 'EINHEITENVORSCHAU';
    menuEls.previewName.textContent = d.label.toUpperCase();
    menuEls.previewHint.textContent = isVeh ? 'TURM DREHT · PANZERUNG FARBCODIERT' : 'TRUPPENFORMATION · TOP-DOWN';
    if (isVeh) {
      const ar = info.armor;
      box.innerHTML = `
        <div class="stat-head"><h3>${d.label.toUpperCase()}</h3><span>${d.category}</span></div>
        <div class="stat-brand">${info.weapon}</div>
        <div class="stat-bars">
          ${statBar('LEBEN', d.hp, d.hp / 800, 'gold', d.hp)}
          ${statBar('TEMPO', d.speed, d.speed / 120, '', d.speed)}
          ${statBar('SICHT', d.sight, d.sight / 650, 'green', d.sight)}
        </div>
        <div class="stat-grid">
          <div class="stat-row"><span>HAUPTWAFFE</span><b>${info.weapon}</b></div>
          <div class="stat-row"><span>DURCHSCHLAG</span><b>${info.penetration}</b></div>
          <div class="stat-row"><span>MUNITION</span><b>${info.ammo}</b></div>
          <div class="stat-row"><span>REICHWEITE</span><b>${d.range} m</b></div>
        </div>
        <div class="armor-zones">
          <div class="armor-zone front"><span>FRONT</span><b>${ar.front}</b></div>
          <div class="armor-zone side"><span>SEITE</span><b>${ar.side}</b></div>
          <div class="armor-zone rear"><span>HECK</span><b>${ar.rear}</b></div>
        </div>
        <div class="module-row">${info.modules.map(m => `<span class="module-chip warn">${m}</span>`).join('')}</div>
        <p class="stat-note">${info.note}</p>`;
    } else {
      box.innerHTML = `
        <div class="stat-head"><h3>${d.label.toUpperCase()}</h3><span>${d.category}</span></div>
        <div class="stat-brand">${info.weapon}</div>
        <div class="stat-bars">
          ${statBar('LEBEN', d.hp, d.hp / 260, 'gold', d.hp)}
          ${statBar('TEMPO', d.speed, d.speed / 120, '', d.speed)}
          ${statBar('SICHT', d.sight, d.sight / 650, 'green', d.sight)}
        </div>
        <div class="stat-grid">
          <div class="stat-row"><span>BEWAFFNUNG</span><b>${info.weapon}</b></div>
          <div class="stat-row"><span>MUNITIONSVORRAT</span><b>${info.ammo}</b></div>
          <div class="stat-row"><span>GRANATEN</span><b>${info.grenades}</b></div>
          <div class="stat-row"><span>DECKUNGS-BONUS</span><b>${info.coverBonus}</b></div>
          <div class="stat-row"><span>TREFFERQUOTE</span><b>${info.accuracy}</b></div>
          <div class="stat-row"><span>SCHADEN / S</span><b>${info.dps}</b></div>
        </div>
        <p class="stat-note">${info.note}</p>`;
    }
  } else {
    const e = ARSENAL_EQUIPMENT[id];
    if (!e) return;
    menuEls.previewTag.textContent = e.category === 'DECKUNG' ? 'DECKUNGSVORSCHAU' : 'WAFFENVORSCHAU';
    menuEls.previewName.textContent = e.label.toUpperCase();
    menuEls.previewHint.textContent = e.category === 'DECKUNG' ? 'TOPDOWN · SCHUTZWIRKUNG' : 'DETAILANSICHT · TOP-DOWN';
    box.innerHTML = `
      <div class="stat-head"><h3>${e.label.toUpperCase()}</h3><span>${e.category}</span></div>
      <div class="stat-brand">FELDHANDBUCH // DATENSATZ</div>
      <div class="stat-grid">${e.stats.map(([k, v]) => `<div class="stat-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <p class="stat-note">${e.note}</p>`;
  }
}

function statBar(label, value, ratio, cls, shown) {
  return `<div class="stat-bar"><span>${label}</span><span class="stat-track ${cls}"><i style="width:${clamp(ratio, .03, 1) * 100}%"></i></span><b>${shown}</b></div>`;
}

function drawArsenalPreview() {
  if (!arsenalCtx) return;
  const w = arsenalCanvas.clientWidth, h = arsenalCanvas.clientHeight;
  if (w < 30 || h < 30) return;
  resizeArsenalCanvas();
  const c = arsenalCtx;
  c.setTransform(arsenalDPR, 0, 0, arsenalDPR, 0, 0);
  c.clearRect(0, 0, w, h);
  const cx = w * .5, cy = h * .52;

  // ambient ground light
  const glow = c.createRadialGradient(cx, cy, 2, cx, cy, Math.min(w, h) * .48);
  glow.addColorStop(0, 'rgba(95,120,102,.2)');
  glow.addColorStop(.55, 'rgba(37,50,43,.12)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);

  // reticle / grid accents
  c.strokeStyle = 'rgba(159,190,169,.12)';
  c.lineWidth = 1;
  c.beginPath(); c.moveTo(cx - 36, cy); c.lineTo(cx - 14, cy); c.moveTo(cx + 14, cy); c.lineTo(cx + 36, cy); c.stroke();
  c.beginPath(); c.moveTo(cx, cy - 36); c.lineTo(cx, cy - 14); c.moveTo(cx, cy + 14); c.lineTo(cx, cy + 36); c.stroke();
  c.strokeStyle = 'rgba(255,155,74,.28)';
  c.setLineDash([2, 5]);
  c.beginPath(); c.arc(cx, cy, Math.min(w, h) * .41, 0, TAU); c.stroke();
  c.setLineDash([]);

  if (UNIT_DEFS[Menu.arsenalItem]) {
    const d = UNIT_DEFS[Menu.arsenalItem];
    if (d.kind === 'vehicle') drawVehiclePreview(c, d, cx, cy, w, h);
    else drawInfantryPreview(c, d, cx, cy, w, h);
  } else {
    drawEquipmentPreview(c, Menu.arsenalItem, cx, cy, w, h);
  }
}

function drawArmorSectors(c, radius, armor) {
  const zones = [
    { a0: -.62, a1: .62, col: '#7ee0a3', label: 'FRONT', value: armor.front },
    { a0: .62, a1: 2.5, col: '#ff9b4a', label: 'SEITE', value: armor.side },
    { a0: 2.5, a1: 3.78, col: '#ff5c4d', label: 'HECK', value: armor.rear },
    { a0: 3.78, a1: 5.66, col: '#ff9b4a', label: 'SEITE', value: armor.side }
  ];
  for (const z of zones) {
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, radius, z.a0, z.a1);
    c.closePath();
    c.fillStyle = hexA(z.col, .09);
    c.fill();
    c.strokeStyle = hexA(z.col, .36);
    c.lineWidth = 1;
    c.stroke();
  }
  c.setLineDash([4, 6]);
  c.strokeStyle = 'rgba(205,226,211,.32)';
  c.lineWidth = 1;
  c.beginPath(); c.arc(0, 0, radius, 0, TAU); c.stroke();
  c.setLineDash([]);
  const labelR = radius + 13;
  const labels = [
    { a: 0, col: '#9af0b8', label: 'FRONT', value: armor.front },
    { a: 1.56, col: '#ffc27f', label: 'SEITE', value: armor.side },
    { a: Math.PI, col: '#ff9d91', label: 'HECK', value: armor.rear },
    { a: -1.56, col: '#ffc27f', label: 'SEITE', value: armor.side }
  ];
  for (const l of labels) {
    const x = Math.cos(l.a) * labelR, y = Math.sin(l.a) * labelR;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = hexA(l.col, .95);
    c.font = '700 6px "Barlow Condensed", Arial';
    c.fillText(l.label, x, y - 3);
    c.fillStyle = hexA(l.col, .65);
    c.font = '600 5.5px "Barlow Condensed", Arial';
    c.fillText(String(l.value), x, y + 4);
  }
}

function drawVehiclePreview(c, d, cx, cy, w, h) {
  const isTank = d.kind === 'vehicle' && d.icon === 'tank';
  const info = ARSENAL_INFO[d.icon] || ARSENAL_INFO.tank;
  const sc = clamp(Math.min(w / 330, h / 210) * 1.35, .72, 2.4);
  const hullL = (isTank ? 35 : 29) * sc;
  const hullW = (isTank ? 18.5 : 15) * sc;
  const armorR = Math.min(w, h) * .32;
  c.save();
  c.translate(cx, cy);

  // ground shadow
  c.fillStyle = 'rgba(0,0,0,.36)';
  c.beginPath(); c.ellipse(3, 8, hullL * 1.06, hullW * 1.55, 0, 0, TAU); c.fill();

  drawArmorSectors(c, armorR, info.armor);

  // tracks
  for (const side of [-1, 1]) {
    const ty = side * (hullW + 3 * sc);
    c.fillStyle = '#171d19';
    rr(c, -hullL - 2 * sc, ty - 5 * sc, hullL * 2 + 4 * sc, 10 * sc, 3 * sc); c.fill();
    c.strokeStyle = 'rgba(132,148,129,.28)';
    c.lineWidth = Math.max(.5, .6 * sc);
    for (let tx = -hullL + 3 * sc; tx < hullL - 2 * sc; tx += 5 * sc) {
      c.beginPath(); c.moveTo(tx, ty - 4 * sc); c.lineTo(tx, ty + 4 * sc); c.stroke();
    }
  }
  // hull
  const hg = c.createLinearGradient(-hullL, -hullW, hullL, hullW);
  hg.addColorStop(0, '#2a3a37'); hg.addColorStop(.5, '#45605b'); hg.addColorStop(1, '#708b83');
  c.fillStyle = hg;
  c.beginPath();
  c.moveTo(-hullL + 2 * sc, -hullW + 2 * sc);
  c.lineTo(hullL - 10 * sc, -hullW + 2 * sc);
  c.lineTo(hullL + sc, -hullW + 7 * sc);
  c.lineTo(hullL + sc, hullW - 7 * sc);
  c.lineTo(hullL - 10 * sc, hullW - 2 * sc);
  c.lineTo(-hullL + 2 * sc, hullW - 2 * sc);
  c.lineTo(-hullL - sc, hullW - 6 * sc);
  c.lineTo(-hullL - sc, -hullW + 6 * sc);
  c.closePath(); c.fill();
  c.strokeStyle = 'rgba(13,19,16,.8)'; c.lineWidth = 1 * sc; c.stroke();
  c.strokeStyle = 'rgba(105,220,255,.32)'; c.lineWidth = 1.2 * sc; c.stroke();
  // deck detail
  c.strokeStyle = 'rgba(177,199,184,.18)'; c.lineWidth = .7 * sc;
  c.beginPath(); c.moveTo(-hullL + 8 * sc, -hullW + 3 * sc); c.lineTo(-hullL + 8 * sc, hullW - 3 * sc); c.stroke();
  c.fillStyle = 'rgba(14,20,17,.4)';
  for (let i = 0; i < 4; i++) c.fillRect(-hullL + 3 * sc + i * 4 * sc, -hullW + 5 * sc, 2 * sc, hullW * 2 - 10 * sc);
  c.strokeStyle = 'rgba(105,220,255,.72)'; c.lineWidth = 1.4 * sc;
  c.beginPath(); c.moveTo(-5 * sc, -5 * sc); c.lineTo(sc, 0); c.lineTo(-5 * sc, 5 * sc); c.stroke();

  // rotating turret
  const ang = Menu.sceneT * .42 - .5;
  c.save();
  c.rotate(ang);
  const barrelLen = (isTank ? 38 : 28) * sc;
  const barrelW = (isTank ? 5.2 : 3.3) * sc;
  c.fillStyle = 'rgba(0,0,0,.24)';
  c.fillRect(5 * sc, -barrelW / 2 + 2 * sc, barrelLen, barrelW);
  const bg = c.createLinearGradient(0, -3 * sc, 0, 3 * sc);
  bg.addColorStop(0, '#899d92'); bg.addColorStop(.5, '#52665f'); bg.addColorStop(1, '#283834');
  c.fillStyle = bg;
  c.fillRect(5 * sc, -barrelW / 2, barrelLen, barrelW);
  c.fillStyle = '#22312e';
  c.fillRect(5 * sc + barrelLen - 6 * sc, -barrelW / 2 - 1.2 * sc, 7 * sc, barrelW + 2.4 * sc);
  const tg = c.createRadialGradient(-2 * sc, -3 * sc, 1, 0, 0, (isTank ? 15 : 12) * sc);
  tg.addColorStop(0, '#7b948b'); tg.addColorStop(.75, '#4b615b'); tg.addColorStop(1, '#283834');
  c.fillStyle = tg;
  c.beginPath(); c.ellipse(0, 0, (isTank ? 14 : 11) * sc, (isTank ? 11.5 : 9) * sc, 0, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(10,17,13,.8)'; c.lineWidth = 1 * sc; c.stroke();
  c.fillStyle = 'rgba(24,35,29,.8)';
  c.beginPath(); c.arc(-3 * sc, -2 * sc, 3.6 * sc, 0, TAU); c.fill();
  c.fillStyle = 'rgba(95,235,245,.65)';
  c.fillRect(5 * sc, 3.8 * sc, 5 * sc, 2 * sc);
  c.strokeStyle = 'rgba(105,220,255,.55)'; c.lineWidth = 1.2 * sc;
  c.beginPath(); c.arc(0, 0, (isTank ? 9 : 7.5) * sc, .2, 1.8); c.stroke();
  c.restore();

  c.restore();
}

function drawInfantryPreview(c, d, cx, cy, w, h) {
  const sc = clamp(Math.min(w / 280, h / 190) * 1.25, .8, 2.2);
  c.save();
  c.translate(cx, cy);
  c.fillStyle = 'rgba(0,0,0,.3)';
  c.beginPath(); c.ellipse(0, 8 * sc, 70 * sc, 27 * sc, 0, 0, TAU); c.fill();
  const t = Menu.sceneT;
  const formation = [[-27, -20], [27, -22], [-21, 22], [30, 20]];
  const count = Math.min(d.members || 4, 4);
  const flashCycle = t % 1.7;
  for (let i = 0; i < count; i++) {
    const [ox, oy] = formation[i];
    const bob = Math.sin(t * 2.2 + i * 1.7) * 1.4;
    drawPreviewSoldier(c, ox * sc, (oy + bob) * sc, sc, i, flashCycle < .12 && (i === 0 || i === 2));
  }
  // team chevron / marker
  c.strokeStyle = 'rgba(105,220,255,.65)';
  c.lineWidth = 1.4;
  c.beginPath(); c.moveTo(-6, -62 * sc); c.lineTo(0, -56 * sc); c.lineTo(6, -62 * sc); c.stroke();
  c.restore();
}

function drawPreviewSoldier(c, x, y, s, idx, firing) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  const camo = idx % 2 ? '#3b5458' : '#445d5f';
  const dark = '#243638';
  const light = '#68878a';
  // shadow
  c.fillStyle = 'rgba(0,0,0,.28)';
  c.beginPath(); c.ellipse(3, 5, 9, 4.2, 0, 0, TAU); c.fill();
  // legs
  c.strokeStyle = dark; c.lineWidth = 3.8; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-3, -1); c.lineTo(-10, -4); c.stroke();
  c.beginPath(); c.moveTo(-3, 2); c.lineTo(-10, 5); c.stroke();
  // torso
  c.fillStyle = camo;
  c.beginPath(); c.ellipse(0, 0, 8.2, 5.3, 0, 0, TAU); c.fill();
  c.fillStyle = light;
  c.beginPath(); c.ellipse(1, -1.2, 4.6, 3.2, 0, 0, TAU); c.fill();
  // pack
  c.fillStyle = 'rgba(55,49,35,.8)'; rr(c, -8, -3.5, 4.5, 7, 1); c.fill();
  // arm
  c.strokeStyle = dark; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(2, -2.2); c.lineTo(7, 2.4); c.stroke();
  // helmet
  c.fillStyle = dark;
  c.beginPath(); c.arc(3, 0, 4.4, 0, TAU); c.fill();
  c.fillStyle = 'rgba(156,173,151,.22)';
  c.beginPath(); c.arc(4, -.8, 2.4, 0, TAU); c.fill();
  // rifle
  c.strokeStyle = '#161c18'; c.lineWidth = 1.8;
  c.beginPath(); c.moveTo(4, 2); c.lineTo(21, 2.8); c.stroke();
  c.fillStyle = '#394136'; c.fillRect(8, 1.4, 5, 1.8);
  if (firing) {
    c.fillStyle = '#ffe6a8';
    c.beginPath(); c.moveTo(21, 2.8); c.lineTo(29, -1); c.lineTo(33, 2.8); c.lineTo(29, 6.5); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,150,70,.5)';
    c.beginPath(); c.arc(24, 2.8, 9, 0, TAU); c.fill();
  }
  c.restore();
}

function drawEquipmentPreview(c, id, cx, cy, w, h) {
  const e = ARSENAL_EQUIPMENT[id];
  if (!e) return;
  const sc = clamp(Math.min(w / 300, h / 210) * 1.25, .8, 2.2);
  c.save();
  c.translate(cx, cy);
  c.fillStyle = 'rgba(0,0,0,.3)';
  c.beginPath(); c.ellipse(0, 24 * sc, 70 * sc, 18 * sc, 0, 0, TAU); c.fill();

  if (id === 'grenade') {
    c.rotate(-.18);
    c.fillStyle = '#3f4a36';
    rr(c, -22 * sc, -28 * sc, 44 * sc, 56 * sc, 20 * sc); c.fill();
    c.strokeStyle = '#6f7f5d'; c.lineWidth = 2 * sc; c.stroke();
    c.strokeStyle = 'rgba(19,26,17,.8)'; c.lineWidth = 1.2 * sc;
    for (let i = -2; i <= 2; i++) {
      c.beginPath(); c.moveTo(-20 * sc, i * 10 * sc); c.lineTo(20 * sc, i * 10 * sc); c.stroke();
    }
    c.fillStyle = '#7b8769';
    rr(c, -12 * sc, -40 * sc, 24 * sc, 15 * sc, 3 * sc); c.fill();
    c.strokeStyle = '#99a584'; c.lineWidth = 2 * sc;
    c.beginPath(); c.arc(14 * sc, -31 * sc, 10 * sc, -.4, 2.1); c.stroke();
    c.fillStyle = '#c9b377';
    c.beginPath(); c.arc(22 * sc, -25 * sc, 3 * sc, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,155,74,.35)';
    c.beginPath(); c.arc(0, 10 * sc, 42 * sc, 0, TAU); c.fill();
  } else if (id === 'medkit') {
    c.fillStyle = '#d7ded7';
    rr(c, -40 * sc, -27 * sc, 80 * sc, 55 * sc, 4 * sc); c.fill();
    c.strokeStyle = '#7b8780'; c.lineWidth = 2 * sc; c.stroke();
    c.fillStyle = '#9aa79e';
    rr(c, -12 * sc, -36 * sc, 24 * sc, 10 * sc, 3 * sc); c.fill();
    c.fillStyle = '#c94f3f';
    c.fillRect(-7 * sc, -19 * sc, 14 * sc, 39 * sc);
    c.fillRect(-21 * sc, -7 * sc, 42 * sc, 14 * sc);
    c.fillStyle = 'rgba(255,255,255,.55)';
    c.fillRect(-5 * sc, -17 * sc, 3 * sc, 35 * sc);
  } else if (id === 'cannon' || id === 'autocannon') {
    const big = id === 'cannon';
    c.rotate(-.1);
    c.fillStyle = '#26322f';
    rr(c, -95 * sc, -13 * sc, 140 * sc, 26 * sc, 6 * sc); c.fill();
    c.fillStyle = '#4b615b';
    rr(c, -95 * sc, -10 * sc, 140 * sc, 20 * sc, 4 * sc); c.fill();
    c.strokeStyle = 'rgba(164,185,166,.3)'; c.lineWidth = 1.5 * sc; c.stroke();
    c.fillStyle = '#1c2724';
    rr(c, 43 * sc, -10 * sc, 96 * sc, 20 * sc, 3 * sc); c.fill();
    c.fillStyle = '#596d65';
    rr(c, 43 * sc, -6 * sc, 90 * sc, 12 * sc, 2 * sc); c.fill();
    c.fillStyle = '#222e2a';
    rr(c, 126 * sc, -13 * sc, 16 * sc, 26 * sc, 3 * sc); c.fill();
    c.fillStyle = 'rgba(255,155,74,.18)';
    c.beginPath(); c.arc(138 * sc, 0, 26 * sc, 0, TAU); c.fill();
    // shell
    c.fillStyle = '#b99a55';
    c.save(); c.translate(-118 * sc, 25 * sc); c.rotate(.18);
    rr(c, -8 * sc, -11 * sc, 16 * sc, 22 * sc, 3 * sc); c.fill();
    c.fillStyle = '#d9c080';
    c.beginPath(); c.moveTo(-8 * sc, -11 * sc); c.lineTo(0, -20 * sc); c.lineTo(8 * sc, -11 * sc); c.closePath(); c.fill();
    c.restore();
  } else {
    // cover pieces
    if (id === 'sandbag') {
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 5; i++) {
          const x = (-44 + i * 22 + (row % 2) * 10) * sc;
          const y = (-18 + row * 13) * sc;
          c.fillStyle = ['#8d7d5d', '#807152', '#9a8863', '#74674c'][(i + row) % 4];
          c.beginPath(); c.ellipse(x, y, 12 * sc, 7 * sc, 0, 0, TAU); c.fill();
          c.strokeStyle = 'rgba(52,46,35,.55)'; c.lineWidth = 1 * sc; c.stroke();
          c.strokeStyle = 'rgba(32,30,22,.55)';
          c.beginPath(); c.moveTo(x - 4 * sc, y - 4 * sc); c.lineTo(x - 3 * sc, y + 4 * sc); c.stroke();
        }
      }
    } else if (id === 'barrier') {
      c.fillStyle = '#72786c';
      c.beginPath();
      c.moveTo(-58 * sc, -22 * sc); c.lineTo(-48 * sc, 22 * sc); c.lineTo(48 * sc, 22 * sc); c.lineTo(58 * sc, -22 * sc); c.closePath(); c.fill();
      c.fillStyle = 'rgba(173,177,158,.22)'; c.fillRect(-48 * sc, -18 * sc, 96 * sc, 5 * sc);
      c.fillStyle = '#4e554b'; c.fillRect(-46 * sc, 16 * sc, 92 * sc, 5 * sc);
      for (let i = 0; i < 3; i++) {
        c.fillStyle = 'rgba(224,193,114,.55)';
        c.beginPath(); c.moveTo(-32 * sc + i * 28 * sc, -5 * sc); c.lineTo(-22 * sc + i * 28 * sc, -5 * sc); c.lineTo(-26 * sc + i * 28 * sc, 5 * sc); c.lineTo(-36 * sc + i * 28 * sc, 5 * sc); c.fill();
      }
    } else if (id === 'wreck') {
      c.fillStyle = '#5c5144';
      rr(c, -62 * sc, -25 * sc, 124 * sc, 50 * sc, 9 * sc); c.fill();
      c.fillStyle = '#3e3a32';
      rr(c, -38 * sc, -18 * sc, 42 * sc, 36 * sc, 7 * sc); c.fill();
      c.fillStyle = '#242a28';
      rr(c, 4 * sc, -18 * sc, 28 * sc, 36 * sc, 7 * sc); c.fill();
      c.fillStyle = '#171a18';
      for (const wx of [-38, 30]) { c.beginPath(); c.ellipse(wx * sc, -22 * sc, 10 * sc, 6 * sc, 0, 0, TAU); c.fill(); }
      c.fillStyle = 'rgba(255,124,50,.16)';
      c.beginPath(); c.ellipse(14 * sc, 0, 26 * sc, 15 * sc, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(20,23,19,.8)'; c.lineWidth = 2 * sc;
      c.beginPath(); c.moveTo(-18 * sc, -24 * sc); c.lineTo(0, 24 * sc); c.stroke();
    } else {
      // wall
      for (let i = 0; i < 3; i++) {
        const bw = 36 * sc;
        c.fillStyle = ['#686b5c', '#5b5e50', '#737565'][i % 3];
        c.fillRect(-58 * sc + i * (bw + 2 * sc), -24 * sc - (i % 2) * 5 * sc, bw, 48 * sc + (i % 2) * 10 * sc);
        c.fillStyle = 'rgba(183,181,151,.18)';
        c.fillRect(-58 * sc + i * (bw + 2 * sc) + 2 * sc, -23 * sc, bw - 4 * sc, 3 * sc);
        c.strokeStyle = 'rgba(35,38,32,.35)'; c.lineWidth = 1 * sc;
        c.strokeRect(-58 * sc + i * (bw + 2 * sc), -24 * sc, bw, 48 * sc);
      }
      c.strokeStyle = 'rgba(82,72,55,.85)'; c.lineWidth = 1.2 * sc;
      for (let i = 0; i < 5; i++) {
        c.beginPath(); c.moveTo(22 * sc + i * 5 * sc, -24 * sc); c.lineTo(25 * sc + i * 5 * sc, -36 * sc); c.stroke();
      }
    }
  }
  c.restore();
}

/* -------------------------------- settings -------------------------------- */
function syncSettingsUI() {
  const volume = document.getElementById('setVolume');
  const touch = document.getElementById('setTouch');
  const zoom = document.getElementById('setZoom');
  if (!volume) return;
  volume.value = Math.round(SETTINGS.volume * 100);
  touch.value = Math.round(SETTINGS.touchSensitivity * 100);
  zoom.value = Math.round(SETTINGS.zoomSensitivity * 100);
  const audioOn = typeof SFX !== 'undefined' ? !SFX.muted : !SETTINGS.muted;
  const a = document.getElementById('setAudioToggle');
  a.classList.toggle('is-on', audioOn);
  a.setAttribute('aria-checked', String(audioOn));
  a.querySelector('b').textContent = audioOn ? 'AKTIV' : 'STUMM';
  const shake = document.getElementById('setShakeToggle');
  shake.classList.toggle('is-on', !!SETTINGS.screenShake);
  shake.setAttribute('aria-checked', String(!!SETTINGS.screenShake));
  shake.querySelector('b').textContent = SETTINGS.screenShake ? 'AN' : 'AUS';
  updateSettingsOutputs();
}

function updateSettingsOutputs() {
  const vol = Math.round(SETTINGS.volume * 100);
  document.getElementById('setVolumeOut').textContent = `${vol} %`;
  document.getElementById('setTouchOut').textContent = `${SETTINGS.touchSensitivity.toFixed(1).replace('.', ',')}×`;
  document.getElementById('setZoomOut').textContent = `${SETTINGS.zoomSensitivity.toFixed(1).replace('.', ',')}×`;
  document.getElementById('settingsAudioState').textContent = (typeof SFX !== 'undefined' && SFX.muted) ? 'STUMM' : `${vol} %`;
  document.getElementById('settingsTouchState').textContent = `${SETTINGS.touchSensitivity.toFixed(1).replace('.', ',')}×`;
  document.getElementById('settingsZoomState').textContent = `${SETTINGS.zoomSensitivity.toFixed(1).replace('.', ',')}×`;
  document.getElementById('settingsShakeState').textContent = SETTINGS.screenShake ? 'AN' : 'AUS';
}

/* ============================= MENU SCENE ================================= */
function buildSceneSeed() {
  if (SCENE.init) return;
  SCENE.init = true;
  const R = mulberry32(92177);
  for (let i = 0; i < 130; i++) {
    SCENE.embers.push({
      x: R() * 1600, y: 240 + R() * 640, r: .6 + R() * 2.2,
      sp: 10 + R() * 35, drift: 8 + R() * 30, ph: R() * TAU, a: .3 + R() * .7
    });
  }
  for (let i = 0; i < 80; i++) {
    SCENE.ash.push({ x: R() * 1600, y: R() * 900, r: .6 + R() * 1.4, sp: 4 + R() * 10, drift: 8 + R() * 22, ph: R() * TAU });
  }
  for (let i = 0; i < 110; i++) {
    SCENE.rubble.push({ x: 40 + R() * 1520, y: 690 + R() * 200, w: 2 + R() * 14, h: 2 + R() * 6, a: R() * TAU, c: R() > .5 ? '#343a31' : '#272c26' });
  }
  let x = -50;
  while (x < 1660) {
    const w = 34 + R() * 96;
    const h = 38 + R() * 150;
    SCENE.skyline.push({ x, w, h, gap: 2 + R() * 14, broken: R() > .55 });
    const n = (R() * 4) | 0;
    for (let i = 0; i < n; i++) {
      SCENE.windows.push({ x: x + 8 + R() * Math.max(4, w - 16), y: 510 - h + 14 + R() * Math.max(4, h - 22), w: 1 + R() * 2, h: 1 + R() * 2, ph: R() * TAU, hot: R() > .45 });
    }
    x += w + 2 + R() * 16;
  }
  SCENE.fires = [
    { x: 230, y: 520, s: .75 }, { x: 390, y: 495, s: .5 }, { x: 1480, y: 515, s: .9 },
    { x: 1330, y: 600, s: .55 }, { x: 920, y: 520, s: .42 }
  ];
}

function drawMenuScene() {
  if (!menuSceneCtx) return;
  const c = menuSceneCtx;
  const w = Menu.sceneW, h = Menu.sceneH;
  const scale = Math.max(w / 1600, h / 900);
  const ox = (w - 1600 * scale) / 2;
  const oy = (h - 900 * scale) / 2;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, menuSceneCanvas.width, menuSceneCanvas.height);
  c.setTransform(scale * menuSceneDPR, 0, 0, scale * menuSceneDPR, ox * menuSceneDPR, oy * menuSceneDPR);
  drawSceneDesign(c);
}

function drawSceneDesign(c) {
  const t = Menu.sceneT;
  const horizon = 512;

  // sky
  const sky = c.createLinearGradient(0, 0, 0, horizon + 80);
  sky.addColorStop(0, '#04080a');
  sky.addColorStop(.38, '#070d0f');
  sky.addColorStop(.7, '#131716');
  sky.addColorStop(.88, '#352820');
  sky.addColorStop(1, '#643c25');
  c.fillStyle = sky;
  c.fillRect(0, 0, 1600, horizon + 80);

  // city glow
  const glow = c.createRadialGradient(1040, horizon + 30, 20, 1040, horizon + 30, 780);
  glow.addColorStop(0, `rgba(224,112,44,${.26 + Math.sin(t * .7) * .03})`);
  glow.addColorStop(.35, 'rgba(152,70,32,.14)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = glow;
  c.fillRect(0, 150, 1600, 600);

  // drifting smoke bands
  c.save();
  for (let i = 0; i < 7; i++) {
    const y = 170 + i * 48 + Math.sin(t * .1 + i) * 8;
    const x = ((t * (4 + i * .7) + i * 310) % 1900) - 150;
    c.fillStyle = `rgba(13,18,18,${.12 + i * .018})`;
    c.beginPath(); c.ellipse(x, y, 300 + i * 40, 26 + i * 5, -.04, 0, TAU); c.fill();
  }
  c.restore();

  // distant skyline
  for (const b of SCENE.skyline) {
    c.fillStyle = '#0a100f';
    c.fillRect(b.x, horizon - b.h, b.w, b.h);
    if (b.broken) {
      c.fillStyle = '#0a100f';
      c.beginPath();
      c.moveTo(b.x, horizon - b.h);
      c.lineTo(b.x + b.w * .3, horizon - b.h - 12 - (b.w % 18));
      c.lineTo(b.x + b.w * .55, horizon - b.h + 4);
      c.lineTo(b.x + b.w, horizon - b.h + 10);
      c.lineTo(b.x + b.w, horizon - b.h + 24);
      c.lineTo(b.x, horizon - b.h + 16);
      c.closePath(); c.fill();
    }
    c.fillStyle = 'rgba(118,137,127,.09)';
    c.fillRect(b.x + 3, horizon - b.h + 3, Math.max(1, b.w - 6), 1.5);
  }
  // lit windows / embers in the skyline
  for (const win of SCENE.windows) {
    const fl = .16 + Math.max(0, Math.sin(t * 2.2 + win.ph)) * .8;
    c.fillStyle = win.hot ? `rgba(255,128,56,${.18 * fl})` : `rgba(164,198,169,${.06 * fl})`;
    c.fillRect(win.x, win.y, win.w, win.h);
  }

  // ground
  const ground = c.createLinearGradient(0, horizon, 0, 900);
  ground.addColorStop(0, '#1b211b');
  ground.addColorStop(.28, '#151b17');
  ground.addColorStop(.68, '#0d1210');
  ground.addColorStop(1, '#070a09');
  c.fillStyle = ground;
  c.fillRect(0, horizon, 1600, 400);

  // distant road perspective
  c.fillStyle = '#232a25';
  c.beginPath();
  c.moveTo(700, horizon); c.lineTo(900, horizon); c.lineTo(1560, 900); c.lineTo(90, 900); c.closePath(); c.fill();
  c.fillStyle = 'rgba(8,11,10,.45)';
  c.beginPath(); c.moveTo(760, horizon); c.lineTo(840, horizon); c.lineTo(1270, 900); c.lineTo(360, 900); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(191,180,135,.12)';
  c.lineWidth = 3;
  c.beginPath(); c.moveTo(800, horizon); c.lineTo(720, 900); c.stroke();
  c.beginPath(); c.moveTo(800, horizon); c.lineTo(880, 900); c.stroke();

  // side ruins midground
  drawSceneRuin(c, 0, 310, 330, 250, false);
  drawSceneRuin(c, 1260, 270, 340, 290, true);

  // distant fires
  for (const f of SCENE.fires) {
    const fl = .5 + Math.sin(t * 4.3 + f.x) * .28 + Math.sin(t * 11 + f.y) * .12;
    const r = 32 * f.s * (1 + fl * .2);
    const g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, r * 3.2);
    g.addColorStop(0, `rgba(255,173,78,${.18 + fl * .1})`);
    g.addColorStop(.35, `rgba(225,90,32,${.1 + fl * .04})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(f.x, f.y, r * 3.2, 0, TAU); c.fill();
    c.fillStyle = `rgba(255,131,57,${.35 + fl * .25})`;
    c.beginPath();
    c.moveTo(f.x - 8 * f.s, f.y + 6 * f.s);
    c.quadraticCurveTo(f.x - 15 * f.s, f.y - 26 * f.s, f.x + Math.sin(t * 5 + f.x) * 5 * f.s, f.y - 44 * f.s * fl);
    c.quadraticCurveTo(f.x + 16 * f.s, f.y - 20 * f.s, f.x + 8 * f.s, f.y + 6 * f.s);
    c.closePath(); c.fill();
  }

  // smoke columns from distant fires
  drawSmokeColumn(c, 1040, 540, 1.1, t, 0);
  drawSmokeColumn(c, 1280, 555, .8, t, 1.4);
  drawSmokeColumn(c, 340, 540, .6, t, 2.2);

  // searchlight sweep from the right
  const ang = -2.3 + Math.sin(t * .075) * .22;
  c.save();
  c.translate(1580, 120);
  c.rotate(ang);
  const beam = c.createLinearGradient(0, 0, 850, 0);
  beam.addColorStop(0, 'rgba(198,224,216,.09)');
  beam.addColorStop(.72, 'rgba(165,201,193,.035)');
  beam.addColorStop(1, 'rgba(165,201,193,0)');
  c.fillStyle = beam;
  c.beginPath(); c.moveTo(0, -5); c.lineTo(880, -70); c.lineTo(880, 58); c.lineTo(0, 5); c.closePath(); c.fill();
  c.restore();

  // burning tank wreck
  drawBurningTank(c, 1160, 646, 1.02, t);

  // soldiers in cover
  drawSandbagLine(c, 536, 726, 282, t);
  drawSceneSoldier(c, 592, 690, .98, t, 0, false);
  drawSceneSoldier(c, 668, 676, 1.05, t, 1, Math.sin(t * 1.5) > .82);
  drawSceneSoldier(c, 748, 697, .92, t, 2, false);
  // belt of ammunition / crate
  c.fillStyle = '#3d3a2c';
  c.fillRect(500, 738, 44, 18);
  c.fillStyle = 'rgba(180,161,107,.25)';
  c.fillRect(503, 740, 38, 2);

  // foreground debris and cover
  c.fillStyle = 'rgba(6,9,8,.55)';
  c.beginPath(); c.moveTo(0, 790); c.lineTo(560, 760); c.lineTo(900, 840); c.lineTo(900, 900); c.lineTo(0, 900); c.closePath(); c.fill();
  for (const r of SCENE.rubble) {
    c.save(); c.translate(r.x, r.y); c.rotate(r.a);
    c.fillStyle = r.c; c.fillRect(-r.w / 2, -r.h / 2, r.w, r.h);
    c.restore();
  }

  // embers
  for (const e of SCENE.embers) {
    const y = ((e.y - t * e.sp) % 900 + 900) % 900;
    const x = e.x + Math.sin(t * .45 + e.ph) * e.drift;
    const a = .25 + .55 * (0.5 + Math.sin(t * 2.7 + e.ph) * .5);
    c.fillStyle = `rgba(255,159,71,${a * .7})`;
    c.beginPath(); c.arc(x, y, e.r, 0, TAU); c.fill();
  }
  // ash
  for (const a of SCENE.ash) {
    const y = (a.y + t * a.sp) % 900;
    const x = a.x + Math.sin(t * .22 + a.ph) * a.drift;
    c.fillStyle = 'rgba(186,195,183,.14)';
    c.fillRect(x, y, a.r, a.r * .8);
  }

  // foreground vignette / bottom smoke
  const vg = c.createRadialGradient(760, 430, 130, 800, 460, 880);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(.55, 'rgba(0,0,0,.14)');
  vg.addColorStop(1, 'rgba(0,0,0,.78)');
  c.fillStyle = vg;
  c.fillRect(0, 0, 1600, 900);
  const bottom = c.createLinearGradient(0, 650, 0, 900);
  bottom.addColorStop(0, 'rgba(2,5,5,0)');
  bottom.addColorStop(1, 'rgba(2,5,5,.68)');
  c.fillStyle = bottom;
  c.fillRect(0, 650, 1600, 250);

  // distant explosion flash
  if (SCENE.flash > 0) {
    c.fillStyle = `rgba(255,172,96,${SCENE.flash * .075})`;
    c.fillRect(0, 0, 1600, 900);
    const fg = c.createRadialGradient(420, 505, 0, 420, 505, 220);
    fg.addColorStop(0, `rgba(255,196,121,${SCENE.flash * .25})`);
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = fg;
    c.fillRect(0, 0, 1600, 900);
  }
}

function drawSceneRuin(c, x, y, w, h, right) {
  c.fillStyle = '#111714';
  c.fillRect(x, y, w, h);
  c.fillStyle = 'rgba(91,103,89,.16)';
  c.fillRect(x + 4, y + 4, w - 8, 3);
  c.fillStyle = '#151c18';
  for (let i = 0; i < 5; i++) c.fillRect(x + 10 + i * (w / 5.5), y + 18, w / 8, h - 26);
  // broken roof edge
  c.fillStyle = '#0d1210';
  c.beginPath();
  c.moveTo(x, y);
  const steps = 7;
  for (let i = 0; i <= steps; i++) {
    const px = x + (i / steps) * w;
    const py = y - (i % 2 ? 10 + (i * 7) % 22 : 2);
    c.lineTo(px, py);
  }
  c.lineTo(x + w, y + 6);
  c.closePath(); c.fill();
  // lit slit windows
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i === 1 ? 'rgba(239,122,55,.2)' : 'rgba(118,142,125,.07)';
    c.fillRect(x + w * .16 + i * w * .21, y + h * .42, 5, 9);
  }
  if (right) {
    c.strokeStyle = 'rgba(72,82,69,.7)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x + w - 20, y); c.lineTo(x + w - 16, y - 45); c.stroke();
  }
}

function drawSmokeColumn(c, x, baseY, s, t, phase) {
  for (let k = 0; k < 9; k++) {
    const p = ((t * .03 + k / 9 + phase * .1) % 1);
    const y = baseY - p * 310 * s;
    const px = x + Math.sin(t * .22 + k * .9 + phase) * (14 + p * 42) * s + p * 30;
    const r = (16 + p * 58) * s;
    const a = (1 - p) * .12 * s;
    c.fillStyle = `rgba(20,25,23,${a})`;
    c.beginPath(); c.arc(px, y, r, 0, TAU); c.fill();
    c.fillStyle = `rgba(9,13,12,${a * .55})`;
    c.beginPath(); c.arc(px + r * .3, y - r * .15, r * .68, 0, TAU); c.fill();
  }
}

function drawBurningTank(c, x, y, s, t) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);

  // scorch / glow
  const glow = c.createRadialGradient(-20, 20, 5, 0, 30, 240);
  glow.addColorStop(0, 'rgba(255,145,58,.24)');
  glow.addColorStop(.45, 'rgba(210,76,28,.1)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = glow;
  c.beginPath(); c.ellipse(-10, 26, 255, 125, 0, 0, TAU); c.fill();
  c.fillStyle = 'rgba(5,7,6,.48)';
  c.beginPath(); c.ellipse(0, 66, 220, 42, 0, 0, TAU); c.fill();

  // tracks
  c.fillStyle = '#0c100e';
  rr(c, -150, 33, 300, 42, 17); c.fill();
  c.strokeStyle = 'rgba(89,97,83,.22)'; c.lineWidth = 2;
  for (let tx = -142; tx < 144; tx += 14) {
    c.beginPath(); c.moveTo(tx, 36); c.lineTo(tx, 72); c.stroke();
  }
  // wheels
  c.fillStyle = '#141a16';
  for (let i = 0; i < 6; i++) {
    c.beginPath(); c.arc(-102 + i * 41, 72, 15, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(120,128,107,.2)'; c.lineWidth = 2; c.stroke();
  }

  // hull
  const hg = c.createLinearGradient(-150, 0, 170, 80);
  hg.addColorStop(0, '#222b26'); hg.addColorStop(.55, '#161d19'); hg.addColorStop(1, '#0d1210');
  c.fillStyle = hg;
  c.beginPath();
  c.moveTo(-158, 12); c.lineTo(135, 8); c.lineTo(174, 34); c.lineTo(164, 62); c.lineTo(-148, 66); c.lineTo(-171, 42);
  c.closePath(); c.fill();
  c.strokeStyle = 'rgba(3,5,4,.8)'; c.lineWidth = 3; c.stroke();
  // rim light
  c.strokeStyle = 'rgba(255,142,68,.26)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-150, 13); c.lineTo(132, 10); c.lineTo(168, 33); c.stroke();
  // side skirt detail
  c.strokeStyle = 'rgba(104,110,92,.18)'; c.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    c.beginPath(); c.moveTo(-120 + i * 42, 24); c.lineTo(-116 + i * 42, 58); c.stroke();
  }

  // turret, askew
  c.save();
  c.translate(-30, -28);
  c.rotate(-.16);
  c.fillStyle = '#1c2520';
  c.beginPath(); c.ellipse(0, 0, 74, 39, 0, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(7,10,8,.85)'; c.lineWidth = 3; c.stroke();
  c.strokeStyle = 'rgba(255,143,67,.2)'; c.lineWidth = 2;
  c.beginPath(); c.arc(0, 0, 63, -.7, 1.2); c.stroke();
  // barrel
  c.fillStyle = '#151c18';
  c.save(); c.rotate(.1);
  rr(c, 40, -10, 185, 20, 5); c.fill();
  c.strokeStyle = 'rgba(255,138,63,.16)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(44, -8); c.lineTo(215, -8); c.stroke();
  c.fillStyle = '#0e1411';
  rr(c, 210, -14, 24, 28, 4); c.fill();
  c.restore();
  // hatch
  c.fillStyle = '#0c1110';
  c.beginPath(); c.arc(-18, -8, 12, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(135,146,124,.25)'; c.lineWidth = 2; c.stroke();
  c.restore();

  // fire and smoke at engine deck
  const fl = .55 + Math.sin(t * 5.2) * .22 + Math.sin(t * 9.7) * .12;
  const fire = c.createRadialGradient(-66, 8, 2, -66, 8, 52);
  fire.addColorStop(0, `rgba(255,244,184,${.65 + fl * .2})`);
  fire.addColorStop(.25, `rgba(255,170,63,${.6 + fl * .2})`);
  fire.addColorStop(.6, `rgba(226,74,24,${.28 + fl * .1})`);
  fire.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = fire;
  c.beginPath(); c.arc(-66, 8, 55, 0, TAU); c.fill();
  for (let i = 0; i < 4; i++) {
    const ox = -82 + i * 17;
    c.fillStyle = `rgba(255,${132 + i * 10},${46 + i * 7},${.34 + fl * .2})`;
    c.beginPath();
    c.moveTo(ox, 24);
    c.quadraticCurveTo(ox - 13, -18 - i * 7, ox + Math.sin(t * 6 + i) * 10, -48 - fl * 34 - i * 6);
    c.quadraticCurveTo(ox + 16, -18, ox + 10, 24);
    c.closePath(); c.fill();
  }
  // sparks
  for (let i = 0; i < 8; i++) {
    const p = (t * .8 + i * .137) % 1;
    c.fillStyle = `rgba(255,176,84,${(1 - p) * .65})`;
    c.beginPath(); c.arc(-60 + Math.sin(i * 2.1 + t) * 20, 8 - p * 105, 1.2 + (1 - p) * 1.3, 0, TAU); c.fill();
  }
  c.restore();
}

function drawSandbagLine(c, x, y, w, t) {
  c.save();
  c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,.28)';
  c.beginPath(); c.ellipse(w / 2, 12, w / 2 + 12, 20, 0, 0, TAU); c.fill();
  const rows = 3;
  const bagW = 34;
  for (let r = 0; r < rows; r++) {
    const yy = r * 14;
    for (let i = 0; i < Math.ceil(w / bagW) + 1; i++) {
      const xx = -10 + i * bagW + (r % 2) * 12;
      if (xx > w + 8) continue;
      c.fillStyle = ['#817354', '#736748', '#8d7d5b', '#665b41'][(i + r) % 4];
      c.beginPath(); c.ellipse(xx, yy, bagW * .55, 9, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(35,31,23,.45)'; c.lineWidth = 1; c.stroke();
      c.strokeStyle = 'rgba(24,22,16,.55)';
      c.beginPath(); c.moveTo(xx - 5, yy - 4); c.lineTo(xx - 4, yy + 4); c.stroke();
    }
  }
  // occasional dust drift
  c.fillStyle = 'rgba(154,140,105,.06)';
  c.beginPath(); c.ellipse(w / 2 + Math.sin(t * .5) * 20, 4, w / 1.8, 7, 0, 0, TAU); c.fill();
  c.restore();
}

function drawSceneSoldier(c, x, y, s, t, idx, firing) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  const bob = Math.sin(t * 1.6 + idx * 2) * .8;
  c.translate(0, bob);
  // shadow
  c.fillStyle = 'rgba(0,0,0,.36)';
  c.beginPath(); c.ellipse(2, 22, 19, 7, 0, 0, TAU); c.fill();
  // legs crouched
  c.strokeStyle = '#1a211d'; c.lineWidth = 8; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-5, 12); c.lineTo(-17, 24); c.stroke();
  c.beginPath(); c.moveTo(4, 12); c.lineTo(13, 26); c.stroke();
  // torso
  c.fillStyle = '#26342f';
  c.beginPath(); c.ellipse(0, 1, 18, 14, -.08, 0, TAU); c.fill();
  c.fillStyle = 'rgba(89,112,100,.24)';
  c.beginPath(); c.ellipse(-3, -4, 11, 7, -.08, 0, TAU); c.fill();
  // pack
  c.fillStyle = '#20251e';
  rr(c, -19, -7, 12, 17, 3); c.fill();
  // arms / rifle
  c.strokeStyle = '#1a211d'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(-7, -2); c.lineTo(7, 6); c.stroke();
  c.strokeStyle = '#121713'; c.lineWidth = 3.4;
  c.beginPath(); c.moveTo(7, 7); c.lineTo(49, 3); c.stroke();
  c.fillStyle = '#2c352b';
  c.fillRect(17, 2, 12, 4);
  // helmet
  c.fillStyle = '#202a25';
  c.beginPath(); c.arc(0, -14, 12, Math.PI, TAU); c.lineTo(12, -6); c.lineTo(-12, -6); c.closePath(); c.fill();
  c.fillStyle = 'rgba(146,164,144,.15)';
  c.beginPath(); c.ellipse(-3, -17, 7, 3.4, -.2, 0, TAU); c.fill();
  // face shadow
  c.fillStyle = 'rgba(11,15,13,.8)';
  c.beginPath(); c.ellipse(0, -6, 9, 3.2, 0, 0, TAU); c.fill();
  // muzzle flash
  if (firing) {
    c.fillStyle = 'rgba(255,229,158,.95)';
    c.beginPath(); c.moveTo(50, 3); c.lineTo(69, -6); c.lineTo(78, 3); c.lineTo(69, 12); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,151,68,.6)';
    c.beginPath(); c.arc(60, 3, 22, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,194,93,.16)';
    c.beginPath(); c.arc(60, 3, 58, 0, TAU); c.fill();
  }
  c.restore();
}
