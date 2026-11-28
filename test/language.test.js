import test from 'node:test';
import assert from 'node:assert/strict';
import { alienLine, fluency, noiseFor, wordShare, FLUENT_AT } from '../public/language.js';
import { guardSpeech, NOISES } from '../public/rules.js';

// tiny seeded random, so the tests are repeatable
const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const vocab = n => ['cup', 'ball', 'book', 'friend', 'blue', 'red', 'star', 'fence', 'tree', 'moon'].slice(0, n);

test('unknown concepts become alien noises, known ones become words', () => {
  const line = alienLine(['cup', 'ship'], ['cup'], { rng: seeded() });
  assert.ok(line.includes('cup'));
  assert.ok(!line.includes('ship'));
  assert.ok(line.includes(noiseFor('ship')));
});

test('an unknown concept always maps to the same noise', () => {
  assert.equal(noiseFor('ship'), noiseFor('ship'));
  assert.ok(NOISES.includes(noiseFor('anything')));
});

test('every line passes the vocabulary guard, at every vocabulary size and mood', () => {
  for (let n = 0; n <= 10; n++) for (const mood of ['idle', 'happy', 'confused', 'sad']) for (let s = 1; s < 20; s++) {
    const words = vocab(n);
    const line = alienLine(['cup', 'ship', 'friend'], words, { mood, rng: seeded(s) });
    assert.ok(guardSpeech(line, words).ok, `${n} words, ${mood}: "${line}"`);
  }
});

test('ZIBO knowing nothing speaks only noises', () => {
  for (let s = 1; s < 20; s++) assert.equal(wordShare(alienLine(['cup'], [], { rng: seeded(s) }), []), 0);
});

test('speech becomes more word-like as the vocabulary grows', () => {
  const avgShare = n => {
    let sum = 0;
    for (let s = 1; s <= 200; s++) sum += wordShare(alienLine(['cup'], vocab(n), { rng: seeded(s) }), vocab(n));
    return sum / 200;
  };
  const small = avgShare(1), mid = avgShare(4), big = avgShare(FLUENT_AT);
  assert.ok(small < mid && mid < big, `${small} < ${mid} < ${big}`);
  assert.equal(big, 1); // fluent: no filler noises at all
});

test('fluency rises with vocabulary and caps at 1', () => {
  assert.equal(fluency([]), 0);
  assert.equal(fluency(vocab(FLUENT_AT / 2)), 0.5);
  assert.equal(fluency(vocab(10)), 1);
});

test('mood sets the ending, lines stay short, and an empty concept list still says something', () => {
  assert.ok(alienLine(['cup'], ['cup'], { mood: 'confused', rng: seeded() }).endsWith('?'));
  assert.ok(alienLine(['cup'], ['cup'], { mood: 'sad', rng: seeded() }).endsWith('…'));
  assert.ok(alienLine(['a', 'b', 'c', 'd'], [], { rng: seeded() }).split(' ').length <= 6);
  assert.ok(alienLine([], vocab(10), { rng: seeded() }).length > 1);
});
