// The Draw pad's logic: strokes kept as data (so they can be undone and redrawn sharply at any size).
// Pure apart from render(), which only uses a 2D context it is given. Tested in test/drawpad.test.js.

export const LINE = 0.045; // stroke width as a fraction of the pad's width: thick enough for CLIP to see clearly

// Where a pointer is on the pad, as 0..1 of the drawable area. Uses the element's real on-screen box,
// so it stays right whatever the canvas's internal size, CSS size, border, page zoom or scroll.
// rect: getBoundingClientRect(); border: { left, top } (clientLeft/clientTop); inner: { w, h } (clientWidth/Height).
export function toUnit(clientX, clientY, rect, border = { left: 0, top: 0 }, inner = { w: rect.width, h: rect.height }) {
  return [(clientX - rect.left - border.left) / inner.w, (clientY - rect.top - border.top) / inner.h];
}

// Stroke history with undo. Clear can be undone too (it remembers what was cleared).
export function createStrokes() {
  let strokes = [], current = null, cleared = null;
  return {
    get strokes() { return strokes; },
    get drawing() { return current !== null; },
    begin(color, point, width = LINE) { cleared = null; current = { color, width, points: [point] }; strokes.push(current); },
    add(...points) { if (current) current.points.push(...points); },
    end() { current = null; },
    undo() {
      if (current) current = null;
      if (strokes.length) { strokes.pop(); return true; }
      if (cleared) { strokes = cleared; cleared = null; return true; }
      return false;
    },
    clear() { current = null; if (strokes.length) cleared = strokes; strokes = []; },
    canUndo() { return strokes.length > 0 || !!cleared; },
    isBlank() { return strokes.length === 0; },
  };
}

// Smooth path through the points: quadratic curves via the midpoints between samples (no sharp corners).
// Returns drawing commands, so the maths can be tested without a canvas.
export function pathFor(points) {
  if (points.length === 1) return [['dot', ...points[0]]];
  if (points.length === 2) return [['move', ...points[0]], ['line', ...points[1]]];
  const cmds = [['move', ...points[0]]];
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i], [nx, ny] = points[i + 1];
    cmds.push(['curve', x, y, (x + nx) / 2, (y + ny) / 2]);
  }
  cmds.push(['line', ...points.at(-1)]);
  return cmds;
}

// Paint everything: solid white first (never transparent), then every stroke, round-capped.
export function render(ctx, w, h, strokes) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of strokes) {
    const lw = s.width * w;
    ctx.strokeStyle = ctx.fillStyle = s.color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (const [op, a, b, c, d] of pathFor(s.points)) {
      if (op === 'dot') { ctx.arc(a * w, b * h, lw / 2, 0, Math.PI * 2); ctx.fill(); }
      else if (op === 'move') ctx.moveTo(a * w, b * h);
      else if (op === 'line') ctx.lineTo(a * w, b * h);
      else ctx.quadraticCurveTo(a * w, b * h, c * w, d * h);
    }
    if (s.points.length > 1) ctx.stroke();
  }
  ctx.restore();
}
