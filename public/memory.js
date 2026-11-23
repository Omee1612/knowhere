// The alien's memory: every taught word keeps its example embeddings (and a tiny thumbnail for Brain View).
const STORE = 'alien-lexicon-v1';

export const lexicon = load(); // { word: [{ emb: number[], thumb: dataURL }] }

function load() {
  try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; }
}

function save() {
  try { localStorage.setItem(STORE, JSON.stringify(lexicon)); } catch (e) { console.warn('Could not save the vocabulary', e); }
}

export const words = () => Object.keys(lexicon);

export function teach(word, emb, thumb) {
  (lexicon[word] ??= []).push({ emb, thumb });
  save();
}

export function forget(word) {
  delete lexicon[word];
  save();
}

export function forgetAll() {
  for (const w of words()) delete lexicon[w];
  save();
}

export function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

// Every taught word, scored by its closest example, best first. The alien only "knows" what is in its lexicon.
export function rank(emb, lex = lexicon) {
  return Object.entries(lex)
    .map(([word, examples]) => {
      let example = null, score = -1;
      for (const ex of examples) { const s = cosine(emb, ex.emb); if (s > score) { score = s; example = ex; } }
      return { word, score, example };
    })
    .filter(r => r.example)
    .sort((a, b) => b.score - a.score);
}

export const nearest = (emb, lex = lexicon) => rank(emb, lex)[0] ?? { word: null, score: -1, example: null };
