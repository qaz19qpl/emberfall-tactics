// Movement ranges (Dijkstra over terrain costs), attack rings and threat zones.

import { COLS, ROWS, manhattan } from './config.js';
import { terrainAt, unitAt } from './state.js';

export const key = (x, y) => `${x},${y}`;
export const unkey = (k) => k.split(',').map(Number);

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// Every tile `unit` can end its move on with `budget` movement points.
// Enemies block passage entirely; allies may be passed through, not stopped on.
// Returns a Map "x,y" -> { cost, path: [[x,y],...] } including the start tile.
export function reachableTiles(state, unit, budget = unit.moveLeft) {
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const frontier = [[0, unit.x, unit.y]];
  while (frontier.length) {
    frontier.sort((a, b) => a[0] - b[0]);
    const [cost, x, y] = frontier.shift();
    if (cost > dist.get(key(x, y))) continue;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const terrain = terrainAt(state, nx, ny);
      if (!terrain || terrain.cost === Infinity) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue; // cannot pass enemies
      const next = cost + terrain.cost;
      if (next > budget) continue;
      if (next < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), next);
        prev.set(key(nx, ny), key(x, y));
        frontier.push([next, nx, ny]);
      }
    }
  }
  const out = new Map();
  for (const [k, cost] of dist) {
    const [x, y] = unkey(k);
    const occupant = unitAt(state, x, y);
    if (occupant && occupant.id !== unit.id) continue; // cannot stop on anyone
    const path = [];
    let cur = k;
    while (cur) {
      path.unshift(unkey(cur));
      cur = prev.get(cur);
    }
    out.set(k, { cost, path });
  }
  return out;
}

// Tiles a unit standing at (x,y) could strike with the given [min,max] range.
export function attackRing(x, y, range) {
  const tiles = new Set();
  const [lo, hi] = range;
  for (let dx = -hi; dx <= hi; dx++) {
    for (let dy = -hi; dy <= hi; dy++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d < lo || d > hi) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      tiles.add(key(nx, ny));
    }
  }
  return tiles;
}

// Everything `unit` could attack after moving — its full danger zone.
export function threatZone(state, unit) {
  const zone = new Set();
  for (const k of reachableTiles(state, unit, unit.move).keys()) {
    const [x, y] = unkey(k);
    for (const t of attackRing(x, y, unit.range)) zone.add(t);
  }
  return zone;
}

// Living units of `side` that a unit at (x,y) with `range` could target.
export function targetsFrom(state, x, y, range, side) {
  return state.units.filter((u) => {
    if (u.dead || u.side !== side) return false;
    const d = manhattan(x, y, u.x, u.y);
    return d >= range[0] && d <= range[1];
  });
}

export function inRangeOf(unit, x, y, target) {
  const d = manhattan(x, y, target.x, target.y);
  return d >= unit.range[0] && d <= unit.range[1];
}
