// Emberfall Tactics — board geometry, terrain rules and unit classes.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 64;
export const BOARD_X = 24;
export const BOARD_Y = 118;
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const PANEL_X = 812;
export const PANEL_W = 444;

export const COLORS = {
  ink: '#f3e9d2',
  dim: '#b8a888',
  faint: '#7d7260',
  panel: '#221a12',
  panelEdge: '#4a3823',
  gold: '#e8b34b',
  teal: '#2fd4c4',
  crimson: '#e5484d',
  moveBlue: 'rgba(64,156,255,0.42)',
  attackRed: 'rgba(229,72,77,0.45)',
  healGreen: 'rgba(87,204,120,0.45)',
  threat: 'rgba(255,120,60,0.30)',
};

// Terrain keyed by the single letters used in maps.js.
// cost: movement points to enter (Infinity = impassable)
// def: flat damage soaked by a defender standing here
// avoid: hit-chance penalty for anyone attacking into this tile
export const TERRAIN = {
  '.': { name: 'Ashen Plain', cost: 1, def: 0, avoid: 0, blurb: 'Open ground. No cover.' },
  p: { name: 'Old Road', cost: 1, def: 0, avoid: 0, blurb: 'A cracked causeway. Fast, exposed.' },
  f: { name: 'Thornwood', cost: 2, def: 2, avoid: 18, blurb: '+2 DEF, attackers −18% hit. Costs 2 move.' },
  h: { name: 'Highland', cost: 2, def: 1, avoid: 8, blurb: '+1 DEF, +2 ATK when striking downhill. Costs 2 move.' },
  r: { name: 'Ruins', cost: 2, def: 3, avoid: 10, blurb: '+3 DEF behind broken columns. Costs 2 move.' },
  e: { name: 'Ember Vent', cost: 1, def: 0, avoid: 0, blurb: 'Burns whoever starts their phase here for 3.' },
  b: { name: 'Bridge', cost: 1, def: 0, avoid: 0, blurb: 'Planks over black water. A chokepoint.' },
  w: { name: 'Blackwater', cost: Infinity, def: 0, avoid: 0, blurb: 'Impassable.' },
  '#': { name: 'Keep Wall', cost: Infinity, def: 0, avoid: 0, blurb: 'Impassable.' },
};

export const EMBER_DAMAGE = 3;
export const BURN_DAMAGE = 3;

// Unit classes. range is [min, max] in Manhattan tiles.
// skill names the one special rule a class carries, if any.
export const CLASSES = {
  blade: {
    title: 'Oathblade', glyph: 'B', hp: 27, atk: 11, def: 6, move: 5,
    range: [1, 1], crit: 10, evade: 4, weapon: 'Oathsword',
    skill: 'Bulwark: takes −2 damage from counters.',
    blurb: 'A shield-wall of one. Holds bridges and doors.',
  },
  ranger: {
    title: 'Ranger', glyph: 'R', hp: 20, atk: 10, def: 3, move: 5,
    range: [2, 3], crit: 15, evade: 12, weapon: 'Yew Longbow',
    skill: 'Deadeye: +15% hit from highland.',
    blurb: 'Kills from three tiles out; helpless up close.',
  },
  pyro: {
    title: 'Pyromancer', glyph: 'P', hp: 18, atk: 12, def: 2, move: 5,
    range: [1, 2], crit: 8, evade: 6, weapon: 'Ember Staff',
    skill: 'Ignite: hits set the target burning (3/turn, 2 turns).',
    blurb: 'Fragile, and the reason brutes fear doorways.',
  },
  cleric: {
    title: 'Cleric', glyph: 'C', hp: 21, atk: 7, def: 3, move: 5,
    range: [1, 2], crit: 5, evade: 8, weapon: 'Dawn Mace', heal: 13,
    skill: 'Mend: heal an ally for 13 instead of attacking.',
    blurb: 'Keeps the line standing one more round.',
  },
  rider: {
    title: 'Ash Rider', glyph: 'A', hp: 23, atk: 10, def: 4, move: 7,
    range: [1, 1], crit: 12, evade: 14, weapon: 'Boar Lance',
    skill: 'Canto: after attacking, move with leftover movement.',
    blurb: 'Seven tiles of bad news, then gone again.',
  },
  hound: {
    title: 'Ash Hound', glyph: 'H', hp: 16, atk: 9, def: 2, move: 6,
    range: [1, 1], crit: 10, evade: 14, weapon: 'Fangs',
    skill: 'Pack hunter: +2 ATK beside another hound.',
    blurb: 'Fast, hungry, and never alone for long.',
  },
  cultist: {
    title: 'Ember Cultist', glyph: 'E', hp: 17, atk: 10, def: 2, move: 5,
    range: [1, 2], crit: 8, evade: 6, weapon: 'Cinder Bolt',
    skill: 'Ignite: hits set the target burning.',
    blurb: 'Throws fire from behind the brutes.',
  },
  brute: {
    title: 'Cinder Brute', glyph: 'U', hp: 35, atk: 13, def: 5, move: 4,
    range: [1, 1], crit: 5, evade: 0, weapon: 'Slag Club',
    skill: 'Thick hide: burn and ember damage halved.',
    blurb: 'A walking siege engine with a grudge.',
  },
  acolyte: {
    title: 'Pale Acolyte', glyph: 'Y', hp: 18, atk: 6, def: 2, move: 5,
    range: [1, 2], crit: 5, evade: 8, weapon: 'Pale Rod', heal: 11,
    skill: 'Mend: heals wounded allies.',
    blurb: 'Undo your work if you let her live.',
  },
  warden: {
    title: 'The Ember Warden', glyph: 'W', hp: 42, atk: 13, def: 7, move: 5,
    range: [1, 2], crit: 15, evade: 6, weapon: 'Warden’s Brand',
    skill: 'Ignite, and counters at full strength.',
    blurb: 'Keeper of the gate. The map ends when he falls.',
  },
};

export const HEROES = [
  { cls: 'blade', name: 'Mara' },
  { cls: 'ranger', name: 'Fen' },
  { cls: 'pyro', name: 'Sable' },
  { cls: 'cleric', name: 'Wren' },
  { cls: 'rider', name: 'Tove' },
];

// Deterministic per-tile hash so terrain speckles never shimmer between frames.
export function tileHash(x, y, salt = 0) {
  let n = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  n = (n ^ (n >> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
