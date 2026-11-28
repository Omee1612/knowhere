// Draws the Brain Map: every taught example as a coloured dot, and a tested picture linked to its 3 nearest memories.
import { layout, nearestExamples } from './brainmap.js';

const PALETTE = ['#7fd6e0', '#f2c46d', '#8fd48a', '#e07a7a', '#a99cf0', '#e58fd0', '#f0965a', '#5fbfa0', '#6c9cff', '#e8e6f0'];
export const colorOf = (word, words) => PALETTE[Math.max(0, words.indexOf(word)) % PALETTE.length];

// lex: the lexicon; testEmb: the last tested picture's embedding (or null). Returns the neighbours it drew.
export function drawBrainMap(canvas, lex, testEmb = null) {
  const words = Object.keys(lex);
  const { points, test } = layout(lex, testEmb);
  const near = testEmb ? nearestExamples(testEmb, lex, 3) : [];

  const dpr = window.devicePixelRatio || 1;
  const cw = canvas.clientWidth || 300, ch = canvas.clientHeight || 210;
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, cw, ch);

  // grid, so the space reads as a map
  g.strokeStyle = 'rgba(107,107,156,0.25)'; g.lineWidth = 1;
  for (let x = 0; x <= cw; x += 30) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, ch); g.stroke(); }
  for (let y = 0; y <= ch; y += 30) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(cw, y + 0.5); g.stroke(); }

  if (!points.length) return { near, words };

  // same scale on both axes, so distances on the map are not stretched
  const all = test ? [...points.map(p => [p.x, p.y]), test] : points.map(p => [p.x, p.y]);
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const pad = 22, span = Math.max(maxX - minX, maxY - minY, 1e-6) || 1;
  const scale = Math.min((cw - 2 * pad) / span, (ch - 2 * pad) / span);
  const ox = cw / 2 - ((minX + maxX) / 2) * scale, oy = ch / 2 + ((minY + maxY) / 2) * scale;
  const at = ([x, y]) => [ox + x * scale, oy - y * scale];

  const isNear = p => near.some(n => n.word === p.word && n.index === p.index);
  const dotAt = (x, y, r, fill, ring) => {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = fill; g.fill();
    g.lineWidth = 2; g.strokeStyle = ring; g.stroke();
  };

  for (const p of points) { const [x, y] = at([p.x, p.y]); dotAt(x, y, 5, colorOf(p.word, words), '#05040c'); }

  if (test) {
    const [tx, ty] = at(test);
    g.font = '15px VT323, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const links = near.map((n, i) => {
      const p = points.find(q => q.word === n.word && q.index === n.index);
      const [x, y] = at([p.x, p.y]);
      const dist = Math.hypot(x - tx, y - ty);
      return { n, x, y, dist, angle: dist > 1 ? Math.atan2(y - ty, x - tx) : -Math.PI / 2 + i * 2.1 };
    });
    // Nearest memories usually sit in a tight clump, so labels go *beyond* each dot, fanned at least ~45° apart.
    const order = [...links].sort((a, b) => a.angle - b.angle);
    for (let k = 1; k < order.length; k++) order[k].angle = Math.max(order[k].angle, order[k - 1].angle + 0.8);
    for (const l of links) {
      g.setLineDash([4, 3]); g.strokeStyle = '#e8e6f0'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(tx, ty); g.lineTo(l.x, l.y); g.stroke(); g.setLineDash([]);
      const r = Math.max(l.dist + 18, 34);
      let lx = tx + Math.cos(l.angle) * r, ly = ty + Math.sin(l.angle) * r;
      const label = `${Math.round(l.n.score * 100)}%`, w = g.measureText(label).width + 6;
      lx = Math.min(Math.max(lx, w / 2), cw - w / 2); ly = Math.min(Math.max(ly, 8), ch - 8);
      g.fillStyle = '#05040c'; g.fillRect(lx - w / 2, ly - 8, w, 16);
      g.strokeStyle = colorOf(l.n.word, words); g.lineWidth = 1; g.strokeRect(lx - w / 2 + 0.5, ly - 7.5, w - 1, 15);
      g.fillStyle = '#e8e6f0'; g.fillText(label, lx, ly + 1);
    }
    for (const p of points.filter(isNear)) { const [x, y] = at([p.x, p.y]); dotAt(x, y, 6, colorOf(p.word, words), '#e8e6f0'); }
    // the tested picture: a big white dot with an amber halo
    g.beginPath(); g.arc(tx, ty, 11, 0, Math.PI * 2); g.fillStyle = 'rgba(242,196,109,0.3)'; g.fill();
    dotAt(tx, ty, 7, '#ffffff', '#f2c46d');
  }
  return { near, words };
}
