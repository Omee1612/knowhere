// ZIBO's evolving language. Every reply is built from the *concepts* ZIBO wants to talk about:
// a concept it has been taught comes out as the word, an unknown concept comes out as an alien noise.
// The fewer words ZIBO knows, the more noisy filler it babbles around them; as its vocabulary grows,
// the filler fades and its speech becomes mostly real words. The vocabulary guard still has the final say.
import { NOISES } from './rules.js';

export const FLUENT_AT = 8; // vocabulary size at which ZIBO stops padding its speech with noises
const MAX_TOKENS = 6;

// 0 (only noises) .. 1 (fluent), from how many words ZIBO knows.
export const fluency = words => Math.min(1, words.length / FLUENT_AT);

// The same unknown concept always gets the same noise, like a word in ZIBO's own language.
export function noiseFor(concept) {
  let h = 0;
  for (const ch of String(concept)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return NOISES[h % NOISES.length];
}

// concepts: what ZIBO wants to say, e.g. ['cup'] or ['ship', 'broken']. mood: 'happy' | 'confused' | 'sad' | 'idle'.
// rng: injectable randomness for tests. Returns a line that only contains taught words and alien noises.
export function alienLine(concepts, words, { mood = 'idle', rng = Math.random } = {}) {
  const known = new Set(words);
  const core = concepts.slice(0, 3).map(c => (known.has(c) ? c : noiseFor(c)));
  const f = fluency(words);
  // babble: up to 3 extra noises when ZIBO knows nothing, none once fluent (with a little randomness in between)
  let filler = Math.round((1 - f) * 3 + (rng() - 0.5) * 0.8);
  filler = Math.max(core.length ? 0 : 1, Math.min(3, filler));
  const out = [...core];
  for (let i = 0; i < filler && out.length < MAX_TOKENS; i++) {
    const n = NOISES[Math.floor(rng() * NOISES.length)];
    if (rng() < 0.5) out.unshift(n); else out.push(n);
  }
  // a fluent, happy ZIBO repeats its word for emphasis ("cup cup!") instead of babbling
  if (f >= 1 && mood === 'happy' && core.length === 1 && known.has(concepts[0])) out.push(core[0]);
  const end = mood === 'confused' ? '?' : mood === 'sad' ? '…' : '!';
  return out.slice(0, MAX_TOKENS).join(' ') + end;
}

// Share of a line's tokens that are real (taught) words: what the live counter shows as "speech".
export function wordShare(line, words) {
  const toks = String(line).toLowerCase().match(/[a-z]+/g) ?? [];
  if (!toks.length) return 0;
  const known = new Set(words);
  return toks.filter(t => known.has(t)).length / toks.length;
}
