// The stage, built with Phaser 3 at a low pixel resolution (240 x 110) and scaled up with crisp pixels.
// main.js only talks to the small API returned by createScene(), so game logic never touches Phaser directly.
import { sfx } from './audio.js';
import { PARTS, BROKEN, HALF, FIXED } from './story.js';
import {
  ITEM_COLORS, ZIB_BODY, ZIB_FACES, ZIB_FACE_AT, ZIB_TIP_AT, MOOD_TINT, ITEMS, QMARK, BANG, FLAME,
  shipMap, SHIP_LIGHTS, SHIP_PARTS, paint, paintInto,
} from './sprites.js';

const P = window.Phaser;
export const W = 240, H = 110, GROUND = 90;
const SHIP_X = 196, ZIB_HOME = 142, SHIP_W = 44, SHIP_H = 20;
const toStage = x => Math.round(x * W / 960); // story positions are written for a 960-wide stage
// The more systems work, the straighter the crashed ship stands.
const tiltFor = levels => 0.32 * (1 - PARTS.reduce((sum, p) => sum + (levels[p.id] ?? BROKEN), 0) / (FIXED * PARTS.length));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const rand = (a, b) => a + Math.random() * (b - a);

const canvas2d = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const solid = (w, h) => { const c = canvas2d(w, h), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); return c; };
function disc(x, cx, cy, r, col, test = () => true) {
  x.fillStyle = col;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r + r * 0.6 && test(cx + dx, cy + dy)) x.fillRect(cx + dx, cy + dy, 1, 1);
}
const checker = (px, py) => (px + py) % 2 === 0;
const MOON = { x: 30, y: 20 };

function paintSky() {
  const c = canvas2d(W, H), x = c.getContext('2d');
  const bands = [[0, '#0b0a1a'], [18, '#0f0d22'], [34, '#14112b'], [49, '#1a1636'], [62, '#221d42'], [72, '#2b2650'], [81, '#3a2f5e']];
  bands.forEach(([y0, col], i) => {
    x.fillStyle = col;
    x.fillRect(0, y0, W, (bands[i + 1]?.[0] ?? H) - y0);
    if (i) for (let y = y0 - 2; y < y0; y++) for (let px = y % 2; px < W; px += 2) x.fillRect(px, y, 1, 1); // dithered band edge
  });
  disc(x, MOON.x, MOON.y, 12, '#17142f', checker);
  disc(x, MOON.x, MOON.y, 9, '#221d42', checker);
  disc(x, MOON.x, MOON.y, 7, '#f2e9c9');
  disc(x, MOON.x + 2, MOON.y, 6, '#d9cfae', (px, py) => (px - MOON.x) ** 2 + (py - MOON.y) ** 2 <= 49 && px > MOON.x + 2);
  x.fillStyle = '#cdbf9a';
  for (const [dx, dy] of [[-3, -3], [-2, -1], [2, 3], [-4, 2], [3, -4]]) x.fillRect(MOON.x + dx, MOON.y + dy, 1, 1);
  return c;
}

const WINDOWS = [[14, GROUND - 19], [34, GROUND - 19]];

// Everything in front of the sky, placed relative to the ground line.
function paintFront() {
  const c = canvas2d(W, H), x = c.getContext('2d'), g = GROUND;
  x.fillStyle = '#231e44';
  for (let px = 0; px < W; px++) { const h = Math.round(g - 18 + Math.sin(px / 19) * 3 + Math.sin(px / 8)); x.fillRect(px, h, 1, g - h); }
  // house
  x.fillStyle = '#110e24';
  x.fillRect(8, g - 24, 40, 24);
  x.fillRect(40, g - 37, 4, 9);
  for (let y = g - 40; y <= g - 24; y++) { const half = Math.round((y - (g - 40)) * 1.4); x.fillRect(28 - half, y, half * 2, 1); }
  for (const [wx, wy] of WINDOWS) {
    for (let py = wy - 2; py < wy + 8; py++) for (let px = wx - 2; px < wx + 9; px++) if (checker(px, py)) { x.fillStyle = '#3d2c33'; x.fillRect(px, py, 1, 1); }
    x.fillStyle = '#f2c46d'; x.fillRect(wx, wy, 7, 6);
    x.fillStyle = '#f8dc94'; x.fillRect(wx + 1, wy + 1, 2, 1);
    x.fillStyle = '#8a5a3a'; x.fillRect(wx + 3, wy, 1, 6); x.fillRect(wx, wy + 3, 7, 1);
  }
  x.fillStyle = '#0a0818'; x.fillRect(25, g - 13, 5, 13);
  x.fillStyle = '#433d72'; x.fillRect(28, g - 7, 1, 1);
  // tree
  x.fillStyle = '#120f27'; x.fillRect(64, g - 19, 3, 19);
  for (const [cx, cy, r] of [[65, g - 27, 7], [59, g - 22, 5], [71, g - 22, 5], [65, g - 33, 5]]) disc(x, cx, cy, r, '#120f27');
  // fence
  x.fillStyle = '#2b2650'; x.fillRect(0, g - 10, W, 1); x.fillRect(0, g - 5, W, 1);
  for (let px = 1; px < W; px += 5) {
    x.fillStyle = '#2b2650'; x.fillRect(px, g - 13, 2, 13); x.fillRect(px, g - 14, 1, 1);
    x.fillStyle = '#3a3468'; x.fillRect(px, g - 13, 1, 13);
  }
  // ground
  x.fillStyle = '#1e3b3a'; x.fillRect(0, g - 2, W, H - g + 2);
  x.fillStyle = '#16302f';
  for (let px = 0; px < W; px++) if (px % 2) x.fillRect(px, g + 9, 1, 1);
  x.fillRect(0, g + 10, W, H - g - 10);
  x.fillStyle = '#2f6b4f'; x.fillRect(0, g - 2, W, 2);
  for (let i = 0; i < 130; i++) { const bx = Math.floor(rand(0, W)), bh = Math.floor(rand(1, 4)); x.fillStyle = i % 5 ? '#2f6b4f' : '#4fa36a'; x.fillRect(bx, g - 2 - bh, 1, bh); }
  x.fillStyle = '#2a4f4c';
  for (let i = 0; i < 45; i++) x.fillRect(Math.floor(rand(0, W)), Math.floor(rand(g + 3, H)), 1, 1);
  return c;
}

function makeTextures(s) {
  const T = s.textures;
  const frames = Object.keys(ZIB_BODY), faces = Object.keys(ZIB_FACES);
  const body = canvas2d(16 * frames.length, 20), face = canvas2d(8 * faces.length, 5);
  frames.forEach((n, i) => paintInto(body.getContext('2d'), ZIB_BODY[n], i * 16, 0));
  faces.forEach((n, i) => paintInto(face.getContext('2d'), ZIB_FACES[n], i * 8, 0));
  const tb = T.addCanvas('zib', body), tf = T.addCanvas('face', face);
  frames.forEach((n, i) => tb.add(n, 0, i * 16, 0, 16, 20));
  faces.forEach((n, i) => tf.add(n, 0, i * 8, 0, 8, 5));
  for (const [name, map] of Object.entries(ITEMS)) for (const [color, swap] of Object.entries(ITEM_COLORS)) T.addCanvas(`${name}-${color}`, paint(map, swap));
  T.addCanvas('ship', paint(shipMap()));
  for (const [id, part] of Object.entries(SHIP_PARTS)) for (const look of ['broken', 'half', 'fixed']) if (part[look]) T.addCanvas(`part-${id}-${look}`, paint(part[look]));
  const flame = canvas2d(16, 6);
  FLAME.forEach((m, i) => paintInto(flame.getContext('2d'), m, i * 8, 0));
  const tfl = T.addCanvas('flame', flame);
  tfl.add('f0', 0, 0, 0, 8, 6); tfl.add('f1', 0, 8, 0, 8, 6);
  T.addCanvas('qmark', paint(QMARK));
  T.addCanvas('bang', paint(BANG));
  T.addCanvas('px', solid(1, 1));
  T.addCanvas('px2', solid(2, 2));
  T.addCanvas('plus', paint(['.6.', '666', '.6.']));
  T.addCanvas('glow', paint(['..666..', '.66666.', '6666666', '6666666', '6666666', '.66666.', '..666..']));
  T.addCanvas('shadow', paint(['..00000000..', '000000000000', '..00000000..']));
  T.addCanvas('streak', paint(['66554433']));
  T.addCanvas('sky', paintSky());
  T.addCanvas('front', paintFront());
}

export function createScene(canvas) {
  let S = null, t = 0, epoch = 0, smokeOn = false;
  let resolveReady;
  const ready = new Promise(r => (resolveReady = r));
  const zib = { x: ZIB_HOME, lift: 0, scale: 1, rot: 0, sx: 1, sy: 1, mood: 'idle', moodUntil: 0, facing: -1, walking: false, carrying: null, visible: true, blinkT: 0, nextBlink: 2 };
  const ship = { x: SHIP_X, y: GROUND, tilt: 0.32, levels: {}, visible: true, flying: false, falling: false };
  let items = [];
  const pending = new Set(); // resolvers of running tweens, so a reset never leaves an animation awaiting forever
  const G = {}; // Phaser objects
  const api = { onFrame: null };
  let talkSource = () => 0, talk = 0; // 0..1 loudness of ZIBO's voice, for the talking animation

  // ---------- helpers ----------
  // Character moves are gameplay, so they still animate with reduced motion; shake, smoke and twinkling do not.
  function tween(target, props, ms, ease = 'Sine.easeInOut') {
    if (!S || ms <= 0) { Object.assign(target, props); return Promise.resolve(); }
    return new Promise(resolve => {
      const done = () => { pending.delete(done); resolve(); };
      pending.add(done);
      S.tweens.add({ targets: target, ...props, duration: ms, ease, onComplete: done, onStop: done });
    });
  }
  const wait = ms => new Promise(r => setTimeout(r, reduced.matches ? Math.min(ms, 150) : ms));
  // Short-lived effects (rings, ? and ! marks, shooting stars) destroy themselves when their tween ends. A reset kills
  // all tweens, which would leave them frozen on screen, so they are tracked and cleared here too.
  const effects = new Set();
  const fx = obj => { effects.add(obj); obj.once('destroy', () => effects.delete(obj)); };
  function flush() {
    S?.tweens.killAll();
    [...pending].forEach(done => done());
    [...effects].forEach(obj => obj.destroy());
  }

  async function walkTo(x) {
    const dist = Math.abs(x - zib.x);
    if (dist < 1) return;
    zib.facing = Math.sign(x - zib.x);
    zib.walking = true;
    await tween(zib, { x }, Math.max(250, dist / 55 * 1000), 'Linear');
    zib.walking = false;
  }

  function setMood(mood, ms = 0) { zib.mood = mood; zib.moodUntil = ms ? t + ms / 1000 : 0; }
  const shake = (ms, strength) => { if (!reduced.matches) S.cameras.main.shake(ms, strength); };
  const burst = (name, n, x, y) => { if (G[name]) G[name].explode(reduced.matches ? Math.ceil(n / 4) : n, x, y); };

  function question() {
    if (!S) return;
    const q = S.add.image(Math.round(zib.x + 6), Math.round(GROUND - zib.lift - 26), 'qmark').setDepth(10);
    S.tweens.add({ targets: q, y: q.y - 8, alpha: 0, duration: 1300, ease: 'Sine.easeOut', onComplete: () => q.destroy() }); fx(q);
  }

  // ---------- reactions: one clear, different animation for "learned", "confused (???)" and "success" ----------
  const tipPos = () => [zib.x + zib.facing * (-8 + ZIB_TIP_AT.x + 1) * zib.scale, GROUND - zib.lift - (20 - ZIB_TIP_AT.y) * zib.scale];
  function ring(x, y, color, size = 14, ms = 700) {
    if (!S) return;
    const c = S.add.circle(x, y, 2).setStrokeStyle(1, color).setDepth(9);
    c.isFilled = false;
    S.tweens.add({ targets: c, radius: size, alpha: 0, duration: ms, ease: 'Sine.easeOut', onComplete: () => c.destroy() }); fx(c);
  }
  function popIcon(key, x, y, delay = 0, rise = 8) {
    if (!S) return;
    const q = S.add.image(Math.round(x), Math.round(y), key).setDepth(10).setScale(0).setAlpha(1);
    S.tweens.add({ targets: q, scale: 1, duration: 140, delay, ease: 'Back.easeOut' });
    S.tweens.add({ targets: q, y: q.y - (reduced.matches ? 0 : rise), alpha: 0, duration: 1100, delay: delay + 500, ease: 'Sine.easeIn', onComplete: () => q.destroy() }); fx(q);
  }
  async function squashHop(height = 8) {
    if (reduced.matches) return;
    await tween(zib, { sx: 1.25, sy: 0.75 }, 90);
    await tween(zib, { sx: 0.85, sy: 1.2, lift: height }, 160, 'Quad.easeOut');
    await tween(zib, { sx: 1, sy: 1, lift: 0 }, 260, 'Bounce.easeOut');
  }
  let reacting = ready; // reactions play one after another
  const reactions = {
    // Learned: antenna "!" and a pulse ring, a squash-and-stretch hop, sparkles.
    learned() {
      setMood('happy', 2000);
      const [tx, ty] = tipPos();
      ring(tx, ty, 0x8fd48a, 16);
      setTimeout(() => ring(tx, ty, 0x7fd6e0, 22, 900), reduced.matches ? 0 : 150);
      popIcon('bang', zib.x + 11, GROUND - zib.lift - 15, 0, 4); // beside the head: the speech bubble covers the space above it
      burst('stars', 12, zib.x, GROUND - 12);
      sfx.learn();
      return squashHop(7);
    },
    // Confused: "? ? ?" pop up in an arc one by one while ZIBO tilts its head side to side.
    async confused() {
      setMood('confused', 2600);
      // around the head, below where the speech bubble appears, so all three stay visible while ZIBO talks
      const y = GROUND - zib.lift;
      [[-12, -14], [12, -17], [-19, -6]].forEach(([dx, dy], i) => popIcon('qmark', zib.x + dx, y + dy, i * (reduced.matches ? 0 : 180), 3));
      sfx.error();
      if (reduced.matches) return;
      for (const r of [0.18, -0.18, 0.12, -0.08]) await tween(zib, { rot: r }, 140);
      await tween(zib, { rot: 0 }, 120);
    },
    // Success: a big jump with a full flip, a double ring and confetti.
    async success() {
      setMood('happy', 2600);
      ring(zib.x, GROUND - 10, 0x8fd48a, 20, 800);
      setTimeout(() => ring(zib.x, GROUND - 10, 0xf2c46d, 28, 1000), reduced.matches ? 0 : 160);
      burst('stars', 26, zib.x, GROUND - 14);
      sfx.tick();
      if (reduced.matches) return;
      await tween(zib, { sx: 1.2, sy: 0.8 }, 90);
      await Promise.all([tween(zib, { lift: 18, sx: 1, sy: 1 }, 260, 'Quad.easeOut'), tween(zib, { rot: zib.facing * -Math.PI * 2 }, 520, 'Sine.easeInOut')]);
      zib.rot = 0;
      await tween(zib, { lift: 0 }, 300, 'Bounce.easeOut');
    },
  };

  function shootingStar() {
    if (!S || reduced.matches) return;
    const s = S.add.image(rand(110, 230), rand(6, 34), 'streak').setDepth(1).setOrigin(0, 0.5).setRotation(-0.35);
    S.tweens.add({ targets: s, x: s.x - 70, y: s.y + 26, alpha: 0, duration: 750, onComplete: () => s.destroy() }); fx(s);
  }

  // ---------- Phaser scene ----------
  function build(s) {
    S = s;
    makeTextures(s);
    s.add.image(0, 0, 'sky').setOrigin(0).setDepth(0);
    for (let i = 0; i < 38; i++) {
      let sx, sy;
      do { sx = Math.floor(rand(0, W)); sy = Math.floor(rand(2, GROUND - 22)); } while ((sx - MOON.x) ** 2 + (sy - MOON.y) ** 2 < 200);
      const star = s.add.image(sx, sy, i % 9 ? 'px' : 'plus').setOrigin(0).setDepth(1).setAlpha(rand(0.3, 1)).setTint(i % 4 ? 0xe8e6f0 : 0x7fd6e0);
      if (!reduced.matches) s.tweens.add({ targets: star, alpha: rand(0.1, 0.4), duration: rand(900, 2600), yoyo: true, repeat: -1, delay: rand(0, 2000) });
    }
    s.add.image(0, 0, 'front').setOrigin(0).setDepth(2);
    const flicker = s.add.image(...WINDOWS[0], 'px').setOrigin(0).setDisplaySize(7, 6).setTint(0xfff1c2).setAlpha(0).setDepth(2);
    if (!reduced.matches) s.tweens.add({ targets: flicker, alpha: 0.35, duration: 180, yoyo: true, repeat: -1, repeatDelay: 4200 });

    G.shipShadow = s.add.image(SHIP_X, GROUND + 1, 'shadow').setScale(4, 1).setAlpha(0.45).setDepth(4);
    G.ship = s.add.container(SHIP_X, GROUND).setDepth(5);
    G.flame = s.add.sprite(0, -2, 'flame', 'f0').setOrigin(0.5, 0).setVisible(false);
    G.lights = SHIP_LIGHTS.map(l => s.add.image(l.x - SHIP_W / 2, l.y - SHIP_H, 'px2').setOrigin(0));
    G.lightGlows = SHIP_LIGHTS.map(l => s.add.image(l.x - SHIP_W / 2 + 1, l.y - SHIP_H + 1, 'glow').setBlendMode(P.BlendModes.ADD).setAlpha(0.35));
    // visible parts (antenna, dish, tank, nozzle, fin), placed on the ship map's grid: map (x, y) = container (x - 22, y - 20)
    G.parts = Object.fromEntries(PARTS.map(p => {
      const { at: [x, y], fixed } = SHIP_PARTS[p.id], w = fixed[0].length, h = fixed.length; // centred, so a repair "pops" in place
      return [p.id, s.add.image(x - SHIP_W / 2 + w / 2, y - SHIP_H + h / 2, `part-${p.id}-broken`)];
    }));
    G.ship.add([G.flame, ...Object.values(G.parts), s.add.image(0, 0, 'ship').setOrigin(0.5, 1), ...G.lightGlows, ...G.lights]);
    // a calibrated scanner sweeps the yard now and then
    s.time.addEvent({ delay: 2600, loop: true, callback: () => {
      if (reduced.matches || !ship.visible || ship.flying || (ship.levels.scanner ?? BROKEN) !== FIXED) return;
      const b = G.parts.scanner.getBounds();
      ring(b.x + 1, b.y + 1, 0x7fd6e0, 10, 900);
    } });

    G.zibShadow = s.add.image(ZIB_HOME, GROUND + 1, 'shadow').setAlpha(0.45).setDepth(6);
    G.zib = s.add.container(ZIB_HOME, GROUND).setDepth(7);
    G.body = s.add.sprite(0, 0, 'zib', 'stand').setOrigin(0.5, 1);
    G.face = s.add.image(-8 + ZIB_FACE_AT.x, -20 + ZIB_FACE_AT.y, 'face', 'idle').setOrigin(0);
    G.tip = s.add.image(-8 + ZIB_TIP_AT.x, -20 + ZIB_TIP_AT.y, 'px').setOrigin(0).setScale(2, 1);
    G.tipGlow = s.add.image(-8 + ZIB_TIP_AT.x + 1, -20 + ZIB_TIP_AT.y, 'glow').setBlendMode(P.BlendModes.ADD).setAlpha(0.4);
    G.zib.add([G.body, G.face, G.tipGlow, G.tip]);

    s.anims.create({ key: 'walk', frames: ['walkA', 'stand', 'walkB', 'stand'].map(frame => ({ key: 'zib', frame })), frameRate: 10, repeat: -1 });
    s.anims.create({ key: 'burn', frames: ['f0', 'f1'].map(frame => ({ key: 'flame', frame })), frameRate: 12, repeat: -1 });

    G.smoke = s.add.particles(0, 0, 'px2', { lifespan: 2600, speedX: { min: -2, max: 6 }, speedY: { min: -12, max: -6 }, scale: { start: 1, end: 2.5 }, alpha: { start: 0.5, end: 0 }, tint: [0x6b6b9c, 0x433d72, 0xa3a7c2], frequency: 500, emitting: false }).setDepth(9);
    G.sparks = s.add.particles(0, 0, 'px', { lifespan: 650, speed: { min: 20, max: 65 }, angle: { min: 200, max: 340 }, gravityY: 150, tint: [0xf2c46d, 0xe07a4a, 0xe8e6f0], emitting: false }).setDepth(9);
    G.stars = s.add.particles(0, 0, 'plus', { lifespan: 1000, speed: { min: 20, max: 70 }, gravityY: 70, alpha: { start: 1, end: 0 }, tint: [0x7fd6e0, 0x8fd48a, 0xf2c46d, 0xe07a7a, 0x8a7ad6], emitting: false }).setDepth(9);
    G.dust = s.add.particles(0, 0, 'px2', { lifespan: 1000, speedX: { min: -35, max: 35 }, speedY: { min: -22, max: -4 }, alpha: { start: 0.6, end: 0 }, tint: [0x6b6b9c, 0x433d72], emitting: false }).setDepth(9);
    G.fire = s.add.particles(0, 0, 'px2', { lifespan: 450, speed: { min: 5, max: 25 }, alpha: { start: 1, end: 0 }, tint: [0xf2c46d, 0xe07a4a, 0xe8e6f0], frequency: 18, emitting: false }).setDepth(4);

    s.time.addEvent({ delay: 7000, loop: true, callback: () => Math.random() < 0.6 && shootingStar() });
    resolveReady();
  }

  function tick(delta) {
    const dt = delta / 1000;
    t += dt;
    if (zib.moodUntil && t > zib.moodUntil) { zib.mood = 'idle'; zib.moodUntil = 0; }
    zib.nextBlink -= dt;
    if (zib.nextBlink < 0) { zib.blinkT = 0.14; zib.nextBlink = rand(2.5, 5); }
    zib.blinkT = Math.max(0, zib.blinkT - dt);

    const bob = zib.walking || reduced.matches ? 0 : Math.floor(t * 2) % 2;
    // talking: follow the voice's real loudness (fast attack, slower release) and squash/stretch the body with it
    const level = zib.visible ? talkSource() : 0;
    talk = level > talk ? level : talk + (level - talk) * Math.min(1, dt * 12);
    const tsx = reduced.matches ? 1 : 1 - 0.08 * talk, tsy = reduced.matches ? 1 : 1 + 0.14 * talk;
    // rotate around the body's centre (10px up), not the feet, so a flip doesn't swing ZIBO's head into the ground
    const pivot = 10 * zib.scale * zib.sy;
    G.zib.setVisible(zib.visible).setPosition(Math.round(zib.x - pivot * Math.sin(zib.rot)), Math.round(GROUND - zib.lift - bob - pivot + pivot * Math.cos(zib.rot))).setScale(zib.facing * zib.scale * zib.sx * tsx, zib.scale * zib.sy * tsy).setRotation(zib.rot);
    G.zibShadow.setVisible(zib.visible).setPosition(Math.round(zib.x), GROUND + 1).setAlpha(0.45 * Math.max(0, 1 - zib.lift / 30)).setScale(zib.scale, 1);
    if (zib.walking && G.body.anims.currentAnim?.key !== 'walk') G.body.play('walk');
    if (!zib.walking && G.body.anims.isPlaying) { G.body.stop(); G.body.setFrame('stand'); }
    G.face.setFrame(zib.blinkT > 0 && zib.mood !== 'happy' ? 'blink' : zib.mood);
    const tint = MOOD_TINT[zib.mood] ?? MOOD_TINT.idle;
    G.tip.setTint(tint);
    G.tipGlow.setTint(tint).setAlpha(0.18 + 0.1 * Math.sin(t * 4) + 0.6 * talk); // the antenna lights up as ZIBO speaks

    for (const it of items) {
      if (!it.sprite) it.sprite = S.add.image(0, 0, `${it.name}-${it.color}`).setOrigin(0.5, it.name === 'ball' ? 0.5 : 1).setDepth(6);
      const half = it.name === 'ball' ? 4 : 0;
      const [x, y] = it.held ? [zib.x, GROUND - zib.lift - 21 - bob] : [it.x, GROUND - it.y];
      it.sprite.setVisible(!it.done).setPosition(Math.round(x), Math.round(y - half)).setRotation(it.spin).setScale(it.scale).setAlpha(it.alpha).setDepth(it.held ? 8 : 6);
    }

    G.ship.setVisible(ship.visible).setPosition(Math.round(ship.x), Math.round(ship.y)).setRotation(ship.tilt);
    const near = Math.max(0, 1 - (GROUND - ship.y) / 60);
    G.shipShadow.setVisible(ship.visible && near > 0).setAlpha(0.45 * near).setScale(4 * near, 1);
    PARTS.forEach((p, i) => {
      const level = ship.levels[p.id] ?? BROKEN;
      const col = level === FIXED ? 0x8fd48a : level === HALF ? (Math.sin(t * 2 + i) > -0.6 ? 0xf2c46d : 0x8a5a3a) : Math.sin(t * 5 + i * 1.7) > 0 ? 0xe0484f : 0x4a1626;
      G.lights[i].setTint(col);
      G.lightGlows[i].setTint(col).setAlpha(level === FIXED ? 0.45 : 0.25);
    });
    for (const p of PARTS) {
      const level = ship.levels[p.id] ?? BROKEN, part = SHIP_PARTS[p.id];
      const look = level === FIXED ? 'fixed' : level === HALF ? (part.half ? 'half' : 'fixed') : 'broken';
      if (G.parts[p.id].texture.key !== `part-${p.id}-${look}`) G.parts[p.id].setTexture(`part-${p.id}-${look}`);
    }
    G.flame.setVisible(ship.flying);
    if (ship.flying && !G.flame.anims.isPlaying) G.flame.play('burn');

    const broken = PARTS.filter(p => ship.levels[p.id] !== FIXED).length;
    const wantSmoke = ship.visible && !ship.flying && !ship.falling && broken > 0 && !reduced.matches;
    if (wantSmoke) {
      G.smoke.setPosition(ship.x + 10, ship.y - 16);
      G.smoke.setFrequency(1100 / broken);
      if (!smokeOn) G.smoke.start();
      if (Math.random() < dt * broken * 0.5) burst('sparks', 3, ship.x + rand(0, 14), ship.y - 12);
    } else if (smokeOn) G.smoke.stop();
    smokeOn = wantSmoke;
    api.onFrame?.();
  }

  const webgl = !!document.createElement('canvas').getContext('webgl');
  new P.Game({
    type: webgl ? P.WEBGL : P.CANVAS, // Phaser needs an explicit renderer when given an existing canvas
    canvas,
    width: W,
    height: H,
    pixelArt: true,
    roundPixels: true,
    backgroundColor: '#0b0a1a',
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    scale: { mode: P.Scale.NONE },
    scene: { create() { build(this); }, update(_time, delta) { tick(delta); } },
  });

  // ---------- public API (same shape the game logic already uses) ----------
  return Object.assign(api, {
    ready,

    // shipLevels: { comms: 0|1|2, ... } (broken, half, fixed)
    setup({ items: list = [], ship: shipLevels = {}, hideZib = false }) {
      epoch++;
      flush();
      items.forEach(i => i.sprite?.destroy());
      items = list.map(i => ({ ...i, x: toStage(i.x), home: toStage(i.x), y: 0, spin: 0, scale: 1, alpha: 1, done: false, held: false }));
      Object.assign(ship, { x: SHIP_X, y: GROUND, levels: { ...shipLevels }, visible: true, flying: false, falling: false });
      ship.tilt = tiltFor(ship.levels);
      for (const img of Object.values(G.parts ?? {})) img.setScale(1).clearTint(); // in case a repair pop was cut short
      Object.assign(zib, { x: ZIB_HOME, lift: 0, scale: 1, rot: 0, sx: 1, sy: 1, mood: 'idle', moodUntil: 0, facing: -1, walking: false, carrying: null, visible: !hideZib });
      G.fire?.stop();
    },

    async playCrash() {
      await ready;
      const e = epoch;
      zib.visible = false;
      Object.assign(ship, { x: W + 40, y: -40, tilt: -0.6, falling: true });
      G.fire.startFollow(G.ship, 0, -10);
      G.fire.start();
      sfx.whoosh();
      await tween(ship, { x: SHIP_X, y: GROUND, tilt: 0.32 }, 1500, 'Quad.easeIn');
      G.fire.stop();
      if (e !== epoch) return;
      ship.falling = false;
      shake(380, 0.02);
      sfx.boom();
      burst('dust', 30, SHIP_X, GROUND - 4);
      burst('sparks', 34, SHIP_X, GROUND - 10);
      await wait(1100);
      if (e !== epoch) return;
      Object.assign(zib, { visible: true, x: SHIP_X - 8, lift: 8, scale: 0.2, facing: -1 });
      sfx.pop();
      await tween(zib, { scale: 1, lift: 26, x: SHIP_X - 36 }, 420, 'Quad.easeOut');
      await tween(zib, { lift: 0, x: SHIP_X - 56 }, 520, 'Bounce.easeOut');
      if (e !== epoch) return;
      burst('dust', 8, zib.x, GROUND);
      await walkTo(ZIB_HOME);
      setMood('confused', 2500);
      question();
    },

    async playLaunch() {
      await ready;
      const e = epoch;
      setMood('happy');
      await walkTo(SHIP_X - 22);
      await tween(zib, { scale: 0, lift: 18, x: SHIP_X - 2 }, 450);
      if (e !== epoch) return;
      zib.visible = false;
      await tween(ship, { tilt: 0 }, 500);
      ship.flying = true;
      shake(500, 0.008);
      sfx.launch();
      burst('dust', 24, SHIP_X, GROUND);
      await tween(ship, { y: GROUND - 22 }, 1000, 'Sine.easeOut');
      await tween(ship, { y: -60, x: SHIP_X + 60, tilt: 0.25 }, 1700, 'Quad.easeIn');
      if (e !== epoch) return;
      ship.visible = false; ship.flying = false;
      burst('stars', 30, W - 20, 14);
      await wait(900);
    },

    // outcome: 'accept' = the ship takes it, 'reject' = the ship spits it out, 'play' = free-play motion
    async act(action, item, outcome) {
      await ready;
      const e = epoch;
      await walkTo(item.x - 12);
      if (e !== epoch) return;
      if (action === 'take') {
        item.held = true; zib.carrying = item;
        sfx.pop();
        await walkTo(SHIP_X - 36);
        if (e !== epoch) return;
        zib.carrying = null; item.held = false;
        Object.assign(item, { x: zib.x + 3, y: 22 });
        if (outcome === 'accept') {
          await tween(item, { x: SHIP_X, y: 10, scale: 0.3, alpha: 0 }, 550);
          item.done = true;
          burst('stars', 22, SHIP_X, GROUND - 14);
        } else {
          await tween(item, { x: SHIP_X - 16, y: 14 }, 300);
          if (outcome === 'reject') { burst('sparks', 16, SHIP_X - 10, GROUND - 16); shake(160, 0.01); }
          await tween(item, { x: item.home, y: 0 }, 950, 'Bounce.easeOut');
        }
      } else {
        await tween(zib, { x: item.x - 16 }, 180);
        zib.facing = 1;
        sfx.pop();
        zib.walking = true;
        await Promise.all([tween(item, { x: SHIP_X - 24, spin: item.spin + 12 }, 950), tween(zib, { x: SHIP_X - 46 }, 950)]);
        zib.walking = false;
        if (e !== epoch) return;
        if (outcome === 'accept') {
          await tween(item, { x: SHIP_X - 6, y: 6, scale: 0.3, alpha: 0 }, 380);
          item.done = true;
          burst('stars', 22, SHIP_X, GROUND - 10);
        } else {
          if (outcome === 'reject') { burst('sparks', 16, SHIP_X - 20, GROUND - 8); shake(160, 0.01); }
          await tween(item, { x: item.home, spin: item.spin - 12 }, 1000);
        }
      }
      if (e !== epoch) return;
      await walkTo(ZIB_HOME);
      zib.facing = -1;
    },

    // The part snaps into place: a flash and sparks on it, then it pops back to size with stars. Resolves when done.
    async repair(part, level = FIXED) {
      const before = ship.levels[part] ?? BROKEN;
      ship.levels[part] = Math.max(before, level);
      tween(ship, { tilt: tiltFor(ship.levels) }, 700);
      const img = G.parts?.[part];
      if (!img || ship.levels[part] === before) { burst('stars', 30, SHIP_X, GROUND - 14); return; }
      const b = img.getBounds(), cx = b.centerX, cy = b.centerY;
      burst('sparks', 14, cx, cy);
      ring(cx, cy, ship.levels[part] === FIXED ? 0x8fd48a : 0xf2c46d, 12, 700);
      img.setTintFill(0xffffff);
      await tween(img, { scale: reduced.matches ? 1 : 1.6 }, 140, 'Quad.easeOut');
      img.clearTint();
      await tween(img, { scale: 1 }, reduced.matches ? 0 : 380, 'Back.easeOut');
      burst('stars', 18, cx, cy);
    },
    partLevels: () => ({ ...ship.levels }),

    // ZIBO walks over, looks at the broken ship, and comes back sad.
    async inspect() {
      await ready;
      const e = epoch;
      await walkTo(SHIP_X - 30);
      if (e !== epoch) return;
      setMood('sad');
      burst('sparks', 10, SHIP_X + 6, GROUND - 14);
      await wait(1300);
      if (e !== epoch) return;
      await walkTo(ZIB_HOME);
      zib.facing = -1;
      setMood('sad', 1500);
    },
    celebrate() {
      setMood('happy', 2600);
      burst('stars', 26, zib.x, GROUND - 14);
      tween(zib, { lift: 12 }, 200, 'Quad.easeOut').then(() => tween(zib, { lift: 0 }, 380, 'Bounce.easeOut'));
    },
    confused() { setMood('confused', 2400); question(); },
    // kind: 'learned' | 'confused' | 'success'. Resolves when the animation ends.
    // Queued, so a "learned" hop and a "success" flip never fight over the same pose.
    react: kind => (reacting = reacting.then(() => reactions[kind]?.()).catch(() => {})),
    sparkleZib() { burst('stars', 12, zib.x, GROUND - 12); },
    setMood,
    currentMood: () => zib.mood,
    setTalkSource: fn => { talkSource = fn; },
    talkLevel: () => talk,
    find: cmd => items.find(i => !i.done && i.name === cmd.object && (!cmd.color || i.color === cmd.color)),
    describe: () => items.filter(i => !i.done).map(i => `${i.color} ${i.name}`).join(', ') || 'no objects',
    zibAnchor: () => ({ x: zib.x / W, y: (GROUND - zib.lift - 25 * zib.scale) / H }),
  });
}
