// Background music, generated with the Web Audio API: no audio files, no services.
// A calm, spacey loop (low drone, slow pad, soft arpeggio) that grows layers as ZIBO learns words,
// plus a short bright sting when a ship part is repaired.
//
// planBars() is pure (tested in Node): it lists the notes for a range of bars. The live engine schedules
// a few bars ahead on the AudioContext clock, so the loop never restarts and has no gap: bar 8 simply
// follows bar 7 exactly like bar 1 follows bar 0.

export const BPM = 72;
export const BEAT = 60 / BPM;
export const BAR = 4 * BEAT;
export const LOOP_BARS = 8;
export const midiHz = n => 440 * 2 ** ((n - 69) / 12);

// Am(add9) → Fmaj7 → C(add9) → Em7, two bars each: dreamy and unresolved, like drifting in orbit.
export const CHORDS = [[57, 60, 64, 71], [53, 57, 60, 64], [48, 55, 62, 64], [52, 55, 59, 62]];
export const ROOTS = [45, 41, 48, 40];
export const LAYERS = ['drone', 'pad', 'arp', 'sparkle', 'bass'];

// More words, more music. The drone is always there; the rest fades in as the vocabulary grows.
export function layersFor(words) {
  return { drone: true, pad: words >= 1, arp: words >= 3, sparkle: words >= 6, bass: words >= 10 };
}

const chordAt = bar => Math.floor((((bar % LOOP_BARS) + LOOP_BARS) % LOOP_BARS) / 2);
const ARP = [0, 1, 2, 3, 2, 1, 2, 0]; // a gentle up-and-down figure over the chord, one note per eighth

// Notes starting in bars [from, to). t is seconds from bar 0. Pad notes start half a second early and ring
// a second past their two bars, so neighbouring chords cross-fade instead of leaving a gap.
export function planBars(from, to, active = layersFor(99)) {
  const notes = [];
  for (let bar = from; bar < to; bar++) {
    const t0 = bar * BAR, ci = chordAt(bar), chord = CHORDS[ci];
    if (active.pad && bar % 2 === 0) {
      chord.forEach((n, v) => notes.push({ layer: 'pad', t: t0 - 0.5, dur: 2 * BAR + 1, freq: midiHz(n), detune: v % 2 ? 7 : -7 }));
    }
    if (active.arp) {
      for (let i = 0; i < 8; i++) {
        const n = chord[ARP[(i + (bar % 2) * 3) % ARP.length]] + 12;
        notes.push({ layer: 'arp', t: t0 + i * BEAT / 2, dur: 0.45, freq: midiHz(n) });
      }
    }
    if (active.sparkle && bar % 2 === 1) notes.push({ layer: 'sparkle', t: t0 + 2 * BEAT, dur: 2.4, freq: midiHz(chord[(bar >> 1) % chord.length] + 24) });
    if (active.bass) for (const b of [0, 2]) notes.push({ layer: 'bass', t: t0 + b * BEAT, dur: BEAT * 1.6, freq: midiHz(ROOTS[ci] - 12) });
  }
  return notes;
}

// The repair sting: a quick bright rising A-major figure, an octave above the loop.
export const STING = [81, 85, 88, 93, 97].map((n, i) => ({ t: i * 0.075, dur: 0.9 - i * 0.08, freq: midiHz(n) })); // A5 → C#7

// Slider 0..1 → gain. Squared so the slider feels even; capped low so the music stays in the background.
export const volumeGain = v => 0.32 * Math.max(0, Math.min(1, v)) ** 2;
export const DEFAULT_VOLUME = 0.45; // ≈ 0.065 gain: quiet

// ---------- sound (shared by the live engine and offline checks) ----------
const LAYER_LEVEL = { drone: 0.5, pad: 0.16, arp: 0.11, sparkle: 0.09, bass: 0.22 };

// The per-layer buses and effects. dest is where the music ends up (before ducking/volume).
export function buildMix(ctx, dest) {
  const buses = {};
  const echo = ctx.createDelay(1); echo.delayTime.value = BEAT * 0.75;   // dotted-eighth echo: spacey
  const fb = ctx.createGain(); fb.gain.value = 0.38;
  const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 2600;
  const wet = ctx.createGain(); wet.gain.value = 0.35;
  echo.connect(tone).connect(fb).connect(echo); tone.connect(wet).connect(dest);
  for (const name of LAYERS) {
    const g = ctx.createGain(); g.gain.value = 0;
    g.connect(dest);
    if (name === 'arp' || name === 'sparkle') g.connect(echo);
    buses[name] = g;
  }
  return { buses, echo };
}

// A continuous low drone: two detuned sines and a soft triangle through a slowly breathing low-pass.
export function startDrone(ctx, bus) {
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; lp.Q.value = 3;
  const lfo = ctx.createOscillator(), depth = ctx.createGain();
  lfo.frequency.value = 0.06; depth.gain.value = 140; lfo.connect(depth).connect(lp.frequency);
  const oscs = [[midiHz(33), 'sine', -4], [midiHz(33), 'sine', 5], [midiHz(40), 'triangle', 0]].map(([f, type, detune]) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune;
    const g = ctx.createGain(); g.gain.value = type === 'triangle' ? 0.25 : 0.5;
    o.connect(g).connect(lp); return o;
  });
  lp.connect(bus);
  const all = [lfo, ...oscs];
  all.forEach(o => o.start());
  return () => all.forEach(o => { try { o.stop(); } catch { /* already stopped */ } });
}

// Schedule planned notes onto the layer buses. offset: AudioContext time of bar 0.
export function playNotes(ctx, buses, notes, offset) {
  const now = ctx.currentTime;
  for (const n of notes) {
    const start = Math.max(now, offset + n.t), end = offset + n.t + n.dur;
    if (end <= start + 0.05) continue;
    const g = ctx.createGain(), o = ctx.createOscillator();
    const lvl = 1;
    if (n.layer === 'pad') {
      o.type = 'sawtooth'; o.detune.value = n.detune;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.7;
      o.connect(lp).connect(g);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(lvl, Math.min(end - 0.6, start + 1.4)); // slow swell
      g.gain.setValueAtTime(lvl, Math.max(start + 1.4, end - 1.2));
      g.gain.linearRampToValueAtTime(0.0001, end);                         // long release into the next chord
    } else {
      o.type = n.layer === 'arp' ? 'triangle' : 'sine';
      o.connect(g);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(lvl, start + (n.layer === 'bass' ? 0.04 : 0.012)); // soft pluck
      g.gain.exponentialRampToValueAtTime(0.0001, end);
    }
    o.frequency.value = n.freq;
    g.connect(buses[n.layer]);
    o.start(start); o.stop(end + 0.05);
  }
}

// ---------- the live engine ----------
const STORE = 'alien-music-v1';
const AHEAD = 1.6; // seconds scheduled in advance: survives timer hiccups without a gap
const TICK = 250;  // ms between scheduling passes

export const instances = []; // read-only access for checks (like alienvoice's lastSpoken)

export function createMusic() {
  let settings = (() => { try { return { on: true, volume: DEFAULT_VOLUME, ...JSON.parse(localStorage.getItem(STORE)) }; } catch { return { on: true, volume: DEFAULT_VOLUME }; } })();
  let ctx = null, mix = null, duckG = null, volG = null, outG = null, stingG = null, stopDrone = null;
  let timer = 0, bar0 = 0, nextBar = 0, words = 0, muted = false, hidden = false;
  const stats = { stings: 0, ticks: 0, tickMs: 0, maxTickMs: 0, notes: 0 };
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch { /* optional */ } };
  const audible = () => settings.on && !muted && !hidden;

  function applyLayers(fade = 2) {
    if (!mix) return;
    const act = layersFor(words), now = ctx.currentTime;
    for (const name of LAYERS) mix.buses[name].gain.setTargetAtTime(act[name] ? LAYER_LEVEL[name] : 0, now, fade / 3);
  }
  function applyOutput() {
    if (!outG) return;
    const now = ctx.currentTime;
    volG.gain.setTargetAtTime(volumeGain(settings.volume), now, 0.08);
    outG.gain.setTargetAtTime(audible() ? 1 : 0, now, audible() ? 0.4 : 0.08);
    if (audible() && !timer) { bar0 = ctx.currentTime + 0.1 - nextBar * BAR; tick(); timer = setInterval(tick, TICK); }
    if (!audible() && timer) { clearInterval(timer); timer = 0; }
  }
  function tick() {
    const t = performance.now();
    while (bar0 + nextBar * BAR < ctx.currentTime + AHEAD) {
      const notes = planBars(nextBar, nextBar + 1, layersFor(words));
      playNotes(ctx, mix.buses, notes, bar0);
      stats.notes += notes.length;
      nextBar++;
    }
    const ms = performance.now() - t;
    stats.ticks++; stats.tickMs += ms; stats.maxTickMs = Math.max(stats.maxTickMs, ms);
  }

  const api = {
    get settings() { return { ...settings }; },
    get running() { return !!timer; },
    get bar() { return nextBar; },
    // Called after the first user gesture has resumed the AudioContext.
    start(audioCtx) {
      if (ctx || !audioCtx) return;
      ctx = audioCtx;
      volG = ctx.createGain(); volG.gain.value = 0;
      outG = ctx.createGain(); outG.gain.value = 0;
      duckG = ctx.createGain();
      stingG = ctx.createGain(); stingG.gain.value = 1;
      const pre = ctx.createGain();
      mix = buildMix(ctx, pre);
      pre.connect(duckG).connect(outG);
      stingG.connect(outG);
      outG.connect(volG).connect(ctx.destination);
      stopDrone = startDrone(ctx, mix.buses.drone);
      applyLayers(0.5);
      applyOutput();
    },
    setWords(n) { if (n !== words) { words = n; applyLayers(); } },
    setOn(on) { settings.on = on; save(); applyOutput(); },
    setVolume(v) { settings.volume = Math.max(0, Math.min(1, v)); save(); applyOutput(); },
    setMuted(m) { muted = m; applyOutput(); },   // the global sound mute
    setHidden(h) { hidden = h; applyOutput(); }, // tab hidden → pause
    // Lower the music while ZIBO talks, then bring it back.
    duck(seconds) {
      if (!duckG) return;
      const now = ctx.currentTime, g = duckG.gain;
      g.cancelScheduledValues(now); g.setValueAtTime(g.value, now);
      g.setTargetAtTime(0.3, now, 0.05);
      g.setTargetAtTime(1, now + seconds, 0.35);
    },
    // A short bright sting when a ship part is repaired.
    sting() {
      if (!ctx || !audible()) return;
      stats.stings++;
      const t0 = ctx.currentTime + 0.02;
      for (const n of STING) for (const [type, mult, lvl] of [['sine', 1, 0.5], ['triangle', 2, 0.12]]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.value = n.freq * mult;
        g.gain.setValueAtTime(0.0001, t0 + n.t);
        g.gain.exponentialRampToValueAtTime(lvl, t0 + n.t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.t + n.dur);
        o.connect(g).connect(stingG);
        mix && g.connect(mix.echo); // a little echo tail
        o.start(t0 + n.t); o.stop(t0 + n.t + n.dur + 0.05);
      }
    },
    // for checks: the output level the user hears (0 when paused or muted)
    outputLevel: () => (outG ? outG.gain.value * volG.gain.value * duckG.gain.value : 0),
    stop() { clearInterval(timer); timer = 0; stopDrone?.(); },
    // read-only state for checks
    debug: () => ({ started: !!ctx, running: !!timer, words, layers: mix ? Object.fromEntries(LAYERS.map(n => [n, +mix.buses[n].gain.value.toFixed(3)])) : null,
      duck: duckG ? +duckG.gain.value.toFixed(3) : null, out: outG ? +outG.gain.value.toFixed(3) : null, volume: volG ? +volG.gain.value.toFixed(4) : null, hidden, muted, ...stats }),
  };
  instances.push(api);
  return api;
}
