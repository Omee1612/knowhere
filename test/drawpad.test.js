import test from 'node:test';
import assert from 'node:assert/strict';
import { toUnit, createStrokes, pathFor, render, LINE } from '../public/drawpad.js';

test('pointer position maps to the pad whatever its displayed size, border or offset', () => {
  // 280px canvas shown at 559px, 40px from the left edge of the page, scrolled 1px up
  assert.deepEqual(toUnit(40 + 559 / 2, -1 + 559 / 4, { left: 40, top: -1, width: 559, height: 559 }), [0.5, 0.25]);
  // with a 3px border: the drawable area starts 3px in and is 6px smaller
  assert.deepEqual(toUnit(13, 13, { left: 10, top: 10, width: 206, height: 206 }, { left: 3, top: 3 }, { w: 200, h: 200 }), [0, 0]);
  assert.deepEqual(toUnit(213, 113, { left: 10, top: 10, width: 206, height: 206 }, { left: 3, top: 3 }, { w: 200, h: 200 }), [1, 0.5]);
});

test('strokes can be undone one by one, and a clear can be undone too', () => {
  const s = createStrokes();
  assert.ok(s.isBlank() && !s.canUndo());
  s.begin('#111', [0.1, 0.1]); s.add([0.2, 0.2]); s.end();
  s.begin('#111', [0.5, 0.5]); s.end();
  assert.equal(s.strokes.length, 2);
  s.undo();
  assert.equal(s.strokes.length, 1);
  s.clear();
  assert.ok(s.isBlank() && s.canUndo());
  s.undo(); // brings back what was cleared
  assert.equal(s.strokes.length, 1);
  s.undo();
  assert.ok(s.isBlank() && !s.canUndo());
  assert.equal(s.undo(), false);
});

test('a new stroke after Clear forgets the cleared drawing (no surprise restore)', () => {
  const s = createStrokes();
  s.begin('#111', [0.1, 0.1]); s.end();
  s.clear();
  s.begin('#111', [0.3, 0.3]); s.end();
  s.undo();
  assert.ok(s.isBlank() && !s.canUndo());
});

test('a tap is a dot; longer strokes are smooth curves through midpoints', () => {
  assert.deepEqual(pathFor([[0.5, 0.5]]), [['dot', 0.5, 0.5]]);
  const cmds = pathFor([[0, 0], [0.2, 0.4], [0.4, 0.4], [0.6, 0]]);
  assert.deepEqual(cmds.map(c => c[0]), ['move', 'curve', 'curve', 'line']);
  assert.deepEqual(cmds[1], ['curve', 0.2, 0.4, 0.30000000000000004, 0.4]);
});

test('render paints a solid white background before any stroke, and dots as filled circles', () => {
  const calls = [];
  const ctx = new Proxy({}, { get: (_, k) => (k in ctx2 ? ctx2[k] : (...a) => calls.push([k, ...a])), set: (_, k, v) => { calls.push(['set', k, v]); return true; } });
  const ctx2 = {};
  render(ctx, 300, 300, [{ color: '#111111', width: LINE, points: [[0.5, 0.5]] }]);
  const firstFill = calls.findIndex(c => c[0] === 'fillRect');
  assert.deepEqual(calls[firstFill], ['fillRect', 0, 0, 300, 300]);
  assert.deepEqual(calls.filter(c => c[0] === 'set' && c[1] === 'fillStyle')[0], ['set', 'fillStyle', '#ffffff']);
  assert.ok(calls.some(c => c[0] === 'arc') && calls.some(c => c[0] === 'fill'));
  assert.ok(LINE * 280 >= 11, 'strokes stay at least as thick as before');
});
