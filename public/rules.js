// Pure game rules shared by the browser and the server (and tested in test/rules.test.js).

export const NOISES = ['zrrk', 'blip', 'meep'];
export const ACTIONS = ['take', 'push']; // the alien is born knowing these two verbs

const tokens = s => String(s).toLowerCase().match(/[a-z]+/g) ?? [];

// The vocabulary guard: the alien may only say words it was taught, plus alien noises.
export function guardSpeech(text, words) {
  const allowed = new Set([...words, ...NOISES]);
  const toks = tokens(text).slice(0, 8);
  const ok = toks.length > 0 && toks.every(t => allowed.has(t));
  const out = toks.length ? toks.map(t => (allowed.has(t) ? t : 'zrrk')) : ['zrrk'];
  return { ok, text: out.join(' ') + '!' };
}

// A command is only understood if every word in it has been taught.
export function checkCommand(cmd, words) {
  if (!cmd || !ACTIONS.includes(cmd.action)) return { ok: false, problem: 'action' };
  if (!cmd.object) return { ok: false, problem: 'object' };
  const unknown = [cmd.color, cmd.object].filter(w => w && !words.includes(w));
  if (unknown.length) return { ok: false, problem: 'unknown', unknown };
  return { ok: true, command: { action: cmd.action, object: cmd.object, color: cmd.color || null } };
}

// Offline backup for when Gemini is unavailable: plain keyword matching.
export function parseLocally(text, { objects, colors }) {
  const t = tokens(text);
  return {
    action: t.find(w => ACTIONS.includes(w)) ?? null,
    object: t.findLast(w => objects.includes(w)) ?? null,
    color: t.find(w => colors.includes(w)) ?? null,
  };
}

export const meetsGoal = (goal, action, item) =>
  action === goal.action && item.name === goal.object && (!goal.color || item.color === goal.color);

// Story objectives. Teach objectives are judged on the current vocabulary, so words taught earlier still count.
export function objectiveMet(obj, ev, lexicon) {
  if (obj.type === 'teach') return (lexicon[obj.word]?.length ?? 0) >= (obj.count ?? 1);
  if (obj.type === 'test') return ev?.type === 'recognize'; // any attempt counts, right or wrong
  if (obj.type === 'recognize') return ev?.type === 'recognize' && ev.sure && ev.word === obj.word;
  if (obj.type === 'command') return ev?.type === 'command' && meetsGoal(obj, ev.action, ev.item);
  return false;
}
