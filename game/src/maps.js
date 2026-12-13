// The three campaign maps of the Ashen Vale.
// Terrain letters are defined in config.js (TERRAIN).
// heroes/enemies list [class, x, y] deployments on the 12x9 grid.

export const MAPS = [
  {
    id: 'ford',
    name: 'I. The Ashen Ford',
    objective: 'Rout the ember cult — defeat every enemy.',
    goal: 'rout',
    intro: 'The cult holds the only bridge over the Blackwater. '
      + 'Take the ford, and mind the thornwood: cover cuts both ways.',
    rows: [
      '..f...w..f..',
      '.f..h.w.h...',
      '...f..w..r..',
      '.h....w.f...',
      '.pp.ppbpppp.',
      '...f..w...f.',
      '..r...w.h...',
      '.f..e.w..f..',
      '....f.w.....',
    ],
    heroes: [
      ['blade', 4, 4], ['ranger', 2, 3], ['pyro', 2, 5],
      ['cleric', 1, 4], ['rider', 3, 6],
    ],
    enemies: [
      ['hound', 8, 3], ['hound', 8, 5], ['cultist', 9, 4],
      ['brute', 10, 4], ['cultist', 10, 2], ['acolyte', 11, 6],
    ],
    reinforcements: null,
  },
  {
    id: 'thornwood',
    name: 'II. Thornwood Crossing',
    objective: 'Rout the ambush — and whatever answers its horn.',
    goal: 'rout',
    intro: 'Hounds den in the thornwood and the vents breathe fire. '
      + 'Forest blunts arrows; highland sharpens them. A horn sounds on round 4.',
    rows: [
      '.ff..h..ff..',
      'ff..f...f.h.',
      '.f..rr..e.f.',
      '..h.r..f....',
      '.p.pppppp.e.',
      '....f..h.ff.',
      '.e..f.rr..f.',
      '..f....f..h.',
      '.h..ff...ff.',
    ],
    heroes: [
      ['blade', 1, 4], ['rider', 2, 3], ['ranger', 1, 2],
      ['pyro', 1, 6], ['cleric', 0, 4],
    ],
    enemies: [
      ['hound', 7, 2], ['hound', 8, 6], ['cultist', 9, 3],
      ['cultist', 9, 5], ['brute', 10, 4], ['acolyte', 11, 4],
      ['hound', 10, 7],
    ],
    reinforcements: {
      round: 4,
      units: [['hound', 11, 1], ['hound', 11, 7]],
      note: 'A horn in the thornwood — more hounds!',
    },
  },
  {
    id: 'keep',
    name: 'III. The Ember Keep Gate',
    objective: 'Defeat the Ember Warden. The gate falls with him.',
    goal: 'boss',
    intro: 'One gate, one brute in it, and the Warden behind. '
      + 'You need not kill them all — only the man with the brand.',
    rows: [
      '..f...h.#.r.',
      '.h..f...#...',
      '...rr.e.#.f.',
      '.f...h..#...',
      '.pppppppppp.',
      '..f..e..#...',
      '.r...f..#.h.',
      '..h..f..#...',
      '....f...#.e.',
    ],
    heroes: [
      ['blade', 3, 4], ['rider', 2, 6], ['ranger', 2, 2],
      ['pyro', 2, 5], ['cleric', 1, 4],
    ],
    enemies: [
      ['hound', 6, 3], ['hound', 6, 5], ['brute', 8, 4],
      ['cultist', 10, 2], ['acolyte', 11, 3], ['hound', 9, 6],
      ['warden', 10, 4],
    ],
    reinforcements: null,
  },
];
