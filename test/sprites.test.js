import test from 'node:test';
import assert from 'node:assert/strict';
import { PAL, ZIB_BODY, ZIB_FACES, ITEMS, QMARK, BANG, FLAME, ICONS, shipMap, SHIP_LIGHTS, SHIP_PARTS } from '../public/sprites.js';
import { PARTS } from '../public/story.js';

const rectangular = (name, map, w, h) => {
  if (h) assert.equal(map.length, h, `${name}: expected ${h} rows`);
  const width = w ?? map[0].length;
  map.forEach((row, i) => assert.equal(row.length, width, `${name}: row ${i} is ${row.length} wide, expected ${width}`));
};
const knownColours = (name, map, extra = '') => {
  for (const ch of map.join('')) assert.ok(ch === '.' || ch in PAL || extra.includes(ch), `${name}: unknown pixel "${ch}"`);
};

test('Zib frames are 16 x 20 and faces 8 x 5', () => {
  for (const [n, m] of Object.entries(ZIB_BODY)) { rectangular(`body ${n}`, m, 16, 20); knownColours(n, m); }
  for (const [n, m] of Object.entries(ZIB_FACES)) { rectangular(`face ${n}`, m, 8, 5); knownColours(n, m); }
});

test('items, flame, question mark and icons are rectangular', () => {
  for (const [n, m] of Object.entries(ITEMS)) { rectangular(n, m); knownColours(n, m, 'XYZ'); }
  FLAME.forEach((m, i) => { rectangular(`flame ${i}`, m, 8, 6); knownColours('flame', m); });
  rectangular('qmark', QMARK);
  rectangular('bang', BANG); knownColours('bang', BANG);
  for (const [n, m] of Object.entries(ICONS)) rectangular(`icon ${n}`, m);
});

test('the generated ship is 44 x 20 and its lights sit on the hull', () => {
  const ship = shipMap();
  rectangular('ship', ship, 44, 20);
  knownColours('ship', ship);
  for (const l of SHIP_LIGHTS) assert.notEqual(ship[l.y][l.x], '.', `light at ${l.x},${l.y} is off the hull`);
});

test('every ship system has a visible part whose repaired look differs from its broken look', () => {
  const ship = shipMap();
  for (const p of PARTS) {
    const part = SHIP_PARTS[p.id];
    assert.ok(part, `no part for ${p.id}`);
    const looks = ['broken', 'fixed', ...(part.half ? ['half'] : [])];
    for (const look of looks) { rectangular(`${p.id} ${look}`, part[look]); knownColours(`${p.id} ${look}`, part[look]); }
    assert.equal(part.fixed.length, part.broken.length, `${p.id}: broken and fixed must be the same size`);
    assert.equal(part.fixed[0].length, part.broken[0].length, `${p.id}: broken and fixed must be the same size`);
    assert.notDeepEqual(part.fixed, part.broken, `${p.id}: repairing it would change nothing you can see`);
    if (part.half) assert.notDeepEqual(part.half, part.fixed, `${p.id}: half and fixed look the same`);
    // the part touches the hull: at least one of its pixels is on or right next to a ship pixel
    const [ax, ay] = part.at;
    const touches = part.fixed.some((row, y) => [...row].some((ch, x) => ch !== '.' &&
      [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (ship[ay + y + dy]?.[ax + x + dx] ?? '.') !== '.')));
    assert.ok(touches, `${p.id} floats in mid-air`);
  }
});
