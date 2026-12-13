// Heads-up display: title bar, turn-order strip, side panel with the unit
// card and combat forecast, action buttons, battle log and overlays.

import { CLASSES, COLORS, PANEL_W, PANEL_X, VIEW_H, VIEW_W } from './config.js';
import { MAPS } from './maps.js';
import { living, terrainAt, unitById } from './state.js';

const CLASS_COLORS = {
  blade: '#2e6f73', ranger: '#3d6132', pyro: '#5b3a7a', cleric: '#c9a24b',
  rider: '#8a5a2b', hound: '#443b38', cultist: '#7a2731', brute: '#5a4034',
  acolyte: '#8f8672', warden: '#33262b',
};

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return lines;
      line = word;
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) {
    ctx.fillText(line, x, y + lines * lineHeight);
    lines++;
  }
  return lines;
}

function button(ctx, state, id, x, y, w, h, label, enabled = true, primary = false) {
  state.buttons.push({ id, x, y, w, h, enabled });
  ctx.fillStyle = !enabled ? '#2c241a' : primary ? '#7a4a16' : '#3a2c1a';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = primary && enabled ? COLORS.gold : COLORS.panelEdge;
  ctx.lineWidth = primary ? 2.2 : 1.6;
  ctx.stroke();
  ctx.fillStyle = enabled ? COLORS.ink : COLORS.faint;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 6);
  ctx.textAlign = 'left';
}

// ------------------------------------------------------------- top bar

function drawTurnOrder(ctx, state) {
  const order = [
    ...state.units.filter((u) => u.side === 'player'),
    ...state.units.filter((u) => u.side === 'enemy'),
  ];
  ctx.fillStyle = COLORS.faint;
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('T U R N   O R D E R', 462, 30);
  let x = 480;
  const cy = 66;
  const spacing = Math.min(40, 500 / Math.max(1, order.length));
  const radius = Math.min(17, spacing / 2 - 1.5);
  order.forEach((unit, i) => {
    if (i === state.units.filter((u) => u.side === 'player').length) x += 14;
    const isCurrent = state.currentActorId === unit.id;
    const isSelected = state.selectedId === unit.id;
    ctx.beginPath();
    ctx.arc(x, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = unit.dead ? '#241c14' : CLASS_COLORS[unit.cls];
    ctx.fill();
    ctx.strokeStyle = isCurrent || isSelected ? COLORS.gold
      : unit.side === 'player' ? COLORS.teal : COLORS.crimson;
    ctx.lineWidth = isCurrent || isSelected ? 3.4 : 2;
    ctx.stroke();
    ctx.fillStyle = unit.dead ? COLORS.faint : '#fff';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(CLASSES[unit.cls].glyph, x, cy + 5);
    if (unit.dead) {
      ctx.strokeStyle = COLORS.crimson;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x - 11, cy - 11);
      ctx.lineTo(x + 11, cy + 11);
      ctx.stroke();
    } else if (unit.acted && state.phase !== 'title') {
      ctx.fillStyle = 'rgba(10,8,6,0.55)';
      ctx.beginPath();
      ctx.arc(x, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.ink;
      ctx.font = 'bold 14px Georgia, serif';
      ctx.fillText('✓', x, cy + 5);
    }
    // hp tick under the portrait
    if (!unit.dead) {
      const frac = unit.hp / unit.maxHp;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x - 14, cy + 20, 28, 4);
      ctx.fillStyle = frac > 0.5 ? '#57cc78' : frac > 0.25 ? '#e8b34b' : '#e5484d';
      ctx.fillRect(x - 14, cy + 20, 28 * frac, 4);
    }
    x += spacing;
  });
  ctx.textAlign = 'left';
}

function drawTopBar(ctx, state) {
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 29px Georgia, serif';
  ctx.fillText('EMBERFALL TACTICS', 24, 42);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '16px Georgia, serif';
  ctx.fillText(state.map ? state.map.name : 'The Ashen Vale campaign', 24, 68);
  ctx.fillStyle = COLORS.faint;
  ctx.font = '14px Georgia, serif';
  const heroes = living(state, 'player').length;
  const foes = living(state, 'enemy').length;
  ctx.fillText(state.map ? `Heroes standing ${heroes} · Foes remaining ${foes}` : '', 24, 92);
  if (state.map) drawTurnOrder(ctx, state);
  // phase pill
  const px = 1006;
  panel(ctx, px, 24, 250, 64);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.faint;
  ctx.font = 'bold 12px Georgia, serif';
  ctx.fillText(state.map ? `R O U N D   ${state.round}` : 'T H R E E   M A P S', px + 125, 46);
  ctx.fillStyle = state.phase === 'enemy' ? '#ff8a80' : COLORS.teal;
  ctx.font = 'bold 21px Georgia, serif';
  const phaseText = {
    player: 'YOUR PHASE', enemy: 'ENEMY PHASE', won: 'VICTORY',
    lost: 'DEFEAT', campaign: 'VALE SAVED', title: 'READY?',
  }[state.phase];
  ctx.fillText(phaseText, px + 125, 74);
  ctx.textAlign = 'left';
}

// ------------------------------------------------------------- side panel

function drawObjective(ctx, state) {
  panel(ctx, PANEL_X, 118, PANEL_W, 62);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('OBJECTIVE', PANEL_X + 16, 140);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '16.5px Georgia, serif';
  wrapText(ctx, state.map.objective, PANEL_X + 16, 162, PANEL_W - 32, 19, 2);
}

function drawUnitCard(ctx, state, unit, heading) {
  const y = 190;
  panel(ctx, PANEL_X, y, PANEL_W, 172);
  ctx.fillStyle = COLORS.faint;
  ctx.font = 'bold 12px Georgia, serif';
  ctx.fillText(heading, PANEL_X + 16, y + 22);
  if (!unit) {
    ctx.fillStyle = COLORS.dim;
    ctx.font = '16px Georgia, serif';
    wrapText(ctx, 'Click a hero to see where they can move (blue) and strike (red). '
      + 'Hover an enemy to reveal its danger zone.',
    PANEL_X + 16, y + 52, PANEL_W - 32, 22, 5);
    return;
  }
  const cls = CLASSES[unit.cls];
  // portrait medallion
  ctx.beginPath();
  ctx.arc(PANEL_X + 46, y + 62, 30, 0, Math.PI * 2);
  ctx.fillStyle = CLASS_COLORS[unit.cls];
  ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? COLORS.teal : COLORS.crimson;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(cls.glyph, PANEL_X + 46, y + 73);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText(unit.name, PANEL_X + 90, y + 52);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px Georgia, serif';
  ctx.fillText(`${cls.title} · ${cls.weapon}`, PANEL_X + 90, y + 74);
  // hp bar
  const bw = 300;
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(PANEL_X + 90, y + 84, bw, 15, 5);
  ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#57cc78' : frac > 0.25 ? '#e8b34b' : '#e5484d';
  if (frac > 0) {
    ctx.beginPath();
    ctx.roundRect(PANEL_X + 90, y + 84, bw * frac, 15, 5);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HP ${unit.hp} / ${unit.maxHp}${unit.burn ? '   🔥 burning' : ''}`,
    PANEL_X + 90 + bw / 2, y + 96);
  ctx.textAlign = 'left';
  // stat chips
  const stats = [
    ['ATK', unit.atk], ['DEF', unit.def], ['MOV', unit.move],
    ['RNG', unit.range[0] === unit.range[1] ? `${unit.range[0]}` : `${unit.range[0]}–${unit.range[1]}`],
    ['CRIT', `${unit.crit}%`],
  ];
  stats.forEach(([label, value], i) => {
    const sx = PANEL_X + 16 + i * 82;
    ctx.fillStyle = '#2e2317';
    ctx.beginPath();
    ctx.roundRect(sx, y + 108, 76, 30, 7);
    ctx.fill();
    ctx.fillStyle = COLORS.faint;
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText(label, sx + 8, y + 127);
    ctx.fillStyle = COLORS.ink;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${value}`, sx + 68, y + 129);
    ctx.textAlign = 'left';
  });
  const ground = terrainAt(state, unit.x, unit.y);
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'italic 14.5px Georgia, serif';
  wrapText(ctx, `${cls.skill}  Standing on ${ground.name.toLowerCase()}.`,
    PANEL_X + 16, y + 158, PANEL_W - 32, 18, 1);
}

function drawForecast(ctx, state) {
  const y = 372;
  panel(ctx, PANEL_X, y, PANEL_W, 96);
  ctx.fillStyle = COLORS.faint;
  ctx.font = 'bold 12px Georgia, serif';
  ctx.fillText('COMBAT FORECAST', PANEL_X + 16, y + 22);
  const fc = state.forecast;
  if (!fc) {
    ctx.fillStyle = COLORS.dim;
    ctx.font = '15.5px Georgia, serif';
    const hint = state.mode === 'canto'
      ? 'Canto! Click a blue tile to slip away, or press Done.'
      : state.selectedId
        ? 'Hover a red-ringed enemy to preview damage, hit chance and the counter.'
        : 'Select a hero, move into range, then hover an enemy to preview the fight.';
    wrapText(ctx, hint, PANEL_X + 16, y + 50, PANEL_W - 32, 21, 3);
    return;
  }
  const atk = unitById(state, fc.attackerId);
  const def = unitById(state, fc.defenderId);
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillStyle = COLORS.teal;
  ctx.fillText(atk.name, PANEL_X + 16, y + 48);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px Georgia, serif';
  ctx.fillText('strikes', PANEL_X + 16 + ctx.measureText(atk.name).width + 34, y + 48);
  ctx.fillStyle = '#ff8a80';
  ctx.font = 'bold 17px Georgia, serif';
  const defX = PANEL_X + PANEL_W - 16 - ctx.measureText(def.name).width;
  ctx.fillText(def.name, defX, y + 48);
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillStyle = COLORS.ink;
  const s = fc.strike;
  ctx.fillText(`${s.dmg} dmg · ${s.hit}% hit · ${s.crit}% crit${s.kills ? ' · LETHAL' : ''}`,
    PANEL_X + 16, y + 74);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = COLORS.dim;
  if (fc.counter) {
    const c = fc.counter;
    ctx.fillText(`Counter: ${c.dmg} dmg · ${c.hit}% hit${c.kills ? ' · LETHAL TO YOU' : ''}`
      + (s.notes.length ? `   (${s.notes.join(', ')})` : ''), PANEL_X + 16, y + 92 - 2);
  } else {
    ctx.fillText(`No counter — out of ${def.name}’s reach.`
      + (s.notes.length ? `   (${s.notes.join(', ')})` : ''), PANEL_X + 16, y + 90);
  }
}

function drawButtons(ctx, state) {
  const y = 478;
  const playerTurn = state.phase === 'player' && !state.busy;
  if (state.mode === 'moved' || state.mode === 'targeting') {
    button(ctx, state, 'wait', PANEL_X, y, 140, 44, 'Wait', playerTurn);
    button(ctx, state, 'undo', PANEL_X + 152, y, 140, 44, 'Undo move', playerTurn);
    button(ctx, state, 'endTurn', PANEL_X + 304, y, 140, 44, 'End Turn', playerTurn, true);
  } else if (state.mode === 'canto') {
    button(ctx, state, 'wait', PANEL_X, y, 216, 44, 'Done moving', playerTurn, true);
    button(ctx, state, 'endTurn', PANEL_X + 228, y, 216, 44, 'End Turn', playerTurn);
  } else {
    button(ctx, state, 'endTurn', PANEL_X, y, 216, 44, 'End Turn  (E)', playerTurn, true);
    button(ctx, state, 'help', PANEL_X + 228, y, 104, 44, 'Help  (H)', true);
    button(ctx, state, 'sound', PANEL_X + 340, y, 104, 44,
      state.muted ? 'Sound off' : 'Sound on', true);
  }
}

function drawLog(ctx, state) {
  const y = 532;
  panel(ctx, PANEL_X, y, PANEL_W, 162);
  ctx.fillStyle = COLORS.faint;
  ctx.font = 'bold 12px Georgia, serif';
  ctx.fillText('BATTLE LOG', PANEL_X + 16, y + 22);
  const colors = {
    info: COLORS.dim, hit: '#ffe082', hurt: '#ff8a80', miss: '#b0bec5',
    death: '#ef9a9a', heal: '#81c784', burn: '#ffab40', turn: COLORS.teal,
  };
  ctx.font = '14.5px Georgia, serif';
  const lines = state.log.slice(-7);
  lines.forEach((entry, i) => {
    ctx.fillStyle = colors[entry.kind] || COLORS.dim;
    const text = entry.text.length > 58 ? `${entry.text.slice(0, 57)}…` : entry.text;
    ctx.fillText(text, PANEL_X + 16, y + 48 + i * 16.5);
  });
}

function drawBottomBar(ctx, state) {
  panel(ctx, 24, 706, VIEW_W - 48, 76);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15.5px Georgia, serif';
  ctx.fillText('Click hero → blue tiles move → red ring strikes → hover foes for the forecast.   '
    + 'Keys: WASD/arrows · Enter · Tab hero · E end turn · Esc · H help · M mute · R restart',
  44, 738);
  ctx.fillStyle = COLORS.faint;
  ctx.font = 'italic 14.5px Georgia, serif';
  ctx.fillText(state.message
    || 'Thornwood +2 DEF & −18% to be hit · Highland +2 ATK downhill · Ruins +3 DEF · Ember vents burn · '
      + 'Blue = move, red = strike range, orange = enemy danger zone.',
  44, 764);
}

// ------------------------------------------------------------- overlays

function overlayShade(ctx) {
  ctx.fillStyle = 'rgba(12,8,5,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawTitle(ctx, state) {
  overlayShade(ctx);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 76px Georgia, serif';
  ctx.fillText('EMBERFALL', cx, 168);
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('T A C T I C S', cx, 218);
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText('Five heroes. Three maps. One cult that set the vale alight.', cx, 258);
  // hero roster
  const heroes = [
    ['blade', 'Mara', 'Oathblade'], ['ranger', 'Fen', 'Ranger'],
    ['pyro', 'Sable', 'Pyromancer'], ['cleric', 'Wren', 'Cleric'],
    ['rider', 'Tove', 'Ash Rider'],
  ];
  heroes.forEach(([cls, name, title], i) => {
    const x = cx - 400 + i * 200;
    panel(ctx, x - 88, 292, 176, 128);
    ctx.beginPath();
    ctx.arc(x, 338, 27, 0, Math.PI * 2);
    ctx.fillStyle = CLASS_COLORS[cls];
    ctx.fill();
    ctx.strokeStyle = COLORS.teal;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 27px Georgia, serif';
    ctx.fillText(CLASSES[cls].glyph, x, 348);
    ctx.fillStyle = COLORS.ink;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText(name, x, 392);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '14.5px Georgia, serif';
    ctx.fillText(title, x, 412);
  });
  ctx.fillStyle = COLORS.dim;
  ctx.font = '17px Georgia, serif';
  MAPS.forEach((map, i) => {
    ctx.fillText(`${map.name} — ${map.objective}`, cx, 466 + i * 27);
  });
  ctx.fillStyle = COLORS.faint;
  ctx.font = '15.5px Georgia, serif';
  ctx.fillText('Mouse or keyboard: move on blue, strike on red, check the forecast, mind the terrain. '
    + 'Clearing a map levels the party up.', cx, 566);
  button(ctx, state, 'start', cx - 170, 596, 340, 58, 'Begin — Map I: The Ashen Ford', true, true);
  ctx.fillStyle = COLORS.faint;
  ctx.font = '14px Georgia, serif';
  ctx.fillText('or press Enter · H for the field manual', cx, 686);
  ctx.textAlign = 'left';
}

function drawHelp(ctx, state) {
  overlayShade(ctx);
  const x = 240;
  const y = 70;
  const w = 800;
  const h = 660;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Field Manual', VIEW_W / 2, y + 52);
  ctx.textAlign = 'left';
  const sections = [
    ['Your phase', 'Each hero may move once and act once: attack, mend (Wren), or wait. '
      + 'Blue tiles are movement, red tiles are strike range from where they stand, '
      + 'green tiles are allies Wren can mend. Undo takes back a move before you act. '
      + 'Tove the rider may move again after attacking (Canto).'],
    ['Combat', 'The forecast never lies about damage: ATK − DEF − terrain, with hit and crit '
      + 'chances beside it. A defender who can reach you counters at reduced strength. '
      + 'Fire sets targets burning for 3 a turn. Hover any enemy to see its whole danger zone in orange.'],
    ['Terrain', 'Thornwood +2 DEF and −18% to be hit, costs 2 move. Highland +1 DEF, +2 ATK '
      + 'striking downhill, costs 2. Ruins +3 DEF, costs 2. Ember vents burn whoever starts '
      + 'their phase on one. Blackwater and keep walls are impassable; bridges are chokepoints.'],
    ['Classes', 'Mara holds the line (Bulwark). Fen shoots 2–3 tiles, never adjacent. '
      + 'Sable ignites at range 1–2. Wren mends 13 and douses burning. Tove rides 7 tiles. '
      + 'Beware hound packs, cultist fire, acolytes undoing your work, and the Warden.'],
    ['Keys', 'Arrows/WASD move the cursor, Enter confirms, Tab cycles heroes, E ends the turn, '
      + 'Esc cancels, M mutes, R restarts the map. Clearing a map heals and levels the party.'],
  ];
  let cy = y + 92;
  for (const [title, body] of sections) {
    ctx.fillStyle = COLORS.teal;
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillText(title, x + 44, cy);
    ctx.fillStyle = COLORS.ink;
    ctx.font = '16.5px Georgia, serif';
    const lines = wrapText(ctx, body, x + 44, cy + 26, w - 88, 22, 4);
    cy += 34 + lines * 22 + 14;
  }
  button(ctx, state, 'help', VIEW_W / 2 - 110, y + h - 66, 220, 46, 'Back to battle (H)', true, true);
}

function drawEndScreen(ctx, state) {
  overlayShade(ctx);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  const won = state.phase === 'won' || state.phase === 'campaign';
  ctx.fillStyle = won ? COLORS.gold : '#ff8a80';
  ctx.font = 'bold 68px Georgia, serif';
  ctx.fillText(state.phase === 'campaign' ? 'THE VALE IS SAVED'
    : won ? 'VICTORY' : 'DEFEAT', cx, 240);
  ctx.fillStyle = COLORS.ink;
  ctx.font = '20px Georgia, serif';
  const line = state.phase === 'campaign'
    ? 'The Warden’s brand goes dark. Emberfall is a name for a hearth again, not a war.'
    : won
      ? `${state.map.name} is yours. The party rests, mends, and grows stronger (+1 ATK, +2 HP).`
      : 'The last hero falls, and the embers take the vale. The story can be retold.';
  ctx.textAlign = 'left';
  wrapText(ctx, line, cx - 380, 292, 760, 27, 3);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.dim;
  ctx.font = '18px Georgia, serif';
  const s = state.stats;
  ctx.fillText(`Maps cleared ${s.mapsCleared} / 3   ·   Foes felled ${s.kills}   ·   `
    + `Heroes lost ${s.losses}   ·   Rounds fought ${s.rounds}`, cx, 386);
  // surviving heroes
  const heroes = state.units.filter((u) => u.side === 'player');
  heroes.forEach((unit, i) => {
    const x = cx - 400 + i * 200;
    panel(ctx, x - 88, 424, 176, 108);
    ctx.beginPath();
    ctx.arc(x, 462, 24, 0, Math.PI * 2);
    ctx.fillStyle = unit.dead ? '#241c14' : CLASS_COLORS[unit.cls];
    ctx.fill();
    ctx.strokeStyle = unit.dead ? COLORS.crimson : COLORS.teal;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText(CLASSES[unit.cls].glyph, x, 471);
    ctx.fillStyle = COLORS.ink;
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText(unit.name, x, 508);
    ctx.fillStyle = unit.dead ? '#ff8a80' : COLORS.dim;
    ctx.font = '14px Georgia, serif';
    ctx.fillText(unit.dead ? 'fallen' : `HP ${unit.hp} / ${unit.maxHp}`, x, 526);
  });
  if (state.phase === 'won') {
    button(ctx, state, 'nextMap', cx - 190, 572, 380, 56,
      `Onward — ${MAPS[state.mapIndex + 1].name}`, true, true);
  } else if (state.phase === 'campaign') {
    button(ctx, state, 'start', cx - 170, 572, 340, 56, 'Play the campaign again', true, true);
  } else {
    button(ctx, state, 'retry', cx - 170, 572, 340, 56, 'Retry this map (R)', true, true);
  }
  ctx.textAlign = 'left';
}

// ------------------------------------------------------------- assemble

export function drawHud(ctx, state) {
  state.buttons = [];
  drawTopBar(ctx, state);
  if (state.map && state.phase !== 'title') {
    drawObjective(ctx, state);
    const selected = unitById(state, state.selectedId);
    const hovered = state.hoverUnitId ? unitById(state, state.hoverUnitId) : null;
    const shown = selected || hovered;
    drawUnitCard(ctx, state, shown,
      selected ? 'SELECTED HERO' : hovered ? (hovered.side === 'enemy' ? 'ENEMY — DANGER ZONE SHOWN' : 'HERO') : 'UNIT');
    drawForecast(ctx, state);
    drawButtons(ctx, state);
    drawLog(ctx, state);
    drawBottomBar(ctx, state);
  }
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'won' || state.phase === 'lost' || state.phase === 'campaign') {
    drawEndScreen(ctx, state);
  }
  if (state.helpOpen) drawHelp(ctx, state);
}

export { CLASS_COLORS, VIEW_H, VIEW_W };
