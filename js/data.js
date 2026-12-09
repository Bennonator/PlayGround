/* =========================================================================
   ASCHENFRONT — data, geometry and shared helpers
   ========================================================================= */
'use strict';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const dist2 = (ax, ay, bx, by) => (bx - ax) ** 2 + (by - ay) ** 2;
const norm = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };
const angleTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
const angleDiff = (a, b) => { let d = (b - a + Math.PI) % TAU; if (d < 0) d += TAU; return d - Math.PI; };
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = arr => arr[(Math.random() * arr.length) | 0];
const fmtTime = s => { s = Math.max(0, Math.floor(s)); return `${String((s / 60) | 0).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const pad2 = n => String(n).padStart(2, '0');
const easeOut = t => 1 - (1 - t) ** 3;

/* ------------------------------- settings -------------------------------- */
const DEFAULT_SETTINGS = {
  volume: .78,
  touchSensitivity: 1,
  zoomSensitivity: 1,
  screenShake: true,
  muted: false
};
const SETTINGS = (() => {
  try {
    const raw = localStorage.getItem('aschenfront.settings.v1');
    if (!raw) return { ...DEFAULT_SETTINGS };
    return Object.assign({}, DEFAULT_SETTINGS, JSON.parse(raw));
  } catch (e) { return { ...DEFAULT_SETTINGS }; }
})();
function saveSettings() {
  try { localStorage.setItem('aschenfront.settings.v1', JSON.stringify(SETTINGS)); } catch (e) { /* private mode */ }
}
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const WORLD = { w: 3000, h: 2000 };
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d', { alpha: false });
const minimap = document.getElementById('minimap');
const mmCtx = minimap.getContext('2d');
let W = innerWidth, H = innerHeight, DPR = Math.min(devicePixelRatio || 1, 2);
const fogCanvas = document.createElement('canvas');
const fogCtx = fogCanvas.getContext('2d');
const bgCanvas = document.createElement('canvas');
const bgCtx = bgCanvas.getContext('2d');

/* ---------------------------------- map --------------------------------- */
const ROADS = [
  { x: 0, y: 900, w: 3000, h: 175, main: true },
  { x: 0, y: 1520, w: 3000, h: 100 },
  { x: 1370, y: 0, w: 170, h: 2000, main: true },
  { x: 650, y: 0, w: 90, h: 2000 },
  { x: 2270, y: 0, w: 100, h: 2000 },
  { x: 1370, y: 455, w: 1630, h: 95 },
  { x: 260, y: 1250, w: 100, h: 750 }
];

const BUILDINGS = [
  { x: 60, y: 50, w: 210, h: 170, type: 'ruin', seed: 11 },
  { x: 350, y: 80, w: 220, h: 145, type: 'warehouse', seed: 12 },
  { x: 840, y: 55, w: 215, h: 180, type: 'block', seed: 13 },
  { x: 1105, y: 80, w: 195, h: 140, type: 'ruin', seed: 14 },
  { x: 1640, y: 60, w: 220, h: 170, type: 'block', seed: 15 },
  { x: 1920, y: 70, w: 205, h: 145, type: 'ruin', seed: 16 },
  { x: 2380, y: 40, w: 160, h: 140, type: 'warehouse', seed: 17 },
  { x: 70, y: 560, w: 220, h: 190, type: 'ruin', seed: 21 },
  { x: 360, y: 530, w: 190, h: 150, type: 'block', seed: 22 },
  { x: 820, y: 540, w: 225, h: 180, type: 'warehouse', seed: 23 },
  { x: 1100, y: 565, w: 180, h: 155, type: 'ruin', seed: 24 },
  { x: 1650, y: 550, w: 220, h: 190, type: 'block', seed: 25 },
  { x: 2000, y: 560, w: 190, h: 150, type: 'ruin', seed: 26 },
  { x: 2470, y: 580, w: 200, h: 165, type: 'block', seed: 27 },
  { x: 70, y: 1190, w: 230, h: 180, type: 'ruin', seed: 31 },
  { x: 365, y: 1220, w: 180, h: 150, type: 'block', seed: 32 },
  { x: 820, y: 1170, w: 250, h: 200, type: 'warehouse', seed: 33 },
  { x: 1110, y: 1260, w: 170, h: 130, type: 'ruin', seed: 34 },
  { x: 1660, y: 1180, w: 220, h: 180, type: 'block', seed: 35 },
  { x: 2000, y: 1210, w: 225, h: 190, type: 'ruin', seed: 36 },
  { x: 2490, y: 1160, w: 200, h: 190, type: 'warehouse', seed: 37 },
  { x: 60, y: 1590, w: 180, h: 140, type: 'warehouse', seed: 41 },
  { x: 650, y: 1650, w: 220, h: 170, type: 'ruin', seed: 42 },
  { x: 980, y: 1740, w: 210, h: 150, type: 'block', seed: 43 },
  { x: 2500, y: 1660, w: 250, h: 180, type: 'ruin', seed: 44 },
  { x: 1820, y: 1610, w: 180, h: 135, type: 'warehouse', seed: 45 }
];

const SECTOR_DEFS = [
  { id: 'A', x: 835, y: 1025, radius: 122 },
  { id: 'B', x: 1515, y: 1005, radius: 132 },
  { id: 'C', x: 2210, y: 815, radius: 122 }
];

const HQ_DEFS = [
  { team: 'player', x: 180, y: 1750, w: 250, h: 150, hp: 2800 },
  { team: 'enemy', x: 2600, y: 245, w: 250, h: 180, hp: 2600 }
];

const PLAYER_SPAWNS = [
  { x: 525, y: 1840 }, { x: 595, y: 1750 }, { x: 545, y: 1650 }, { x: 465, y: 1600 }
];
const ENEMY_SPAWNS = [
  { x: 2485, y: 510 }, { x: 2565, y: 545 }, { x: 2410, y: 555 }, { x: 2520, y: 610 }
];

const COVER_DEFS = [
  // own base
  { x: 470, y: 1700, w: 112, h: 27, type: 'sandbag' },
  { x: 310, y: 1628, w: 27, h: 100, type: 'sandbag' },
  { x: 565, y: 1880, w: 118, h: 27, type: 'sandbag' },
  { x: 235, y: 1810, w: 27, h: 98, type: 'sandbag' },
  { x: 640, y: 1600, w: 108, h: 28, type: 'barrier' },
  // sector A
  { x: 748, y: 968, w: 124, h: 28, type: 'sandbag' },
  { x: 792, y: 1115, w: 28, h: 108, type: 'sandbag' },
  { x: 920, y: 1048, w: 100, h: 30, type: 'barrier' },
  { x: 880, y: 913, w: 105, h: 27, type: 'sandbag' },
  { x: 1000, y: 952, w: 33, h: 105, type: 'wall' },
  // sector B
  { x: 1382, y: 976, w: 122, h: 29, type: 'sandbag' },
  { x: 1642, y: 968, w: 30, h: 112, type: 'barrier' },
  { x: 1428, y: 1082, w: 145, h: 29, type: 'sandbag' },
  { x: 1570, y: 866, w: 108, h: 29, type: 'sandbag' },
  { x: 1710, y: 1038, w: 112, h: 30, type: 'barrier' },
  { x: 1498, y: 1146, w: 124, h: 30, type: 'sandbag' },
  // sector C
  { x: 2118, y: 818, w: 124, h: 29, type: 'sandbag' },
  { x: 2338, y: 842, w: 29, h: 122, type: 'barrier' },
  { x: 2195, y: 695, w: 106, h: 27, type: 'sandbag' },
  { x: 2238, y: 938, w: 132, h: 31, type: 'wall' },
  { x: 2060, y: 746, w: 27, h: 92, type: 'sandbag' },
  // road cover
  { x: 1040, y: 950, w: 112, h: 28, type: 'sandbag' },
  { x: 1200, y: 1000, w: 100, h: 29, type: 'barrier' },
  { x: 1878, y: 968, w: 122, h: 29, type: 'sandbag' },
  { x: 1960, y: 1040, w: 96, h: 29, type: 'barrier' },
  { x: 448, y: 952, w: 120, h: 27, type: 'sandbag' },
  { x: 2370, y: 1030, w: 103, h: 29, type: 'sandbag' },
  { x: 1080, y: 1442, w: 103, h: 29, type: 'sandbag' },
  { x: 1978, y: 1510, w: 112, h: 29, type: 'barrier' },
  { x: 880, y: 1470, w: 100, h: 29, type: 'sandbag' },
  { x: 520, y: 1380, w: 122, h: 27, type: 'sandbag' },
  { x: 730, y: 760, w: 112, h: 27, type: 'wall' },
  { x: 1580, y: 1210, w: 27, h: 100, type: 'wall' },
  { x: 2160, y: 650, w: 120, h: 27, type: 'barrier' },
  { x: 1280, y: 840, w: 92, h: 27, type: 'sandbag' },
  { x: 2080, y: 1090, w: 108, h: 28, type: 'sandbag' },
  // wrecks
  { x: 1070, y: 878, w: 86, h: 40, type: 'wreck' },
  { x: 1898, y: 1032, w: 88, h: 40, type: 'wreck' },
  { x: 2218, y: 892, w: 82, h: 38, type: 'wreck' },
  { x: 678, y: 1044, w: 86, h: 38, type: 'wreck' },
  { x: 1508, y: 1238, w: 88, h: 40, type: 'wreck' },
  { x: 2420, y: 508, w: 84, h: 38, type: 'wreck' },
  { x: 1240, y: 720, w: 84, h: 38, type: 'wreck' },
  // enemy approach
  { x: 2460, y: 720, w: 115, h: 28, type: 'sandbag' },
  { x: 2580, y: 600, w: 28, h: 100, type: 'barrier' },
  { x: 2340, y: 420, w: 100, h: 28, type: 'sandbag' },
  { x: 2690, y: 470, w: 120, h: 29, type: 'sandbag' }
];

const COVER_TYPES = {
  sandbag: { hp: 130, protection: 0.42, sight: false, label: 'SANDSACK' },
  barrier: { hp: 260, protection: 0.58, sight: true, label: 'BARRIERE' },
  wreck: { hp: 190, protection: 0.54, sight: true, label: 'WRACK' },
  wall: { hp: 320, protection: 0.64, sight: true, label: 'MAUER' }
};

const UNIT_DEFS = {
  rifle: {
    label: 'Schützentrupp', short: 'SCHÜTZEN', category: 'INFANTERIE', cost: 80, cd: 6,
    hp: 210, speed: 82, sight: 455, range: 315, damage: 10, rate: 0.46, accuracy: 0.78,
    members: 4, radius: 16, kind: 'inf', icon: 'rifle', desc: 'Ausgeglichene Infanterie'
  },
  mg: {
    label: 'MG-Trupp', short: 'MG-TRUPP', category: 'INFANTERIE', cost: 110, cd: 9,
    hp: 175, speed: 60, sight: 480, range: 390, damage: 6.5, rate: 0.105, accuracy: 0.57,
    members: 2, radius: 16, kind: 'inf', icon: 'mg', desc: 'Unterdrückungsfeuer'
  },
  at: {
    label: 'Panzerjäger', short: 'PANZERJÄGER', category: 'INFANTERIE', cost: 130, cd: 11,
    hp: 155, speed: 66, sight: 470, range: 370, damage: 115, rate: 2.15, accuracy: 0.88,
    members: 2, radius: 16, kind: 'inf', icon: 'at', projectile: 'rocket', antiArmor: true,
    desc: 'Panzerabwehrrakete'
  },
  scout: {
    label: 'Spähtrupp', short: 'SPÄHER', category: 'AUFKLÄRUNG', cost: 60, cd: 5,
    hp: 115, speed: 108, sight: 605, range: 300, damage: 8, rate: 0.38, accuracy: 0.86,
    members: 2, radius: 15, kind: 'inf', icon: 'scout', desc: 'Weite Sicht, schnell'
  },
  ifv: {
    label: 'Schützenpanzer', short: 'SPZ', category: 'FAHRZEUG', cost: 180, cd: 15,
    hp: 395, speed: 104, sight: 510, range: 405, damage: 28, rate: 0.7, accuracy: 0.8,
    radius: 22, kind: 'vehicle', icon: 'ifv', projectile: 'autocannon', turret: true,
    armor: { front: 0.34, side: 0.9, rear: 1.35 }, desc: 'Schnelle Feuerunterstützung'
  },
  tank: {
    label: 'M1 Kampfpanzer', short: 'KAMPFPANZER', category: 'PANZER', cost: 280, cd: 24,
    hp: 760, speed: 78, sight: 535, range: 510, damage: 145, rate: 3.1, accuracy: 0.93,
    radius: 29, kind: 'vehicle', icon: 'tank', projectile: 'shell', turret: true,
    armor: { front: 0.3, side: 0.95, rear: 1.5 }, desc: 'Schwere Schockwaffe'
  }
};

const CARD_ORDER = ['rifle', 'mg', 'at', 'scout', 'ifv', 'tank'];
const STANCES = [
  { key: 'stand', label: 'STEHEN', speed: 1, accuracy: 1, cover: 0, height: 1 },
  { key: 'crouch', label: 'HOCKEN', speed: 0.72, accuracy: 1.07, cover: 0.1, height: 0.7 },
  { key: 'prone', label: 'LIEGEN', speed: 0.42, accuracy: 1.13, cover: 0.19, height: 0.42 }
];

/* ------------------------------- missions -------------------------------- */
const MISSIONS = [
  {
    id: 'm1', code: 'OP-01', name: 'Vorstoß in die Ruinen', short: 'RUINEN',
    difficulty: 'LEICHT', difficultyClass: 'easy',
    briefing: 'Zwei Infanterietrupps und ein Kampfpanzer stehen bereit. Stoßen Sie über die Hauptstraße nach Norden vor, sichern Sie Sektor A und brechen Sie den feindlichen Befehlsknoten im Nordosten.',
    tip: 'Sandsäcke und Wracks unterbrechen die Sichtlinie. Lassen Sie die Infanterie vorrücken und den Panzer als Schild folgen.',
    objectiveType: 'destroy', objectiveText: 'FEINDLICHES HQ ZERSTÖREN',
    startCp: 340, maxCp: 620, playerHqHp: 3000, enemyHqHp: 2400,
    waveBase: 52, waveMin: 34, waveDiv: 70, enemyCap: 21,
    wavePattern: [
      ['rifle', 'at'], ['rifle', 'mg', 'ifv'], ['rifle', 'at', 'tank'], ['mg', 'rifle', 'ifv']
    ],
    mapTarget: { x: 835, y: 1025 },
    enemyLabel: 'Infanterie · MG-Trupps · Kampfpanzer',
    friendlyLabel: '2× Infanterie · 1× Kampfpanzer',
    playerUnits: [
      { type: 'rifle', x: 520, y: 1790 },
      { type: 'mg', x: 635, y: 1725 },
      { type: 'tank', x: 430, y: 1590 }
    ],
    enemyUnits: [
      { type: 'rifle', x: 762, y: 995, guardSector: 'A' },
      { type: 'mg', x: 900, y: 1055, guardSector: 'A' },
      { type: 'at', x: 1490, y: 920, guardSector: 'B' },
      { type: 'rifle', x: 1435, y: 1060, guardSector: 'B' },
      { type: 'at', x: 2160, y: 748, guardSector: 'C' },
      { type: 'rifle', x: 2285, y: 890, guardSector: 'C' },
      { type: 'rifle', x: 2540, y: 500, guardSector: 'HQ' },
      { type: 'tank', x: 2465, y: 585, guardSector: 'HQ', aiPassive: true }
    ]
  },
  {
    id: 'm2', code: 'OP-02', name: 'Hinterhalt an der Kreuzung', short: 'KREUZUNG',
    difficulty: 'MITTEL', difficultyClass: 'medium',
    briefing: 'Der Feind hat die Kreuzung B mit Schützen, MG-Nestern und einem Schützenpanzer abgeriegelt. Nutzen Sie die Seitenstraßen, zerschlagen Sie den Hinterhalt und nehmen Sie den Verkehrsknoten.',
    tip: 'Der SPZ ist schnell, aber an den Flanken verwundbar. Panzerjäger aus der zweiten Reihe feuern, sobald die Sichtlinie frei ist.',
    objectiveType: 'destroy', objectiveText: 'KREUZUNG B SICHERN · HQ ZERSTÖREN',
    startCp: 290, maxCp: 650, playerHqHp: 2800, enemyHqHp: 2700,
    waveBase: 44, waveMin: 29, waveDiv: 62, enemyCap: 23,
    wavePattern: [
      ['rifle', 'at', 'ifv'], ['mg', 'rifle', 'ifv'], ['at', 'tank', 'rifle'], ['rifle', 'mg', 'at']
    ],
    mapTarget: { x: 1515, y: 1005 },
    enemyLabel: 'Schützen · MG · Panzerjäger · SPZ · Kampfpanzer',
    friendlyLabel: 'Schützen · Panzerjäger · SPZ · Späher',
    playerUnits: [
      { type: 'rifle', x: 540, y: 1800 },
      { type: 'at', x: 655, y: 1730 },
      { type: 'ifv', x: 430, y: 1610 },
      { type: 'scout', x: 350, y: 1740 }
    ],
    enemyUnits: [
      { type: 'rifle', x: 762, y: 995, guardSector: 'A' },
      { type: 'mg', x: 900, y: 1055, guardSector: 'A' },
      { type: 'rifle', x: 1435, y: 1060, guardSector: 'B' },
      { type: 'mg', x: 1500, y: 930, guardSector: 'B' },
      { type: 'at', x: 1490, y: 920, guardSector: 'B' },
      { type: 'ifv', x: 1615, y: 1000, guardSector: 'B' },
      { type: 'rifle', x: 1380, y: 1120, guardSector: 'B' },
      { type: 'at', x: 2160, y: 748, guardSector: 'C' },
      { type: 'rifle', x: 2285, y: 890, guardSector: 'C' },
      { type: 'rifle', x: 2540, y: 500, guardSector: 'HQ' },
      { type: 'tank', x: 2465, y: 585, guardSector: 'HQ', aiPassive: true }
    ]
  },
  {
    id: 'm3', code: 'OP-03', name: 'Verteidigung der Stellung', short: 'STELLUNG',
    difficulty: 'HARDCORE', difficultyClass: 'hard',
    briefing: 'Der Feind wirft alles auf die eigene Stellung am südlichen Stadtrand. Halten Sie das Hauptquartier sechs Minuten lang, während die Verstärkungswellen dichter werden. Ein Gegenstoß ist nicht möglich.',
    tip: 'Ziehen Sie die Infanterie in die Sandsacklinie zurück. Der Panzer deckt die Straße, Panzerjäger bleiben in zweiter Reihe gegen Kettenfahrzeuge.',
    objectiveType: 'survive', objectiveText: 'EIGENE STELLUNG 6:00 HALTEN', defendTime: 360,
    startCp: 240, maxCp: 700, playerHqHp: 2400, enemyHqHp: 3200,
    waveBase: 34, waveMin: 20, waveDiv: 48, enemyCap: 26,
    wavePattern: [
      ['rifle', 'mg', 'at'], ['rifle', 'ifv', 'at'], ['tank', 'rifle', 'at'], ['ifv', 'mg', 'rifle'], ['tank', 'ifv', 'mg']
    ],
    mapTarget: { x: 620, y: 1620 },
    enemyLabel: 'Infanterie · SPZ · Kampfpanzer · Panzerjäger',
    friendlyLabel: '3× Infanterie · Panzerjäger · Kampfpanzer',
    playerUnits: [
      { type: 'rifle', x: 525, y: 1810 },
      { type: 'rifle', x: 640, y: 1760 },
      { type: 'mg', x: 690, y: 1830 },
      { type: 'at', x: 445, y: 1690 },
      { type: 'tank', x: 350, y: 1580 }
    ],
    enemyUnits: [
      { type: 'rifle', x: 762, y: 995, guardSector: 'A' },
      { type: 'mg', x: 900, y: 1055, guardSector: 'A' },
      { type: 'at', x: 1490, y: 920, guardSector: 'B' },
      { type: 'rifle', x: 1435, y: 1060, guardSector: 'B' },
      { type: 'ifv', x: 2210, y: 760, guardSector: 'C' },
      { type: 'rifle', x: 2285, y: 890, guardSector: 'C' },
      { type: 'rifle', x: 2540, y: 500, guardSector: 'HQ' }
    ]
  }
];
const MISSION_BY_ID = Object.fromEntries(MISSIONS.map(m => [m.id, m]));

/* -------------------------------- arsenal -------------------------------- */
const ARSENAL_CATEGORIES = {
  infantry: ['rifle', 'mg', 'at', 'scout'],
  vehicles: ['ifv', 'tank'],
  equipment: ['cannon', 'autocannon', 'grenade', 'medkit', 'sandbag', 'barrier', 'wreck', 'wall']
};
const ARSENAL_INFO = {
  rifle: {
    weapon: 'Sturmgewehr 7,62 mm', ammo: '160 Schuss', grenades: '2 × Splittergranate',
    coverBonus: '+42 %', accuracy: '78 %', dps: '21,7', note: 'Ausgeglichener Trupp für den Häuserkampf. Vier Mann, hohe Feuerrate und gute Deckungsnutzung.'
  },
  mg: {
    weapon: 'MG 42 · 7,92 mm', ammo: '600 Schuss', grenades: '1 × Rauchgranate',
    coverBonus: '+42 %', accuracy: '57 %', dps: '35,4', note: 'Unterdrückungsfeuer mit hoher Kadenz. Gegen Fahrzeuge nur begrenzt wirksam, dafür tödlich gegen Infanterie im Offenen.'
  },
  at: {
    weapon: 'Panzerabwehrrakete', ammo: '6 Raketen', grenades: '2 × Nebelgranate',
    coverBonus: '+42 %', accuracy: '88 %', dps: '26,7', note: 'Spezialist gegen Kettenfahrzeuge. Lange Nachladezeit, dafür hoher Durchschlag und automatische Zielwahl gegen Panzer.'
  },
  scout: {
    weapon: 'Karabiner · Aufklärung', ammo: '90 Schuss', grenades: '3 × Rauchgranate',
    coverBonus: '+42 %', accuracy: '86 %', dps: '17,5', note: 'Schneller Spähtrupp mit weiter Sicht. Deckt Feindbewegungen auf und eignet sich zum Flankieren und Einnehmen von Sektoren.'
  },
  ifv: {
    weapon: '20-mm-Maschinenkanone', ammo: '480 Schuss', grenades: '—',
    coverBonus: 'Fahrzeugpanzerung', accuracy: '80 %', penetration: '48 mm',
    armor: { front: 85, side: 42, rear: 24 },
    modules: ['Ketten', 'Turm', 'Optik'],
    note: 'Schneller Schützenpanzer mit Autokanone. Starke Front, empfindliche Seiten und ein verwundbarer Turm. Ketten können immobilisiert werden.'
  },
  tank: {
    weapon: '105-mm-Kampfkanone', ammo: '34 Granaten', grenades: '—',
    coverBonus: 'Fahrzeugpanzerung', accuracy: '93 %', penetration: '390 mm',
    armor: { front: 320, side: 110, rear: 64 },
    modules: ['Ketten', 'Turm', 'Optik', 'Munitionsbunker'],
    note: 'Schwere Schockwaffe gegen Panzer und Stellungen. Die Front hält fast alles, Seite und Heck sind verwundbar. Kettenreffer stoppen das Fahrzeug.'
  }
};
const ARSENAL_EQUIPMENT = {
  cannon: {
    label: '105-mm-Kampfkanone', category: 'WAFFE', icon: 'tank', preview: 'cannon',
    stats: [['DURCHSCHLAG', '390 mm'], ['KALIBER', '105 mm'], ['FEUERRATE', '19,4 / min'], ['REICHWEITE', '510 m'], ['MUNITION', '34 Granaten']],
    note: 'Hauptwaffe des Kampfpanzers. Wirkt gegen gepanzerte Ziele und zerstört Deckung mit Flächenschaden.'
  },
  autocannon: {
    label: '20-mm-Maschinenkanone', category: 'WAFFE', icon: 'ifv', preview: 'autocannon',
    stats: [['DURCHSCHLAG', '48 mm'], ['KALIBER', '20 mm'], ['FEUERRATE', '86 / min'], ['REICHWEITE', '405 m'], ['MUNITION', '480 Schuss']],
    note: 'Schnellfeuerwaffe des Schützenpanzers. Unterdrückt Infanterie und beschädigt leichte Fahrzeuge.'
  },
  grenade: {
    label: 'M24 Splittergranate', category: 'AUSRÜSTUNG', icon: 'grenade', preview: 'grenade',
    stats: [['SPRENGKRAFT', '92'], ['RADIUS', '92 m'], ['WURFWEITE', '430 m'], ['ABKÜHLUNG', '13 s'], ['VORRAT', '2 pro Trupp']],
    note: 'Zerstört Sandsäcke, Barrieren und Wracks. Nach dem Aktivieren Zielpunkt auf der Karte antippen.'
  },
  medkit: {
    label: 'Verbandkasten', category: 'AUSRÜSTUNG', icon: 'medkit', preview: 'medkit',
    stats: [['HEILUNG', '72 HP'], ['ABKÜHLUNG', '24 s'], ['NUTZUNG', 'Infanterie'], ['REICHWEITE', 'selbst'], ['VORRAT', '3 pro Trupp']],
    note: 'Stabilisiert den ausgewählten Trupp. Nur für Infanterie verfügbar und nicht während des Feuerkampfs einsetzbar.'
  },
  sandbag: {
    label: 'Sandsackstellung', category: 'DECKUNG', icon: 'sandbag', preview: 'sandbag',
    stats: [['LEBENSPUNKTE', '130'], ['SCHUTZ', '42 %'], ['SICHTBLOCK', 'Nein'], ['ZERSTÖRBAR', 'Ja'], ['BONUS', 'Automatisch']],
    note: 'Leichte Deckung gegen Handfeuerwaffen. Einheiten suchen sie automatisch auf, Granaten und Panzergranaten zerstören sie.'
  },
  barrier: {
    label: 'Betonbarriere', category: 'DECKUNG', icon: 'barrier', preview: 'barrier',
    stats: [['LEBENSPUNKTE', '260'], ['SCHUTZ', '58 %'], ['SICHTBLOCK', 'Ja'], ['ZERSTÖRBAR', 'Ja'], ['BONUS', 'Automatisch']],
    note: 'Schwere Deckung, die auch Sichtlinien unterbricht. Gute Stellung gegen Straßenachsen und Fahrzeuge.'
  },
  wreck: {
    label: 'Brennendes Wrack', category: 'DECKUNG', icon: 'wreck', preview: 'wreck',
    stats: [['LEBENSPUNKTE', '190'], ['SCHUTZ', '54 %'], ['SICHTBLOCK', 'Ja'], ['ZERSTÖRBAR', 'Ja'], ['BONUS', 'Automatisch']],
    note: 'Ausgebrannte Fahrzeuge bieten Schutz und blockieren Sicht. Sie können als Teil der Stadtkulisse nicht repariert werden.'
  },
  wall: {
    label: 'Mauerrest', category: 'DECKUNG', icon: 'wall', preview: 'wall',
    stats: [['LEBENSPUNKTE', '320'], ['SCHUTZ', '64 %'], ['SICHTBLOCK', 'Ja'], ['ZERSTÖRBAR', 'Ja'], ['BONUS', 'Automatisch']],
    note: 'Stärkste verfügbare Deckung. Hält mehrere Treffer aus, bricht aber unter konzentriertem Beschuss zusammen.'
  }
};


/* -------------------------------- geometry ------------------------------- */
function pointInRect(x, y, r, pad = 0) {
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}
function pointRectDist(x, y, r) {
  const cx = clamp(x, r.x, r.x + r.w), cy = clamp(y, r.y, r.y + r.h);
  return Math.hypot(x - cx, y - cy);
}
function segRect(x1, y1, x2, y2, r) {
  const dx = x2 - x1, dy = y2 - y1;
  let t0 = 0, t1 = 1;
  const p = [-dx, dx, -dy, dy];
  const q = [x1 - r.x, r.x + r.w - x1, y1 - r.y, r.y + r.h - y1];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-8) { if (q[i] < 0) return false; }
    else {
      const t = q[i] / p[i];
      if (p[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
      else { if (t < t0) return false; if (t < t1) t1 = t; }
    }
  }
  return true;
}
function rayRect(ox, oy, dx, dy, r, maxT) {
  let t0 = 0, t1 = maxT;
  const inv = (v) => v === 0 ? Infinity : 1 / v;
  const tx1 = (r.x - ox) * inv(dx), tx2 = (r.x + r.w - ox) * inv(dx);
  const ty1 = (r.y - oy) * inv(dy), ty2 = (r.y + r.h - oy) * inv(dy);
  const tminx = Math.min(tx1, tx2), tmaxx = Math.max(tx1, tx2);
  const tminy = Math.min(ty1, ty2), tmaxy = Math.max(ty1, ty2);
  t0 = Math.max(t0, tminx, tminy); t1 = Math.min(t1, tmaxx, tmaxy);
  if (t0 <= t1 && t1 >= 0 && t0 <= maxT) return t0 >= 0 ? t0 : t1;
  return Infinity;
}
function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
function rotatePoint(x, y, cx, cy, a) {
  const c = Math.cos(a), s = Math.sin(a), dx = x - cx, dy = y - cy;
  return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c };
}

/* ------------------------------- navigation ------------------------------ */
const NAV = { cell: 40, cols: Math.ceil(WORLD.w / 40), rows: Math.ceil(WORLD.h / 40), grid: null };
function buildNav() {
  NAV.grid = new Uint8Array(NAV.cols * NAV.rows);
  for (let y = 0; y < NAV.rows; y++) {
    for (let x = 0; x < NAV.cols; x++) {
      const wx = x * NAV.cell + NAV.cell / 2, wy = y * NAV.cell + NAV.cell / 2;
      let blocked = wx < 24 || wy < 24 || wx > WORLD.w - 24 || wy > WORLD.h - 24;
      if (!blocked) {
        for (const b of BUILDINGS) {
          if (pointInRect(wx, wy, b, 17)) { blocked = true; break; }
        }
      }
      if (!blocked) {
        for (const h of HQ_DEFS) {
          if (pointInRect(wx, wy, { x: h.x - 8, y: h.y - 8, w: h.w + 16, h: h.h + 16 })) { blocked = true; break; }
        }
      }
      NAV.grid[y * NAV.cols + x] = blocked ? 1 : 0;
    }
  }
}
function isBlockedPoint(x, y, pad = 14) {
  if (x < 20 || y < 20 || x > WORLD.w - 20 || y > WORLD.h - 20) return true;
  for (const b of BUILDINGS) if (pointInRect(x, y, b, pad)) return true;
  for (const h of HQ_DEFS) if (pointInRect(x, y, { x: h.x - 8, y: h.y - 8, w: h.w + 16, h: h.h + 16 }, pad)) return true;
  return false;
}
function walkableLine(x1, y1, x2, y2, pad = 14) {
  const d = dist(x1, y1, x2, y2), steps = Math.max(2, Math.ceil(d / 24));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (isBlockedPoint(lerp(x1, x2, t), lerp(y1, y2, t), pad)) return false;
  }
  return true;
}
function nearestOpen(x, y) {
  if (!isBlockedPoint(x, y, 16)) return { x, y };
  for (let r = 20; r <= 180; r += 20) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const nx = x + Math.cos(a) * r, ny = y + Math.sin(a) * r;
      if (!isBlockedPoint(nx, ny, 15)) return { x: nx, y: ny };
    }
  }
  return { x: clamp(x, 45, WORLD.w - 45), y: clamp(y, 45, WORLD.h - 45) };
}
class MinHeap {
  constructor() { this.a = []; }
  push(node) {
    const a = this.a; a.push(node); let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (a[p].f <= a[i].f) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      while (true) {
        let l = i * 2 + 1, r = l + 1, m = i;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break; [a[i], a[m]] = [a[m], a[i]]; i = m;
      }
    }
    return top;
  }
  get size() { return this.a.length; }
}
function findPath(sx, sy, tx, ty) {
  const start = nearestOpen(sx, sy), goal = nearestOpen(tx, ty);
  const sc = clamp((start.x / NAV.cell) | 0, 0, NAV.cols - 1);
  const sr = clamp((start.y / NAV.cell) | 0, 0, NAV.rows - 1);
  const gc = clamp((goal.x / NAV.cell) | 0, 0, NAV.cols - 1);
  const gr = clamp((goal.y / NAV.cell) | 0, 0, NAV.rows - 1);
  const count = NAV.cols * NAV.rows;
  const g = new Float32Array(count).fill(Infinity);
  const came = new Int32Array(count).fill(-1);
  const closed = new Uint8Array(count);
  const open = new MinHeap();
  const startIdx = sr * NAV.cols + sc, goalIdx = gr * NAV.cols + gc;
  g[startIdx] = 0;
  const h = (idx) => {
    const x = idx % NAV.cols, y = (idx / NAV.cols) | 0;
    const dx = Math.abs(x - gc), dy = Math.abs(y - gr);
    return (dx + dy) + (Math.SQRT2 - 2) * Math.min(dx, dy);
  };
  open.push({ idx: startIdx, f: h(startIdx) });
  const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  let found = false, iterations = 0;
  while (open.size && iterations++ < 6000) {
    const cur = open.pop();
    if (closed[cur.idx]) continue;
    if (cur.idx === goalIdx) { found = true; break; }
    closed[cur.idx] = 1;
    const cx = cur.idx % NAV.cols, cy = (cur.idx / NAV.cols) | 0;
    for (const [dx, dy, cost] of dirs) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= NAV.cols || ny >= NAV.rows) continue;
      const ni = ny * NAV.cols + nx;
      if (NAV.grid[ni] || closed[ni]) continue;
      if (dx && dy && (NAV.grid[cy * NAV.cols + nx] || NAV.grid[ny * NAV.cols + cx])) continue;
      const ng = g[cur.idx] + cost;
      if (ng < g[ni]) {
        g[ni] = ng; came[ni] = cur.idx;
        open.push({ idx: ni, f: ng + h(ni) });
      }
    }
  }
  if (!found) return [{ x: goal.x, y: goal.y }];
  const cells = [];
  let idx = goalIdx;
  while (idx !== -1 && idx !== startIdx) { cells.push(idx); idx = came[idx]; }
  cells.reverse();
  if (!cells.length) return [{ x: goal.x, y: goal.y }];
  const pts = cells.map(i => ({ x: (i % NAV.cols) * NAV.cell + NAV.cell / 2, y: ((i / NAV.cols) | 0) * NAV.cell + NAV.cell / 2 }));
  pts[pts.length - 1] = goal;
  return simplifyPath(start.x, start.y, pts);
}
function simplifyPath(sx, sy, pts) {
  const out = [];
  let ax = sx, ay = sy, i = 0;
  while (i < pts.length) {
    let far = i;
    for (let j = pts.length - 1; j >= i; j--) {
      if (walkableLine(ax, ay, pts[j].x, pts[j].y, 14)) { far = j; break; }
    }
    out.push(pts[far]);
    ax = pts[far].x; ay = pts[far].y; i = far + 1;
  }
  return out;
}

/* ------------------------------- visual data ----------------------------- */
const FRIENDLY = '#65dcff';
const ENEMY = '#ff5a4a';
const AMBER = '#ff9b4a';
const ICONS = {
  rifle: `<svg viewBox="0 0 48 28"><g fill="currentColor"><circle cx="10" cy="9" r="3.2"/><path d="M7 13h6l2 4-2 7H7l-1-7z"/><path d="M16 14h3l13-2v2l-10 3h-6z"/><path d="M28 11h8v2h-8z" opacity=".7"/><circle cx="33" cy="9" r="2.4" opacity=".75"/><path d="M34 12h4l1 5-2 5h-3l1-5z" opacity=".65"/></g></svg>`,
  mg: `<svg viewBox="0 0 48 28"><g fill="currentColor"><circle cx="12" cy="8" r="3"/><path d="M9 12h6l2 5-1 8H9l-1-8z"/><path d="M16 14h21v3H16z"/><path d="M22 17l-5 7M30 17l4 7" stroke="currentColor" stroke-width="1.4"/><rect x="33" y="12" width="6" height="7" rx="1" opacity=".6"/><path d="M8 16h2v8H8z" opacity=".65"/></g></svg>`,
  at: `<svg viewBox="0 0 48 28"><g fill="currentColor"><circle cx="10" cy="9" r="3"/><path d="M7 13h6l2 4-1 8H7l-1-8z"/><path d="M15 14l21-3 3 3-22 4z"/><circle cx="37" cy="12" r="3" opacity=".7"/><path d="M31 9l6-4M33 11l7-1" stroke="currentColor" stroke-width="1.4" opacity=".6"/></g></svg>`,
  scout: `<svg viewBox="0 0 48 28"><g fill="currentColor"><circle cx="14" cy="9" r="2.8"/><path d="M11 13h6l1 12h-8z"/><circle cx="30" cy="7" r="2.3" opacity=".7"/><path d="M28 11h5l2 5-1 6h-5z" opacity=".7"/><path d="M16 11h14" stroke="currentColor" stroke-width="1.2" opacity=".65"/><rect x="30" y="12" width="8" height="3" opacity=".65"/></g></svg>`,
  ifv: `<svg viewBox="0 0 48 28"><g fill="currentColor"><path d="M5 13h30l7 4-2 4H7z"/><path d="M19 9h13l3 3v4H19z"/><path d="M31 10h15v2H31z"/><circle cx="18" cy="16" r="2" opacity=".4"/><circle cx="29" cy="16" r="2" opacity=".4"/><path d="M9 12h3l2 10H8z" opacity=".45"/><circle cx="7" cy="20" r="2.2"/><circle cx="38" cy="20" r="2.2"/></g></svg>`,
  tank: `<svg viewBox="0 0 48 28"><g fill="currentColor"><path d="M14 10h16l4 4H14z"/><path d="M28 13h16v2H28z"/><path d="M8 15h31l4 5-1 3H9l-3-5z"/><path d="M6 18h38v4H6z" opacity=".55"/><circle cx="20" cy="19" r="2.2" opacity=".35"/><circle cx="29" cy="19" r="2.2" opacity=".35"/><circle cx="38" cy="19" r="2.2" opacity=".35"/><path d="M11 16h2v7h-2zM40 16h2v7h-2z" opacity=".35"/></g></svg>`
};
const EQUIP_ICONS = {
  grenade: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M9 5h6v3H9zM8 8h8l1 3v8H7v-8z"/><path d="M12 5V2M10 2h5"/><path d="M15 6l3-2"/></svg>`,
  medkit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M9 6V3h6v3M12 10v6M9 13h6"/></svg>`,
  stance: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="13" cy="5" r="2.2"/><path d="M12 8l-2 5 4 2 2 6M10 13l-3 6M12 11l5 1"/></svg>`,
  commander: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2"><path d="M3 18h18M5 18l2-7 5 3 5-6 2 10"/><circle cx="12" cy="4" r="1.5"/></svg>`
};
const COVER_LABEL = { sandbag: 'SANDSACK', barrier: 'BARRIERE', wreck: 'WRACK', wall: 'MAUER' };
