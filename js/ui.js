/* =========================================================================
   ASCHENFRONT — HUD, menus, audio
   ========================================================================= */
'use strict';

const UI = {
  startScreen: document.getElementById('startScreen'),
  hud: document.getElementById('hud'),
  startBtn: document.getElementById('startBtn'),
  enemyHqBar: document.getElementById('enemyHqBar'),
  enemyHqPct: document.getElementById('enemyHqPct'),
  ownHqBar: document.getElementById('ownHqBar'),
  ownHqPct: document.getElementById('ownHqPct'),
  cpValue: document.getElementById('cpValue'),
  cpFill: document.getElementById('cpFill'),
  resRate: document.getElementById('resRate'),
  sectorBonus: document.getElementById('sectorBonus'),
  gameClock: document.getElementById('gameClock'),
  waveTimer: document.getElementById('waveTimer'),
  threatLabel: document.getElementById('threatLabel'),
  missionObjective: document.getElementById('missionObjective'),
  sectorRow: document.getElementById('sectorRow'),
  chips: {},
  cardEls: {},
  alertFeed: document.getElementById('alertFeed'),
  selectedPanel: document.getElementById('selectedPanel'),
  selClass: document.getElementById('selClass'),
  selName: document.getElementById('selName'),
  selCount: document.getElementById('selCount'),
  selIcon: document.getElementById('selIcon'),
  selHpBar: document.getElementById('selHpBar'),
  selHpText: document.getElementById('selHpText'),
  selStats: document.getElementById('selStats'),
  selStatus: document.getElementById('selStatus'),
  stanceBtn: document.getElementById('stanceBtn'),
  stanceLabel: document.getElementById('stanceLabel'),
  grenadeBtn: document.getElementById('grenadeBtn'),
  grenadeLabel: document.getElementById('grenadeLabel'),
  medkitBtn: document.getElementById('medkitBtn'),
  medkitLabel: document.getElementById('medkitLabel'),
  directBtn: document.getElementById('directBtn'),
  directLayers: document.getElementById('directLayers'),
  joystickZone: document.getElementById('joystickZone'),
  joyKnob: document.getElementById('joyKnob'),
  fireBtn: document.getElementById('fireBtn'),
  targetHint: document.getElementById('targetHint'),
  reticle: document.getElementById('reticle'),
  pauseOverlay: document.getElementById('pauseOverlay'),
  helpOverlay: document.getElementById('helpOverlay'),
  endOverlay: document.getElementById('endOverlay'),
  endTitle: document.getElementById('endTitle'),
  endText: document.getElementById('endText'),
  endKicker: document.getElementById('endKicker'),
  endStats: document.getElementById('endStats'),
  soundBtn: document.getElementById('soundBtn'),
  minimapFrame: document.getElementById('minimapFrame'),
  rotation: document.getElementById('rotateOverlay')
};
UI.chips.A = UI.sectorRow.querySelector('[data-sector="A"]');
UI.chips.B = UI.sectorRow.querySelector('[data-sector="B"]');
UI.chips.C = UI.sectorRow.querySelector('[data-sector="C"]');

/* --------------------------------- audio -------------------------------- */
class AudioFX {
  constructor() {
    this.ctx = null; this.master = null; this.muted = false; this.noiseBuf = null;
    this.lastShot = 0; this.lastExplosion = 0;
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = .36;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  }
  masterGain() { return this.muted ? 0 : .36; }
  spatial(x, y, base = 1) {
    if (!game || !game.cam) return base;
    const d = dist(x, y, game.cam.x, game.cam.y);
    return base * clamp(1 - d / 950, .05, 1);
  }
  noise(dur, gain, freq = 800, q = .8, type = 'lowpass') {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + .02);
  }
  tone(freq, dur, gain, type = 'sine', slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + .02);
  }
  shot(x, y, heavy = false) {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if (now - this.lastShot < 35) return;
    this.lastShot = now;
    const vol = this.spatial(x, y, heavy ? .55 : .22);
    if (vol < .025) return;
    this.noise(heavy ? .25 : .07, vol, heavy ? 500 : 1450, .7);
    if (heavy) this.tone(62, .22, vol * .55, 'sine', -25);
  }
  explosion(x, y, big = 1) {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if (now - this.lastExplosion < 60) return;
    this.lastExplosion = now;
    const vol = this.spatial(x, y, big * .7);
    this.noise(.55, vol, 260, .4);
    this.tone(48, .45, vol * .6, 'sine', -22);
  }
  click() { this.tone(620, .045, .045, 'square', 40); }
  radio() { this.tone(880, .06, .04, 'square'); setTimeout(() => this.tone(660, .08, .03, 'square'), 80); }
  deploy() { this.tone(220, .16, .08, 'sawtooth', 180); setTimeout(() => this.tone(440, .18, .06, 'sine', 120), 110); }
  alarm() { this.tone(360, .12, .04, 'square', -80); setTimeout(() => this.tone(310, .16, .035, 'square', -60), 150); }
}
const SFX = new AudioFX();

/* ------------------------------- alerts -------------------------------- */
let alertCount = 0;
function showAlert(text, type = '', dur = 3300) {
  if (!UI.alertFeed) return;
  if (alertCount > 3) return;
  const el = document.createElement('div');
  el.className = 'alert ' + type;
  el.textContent = text;
  UI.alertFeed.appendChild(el);
  alertCount++;
  setTimeout(() => {
    el.classList.add('leaving');
    setTimeout(() => { el.remove(); alertCount = Math.max(0, alertCount - 1); }, 350);
  }, dur);
}

/* --------------------------- reinforcement cards ------------------------ */
function buildCards() {
  const bar = document.getElementById('reinforcementBar');
  bar.innerHTML = '';
  CARD_ORDER.forEach((type, i) => {
    const d = UNIT_DEFS[type];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'reinforce-card';
    b.dataset.type = type;
    b.title = `${d.label} — ${d.cost} CP`;
    b.innerHTML = `
      <span class="card-key">${i + 1}</span>
      <span class="cd-mask"></span>
      <span class="card-cdline"></span>
      <span class="card-icon">${unitIcon(type)}</span>
      <span class="card-info"><span class="card-name">${d.short}</span><span class="card-cost">${d.cost}</span></span>`;
    b.addEventListener('click', (e) => { e.stopPropagation(); requestReinforcement(type); });
    bar.appendChild(b);
    UI.cardEls[type] = b;
  });
}

function updateCards() {
  for (const type of CARD_ORDER) {
    const el = UI.cardEls[type], d = UNIT_DEFS[type];
    if (!el) continue;
    const cd = game.cardCd[type] || 0;
    el.classList.toggle('cooling', cd > .05);
    el.classList.toggle('unaffordable', game.cp < d.cost && cd <= .05);
    el.classList.toggle('affordable', game.cp >= d.cost && cd <= .05);
    const mask = el.querySelector('.cd-mask');
    if (mask) mask.textContent = Math.ceil(cd);
    const line = el.querySelector('.card-cdline');
    if (line) line.style.width = `${clamp(cd / d.cd, 0, 1) * 100}%`;
  }
}

/* ------------------------------- HUD update ----------------------------- */
let uiTick = 0;
function updateHUD(dt, now) {
  const own = game.hqs.find(h => h.team === 'player');
  const foe = game.hqs.find(h => h.team === 'enemy');
  if (own) {
    const pct = clamp(own.hp / own.maxHp, 0, 1);
    UI.ownHqBar.style.width = `${pct * 100}%`;
    UI.ownHqPct.textContent = `${Math.ceil(pct * 100)}%`;
    UI.ownHqBar.style.background = pct < .3 ? '#ff5c4d' : '#4f9ab2';
  }
  if (foe) {
    const pct = clamp(foe.hp / foe.maxHp, 0, 1);
    UI.enemyHqBar.style.width = `${pct * 100}%`;
    UI.enemyHqPct.textContent = `${Math.ceil(pct * 100)}%`;
  }
  UI.cpValue.textContent = Math.floor(game.cp);
  UI.cpFill.style.width = `${clamp(game.cp / game.maxCp, 0, 1) * 100}%`;
  const rate = commandRate();
  UI.resRate.textContent = `+${rate.toFixed(1).replace('.', ',')}/s`;
  const ownSectors = game.sectors.filter(s => s.owner === 'player').length;
  UI.sectorBonus.textContent = `SEKTOR-BONUS +${(ownSectors * 2).toFixed(1).replace('.', ',')} CP/s`;
  UI.gameClock.textContent = fmtTime(game.time);
  UI.waveTimer.textContent = game.nextWave > 0 ? fmtTime(game.nextWave) : '--:--';
  const imminent = game.nextWave < 15;
  UI.waveTimer.parentElement.classList.toggle('hot', imminent);
  UI.threatLabel.textContent = imminent ? 'FEINDWELLE NAHT' : 'FEINDAUFKLÄRUNG';
  for (const s of game.sectors) {
    const chip = UI.chips[s.id];
    if (!chip) continue;
    chip.classList.toggle('own', s.owner === 'player');
    chip.classList.toggle('enemy', s.owner === 'enemy');
    chip.classList.toggle('contest', s.contested);
    chip.querySelector('span').textContent = s.contested ? 'UMKÄMPFT' : s.owner === 'player' ? 'GESICHERT' : s.owner === 'enemy' ? 'FEINDLICH' : 'NEUTRAL';
  }
  UI.missionObjective.textContent = foe && foe.hp / foe.maxHp < .35 ? 'FEINDLICHES HQ SCHWER BESCHÄDIGT' : 'FEINDLICHES HQ ZERSTÖREN';
  UI.missionObjective.classList.toggle('danger', !!foe && foe.hp / foe.maxHp < .35);

  if (now - uiTick > 75) {
    uiTick = now;
    updateSelectedPanel();
    updateAbilityUI();
    updateCards();
  }
  drawMinimap();
}

function updateSelectedPanel() {
  const u = game.selected;
  if (!u || !u.alive) {
    UI.selectedPanel.classList.add('is-hidden');
    return;
  }
  UI.selectedPanel.classList.remove('is-hidden');
  const d = u.def;
  UI.selClass.textContent = d.category;
  UI.selName.textContent = d.label.toUpperCase();
  UI.selCount.textContent = u.kind === 'inf' ? u.members : '1';
  UI.selIcon.innerHTML = unitIcon(u.type);
  const ratio = clamp(u.hp / u.maxHp, 0, 1);
  UI.selHpBar.style.width = `${ratio * 100}%`;
  UI.selHpBar.style.background = ratio < .3
    ? 'linear-gradient(90deg,#a23226,#ff5c4d)'
    : ratio < .6 ? 'linear-gradient(90deg,#a56d2e,#ffbb63)' : 'linear-gradient(90deg,#2c92aa,#65dcff)';
  UI.selHpText.textContent = `${Math.ceil(u.hp)} / ${u.maxHp}`;
  if (u.kind === 'inf') {
    UI.selStats.innerHTML = `<span>MANN <b>${u.members}</b></span><span>SICHT <b>${d.sight}</b></span><span>REICHW. <b>${d.range}</b></span>`;
  } else {
    const ar = d.armor;
    UI.selStats.innerHTML = `<span>FRONT <b>${Math.round((1 - ar.front) * 100)}%</b></span><span>SEITE <b>${Math.round((1 - ar.side) * 100)}%</b></span><span>HECK <b>${Math.max(0, Math.round((1 - ar.rear) * 100))}%</b></span>`;
  }
  const chips = [];
  if (u.immobilized > 0) chips.push(`<span class="status-chip warn">KETTE DEFEKT ${Math.ceil(u.immobilized)}s</span>`);
  if (u.inCover) chips.push('<span class="status-chip cover">IN DECKUNG</span>');
  if (u.moving) chips.push('<span class="status-chip">BEWEGT</span>');
  if (u.attackTarget) chips.push('<span class="status-chip warn">IM KAMPF</span>');
  if (u.stance === 1) chips.push('<span class="status-chip gold">HOCKT</span>');
  if (u.stance === 2) chips.push('<span class="status-chip gold">LIEGT</span>');
  if (game.dcUnit === u) chips.push('<span class="status-chip gold">DIRECT CONTROL</span>');
  if (!chips.length) chips.push('<span class="status-chip">BEREIT</span>');
  UI.selStatus.innerHTML = chips.join('');
}

function updateAbilityUI() {
  const u = game.selected;
  const alive = u && u.alive;
  UI.stanceLabel.textContent = alive ? STANCES[u.stance].label : 'STEHEN';
  const gCD = alive ? (u.abilityCd.grenade || 0) : 0;
  const mCD = alive ? (u.abilityCd.medkit || 0) : 0;
  UI.grenadeLabel.textContent = !alive || u.kind !== 'inf' ? 'INFANTERIE' : gCD > 0 ? `${Math.ceil(gCD)}s` : game.targetMode === 'grenade' ? 'ZIEL WÄHLEN' : 'BEREIT';
  UI.medkitLabel.textContent = !alive || u.kind !== 'inf' ? 'INFANTERIE' : mCD > 0 ? `${Math.ceil(mCD)}s` : 'BEREIT';
  UI.stanceBtn.classList.toggle('dim', !alive);
  UI.grenadeBtn.classList.toggle('dim', !alive || u.kind !== 'inf');
  UI.medkitBtn.classList.toggle('dim', !alive || u.kind !== 'inf');
  UI.grenadeBtn.classList.toggle('active', game.targetMode === 'grenade');
  UI.directBtn.classList.toggle('active', !!game.dcUnit);
  UI.directLayers.classList.toggle('is-hidden', !game.dcUnit);
  document.body.classList.toggle('dc-active', !!game.dcUnit);
  // cooldown overlays
  setAbilityCooldown(UI.grenadeBtn, gCD, alive ? u.abilityMax.grenade : 1);
  setAbilityCooldown(UI.medkitBtn, mCD, alive ? u.abilityMax.medkit : 1);
  if (!alive) {
    UI.abilityCleanup?.();
  }
  if (game.targetMode) {
    UI.targetHint.classList.remove('is-hidden');
  } else UI.targetHint.classList.add('is-hidden');
}

function setAbilityCooldown(btn, cd, max) {
  if (!btn) return;
  const ring = btn.querySelector('.ability-ring');
  const frac = clamp(cd / Math.max(.1, max), 0, 1);
  if (ring) {
    ring.style.background = `conic-gradient(from -90deg, rgba(255,155,74,.72) ${(1 - frac) * 360}deg, transparent 0deg)`;
    ring.style.mask = 'radial-gradient(circle, transparent 57%, #000 60%)';
    ring.style.webkitMask = 'radial-gradient(circle, transparent 57%, #000 60%)';
  }
  btn.classList.toggle('cooling', cd > .4);
  if (cd > .4) btn.dataset.cd = Math.ceil(cd);
  else delete btn.dataset.cd;
}

/* -------------------------------- menus --------------------------------- */
function showStart() {
  UI.startScreen.classList.remove('is-hidden');
  UI.hud.classList.add('is-hidden');
}
function hideStart() {
  UI.startScreen.classList.add('is-hidden');
  UI.hud.classList.remove('is-hidden');
}
function showPause() {
  UI.pauseOverlay.classList.remove('is-hidden');
}
function hidePause() {
  UI.pauseOverlay.classList.add('is-hidden');
}
function showHelp() {
  UI.helpOverlay.classList.remove('is-hidden');
}
function hideHelp() {
  UI.helpOverlay.classList.add('is-hidden');
}
function showEnd(victory, stats) {
  UI.endOverlay.classList.remove('is-hidden');
  UI.endTitle.textContent = victory ? 'SIEG' : 'NIEDERLAGE';
  UI.endKicker.textContent = victory ? 'EINSATZ ERFOLGREICH' : 'VERBINDUNG VERLOREN';
  UI.endText.textContent = victory
    ? 'Der feindliche Befehlsknoten ist zerstört. Sektor 7 ist gesichert.'
    : 'Das eigene Hauptquartier ist gefallen. Der Rückzugsbefehl kam zu spät.';
  const endCard = UI.endOverlay.querySelector('.end-card');
  endCard.classList.toggle('defeat', !victory);
  UI.endStats.innerHTML = `
    <div><b>${fmtTime(stats.time)}</b><span>DAUER</span></div>
    <div><b>${stats.kills}</b><span>ABSCHÜSSE</span></div>
    <div><b>${stats.sectors}</b><span>SEKTOREN</span></div>
    <div><b>${stats.lost}</b><span>VERLUSTE</span></div>`;
  SFX.radio();
}

function attachUI() {
  UI.startBtn.addEventListener('click', () => startGame());
  document.getElementById('resumeBtn').addEventListener('click', () => resumeGame());
  document.getElementById('restartBtn').addEventListener('click', () => { hidePause(); startGame(); });
  document.getElementById('againBtn').addEventListener('click', () => { UI.endOverlay.classList.add('is-hidden'); startGame(); });
  document.getElementById('pauseBtn').addEventListener('click', () => { togglePause(); });
  document.getElementById('helpBtn').addEventListener('click', () => { if (game.state === 'playing') pauseGame(); showHelp(); });
  document.getElementById('helpClose').addEventListener('click', () => { hideHelp(); if (game.state === 'paused') resumeGame(); });
  document.getElementById('helpOk').addEventListener('click', () => { hideHelp(); if (game.state === 'paused') resumeGame(); });
  UI.soundBtn.addEventListener('click', () => {
    SFX.muted = !SFX.muted;
    UI.soundBtn.classList.toggle('muted', SFX.muted);
    if (!SFX.muted) SFX.click();
    showAlert(SFX.muted ? 'AUDIO DEAKTIVIERT' : 'AUDIO AKTIVIERT', '', 1600);
  });
  UI.stanceBtn.addEventListener('click', () => cycleStance());
  UI.grenadeBtn.addEventListener('click', () => toggleGrenadeMode());
  UI.medkitBtn.addEventListener('click', () => useMedkit());
  UI.directBtn.addEventListener('click', () => toggleDirectControl());
  UI.minimapFrame.addEventListener('pointerdown', (e) => {
    if (game.state !== 'playing') return;
    e.stopPropagation();
    const rect = minimap.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * WORLD.w;
    const y = (e.clientY - rect.top) / rect.height * WORLD.h;
    game.cam.x = clamp(x, 200, WORLD.w - 200);
    game.cam.y = clamp(y, 150, WORLD.h - 150);
    clampCamera();
    game.camTarget = null;
    SFX.click();
  });
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Escape') {
      if (game.state === 'playing') pauseGame();
      else if (game.state === 'paused') resumeGame();
    }
    if (game.state !== 'playing') return;
    const idx = parseInt(e.key, 10) - 1;
    if (idx >= 0 && idx < CARD_ORDER.length) requestReinforcement(CARD_ORDER[idx]);
    if (e.code === 'Space') { e.preventDefault(); toggleDirectControl(); }
    if (e.key.toLowerCase() === 'q') cycleStance();
    if (e.key.toLowerCase() === 'e') toggleGrenadeMode();
    if (e.key.toLowerCase() === 'r') useMedkit();
  });
}
