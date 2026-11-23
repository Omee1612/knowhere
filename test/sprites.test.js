import test from 'node:test';
import assert from 'node:assert/strict';
import { PAL, ZIB_BODY, ZIB_FACES, ITEMS, QMARK, FLAME, ICONS, shipMap, SHIP_LIGHTS } from '../public/sprites.js';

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
  for (const [n, m] of Object.entries(ICONS)) rectangular(`icon ${n}`, m);
});

test('the generated ship is 44 x 20 and its lights sit on the hull', () => {
  const ship = shipMap();
  rectangular('ship', ship, 44, 20);
  knownColours('ship', ship);
  for (const l of SHIP_LIGHTS) assert.notEqual(ship[l.y][l.x], '.', `light at ${l.x},${l.y} is off the hull`);
});
