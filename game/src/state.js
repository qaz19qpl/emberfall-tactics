// Game state: one object the whole game reads and mutates.
// Phases: 'title' | 'player' | 'enemy' | 'won' | 'lost' | 'campaign'

import { CLASSES, HEROES, TERRAIN } from './config.js';
import { MAPS } from './maps.js';

let nextUnitId = 1;

export function makeUnit(cls, name, side, x, y, bonus = 0) {
  const c = CLASSES[cls];
  return {
    id: nextUnitId++,
    cls, name, side, x, y,
    hp: c.hp + bonus * 2,
    maxHp: c.hp + bonus * 2,
    atk: c.atk + bonus,
    def: c.def + Math.floor(bonus / 2),
    move: c.move,
    range: c.range,
    crit: c.crit,
    evade: c.evade,
    heal: c.heal || 0,
    acted: false,      // finished for this phase
    moved: false,      // has spent its move this phase
    moveLeft: c.move,  // movement points remaining (Canto uses the rest)
    burn: 0,           // turns of burning left
    px: x, py: y,      // render position in tile units (tweened)
    flash: 0,          // hit-flash timer
    lungeX: 0, lungeY: 0,
    dead: false,
    deathT: 0,
  };
}

// Small seeded RNG so a battle can be replayed from its seed.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createGame() {
  return {
    phase: 'title',
    mapIndex: 0,
    map: null,
    grid: [],
    units: [],
    round: 1,
    selectedId: null,
    cursor: { x: 4, y: 4 },
    hover: null,
    mode: 'idle', // idle | moved (choosing action) | targeting | healing | canto
    moveTiles: new Map(),   // "x,y" -> {cost, path}
    attackTiles: new Set(), // "x,y" the selected unit can strike from here
    healTiles: new Set(),
    threatTiles: new Set(), // danger zone of the hovered enemy
    forecast: null,         // {attackerId, defenderId, ...} while hovering a target
    log: [],
    floaters: [],           // rising damage numbers
    particles: [],
    projectiles: [],
    banner: null,           // {text, sub, t} phase banner
    helpOpen: false,
    muted: false,
    busy: false,            // an animation sequence owns the board
    queue: [],              // pending animation steps (functions)
    stats: { kills: 0, losses: 0, rounds: 0, mapsCleared: 0 },
    growth: 0,              // campaign level-ups earned by clearing maps
    seed: 20261213,
    rng: makeRng(20261213),
    time: 0,
    frozen: false,          // screenshot staging pins the clock
    shake: 0,
    message: '',
    reinforced: false,
  };
}

export function startMap(state, mapIndex, seed) {
  const map = MAPS[mapIndex];
  state.mapIndex = mapIndex;
  state.map = map;
  state.grid = map.rows.map((row) => row.split(''));
  state.units = [];
  state.round = 1;
  state.phase = 'player';
  state.mode = 'idle';
  state.selectedId = null;
  state.forecast = null;
  state.floaters = [];
  state.particles = [];
  state.projectiles = [];
  state.queue = [];
  state.busy = false;
  state.reinforced = false;
  state.log = [];
  if (seed !== undefined) {
    state.seed = seed;
    state.rng = makeRng(seed);
  }
  const heroName = Object.fromEntries(HEROES.map((h) => [h.cls, h.name]));
  for (const [cls, x, y] of map.heroes) {
    state.units.push(makeUnit(cls, heroName[cls], 'player', x, y, state.growth));
  }
  const enemyNames = {
    hound: 'Ash Hound', cultist: 'Cultist', brute: 'Cinder Brute',
    acolyte: 'Pale Acolyte', warden: 'The Ember Warden',
  };
  const seen = {};
  for (const [cls, x, y] of map.enemies) {
    seen[cls] = (seen[cls] || 0) + 1;
    const base = enemyNames[cls];
    const name = cls === 'warden' ? base : `${base} ${'ABCDEF'[seen[cls] - 1]}`;
    state.units.push(makeUnit(cls, name, 'enemy', x, y, 0));
  }
  const first = state.units[0];
  state.cursor = { x: first.x, y: first.y };
  logLine(state, map.intro);
  logLine(state, `Objective: ${map.objective}`);
  showBanner(state, map.name, 'Your move — click a hero, blue tiles are movement');
}

export function terrainAt(state, x, y) {
  if (x < 0 || y < 0 || y >= state.grid.length || x >= state.grid[0].length) return null;
  return TERRAIN[state.grid[y][x]];
}

export function terrainKeyAt(state, x, y) {
  return state.grid[y][x];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => !u.dead && u.x === x && u.y === y) || null;
}

export function unitById(state, id) {
  return state.units.find((u) => u.id === id) || null;
}

export function living(state, side) {
  return state.units.filter((u) => !u.dead && u.side === side);
}

export function logLine(state, text, kind = 'info') {
  state.log.push({ text, kind });
  if (state.log.length > 40) state.log.shift();
}

export function showBanner(state, text, sub = '') {
  state.banner = { text, sub, t: 0 };
}

export function addFloater(state, x, y, text, color, big = false) {
  state.floaters.push({ x, y, text, color, big, t: 0, life: big ? 1.5 : 1.15 });
}

export function burst(state, x, y, color, n = 14, speed = 2.2) {
  for (let i = 0; i < n; i++) {
    const a = state.rng() * Math.PI * 2;
    const v = (0.4 + state.rng() * 0.6) * speed;
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.8,
      t: 0, life: 0.45 + state.rng() * 0.4, color,
      r: 2 + state.rng() * 3,
    });
  }
}
