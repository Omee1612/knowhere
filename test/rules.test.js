import test from 'node:test';
import assert from 'node:assert/strict';
import { guardSpeech, checkCommand, parseLocally, meetsGoal, objectiveMet } from '../public/rules.js';
import { nearest, rank } from '../public/memory.js';
import { SCENE_VOCAB, CHAPTERS, PARTS, FIXED, HALF, shipBefore, repairsIn } from '../public/story.js';

test('guard keeps taught words and alien noises', () => {
  assert.deepEqual(guardSpeech('Cup! zrrk... CUP?', ['cup']), { ok: true, text: 'cup zrrk cup!' });
});

test('guard replaces untaught words with alien noises', () => {
  assert.deepEqual(guardSpeech('I love the cup', ['cup']), { ok: false, text: 'zrrk zrrk zrrk cup!' });
});

test('guard handles an empty model reply', () => {
  assert.deepEqual(guardSpeech('', ['cup']), { ok: false, text: 'zrrk!' });
});

test('command with an untaught colour is rejected and names the word', () => {
  assert.deepEqual(checkCommand({ action: 'take', object: 'cup', color: 'blue' }, ['cup']),
    { ok: false, problem: 'unknown', unknown: ['blue'] });
});

test('command needs a known action and an object', () => {
  assert.equal(checkCommand({ action: 'eat', object: 'cup' }, ['cup']).problem, 'action');
  assert.equal(checkCommand({ action: 'take', object: null }, ['cup']).problem, 'object');
  assert.equal(checkCommand(null, ['cup']).problem, 'action');
});

test('valid command passes', () => {
  assert.deepEqual(checkCommand({ action: 'take', object: 'cup', color: 'blue' }, ['cup', 'blue']),
    { ok: true, command: { action: 'take', object: 'cup', color: 'blue' } });
});

test('offline parser finds action, colour and object', () => {
  assert.deepEqual(parseLocally('please TAKE the blue cup!', SCENE_VOCAB), { action: 'take', object: 'cup', color: 'blue' });
  assert.deepEqual(parseLocally('dance', SCENE_VOCAB), { action: null, object: null, color: null });
});

test('goal checks action, object and optional colour', () => {
  const goal = { action: 'take', object: 'cup', color: 'blue' };
  assert.ok(meetsGoal(goal, 'take', { name: 'cup', color: 'blue' }));
  assert.ok(!meetsGoal(goal, 'take', { name: 'cup', color: 'red' }));
  assert.ok(!meetsGoal(goal, 'push', { name: 'cup', color: 'blue' }));
  assert.ok(meetsGoal({ action: 'take', object: 'cup' }, 'take', { name: 'cup', color: 'red' }));
});

test('nearest picks the most similar taught example', () => {
  const lex = { cup: [{ emb: [1, 0, 0] }, { emb: [0.7, 0.7, 0] }], ball: [{ emb: [0, 1, 0] }] };
  const m = nearest([0.95, 0.1, 0], lex);
  assert.equal(m.word, 'cup');
  assert.ok(m.score > 0.99);
  assert.equal(nearest([1, 0, 0], {}).word, null);
});

test('rank scores every word by its closest example, best first', () => {
  const lex = { cup: [{ emb: [1, 0, 0] }], ball: [{ emb: [0, 1, 0] }, { emb: [0.6, 0.8, 0] }] };
  const r = rank([0.8, 0.6, 0], lex);
  assert.deepEqual(r.map(x => x.word), ['ball', 'cup']);
  assert.ok(r[0].score > 0.95 && r[1].score < r[0].score);
});

test('teach objectives count examples already in the vocabulary', () => {
  const obj = { type: 'teach', word: 'cup', count: 2 };
  assert.ok(!objectiveMet(obj, null, { cup: [{}] }));
  assert.ok(objectiveMet(obj, null, { cup: [{}, {}] }));
});

test('recognise objectives need a sure match of the right word', () => {
  const obj = { type: 'recognize', word: 'cup' };
  assert.ok(objectiveMet(obj, { type: 'recognize', word: 'cup', sure: true }, {}));
  assert.ok(!objectiveMet(obj, { type: 'recognize', word: 'cup', sure: false }, {}));
  assert.ok(!objectiveMet(obj, { type: 'recognize', word: 'ball', sure: true }, {}));
});

test('command objectives check the item the alien acted on', () => {
  const obj = { type: 'command', action: 'take', object: 'cup', color: 'blue' };
  assert.ok(objectiveMet(obj, { type: 'command', action: 'take', item: { name: 'cup', color: 'blue' } }, {}));
  assert.ok(!objectiveMet(obj, { type: 'command', action: 'take', item: { name: 'cup', color: 'red' } }, {}));
});

test('every story chapter is winnable with its own scene items', () => {
  const taughtBy = n => CHAPTERS.slice(0, n).flatMap(c => c.objectives.filter(o => o.type === 'teach').map(o => o.word));
  for (const [i, ch] of CHAPTERS.entries()) {
    for (const o of ch.objectives.filter(o => o.type === 'command')) {
      assert.ok(ch.items.some(it => meetsGoal(o, o.action, it)), `chapter ${ch.number} has no item for "${o.label}"`);
    }
    // cutscenes must find their item in the yard
    for (const step of ch.intro.filter(s => s.act && s.act !== 'inspect')) {
      assert.ok(ch.items.some(it => it.name === step.object && (!step.color || it.color === step.color)), `chapter ${ch.number} cutscene needs a ${step.object}`);
    }
    // recognise objectives only ask for words taught by then
    for (const o of ch.objectives.filter(o => o.type === 'recognize')) assert.ok(taughtBy(i + 1).includes(o.word), `chapter ${ch.number} tests untaught "${o.word}"`);
    // ZIBO's scripted lines only use noises or words already taught (intro: earlier chapters; success: this one too)
    for (const line of ch.intro.filter(l => l.who === 'zib')) assert.ok(guardSpeech(line.text, taughtBy(i)).ok, `chapter ${ch.number} intro: "${line.text}"`);
    for (const line of ch.success.filter(l => l.who === 'zib')) assert.ok(guardSpeech(line.text, taughtBy(i + 1)).ok, `chapter ${ch.number}: "${line.text}"`);
  }
});

test('every chapter repairs part of the ship, and the ship is whole at the end', () => {
  for (let i = 0; i < CHAPTERS.length; i++) {
    const before = shipBefore(i), after = shipBefore(i + 1);
    assert.ok(PARTS.some(p => after[p.id] > before[p.id]), `chapter ${i + 1} repairs nothing`);
  }
  assert.ok(PARTS.every(p => shipBefore(CHAPTERS.length)[p.id] === FIXED));
  assert.ok(PARTS.every(p => shipBefore(0)[p.id] === 0));
});

test('"test" objectives accept any recognition attempt', () => {
  assert.ok(objectiveMet({ type: 'test' }, { type: 'recognize', word: 'cup', sure: false }, {}));
  assert.ok(!objectiveMet({ type: 'test' }, { type: 'command' }, {}));
});

test('every chapter repairs at least one visible ship part, ending with the whole ship', () => {
  const seen = new Set();
  for (let i = 0; i < CHAPTERS.length; i++) {
    const done = repairsIn(i);
    assert.ok(done.length, `chapter ${i + 1} repairs nothing visible`);
    for (const p of done) { assert.ok(p.piece, `${p.id} has no visible piece`); assert.ok([HALF, FIXED].includes(p.level)); if (p.level === FIXED) seen.add(p.id); }
  }
  assert.deepEqual([...seen].sort(), PARTS.map(p => p.id).sort());
  assert.deepEqual(repairsIn(1).map(p => [p.id, p.level]), [['scanner', HALF]]); // chapter 2: dish online, not calibrated
});
