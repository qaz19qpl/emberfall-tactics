// Combat maths: forecasts the player can trust, then honest dice.

import { CLASSES, clamp, manhattan } from './config.js';
import { addFloater, burst, living, logLine, terrainAt, terrainKeyAt } from './state.js';
import { sfx } from './audio.js';

function packBonus(state, unit) {
  if (unit.cls !== 'hound') return 0;
  const beside = living(state, 'enemy').some(
    (u) => u.id !== unit.id && u.cls === 'hound' && manhattan(u.x, u.y, unit.x, unit.y) === 1,
  );
  return beside ? 2 : 0;
}

// One strike's numbers: attacker standing at (fromX, fromY) hitting defender.
// `counter` marks a defender's reply, which usually lands softer.
export function strikeNumbers(state, attacker, defender, fromX, fromY, counter = false) {
  const notes = [];
  let atk = attacker.atk + packBonus(state, attacker);
  if (packBonus(state, attacker)) notes.push('pack +2');
  if (terrainKeyAt(state, fromX, fromY) === 'h') {
    atk += 2;
    notes.push('highland +2');
  }
  const ground = terrainAt(state, defender.x, defender.y);
  let dmg = Math.max(1, atk - defender.def - ground.def);
  if (counter && attacker.cls !== 'warden') dmg = Math.max(1, dmg - 2);
  if (counter && defender.cls === 'blade') {
    dmg = Math.max(1, dmg - 2);
    notes.push('Bulwark −2');
  }
  let hit = 92 - defender.evade - ground.avoid;
  if (attacker.cls === 'ranger' && terrainKeyAt(state, fromX, fromY) === 'h') {
    hit += 15;
    notes.push('Deadeye +15%');
  }
  if (ground.avoid) notes.push(`${ground.name} cover`);
  return {
    dmg,
    hit: clamp(hit, 30, 98),
    crit: attacker.crit,
    critDmg: Math.floor(dmg * 1.5),
    notes,
    kills: dmg >= defender.hp,
  };
}

// Full forecast including the defender's counterattack, if it can reach.
export function forecast(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const strike = strikeNumbers(state, attacker, defender, fromX, fromY, false);
  const dist = manhattan(fromX, fromY, defender.x, defender.y);
  const canCounter = dist >= defender.range[0] && dist <= defender.range[1];
  const counter = canCounter
    ? strikeNumbers(state, defender, attacker, defender.x, defender.y, true)
    : null;
  // The counter forecast must judge the attacker's ground at the tile it
  // will actually stand on, which strikeNumbers read from defender.x/y for
  // the *target* — recompute cover against (fromX, fromY) instead.
  if (counter) {
    const ground = terrainAt(state, fromX, fromY);
    const base = terrainAt(state, attacker.x, attacker.y);
    counter.dmg = Math.max(1, counter.dmg + base.def - ground.def);
    counter.hit = clamp(counter.hit + base.avoid - ground.avoid, 30, 98);
    counter.critDmg = Math.floor(counter.dmg * 1.5);
    counter.kills = counter.dmg >= attacker.hp;
  }
  return { attackerId: attacker.id, defenderId: defender.id, strike, counter };
}

function applyHit(state, attacker, defender, numbers) {
  const roll = state.rng() * 100;
  if (roll >= numbers.hit) {
    addFloater(state, defender.x, defender.y, 'MISS', '#cfd8dc');
    const ground = terrainAt(state, defender.x, defender.y);
    const why = ground.avoid ? ` — ${ground.name.toLowerCase()} cover` : '';
    logLine(state, `${attacker.name} misses ${defender.name}${why}.`, 'miss');
    sfx('miss');
    return { hit: false, damage: 0, killed: false };
  }
  const crit = state.rng() * 100 < numbers.crit;
  const damage = crit ? numbers.critDmg : numbers.dmg;
  defender.hp -= damage;
  defender.flash = 0.35;
  addFloater(state, defender.x, defender.y, crit ? `${damage} CRIT!` : `${damage}`,
    crit ? '#ffd54f' : (defender.side === 'player' ? '#ff8a80' : '#ffe082'), crit);
  burst(state, defender.x + 0.5, defender.y + 0.5, crit ? '#ffd54f' : '#ff7043', crit ? 22 : 12);
  if (crit) state.shake = Math.max(state.shake, 0.25);
  logLine(state,
    `${attacker.name} hits ${defender.name} for ${damage}${crit ? ' (critical!)' : ''}.`,
    defender.side === 'player' ? 'hurt' : 'hit');
  if ((attacker.cls === 'pyro' || attacker.cls === 'cultist' || attacker.cls === 'warden')
    && defender.hp > 0) {
    defender.burn = Math.max(defender.burn, 2);
    addFloater(state, defender.x, defender.y - 0.35, 'BURNING', '#ffab40');
    logLine(state, `${defender.name} catches fire!`, 'burn');
  }
  const killed = defender.hp <= 0;
  if (killed) killUnit(state, defender, attacker);
  return { hit: true, damage, killed, crit };
}

export function killUnit(state, unit, killer = null) {
  unit.hp = 0;
  unit.dead = true;
  unit.deathT = 0;
  burst(state, unit.x + 0.5, unit.y + 0.5,
    unit.side === 'player' ? '#2fd4c4' : '#e5484d', 26, 3);
  addFloater(state, unit.x, unit.y, 'FALLEN', unit.side === 'player' ? '#80cbc4' : '#ef9a9a', true);
  logLine(state, killer
    ? `${unit.name} falls to ${killer.name}.`
    : `${unit.name} succumbs.`, 'death');
  if (unit.side === 'enemy') state.stats.kills++;
  else state.stats.losses++;
  sfx('death');
}

// Attacker strikes; a surviving defender in range counters.
// Returns after both blows so the caller can pace the animation.
export function resolveAttack(state, attacker, defender) {
  const numbers = strikeNumbers(state, attacker, defender, attacker.x, attacker.y, false);
  const first = applyHit(state, attacker, defender, numbers);
  let counter = null;
  if (!defender.dead) {
    const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
    if (dist >= defender.range[0] && dist <= defender.range[1]) {
      const reply = strikeNumbers(state, defender, attacker, defender.x, defender.y, true);
      counter = applyHit(state, defender, attacker, reply);
    }
  }
  return { first, counter };
}

export function resolveHeal(state, healer, target) {
  const amount = Math.min(healer.heal, target.maxHp - target.hp);
  target.hp += amount;
  target.burn = 0;
  addFloater(state, target.x, target.y, `+${amount}`, '#81c784', true);
  burst(state, target.x + 0.5, target.y + 0.5, '#a5d6a7', 16, 1.6);
  logLine(state, `${healer.name} mends ${target.name} for ${amount} and douses the flames.`, 'heal');
  sfx('heal');
  return amount;
}

// Burn and ember-vent damage at the start of a side's phase.
export function phaseStartDamage(state, side) {
  const events = [];
  for (const unit of living(state, side)) {
    let damage = 0;
    const reasons = [];
    if (unit.burn > 0) {
      damage += unit.cls === 'brute' ? 1 : 3;
      reasons.push('burning');
      unit.burn--;
    }
    if (terrainKeyAt(state, unit.x, unit.y) === 'e') {
      damage += unit.cls === 'brute' ? 1 : 3;
      reasons.push('ember vent');
    }
    if (damage > 0) {
      unit.hp -= damage;
      unit.flash = 0.35;
      addFloater(state, unit.x, unit.y, `-${damage} 🔥`, '#ffab40');
      burst(state, unit.x + 0.5, unit.y + 0.5, '#ff7043', 10, 1.4);
      logLine(state, `${unit.name} takes ${damage} from ${reasons.join(' + ')}.`, 'burn');
      events.push(unit);
      if (unit.hp <= 0) killUnit(state, unit);
    }
  }
  return events;
}

export function classTitle(cls) {
  return CLASSES[cls].title;
}
