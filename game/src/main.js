// Emberfall Tactics — game flow: selection, movement, combat pacing,
// the enemy phase, win/lose checks and the render loop.

import { COLS, ROWS, manhattan } from './config.js';
import { forecast, phaseStartDamage, resolveAttack, resolveHeal } from './combat.js';
import { planEnemy } from './ai.js';
import { attackRing, key, reachableTiles, targetsFrom, threatZone } from './pathfind.js';
import {
  createGame, living, logLine, makeUnit, showBanner, startMap, unitAt, unitById,
} from './state.js';
import { drawScene } from './render.js';
import { attachInput } from './input.js';
import { isMuted, setMuted, sfx, weaponSound } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const state = createGame();
state.buttons = [];
state.currentActorId = null;
state.hoverUnitId = null;

// ------------------------------------------------------------ animation clock

const timers = [];
function delay(seconds) {
  return new Promise((resolve) => timers.push({ t: seconds, resolve }));
}

async function animateMove(unit, path) {
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1];
    const [x1, y1] = path[i];
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      unit.px = x0 + ((x1 - x0) * s) / steps;
      unit.py = y0 + ((y1 - y0) * s) / steps;
      await delay(0.016);
    }
    sfx('step');
  }
  unit.x = path[path.length - 1][0];
  unit.y = path[path.length - 1][1];
  unit.px = unit.x;
  unit.py = unit.y;
}

async function animateStrike(attacker, defender) {
  state.currentActorId = attacker.id;
  const ranged = manhattan(attacker.x, attacker.y, defender.x, defender.y) > 1
    || attacker.cls === 'pyro' || attacker.cls === 'cultist';
  sfx(weaponSound(attacker.cls));
  if (ranged) {
    const proj = {
      x: attacker.x + 0.5, y: attacker.y + 0.5,
      vx: Math.sign(defender.x - attacker.x), vy: Math.sign(defender.y - attacker.y),
      kind: attacker.cls === 'ranger' ? 'arrow' : 'fire',
    };
    state.projectiles.push(proj);
    const steps = 11;
    for (let s = 1; s <= steps; s++) {
      proj.x = attacker.x + 0.5 + ((defender.x - attacker.x) * s) / steps;
      proj.y = attacker.y + 0.5 + ((defender.y - attacker.y) * s) / steps
        - Math.sin((s / steps) * Math.PI) * 0.35;
      await delay(0.02);
    }
    state.projectiles = state.projectiles.filter((p) => p !== proj);
  } else {
    const dx = Math.sign(defender.x - attacker.x) * 0.38;
    const dy = Math.sign(defender.y - attacker.y) * 0.38;
    for (let s = 1; s <= 5; s++) {
      attacker.lungeX = (dx * s) / 5;
      attacker.lungeY = (dy * s) / 5;
      await delay(0.018);
    }
    await delay(0.09);
    for (let s = 4; s >= 0; s--) {
      attacker.lungeX = (dx * s) / 5;
      attacker.lungeY = (dy * s) / 5;
      await delay(0.018);
    }
    attacker.lungeX = 0;
    attacker.lungeY = 0;
  }
  resolveAttack(state, attacker, defender);
  await delay(0.62);
}

async function animateHeal(healer, target) {
  state.currentActorId = healer.id;
  const proj = { x: healer.x + 0.5, y: healer.y + 0.5, vx: 0, vy: 0, kind: 'heal' };
  state.projectiles.push(proj);
  const steps = 10;
  for (let s = 1; s <= steps; s++) {
    proj.x = healer.x + 0.5 + ((target.x - healer.x) * s) / steps;
    proj.y = healer.y + 0.5 + ((target.y - healer.y) * s) / steps
      - Math.sin((s / steps) * Math.PI) * 0.4;
    await delay(0.02);
  }
  state.projectiles = state.projectiles.filter((p) => p !== proj);
  resolveHeal(state, healer, target);
  await delay(0.55);
}

// ------------------------------------------------------------ selection

function refreshRanges() {
  const unit = unitById(state, state.selectedId);
  state.moveTiles = new Map();
  state.attackTiles = new Set();
  state.healTiles = new Set();
  if (!unit || unit.dead || state.phase !== 'player') return;
  if (state.mode === 'idle' && !unit.moved) {
    state.moveTiles = reachableTiles(state, unit, unit.moveLeft);
  }
  if (state.mode === 'canto') {
    state.moveTiles = reachableTiles(state, unit, unit.moveLeft);
    return;
  }
  // Strike ring from the tile the unit would attack from: its own tile,
  // or the hovered movement tile while planning a move.
  let fromX = unit.x;
  let fromY = unit.y;
  if (state.mode === 'idle' && state.hover
    && state.moveTiles.has(key(state.hover.x, state.hover.y))) {
    fromX = state.hover.x;
    fromY = state.hover.y;
  }
  state.attackTiles = attackRing(fromX, fromY, unit.range);
  if (unit.heal) {
    state.healTiles = new Set(
      targetsFrom(state, fromX, fromY, [1, 2], 'player')
        .filter((u) => u.id !== unit.id && (u.hp < u.maxHp || u.burn > 0))
        .map((u) => key(u.x, u.y)),
    );
  }
  state.rangeFrom = { x: fromX, y: fromY };
}

function select(unit) {
  state.selectedId = unit ? unit.id : null;
  state.forecast = null;
  state.threatTiles = new Set();
  if (unit) {
    state.cursor = { x: unit.x, y: unit.y };
    if (state.mode !== 'moved' && state.mode !== 'canto') state.mode = 'idle';
    sfx('select');
  } else {
    state.mode = 'idle';
  }
  refreshRanges();
  updateForecast();
}

function updateForecast() {
  state.forecast = null;
  const unit = unitById(state, state.selectedId);
  if (!unit || !state.hover || state.phase !== 'player') return;
  const target = unitAt(state, state.hover.x, state.hover.y);
  if (!target || target.side !== 'enemy') return;
  const from = state.rangeFrom || { x: unit.x, y: unit.y };
  const dist = manhattan(from.x, from.y, target.x, target.y);
  if (dist >= unit.range[0] && dist <= unit.range[1]) {
    state.forecast = forecast(state, unit, target, from.x, from.y);
  }
}

function nextUnactedHero() {
  return living(state, 'player').find((u) => !u.acted) || null;
}

function finishHero(unit) {
  unit.acted = true;
  state.mode = 'idle';
  state.preMove = null;
  const next = nextUnactedHero();
  if (next && state.phase === 'player') select(next);
  else select(null);
  if (!next && state.phase === 'player') {
    state.message = 'Every hero has acted — press End Turn (E) when ready.';
  }
}

// ------------------------------------------------------------ win / lose

function checkEnd() {
  if (state.phase !== 'player' && state.phase !== 'enemy') return true;
  const heroesAlive = living(state, 'player').length;
  const foesAlive = living(state, 'enemy').length;
  const wardenAlive = living(state, 'enemy').some((u) => u.cls === 'warden');
  const won = state.map.goal === 'boss' ? !wardenAlive : foesAlive === 0;
  if (heroesAlive === 0) {
    state.phase = 'lost';
    sfx('defeat');
    logLine(state, 'The party has fallen.', 'death');
    return true;
  }
  if (won) {
    state.stats.mapsCleared++;
    state.growth++;
    state.phase = state.mapIndex >= 2 ? 'campaign' : 'won';
    sfx('victory');
    logLine(state, `${state.map.name} cleared!`, 'turn');
    return true;
  }
  return false;
}

// ------------------------------------------------------------ player actions

async function heroMove(unit, tileKey) {
  const info = state.moveTiles.get(tileKey);
  if (!info) return;
  state.busy = true;
  state.preMove = { x: unit.x, y: unit.y, moveLeft: unit.moveLeft };
  unit.moveLeft -= info.cost;
  unit.moved = true;
  state.moveTiles = new Map();
  await animateMove(unit, info.path);
  state.busy = false;
  if (state.mode === 'canto') {
    finishHero(unit);
    return;
  }
  state.mode = 'moved';
  state.message = `${unit.name} moved. Strike a red-ringed foe, mend an ally, or Wait.`;
  refreshRanges();
  updateForecast();
}

async function heroAttack(unit, target) {
  state.busy = true;
  state.forecast = null;
  state.attackTiles = new Set();
  state.healTiles = new Set();
  state.moveTiles = new Map();
  await animateStrike(unit, target);
  state.busy = false;
  if (checkEnd()) return;
  if (unit.dead) { finishHero(unit); return; }
  if (unit.cls === 'rider' && unit.moveLeft > 0 && state.phase === 'player') {
    state.mode = 'canto';
    state.message = `Canto — ${unit.name} may still ride ${unit.moveLeft} tiles. Click blue or Done.`;
    refreshRanges();
    return;
  }
  finishHero(unit);
}

async function heroHeal(unit, target) {
  state.busy = true;
  state.attackTiles = new Set();
  state.healTiles = new Set();
  state.moveTiles = new Map();
  await animateHeal(unit, target);
  state.busy = false;
  finishHero(unit);
}

function clickTile(x, y) {
  if (state.helpOpen || state.busy) return;
  state.cursor = { x, y };
  if (state.phase === 'title') { startCampaign(); return; }
  if (state.phase !== 'player') return;
  const clicked = unitAt(state, x, y);
  const selected = unitById(state, state.selectedId);

  if (selected && !selected.acted) {
    // Strike an enemy in range from where the hero stands.
    if (clicked && clicked.side === 'enemy' && state.mode !== 'canto') {
      const dist = manhattan(selected.x, selected.y, x, y);
      if (dist >= selected.range[0] && dist <= selected.range[1]) {
        heroAttack(selected, clicked);
        return;
      }
      sfx('deny');
      state.message = `${clicked.name} is out of ${selected.name}’s range `
        + `(${selected.range[0]}–${selected.range[1]}). Move closer first.`;
      return;
    }
    // Mend an ally.
    if (clicked && clicked.side === 'player' && clicked.id !== selected.id
      && selected.heal && state.healTiles.has(key(x, y))) {
      heroHeal(selected, clicked);
      return;
    }
    // Move (or Canto) onto a blue tile.
    if (state.moveTiles.has(key(x, y)) && !(x === selected.x && y === selected.y)) {
      heroMove(selected, key(x, y));
      return;
    }
    if (x === selected.x && y === selected.y && state.mode === 'idle') {
      // Clicking the hero again: stay put and choose an action.
      state.mode = 'moved';
      state.preMove = { x: selected.x, y: selected.y, moveLeft: selected.moveLeft };
      selected.moved = true;
      state.message = `${selected.name} holds position. Strike, mend, or Wait.`;
      refreshRanges();
      return;
    }
  }
  if (clicked && clicked.side === 'player' && !clicked.acted) {
    state.mode = 'idle';
    select(clicked);
    state.message = `${clicked.name} — blue tiles move, red ring strikes.`;
    return;
  }
  if (clicked && clicked.side === 'enemy') {
    select(null);
    state.hoverUnitId = clicked.id;
    state.threatTiles = threatZone(state, clicked);
    state.message = `${clicked.name}: orange tiles are its danger zone next phase.`;
    return;
  }
  select(null);
}

function hover(tile) {
  state.hover = tile;
  if (!tile) {
    state.hoverUnitId = null;
    if (!state.selectedId) state.threatTiles = new Set();
    state.forecast = null;
    return;
  }
  const unit = unitAt(state, tile.x, tile.y);
  state.hoverUnitId = unit ? unit.id : null;
  if (state.phase === 'player' && !state.busy) {
    refreshRanges();
    updateForecast();
    if (unit && unit.side === 'enemy' && !state.forecast && !state.selectedId) {
      state.threatTiles = threatZone(state, unit);
    } else if (state.selectedId) {
      state.threatTiles = new Set();
    }
  }
}

// ------------------------------------------------------------ enemy phase

async function enemyPhase() {
  state.phase = 'enemy';
  state.selectedId = null;
  state.moveTiles = new Map();
  state.attackTiles = new Set();
  state.healTiles = new Set();
  state.threatTiles = new Set();
  state.forecast = null;
  state.mode = 'idle';
  showBanner(state, 'ENEMY PHASE', 'The cult answers…');
  sfx('enemyTurn');
  logLine(state, `— Round ${state.round}: enemy phase —`, 'turn');
  state.busy = true;
  await delay(0.85);
  phaseStartDamage(state, 'enemy');
  if (checkEnd()) { state.busy = false; return; }
  await delay(0.35);
  for (const unit of living(state, 'enemy')) {
    if (unit.dead) continue;
    state.currentActorId = unit.id;
    const plan = planEnemy(state, unit);
    if (plan.path.length > 1) {
      await animateMove(unit, plan.path);
    }
    if (plan.healTarget && !plan.healTarget.dead) {
      await animateHeal(unit, plan.healTarget);
    } else if (plan.target && !plan.target.dead) {
      await animateStrike(unit, plan.target);
    } else {
      await delay(0.22);
    }
    unit.acted = true;
    if (checkEnd()) { state.busy = false; state.currentActorId = null; return; }
    await delay(0.18);
  }
  state.currentActorId = null;
  state.busy = false;
  startPlayerPhase();
}

function startPlayerPhase() {
  state.round++;
  state.stats.rounds++;
  state.phase = 'player';
  for (const unit of state.units) {
    unit.acted = false;
    unit.moved = false;
    unit.moveLeft = unit.move;
  }
  const reinf = state.map.reinforcements;
  if (reinf && !state.reinforced && state.round >= reinf.round) {
    state.reinforced = true;
    for (const [cls, x, y] of reinf.units) {
      if (!unitAt(state, x, y)) {
        const hound = makeUnit(cls, `Ash Hound ${'GH'[state.units.length % 2]}`, 'enemy', x, y);
        state.units.push(hound);
      }
    }
    logLine(state, reinf.note, 'death');
    showBanner(state, 'REINFORCEMENTS', reinf.note);
    sfx('enemyTurn');
  } else {
    showBanner(state, `ROUND ${state.round}`, 'Your phase — every hero may act');
  }
  sfx('turn');
  logLine(state, `— Round ${state.round}: your phase —`, 'turn');
  phaseStartDamage(state, 'player');
  if (checkEnd()) return;
  const first = nextUnactedHero();
  if (first) select(first);
  state.message = 'Your phase. Tab cycles heroes; E ends the turn.';
}

function endTurn() {
  if (state.phase !== 'player' || state.busy) return;
  const idle = living(state, 'player').filter((u) => !u.acted).length;
  if (idle > 0) logLine(state, `You end the turn with ${idle} hero(es) unspent.`, 'info');
  enemyPhase();
}

// ------------------------------------------------------------ campaign flow

function startCampaign() {
  state.growth = 0;
  state.stats = { kills: 0, losses: 0, rounds: 1, mapsCleared: 0 };
  startMap(state, 0, 20261213);
  state.message = 'Map I: take the bridge. Click Mara, or press Tab to cycle heroes.';
  const first = nextUnactedHero();
  if (first) select(first);
}

function handleButton(id) {
  if (id === 'help') { state.helpOpen = !state.helpOpen; return; }
  if (id === 'sound') {
    state.muted = !state.muted;
    setMuted(state.muted);
    return;
  }
  if (state.helpOpen) return;
  if (id === 'start') { startCampaign(); return; }
  if (id === 'nextMap') {
    startMap(state, state.mapIndex + 1, state.seed + 977);
    const first = nextUnactedHero();
    if (first) select(first);
    return;
  }
  if (id === 'retry') {
    startMap(state, state.mapIndex, state.seed + 131);
    const first = nextUnactedHero();
    if (first) select(first);
    return;
  }
  if (state.phase !== 'player' || state.busy) return;
  const selected = unitById(state, state.selectedId);
  if (id === 'endTurn') endTurn();
  else if (id === 'wait' && selected) {
    logLine(state, `${selected.name} waits.`, 'info');
    finishHero(selected);
  } else if (id === 'undo' && selected && state.preMove) {
    selected.x = state.preMove.x;
    selected.y = state.preMove.y;
    selected.px = selected.x;
    selected.py = selected.y;
    selected.moveLeft = state.preMove.moveLeft;
    selected.moved = false;
    state.preMove = null;
    state.mode = 'idle';
    state.message = `${selected.name} steps back. Choose again.`;
    refreshRanges();
    updateForecast();
  }
}

function handleKey(action) {
  if (action === 'help') { state.helpOpen = !state.helpOpen; return; }
  if (action === 'mute') {
    state.muted = !state.muted;
    setMuted(state.muted);
    return;
  }
  if (state.helpOpen) {
    if (action === 'escape') state.helpOpen = false;
    return;
  }
  if (state.phase === 'title') {
    if (action === 'confirm') startCampaign();
    return;
  }
  if (state.phase === 'won' && action === 'confirm') { handleButton('nextMap'); return; }
  if (state.phase === 'campaign' && action === 'confirm') { startCampaign(); return; }
  if (state.phase === 'lost' && (action === 'confirm' || action === 'restart')) {
    handleButton('retry');
    return;
  }
  if (state.phase !== 'player' || state.busy) return;
  const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  if (dirs[action]) {
    state.cursor.x = Math.max(0, Math.min(COLS - 1, state.cursor.x + dirs[action][0]));
    state.cursor.y = Math.max(0, Math.min(ROWS - 1, state.cursor.y + dirs[action][1]));
    hover({ ...state.cursor });
  } else if (action === 'confirm') {
    clickTile(state.cursor.x, state.cursor.y);
  } else if (action === 'tab') {
    const heroes = living(state, 'player').filter((u) => !u.acted);
    if (heroes.length) {
      const idx = heroes.findIndex((u) => u.id === state.selectedId);
      state.mode = 'idle';
      select(heroes[(idx + 1) % heroes.length]);
    }
  } else if (action === 'endTurn') {
    endTurn();
  } else if (action === 'escape') {
    if (state.mode === 'moved' && state.preMove) handleButton('undo');
    else select(null);
  } else if (action === 'restart') {
    startMap(state, state.mapIndex, state.seed + 57);
    const first = nextUnactedHero();
    if (first) select(first);
  }
}

attachInput(canvas, state, {
  clickTile,
  clickOutside: () => {},
  hover,
  button: handleButton,
  key: handleKey,
});

// ------------------------------------------------------------ main loop

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen) {
    state.time += dt;
    for (let i = timers.length - 1; i >= 0; i--) {
      timers[i].t -= dt;
      if (timers[i].t <= 0) {
        const { resolve } = timers[i];
        timers.splice(i, 1);
        resolve();
      }
    }
    if (state.banner) state.banner.t += dt;
    state.shake = Math.max(0, state.shake - dt);
    for (const unit of state.units) {
      unit.flash = Math.max(0, unit.flash - dt);
      if (unit.dead) unit.deathT += dt;
    }
    state.floaters = state.floaters.filter((f) => (f.t += dt) < f.life);
    for (const p of state.particles) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 3.2 * dt;
    }
    state.particles = state.particles.filter((p) => p.t < p.life);
  }
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}

// Screenshot staging (?shot=cover|battle|keep|end) builds a real mid-game
// state through the same code paths, then pins the clock for the camera.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  stageShot(state, shot, { select, refreshRanges, updateForecast });
} else {
  startMap(state, 0, 20261213);
  state.phase = 'title';
  state.banner = null;
}
requestAnimationFrame(frame);
