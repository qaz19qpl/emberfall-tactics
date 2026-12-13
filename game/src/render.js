// Board rendering: painted terrain, silhouette units, range overlays, effects.
// Everything is vector drawing on one canvas — no image assets.

import {
  BOARD_X, BOARD_Y, COLS, COLORS, ROWS, TILE, VIEW_H, VIEW_W, tileHash,
} from './config.js';
import { unkey } from './pathfind.js';
import { terrainKeyAt, unitById } from './state.js';
import { drawHud } from './hud.js';

export function tileCenter(x, y) {
  return [BOARD_X + (x + 0.5) * TILE, BOARD_Y + (y + 0.5) * TILE];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function poly(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

// ---------------------------------------------------------------- terrain

const PLAIN_A = '#67784c';
const PLAIN_B = '#71835a';

function speckles(ctx, x, y, px, py, color, n, salt) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const sx = px + 4 + tileHash(x, y, salt + i) * (TILE - 8);
    const sy = py + 4 + tileHash(x, y, salt + 40 + i) * (TILE - 8);
    ctx.fillRect(sx, sy, 2.4, 2.4);
  }
}

function drawPine(ctx, cx, cy, s, dark, light) {
  ctx.fillStyle = '#4a3520';
  ctx.fillRect(cx - 2 * s, cy + 8 * s, 4 * s, 7 * s);
  poly(ctx, [[cx - 13 * s, cy + 10 * s], [cx + 13 * s, cy + 10 * s], [cx, cy - 8 * s]], dark);
  poly(ctx, [[cx - 10 * s, cy + 1 * s], [cx + 10 * s, cy + 1 * s], [cx, cy - 16 * s]], dark);
  poly(ctx, [[cx - 7 * s, cy - 7 * s], [cx + 7 * s, cy - 7 * s], [cx, cy - 23 * s]], light);
}

function drawTile(ctx, state, x, y) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  const kind = terrainKeyAt(state, x, y);
  const t = state.time;
  ctx.fillStyle = (x + y) % 2 === 0 ? PLAIN_A : PLAIN_B;
  ctx.fillRect(px, py, TILE, TILE);

  if (kind === '.') {
    speckles(ctx, x, y, px, py, 'rgba(40,52,30,0.5)', 6, 3);
    speckles(ctx, x, y, px, py, 'rgba(210,205,170,0.35)', 3, 9);
    if (tileHash(x, y, 21) > 0.55) { // grass tuft
      ctx.strokeStyle = '#4c6038';
      ctx.lineWidth = 2;
      const gx = px + 12 + tileHash(x, y, 22) * 40;
      const gy = py + 40 + tileHash(x, y, 23) * 16;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(gx + i * 4, gy);
        ctx.quadraticCurveTo(gx + i * 6, gy - 8, gx + i * 8, gy - 13);
        ctx.stroke();
      }
    }
  } else if (kind === 'p') {
    ctx.fillStyle = '#97835f';
    ctx.fillRect(px, py + 6, TILE, TILE - 12);
    ctx.fillStyle = 'rgba(70,56,36,0.55)';
    for (let i = 0; i < 4; i++) {
      const sx = px + 4 + tileHash(x, y, 30 + i) * 44;
      const sy = py + 12 + tileHash(x, y, 36 + i) * 38;
      roundRect(ctx, sx, sy, 12, 8, 3);
      ctx.fill();
    }
    speckles(ctx, x, y, px, py, 'rgba(60,48,30,0.5)', 5, 31);
  } else if (kind === 'f') {
    ctx.fillStyle = '#4c6038';
    ctx.fillRect(px, py, TILE, TILE);
    speckles(ctx, x, y, px, py, 'rgba(24,36,18,0.6)', 7, 5);
    drawPine(ctx, px + 20, py + 34, 0.95, '#2e4a26', '#3d6132');
    drawPine(ctx, px + 45, py + 28, 0.8, '#27401f', '#35592b');
    drawPine(ctx, px + 33, py + 46, 0.7, '#33512a', '#446b36');
  } else if (kind === 'h') {
    ctx.fillStyle = '#8a7a52';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#9c8a5e';
    poly(ctx, [[px + 6, py + 52], [px + 32, py + 14], [px + 58, py + 52]], '#9c8a5e');
    poly(ctx, [[px + 32, py + 14], [px + 58, py + 52], [px + 32, py + 52]], '#7d6c46');
    ctx.strokeStyle = 'rgba(80,66,40,0.65)';
    ctx.lineWidth = 2;
    for (const s of [0.72, 0.48]) {
      ctx.beginPath();
      ctx.moveTo(px + 32 - 26 * s, py + 52 - 38 * (1 - s));
      ctx.lineTo(px + 32, py + 14 + 38 * (1 - s) * 0.4);
      ctx.lineTo(px + 32 + 26 * s, py + 52 - 38 * (1 - s));
      ctx.stroke();
    }
    speckles(ctx, x, y, px, py, 'rgba(90,74,44,0.6)', 5, 7);
  } else if (kind === 'r') {
    ctx.fillStyle = '#6f6a5c';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(50,46,38,0.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 5, py + 5, TILE - 10, TILE - 10);
    ctx.beginPath();
    ctx.moveTo(px + 5, py + 32); ctx.lineTo(px + TILE - 5, py + 32);
    ctx.moveTo(px + 32, py + 5); ctx.lineTo(px + 32, py + TILE - 5);
    ctx.stroke();
    // broken columns
    for (const [cx, h] of [[16, 30], [48, 18]]) {
      ctx.fillStyle = '#a49c88';
      ctx.fillRect(px + cx - 5, py + 52 - h, 10, h);
      ctx.fillStyle = '#8b8470';
      ctx.fillRect(px + cx - 7, py + 48 - h, 14, 5);
      ctx.fillRect(px + cx - 7, py + 50, 14, 5);
    }
    speckles(ctx, x, y, px, py, 'rgba(46,42,34,0.55)', 6, 11);
  } else if (kind === 'w' || kind === 'b') {
    const grad = ctx.createLinearGradient(px, py, px, py + TILE);
    grad.addColorStop(0, '#21455a');
    grad.addColorStop(1, '#152f40');
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(140,200,220,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(t * 1.6 + x * 1.3 + i * 2) * 2;
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) {
        const wx = px + 6 + s * 13;
        const yy = wy + Math.sin(t * 2 + s * 1.7 + y) * 2;
        if (s === 0) ctx.moveTo(wx, yy); else ctx.lineTo(wx, yy);
      }
      ctx.stroke();
    }
    if (kind === 'b') {
      ctx.fillStyle = '#7a5a38';
      ctx.fillRect(px, py + 10, TILE, TILE - 20);
      ctx.fillStyle = '#8d6b42';
      for (let i = 0; i < 5; i++) ctx.fillRect(px + 3 + i * 13, py + 12, 10, TILE - 24);
      ctx.fillStyle = '#5d4226';
      ctx.fillRect(px, py + 8, TILE, 5);
      ctx.fillRect(px, py + TILE - 13, TILE, 5);
      for (const rx of [6, TILE - 10]) {
        ctx.fillRect(px + rx, py + 4, 5, 12);
        ctx.fillRect(px + rx, py + TILE - 16, 5, 12);
      }
    }
  } else if (kind === 'e') {
    ctx.fillStyle = '#463227';
    ctx.fillRect(px, py, TILE, TILE);
    const glow = 0.65 + 0.35 * Math.sin(t * 3 + x * 2.1 + y * 1.4);
    ctx.strokeStyle = `rgba(255,${Math.floor(110 + 60 * glow)},40,${0.75 * glow + 0.2})`;
    ctx.lineWidth = 2.6;
    ctx.shadowColor = '#ff6a00';
    ctx.shadowBlur = 7 * glow;
    const cracks = [
      [[8, 50], [24, 36], [30, 44], [46, 26]],
      [[14, 14], [28, 26], [44, 20], [56, 32]],
      [[30, 44], [38, 56]],
    ];
    for (const line of cracks) {
      ctx.beginPath();
      ctx.moveTo(px + line[0][0], py + line[0][1]);
      for (let i = 1; i < line.length; i++) ctx.lineTo(px + line[i][0], py + line[i][1]);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    speckles(ctx, x, y, px, py, 'rgba(20,14,10,0.7)', 6, 13);
  } else if (kind === '#') {
    ctx.fillStyle = '#4c4744';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#5d5753';
    for (let row = 0; row < 4; row++) {
      const off = row % 2 ? 16 : 0;
      for (let col = -1; col < 3; col++) {
        ctx.fillRect(px + off + col * 32 + 2, py + 10 + row * 14, 28, 11);
      }
    }
    ctx.fillStyle = '#6b6560';
    for (let i = 0; i < 3; i++) ctx.fillRect(px + 3 + i * 22, py, 14, 9);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(px, py + TILE - 6, TILE, 6);
  }
  ctx.strokeStyle = 'rgba(24,20,14,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// ---------------------------------------------------------------- units

function drawFigure(ctx, unit, cx, cy, s, t) {
  const bob = Math.sin(t * 2.2 + unit.id * 1.7) * 1.2;
  const y = cy + bob;
  const robe = (color, trim) => {
    poly(ctx, [[cx - 11 * s, y + 20 * s], [cx - 6 * s, y - 6 * s],
      [cx + 6 * s, y - 6 * s], [cx + 11 * s, y + 20 * s]], color);
    poly(ctx, [[cx - 11 * s, y + 20 * s], [cx + 11 * s, y + 20 * s],
      [cx + 9 * s, y + 15 * s], [cx - 9 * s, y + 15 * s]], trim);
  };
  const head = (skin = '#e8c39a') => ellipse(ctx, cx, y - 12 * s, 6.5 * s, 7 * s, skin);
  const staff = (orbColor, cross = false) => {
    ctx.strokeStyle = '#5d4226';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(cx + 13 * s, y + 19 * s);
    ctx.lineTo(cx + 15 * s, y - 20 * s);
    ctx.stroke();
    if (cross) {
      ctx.strokeStyle = '#e8b34b';
      ctx.lineWidth = 3.4 * s;
      ctx.beginPath();
      ctx.moveTo(cx + 15 * s, y - 27 * s); ctx.lineTo(cx + 15 * s, y - 14 * s);
      ctx.moveTo(cx + 10 * s, y - 22 * s); ctx.lineTo(cx + 20 * s, y - 22 * s);
      ctx.stroke();
    } else {
      ctx.shadowColor = orbColor;
      ctx.shadowBlur = 9;
      ellipse(ctx, cx + 15 * s, y - 23 * s, 5 * s, 5 * s, orbColor);
      ctx.shadowBlur = 0;
    }
  };

  switch (unit.cls) {
    case 'blade': {
      poly(ctx, [[cx - 12 * s, y + 20 * s], [cx - 8 * s, y - 8 * s],
        [cx + 7 * s, y - 8 * s], [cx + 10 * s, y + 20 * s]], '#2e6f73');
      poly(ctx, [[cx - 12 * s, y + 20 * s], [cx - 8 * s, y - 8 * s],
        [cx - 2 * s, y - 8 * s], [cx - 4 * s, y + 20 * s]], '#25595d');
      head();
      poly(ctx, [[cx - 7 * s, y - 15 * s], [cx + 7 * s, y - 15 * s],
        [cx + 5 * s, y - 21 * s], [cx - 5 * s, y - 21 * s]], '#9aa5ad');
      poly(ctx, [[cx - 2 * s, y - 21 * s], [cx + 8 * s, y - 27 * s],
        [cx + 3 * s, y - 19 * s]], '#e5484d');
      // shield with sun sigil
      ctx.fillStyle = '#c8cfd4';
      roundRect(ctx, cx + 3 * s, y - 6 * s, 15 * s, 22 * s, 5 * s);
      ctx.fill();
      ctx.strokeStyle = '#7c878f';
      ctx.lineWidth = 2 * s;
      ctx.stroke();
      ellipse(ctx, cx + 10.5 * s, y + 4 * s, 4.4 * s, 4.4 * s, '#e8b34b');
      // sword
      ctx.strokeStyle = '#dfe6ea';
      ctx.lineWidth = 3.4 * s;
      ctx.beginPath();
      ctx.moveTo(cx - 9 * s, y + 4 * s);
      ctx.lineTo(cx - 17 * s, y - 13 * s);
      ctx.stroke();
      break;
    }
    case 'ranger': {
      robe('#3d6132', '#2e4a26');
      head();
      poly(ctx, [[cx - 8 * s, y - 8 * s], [cx, y - 24 * s], [cx + 8 * s, y - 8 * s],
        [cx + 5 * s, y - 13 * s], [cx - 5 * s, y - 13 * s]], '#2e4a26');
      // bow
      ctx.strokeStyle = '#7a5a38';
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.arc(cx + 12 * s, y - 2 * s, 15 * s, -1.25, 1.25);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240,240,220,0.85)';
      ctx.lineWidth = 1.2 * s;
      ctx.beginPath();
      ctx.moveTo(cx + 12 * s + 15 * s * Math.cos(-1.25), y - 2 * s + 15 * s * Math.sin(-1.25));
      ctx.lineTo(cx + 12 * s + 15 * s * Math.cos(1.25), y - 2 * s + 15 * s * Math.sin(1.25));
      ctx.stroke();
      // quiver
      ctx.fillStyle = '#5d4226';
      ctx.save();
      ctx.translate(cx - 10 * s, y - 2 * s);
      ctx.rotate(0.5);
      ctx.fillRect(-3 * s, -10 * s, 6 * s, 18 * s);
      ctx.restore();
      break;
    }
    case 'pyro': {
      robe('#5b3a7a', '#452b5e');
      head();
      poly(ctx, [[cx - 10 * s, y - 16 * s], [cx + 10 * s, y - 16 * s],
        [cx + 3 * s, y - 34 * s]], '#452b5e');
      ellipse(ctx, cx, y - 16 * s, 11 * s, 3 * s, '#6d4a8f');
      staff('#ff8a3c');
      break;
    }
    case 'cleric': {
      robe('#e6ddc8', '#c9a24b');
      head();
      poly(ctx, [[cx - 8 * s, y - 8 * s], [cx, y - 23 * s], [cx + 8 * s, y - 8 * s],
        [cx + 5 * s, y - 13 * s], [cx - 5 * s, y - 13 * s]], '#d8cdb2');
      staff(null, true);
      break;
    }
    case 'rider': {
      // horse
      ellipse(ctx, cx, y + 8 * s, 17 * s, 9 * s, '#6b4a30');
      poly(ctx, [[cx + 10 * s, y + 4 * s], [cx + 19 * s, y - 9 * s],
        [cx + 25 * s, y - 6 * s], [cx + 16 * s, y + 7 * s]], '#6b4a30');
      poly(ctx, [[cx + 12 * s, y - 2 * s], [cx + 19 * s, y - 11 * s],
        [cx + 15 * s, y + 2 * s]], '#3d2a1a'); // mane
      ctx.strokeStyle = '#54381f';
      ctx.lineWidth = 3.4 * s;
      for (const lx of [-12, -6, 8, 14]) {
        ctx.beginPath();
        ctx.moveTo(cx + lx * s, y + 14 * s);
        ctx.lineTo(cx + (lx + (lx < 0 ? -2 : 2)) * s, y + 24 * s);
        ctx.stroke();
      }
      ctx.strokeStyle = '#3d2a1a';
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.moveTo(cx - 17 * s, y + 4 * s);
      ctx.quadraticCurveTo(cx - 23 * s, y + 12 * s, cx - 20 * s, y + 20 * s);
      ctx.stroke();
      // rider
      poly(ctx, [[cx - 6 * s, y + 4 * s], [cx - 4 * s, y - 12 * s],
        [cx + 5 * s, y - 12 * s], [cx + 7 * s, y + 4 * s]], '#8a5a2b');
      ellipse(ctx, cx, y - 17 * s, 6 * s, 6.5 * s, '#e8c39a');
      poly(ctx, [[cx - 6 * s, y - 20 * s], [cx + 6 * s, y - 20 * s],
        [cx, y - 27 * s]], '#2fd4c4');
      // lance
      ctx.strokeStyle = '#c8b088';
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.moveTo(cx - 4 * s, y - 4 * s);
      ctx.lineTo(cx + 26 * s, y - 14 * s);
      ctx.stroke();
      poly(ctx, [[cx + 26 * s, y - 14 * s], [cx + 20 * s, y - 10 * s],
        [cx + 21 * s, y - 16 * s]], '#dfe6ea');
      poly(ctx, [[cx + 16 * s, y - 11 * s], [cx + 9 * s, y - 6 * s],
        [cx + 15 * s, y - 7 * s]], '#2fd4c4'); // pennant
      break;
    }
    case 'hound': {
      ellipse(ctx, cx, y + 8 * s, 16 * s, 8.5 * s, '#3a3230');
      poly(ctx, [[cx + 9 * s, y + 3 * s], [cx + 20 * s, y - 4 * s],
        [cx + 26 * s, y + 1 * s], [cx + 15 * s, y + 8 * s]], '#443b38');
      poly(ctx, [[cx + 12 * s, y - 2 * s], [cx + 11 * s, y - 12 * s],
        [cx + 17 * s, y - 4 * s]], '#2c2624'); // ear
      ctx.strokeStyle = '#2c2624';
      ctx.lineWidth = 3.4 * s;
      for (const lx of [-11, -5, 7, 12]) {
        ctx.beginPath();
        ctx.moveTo(cx + lx * s, y + 14 * s);
        ctx.lineTo(cx + lx * s, y + 24 * s);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - 16 * s, y + 4 * s);
      ctx.quadraticCurveTo(cx - 24 * s, y - 2 * s, cx - 22 * s, y - 9 * s);
      ctx.stroke();
      ctx.shadowColor = '#ff6a00';
      ctx.shadowBlur = 6;
      ellipse(ctx, cx + 19 * s, y - 1 * s, 2 * s, 2 * s, '#ffb74d');
      ctx.shadowBlur = 0;
      // ember cracks on the flank
      ctx.strokeStyle = 'rgba(255,120,40,0.8)';
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.moveTo(cx - 8 * s, y + 4 * s);
      ctx.lineTo(cx - 2 * s, y + 9 * s);
      ctx.lineTo(cx + 4 * s, y + 5 * s);
      ctx.stroke();
      break;
    }
    case 'cultist': {
      robe('#7a2731', '#5c1d25');
      ellipse(ctx, cx, y - 12 * s, 6.5 * s, 7.5 * s, '#e8e0d0'); // pale mask
      ellipse(ctx, cx - 2.4 * s, y - 13 * s, 1.4 * s, 1.8 * s, '#2b1a1a');
      ellipse(ctx, cx + 2.4 * s, y - 13 * s, 1.4 * s, 1.8 * s, '#2b1a1a');
      poly(ctx, [[cx - 8 * s, y - 9 * s], [cx, y - 24 * s], [cx + 8 * s, y - 9 * s],
        [cx + 5 * s, y - 15 * s], [cx - 5 * s, y - 15 * s]], '#5c1d25');
      ctx.shadowColor = '#ff6a00';
      ctx.shadowBlur = 10;
      ellipse(ctx, cx + 14 * s, y - 4 * s, 5.5 * s, 5.5 * s, '#ff8a3c');
      ctx.shadowBlur = 0;
      break;
    }
    case 'brute': {
      poly(ctx, [[cx - 15 * s, y + 21 * s], [cx - 13 * s, y - 10 * s],
        [cx + 13 * s, y - 10 * s], [cx + 15 * s, y + 21 * s]], '#5a4034');
      ellipse(ctx, cx - 14 * s, y - 9 * s, 8 * s, 7 * s, '#6e4f3e');
      ellipse(ctx, cx + 14 * s, y - 9 * s, 8 * s, 7 * s, '#6e4f3e');
      ellipse(ctx, cx, y - 15 * s, 7 * s, 7 * s, '#c99b76');
      poly(ctx, [[cx - 7 * s, y - 19 * s], [cx + 7 * s, y - 19 * s],
        [cx + 4 * s, y - 24 * s], [cx - 4 * s, y - 24 * s]], '#3a2c22');
      // slag club
      ctx.strokeStyle = '#4a3520';
      ctx.lineWidth = 5 * s;
      ctx.beginPath();
      ctx.moveTo(cx + 15 * s, y + 6 * s);
      ctx.lineTo(cx + 22 * s, y - 16 * s);
      ctx.stroke();
      ellipse(ctx, cx + 23 * s, y - 19 * s, 7 * s, 9 * s, '#6b6560');
      ctx.strokeStyle = 'rgba(255,120,40,0.75)';
      ctx.lineWidth = 1.8 * s;
      ctx.beginPath();
      ctx.moveTo(cx - 6 * s, y - 2 * s);
      ctx.lineTo(cx, y + 6 * s);
      ctx.lineTo(cx + 6 * s, y);
      ctx.stroke();
      break;
    }
    case 'acolyte': {
      robe('#cfc8b8', '#8f8672');
      head('#e8d8c0');
      poly(ctx, [[cx - 8 * s, y - 6 * s], [cx, y - 24 * s], [cx + 8 * s, y - 6 * s],
        [cx + 5 * s, y - 14 * s], [cx - 5 * s, y - 14 * s]], '#b5ac96');
      staff('#b0e5c8');
      break;
    }
    case 'warden': {
      poly(ctx, [[cx - 16 * s, y + 22 * s], [cx - 10 * s, y - 12 * s],
        [cx + 10 * s, y - 12 * s], [cx + 16 * s, y + 22 * s]], '#33262b');
      poly(ctx, [[cx - 16 * s, y + 22 * s], [cx - 10 * s, y - 12 * s],
        [cx - 3 * s, y - 12 * s], [cx - 6 * s, y + 22 * s]], '#7a2731'); // cape edge
      ellipse(ctx, cx, y - 16 * s, 7.5 * s, 8 * s, '#4c4744');
      ctx.shadowColor = '#ff6a00';
      ctx.shadowBlur = 7;
      ellipse(ctx, cx - 2.8 * s, y - 16 * s, 1.7 * s, 1.7 * s, '#ffb74d');
      ellipse(ctx, cx + 2.8 * s, y - 16 * s, 1.7 * s, 1.7 * s, '#ffb74d');
      ctx.shadowBlur = 0;
      // horns
      ctx.strokeStyle = '#d8cdb2';
      ctx.lineWidth = 3.6 * s;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + dir * 6 * s, y - 21 * s);
        ctx.quadraticCurveTo(cx + dir * 15 * s, y - 26 * s, cx + dir * 16 * s, y - 34 * s);
        ctx.stroke();
      }
      // greatsword planted point-down
      ctx.strokeStyle = '#dfe6ea';
      ctx.lineWidth = 4.4 * s;
      ctx.beginPath();
      ctx.moveTo(cx + 17 * s, y - 22 * s);
      ctx.lineTo(cx + 17 * s, y + 16 * s);
      ctx.stroke();
      ctx.strokeStyle = '#e8b34b';
      ctx.lineWidth = 3.4 * s;
      ctx.beginPath();
      ctx.moveTo(cx + 11 * s, y - 16 * s);
      ctx.lineTo(cx + 23 * s, y - 16 * s);
      ctx.stroke();
      ellipse(ctx, cx, y - 2 * s, 4.6 * s, 5.6 * s, '#ff8a3c'); // brand on chest
      break;
    }
    default:
      robe('#888', '#666');
      head();
  }
}

function drawUnit(ctx, state, unit) {
  const [cx0, cy0] = tileCenter(unit.px, unit.py);
  const cx = cx0 + unit.lungeX * TILE;
  const cy = cy0 + unit.lungeY * TILE;
  const scale = unit.cls === 'warden' || unit.cls === 'brute' ? 1.12 : 1;
  let alpha = 1;
  if (unit.dead) alpha = Math.max(0, 1 - unit.deathT * 1.6);
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  // shadow + team ring
  ellipse(ctx, cx, cy + 24, 22, 7, 'rgba(0,0,0,0.35)');
  ctx.strokeStyle = unit.side === 'player' ? COLORS.teal : COLORS.crimson;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 24, 23, 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  const spent = unit.side === 'player' && unit.acted && state.phase === 'player';
  if (spent) ctx.globalAlpha = alpha * 0.55;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(unit.side === 'player' ? 1 : -1, 1);
  ctx.translate(-cx, -cy);
  drawFigure(ctx, unit, cx, cy, scale, state.time);
  ctx.restore();
  if (unit.flash > 0) {
    ctx.globalAlpha = Math.min(0.65, unit.flash * 1.8) * alpha;
    ellipse(ctx, cx, cy - 2, 24, 30, '#ffffff');
    ctx.globalAlpha = alpha;
  }
  // HP bar
  const w = 42;
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(10,8,6,0.75)';
  roundRect(ctx, cx - w / 2 - 1, cy + 29, w + 2, 8, 3);
  ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#57cc78' : frac > 0.25 ? '#e8b34b' : '#e5484d';
  if (frac > 0) {
    roundRect(ctx, cx - w / 2, cy + 30, w * frac, 6, 3);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${unit.hp}`, cx, cy + 37.5);
  if (unit.burn > 0 && !unit.dead) {
    ctx.font = '15px serif';
    ctx.fillText('🔥', cx + 20, cy - 22 + Math.sin(state.time * 6 + unit.id) * 2);
  }
  if (spent) {
    ctx.fillStyle = 'rgba(243,233,210,0.9)';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText('✓', cx - 20, cy - 20);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- overlays

function brackets(ctx, x, y, color, inset = 3, len = 14) {
  const px = BOARD_X + x * TILE + inset;
  const py = BOARD_Y + y * TILE + inset;
  const qx = BOARD_X + (x + 1) * TILE - inset;
  const qy = BOARD_Y + (y + 1) * TILE - inset;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(px, py + len); ctx.lineTo(px, py); ctx.lineTo(px + len, py);
  ctx.moveTo(qx - len, py); ctx.lineTo(qx, py); ctx.lineTo(qx, py + len);
  ctx.moveTo(qx, qy - len); ctx.lineTo(qx, qy); ctx.lineTo(qx - len, qy);
  ctx.moveTo(px + len, qy); ctx.lineTo(px, qy); ctx.lineTo(px, qy - len);
  ctx.stroke();
}

function fillTiles(ctx, tiles, color, border) {
  for (const k of tiles) {
    const [x, y] = unkey(k);
    ctx.fillStyle = color;
    ctx.fillRect(BOARD_X + x * TILE + 1, BOARD_Y + y * TILE + 1, TILE - 2, TILE - 2);
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
}

function drawOverlays(ctx, state) {
  if (state.phase !== 'player' && state.phase !== 'enemy') return;
  if (state.threatTiles.size) fillTiles(ctx, state.threatTiles, COLORS.threat, 'rgba(255,140,60,0.55)');
  if (state.moveTiles.size) {
    fillTiles(ctx, [...state.moveTiles.keys()], COLORS.moveBlue, 'rgba(140,200,255,0.75)');
  }
  if (state.attackTiles.size) {
    // Strike tiles that are also movement tiles get only a red rim, so the
    // blue move range stays readable underneath.
    const solid = [...state.attackTiles].filter((k) => !state.moveTiles.has(k));
    const rim = [...state.attackTiles].filter((k) => state.moveTiles.has(k));
    fillTiles(ctx, solid, COLORS.attackRed, 'rgba(255,120,120,0.85)');
    for (const k of rim) {
      const [x, y] = unkey(k);
      ctx.strokeStyle = 'rgba(255,90,90,0.95)';
      ctx.lineWidth = 3;
      ctx.strokeRect(BOARD_X + x * TILE + 3.5, BOARD_Y + y * TILE + 3.5, TILE - 7, TILE - 7);
    }
  }
  if (state.healTiles.size) {
    fillTiles(ctx, [...state.healTiles], COLORS.healGreen, 'rgba(140,255,170,0.8)');
  }
  // path preview to the hovered movement tile
  if (state.hover && state.moveTiles.has(`${state.hover.x},${state.hover.y}`)) {
    const { path } = state.moveTiles.get(`${state.hover.x},${state.hover.y}`);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([2, 7]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    path.forEach(([x, y], i) => {
      const [cx, cy] = tileCenter(x, y);
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    const [hx, hy] = tileCenter(state.hover.x, state.hover.y);
    ellipse(ctx, hx, hy, 7, 7, '#ffffff');
  }
  const selected = unitById(state, state.selectedId);
  if (selected && !selected.dead) {
    const pulse = 0.75 + 0.25 * Math.sin(state.time * 4);
    ctx.save();
    ctx.globalAlpha = pulse;
    brackets(ctx, selected.x, selected.y, COLORS.gold, 2, 16);
    ctx.restore();
  }
  if (state.forecast) {
    const defender = unitById(state, state.forecast.defenderId);
    if (defender) brackets(ctx, defender.x, defender.y, '#ff5252', 5, 12);
  }
  if (state.phase === 'player' && !state.busy) {
    brackets(ctx, state.cursor.x, state.cursor.y, 'rgba(255,255,255,0.75)', 6, 10);
  }
}

// ---------------------------------------------------------------- effects

function drawEffects(ctx, state) {
  for (const p of state.projectiles) {
    const x = BOARD_X + p.x * TILE;
    const y = BOARD_Y + p.y * TILE;
    if (p.kind === 'arrow') {
      ctx.strokeStyle = '#e8dcc0';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x - p.vx * 14, y - p.vy * 14);
      ctx.lineTo(x, y);
      ctx.stroke();
    } else if (p.kind === 'fire') {
      ctx.shadowColor = '#ff6a00';
      ctx.shadowBlur = 16;
      ellipse(ctx, x, y, 8, 8, '#ffab40');
      ellipse(ctx, x, y, 4.5, 4.5, '#ffe082');
      ctx.shadowBlur = 0;
    } else if (p.kind === 'heal') {
      ctx.shadowColor = '#57cc78';
      ctx.shadowBlur = 14;
      ellipse(ctx, x, y, 7, 7, '#a5d6a7');
      ctx.shadowBlur = 0;
    }
  }
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ellipse(ctx, BOARD_X + p.x * TILE, BOARD_Y + p.y * TILE, p.r, p.r, p.color);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const [cx, cy] = tileCenter(f.x, f.y);
    const rise = (f.t / f.life) * 44;
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, f.t / f.life - 0.55) / 0.45);
    ctx.font = `bold ${f.big ? 27 : 21}px Georgia, serif`;
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(16,10,6,0.9)';
    ctx.strokeText(f.text, cx, cy - 30 - rise);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, cx, cy - 30 - rise);
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const t = state.banner.t;
  if (t > 2.3) return;
  const a = t < 0.25 ? t / 0.25 : t > 1.8 ? Math.max(0, (2.3 - t) / 0.5) : 1;
  const cx = BOARD_X + (COLS * TILE) / 2;
  const cy = BOARD_Y + 66;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(18,12,8,0.78)';
  roundRect(ctx, cx - 300, cy - 46, 600, state.banner.sub ? 92 : 70, 14);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  ctx.font = 'bold 36px Georgia, serif';
  ctx.fillText(state.banner.text, cx, cy + (state.banner.sub ? 2 : 14));
  if (state.banner.sub) {
    ctx.fillStyle = COLORS.dim;
    ctx.font = '17px Georgia, serif';
    ctx.fillText(state.banner.sub, cx, cy + 34);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- scene

export function drawScene(ctx, state) {
  ctx.fillStyle = '#17110b';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // warm vignette backdrop
  const grad = ctx.createRadialGradient(430, 400, 200, 430, 400, 900);
  grad.addColorStop(0, 'rgba(120,80,40,0.20)');
  grad.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  if (state.shake > 0) {
    const m = state.shake * 14;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }
  if (state.map) {
    // board frame
    ctx.fillStyle = '#2b1f13';
    roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 12);
    ctx.fill();
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) drawTile(ctx, state, x, y);
    }
    drawOverlays(ctx, state);
    const sorted = [...state.units].sort((a, b) => a.py - b.py);
    for (const unit of sorted) drawUnit(ctx, state, unit);
    drawEffects(ctx, state);
    drawBanner(ctx, state);
  }
  ctx.restore();
  drawHud(ctx, state);
}

export { roundRect };
