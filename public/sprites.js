// Original pixel art, defined as text maps: one character = one pixel. '.' is transparent.
// Shared by the Phaser stage and the title screen, and checked by test/sprites.test.js.

export const PAL = {
  0: '#0d0b1e', 1: '#1a1636', 2: '#2b2650', 3: '#433d72', 4: '#6b6b9c', 5: '#a3a7c2', 6: '#e8e6f0',
  7: '#1e3b3a', 8: '#2f6b4f', 9: '#4fa36a', a: '#8fd48a', b: '#d6f2a2',
  c: '#f2c46d', d: '#e07a4a', e: '#b8394f', f: '#4a7fd0', g: '#7fd6e0', h: '#f2e9c9', i: '#5a3b2a', j: '#8a5a3a', r: '#e07a7a',
};

// Item colours are swapped in for X (base), Y (shade) and Z (highlight).
export const ITEM_COLORS = {
  red: { X: '#c8454e', Y: '#7e2a3e', Z: '#ea7f7a' },
  blue: { X: '#4a7fd0', Y: '#2c4a8c', Z: '#8bb8f0' },
  green: { X: '#4fa36a', Y: '#2b6447', Z: '#93d48a' },
  yellow: { X: '#e6b54a', Y: '#a06a2c', Z: '#f6e08a' },
};

const ZIB_TOP = [
  '................',
  '.........00.....',
  '.........4......',
  '........4.......',
  '....00000000....',
  '...0aaaaaaaa0...',
  '..0abaaaaaaa90..',
  '..0a11111111a0..',
  '.0aa11111111a90.',
  '.0aa11111111a90.',
  '.0aa11111111a90.',
  '.0a9a111111a990.',
  '.09aaaaaaaaa990.',
  '.099aaaaaaa9990.',
  '..099999999990..',
  '..089999999980..',
  '...0888888880...',
  '....00000000....',
];

// ZIBO's body: 16 x 20. Only the feet change between frames.
export const ZIB_BODY = {
  stand: [...ZIB_TOP, '....0880.0880...', '....0000.0000...'],
  walkA: [...ZIB_TOP, '...0880...0880..', '...0000...0000..'],
  walkB: [...ZIB_TOP, '.....0880880....', '.....0000000....'],
};

// Eyes on the visor: 8 x 5, drawn at body pixel (4, 7). The antenna tip sits at body pixel (9, 1).
export const ZIB_FACE_AT = { x: 4, y: 7 }, ZIB_TIP_AT = { x: 9, y: 1 };
export const ZIB_FACES = {
  idle: ['........', '.g6..g6.', '.gg..gg.', '.gg..gg.', '........'],
  blink: ['........', '........', '........', '.gg..gg.', '........'],
  happy: ['........', '.gg..gg.', 'g..gg..g', '........', '........'],
  confused: ['........', '.g6.....', '.gg.ggg.', '.gg.....', '........'],
  sad: ['........', '..g..g..', '.gg..gg.', 'gg....gg', '........'],
  think: ['..g6..g6', '..gg..gg', '........', '........', '........'],
};
export const MOOD_TINT = { idle: 0x7fd6e0, think: 0xf2c46d, happy: 0x8fd48a, confused: 0xe07a7a, sad: 0x8a9ad6 };

export const ITEMS = {
  cup: [
    '0000000...',
    '0ZXXXY0...',
    '0ZXXXY000.',
    '0ZXXXY0.0.',
    '0ZXXXY0.0.',
    '0ZXXXY000.',
    '0XXXYY0...',
    '.00000....',
  ],
  ball: [
    '..00000..',
    '.0ZZXXX0.',
    '0ZZXXXXY0',
    '0ZXXXXXY0',
    '0XXXXXXY0',
    '0XXXXXYY0',
    '.0XXYYY0.',
    '..00000..',
  ],
  book: [
    '.0000000',
    '0YXXXXX0',
    '0YX666X0',
    '0YXXXXX0',
    '0YX66XX0',
    '0YXXXXX0',
    '0YXXXXX0',
    '0YXXXXX0',
    '06666660',
    '.0000000',
  ],
};

export const QMARK = ['.rrr.', 'r...r', '....r', '...r.', '..r..', '.....', '..r..'];
export const BANG = ['aa', 'aa', 'aa', 'aa', '..', 'aa']; // the "I learned it!" mark above ZIBO's antenna

export const FLAME = [
  ['..d66d..', '.dc66cd.', '..dccd..', '..dccd..', '...dd...', '...d....'],
  ['.dd66dd.', '..dccd..', '..dccd..', '...cd...', '...d....', '........'],
];

// The saucer is generated from two ellipses, then outlined, so it stays crisp at any size.
export function shipMap() {
  const w = 44, h = 20, grid = Array.from({ length: h }, () => Array(w).fill('.'));
  const inEllipse = (x, y, cx, cy, rx, ry) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (y <= 10 && inEllipse(x, y, 22, 11, 9.5, 8.5)) grid[y][x] = x < 18 && y > 4 && y < 8 ? '6' : x > 26 ? 'f' : 'g';
    if (inEllipse(x, y, 22, 13, 21.5, 5)) grid[y][x] = y < 11 ? '6' : y < 13 ? '5' : y < 15 ? '4' : '3';
  }
  for (const [x0, x1] of [[12, 8], [32, 36]]) for (let i = 0; i <= 3; i++) grid[16 + i][x0 + Math.round((x1 - x0) * i / 3)] = '3';
  const out = grid.map(r => [...r]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (grid[y][x] !== '.') continue;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => grid[y + dy]?.[x + dx] && grid[y + dy][x + dx] !== '.');
    if (near) out[y][x] = '0';
  }
  return out.map(r => r.join(''));
}
export const SHIP_LIGHTS = [8, 15, 22, 29, 36].map(x => ({ x, y: 13 })); // one per ship system, pixel positions on the ship map

// One visible part per ship system, so every repair changes the ship you can see (not just a light).
// at: [x, y] of the part's top-left pixel on the ship map's grid (it may stick out past the 44 x 20 hull).
// half: the "online but not calibrated" look; parts without one show 'fixed' when half-repaired.
export const SHIP_PARTS = {
  comms: { // antenna on top of the dome: bent and dark when broken, upright with a cyan beacon when fixed
    at: [20, -4],
    broken: ['.....', '.....', '5....', '.5...', '..5..', '..5..', '.444.'],
    fixed: ['..g..', '.g6g.', '..g..', '..5..', '..5..', '..5..', '.444.'],
  },
  scanner: { // dish on the left of the dome: a snapped stub, then a dish with an amber (uncalibrated) or cyan eye
    at: [8, 0],
    broken: ['.......', '.......', '.......', '.......', '....544', '.....44'],
    half: ['55.....', '5h5....', '.5h5...', '..5hc..', '...5544', '.....44'],
    fixed: ['55.....', '5h5....', '.5h5...', '..5hg..', '...5544', '.....44'],
  },
  fuel: { // tank on the right of the hull: cracked and empty, then blue with a full green gauge
    at: [32, 5],
    broken: ['.44444.', '45e4..4', '4544.54', '.44444.'],
    fixed: ['.55555.', '5fffaa5', '5fffaa5', '.55555.'],
  },
  engine: { // exhaust nozzle at the back: cracked and cold, then glowing
    at: [43, 11],
    broken: ['44..', '4.3.', '43..', '44..'],
    fixed: ['44c.', '4ddc', '4ddc', '44c.'],
  },
  nav: { // tail fin with a navigation light: snapped off, then whole with a green light
    at: [-3, 7],
    broken: ['....', '....', '....', '.4..', '..44', '...4'],
    fixed: ['a...', 'ff..', '.ff.', '.fff', '..ff', '...f'],
  },
};

// Paint maps onto a canvas. `swap` maps extra characters (like X/Y/Z) to colours.
export function paintInto(ctx, map, ox = 0, oy = 0, swap = {}) {
  map.forEach((row, y) => [...row].forEach((ch, x) => {
    const col = swap[ch] ?? PAL[ch];
    if (ch === '.' || !col) return;
    ctx.fillStyle = col;
    ctx.fillRect(ox + x, oy + y, 1, 1);
  }));
}

export function paint(map, swap) {
  const c = document.createElement('canvas');
  c.width = map[0].length;
  c.height = map.length;
  paintInto(c.getContext('2d'), map, 0, 0, swap);
  return c;
}

// ZIBO as one picture (for the title screen).
export function paintZib(ctx, ox, oy, { frame = 'stand', face = 'idle', tip = '#7fd6e0' } = {}) {
  paintInto(ctx, ZIB_BODY[frame], ox, oy);
  paintInto(ctx, ZIB_FACES[face], ox + ZIB_FACE_AT.x, oy + ZIB_FACE_AT.y);
  ctx.fillStyle = tip;
  ctx.fillRect(ox + ZIB_TIP_AT.x, oy + ZIB_TIP_AT.y, 2, 1);
}

// Single-colour pixel icons for the interface ('#' = filled).
export const ICONS = {
  menu: ['#######', '.......', '#######', '.......', '#######'],
  sound: ['...#...', '..##.#.', '####..#', '####..#', '####..#', '..##.#.', '...#...'],
  mute: ['...#....', '..##....', '####.#.#', '####..#.', '####.#.#', '..##....', '...#....'],
  close: ['#.....#', '.#...#.', '..#.#..', '...#...', '..#.#..', '.#...#.', '#.....#'],
  check: ['.......#', '......##', '#....##.', '##..##..', '.####...', '..##....'],
  eye: ['..###..', '.#...#.', '#..#..#', '#.###.#', '#..#..#', '.#...#.', '..###..'],
  chip: ['.#.#.#.', '#######', '#.....#', '#.###.#', '#.....#', '#######', '.#.#.#.'],
  chat: ['#######', '#.....#', '#.#.#.#', '#.....#', '#######', '.#.....', '#......'],
  note: ['...####', '...#..#', '...#..#', '...#..#', '.###.##', '####.##', '.##....'],
};

export const pixelSvg = rows =>
  `<svg viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true">${
    rows.flatMap((r, y) => [...r].map((c, x) => (c === '#' ? `<rect x="${x}" y="${y}" width="1.02" height="1.02"/>` : ''))).join('')}</svg>`;
