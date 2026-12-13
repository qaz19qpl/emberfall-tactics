// Mouse and keyboard input, translated into tile clicks and named keys.
// The canvas is a fixed 1280x800 stage scaled by CSS; coordinates are
// mapped back into stage space here.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE, VIEW_H, VIEW_W } from './config.js';
import { initAudio } from './audio.js';

function stagePoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return [
    (event.clientX - rect.left) * (VIEW_W / rect.width),
    (event.clientY - rect.top) * (VIEW_H / rect.height),
  ];
}

export function tileAtPoint(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

export function attachInput(canvas, state, handlers) {
  canvas.addEventListener('mousemove', (event) => {
    const [px, py] = stagePoint(canvas, event);
    handlers.hover(tileAtPoint(px, py), px, py);
  });
  canvas.addEventListener('mouseleave', () => handlers.hover(null, -1, -1));
  canvas.addEventListener('click', (event) => {
    initAudio();
    const [px, py] = stagePoint(canvas, event);
    const hit = (state.buttons || []).find(
      (b) => b.enabled && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h,
    );
    if (hit) {
      handlers.button(hit.id);
      return;
    }
    const tile = tileAtPoint(px, py);
    if (tile) handlers.clickTile(tile.x, tile.y);
    else handlers.clickOutside();
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    handlers.key('escape');
  });
  window.addEventListener('keydown', (event) => {
    initAudio();
    const k = event.key.toLowerCase();
    const map = {
      arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down',
      arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right',
      enter: 'confirm', ' ': 'confirm', tab: 'tab', e: 'endTurn',
      escape: 'escape', h: 'help', m: 'mute', r: 'restart',
    };
    const action = map[k];
    if (action) {
      event.preventDefault();
      handlers.key(action);
    }
  });
}
