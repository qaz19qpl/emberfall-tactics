// Enemy AI: every foe weighs kills, expected damage, cover and danger,
// then commits. Acolytes mend first; hounds hunt the wounded; the Warden
// walks through whoever is nearest the gate.

import { manhattan } from './config.js';
import { strikeNumbers } from './combat.js';
import { reachableTiles, targetsFrom, unkey } from './pathfind.js';
import { living, terrainAt } from './state.js';

function targetValue(unit) {
  // Prefer finishing the fragile and the dangerous: healers and pyromancers
  // are worth more dead than a full-health oathblade.
  const byClass = { cleric: 16, pyro: 14, ranger: 12, rider: 10, blade: 6 };
  return (byClass[unit.cls] || 8) + (unit.maxHp - unit.hp) * 0.7;
}

// Danger a tile sits in: how much expected damage heroes could deal there
// next phase. Cheap approximation — heroes already in range of the tile.
function dangerAt(state, x, y, self) {
  let danger = 0;
  for (const hero of living(state, 'player')) {
    const reach = hero.move + hero.range[1];
    if (manhattan(hero.x, hero.y, x, y) <= reach) {
      danger += Math.max(0, hero.atk - self.def) * 0.35;
    }
  }
  return danger;
}

function bestHeal(state, unit, reachable) {
  if (!unit.heal) return null;
  let best = null;
  for (const [k, info] of reachable) {
    const [x, y] = unkey(k);
    for (const ally of targetsFrom(state, x, y, [1, 2], 'enemy')) {
      if (ally.id === unit.id || ally.hp >= ally.maxHp) continue;
      const missing = ally.maxHp - ally.hp;
      const score = Math.min(missing, unit.heal) * 2.2 - info.cost * 0.4
        - dangerAt(state, x, y, unit) * 0.6;
      if (!best || score > best.score) {
        best = { score, path: info.path, healTarget: ally, destX: x, destY: y };
      }
    }
  }
  return best && best.score > 4 ? best : null;
}

function bestAttack(state, unit, reachable) {
  let best = null;
  for (const [k, info] of reachable) {
    const [x, y] = unkey(k);
    const ground = terrainAt(state, x, y);
    for (const target of targetsFrom(state, x, y, unit.range, 'player')) {
      const n = strikeNumbers(state, unit, target, x, y, false);
      const expected = n.dmg * (n.hit / 100)
        + (n.critDmg - n.dmg) * (n.crit / 100) * (n.hit / 100);
      let score = expected * 2 + targetValue(target);
      if (n.dmg >= target.hp) score += 55;             // a kill is a kill
      else if (n.critDmg >= target.hp) score += 14;    // maybe a kill
      score += ground.def * 2.2 + ground.avoid * 0.12; // stand in cover
      if (terrainAt(state, x, y).name === 'Ember Vent') score -= 9;
      // Counterattack risk, if the target can reach back.
      const dist = manhattan(x, y, target.x, target.y);
      if (dist >= target.range[0] && dist <= target.range[1] && n.dmg < target.hp) {
        const reply = strikeNumbers(state, target, unit, target.x, target.y, true);
        score -= reply.dmg * (reply.hit / 100) * 1.1;
        if (reply.dmg >= unit.hp) score -= 30;
      }
      score -= dangerAt(state, x, y, unit) * 0.55;
      score -= info.cost * 0.15;
      if (!best || score > best.score) {
        best = { score, path: info.path, target, destX: x, destY: y };
      }
    }
  }
  return best;
}

// No shot available: close on the nearest hero, preferring cover and
// stopping just outside the worst of the danger when hurt.
function advance(state, unit, reachable) {
  const heroes = living(state, 'player');
  let best = null;
  for (const [k, info] of reachable) {
    const [x, y] = unkey(k);
    const nearest = Math.min(...heroes.map((h) => manhattan(x, y, h.x, h.y)));
    const ground = terrainAt(state, x, y);
    let score = -nearest * 3 + ground.def * 1.6 + ground.avoid * 0.1;
    if (ground.name === 'Ember Vent') score -= 10;
    const hurt = unit.hp <= unit.maxHp * 0.35;
    score -= dangerAt(state, x, y, unit) * (hurt ? 1.1 : 0.35);
    if (unit.cls === 'warden') score += info.cost * 0.4; // he comes to you
    if (!best || score > best.score) {
      best = { score, path: info.path, target: null, destX: x, destY: y };
    }
  }
  return best;
}

// Decide one enemy's whole activation: where to walk, whom to hit or mend.
export function planEnemy(state, unit) {
  const reachable = reachableTiles(state, unit, unit.move);
  const heal = bestHeal(state, unit, reachable);
  if (heal) return heal;
  const attack = bestAttack(state, unit, reachable);
  if (attack) return attack;
  return advance(state, unit, reachable);
}
