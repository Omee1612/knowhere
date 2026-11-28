// Talks to the server (Gemini). If the server or Gemini is unavailable, falls back to offline behaviour.
import { parseLocally } from './rules.js';
import { alienLine, fluency } from './language.js';

async function post(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`${path} failed: ${res.status}`);
  return res.json();
}

// about: the concepts ZIBO is talking about (taught ones become words, unknown ones alien noises); mood shapes the ending.
export async function say(situation, words, { about = [], mood = 'idle' } = {}) {
  try {
    return { ...(await post('/api/say', { situation, words, fluency: fluency(words) })), online: true };
  } catch (e) {
    console.warn('Alien speech offline:', e.message);
    return { text: alienLine(about, words, { mood }), online: false };
  }
}

export async function understand(text, sceneVocab) {
  try {
    const { command } = await post('/api/command', { text });
    return { command, online: true };
  } catch (e) {
    console.warn('Command parsing offline:', e.message);
    return { command: parseLocally(text, sceneVocab), online: false };
  }
}
