// The story: plain data. Five chapters, and every learning challenge repairs part of ZIBO's ship.
// ZIBO's lines may only use alien noises or words the player has taught by that point (the guard enforces it).
// Intro steps are narration lines, or { act, object, color, outcome } / { act: 'inspect' } cutscenes.

export const PARTS = [ // piece: the visible part of the ship each system repairs (drawn from SHIP_PARTS in sprites.js)
  { id: 'comms', label: 'Comms', piece: 'antenna' },
  { id: 'scanner', label: 'Scanner', piece: 'scanner dish' },
  { id: 'fuel', label: 'Fuel', piece: 'fuel tank' },
  { id: 'engine', label: 'Engine', piece: 'engine nozzle' },
  { id: 'nav', label: 'Nav', piece: 'tail fin' },
];

// Which systems a chapter moved forward (broken → half → fixed), with their new level.
export function repairsIn(index) {
  const before = shipBefore(index), after = shipBefore(index + 1);
  return PARTS.filter(p => after[p.id] > before[p.id]).map(p => ({ ...p, level: after[p.id] }));
}
export const BROKEN = 0, HALF = 1, FIXED = 2; // ship system states: red, amber, green

const N = text => ({ who: 'narrator', text });
const Z = text => ({ who: 'zib', text });

export const PROLOGUE = [
  N('It was a quiet night. Then the sky cracked open.'),
  N('Something small and smoking has crash-landed in your backyard.'),
  Z('zrrk?'),
  N('Meet ZIBO. ZIBO has crossed a hundred galaxies… and doesn’t know a single Earth word.'),
];

export const CHAPTERS = [
  {
    number: 1,
    title: 'The Crash',
    summary: 'Meet ZIBO and discover the damaged spaceship.',
    fixes: { comms: FIXED },
    intro: [
      { act: 'inspect' },
      N('ZIBO checks its ship. Every warning light is blinking red.'),
      Z('meep… blip…'),
      N('Comms, scanner, fuel, engine, navigation: all five systems are down. ZIBO can’t fly home like this.'),
      N('First, the comms. ZIBO’s translator only works with words ZIBO knows — and it knows none.'),
      N('Its first word should be the most important one. Show ZIBO your face (or draw yourself) and teach it the word “friend”.'),
    ],
    items: [{ name: 'cup', color: 'red', x: 200 }, { name: 'book', color: 'blue', x: 330 }],
    objectives: [
      { type: 'teach', word: 'friend', count: 2, label: 'Teach ZIBO “friend” with 2 pictures of you' },
      { type: 'recognize', word: 'friend', label: 'Show ZIBO your face and ask “What is this?”' },
    ],
    success: [Z('friend!'), N('The comms light flickers green. ZIBO has its first word — and its first friend.')],
    lesson: {
      icon: '01',
      title: 'Starting from zero',
      text: 'ZIBO started out knowing nothing, like every new AI model. Everything it will ever know comes from the examples it is given: its training data.',
    },
  },
  {
    number: 2,
    title: 'A Strange New World',
    summary: 'Teach ZIBO to recognize objects.',
    fixes: { scanner: HALF },
    intro: [
      N('Next, the scanner. It can search the yard for replacement parts — but it only recognises what ZIBO recognises.'),
      N('To ZIBO, Earth is a strange new world full of mystery objects.'),
      N('Teach ZIBO two Earth things: a cup and a ball. A few different examples of each work best.'),
    ],
    items: [{ name: 'cup', color: 'red', x: 190 }, { name: 'ball', color: 'yellow', x: 320 }, { name: 'book', color: 'blue', x: 450 }],
    objectives: [
      { type: 'teach', word: 'cup', count: 2, label: 'Teach ZIBO “cup” with 2 examples' },
      { type: 'teach', word: 'ball', count: 2, label: 'Teach ZIBO “ball” with 2 examples' },
      { type: 'recognize', word: 'cup', label: 'Show ZIBO a new cup and ask “What is this?”' },
    ],
    success: [Z('cup! ball!'), N('The scanner hums back to life. Its light turns amber: online, but not trustworthy yet.')],
    lesson: {
      icon: '02',
      title: 'Labels',
      text: 'You showed ZIBO examples and gave each one a name. That is labelled data, the way most AI learns to recognise things: by matching new pictures to labelled examples it has already seen.',
    },
  },
  {
    number: 3,
    title: 'The Great Confusion',
    summary: 'Help ZIBO overcome recognition mistakes.',
    ordered: true, // the mistake has to be seen before it is fixed
    fixes: { scanner: FIXED },
    intro: [
      N('ZIBO runs its first scan of the yard and proudly fetches a part for the ship…'),
      { act: 'take', object: 'book', outcome: 'reject' },
      Z('cup!'),
      N('That’s not a cup. ZIBO has never seen a book, so it picked the closest thing it knows.'),
      N('An AI can only choose between the things it has learned. Help ZIBO clear up the great confusion.'),
    ],
    items: [{ name: 'cup', color: 'green', x: 190 }, { name: 'book', color: 'red', x: 320 }, { name: 'ball', color: 'blue', x: 450 }],
    objectives: [
      { type: 'test', label: 'Show ZIBO a book and ask “What is this?”' },
      { type: 'teach', word: 'book', count: 2, label: 'Teach ZIBO “book” with 2 examples' },
      { type: 'recognize', word: 'book', label: 'Ask again: ZIBO should now say “book”' },
      { type: 'recognize', word: 'ball', label: 'Check that ZIBO still knows a ball' },
    ],
    success: [Z('book! ball!'), N('Scanner calibrated. Its light turns green: ZIBO can finally tell things apart.')],
    lesson: {
      icon: '03',
      title: 'Mistakes and missing data',
      text: 'ZIBO wasn’t broken: it was missing examples. When an AI hasn’t learned something, it squeezes it into the closest thing it knows. The fix is better data, and the honesty to say “I’m not sure”.',
    },
  },
  {
    number: 4,
    title: 'Mission Home',
    summary: 'Teach ZIBO to understand commands and repair the ship.',
    fixes: {},
    intro: [
      N('The scanner found everything the ship needs. Now ZIBO has to understand what to do with it.'),
      N('ZIBO knows two actions, “take” and “push”. Combine them with words it has learned to give it orders.'),
      N('The fuel tank needs the BLUE cup — the red one would melt. Teach ZIBO “blue”, then tell it exactly which cup to take.'),
      N('Then the engine needs a kick-start: tell ZIBO to push the ball into it.'),
    ],
    items: [{ name: 'cup', color: 'red', x: 160 }, { name: 'book', color: 'green', x: 260 }, { name: 'ball', color: 'yellow', x: 360 }, { name: 'cup', color: 'blue', x: 460 }],
    objectives: [
      { type: 'teach', word: 'blue', count: 2, label: 'Teach ZIBO “blue” with 2 examples' },
      { type: 'command', action: 'take', object: 'cup', color: 'blue', fixes: 'fuel', label: 'Tell ZIBO: “take blue cup”' },
      { type: 'command', action: 'push', object: 'ball', fixes: 'engine', label: 'Tell ZIBO: “push ball”' },
    ],
    success: [Z('blue cup! ball!'), N('Fuel: green. Engine: green. The ship rumbles like it wants to fly.')],
    lesson: {
      icon: '04',
      title: 'From words to actions',
      text: 'Gemini turns your sentence into an action, but ZIBO only acts on words it has learned. Clear, precise words like “blue cup” are what turn an AI’s understanding into the right action.',
    },
  },
  {
    number: 5,
    title: 'The Journey Home',
    summary: 'Complete the final challenge and launch the spaceship.',
    fixes: { nav: FIXED },
    final: true,
    intro: [
      N('One system left: navigation. Before it lets ZIBO fly, the ship runs a final exam.'),
      N('ZIBO must recognise everything it has learned — from new pictures it has never seen.'),
      N('Show ZIBO a cup, a ball, a book, and finally your face. No hints this time.'),
    ],
    items: [{ name: 'book', color: 'green', x: 200 }, { name: 'cup', color: 'red', x: 330 }],
    objectives: [
      { type: 'recognize', word: 'cup', label: 'Final exam: a cup' },
      { type: 'recognize', word: 'ball', label: 'Final exam: a ball' },
      { type: 'recognize', word: 'book', label: 'Final exam: a book' },
      { type: 'recognize', word: 'friend', label: 'Final exam: your face' },
    ],
    success: [Z('friend! friend!'), N('Navigation online. Every light on the ship is green.'), N('ZIBO will remember you — even from a hundred galaxies away.')],
    lesson: {
      icon: '05',
      title: 'Testing and bias',
      text: 'A fair test uses new examples, like ZIBO’s final exam. Testing on everyone matters too: in 2018, face-analysis systems erred up to 34.7% of the time for darker-skinned women, versus 0.8% for lighter-skinned men (Buolamwini & Gebru).',
    },
  },
];

export const SANDBOX = {
  sandbox: true,
  title: 'Free Play',
  intro: [N('Free play! Teach ZIBO anything you like and give it orders. ZIBO keeps every word you teach.')],
  items: [
    { name: 'cup', color: 'red', x: 120 }, { name: 'ball', color: 'blue', x: 205 }, { name: 'book', color: 'green', x: 290 },
    { name: 'cup', color: 'yellow', x: 375 }, { name: 'ball', color: 'red', x: 460 },
  ],
  objectives: [],
  success: [],
};

// Ship state at the start of a chapter: every repair from the chapters before it.
export function shipBefore(index) {
  const ship = Object.fromEntries(PARTS.map(p => [p.id, BROKEN]));
  for (const ch of CHAPTERS.slice(0, index)) {
    for (const o of ch.objectives) if (o.fixes) ship[o.fixes] = FIXED;
    for (const [part, level] of Object.entries(ch.fixes ?? {})) ship[part] = Math.max(ship[part], level);
  }
  return ship;
}

export const SCENE_VOCAB = { objects: ['cup', 'ball', 'book'], colors: ['red', 'blue', 'green', 'yellow'] };
