import test from 'node:test';
import assert from 'node:assert/strict';
import { planVoice, letterPitch, speakLine, guardedPlan } from '../public/alienvoice.js';
import { NOISES } from '../public/rules.js';

test('the same word always gets the same notes', () => {
  assert.deepEqual(planVoice('cup!'), planVoice('cup!'));
  assert.notDeepEqual(planVoice('cup!').notes.map(n => n.freq), planVoice('ball!').notes.map(n => n.freq));
});

test('letters map to fixed pitches, one note per letter', () => {
  const { notes } = planVoice('cup');
  assert.equal(notes.length, 3);
  assert.deepEqual(notes.map(n => n.freq), ['c', 'u', 'p'].map(letterPitch));
  assert.equal(letterPitch('a'), letterPitch('a'));
});

test('taught words are tones with a glide; alien noises are glitchy noise bursts', () => {
  const { notes } = planVoice('cup zrrk');
  const cup = notes.filter(n => n.word === 'cup'), zrrk = notes.filter(n => n.word === 'zrrk');
  assert.ok(cup.every(n => n.kind === 'tone' && n.to !== n.freq));
  assert.ok(zrrk.length === 4 && zrrk.every(n => n.kind === 'noise' && n.steps.length === 3));
  assert.ok(new Set(zrrk.flatMap(n => n.steps)).size > 3, 'the glitch steps jump around');
});

test('vowels are held longer than consonants', () => {
  const [c, u] = planVoice('cu').notes;
  assert.ok(u.dur > c.dur);
});

test('a question rises at the end, a sad line falls', () => {
  const q = planVoice('cup?').notes.at(-1), s = planVoice('cup…').notes.at(-1);
  assert.ok(q.to > q.freq && s.to < s.freq);
});

test('notes are in order and never overlap', () => {
  const { notes, total } = planVoice('meep friend ball blip?');
  for (let i = 1; i < notes.length; i++) assert.ok(notes[i].start >= notes[i - 1].start + notes[i - 1].dur);
  assert.ok(total >= notes.at(-1).start + notes.at(-1).dur);
});

test('empty or punctuation-only lines plan nothing', () => {
  assert.deepEqual(planVoice('!?'), { notes: [], total: 0 });
});

test('speakLine is silent without a running audio context (no crash in Node)', () => {
  assert.equal(speakLine('cup!', ['cup']), null);
  assert.equal(speakLine('cup!', ['cup'], { ctx: { state: 'suspended' } }), null);
});

test('the voice only plays what the guard allows: untaught words are voiced as "zrrk"', () => {
  const plan = guardedPlan('I love the cup', ['cup']);
  const voiced = [...new Set(plan.notes.map(n => n.word))];
  assert.deepEqual(voiced.sort(), ['cup', 'zrrk']);
  assert.ok(plan.notes.every(n => n.word === 'cup' || NOISES.includes(n.word)));
  assert.deepEqual(guardedPlan('cup blip?', ['cup']), planVoice('cup blip?')); // an allowed line is voiced as written
});
