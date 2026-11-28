// Brain Map math: squash ZIBO's 512-number memories down to 2D with PCA, computed right here in the browser.
// Pure functions (no DOM), so test/brainmap.test.js can check them in Node.

const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const norm = a => Math.sqrt(dot(a, a));

// Top principal direction of the centred rows X, orthogonal to `avoid`. Power iteration on XᵀX, never forming the d×d matrix.
function topDirection(X, d, avoid = []) {
  let v = Array.from({ length: d }, (_, i) => 1 / (i + 1)); // fixed start, so the map is the same every time
  for (let it = 0; it < 200; it++) {
    const next = new Array(d).fill(0);
    for (const x of X) { const s = dot(x, v); for (let i = 0; i < d; i++) next[i] += s * x[i]; }
    for (const u of avoid) { const s = dot(next, u); for (let i = 0; i < d; i++) next[i] -= s * u[i]; }
    const n = norm(next);
    if (n < 1e-12) return new Array(d).fill(0); // no spread left in any direction
    const prev = v;
    v = next.map(x => x / n);
    if (Math.abs(Math.abs(dot(v, prev)) - 1) < 1e-10) break;
  }
  // PCA signs are arbitrary: pin them so dots don't flip sides when one example is added
  let big = 0;
  for (let i = 1; i < d; i++) if (Math.abs(v[i]) > Math.abs(v[big])) big = i;
  return v[big] < 0 ? v.map(x => -x) : v;
}

// Fit a 2D PCA to the vectors. Returns project(v) -> [x, y], so new pictures land on the same map.
export function pca2(vectors) {
  const d = vectors[0]?.length ?? 0;
  const mean = new Array(d).fill(0);
  for (const v of vectors) for (let i = 0; i < d; i++) mean[i] += v[i] / vectors.length;
  const X = vectors.map(v => v.map((x, i) => x - mean[i]));
  const c1 = topDirection(X, d);
  const c2 = topDirection(X, d, norm(c1) ? [c1] : []);
  const project = v => { const c = v.map((x, i) => x - mean[i]); return [dot(c, c1), dot(c, c2)]; };
  return { mean, components: [c1, c2], project };
}

// The k taught examples closest to emb (cosine), across every word — the "neighbours" lines on the map.
export function nearestExamples(emb, lex, k = 3) {
  const cos = (a, b) => dot(a, b) / (norm(a) * norm(b));
  return Object.entries(lex)
    .flatMap(([word, examples]) => examples.map((example, index) => ({ word, index, example, score: cos(emb, example.emb) })))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

// Every taught example as a point on the map, plus (optionally) where a tested picture lands.
export function layout(lex, testEmb = null) {
  const points = Object.entries(lex).flatMap(([word, examples]) => examples.map((ex, index) => ({ word, index, emb: ex.emb })));
  if (!points.length) return { points: [], test: null };
  const { project } = pca2(points.map(p => p.emb));
  for (const p of points) [p.x, p.y] = project(p.emb);
  return { points, test: testEmb ? project(testEmb) : null };
}
