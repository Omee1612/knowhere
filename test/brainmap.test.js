import test from 'node:test';
import assert from 'node:assert/strict';
import { pca2, nearestExamples, layout } from '../public/brainmap.js';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('pca2 finds the direction of greatest spread first', () => {
  // points spread a lot along x, a little along y, not at all along z
  const pts = [[-3, 0.5, 0], [-1, -0.5, 0], [1, -0.5, 0], [3, 0.5, 0]];
  const { components: [c1, c2] } = pca2(pts);
  close(Math.abs(c1[0]), 1);
  close(Math.abs(c2[1]), 1);
  close(c1[0] * c2[0] + c1[1] * c2[1] + c1[2] * c2[2], 0); // orthogonal
});

test('pca2 projections are centred and keep the spread', () => {
  const pts = [[-3, 0.5, 0], [-1, -0.5, 0], [1, -0.5, 0], [3, 0.5, 0]];
  const { project } = pca2(pts);
  const xy = pts.map(project);
  close(xy.reduce((s, p) => s + p[0], 0), 0);
  assert.deepEqual(xy.map(p => Math.round(Math.abs(p[0]))), [3, 1, 1, 3]);
});

test('pca2 survives one point and identical points', () => {
  assert.deepEqual(pca2([[1, 2, 3]]).project([1, 2, 3]), [0, 0]);
  assert.deepEqual(pca2([[1, 1], [1, 1]]).project([1, 1]), [0, 0]);
});

test('pca2 is deterministic (no sign flips between runs)', () => {
  const pts = [[1, 0, 2], [0, 1, 1], [2, 2, 0], [1, 3, 1]];
  assert.deepEqual(pca2(pts).project([1, 1, 1]), pca2(pts).project([1, 1, 1]));
});

test('nearestExamples returns the 3 closest taught examples across words', () => {
  const lex = { cup: [{ emb: [1, 0] }, { emb: [0.9, 0.1] }], ball: [{ emb: [0, 1] }, { emb: [0.6, 0.8] }] };
  const near = nearestExamples([1, 0.05], lex);
  assert.deepEqual(near.map(n => `${n.word}${n.index}`), ['cup0', 'cup1', 'ball1']);
  assert.ok(near[0].score > near[1].score && near[1].score > near[2].score);
  assert.equal(nearestExamples([1, 0], {}).length, 0);
});

test('layout places every example and the tested picture on one map', () => {
  const lex = { cup: [{ emb: [1, 0, 0] }, { emb: [0.9, 0.1, 0] }], ball: [{ emb: [0, 1, 0] }] };
  const { points, test: t } = layout(lex, [1, 0, 0]);
  assert.equal(points.length, 3);
  close(t[0], points[0].x); close(t[1], points[0].y); // same picture lands on the same spot
  assert.deepEqual(layout({}, [1, 0, 0]), { points: [], test: null });
});
