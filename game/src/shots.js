// Screenshot staging: builds genuine mid-battle states through the game's
// own setup, selection and forecast code, then pins the clock so the
// camera catches a clean frame. Reached via ?shot=cover|battle|keep|end.

import { threatZone } from './pathfind.js';
import { addFloater, living, logLine, makeUnit, startMap } from './state.js';

function place(state, side, cls, occurrence, x, y, hp = null) {
  const matches = state.units.filter((u) => u.side === side && u.cls === cls);
  const unit = matches[occurrence];
  unit.x = x;
  unit.y = y;
  unit.px = x;
  unit.py = y;
  if (hp !== null) unit.hp = hp;
  return unit;
}

function freshLog(state, lines) {
  state.log = [];
  for (const [text, kind] of lines) logLine(state, text, kind);
}

function pin(state, time = 2.35) {
  state.frozen = true;
  state.time = time;
  state.banner = null;
  for (const f of state.floaters) f.t = 0.32;
}

// Cover: round 3 at the ford. Fen the ranger is selected — blue movement,
// red strike ring, and a live forecast against the cultist across the river.
function stageCover(state, api) {
  state.growth = 0;
  startMap(state, 0, 20261213);
  state.round = 3;
  const mara = place(state, 'player', 'blade', 0, 6, 4, 19);
  const fen = place(state, 'player', 'ranger', 0, 5, 2, 20);
  place(state, 'player', 'pyro', 0, 5, 5, 15);
  place(state, 'player', 'cleric', 0, 4, 4, 21);
  place(state, 'player', 'rider', 0, 7, 5, 17);
  const hound = place(state, 'enemy', 'hound', 0, 8, 3, 9);
  hound.burn = 2;
  place(state, 'enemy', 'hound', 1, 8, 6, 16);
  place(state, 'enemy', 'cultist', 0, 8, 2, 12);
  place(state, 'enemy', 'brute', 0, 9, 4, 28);
  place(state, 'enemy', 'cultist', 1, 10, 3, 17);
  place(state, 'enemy', 'acolyte', 0, 10, 6, 18);
  mara.acted = true;
  freshLog(state, [
    ['— Round 3: your phase —', 'turn'],
    ['Sable hits Ash Hound A for 7. Ash Hound A catches fire!', 'burn'],
    ['Mara holds the bridge and hits Cinder Brute A for 4.', 'hit'],
    ['Tove rides through and hits Ash Hound B for 8.', 'hit'],
    ['Fen takes aim across the Blackwater…', 'info'],
  ]);
  addFloater(state, 8, 3, 'BURNING', '#ffab40');
  addFloater(state, 9, 4, '4', '#ffe082');
  state.message = 'Fen selected: blue = move, red = strike range. The forecast prices the shot.';
  api.select(fen);
  state.hover = { x: 8, y: 2 };
  state.hoverUnitId = state.units.find((u) => u.x === 8 && u.y === 2).id;
  api.refreshRanges();
  api.updateForecast();
  pin(state);
}

// Battle: map II, round 4, the enemy phase lands — reinforcements on the
// field, damage numbers up, the brute mid-swing at Mara.
function stageBattle(state) {
  state.growth = 1;
  state.stats = { kills: 6, losses: 0, rounds: 6, mapsCleared: 1 };
  startMap(state, 1, 20261990);
  state.round = 4;
  state.phase = 'enemy';
  place(state, 'player', 'blade', 0, 5, 4, 15);
  place(state, 'player', 'ranger', 0, 4, 2, 18);
  const sable = place(state, 'player', 'pyro', 0, 4, 6, 10);
  sable.burn = 1;
  place(state, 'player', 'cleric', 0, 3, 4, 20);
  place(state, 'player', 'rider', 0, 6, 3, 13);
  place(state, 'enemy', 'hound', 0, 7, 2, 8);
  place(state, 'enemy', 'hound', 1, 8, 6, 14);
  place(state, 'enemy', 'cultist', 0, 9, 3, 17);
  place(state, 'enemy', 'cultist', 1, 9, 5, 10);
  const brute = place(state, 'enemy', 'brute', 0, 6, 4, 26);
  place(state, 'enemy', 'acolyte', 0, 10, 4, 18);
  place(state, 'enemy', 'hound', 2, 10, 7, 16);
  // the round-4 horn: two fresh hounds at the east edge
  state.units.push(makeUnit('hound', 'Ash Hound D', 'enemy', 11, 1));
  state.units.push(makeUnit('hound', 'Ash Hound E', 'enemy', 11, 7));
  freshLog(state, [
    ['A horn in the thornwood — more hounds!', 'death'],
    ['— Round 4: enemy phase —', 'turn'],
    ['Cultist B hits Sable for 8. Sable catches fire!', 'burn'],
    ['Ash Hound A misses Tove — thornwood cover.', 'miss'],
    ['Cinder Brute A hits Mara for 7 (critical!).', 'hurt'],
  ]);
  addFloater(state, 5, 4, '7 CRIT!', '#ffd54f', true);
  addFloater(state, 4, 6, 'BURNING', '#ffab40');
  addFloater(state, 6, 3, 'MISS', '#cfd8dc');
  state.currentActorId = brute.id;
  state.hoverUnitId = brute.id;
  state.message = 'Enemy phase: the brute crits Mara on the road — Wren must mend her next.';
  pin(state);
  state.banner = { text: 'ENEMY PHASE', sub: 'The cult answers…', t: 0.7 };
}

// Keep: map III. The Warden's danger zone floods the gate in orange while
// the party stacks up outside it.
function stageKeep(state) {
  state.growth = 2;
  state.stats = { kills: 13, losses: 0, rounds: 11, mapsCleared: 2 };
  startMap(state, 2, 20262967);
  state.round = 5;
  place(state, 'player', 'blade', 0, 7, 4, 18);
  place(state, 'player', 'ranger', 0, 5, 2, 22);
  place(state, 'player', 'pyro', 0, 5, 6, 14);
  place(state, 'player', 'cleric', 0, 4, 4, 23);
  place(state, 'player', 'rider', 0, 6, 5, 19);
  place(state, 'enemy', 'hound', 0, 6, 3, 7);
  const fallen = place(state, 'enemy', 'hound', 1, 6, 6, 0);
  fallen.dead = true;
  fallen.deathT = 2;
  place(state, 'enemy', 'brute', 0, 8, 4, 24);
  place(state, 'enemy', 'cultist', 0, 10, 2, 17);
  place(state, 'enemy', 'acolyte', 0, 11, 3, 18);
  place(state, 'enemy', 'hound', 2, 9, 6, 16);
  const warden = place(state, 'enemy', 'warden', 0, 10, 4, 42);
  freshLog(state, [
    ['— Round 5: your phase —', 'turn'],
    ['Tove hits Ash Hound B for 9. Ash Hound B falls to Tove.', 'death'],
    ['Fen hits Cinder Brute A for 6 from the highland.', 'hit'],
    ['Mara steps to the gate. The Warden watches.', 'info'],
    ['Orange tiles: everywhere the Warden can strike.', 'info'],
  ]);
  addFloater(state, 8, 4, '6', '#ffe082');
  state.threatTiles = threatZone(state, warden);
  state.hoverUnitId = warden.id;
  state.hover = { x: 10, y: 4 };
  state.cursor = { x: 10, y: 4 };
  state.message = 'The Ember Warden’s danger zone — bait him out, or burn him down at range.';
  pin(state);
}

// End: the campaign victory screen over the taken gate.
function stageEnd(state) {
  state.growth = 2;
  startMap(state, 2, 20262967);
  state.round = 8;
  state.stats = { kills: 19, losses: 0, rounds: 17, mapsCleared: 3 };
  place(state, 'player', 'blade', 0, 8, 4, 12);
  place(state, 'player', 'ranger', 0, 7, 2, 16);
  place(state, 'player', 'pyro', 0, 7, 6, 9);
  place(state, 'player', 'cleric', 0, 6, 4, 18);
  place(state, 'player', 'rider', 0, 9, 5, 14);
  for (const foe of living(state, 'enemy')) {
    foe.dead = true;
    foe.hp = 0;
    foe.deathT = 3;
  }
  const warden = state.units.find((u) => u.cls === 'warden');
  warden.x = 10; warden.y = 4; warden.px = 10; warden.py = 4;
  freshLog(state, [
    ['Sable hits The Ember Warden for 11 (critical!).', 'hit'],
    ['The Ember Warden falls to Sable.', 'death'],
    ['The Ember Keep Gate cleared!', 'turn'],
  ]);
  state.phase = 'campaign';
  pin(state);
}

export function stageShot(state, shot, api) {
  if (shot === 'battle') stageBattle(state);
  else if (shot === 'keep') stageKeep(state);
  else if (shot === 'end') stageEnd(state);
  else stageCover(state, api);
}
