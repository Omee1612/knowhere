// Talks to the server (Gemini). If the server or Gemini is unavailable, falls back to offline behaviour.
import { parseLocally } from './rules.js';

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

const offlineLine = words =>
  words.length ? `${words[Math.floor(Math.random() * words.length)]} blip!` : 'zrrk meep?';

export async function say(situation, words) {
  try {
    return { ...(await post('/api/say', { situation, words })), online: true };
  } catch (e) {
    console.warn('Alien speech offline:', e.message);
    return { text: offlineLine(words), online: false };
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
