// Serves the game and relays the alien's speech/command requests to Gemini,
// so the API key never reaches the browser. No npm dependencies needed.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { guardSpeech, NOISES, ACTIONS } from './public/rules.js';

try { process.loadEnvFile(); } catch { /* .env is optional: no key = offline alien */ }

const PORT = Number(process.env.PORT) || 3000;
const KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';
const PUBLIC = join(import.meta.dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

async function gemini(system, user, json = false) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { temperature: json ? 0 : 0.9, ...(json && { responseMimeType: 'application/json' }) },
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.map(p => p.text ?? '').join('') ?? '';
}

// fluency 0..1: how far ZIBO's language has evolved. Low = mostly alien sounds, high = mostly taught words.
const speechPrompt = (words, fluency = 1) =>
  `You are ZIBO, a small friendly alien who is learning human words. ` +
  `You may ONLY use these words: ${words.length ? words.join(', ') : '(none yet)'}; plus the alien sounds ${NOISES.join(', ')}. ` +
  `Your language is still evolving: about ${Math.round((1 - fluency) * 100)}% of what you say should be alien sounds, and use an alien sound for anything you have no word for. ` +
  `Reply with 1 to 6 words, nothing else. Using any other word is forbidden.`;

const COMMAND_PROMPT =
  `Turn the player's instruction for an alien into JSON: {"action": string|null, "object": string|null, "color": string|null}. ` +
  `"action" must be one of ${ACTIONS.join(', ')} (map synonyms like grab->take, shove->push) or null. ` +
  `"object" and "color" must be single lowercase words copied exactly from the instruction, or null. Never invent or translate them.`;

// Trust boundary: everything from the browser is checked before it reaches the model.
const cleanWords = w => (Array.isArray(w) ? w.filter(x => typeof x === 'string' && /^[a-z]{1,20}$/.test(x)).slice(0, 200) : []);
const cleanText = t => (typeof t === 'string' ? t.slice(0, 300) : '');
const cleanFluency = f => (Number.isFinite(f) ? Math.min(1, Math.max(0, f)) : 1);

async function readBody(req) {
  let s = '';
  for await (const chunk of req) {
    s += chunk;
    if (s.length > 100_000) throw Object.assign(new Error('body too large'), { status: 413 });
  }
  try { return JSON.parse(s || '{}'); } catch { throw Object.assign(new Error('bad json'), { status: 400 }); }
}

async function api(req, res) {
  if (!KEY) return send(res, 503, { error: 'no-key' });
  const body = await readBody(req);
  const words = cleanWords(body.words);

  if (req.url === '/api/say') {
    const situation = cleanText(body.situation) || 'Say hello.';
    const fluency = cleanFluency(body.fluency);
    let guard = guardSpeech(await gemini(speechPrompt(words, fluency), situation), words);
    let retried = false;
    if (!guard.ok) { // models sometimes slip in forbidden words: retry once, then the guard swaps them for noises
      retried = true;
      guard = guardSpeech(await gemini(speechPrompt(words, fluency) + ' Your last reply broke the rule. Use ONLY the allowed words.', situation), words);
    }
    return send(res, 200, { text: guard.text, retried, replaced: !guard.ok });
  }

  if (req.url === '/api/command') {
    const raw = await gemini(COMMAND_PROMPT, cleanText(body.text), true);
    try { return send(res, 200, { command: JSON.parse(raw) }); } catch { return send(res, 502, { error: 'model returned invalid JSON' }); }
  }

  send(res, 404, { error: 'not found' });
}

function send(res, status, body, type) {
  const isJson = type === undefined && typeof body === 'object' && !Buffer.isBuffer(body);
  res.writeHead(status, { 'Content-Type': isJson ? 'application/json' : type || 'text/plain' });
  res.end(isJson ? JSON.stringify(body) : body);
}

http.createServer(async (req, res) => {
  if (req.method === 'POST' && req.url.startsWith('/api/')) {
    try { await api(req, res); } catch (e) {
      console.error('[api]', e.message);
      send(res, e.status || 502, { error: e.message });
    }
    return;
  }
  try {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const path = normalize(join(PUBLIC, url === '/' ? 'index.html' : url));
    if (!path.startsWith(PUBLIC)) return send(res, 403, 'Forbidden');
    send(res, 200, await readFile(path), TYPES[extname(path)] || 'application/octet-stream');
  } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'EISDIR') return send(res, 404, 'Not found');
    console.error(e);
    send(res, 500, 'Server error');
  }
}).listen(PORT, () => {
  console.log(`Teach the Alien: http://localhost:${PORT}`);
  console.log(KEY ? `Gemini model: ${MODEL}` : 'No GEMINI_API_KEY in .env: the alien will use offline replies.');
});
