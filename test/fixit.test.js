import test from 'node:test';
import assert from 'node:assert/strict';
import { diagnose, compare } from '../public/fixit.js';

const R = (...pairs) => pairs.map(([word, score]) => ({ word, score }));

test('an unsure answer is a failed test; prefill is the mission word, else the best guess', () => {
  assert.deepEqual(diagnose(R(['cup', 0.81], ['ball', 0.79]), false, 'book'), { failed: true, guess: null, word: 'book', reason: 'unsure' });
  assert.equal(diagnose(R(['cup', 0.81], ['ball', 0.79]), false).word, 'cup');
});

test('a sure answer is only a failure when the mission expected another word', () => {
  assert.equal(diagnose(R(['cup', 0.92]), true, 'book').reason, 'wrong'); // book never taught: chapter 3's confusion
  assert.equal(diagnose(R(['cup', 0.92], ['book', 0.86]), true, 'book').reason, 'wrong');
  assert.equal(diagnose(R(['book', 0.92]), true, 'book').failed, false);
  assert.equal(diagnose(R(['cup', 0.92]), true).failed, false); // free play: no right answer known
});

test('the mission word is ignored when it is implausible for the picture', () => {
  // chapter 1 wants "friend", but the player tested a ball: don't prefill "friend" for a ball
  assert.deepEqual(diagnose(R(['ball', 0.84], ['cup', 0.82], ['friend', 0.78]), false, 'friend'), { failed: true, guess: null, word: 'ball', reason: 'unsure' });
  assert.equal(diagnose(R(['ball', 0.93], ['cup', 0.8], ['friend', 0.78]), true, 'friend').failed, false);
});

test('diagnose copes with an empty ranking', () => {
  assert.deepEqual(diagnose([], false), { failed: true, guess: null, word: '', reason: 'unsure' });
});

test('compare reports fixed only when the re-run is sure and right', () => {
  const before = { sure: false, ranks: R(['ball', 0.84], ['cup', 0.82]) };
  assert.deepEqual(compare(before, { sure: true, ranks: R(['ball', 0.93], ['cup', 0.82]) }, 'ball'),
    { fixed: true, wasRight: false, newWord: false, beforePct: 84, afterPct: 93, delta: 9 });
  assert.equal(compare(before, { sure: false, ranks: R(['ball', 0.85], ['cup', 0.83]) }, 'ball').fixed, false);
  assert.equal(compare(before, { sure: true, ranks: R(['cup', 0.9], ['ball', 0.8]) }, 'ball').fixed, false);
});

test('compare handles a target word ZIBO had never been taught before', () => {
  const c = compare({ sure: true, ranks: R(['cup', 0.9]) }, { sure: true, ranks: R(['book', 0.95], ['cup', 0.9]) }, 'book');
  assert.deepEqual([c.newWord, c.afterPct, c.fixed], [true, 95, true]);
});
