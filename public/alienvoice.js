// ZIBO's voice, synthesised with the Web Audio API: no speech engine, no audio files, no services.
// planVoice() turns a line into notes (pure, tested in Node); playPlan() turns notes into sound on any
// AudioContext (the live one, or an OfflineAudioContext for checking). ZIBO only voices what the
// vocabulary guard allows: speakLine() runs the guard itself before planning anything.
import { NOISES, guardSpeech } from './rules.js';

// ---------- the plan (pure) ----------
// A pentatonic-ish alien scale, in semitones above the base. Letters map onto it deterministically,
// so the same word always sounds the same.
const SCALE = [0, 2, 5, 7, 9, 12, 14, 17, 19, 21];
const VOWELS = new Set('aeiouy');
const BASE = 330; // Hz

const semitone = s => 2 ** (s / 12);
export const letterPitch = ch => {
  const i = ch.charCodeAt(0) - 97;
  return BASE * semitone(SCALE[(i * 7) % SCALE.length]); // *7 scatters neighbouring letters across the scale
};
// tiny deterministic hash, for the glitch steps of noise words
const hash = (s, n = 0) => { let h = 2166136261 ^ n; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };

const tokensOf = text => String(text).toLowerCase().match(/[a-z]+/g) ?? [];

// Returns { notes, total }. Each note: { word, start, dur, kind: 'tone' | 'noise', freq, to, steps? }.
// Tones: one per letter, vowels longer with a glide, consonants short with a quick drop.
// Noise words (zrrk/blip/meep = unknown concepts): one glitchy burst per letter, with stepped pitch jumps.
export function planVoice(text) {
  const str = String(text);
  const asking = /\?\s*$/.test(str), sad = /…\s*$/.test(str);
  const shift = sad ? semitone(-5) : 1;
  const notes = [];
  let t = 0;
  tokensOf(str).slice(0, 8).forEach((word, w) => {
    const noisy = NOISES.includes(word);
    [...word].forEach((ch, i) => {
      const f = letterPitch(ch) * shift;
      if (noisy) {
        const dur = 0.05 + hash(word, i) * 0.03;
        const steps = [0, 1, 2].map(k => f * 0.5 * semitone(Math.round((hash(word + ch, i * 3 + k) - 0.5) * 14)));
        notes.push({ word, start: t, dur, kind: 'noise', freq: f, to: f, steps });
        t += dur + 0.012;
      } else {
        const vowel = VOWELS.has(ch);
        const dur = vowel ? 0.11 : 0.06;
        const to = vowel ? f * semitone(i % 2 ? -3 : 4) : f * semitone(-2);
        notes.push({ word, start: t, dur, kind: 'tone', freq: f, to });
        t += dur + 0.01;
      }
    });
    t += 0.07; // gap between words
  });
  const last = notes.at(-1);
  if (last && asking) last.to = last.freq * semitone(7); // a question rises at the end
  if (last && sad) last.to = last.freq * semitone(-5);
  return { notes, total: notes.length ? t : 0 };
}

// ---------- the sound ----------
let noiseBuf = null;
function noiseBuffer(ctx) {
  if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate), d = buf.getChannelData(0);
  let s = 12345; // seeded, so noise words also sound the same every time
  for (let i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) >>> 0; d[i] = (s / 2147483648) - 1; }
  return (noiseBuf = buf);
}

// The metallic, otherworldly part: dry voice + a subtle ring-modulated copy + a short filtered echo.
export function buildChain(ctx, dest) {
  const input = ctx.createGain();
  const dry = ctx.createGain(); dry.gain.value = 0.75;
  const ring = ctx.createGain(); ring.gain.value = 0; // its gain is driven by the carrier: signal × sine = ring modulation
  const carrier = ctx.createOscillator(); carrier.frequency.value = 340;
  carrier.connect(ring.gain); carrier.start();
  const ringWet = ctx.createGain(); ringWet.gain.value = 0.35;
  const delay = ctx.createDelay(0.5); delay.delayTime.value = 0.11;
  const feedback = ctx.createGain(); feedback.gain.value = 0.28;
  const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 2400;
  const echoWet = ctx.createGain(); echoWet.gain.value = 0.25;
  const out = ctx.createGain(); out.gain.value = 0.55;
  input.connect(dry).connect(out);
  input.connect(ring).connect(ringWet).connect(out);
  input.connect(delay); delay.connect(tone).connect(feedback).connect(delay); tone.connect(echoWet).connect(out);
  out.connect(dest);
  return { input, out, carrier };
}

// Schedule every note of a plan into `dest`, starting at t0. Returns the sources, so they can be stopped.
export function playPlan(ctx, dest, plan, t0 = ctx.currentTime + 0.02) {
  const sources = [];
  const env = (g, start, dur, peak) => {
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + 0.008);               // fast attack
    g.gain.exponentialRampToValueAtTime(peak * 0.6, start + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);                // short decay
  };
  for (const n of plan.notes) {
    const start = t0 + n.start, end = start + n.dur;
    if (n.kind === 'tone') {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, start);
      osc.frequency.exponentialRampToValueAtTime(n.to, end);               // quick pitch glide
      const lfo = ctx.createOscillator(), depth = ctx.createGain();        // fast vibrato: LFO on frequency
      lfo.frequency.value = 22; depth.gain.value = n.freq * 0.05;
      lfo.connect(depth).connect(osc.frequency);
      env(g, start, n.dur, 0.22);
      osc.connect(g).connect(dest);
      for (const s of [osc, lfo]) { s.start(start); s.stop(end + 0.02); sources.push(s); }
    } else {
      // noisy + glitchy: a band-passed noise burst plus two detuned saws that jump between pitches
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 4;
      bp.frequency.setValueAtTime(n.freq * 3, start); bp.frequency.exponentialRampToValueAtTime(n.freq * 1.2, end);
      const ng = ctx.createGain(); env(ng, start, n.dur, 0.6);
      src.connect(bp).connect(ng).connect(dest);
      src.start(start, (n.freq % 100) / 400); src.stop(end + 0.02); sources.push(src);
      for (const detune of [-35, 35]) {
        const saw = ctx.createOscillator(), g = ctx.createGain();
        saw.type = 'sawtooth'; saw.detune.value = detune;
        n.steps.forEach((f, k) => saw.frequency.setValueAtTime(f, start + (n.dur * k) / n.steps.length)); // stepped glitch
        env(g, start, n.dur, 0.09);
        saw.connect(g).connect(dest);
        saw.start(start); saw.stop(end + 0.02); sources.push(saw);
      }
    }
  }
  return sources;
}

// ---------- the live voice ----------
const STORE = 'alien-babble';
let on = (() => { try { return localStorage.getItem(STORE) !== '0'; } catch { return true; } })(); // on by default; the toggle mutes it
export const isVoiceOn = () => on;
export function setVoiceOn(v) {
  on = v;
  try { localStorage.setItem(STORE, v ? '1' : '0'); } catch { /* preference is optional */ }
  if (!v) stopVoice();
}

let live = null; // { ctx, chain, analyser, buf }
let current = []; // sources of the line being spoken
let speakingUntil = 0;
let last = null; // { words, notes, at }: what ZIBO voiced last (read by the page for checks and the a11y text)

function liveChain(ctx) {
  if (live?.ctx === ctx) return live;
  const analyser = ctx.createAnalyser(); analyser.fftSize = 512;
  const chain = buildChain(ctx, ctx.destination);
  chain.out.connect(analyser); // the analyser listens to the real output, for mouth/body sync
  live = { ctx, chain, analyser, buf: new Float32Array(analyser.fftSize) };
  return live;
}

export function stopVoice() {
  for (const s of current) { try { s.stop(); } catch { /* already stopped */ } }
  current = [];
  speakingUntil = 0;
}

// The guard first, then the plan: a line that breaks the vocabulary rule is voiced as its guarded version
// (untaught words become "zrrk"), so ZIBO can only ever voice taught words and alien noises. Pure.
export function guardedPlan(text, words) {
  const g = guardSpeech(text, words);
  return planVoice(g.ok ? text : g.text);
}

// Voice one line. The guard runs here too: anything not allowed becomes alien noise before a single note is planned.
// Returns the plan that was played (or null when muted / no audio).
export function speakLine(text, words, { ctx, muted = false } = {}) {
  if (!on || muted || !ctx || ctx.state !== 'running') return null;
  const plan = guardedPlan(text, words);
  if (!plan.notes.length) return null;
  stopVoice(); // never talk over itself: the newest line wins
  const { chain } = liveChain(ctx);
  const t0 = ctx.currentTime + 0.02;
  current = playPlan(ctx, chain.input, plan, t0);
  speakingUntil = t0 + plan.total + 0.3;
  last = { words: [...new Set(plan.notes.map(n => n.word))], notes: plan.notes.length, kinds: plan.notes.map(n => n.kind), total: plan.total, at: t0 };
  return plan;
}

export const lastSpoken = () => last;

// 0..1, how loud ZIBO's voice is right now (RMS of the real output): drives the talking animation.
export function voiceLevel() {
  if (!live || live.ctx.currentTime > speakingUntil) return 0;
  live.analyser.getFloatTimeDomainData(live.buf);
  let sum = 0;
  for (const v of live.buf) sum += v * v;
  return Math.min(1, Math.sqrt(sum / live.buf.length) * 6);
}
