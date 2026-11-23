// Teach the Alien: screens, story flow, teaching console and commands.
import { loadVision, embed } from './vision.js';
import { lexicon, words, teach, forget, forgetAll, rank } from './memory.js';
import { guardSpeech, checkCommand, objectiveMet, ACTIONS } from './rules.js';
import { say, understand } from './alien.js';
import { createScene } from './scene.js';
import { paintZib, ICONS, pixelSvg } from './sprites.js';
import { createDialog } from './dialog.js';
import { sfx, isMuted, setMuted, unlockAudio } from './audio.js';
import { CHAPTERS, PROLOGUE, SANDBOX, PARTS, SCENE_VOCAB, BROKEN, FIXED, shipBefore } from './story.js';

// shortcut: one global similarity cut-off; tune it with your own test photos during evaluation
const THRESHOLD = 0.8;
// CLIP scores all similar-looking pictures highly, so ZIBO is only sure when the best word clearly beats the runner-up.
const MARGIN = 0.04;
const isSure = ranks => ranks[0].score >= THRESHOLD && (!ranks[1] || ranks[0].score - ranks[1].score >= MARGIN);

const $ = id => document.getElementById(id);
const h = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(k => k != null && k !== false));
  return n;
};
const wait = ms => new Promise(r => setTimeout(r, ms));

const ICON = Object.fromEntries(Object.entries(ICONS).map(([k, rows]) => [k, pixelSvg(rows)]));

// ================= saved progress =================
const SAVE = 'alien-progress-v2'; // v2: five-chapter story (older saves pointed at the old chapters)
const freshProgress = () => ({ chapter: 0, unlocked: 0, finished: false, started: false, stats: { examples: 0, tests: 0, commands: 0, mistakes: 0 } });
let progress = loadProgress();
function loadProgress() {
  try { const p = JSON.parse(localStorage.getItem(SAVE)); return p ? { ...freshProgress(), ...p, stats: { ...freshProgress().stats, ...p.stats } } : freshProgress(); }
  catch { return freshProgress(); }
}
function saveProgress() { try { localStorage.setItem(SAVE, JSON.stringify(progress)); } catch { /* progress just won't persist */ } }
const bump = key => { progress.stats[key]++; saveProgress(); };

// ================= UI state =================
const scene = createScene($('scene'));
const dialog = createDialog({
  panel: $('dialog'), who: $('dialog-who'), text: $('dialog-text'), next: $('dialog-next'),
  bubble: $('bubble'), bubbleText: $('bubble-text'),
  filterZib: text => { const g = guardSpeech(text, words()); return g.ok ? text : g.text; }, // keep the script's punctuation when every word is allowed
});
const ui = { locked: true, busy: false, visionReady: false, mode: 'camera', pen: '#111111' };
let current = null; // { ch, index, objectives, completing }
let runToken = 0;

function refreshButtons() {
  const off = ui.locked || ui.busy;
  $('teach').disabled = $('test').disabled = off || !ui.visionReady;
  $('go').disabled = $('cmd').disabled = off;
}
const lock = v => { ui.locked = v; refreshButtons(); };

let toastTimer;
function toast(msg, kind = 'info') {
  const t = $('toast');
  t.textContent = msg;
  t.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = 'toast'), 4200);
}

function setOnline(online) {
  const n = $('net-status');
  n.className = `net ${online ? 'online' : 'offline'}`;
  n.lastChild.textContent = online ? 'AI voice: Gemini' : 'AI voice: offline';
}

function renderSound() {
  const m = isMuted();
  $('btn-sound').innerHTML = m ? ICON.mute : ICON.sound;
  $('btn-sound').setAttribute('aria-label', m ? 'Unmute sound' : 'Mute sound');
}

function show(name) {
  for (const s of ['title', 'game', 'ending']) $(`${s}-screen`).hidden = s !== name;
  if (name === 'title') { renderTitle(); startTitleZib(); }
  if (name === 'game' && ui.mode === 'camera' && !$('video').srcObject) startCamera(); // ask for the camera only once the game starts
  window.scrollTo(0, 0);
}

// ================= modal =================
function modal({ title, body = [], actions = [{ label: 'OK', value: true, primary: true }], wide = false }) {
  return new Promise(resolve => {
    const prev = document.activeElement;
    const buttons = actions.map(a => {
      const b = h('button', { className: `btn ${a.primary ? 'btn-primary' : 'btn-ghost'}`, textContent: a.label, type: 'button' });
      b.onclick = () => close(a.value);
      return b;
    });
    const box = h('div', { className: `modal${wide ? ' wide' : ''}` }, h('h2', { id: 'modal-title', textContent: title }), ...[].concat(body), h('div', { className: 'modal-actions' }, ...buttons));
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'modal-title');
    const root = h('div', { className: 'modal-backdrop' }, box);
    const onKey = e => { if (e.key === 'Escape') close(null); };
    function close(v) { root.remove(); document.removeEventListener('keydown', onKey); prev?.focus?.({ preventScroll: true }); resolve(v); }
    root.addEventListener('click', e => { if (e.target === root) close(null); });
    document.addEventListener('keydown', onKey);
    $('modal-root').append(root);
    (box.querySelector('[data-autofocus]') || buttons.find((_, i) => actions[i].primary) || buttons[0])?.focus();
  });
}

const lessonBlock = l => h('div', { className: 'lesson' },
  h('div', { className: 'lesson-icon', textContent: l.icon }),
  h('div', {}, h('p', { className: 'eyebrow', textContent: 'What this taught you about AI' }), h('h3', { textContent: l.title }), h('p', { textContent: l.text })));

function howItWorks() {
  const step = (icon, title, text) => h('div', { className: 'step' }, h('div', { className: 'lesson-icon', innerHTML: ICON[icon] }), h('h3', { textContent: title }), h('p', { textContent: text }));
  return modal({
    title: 'How ZIBO learns',
    wide: true,
    body: [
      h('div', { className: 'steps' },
        step('eye', 'Eyes', 'An image model called CLIP runs inside your browser. It turns each picture into a list of numbers that describes it. Your photos never leave your device.'),
        step('chip', 'Memory', 'ZIBO stores the numbers for every example you teach. To recognise something, it finds your closest example. Below 80% similarity, it says "???" instead of guessing.'),
        step('chat', 'Voice', 'Google Gemini gives ZIBO its personality, but a code filter only lets it say words you taught. No internet? ZIBO switches to offline alien noises.')),
      h('p', { className: 'hint', textContent: 'ZIBO deliberately does not use a big AI that already knows everything: its knowledge is exactly your teaching, mistakes included.' }),
    ],
    actions: [{ label: 'Got it', value: true, primary: true }],
  });
}

function chooseChapter() {
  const list = CHAPTERS.map((c, i) => {
    const b = h('button', { className: 'chapter-btn', type: 'button', disabled: i > progress.unlocked },
      h('span', { className: 'num', textContent: c.number }), h('span', {}, h('b', { textContent: c.title }), h('small', { textContent: i > progress.unlocked ? 'Locked: finish the chapter before' : c.summary })));
    b.dataset.value = i;
    return b;
  });
  if (progress.finished) {
    const b = h('button', { className: 'chapter-btn', type: 'button' }, h('span', { className: 'num', textContent: '∞' }), h('span', {}, h('b', { textContent: 'Free play' }), h('small', { textContent: 'Teach ZIBO anything' })));
    b.dataset.value = 'sandbox';
    list.push(b);
  }
  return new Promise(resolve => {
    const wrap = h('div', { className: 'chapter-list' }, ...list);
    modal({ title: 'Chapters', body: [wrap], actions: [{ label: 'Close', value: null }] }).then(v => resolve(v ?? picked));
    let picked = null;
    for (const b of list) b.addEventListener('click', () => { picked = b.dataset.value === 'sandbox' ? 'sandbox' : Number(b.dataset.value); document.querySelector('.modal-backdrop .modal-actions button').click(); });
  });
}

// ================= title screen =================
// The title ZIBO is the same 16 x 20 sprite as in the game, scaled up by CSS.
let titleTimer = 0;
function startTitleZib() {
  const x = $('title-zib').getContext('2d');
  const tips = ['#7fd6e0', '#8fd48a', '#f2c46d'];
  let n = 0;
  clearInterval(titleTimer);
  const frame = () => {
    if ($('title-screen').hidden) return clearInterval(titleTimer);
    n++;
    const face = n % 23 === 0 ? 'blink' : n % 40 > 32 ? 'happy' : n % 40 > 26 ? 'think' : 'idle';
    x.clearRect(0, 0, 16, 20);
    paintZib(x, 0, 0, { face, tip: tips[Math.floor(n / 8) % tips.length] });
  };
  frame();
  titleTimer = setInterval(frame, 150);
}

function renderTitle() {
  const hasSave = progress.started;
  $('btn-continue').hidden = !hasSave;
  $('btn-continue').textContent = progress.finished ? 'Continue: Free play' : `Continue: Chapter ${progress.chapter + 1}`;
  $('btn-new').textContent = hasSave ? 'New game' : 'Start the story';
  $('btn-new').className = `btn btn-lg ${hasSave ? 'btn-ghost' : 'btn-primary'}`;
}

// ================= story flow =================
async function newGame() {
  if (progress.started && !(await modal({
    title: 'Start a new game?',
    body: [h('p', { textContent: 'ZIBO will forget every word you taught it, and the story starts from the crash.' })],
    actions: [{ label: 'Cancel', value: false }, { label: 'Start over', value: true, primary: true }],
  }))) return;
  forgetAll();
  progress = freshProgress();
  progress.started = true;
  saveProgress();
  renderDictionary();
  renderQuick();
  show('game');
  runChapter(0, { crash: true });
}

function continueGame() {
  show('game');
  runChapter(progress.finished ? 'sandbox' : progress.chapter);
}

async function runChapter(index, { crash = false } = {}) {
  const token = ++runToken;
  const alive = () => token === runToken;
  dialog.cancel();
  lock(true);
  const ch = index === 'sandbox' ? SANDBOX : CHAPTERS[index];
  const ship = ch.sandbox ? Object.fromEntries(PARTS.map(p => [p.id, FIXED])) : shipBefore(index);
  current = { ch, index, ship, objectives: ch.objectives.map(o => ({ ...o, done: false })), completing: false };
  if (index !== 'sandbox') { progress.chapter = index; saveProgress(); }

  scene.setup({ items: ch.items, ship, hideZib: crash });
  $('chapter-label').innerHTML = '';
  $('chapter-label').append(ch.sandbox ? h('b', { textContent: 'Free play' }) : h('span', {}, `Chapter ${ch.number} · `, h('b', { textContent: ch.title })));
  $('scene-desc').textContent = `${ch.title}. Objects in the yard: ${scene.describe()}.`;
  renderObjectives();
  renderQuick();

  if (crash) {
    await scene.playCrash();
    if (!alive()) return;
    await dialog.play(PROLOGUE);
    if (!alive()) return;
  }
  await chapterCard(ch);
  if (!alive()) return;
  await playIntro(ch.intro, alive);
  if (!alive()) return;
  prefillWord(true);
  lock(false);
  checkObjectives(null);
}

// Intro steps are narration lines, with cutscene steps ({ act: ... }) played on the stage in between.
async function playIntro(steps, alive) {
  let lines = [];
  for (const step of [...steps, null]) {
    if (step && !step.act) { lines.push(step); continue; }
    if (lines.length) { await dialog.play(lines); lines = []; if (!alive()) return; }
    if (!step) break;
    if (step.act === 'inspect') await scene.inspect();
    else { const item = scene.find(step); if (item) await scene.act(step.act, item, step.outcome ?? 'play'); }
    if (!alive()) return;
  }
}

async function chapterCard(ch) {
  if (ch.sandbox) return;
  const el = $('chapter-card');
  $('cc-num').textContent = `Chapter ${ch.number}`;
  $('cc-title').textContent = ch.title;
  $('cc-sub').textContent = ch.summary;
  el.hidden = false;
  el.classList.remove('play'); void el.offsetWidth; el.classList.add('play');
  await wait(matchMedia('(prefers-reduced-motion: reduce)').matches ? 600 : 2200);
  el.hidden = true;
}

function checkObjectives(ev) {
  if (!current || current.completing || ui.locked) return;
  let changed = false;
  for (const o of current.objectives) {
    if (o.done) continue;
    if (objectiveMet(o, ev, lexicon)) {
      o.done = true;
      changed = true;
      if (o.fixes) { current.ship[o.fixes] = FIXED; scene.repair(o.fixes); }
    } else if (current.ch.ordered) break; // ordered chapters: later steps wait for earlier ones
  }
  if (changed) { sfx.tick(); renderObjectives(); prefillWord(true); }
  if (current.objectives.length && current.objectives.every(o => o.done)) completeChapter();
}

async function completeChapter() {
  const token = runToken, alive = () => token === runToken;
  const { ch, index } = current;
  current.completing = true;
  lock(true);
  sfx.success();
  scene.celebrate();
  for (const [part, level] of Object.entries(ch.fixes ?? {})) { current.ship[part] = Math.max(current.ship[part], level); scene.repair(part, level); }
  renderObjectives();
  await wait(900);
  await dialog.play(ch.success);
  if (!alive()) return;
  const last = index === CHAPTERS.length - 1;
  progress.unlocked = Math.max(progress.unlocked, last ? index : index + 1);
  progress.chapter = last ? index : index + 1;
  saveProgress();
  if (last) {
    await scene.playLaunch();
    if (!alive()) return;
    progress.finished = true;
    saveProgress();
    showEnding();
    return;
  }
  const next = CHAPTERS[index + 1];
  await modal({
    title: `Chapter ${ch.number} complete!`,
    body: [lessonBlock(ch.lesson)],
    actions: [{ label: `Chapter ${next.number}: ${next.title}  ▸`, value: true, primary: true }],
  });
  if (alive()) runChapter(index + 1);
}

// ================= rendering =================
function renderObjectives() {
  const list = current?.objectives ?? [];
  $('mission').hidden = current?.ch.sandbox || !list.length;
  const firstOpen = list.findIndex(o => !o.done);
  $('objectives').replaceChildren(...list.map((o, i) => {
    const check = h('span', { className: 'check' });
    if (o.done) check.innerHTML = ICON.check;
    return h('li', { className: o.done ? 'done' : i === firstOpen ? 'active' : '' }, check, h('span', { textContent: o.label }));
  }));
  const state = ['broken', 'half', 'ok'], meaning = ['broken', 'online but not calibrated', 'fixed'];
  $('ship-status').replaceChildren(...PARTS.map(p => {
    const level = current?.ship[p.id] ?? BROKEN;
    return h('span', { className: `part ${state[level]}`, textContent: p.label, title: `${p.label}: ${meaning[level]}` });
  }));
}

function renderDictionary() {
  const list = words();
  $('vocab-count').textContent = `${list.length} word${list.length === 1 ? '' : 's'}`;
  if (!list.length) return $('dictionary').replaceChildren(h('p', { className: 'empty', textContent: 'ZIBO doesn’t know any words yet.' }));
  $('dictionary').replaceChildren(...list.map(w => wordCard(w, true)));
}

function wordCard(w, removable) {
  const ex = lexicon[w];
  const card = h('div', { className: 'word-card', title: `${ex.length} example${ex.length === 1 ? '' : 's'}` },
    h('img', { src: ex[ex.length - 1].thumb, alt: `Your latest example of ${w}` }),
    h('span', { className: 'w', textContent: w }),
    h('span', { className: 'n', textContent: ex.length }));
  if (removable) {
    const x = h('button', { className: 'x', type: 'button', innerHTML: ICON.close, title: `Forget “${w}”` });
    x.setAttribute('aria-label', `Forget ${w}`);
    x.onclick = async () => {
      const ok = await modal({
        title: `Forget “${w}”?`,
        body: [h('p', { textContent: `ZIBO will lose all ${ex.length} example${ex.length === 1 ? '' : 's'} of this word.` })],
        actions: [{ label: 'Keep it', value: false }, { label: 'Forget', value: true, primary: true }],
      });
      if (!ok) return;
      forget(w);
      renderDictionary();
      renderQuick();
      toast(`ZIBO forgot “${w}”.`);
    };
    card.append(x);
  }
  return card;
}

function renderMind(seen, ranks, sure) {
  const top = ranks[0];
  const fig = (src, cap) => h('figure', {}, h('img', { src, alt: cap }), cap);
  $('mind').replaceChildren(
    h('div', { className: 'mind-compare' }, fig(seen, 'What ZIBO saw'), h('span', { className: 'arrow', textContent: '→' }), fig(top.example.thumb, `Closest memory: “${top.word}”`)),
    h('p', { className: `verdict ${sure ? 'ok' : 'unsure'}`, textContent: sure ? `ZIBO thinks: “${top.word}”` : 'ZIBO isn’t sure: “???”' }),
    h('ul', { className: 'ranks', ariaLabel: 'How similar it looked to each word' }, ...ranks.slice(0, 3).map(r => {
      const pct = Math.max(0, Math.round(r.score * 100));
      const meter = h('div', { className: `meter${r.score < THRESHOLD ? ' below' : ''}` }, h('span'), h('i'));
      meter.firstChild.style.width = `${pct}%`;
      meter.lastChild.style.left = `${THRESHOLD * 100}%`;
      return h('li', {}, h('span', { textContent: r.word }), meter, h('span', { textContent: `${pct}%` }));
    })),
    h('p', { className: 'muted small hint', textContent: `ZIBO is sure when its best guess passes the yellow ${THRESHOLD * 100}% line and beats the next guess by ${MARGIN * 100} points. More varied examples make it smarter.` }));
}

function renderQuick() {
  const known = words();
  const chip = (w, verb) => {
    const b = h('button', { type: 'button', className: `chip${verb ? ' verb' : ''}`, textContent: w });
    b.onclick = () => { const i = $('cmd'); if (i.disabled) return; i.value = `${i.value.trim()} ${w}`.trim(); i.focus(); sfx.click(); };
    return b;
  };
  $('quick-words').replaceChildren(h('span', { className: 'quick-label', textContent: 'Quick words:' }), ...ACTIONS.map(a => chip(a, true)), ...known.map(w => chip(w, false)));
}

// Saves typing: the word box suggests the next word the mission asks for.
function prefillWord(force = false) {
  const next = current?.objectives.find(o => o.type === 'teach' && !o.done);
  const input = $('word');
  if (next && (force || !input.value || input.dataset.auto === 'true')) { input.value = next.word; input.dataset.auto = 'true'; }
}

// ================= camera & drawing =================
const capture = h('canvas', { width: 224, height: 224 });
const small = h('canvas', { width: 48, height: 48 }); // ZIBO remembers low-res: thumbnails are shown pixelated

async function startCamera() {
  try {
    $('video').srcObject = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
  } catch {
    setMode('draw');
    toast('No camera available, so you can draw things for ZIBO instead.', 'warn');
  }
}

function setMode(m) {
  ui.mode = m;
  $('video').hidden = m !== 'camera';
  $('draw').hidden = $('draw-tools').hidden = m !== 'draw';
  $('tab-camera').setAttribute('aria-selected', m === 'camera');
  $('tab-draw').setAttribute('aria-selected', m === 'draw');
}

function grab() {
  const ctx = capture.getContext('2d');
  if (ui.mode === 'camera') {
    const v = $('video');
    if (!v.videoWidth) throw new Error('The camera isn’t ready yet. Try again, or switch to Draw.');
    const s = Math.min(v.videoWidth, v.videoHeight);
    ctx.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, 224, 224);
  } else {
    ctx.drawImage($('draw'), 0, 0, 224, 224);
  }
  return capture;
}

function thumbOf(canvas) {
  small.getContext('2d').drawImage(canvas, 0, 0, 48, 48);
  return small.toDataURL('image/png');
}

const pad = $('draw'), dctx = pad.getContext('2d');
const clearDrawing = () => { dctx.fillStyle = '#fff'; dctx.fillRect(0, 0, pad.width, pad.height); };
const pos = e => [e.offsetX * pad.width / pad.clientWidth, e.offsetY * pad.height / pad.clientHeight];
let drawing = false;
pad.addEventListener('pointerdown', e => { drawing = true; pad.setPointerCapture(e.pointerId); dctx.beginPath(); dctx.moveTo(...pos(e)); });
pad.addEventListener('pointermove', e => {
  if (!drawing) return;
  Object.assign(dctx, { lineWidth: 11, lineCap: 'round', lineJoin: 'round', strokeStyle: ui.pen });
  dctx.lineTo(...pos(e));
  dctx.stroke();
});
pad.addEventListener('pointerup', () => (drawing = false));

const PENS = [['black', '#111111'], ['red', '#e5394b'], ['blue', '#2f6dff'], ['green', '#1fb86a'], ['yellow', '#f5c518']];
$('swatches').replaceChildren(...PENS.map(([name, color]) => {
  const b = h('button', { type: 'button', className: 'swatch', title: name });
  b.style.background = color;
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-label', `${name} pen`);
  b.setAttribute('aria-checked', color === ui.pen);
  b.onclick = () => { ui.pen = color; for (const s of $('swatches').children) s.setAttribute('aria-checked', s === b); };
  return b;
}));

// ================= actions =================
async function work(fn) {
  ui.busy = true;
  refreshButtons();
  scene.setMood('think');
  try { await fn(); }
  catch (e) { console.error(e); toast(e.message || 'Something went wrong.', 'error'); scene.setMood('idle'); }
  finally {
    ui.busy = false;
    refreshButtons();
  }
}

async function zibSays(situation) {
  const { text, online } = await say(`You are a tiny alien who crash-landed on Earth. ${situation}`, words());
  setOnline(online);
  await dialog.say(guardSpeech(text, words()).text);
}

async function onTeach() {
  const input = $('word');
  const word = input.value.trim().toLowerCase();
  if (!/^[a-z]{1,20}$/.test(word)) { toast('Use one word with letters only, like “cup”.', 'warn'); input.focus(); return; }
  await work(async () => {
    const img = grab();
    $('viewport').classList.add('scanning');
    let emb;
    try { emb = await embed(img); } finally { $('viewport').classList.remove('scanning'); }
    teach(word, emb, thumbOf(img));
    bump('examples');
    sfx.learn();
    scene.sparkleZib();
    scene.setMood('happy', 2000);
    renderDictionary();
    renderQuick();
    const n = lexicon[word].length;
    toast(`ZIBO learned “${word}” · ${n} example${n === 1 ? '' : 's'}`, 'ok');
    input.dataset.auto = 'false';
    await zibSays(`The human just taught you the word "${word}". React with excitement, using it.`);
  });
  checkObjectives({ type: 'teach', word });
}

async function onTest() {
  if (!words().length) { toast('ZIBO doesn’t know any words yet. Teach it first!', 'warn'); return; }
  let ev = null;
  await work(async () => {
    const img = grab();
    const seen = thumbOf(img);
    $('viewport').classList.add('scanning');
    let ranks;
    try { ranks = rank(await embed(img)); } finally { $('viewport').classList.remove('scanning'); }
    const top = ranks[0], sure = isSure(ranks);
    bump('tests');
    renderMind(seen, ranks, sure);
    if (sure) scene.setMood('happy', 2200); else { scene.confused(); toast('ZIBO isn’t sure. Try another angle, or teach it more examples.', 'warn'); }
    await zibSays(sure ? `You look at an object and think it is a "${top.word}". Say so.` : 'You look at an object you do not recognise. Show confusion.');
    ev = { type: 'recognize', word: top.word, sure };
  });
  if (ev) checkObjectives(ev);
}

async function onCommand() {
  const text = $('cmd').value.trim();
  if (!text) { toast('Type an instruction, like “take cup”.', 'warn'); return; }
  let ev = null;
  await work(async () => {
    bump('commands');
    const { command, online } = await understand(text, SCENE_VOCAB);
    setOnline(online);
    const check = checkCommand(command, words());
    if (!check.ok) {
      bump('mistakes');
      sfx.error();
      scene.confused();
      toast(check.problem === 'unknown' ? `ZIBO doesn’t know: ${check.unknown.map(w => `“${w}”`).join(', ')}. Teach it first!`
        : check.problem === 'action' ? 'ZIBO only knows how to “take” or “push”.'
        : 'Say which thing, like “take cup”.', 'warn');
      await zibSays('The human said something you do not understand. Show confusion.');
      return;
    }
    const { action, object, color } = check.command;
    const item = scene.find(check.command);
    if (!item) {
      scene.confused();
      toast(`There’s no ${[color, object].filter(Boolean).join(' ')} in the yard.`, 'warn');
      await zibSays(`You look for a ${object} but cannot find one. Show confusion.`);
      return;
    }
    const goals = current.objectives.filter(o => o.type === 'command' && !o.done); // any open order may be done first
    const accepted = goals.some(o => objectiveMet(o, { type: 'command', action, item }, lexicon));
    const outcome = current.ch.sandbox ? 'play' : accepted ? 'accept' : 'reject';
    scene.setMood('idle');
    await scene.act(action, item, outcome);
    $('scene-desc').textContent = `ZIBO used “${action}” on the ${item.color} ${item.name}.${outcome === 'reject' ? ' The ship didn’t need it.' : ''}`;
    $('cmd').value = '';
    if (outcome === 'reject') {
      bump('mistakes');
      sfx.error();
      scene.setMood('sad', 2500);
      toast(goals.length ? 'The ship spat it back out. Check the mission and try again.' : 'The ship doesn’t need anything right now.', 'warn');
      await zibSays('You did what the human said, but the ship spat it back out. You feel sad.');
    } else {
      scene.setMood('happy', 2000);
      if (outcome === 'play') await zibSays(`You just ${action === 'take' ? 'carried' : 'pushed'} a ${item.name}. You are proud.`);
      ev = { type: 'command', action, item };
    }
  });
  if (ev) checkObjectives(ev);
}

// ================= ending =================
function showEnding() {
  const s = progress.stats;
  const stat = (n, label) => h('div', { className: 'stat' }, h('b', { textContent: n }), h('span', { textContent: label }));
  const btn = (label, fn, primary) => { const b = h('button', { className: `btn btn-lg ${primary ? 'btn-primary' : 'btn-ghost'}`, textContent: label, type: 'button' }); b.onclick = fn; return b; };
  const list = words();
  $('ending-screen').replaceChildren(h('div', { className: 'ending-inner' },
    h('p', { className: 'eyebrow', textContent: 'The end… for now' }),
    h('h1', { className: 'logo small', textContent: 'ZIBO made it home' }),
    h('p', { className: 'tagline', textContent: `Somewhere out there, a tiny alien is telling its friends ${list.length} new Earth word${list.length === 1 ? '' : 's'}. Every one of them came from you.` }),
    h('div', { className: 'stats' }, stat(list.length, 'words learned'), stat(s.examples, 'examples shown'), stat(s.tests, 'times you checked'), stat(s.mistakes, 'funny mistakes')),
    h('h2', { textContent: 'ZIBO’s dictionary' }),
    h('div', { className: 'dictionary big' }, ...list.map(w => wordCard(w, false))),
    h('h2', { textContent: 'What ZIBO taught you about AI' }),
    h('div', { className: 'lessons' }, ...CHAPTERS.map(c => lessonBlock(c.lesson))),
    h('div', { className: 'title-actions' }, btn('Keep teaching (free play)', () => { show('game'); runChapter('sandbox'); }, true), btn('Play again', newGame), btn('Title screen', () => show('title')))));
  sfx.success();
  show('ending');
}

// ================= events =================
$('btn-new').onclick = () => { unlockAudio(); newGame(); };
$('btn-continue').onclick = () => { unlockAudio(); continueGame(); };
$('btn-how').onclick = howItWorks;
$('btn-chapters').onclick = async () => {
  const pick = await chooseChapter();
  if (pick === null || pick === undefined) return;
  unlockAudio();
  progress.started = true;
  saveProgress();
  show('game');
  runChapter(pick);
};
$('btn-menu').onclick = async () => {
  const v = await modal({
    title: 'Paused',
    actions: [{ label: 'Title screen', value: 'title' }, { label: 'Chapters', value: 'chapters' }, { label: 'Restart chapter', value: 'restart' }, { label: 'Resume', value: null, primary: true }],
  });
  if (v === 'title') { runToken++; dialog.cancel(); show('title'); }
  if (v === 'restart') runChapter(current.index);
  if (v === 'chapters') { const pick = await chooseChapter(); if (pick !== null && pick !== undefined) runChapter(pick); }
};
$('btn-sound').onclick = () => { setMuted(!isMuted()); renderSound(); unlockAudio(); sfx.click(); };
$('tab-camera').onclick = () => { setMode('camera'); if (!$('video').srcObject) startCamera(); };
$('tab-draw').onclick = () => setMode('draw');
$('clear-draw').onclick = clearDrawing;
$('teach-form').onsubmit = e => { e.preventDefault(); if (!$('teach').disabled) onTeach(); };
$('test').onclick = onTest;
$('command-form').onsubmit = e => { e.preventDefault(); if (!$('go').disabled) onCommand(); };
$('word').addEventListener('input', e => (e.target.dataset.auto = 'false'));
scene.onFrame = () => {
  const b = $('bubble');
  if (b.hidden) return;
  const a = scene.zibAnchor();
  b.style.left = `${a.x * 100}%`;
  b.style.top = `${a.y * 100}%`;
};

// ================= start =================
$('btn-menu').innerHTML = ICON.menu;
renderSound();
clearDrawing();
setMode('camera');
renderDictionary();
refreshButtons();
show('title');
loadVision(p => {
  if (p.status === 'progress' && p.file?.endsWith('.onnx')) $('vision-status').textContent = `Waking ZIBO’s eyes ${Math.round(p.progress)}%`;
}).then(() => {
  ui.visionReady = true;
  $('vision-status').textContent = 'Eyes ready';
  $('vision-status').className = 'pill ready';
  refreshButtons();
}).catch(e => {
  console.error(e);
  $('vision-status').textContent = 'Eyes offline';
  $('vision-status').className = 'pill error';
  toast('Couldn’t load ZIBO’s eyes. Check your internet connection and reload the page.', 'error');
});
