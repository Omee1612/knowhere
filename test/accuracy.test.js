import test from 'node:test';
import assert from 'node:assert/strict';

// accuracy.js reads localStorage at import time; give Node a tiny in-memory one.
const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); } };
const { evaluate, record, testset, addTest, removeTest, clearTests, testCount } = await import('../public/accuracy.js');

// the game's rule: sure when >= 0.8 and 0.04 ahead of the runner-up
const isSure = r => r[0].score >= 0.8 && (!r[1] || r[0].score - r[1].score >= 0.04);
const lex = { cup: [{ emb: [1, 0, 0] }], ball: [{ emb: [0, 1, 0] }] };

test('evaluate counts sure, correct guesses as right', () => {
  const r = evaluate({ cup: [{ emb: [0.95, 0.05, 0] }], ball: [{ emb: [0.05, 1, 0] }] }, lex, isSure);
  assert.equal(r.correct, 2); assert.equal(r.total, 2); assert.equal(r.accuracy, 1);
});

test('evaluate counts wrong words and "???" as wrong', () => {
  const r = evaluate({ cup: [{ emb: [0, 1, 0] }, { emb: [1, 1, 0] }] }, lex, isSure); // looks like a ball; halfway between
  assert.deepEqual(r.results.map(x => x.guess), ['ball', '???']);
  assert.equal(r.accuracy, 0);
  assert.deepEqual(r.perWord.cup, { correct: 0, total: 2 });
});

test('a test word ZIBO was never taught is always wrong', () => {
  const r = evaluate({ book: [{ emb: [0, 0, 1] }] }, lex, isSure);
  assert.equal(r.correct, 0);
});

test('evaluate with no tests or an empty lexicon does not crash', () => {
  assert.equal(evaluate({}, lex, isSure).accuracy, null);
  assert.equal(evaluate({ cup: [{ emb: [1, 0, 0] }] }, {}, isSure).results[0].guess, '???');
});

test('record adds one dot per taught count, updating it when only the test set changed', () => {
  clearTests();
  record(0, { correct: 0, total: 3 }); // nothing taught yet: no dot
  record(3, { correct: 1, total: 2 });
  record(3, { correct: 1, total: 3 }); // a test picture was added: same dot, new numbers
  record(4, { correct: 0, total: 0 }); // empty test set: no dot
  record(4, { correct: 2, total: 3 });
  assert.deepEqual(testset.history, [{ taught: 3, correct: 1, total: 3 }, { taught: 4, correct: 2, total: 3 }]);
});

test('test pictures are stored apart from the lexicon and saved', () => {
  clearTests();
  addTest('cup', [1, 0, 0], 'thumb');
  addTest('cup', [0.9, 0, 0], 'thumb');
  assert.equal(testCount(), 2);
  removeTest('cup', 0);
  assert.equal(testCount(), 1);
  assert.equal(JSON.parse(mem['alien-testset-v1']).tests.cup.length, 1);
  removeTest('cup', 0);
  assert.deepEqual(testset.tests, {});
});
