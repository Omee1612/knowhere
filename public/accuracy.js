// Accuracy meter: pictures the player sets aside as "test" examples. They are NEVER taught to ZIBO
// (otherwise every test would just match itself), and are re-checked after every change to what ZIBO knows.
import { rank } from './memory.js';

const STORE = 'alien-testset-v1';
const MAX_HISTORY = 60;

const blank = () => ({ tests: {}, history: [] }); // tests: { word: [{ emb, thumb }] }; history: [{ taught, correct, total }]
export const testset = load();

function load() {
  try { const s = JSON.parse(localStorage.getItem(STORE)); return s ? { ...blank(), ...s } : blank(); } catch { return blank(); }
}
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(testset)); } catch (e) { console.warn('Could not save the test set', e); }
}

export function addTest(word, emb, thumb) { (testset.tests[word] ??= []).push({ emb, thumb }); save(); }
export function removeTest(word, i) { testset.tests[word]?.splice(i, 1); if (!testset.tests[word]?.length) delete testset.tests[word]; save(); }
export function clearTests() { testset.tests = {}; testset.history = []; save(); }
export const testCount = (tests = testset.tests) => Object.values(tests).reduce((s, l) => s + l.length, 0);

// Score every test picture against the lexicon with the game's own "sure" rule: an unsure "???" counts as wrong.
// Pure: tests and lexicon are passed in, so test/accuracy.test.js can run it in Node.
export function evaluate(tests, lex, isSure) {
  const perWord = {}, results = [];
  for (const [word, list] of Object.entries(tests)) {
    perWord[word] = { correct: 0, total: 0 };
    list.forEach((ex, index) => {
      const ranks = rank(ex.emb, lex);
      const sure = ranks.length > 0 && isSure(ranks);
      const guess = sure ? ranks[0].word : '???';
      const ok = guess === word;
      perWord[word].total++;
      if (ok) perWord[word].correct++;
      results.push({ word, index, guess, ok, score: ranks[0]?.score ?? 0 });
    });
  }
  const correct = results.filter(r => r.ok).length;
  return { correct, total: results.length, accuracy: results.length ? correct / results.length : null, perWord, results };
}

// One point on the live chart: how many examples ZIBO had been taught, and how it did on the test set then.
// One dot per number of taught examples: if ZIBO hasn't been taught anything new (e.g. the player only added a
// test picture), the latest dot is updated instead of adding another. Nothing taught yet = nothing to chart.
export function record(taught, { correct, total }) {
  if (!total || !taught) return;
  const last = testset.history.at(-1);
  if (last && last.taught === taught) { Object.assign(last, { correct, total }); save(); return; }
  testset.history.push({ taught, correct, total });
  if (testset.history.length > MAX_HISTORY) testset.history.splice(0, testset.history.length - MAX_HISTORY);
  save();
}
