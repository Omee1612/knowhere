// Fix it: the rules behind the before/after flow. Pure, so test/fixit.test.js can check them in Node.

// Did a "What is this?" fail, and which word should the Fix it form start with?
// expected: the word the mission is waiting for (an open recognise objective), or null in free play.
export function diagnose(ranks, sure, expected = null) {
  const guess = sure ? ranks[0]?.word ?? null : null; // null = "???"
  // The mission's word only counts as "the right answer" if it is plausible for this picture: ZIBO has never been
  // taught it (so it couldn't rank it), or it is one of ZIBO's top two guesses. Otherwise the player probably showed
  // something else, and prefilling the mission word would invite teaching the wrong label.
  const taught = ranks.some(r => r.word === expected);
  const target = expected && (!taught || ranks.slice(0, 2).some(r => r.word === expected)) ? expected : null;
  const failed = !sure || (target != null && guess !== target);
  const word = target ?? ranks[0]?.word ?? ''; // else ZIBO's best guess, selected so it is easy to type over
  return { failed, guess, word, reason: !sure ? 'unsure' : failed ? 'wrong' : 'ok' };
}

// Before vs after for the same picture. target: the word the player has been teaching.
export function compare(before, after, target) {
  const pct = r => Math.round((r.ranks.find(x => x.word === target)?.score ?? 0) * 100);
  const fixed = after.sure && after.ranks[0]?.word === target;
  const wasRight = before.sure && before.ranks[0]?.word === target;
  const newWord = !before.ranks.some(x => x.word === target); // ZIBO couldn't score a word it didn't know yet
  return { fixed, wasRight, newWord, beforePct: pct(before), afterPct: pct(after), delta: pct(after) - pct(before) };
}
