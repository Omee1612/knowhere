// Teach the Alien: screens, story flow, teaching console and commands.
import { loadVision, embed } from './vision.js';
import { lexicon, words, teach, forget, forgetAll, rank } from './memory.js';
import { guardSpeech, checkCommand, objectiveMet, ACTIONS } from './rules.js';
import { say, understand } from './alien.js';
import { createScene } from './scene.js';
import { paintZib, ICONS, pixelSvg } from './sprites.js';
import { createDialog } from './dialog.js';
import { drawBrainMap, colorOf } from './brainview.js';
import { toUnit, createStrokes, render as renderStrokes } from './drawpad.js';
import { diagnose, compare } from './fixit.js';
import { testset, addTest, removeTest, clearTests, testCount, evaluate, record } from './accuracy.js';
import { sfx, isMuted, setMuted, unlockAudio, audioContext } from './audio.js';
import { speakLine, stopVoice, voiceLevel, isVoiceOn, setVoiceOn } from './alienvoice.js';
import { createMusic } from './music.js';
import { fluency, wordShare, FLUENT_AT } from './language.js';
import { CHAPTERS, PROLOGUE, SANDBOX, PARTS, SCENE_VOCAB, BROKEN, HALF, FIXED, shipBefore, repairsIn } from './story.js';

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
  onZibLine: text => voiceLine(text),
  zibBlips: () => !isVoiceOn() || isMuted(),
});
const ui = { locked: true, busy: false, visionReady: false, mode: 'camera', pen: '#111111' };
let current = null; // { ch, index, objectives, completing }
let runToken = 0;

function refreshButtons() {
  const off = ui.locked || ui.busy;
  $('teach').disabled = $('test').disabled = $('add-test').disabled = off || !ui.visionReady;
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

function renderVoice() {
  const b = $('btn-voice');
  b.hidden = !audioContext();
  b.innerHTML = ICON.chat;
  b.setAttribute('aria-pressed', isVoiceOn());
  b.setAttribute('aria-label', isVoiceOn() ? 'Mute ZIBO’s voice' : 'Unmute ZIBO’s voice');
  b.title = isVoiceOn() ? 'ZIBO’s voice: on (click to mute)' : 'ZIBO’s voice: muted'; 
}

// ================= music =================
const music = createMusic();
// Every time ZIBO speaks (story lines, replies, the voice sample): the synthesised voice, which re-checks the
// vocabulary guard itself, and the music ducks for exactly as long as the line lasts.
function voiceLine(text) {
  const plan = speakLine(text, words(), { ctx: audioContext(), muted: isMuted() });
  if (plan) music.duck(plan.total + 0.2);
  return plan;
}
function renderMusic() {
  const s = music.settings, b = $('btn-music');
  b.innerHTML = ICON.note;
  b.setAttribute('aria-pressed', s.on);
  b.setAttribute('aria-label', s.on ? 'Mute music' : 'Unmute music');
  b.title = s.on ? 'Music: on (click to mute)' : 'Music: muted';
  $('music-vol').value = Math.round(s.volume * 100);
  $('music-vol').disabled = !s.on || isMuted();
  $('music-vol').setAttribute('aria-valuetext', `${Math.round(s.volume * 100)}%`);
}
// Browsers only allow audio after the player interacts: the first click or key press starts the music.
function startMusic() {
  unlockAudio().then(() => { if (audioContext()?.state === 'running') { music.start(audioContext()); music.setMuted(isMuted()); music.setHidden(document.hidden); } });
}
for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, startMusic, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => music.setHidden(document.hidden)); // pause while the tab is hidden
$('btn-music').onclick = () => { music.setOn(!music.settings.on); renderMusic(); sfx.click(); };
$('music-vol').addEventListener('input', e => music.setVolume(e.target.value / 100));

function show(name) {
  for (const s of ['title', 'game', 'ending']) $(`${s}-screen`).hidden = s !== name;
  if (name === 'title') { renderTitle(); startTitleZib(); }
  if (name === 'game' && ui.mode === 'camera') startCamera(); // ask for the camera only once the game starts
  if (name !== 'game') stopCamera(); // no camera light on the title or ending screen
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
  clearTests();
  progress = freshProgress();
  progress.started = true;
  saveProgress();
  renderDictionary();
  updateAccuracy();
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
  closeFix();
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
      if (o.fixes) { current.ship[o.fixes] = FIXED; scene.repair(o.fixes); announceRepair(o.fixes, FIXED); }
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
  scene.react('success');
  for (const [part, level] of Object.entries(ch.fixes ?? {})) {
    if (level > current.ship[part]) announceRepair(part, level);
    current.ship[part] = Math.max(current.ship[part], level);
    scene.repair(part, level);
  }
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
    body: [repairedList(index), lessonBlock(ch.lesson)],
    actions: [{ label: `Chapter ${next.number}: ${next.title}  ▸`, value: true, primary: true }],
  });
  if (alive()) runChapter(index + 1);
}

// ================= ship repairs =================
const levelWord = level => (level === FIXED ? 'repaired' : 'half-repaired (online, not calibrated)');
function announceRepair(id, level) {
  const p = PARTS.find(x => x.id === id);
  toast(`${p.label} ${level === FIXED ? 'repaired' : 'online'}: ZIBO fixed the ${p.piece}!`, 'ok');
  music.sting();
  $('scene-desc').textContent = `The ship’s ${p.piece} is ${levelWord(level)}.`;
}
// "Repaired this chapter: …" for the chapter-complete card.
function repairedList(index) {
  const done = repairsIn(index);
  if (!done.length) return null;
  return h('p', { className: 'repaired-list' }, 'Ship repaired this chapter: ',
    ...done.flatMap((p, i) => [i ? ', ' : '', h('b', { textContent: `${p.label} (${p.piece})` }), p.level === HALF ? ' half-way' : '']));
}

// ================= rendering =================
function renderObjectives() {
  const list = current?.objectives ?? [];
  $('mission').hidden = current?.ch.sandbox || !list.length;
  const firstOpen = list.findIndex(o => !o.done);
  $('objectives').replaceChildren(...list.map((o, i) => {
    const check = h('span', { className: 'check' });
    if (o.done) check.innerHTML = ICON.check;
    return h('li', { className: o.done ? 'done' : i === firstOpen ? 'active' : '' }, check, h('span', { textContent: o.label, title: o.label }));
  }));
  // the mission strip shows one objective at a time, so say which step it is
  const doneN = list.filter(o => o.done).length;
  $('obj-count').textContent = list.length ? `${Math.min(doneN + 1, list.length)}/${list.length}` : '';
  $('objectives').title = list.map((o, i) => `${i + 1}. ${o.done ? '✓ ' : ''}${o.label}`).join(' · ');
  const state = ['broken', 'half', 'ok'], meaning = ['broken', 'online but not calibrated', 'fixed'];
  const levels = PARTS.map(p => current?.ship[p.id] ?? BROKEN);
  const fixedN = levels.filter(l => l === FIXED).length, halfN = levels.filter(l => l === HALF).length;
  $('ship-progress').replaceChildren('Ship ', h('b', { textContent: `${fixedN}/${PARTS.length}` }), ` repaired${halfN ? ` · ${halfN} half-way` : ''}`);
  $('ship-status').replaceChildren(...PARTS.map(p => {
    const level = current?.ship[p.id] ?? BROKEN;
    return h('span', { className: `part ${state[level]}`, textContent: p.label, title: `${p.label} (${p.piece}): ${meaning[level]}` });
  }));
}

function renderDictionary() {
  mapTest = null;
  renderBrainMap();
  renderLanguage();
  renderMindHint();
  const list = words();
  $('vocab-count').textContent = `${list.length} word${list.length === 1 ? '' : 's'}`;
  if (!list.length) return $('dictionary').replaceChildren(h('p', { className: 'empty', textContent: 'ZIBO doesn’t know any words yet.' }));
  $('dictionary').replaceChildren(...list.map(w => wordCard(w, true)));
}

// ================= brain map =================
let mapTest = null; // embedding of the last tested picture; cleared when the vocabulary changes (the map is refitted)
function renderBrainMap() {
  const total = words().reduce((s, w) => s + lexicon[w].length, 0);
  $('map-empty').hidden = total > 0;
  $('map-body').hidden = total === 0; // a short hint instead of an empty black box
  const { near, words: list } = drawBrainMap($('brain-map'), lexicon, mapTest);
  const n = total;
  $('map-count').textContent = n ? `${n} memor${n === 1 ? 'y' : 'ies'}` : '';
  const key = (color, label, cls = '') => { const i = h('i', { className: cls }); if (color) i.style.background = color; return h('span', { className: 'key' }, i, label); };
  $('map-legend').replaceChildren(...list.map(w => key(colorOf(w, list), w)), ...(mapTest ? [key(null, 'what ZIBO just saw', 'test')] : []));
  $('map-near').replaceChildren(...(near.length ? [h('span', { textContent: 'Nearest memories:' }), ...near.map(m => h('span', {}, h('b', { textContent: m.word }), ` #${m.index + 1} · ${Math.round(m.score * 100)}%`))] : []));
  $('brain-map').setAttribute('aria-label', !n ? 'ZIBO’s brain map is empty: teach it a word first.'
    : `ZIBO’s brain map: ${n} taught pictures of ${list.join(', ')}.${near.length ? ` The tested picture is closest to ${near.map(m => `${m.word} (${Math.round(m.score * 100)}%)`).join(', ')}.` : ''}`);
}
new ResizeObserver(() => renderBrainMap()).observe($('brain-map'));

// ================= accuracy meter =================
const taughtCount = () => words().reduce((s, w) => s + lexicon[w].length, 0);
// Re-score the whole test set with the same "sure" rule as "What is this?". addPoint: also add a dot to the chart.
function updateAccuracy(addPoint = false) {
  const result = evaluate(testset.tests, lexicon, isSure);
  if (addPoint) record(taughtCount(), result);
  renderAccuracy(result);
}

function renderAccuracy(r) {
  const n = r.total;
  $('acc-count').textContent = n ? `${n} test picture${n === 1 ? '' : 's'}` : '';
  if (!n) return $('accuracy').replaceChildren(h('p', { className: 'panel-empty', textContent: 'Mark a few pictures with “+ Test” to see how often ZIBO gets them right.' }));
  const pct = Math.round(r.accuracy * 100);
  $('accuracy').replaceChildren(
    h('div', { className: 'acc-head' }, h('span', { className: 'acc-big', textContent: `${pct}%` }), h('span', { className: 'acc-sub', textContent: `${r.correct} of ${n} test pictures right · “???” counts as wrong` })),
    accuracyChart(testset.history),
    testTiles(h('div', { className: 'acc-tests' }, ...r.results.map(t => {
      const ex = testset.tests[t.word][t.index];
      const x = h('button', { className: 'x', type: 'button', innerHTML: ICON.close, title: `Remove this test picture of “${t.word}”` });
      x.setAttribute('aria-label', `Remove test picture ${t.index + 1} of ${t.word}`);
      x.onclick = () => { removeTest(t.word, t.index); updateAccuracy(true); };
      return h('figure', { className: `acc-test ${t.ok ? 'ok' : 'bad'}`, title: `Test “${t.word}”: ZIBO said “${t.guess}” (best ${Math.round(t.score * 100)}%)` },
        h('img', { src: ex.thumb, alt: `Test picture of ${t.word}` }), h('span', { className: 'mark' }, `${t.word} → `, h('b', { textContent: t.guess })), x);
    })), r));
}
// The test pictures sit behind their own small toggle, so the meter stays compact; it remembers if you opened it.
let testTilesOpen = false;
function testTiles(grid, r) {
  const wrong = r.total - r.correct;
  const box = h('details', { className: 'acc-tests-wrap', open: testTilesOpen },
    h('summary', { textContent: `Test pictures (${r.total}${wrong ? `, ${wrong} wrong` : ''})` }), grid);
  box.addEventListener('toggle', () => (testTilesOpen = box.open));
  return box;
}

// A small line chart: accuracy (0–100%) after each update. Single series in the game's green; hover a dot for details.
function accuracyChart(history) {
  const W = 300, H = 96, L = 30, R = 10, T = 10, B = 18;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text != null) e.textContent = text; return e; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img' });
  const xAt = i => history.length < 2 ? L + (W - L - R) / 2 : L + i * (W - L - R) / (history.length - 1);
  const yAt = a => T + (1 - a) * (H - T - B);
  for (const a of [0, 0.5, 1]) {
    svg.append(el('line', { x1: L, x2: W - R, y1: yAt(a), y2: yAt(a), stroke: 'rgba(107,107,156,0.35)', 'stroke-width': 1 }));
    svg.append(el('text', { x: L - 4, y: yAt(a) + 4, 'text-anchor': 'end' }, `${a * 100}%`));
  }
  svg.append(el('text', { x: W - R, y: H - 3, 'text-anchor': 'end' }, 'each dot = re-check after a change →'));
  const tip = h('div', { className: 'acc-tip', hidden: true });
  const wrap = h('div', { className: 'acc-chart' }, svg, tip);
  if (!history.length) { svg.setAttribute('aria-label', 'No accuracy history yet.'); return wrap; }
  const pts = history.map((p, i) => [xAt(i), yAt(p.correct / p.total)]);
  if (pts.length > 1) svg.append(el('polyline', { points: pts.map(p => p.join(',')).join(' '), fill: 'none', stroke: '#8fd48a', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
  history.forEach((p, i) => {
    const changed = i > 0 && history[i - 1].total !== p.total; // the test set itself changed here, not just ZIBO
    svg.append(el('circle', { cx: pts[i][0], cy: pts[i][1], r: 4, fill: changed ? '#05040c' : '#8fd48a', stroke: changed ? '#8fd48a' : '#05040c', 'stroke-width': 2 }));
    const hit = el('circle', { cx: pts[i][0], cy: pts[i][1], r: 10, fill: 'transparent' });
    const text = `${Math.round(p.correct / p.total * 100)}% · ${p.correct}/${p.total} tests · after ${p.taught} taught example${p.taught === 1 ? '' : 's'}${changed ? ' · test set changed' : ''}`;
    hit.addEventListener('pointerenter', () => { tip.textContent = text; tip.hidden = false; const fx = pts[i][0] / W; tip.style.left = `${fx * 100}%`; tip.style.setProperty('--ax', fx > 0.65 ? '-100%' : fx < 0.35 ? '0%' : '-50%'); tip.style.top = `${pts[i][1] / H * 100}%`; });
    hit.addEventListener('pointerleave', () => (tip.hidden = true));
    svg.append(hit);
  });
  const last = history.at(-1);
  svg.setAttribute('aria-label', `Accuracy over ${history.length} re-checks, from ${Math.round(history[0].correct / history[0].total * 100)}% to ${Math.round(last.correct / last.total * 100)}%.`);
  return wrap;
}

async function onAddTest() {
  const input = $('word');
  const word = input.value.trim().toLowerCase();
  if (!/^[a-z]{1,20}$/.test(word)) { toast('Name the test picture first, like “cup”.', 'warn'); input.focus(); return; }
  await work(async () => {
    const img = grab();
    $('viewport').classList.add('scanning');
    let emb;
    try { emb = await embed(img); } finally { $('viewport').classList.remove('scanning'); }
    addTest(word, emb, thumbOf(img));
    updateAccuracy(true);
    sfx.click();
    scene.setMood('idle');
    const k = testset.tests[word].length;
    toast(`Saved a test picture of “${word}” (${k} for this word). ZIBO didn’t learn from it.`, 'ok');
    input.dataset.auto = 'false';
  });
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
      updateAccuracy(true);
      renderQuick();
      toast(`ZIBO forgot “${w}”.`);
    };
    card.append(x);
  }
  return card;
}

// The top-3 similarity bars, with the yellow "sure" line. Shared by ZIBO's mind and the Fix it before/after.
function rankList(ranks) {
  return h('ul', { className: 'ranks', ariaLabel: 'How similar it looked to each word' }, ...ranks.slice(0, 3).map(r => {
    const pct = Math.max(0, Math.round(r.score * 100));
    const meter = h('div', { className: `meter${r.score < THRESHOLD ? ' below' : ''}` }, h('span'), h('i'));
    meter.firstChild.style.width = `${pct}%`;
    meter.lastChild.style.left = `${THRESHOLD * 100}%`;
    return h('li', {}, h('span', { textContent: r.word }), meter, h('span', { textContent: `${pct}%` }));
  }));
}
const verdictText = (ranks, sure) => (sure ? `ZIBO thinks: “${ranks[0].word}”` : 'ZIBO isn’t sure: “???”');

function renderMind(seen, ranks, sure, emb) {
  const top = ranks[0];
  const fig = (src, cap) => h('figure', {}, h('img', { src, alt: cap }), cap);
  const d = diagnose(ranks, sure, expectedWord());
  const fixBtn = h('button', { type: 'button', className: `btn btn-sm ${d.failed ? 'btn-primary' : 'btn-ghost'}`, textContent: d.failed ? 'Fix it' : 'Wrong? Fix it' });
  fixBtn.onclick = () => startFix({ emb, thumb: seen, ranks, sure, word: d.word });
  $('mind').replaceChildren(
    h('div', { className: 'mind-compare' }, fig(seen, 'What ZIBO saw'), h('span', { className: 'arrow', textContent: '→' }), fig(top.example.thumb, `Closest memory: “${top.word}”`)),
    h('p', { className: `verdict ${sure ? 'ok' : 'unsure'}`, textContent: verdictText(ranks, sure) }),
    rankList(ranks),
    h('div', { className: 'mind-actions' }, fixBtn));
}
// Before the first "What is this?", ZIBO's mind shows what to do next instead of an empty box.
function renderMindHint() {
  const hint = $('mind-empty');
  if (hint) hint.textContent = words().length ? 'Ask “What is this?” to look inside ZIBO’s head.' : 'Teach ZIBO a word, then ask “What is this?”';
}

// ================= fix it =================
// After a failed test: keep that exact picture, let the player teach more examples, and re-run it after each one.
let fix = null; // { emb, thumb, before: { ranks, sure }, target, added, after }
const expectedWord = () => current?.objectives.find(o => !o.done && o.type === 'recognize')?.word ?? null;

function startFix({ emb, thumb, ranks, sure, word }) {
  fix = { emb, thumb, before: { ranks, sure }, target: word, added: 0, after: null };
  const input = $('word');
  input.value = word;
  input.dataset.auto = 'false';
  renderFix();
  $('fix').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  input.focus();
  input.select(); // easy to type over if the prefilled word is wrong
  sfx.click();
}

function closeFix() { fix = null; $('fix').hidden = true; $('fix').replaceChildren(); }

// Re-run the saved picture against what ZIBO knows now.
function rerunFix(word) {
  fix.target = word;
  fix.added++;
  const ranks = rank(fix.emb);
  const wasFixed = fix.after && compare(fix.before, fix.after, fix.target).fixed;
  fix.after = { ranks, sure: isSure(ranks) };
  if (!wasFixed && compare(fix.before, fix.after, word).fixed) scene.react('success');
  renderFix();
  mapTest = fix.emb; // show the re-run picture on the brain map too
  renderBrainMap();
}

function renderFix() {
  if (!fix) return closeFix();
  const col = (title, state, img) => h('div', { className: 'fix-col' }, h('h4', { textContent: title }), h('img', { src: img, alt: 'The picture ZIBO failed on' }),
    h('p', { className: `verdict ${state.sure ? 'ok' : 'unsure'}`, textContent: state.sure ? `“${state.ranks[0].word}”` : '“???”' }), rankList(state.ranks));
  const after = fix.after
    ? col(`After +${fix.added} example${fix.added === 1 ? '' : 's'}`, fix.after, fix.thumb)
    : h('div', { className: 'fix-col pending', textContent: `Teach ZIBO “${fix.target}” with the Teach button. This same picture is re-tested automatically after each example.` });
  let result = null;
  if (fix.after) {
    const c = compare(fix.before, fix.after, fix.target);
    const change = c.newWord ? `“${fix.target}” was a new word, now ${c.afterPct}%` : `“${fix.target}” went ${c.beforePct}% → ${c.afterPct}%`;
    result = h('p', { className: `fix-result ${c.fixed ? 'ok' : 'not'}`, textContent: c.fixed
      ? `Fixed! ZIBO now says “${fix.target}” for this picture (${change}). Now check with a picture it hasn’t seen: a fair test uses new examples.`
      : `Not fixed yet: ${change}. Try an example that looks more like this picture, or a different angle.` });
  }
  const done = h('button', { type: 'button', className: 'btn btn-ghost btn-sm', textContent: 'Done' });
  done.onclick = closeFix;
  $('fix').hidden = false;
  $('fix').replaceChildren(...[
    h('h3', { id: 'fix-h' }, 'Fix it', h('span', { className: 'count', textContent: `teaching “${fix.target}”` })),
    h('p', { className: 'fix-intro' }, 'ZIBO got this picture wrong. Add examples of the right word with ', h('b', { textContent: 'Teach' }), ', and watch the same test change.'),
    h('div', { className: 'fix-compare' }, col('Before', fix.before, fix.thumb), after),
    result,
    h('div', { className: 'fix-actions' }, done)].filter(Boolean));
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

// The camera only runs while Camera is selected: Draw stops it (the light goes off) and Camera starts it again.
let cameraReq = 0;
async function startCamera() {
  if ($('video').srcObject) return;
  const req = ++cameraReq;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no getUserMedia'), { name: 'NoMediaDevices' });
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
    if (req !== cameraReq || ui.mode !== 'camera') { stream.getTracks().forEach(t => t.stop()); return; } // switched to Draw meanwhile
    $('video').srcObject = stream;
    // camera unplugged or taken away mid-game: fall back to Draw instead of showing a frozen frame
    stream.getVideoTracks().forEach(t => t.addEventListener('ended', () => {
      if ($('video').srcObject !== stream) return;
      setMode('draw');
      toast('The camera stopped, so ZIBO switched to the Draw pad. Everything it learned is still here.', 'warn');
    }));
  } catch (e) {
    if (req !== cameraReq) return;
    setMode('draw');
    toast(cameraProblem(e), 'warn');
  }
}

// A clear message for each way the camera can fail. Taught words are never touched by any of this.
function cameraProblem(e) {
  const keep = ' Switched to Draw, and everything ZIBO learned is kept.';
  if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') return 'Camera access is blocked.' + keep + ' To use the camera, allow it in your browser’s site settings, then press Camera.';
  if (e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError') return 'No camera was found.' + keep;
  if (e?.name === 'NotReadableError' || e?.name === 'AbortError') return 'The camera is busy in another app.' + keep + ' Close that app, then press Camera.';
  if (e?.name === 'NoMediaDevices') return 'This browser can’t use the camera here (it needs https or localhost).' + keep;
  return 'The camera couldn’t start.' + keep;
}

function stopCamera() {
  cameraReq++; // also cancels a camera request that hasn't answered yet
  const v = $('video');
  v.srcObject?.getTracks().forEach(t => t.stop());
  v.srcObject = null;
}

function setMode(m) {
  ui.mode = m;
  $('video').hidden = m !== 'camera';
  $('draw').hidden = $('draw-tools').hidden = m !== 'draw';
  $('tab-camera').setAttribute('aria-selected', m === 'camera');
  $('tab-draw').setAttribute('aria-selected', m === 'draw');
  if (m === 'draw') { stopCamera(); sizePad(); } else if (!$('game-screen').hidden) startCamera();
}

// The image CLIP sees: the drawing in Draw mode, the (centre-cropped) camera frame in Camera mode.
function grab() {
  const ctx = capture.getContext('2d');
  if (ui.mode === 'camera') {
    const v = $('video');
    if (!v.srcObject || !v.videoWidth) throw Object.assign(new Error('The camera isn’t ready yet. Try again, or switch to Draw.'), { hint: true });
    const s = Math.min(v.videoWidth, v.videoHeight);
    ctx.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, 224, 224);
  } else {
    if (strokes.isBlank()) throw Object.assign(new Error('Draw something first, then press the button again.'), { hint: true });
    renderStrokes(ctx, 224, 224, strokes.strokes); // drawn fresh at 224 x 224: white background, sharp strokes
  }
  return capture;
}

function thumbOf(canvas) {
  small.getContext('2d').drawImage(canvas, 0, 0, 48, 48);
  return small.toDataURL('image/png');
}

// ---- the Draw pad ----
const pad = $('draw'), dctx = pad.getContext('2d');
const strokes = createStrokes();
function repaint() {
  renderStrokes(dctx, pad.width, pad.height, strokes.strokes);
  $('undo-draw').disabled = !strokes.canUndo();
  $('clear-draw').disabled = strokes.isBlank();
}
// Match the canvas's internal pixels to its on-screen size (x screen density, up to 2), so lines are crisp.
// Strokes are stored as fractions of the pad, so resizing just redraws them.
function sizePad() {
  if (pad.hidden || !pad.clientWidth) return repaint();
  const w = Math.round(pad.clientWidth * Math.min(2, devicePixelRatio || 1));
  if (pad.width !== w || pad.height !== w) pad.width = pad.height = w;
  repaint();
}
new ResizeObserver(sizePad).observe(pad);
const unitOf = e => {
  const r = pad.getBoundingClientRect();
  return toUnit(e.clientX, e.clientY, r, { left: pad.clientLeft, top: pad.clientTop }, { w: pad.clientWidth, h: pad.clientHeight });
};
let activePointer = null;
pad.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (activePointer !== null) return; // one finger or pen at a time
  activePointer = e.pointerId;
  try { pad.setPointerCapture(e.pointerId); } catch { /* pointer already gone: the stroke still works inside the pad */ }
  strokes.begin(ui.pen, unitOf(e)); // a tap on its own makes a dot
  repaint();
  e.preventDefault();
});
pad.addEventListener('pointermove', e => {
  if (e.pointerId !== activePointer) return;
  // the browser batches fast movements: use every in-between point for smooth lines
  const events = e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e];
  strokes.add(...events.map(unitOf));
  repaint();
});
const endStroke = e => { if (e.pointerId !== activePointer) return; activePointer = null; strokes.end(); repaint(); };
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(ev, endStroke); // never a stuck pen
const clearDrawing = () => { strokes.clear(); repaint(); };
const undoDrawing = () => { strokes.undo(); repaint(); };
pad.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undoDrawing(); } });

const PENS = [['black', '#111111'], ['red', '#d42a3c'], ['blue', '#1f5ae0'], ['green', '#139a55'], ['yellow', '#c98f00']]; // all dark enough to read on white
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
  catch (e) {
    if (e.hint) { toast(e.message, 'warn'); scene.setMood('idle'); return; } // guidance for the player, not a failure
    console.error(e); toast(e.message || 'Something went wrong.', 'error'); scene.setMood('idle');
  }
  finally {
    ui.busy = false;
    refreshButtons();
  }
}

// ================= evolving language: live counter =================
let lastLine = '', lastCount = null;
function renderLanguage() {
  music.setWords(words().length); // more words, more music layers
  const list = words(), n = list.length, f = fluency(list);
  $('lang-count').textContent = n;
  $('lang-unit').textContent = n === 1 ? 'word' : 'words';
  $('lang-fill').style.width = `${Math.round(f * 100)}%`;
  const said = lastLine ? ` Last thing ZIBO said: “${lastLine}” (${Math.round(wordShare(lastLine, list) * 100)}% real words).` : '';
  const stage = f >= 1 ? 'fluent: no more babbling' : f >= 0.5 ? 'mixing words into its alien noises' : n ? 'mostly alien noises' : 'only alien noises';
  $('lang').title = `ZIBO knows ${n} word${n === 1 ? '' : 's'}: ${stage}. Fluent at ${FLUENT_AT} words.${said}`;
  $('lang').setAttribute('aria-label', $('lang').title);
  if (lastCount !== null && n > lastCount) { const el = $('lang'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  lastCount = n;
}

// about: the concepts this reply is about. Taught ones come out as words, unknown ones as alien noises (offline);
// Gemini gets the same idea as a prompt hint. Either way the vocabulary guard is the last step before ZIBO speaks.
async function zibSays(situation, about = [], mood = 'idle') {
  const { text, online } = await say(`You are a tiny alien who crash-landed on Earth. ${situation}`, words(), { about, mood });
  setOnline(online);
  const g = guardSpeech(text, words());
  const line = g.ok ? text : g.text; // keep "?" / "…" endings when every word is allowed, like the story lines
  lastLine = line;
  renderLanguage();
  await dialog.say(line);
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
    updateAccuracy(true);
    bump('examples');
    scene.react('learned');
    renderDictionary();
    renderQuick();
    const n = lexicon[word].length;
    toast(`ZIBO learned “${word}” · ${n} example${n === 1 ? '' : 's'}`, 'ok');
    input.dataset.auto = 'false';
    if (fix) rerunFix(word);
    await zibSays(`The human just taught you the word "${word}". React with excitement, using it.`, [word], 'happy');
  });
  checkObjectives({ type: 'teach', word });
  // A fixed re-run deliberately does NOT count for the mission: the player may have taught that very picture,
  // and a fair test needs a picture ZIBO hasn't learned from. They confirm with a fresh "What is this?".
}

async function onTest() {
  if (!words().length) { toast('ZIBO doesn’t know any words yet. Teach it first!', 'warn'); return; }
  let ev = null;
  await work(async () => {
    const img = grab();
    const seen = thumbOf(img);
    $('viewport').classList.add('scanning');
    let emb;
    try { emb = await embed(img); } finally { $('viewport').classList.remove('scanning'); }
    const ranks = rank(emb);
    const top = ranks[0], sure = isSure(ranks);
    bump('tests');
    renderMind(seen, ranks, sure, emb);
    mapTest = emb;
    renderBrainMap();
    // "???" → confused; a sure answer the mission agrees with (or free play) → success; sure but not what the mission wanted → just pleased
    const verdict = diagnose(ranks, sure, expectedWord());
    if (!sure) { scene.react('confused'); toast('ZIBO isn’t sure. Try another angle, or teach it more examples.', 'warn'); }
    else if (!verdict.failed) scene.react('success');
    else scene.setMood('happy', 2200);
    await zibSays(sure ? `You look at an object and think it is a "${top.word}". Say so.` : 'You look at an object you do not recognise. Show confusion.',
      sure ? [top.word] : ['unknown thing'], sure ? 'happy' : 'confused');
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
      await zibSays('The human said something you do not understand. Show confusion.', check.unknown ?? ['instruction'], 'confused');
      return;
    }
    const { action, object, color } = check.command;
    const item = scene.find(check.command);
    if (!item) {
      scene.confused();
      toast(`There’s no ${[color, object].filter(Boolean).join(' ')} in the yard.`, 'warn');
      await zibSays(`You look for a ${object} but cannot find one. Show confusion.`, [color, object].filter(Boolean), 'confused');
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
      await zibSays('You did what the human said, but the ship spat it back out. You feel sad.', [item.name, 'ship'], 'sad');
    } else {
      scene.setMood('happy', 2000);
      if (outcome === 'play') await zibSays(`You just ${action === 'take' ? 'carried' : 'pushed'} a ${item.name}. You are proud.`, [item.color, item.name], 'happy');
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
$('btn-sound').onclick = () => { setMuted(!isMuted()); if (isMuted()) stopVoice(); music.setMuted(isMuted()); renderSound(); renderMusic(); unlockAudio(); sfx.click(); };
$('btn-voice').onclick = async () => {
  setVoiceOn(!isVoiceOn());
  renderVoice();
  sfx.click();
  await unlockAudio(); // this click is a user gesture, so the AudioContext may start now
  if (isVoiceOn()) voiceLine('meep blip!'); // a short sample so the player hears it
};
$('tab-camera').onclick = () => setMode('camera');
$('tab-draw').onclick = () => setMode('draw');
$('clear-draw').onclick = clearDrawing;
$('undo-draw').onclick = undoDrawing;
$('teach-form').onsubmit = e => { e.preventDefault(); if (!$('teach').disabled) onTeach(); };
$('test').onclick = onTest;
$('add-test').onclick = () => { if (!$('add-test').disabled) onAddTest(); };
$('command-form').onsubmit = e => { e.preventDefault(); if (!$('go').disabled) onCommand(); };
$('word').addEventListener('input', e => (e.target.dataset.auto = 'false'));
scene.onFrame = () => {
  const b = $('bubble');
  if (b.hidden) return;
  const a = scene.zibAnchor();
  b.style.left = `${a.x * 100}%`;
  b.style.top = `${a.y * 100}%`;
};

// ================= panels =================
// "?" buttons show a panel's explanation without opening/closing the panel itself.
for (const b of document.querySelectorAll('.help-btn')) {
  b.addEventListener('click', e => {
    e.preventDefault(); e.stopPropagation(); // it sits inside the panel's header, which would otherwise toggle the panel
    const help = $(b.getAttribute('aria-controls')), open = help.hidden;
    help.hidden = !open;
    b.setAttribute('aria-expanded', open);
    if (open) b.closest('details').open = true;
  });
}
// Collapsed panels stay collapsed after a reload.
const PANELS = 'alien-panels-v1';
const panelState = (() => { try { return JSON.parse(localStorage.getItem(PANELS)) ?? {}; } catch { return {}; } })();
for (const d of document.querySelectorAll('details.panel')) {
  if (d.dataset.key in panelState) d.open = panelState[d.dataset.key];
  d.addEventListener('toggle', () => {
    panelState[d.dataset.key] = d.open;
    try { localStorage.setItem(PANELS, JSON.stringify(panelState)); } catch { /* optional */ }
    if (d.open && d.id === 'panel-map') renderBrainMap(); // redraw at its real size once visible again
  });
}

// ================= start =================
$('btn-menu').innerHTML = ICON.menu;
renderSound();
renderVoice();
renderMusic();
music.setWords(words().length);
scene.setTalkSource(voiceLevel);
setMode('camera');
renderDictionary();
updateAccuracy();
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
