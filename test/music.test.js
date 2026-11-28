import test from 'node:test';
import assert from 'node:assert/strict';
import { planBars, layersFor, BAR, LOOP_BARS, CHORDS, STING, volumeGain, DEFAULT_VOLUME, midiHz } from '../public/music.js';

test('more layers join as the vocabulary grows', () => {
  const count = n => Object.values(layersFor(n)).filter(Boolean).length;
  assert.deepEqual([0, 1, 3, 6, 10].map(count), [1, 2, 3, 4, 5]);
  assert.ok(layersFor(0).drone && !layersFor(0).pad);
});

test('the loop repeats exactly every 8 bars (seamless: no restart, the next bar just follows)', () => {
  const a = planBars(0, LOOP_BARS), b = planBars(LOOP_BARS, 2 * LOOP_BARS);
  assert.equal(a.length, b.length);
  b.forEach((n, i) => {
    assert.equal(n.freq, a[i].freq);
    assert.ok(Math.abs(n.t - a[i].t - LOOP_BARS * BAR) < 1e-9);
  });
});

test('the pad never leaves a silent gap, including across the loop point', () => {
  const pads = planBars(0, 3 * LOOP_BARS).filter(n => n.layer === 'pad');
  for (let t = 0.1; t < 2 * LOOP_BARS * BAR; t += 0.05) {
    assert.ok(pads.some(n => n.t <= t && t < n.t + n.dur), `pad gap at ${t.toFixed(2)}s`);
  }
});

test('arpeggio notes come from the chord being played', () => {
  for (let bar = 0; bar < LOOP_BARS; bar++) {
    const chord = CHORDS[Math.floor(bar / 2)].map(n => midiHz(n + 12));
    for (const n of planBars(bar, bar + 1).filter(n => n.layer === 'arp')) assert.ok(chord.some(f => Math.abs(f - n.freq) < 1e-6));
  }
});

test('inactive layers get no notes', () => {
  const notes = planBars(0, LOOP_BARS, layersFor(1));
  assert.ok(notes.length && notes.every(n => n.layer === 'pad'));
});

test('the repair sting rises and is brighter (higher) than the loop', () => {
  for (let i = 1; i < STING.length; i++) assert.ok(STING[i].freq > STING[i - 1].freq && STING[i].t > STING[i - 1].t);
  const loop = planBars(0, LOOP_BARS).filter(n => n.layer !== 'sparkle'), arp = loop.filter(n => n.layer === 'arp');
  const mean = a => a.reduce((s, n) => s + n.freq, 0) / a.length;
  assert.ok(STING.at(-1).freq > Math.max(...loop.map(n => n.freq)), 'sting tops the loop');
  assert.ok(mean(STING) > mean(arp), 'sting sits above the arpeggio on average');
});

test('the default volume is low, and 0 is silent', () => {
  assert.ok(volumeGain(DEFAULT_VOLUME) < 0.08);
  assert.equal(volumeGain(0), 0);
  assert.ok(volumeGain(1) <= 0.32);
});
