// Sound effects synthesised with the Web Audio API: no audio files needed.
let ac = null;
let muted = (() => { try { return localStorage.getItem('alien-muted') === '1'; } catch { return false; } })();

function audio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
  }
  return ac;
}

export function unlockAudio() {
  const a = audio();
  if (a?.state === 'suspended') return a.resume();
  return Promise.resolve();
}
// The shared AudioContext (sound effects and ZIBO's voice). Browsers keep it suspended until the player interacts.
export const audioContext = () => audio();
// Start audio on the first click, tap or key press anywhere, as browsers require a user gesture. It stays listening
// (a no-op while running) so audio also comes back if the browser suspends it later, e.g. after the computer sleeps.
for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, () => { if (ac?.state !== 'running') unlockAudio(); }, { capture: true, passive: true });
export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('alien-muted', m ? '1' : '0'); } catch { /* sound preference is optional */ }
}

function tone(freq, dur, { type = 'sine', vol = 0.08, delay = 0, to } = {}) {
  const a = audio();
  if (!a || muted) return;
  const t0 = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise(dur, { vol = 0.2, freq = 800 } = {}) {
  const a = audio();
  if (!a || muted) return;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
}

export const sfx = {
  blip: () => tone(380 + Math.random() * 560, 0.06, { type: 'square', vol: 0.022 }),
  tick: () => { tone(880, 0.12, { type: 'triangle', vol: 0.07 }); tone(1320, 0.18, { type: 'triangle', vol: 0.06, delay: 0.07 }); },
  learn: () => [660, 880, 1175].forEach((f, i) => tone(f, 0.2, { vol: 0.07, delay: i * 0.06 })),
  success: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { type: 'triangle', vol: 0.08, delay: i * 0.1 })),
  error: () => tone(220, 0.3, { type: 'sawtooth', vol: 0.035, to: 110 }),
  pop: () => tone(300, 0.12, { vol: 0.09, to: 900 }),
  click: () => tone(1400, 0.03, { type: 'triangle', vol: 0.03 }),
  whoosh: () => noise(1.4, { vol: 0.12, freq: 1400 }),
  boom: () => { noise(0.9, { vol: 0.5, freq: 320 }); tone(90, 0.6, { vol: 0.25, to: 40 }); },
  launch: () => { noise(2.6, { vol: 0.22, freq: 700 }); tone(110, 2.4, { type: 'sawtooth', vol: 0.045, to: 640 }); },
};
