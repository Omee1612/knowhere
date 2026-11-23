// Story narration (bottom panel) and ZIBO's speech bubble, both with a typewriter effect.
import { sfx } from './audio.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function createDialog({ panel, who, text, next, bubble, bubbleText, filterZib = s => s }) {
  let skip = null, advance = null, gen = 0, hideTimer;

  function typeInto(el, str, voice) {
    return new Promise(resolve => {
      if (reduced.matches) { el.textContent = str; return resolve(); }
      el.textContent = '';
      let i = 0;
      const done = () => { clearInterval(id); el.textContent = str; skip = null; resolve(); };
      const id = setInterval(() => {
        el.textContent = str.slice(0, ++i);
        if (voice && i % 2) sfx.blip();
        if (i >= str.length) done();
      }, voice ? 48 : 20);
      skip = done;
    });
  }

  const press = () => (skip ? skip() : advance?.());
  panel.addEventListener('click', press);
  document.addEventListener('keydown', e => {
    if (panel.hidden || document.querySelector('.modal-backdrop')) return;
    if (e.target.closest?.('input, textarea, button, select')) return; // buttons fire their own click
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(); }
  });

  function showBubble(str) {
    clearTimeout(hideTimer);
    bubble.hidden = false;
    bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
    bubbleText.textContent = str;
  }

  async function play(lines = []) {
    const my = ++gen;
    if (!lines.length) return;
    panel.hidden = false;
    for (const line of lines) {
      const isZib = line.who === 'zib';
      const str = isZib ? filterZib(line.text) : line.text;
      who.textContent = isZib ? 'ZIBO' : 'Narrator';
      panel.classList.toggle('is-zib', isZib);
      next.hidden = true;
      if (isZib) showBubble(str); else bubble.hidden = true;
      await typeInto(text, str, isZib);
      if (my !== gen) return;
      next.hidden = false;
      next.focus({ preventScroll: true });
      await new Promise(r => (advance = () => { advance = null; r(); }));
      if (my !== gen) return;
    }
    panel.hidden = true;
    bubble.hidden = true;
  }

  async function say(str) {
    showBubble('');
    await typeInto(bubbleText, str, true);
    hideTimer = setTimeout(() => (bubble.hidden = true), 5000);
  }

  function cancel() {
    gen++;
    skip?.();
    advance?.();
    panel.hidden = true;
    bubble.hidden = true;
  }

  next.addEventListener('click', e => { e.stopPropagation(); press(); });
  return { play, say, cancel };
}
