# Dev AI log

A record of AI-assisted changes: what was written, how it was checked, and what was kept, changed or rejected.

---

## 2026-11-28 · Feature 1: Brain Map

**Goal:** project every taught example embedding to 2D (PCA, in the browser), draw them as dots coloured by word, and when the player tests an object, show it as a highlighted dot with lines to its 3 nearest taught examples and their similarity scores.

### What was written
- `public/brainmap.js` (new, pure, no DOM): `pca2()` is a 2-component PCA using power iteration on the centred data, so it never builds the 512×512 covariance matrix. It has a fixed starting vector and pinned signs so the map doesn't flip between redraws, and it handles 1 point or identical points without dividing by zero. `nearestExamples()` returns the k closest taught examples across all words by cosine similarity. `layout()` fits the PCA on taught examples only and projects the tested picture with the same fit.
- `public/brainview.js` (new): canvas drawing. It draws a grid and one dot per taught example in a per-word colour, with equal scaling on both axes so distances aren't stretched. The tested picture is a white dot with an amber halo, connected by dashed lines to its 3 nearest memories, and each line is labelled with a % score.
- `public/index.html` / `style.css`: a new "ZIBO's brain map" card between the dictionary and "ZIBO's mind". It has the canvas, a legend, a text list of the nearest memories (also the accessible version of the picture), and a one-line note on what PCA does.
- `public/main.js`: `renderBrainMap()` runs from `renderDictionary()` (on teach, forget, new game and startup) and from a ResizeObserver. `onTest()` keeps the embedding it already computed and passes it to the map. The test dot is cleared when the vocabulary changes, because the map is refitted then.
- `test/brainmap.test.js` (new, 6 tests): the PCA finds the largest-spread direction first, components are orthogonal, projections are centred, edge cases (1 point, duplicate points), determinism, nearest-3 ordering across words, and a tested copy of an example landing exactly on it.

### How it was checked
- `npm test`: 25/25 pass (19 existing + 6 new).
- Ran `node server.js` and opened http://localhost:3000 in the built-in browser. The camera is blocked there, so the game switched to Draw mode, which uses the same `grab() → embed()` CLIP path as the camera.
- Started a new game and taught real CLIP embeddings through the Teach button: 3 cups, 3 balls and 2 smiley "friend" faces, drawn in different sizes and colours. The map showed 3 clearly separate groups, one per word ("8 memories").
- Tested a new green cup of a size never taught. Verdict "cup". The map put the test dot inside the cup group, linked to cup #3 95%, cup #1 93% and cup #2 92%. The 95% matches the top score in "ZIBO's mind", so both read the same similarity.
- Tested an untaught book. Verdict "???": cup 81% vs ball 79% is above the 80% threshold but inside the 4-point margin. **The threshold and margin are unchanged and still work.**
- Reloaded the page and pressed Continue. All 8 examples were still there, so the vocabulary persists.
- Taught one more cup after a test. The test dot and nearest list cleared and the count went to 9.
- Console: no new errors. The only errors were `503` from `/api/say`, which is the existing offline behaviour with no Gemini key. The vocabulary guard path (`guardSpeech`) was not touched.

### Kept / changed / rejected
- **Changed:** the first test fixture was wrong. Its x and y values were correlated, so the main direction wasn't exactly x. I fixed the data, not the code.
- **Changed:** in the first browser run the % labels sat at line midpoints. The 3 nearest memories are usually in a tight clump, so the labels overlapped and couldn't be read (seen in a screenshot). Labels now sit past each neighbour dot, fanned at least ~45° apart, with a border in the word's colour. Re-checked in a screenshot: all three readable.
- **Kept:** PCA is fitted on taught examples only. The tested picture is projected onto that fixed map, so testing never moves the taught dots.
- **Kept:** the lines connect the 3 nearest *examples* overall, not one per word, as requested. The scores are cosine on all 512 numbers, not 2D distance. The panel note says so, because PCA can put dots that look close on the map further apart in reality.
- **Rejected:** a math or charting library. A ~40-line power iteration is enough for a few hundred examples and keeps the app at zero dependencies.
- **Not done:** hover tooltips on dots, because the request didn't ask for them.

---

## 2026-11-28 · Feature 2: Accuracy meter

**Goal:** let the player mark a few pictures per word as "test" examples. After each new taught example, recompute accuracy and show a small live chart.

### What was written
- `public/accuracy.js` (new): a test set stored in its **own** localStorage key (`alien-testset-v1`), separate from the lexicon. Test pictures never go into `rank()`'s lexicon or the Brain Map, so a test can't simply match itself. `evaluate(tests, lex, isSure)` scores every test picture with the game's own `isSure` rule (passed in from `main.js`, so the 80% threshold and 4-point margin are the same object as "What is this?"). A "???" counts as wrong, and so does a test word that was never taught. `record()` keeps a capped history of `{ taught, correct, total }` for the chart.
- `public/index.html` / `style.css`: a "+ Test" button beside Teach, and an "Accuracy meter" card. It shows a big %, "x of y right", a small SVG line chart, and a strip of the test thumbnails, each marked word → ZIBO's guess (green border for right, red for wrong) with a × to remove it.
- `public/main.js`: `onAddTest()` uses the same `grab() → embed()` path as Teach but stores into the test set. `updateAccuracy()` runs after every taught example, after a word is forgotten, when a test picture is added or removed, and at startup. "New game" clears the test set along with the vocabulary. The new button follows the same disabled/busy rules as Teach.
- Chart: single series in the game's green, 2px line, 8px dots, 0/50/100% gridlines, a hover tooltip per dot ("80% · 4/5 tests · after 7 taught examples"), and an aria-label summary. A dot is drawn hollow when the test set changed since the previous dot, so a jump there isn't mistaken for learning.
- `test/accuracy.test.js` (new, 6 tests, with an in-memory `localStorage` stub): right, wrong and "???" scoring, untaught test words, empty inputs, the history rules, and the test set being saved separately.

### How it was checked
- `npm test`: 31/31 pass.
- In the running app (built-in browser, Draw mode, real CLIP), new game: added 5 test pictures (2 cups, 2 balls, 1 face). The dictionary stayed at "0 words" and `alien-lexicon-v1` was byte-identical afterwards, so **test pictures don't leak into teaching**. The meter showed 0% with every tile "???".
- Taught one example at a time and read the meter after each: cup → **40%** (cups right, the face guessed "cup"); ball → **80%**; friend → 80%, but the small black test ball flipped to "???" because it now resembled the black face drawing; 3 more examples → still 80%. That's 7 dots, one per taught example.
- Cross-check: showed that same black ball to "What is this?". It returned "???" (ball 84% vs cup 82%, inside the margin), **matching the meter**, so both use the same rule.
- Reloaded and pressed Continue: 80%, 5 tests and 7 dots all restored.
- Hovered the last dot: tooltip "80% · 4/5 tests · after 7 taught examples".
- Removed the failing test with its ×: 100%, "4 test pictures". The last dot was updated in place, not duplicated.
- Console: only the existing `503` from `/api/say` (offline mode, no Gemini key). The vocabulary guard and `isSure` were not modified.

### Kept / changed / rejected
- **Changed:** the first version added a chart dot for every change, so adding 5 test pictures produced 5 dots at 0% before anything was taught. Now a dot is added only when the number of taught examples changes; adding or removing a test updates the latest dot, and nothing is plotted while nothing is taught. Test updated to match, and re-checked in the browser (0 dots after adding tests, then exactly 1 per teach).
- **Changed:** the tooltip was centred on its dot and got cut off on the rightmost dot (seen in a zoomed screenshot). It now anchors left or right near the edges. Re-checked: the full text is visible.
- **Kept:** "???" counts as wrong. The game treats an unsure answer as a failure (chapter goals need a *sure* match), so the meter does too, and the card says so.
- **Kept:** the x-axis is "re-checks" (one per taught count), not a numeric taught-count axis, so dots stay evenly spaced. The exact count is in each tooltip.
- **Rejected:** letting players mark *already-taught* examples as tests. A picture ZIBO learned from will always match itself (~100%), which teaches the wrong lesson. Test pictures are captured separately instead.
- **Noted, not changed:** teaching one more dark ball did not fix the confused black test ball (it stayed "???"). That's real model behaviour with these drawings, not a meter bug. Feature 3 (Fix it) is meant for exactly this case.

---

## 2026-11-28 · Feature 3: Fix it flow

**Goal:** on a failed test, show a "Fix it" button that pre-fills the word, lets the player add examples, then automatically re-runs the same failed test and shows before/after side by side.

### What was written
- `public/fixit.js` (new, pure): `diagnose(ranks, sure, expected)` decides whether a test failed and which word to prefill. It fails on "???", or on a sure answer that isn't the mission's word, but only when the mission's word is *plausible* for this picture: either ZIBO has never been taught it, or it is in ZIBO's top 2. `compare(before, after, target)` decides "fixed" (re-run is sure **and** names the target) and reports the before/after % for the target, plus a `newWord` flag when ZIBO couldn't score the word before.
- `public/main.js`: `renderMind()` now shows **Fix it** (primary style) after a failed test, or a ghost-style **Wrong? Fix it** after a sure answer, since in free play only the player knows the truth. `startFix()` keeps the failed picture's *embedding* (so the re-run is exactly the same test), pre-fills and selects the word, and opens the panel. After every Teach while the panel is open, `rerunFix()` re-ranks that embedding with the current vocabulary and `isSure`, updates the "After" column, and shows the picture on the Brain Map. The top-3 bars were pulled out of `renderMind()` into a shared `rankList()` so before, after and ZIBO's mind look identical. The panel closes on Done, on a new chapter, and on a new game.
- `public/index.html` / `style.css`: a Fix it card under "What is this?" with Before / After columns, a result line (green when fixed, amber when not yet), and a Done button.
- `test/fixit.test.js` (new, 6 tests): unsure vs wrong vs fine, the plausible-mission-word rule, empty rankings, fixed vs not fixed, and new words.

### How it was checked
- `npm test`: 37/37 pass.
- Browser (Draw mode, real CLIP), saved vocabulary from earlier:
  1. **Unsure → fixed:** the small black test ball gave "???" (ball 84 / cup 82) and showed a primary "Fix it". Clicking it pre-filled and selected "ball". I taught one *different* dark ball (smaller, no seam line, not the failing drawing) and the panel re-ran automatically: Before "???" 84%, After "ball" 94%, "Fixed!". The Brain Map showed the re-run picture next to the new ball (#4, 94%). Screenshot checked: columns readable side by side.
  2. **Not fixed yet + new word:** a brown book gave "???". Fix it, typed "book", taught a very different flat blue book: "Not fixed yet". Done closed the panel.
  3. **Wrong-but-sure:** in Chapter 2 (waiting for "a new cup"), a top-down cup was guessed "ball" with confidence, so the primary "Fix it" appeared and pre-filled "cup". The re-runs went cup 90 / ball 87 → "???", because the margin rule still applies. A third, closer example gave "cup" 98%.
  4. **Mission credit removed (see below):** re-checked with a sideways cup. "???" → Fix it → one sideways cup taught → "Fixed!" (84% → 89%), but the Chapter 2 goal **stayed open** and the Scanner stayed red. A fresh sideways cup through "What is this?" was still "???" (cup 89 / book 86), so the goal stays open until ZIBO truly generalises.
- Chapter 2's teaching goals were ticked immediately from the saved vocabulary, so words carry across levels. The threshold, margin and vocabulary guard were not modified. Console: only the existing offline `503`s.

### Kept / changed / rejected
- **Changed:** the first version printed a literal "null" in the panel before any re-run. `replaceChildren()` was given `null` directly instead of going through `h()`, which filters nulls. Fixed with `.filter(Boolean)`.
- **Changed:** the prefill first always used the mission's word. In Chapter 1, testing a ball pre-filled **"friend"**, which invites teaching a ball as "friend". Added the plausibility rule. Re-checked: the same ball now pre-fills "ball", and Chapter 3's never-taught "book" still pre-fills "book" (unit test).
- **Changed:** "book went 0% → 81%" was misleading, since book wasn't 0%, it was unknown. It now says "“book” was a new word, now 81%". Re-checked with "star": "was a new word, now 94%".
- **Rejected (after building and verifying it):** letting a fixed re-run complete a mission "recognise" goal. It worked (completed the Chapter 2 goal and turned the Scanner amber), but a player could pass any "show ZIBO a *new* X" goal by teaching the failed picture back and re-running it. That contradicts the game's Chapter 5 lesson and the accuracy meter's train/test separation. Step 4 above proves the risk: a "fixed" picture didn't mean ZIBO recognised a fresh cup. The fixed message now says to check with a picture ZIBO hasn't seen. Restoring it would be a one-line change in `onTeach()` if wanted.
- **Kept:** auto re-run after **every** taught example (not only on a button), so the player sees each example's effect.
- **Not done:** Fix it from the accuracy meter's red test tiles. It would fit, but it wasn't asked for.

---

## 2026-11-28 · Round 2, Feature 1: Alien reactions

**Goal:** canvas animations for learned, confused ("???") and success, plus an optional speech-synthesis voice with a pitch shift.

### What was written
- `public/scene.js`: a `react(kind)` API with three distinct Phaser animations.
  - **learned:** two expanding rings from the antenna (green, then cyan), a green "!" beside the head, sparkles, and a squash-and-stretch hop.
  - **confused:** three "?" marks pop in one after another around the head while ZIBO tilts its head side to side.
  - **success:** a squat, a jump with a full flip, a double ring (green, then amber) and confetti.
  - Supporting changes: ZIBO gained `rot`/`sx`/`sy` pose values, and rotation now pivots on the body's centre (10px up) instead of the feet. Reactions are **queued**, so a "learned" hop and a "success" flip never fight over the same pose. With reduced motion, the hop, tilt and flip are skipped; the marks and rings still appear (unmoving).
- `public/sprites.js`: a `BANG` ("!") pixel map.
- `public/voice.js` (new): optional voice using the browser's built-in `speechSynthesis` (free, no service). **Off by default**, and the setting is saved. `voiceFor(text, mood)` is pure: base pitch 1.6 (well above a normal voice's 1.0). All-noise lines are higher and faster (2.0), confused higher, happy a little higher, sad lower. It picks an English voice where available, cancels the previous line rather than queueing, and is a no-op where unsupported.
- `public/dialog.js`: an `onZibLine(str)` hook, called with the line **after** `filterZib` (the vocabulary guard), for both story lines and `say()`. The voice can therefore only ever speak guarded text.
- `public/main.js` / `index.html` / `style.css`: a voice toggle in the top bar (`aria-pressed`, cyan when on, hidden if the browser has no speech synthesis). Turning it on plays a short guarded sample. Muting sound also silences the voice.
  - **Teach** → `react('learned')`, replacing the old sparkle + mood + sound.
  - **"???"** → `react('confused')`.
  - **A sure answer** the mission agrees with (or in free play) → `react('success')`. A sure answer the mission disagrees with just shows a pleased face, so a wrong answer never gets a fanfare. This uses the same `diagnose()` rule as Fix it.
  - **Chapter complete** → `react('success')`, replacing the old `celebrate()` hop.
  - **A Fix it re-run** that becomes fixed → `react('success')`.
- `test/voice.test.js` (new, 4 tests): pitch above normal, noises squeakier than words, mood shifts within 0..2, off by default, and safe without speech synthesis.

### How it was checked
- `npm test`: 41/41 pass. `git diff` shows `rules.js`, `memory.js` and `server.js` untouched. `THRESHOLD = 0.8`, `MARGIN = 0.04` and `isSure` are unchanged.
- Browser (Draw mode, real CLIP). For checking only, I wrapped Phaser's object factory in the page (no source change) to log which reaction sprites were created, and took zoomed screenshots of the stage:
  - **learned:** log `ring, bang@153,75, ring` (the "!" is beside the head; ZIBO is at x 142). The screenshot shows rings and the stretched hop.
  - **confused:** a striped picture → "???". Log has 3 `qmark`s around the head. The screenshot shows all three "?" beside the speech bubble and the tilted head.
  - **success:** a new cup → "cup" 93%. The screenshot caught ZIBO upside down mid-flip with green and amber rings and confetti. 4 rings were logged: the test's success plus the chapter-complete success, since the cup finished Chapter 2.
  - **Queue:** a Teach that also fixed a Fix it test logged the "learned" items first, then the success rings once the hop ended.
- **Voice** (with `speechSynthesis.speak` wrapped to record each utterance, since audio can't be heard from the test harness):
  - Off by default: 0 utterances during teach and test.
  - Toggle on: `aria-pressed="true"`, saved, and the sample "meep blip!" was spoken at pitch 2.0 / rate 1.4 with "Microsoft David".
  - After Teach: "cup blip!" at pitch 1.75 (happy), the same text as the bubble.
  - After "???": "friend blip!" at pitch 1.85 (confused).
  - The chapter line "cup! ball!" was spoken.
  - **Every spoken word was a taught word or an alien noise.**
  - Muted: 0 utterances. Unmuting kept the voice setting.
- **Older features re-tested in the same session:**
  - **Brain Map:** test dot plus nearest list ("book #2 98%", later "fence #1 91%").
  - **Accuracy meter:** a new chart dot after Teach (23 → 24 dots, 75%).
  - **Fix it:** "???" → primary Fix it → pre-filled → teach "fence" → automatic re-run "Fixed! … was a new word, now 91%" with the success reaction. "Wrong? Fix it" after a sure, correct answer.
  - **"???":** cup 84 / ball 84 / book 83 → unsure.
  - **Failure handling:** chapters still lock during intros, and the camera-blocked → Draw fallback still works.
  - Console: no script errors, only the existing offline `503`s.

### Kept / changed / rejected
- **Changed:** the first version put the "!" and "? ? ?" directly above ZIBO's head, and the HTML speech bubble that appears a moment later covered them. A screenshot showed only one "?" peeking out. They now sit beside and around the head, below the bubble. Re-checked: all three "?" visible.
- **Changed:** Phaser rotates the container around ZIBO's feet, so a flip would have swung its head through the ground. Rotation now pivots on the body's centre (screenshot shows a clean mid-air flip).
- **Changed:** reactions are queued after I noticed "learned" and Fix it's "success" both run in the same Teach and would fight over the same pose values.
- **Kept:** the voice is **off by default** ("optional") and uses only the built-in browser engine. Its input is the dialog's already-guarded line, so the vocabulary guard stays the single filter.
- **Rejected:** a success fanfare for any *sure* answer. A confidently wrong answer for the mission would have been celebrated. It now follows the same right/wrong rule as Fix it.
- **Mistake in testing, reported:** one test script hit the 45s tool timeout while Chapter 3's intro had the buttons locked. It kept running in the page afterwards and, once unlocked, ran a test and taught a second "book" example. The goals it completed were real events through the normal buttons, but I didn't intend them. Later scripts were split into smaller steps.
- **Noted for feature 2:** the existing offline reply picks a *random* taught word ("star blip!" after a cup test, "cup blip!" after teaching "ball"). That's the evolving-language feature's job.

---

## 2026-11-28 · Round 2, Feature 2: Evolving language

**Goal:** ZIBO uses "zrrk"-style noises for unknown concepts and gradually mixes in taught words, with a live vocabulary counter. The vocabulary guard must keep working: replies may only contain taught words or alien noises.

### What was written
- `public/language.js` (new, pure). Each reply is built from the **concepts** it is about: a taught concept comes out as the word, an unknown one as an alien noise. `noiseFor(concept)` always gives the same unknown concept the same noise, like a word in ZIBO's own language. `fluency(words)` = vocabulary size / 8, capped at 1. `alienLine(concepts, words, { mood, rng })` pads the line with 0–3 filler noises: about 3 at 0 words, none once fluent. A fluent, happy ZIBO repeats its word instead ("moon moon!"). The mood sets the ending (`!`, `?`, `…`). Lines are at most 6 tokens. `wordShare()` gives the share of real words in a line, used in the counter's tooltip.
- `public/alien.js`: the offline reply used to be "a *random* taught word + blip" (e.g. "star blip!" after testing a cup). It is now `alienLine(about, words, { mood })`. Online requests also send `fluency`.
- `server.js`: `cleanFluency()` (clamped 0..1, defaults to 1) and one extra sentence in the Gemini speech prompt: "about N% of what you say should be alien sounds, and use an alien sound for anything you have no word for". `guardSpeech`, the retry and the noise replacement are unchanged.
- `public/main.js`: every `zibSays` call now passes its concepts and mood:
  - teach → `[word]`, happy
  - sure test → `[guess]`, happy
  - "???" → `['unknown thing']`, confused
  - unknown command words → those words
  - item not found → `[color, object]`
  - spat out → `[item, 'ship']`, sad
  - free-play action → `[color, item]`, happy
  
  After `guardSpeech`, the line keeps its `?`/`…` ending when every word is allowed. This is the same rule the story lines already used; otherwise the guarded version is shown. The guard is still the last step before the bubble and the voice.
- `index.html` / `style.css`: a live counter chip in the top bar: "**N words**" plus a "noise → words" bar that fills to 100% at 8 words. It bumps when the count rises; the tooltip/aria-label give the stage and the last line's real-word %. On narrow screens only the count shows. It updates through `renderDictionary()`, so it follows teach, forget and new game.
- `test/language.test.js` (new, 7 tests, seeded randomness):
  - unknown → noise, and the noise is stable per concept
  - **every line passes `guardSpeech` for 0–10 words × 4 moods × 19 seeds**
  - 0 words → 0% real words
  - average real-word share strictly rises from 1 → 4 → 8 words, and is 100% when fluent
  - fluency is capped, endings follow mood, lines stay short

### How it was checked
- `npm test`: 48/48 pass. `rules.js` and `memory.js` are unchanged (`git diff`), and so are `THRESHOLD`/`MARGIN`. The server was restarted to load the new prompt.
- Browser, **new game** (Draw mode, real CLIP, no Gemini key = offline). Counter at 0 words, 0%. Taught one word at a time and recorded the bubble line:

  | Words | Bar | ZIBO said |
  |---|---|---|
  | 1 | 13% | "meep blip friend zrrk!" |
  | 2 | 25% | "cup meep blip!" |
  | 4 | 50% | "meep book zrrk!" |
  | 5 | 63% | "star blip!" |
  | 7 | 88% | "tree!" |
  | 8 | 100% | "moon moon!" (tooltip: "fluent: no more babbling … 100% real words") |
- **Unknown concepts:** an unknown striped picture gave "???" and ZIBO said "blip?". The command "take green book", where "green" was never taught, gave the toast "ZIBO doesn't know: “green”" and ZIBO said "blip?". With the voice on, both were spoken at pitch 2.0. **Every bubble and spoken line in the run used only taught words or alien noises** (checked in the page against the saved vocabulary).
- Counter screenshots: "8 words" in the top bar on the narrow pane, and "8 words" with a full green bar at 1280px.
- **Older features re-tested in the same fresh game:**
  - **Accuracy meter:** 2 test pictures → 100%, "cup → cup, ball → ball". The vocabulary stayed at 8, so tests still don't leak into teaching. One more taught example added a chart dot.
  - **"???" + Fix it:** a striped picture gave "???" and a primary Fix it, pre-filled "book" (a mission-plausible top guess, per the existing rule), retyped as "lines". After one example the re-run said "Fixed! … was a new word, now 97%". The counter went to 9 and ZIBO said "lines lines!".
  - **Brain Map:** nearest list shown ("book #1 86%, fence #1 84%, ball #1 78%").
  - **Reactions:** Teach logged `ring, bang, ring`; "???" logged 3 `qmark`s.
  - Console: no script errors.

### Kept / changed / rejected
- **Changed:** the offline reply no longer picks a *random* taught word. It talks about what just happened, which also fixes the "star blip!"-after-a-cup issue noted in feature 1.
- **Changed:** `zibSays` used to always show `guardSpeech(...).text`, which strips punctuation. It now keeps the original line when it fully passes the guard (the story lines' rule), so "blip?" and "…" survive. A line that fails the guard is still replaced by the guarded version.
- **Kept:** the guard stays the single final filter for every path (offline generator, Gemini, story script, voice). The generator is also guard-safe by construction (unit-tested), but nothing relies on that.
- **Not verified live:** the Gemini prompt hint. There's no API key here, so the online path returned the existing `503 no-key` and fell back offline. The change is one prompt sentence plus a clamped number, and any Gemini output still goes through `guardSpeech`.
- **Rejected:** rewriting Gemini's replies on the client to inject noises at the fluency rate. That would distort model output after the fact. The prompt hint plus the guard is simpler.
- **Noted:** "unknown thing" and "green" both hash to the noise "blip", so two unknown concepts can share a noise (there are only 3 noises). That's acceptable, since the stable-per-concept property still holds.

---

## 2026-11-28 · Round 2, Feature 3: Ship repair progress

**Goal:** each passed level repairs a visible part of the ship.

### What was written
- `public/sprites.js`: `SHIP_PARTS`, one pixel-art part per ship system, each with a *broken* and a *fixed* look (the scanner also has a *half* look), placed on the 44×20 ship grid:

  | System | Broken | Repaired |
  |---|---|---|
  | **Comms** | bent, dark antenna | upright antenna with a cyan beacon |
  | **Scanner** | snapped stub | dish with an amber eye (half), then a cyan eye (calibrated) |
  | **Fuel** | cracked, empty tank | blue tank with a full green gauge |
  | **Engine** | cold, cracked nozzle | glowing nozzle |
  | **Nav** | snapped-off fin | whole tail fin with a green light |
- `public/scene.js`: the parts are drawn inside the ship container, so they tilt with it. Each frame shows the look matching that system's level. `repair()` now flashes the part white, pops it to 1.6× and back, with sparks, a ring (green when fixed, amber when half) and stars. Parts are centred so the pop stays in place. A calibrated scanner sends a cyan sweep ring every 2.6s. With reduced motion there's no pop or sweep; the look still changes.
- `public/story.js`: each system now names its `piece` (antenna, scanner dish, fuel tank, engine nozzle, tail fin), plus `repairsIn(chapter)`: which systems a chapter moved forward and to what level.
- `public/main.js` / `index.html` / `style.css`:
  - "Ship N/5 repaired · M half-way" on the Mission panel.
  - A toast on every repair ("Comms repaired: ZIBO fixed the antenna!"), including Chapter 4's mid-chapter fuel and engine repairs.
  - A screen-reader line ("The ship's antenna is repaired.").
  - The chapter-complete card lists "Ship repaired this chapter: …".
  - Chip tooltips name the piece.
- Tests (2 new, plus `BANG` added to the sprite shape test):
  - every system has a part that is rectangular, uses known colours, has same-size broken and fixed looks, *visibly differs* when repaired (half differs too), and touches the hull
  - every chapter repairs at least one visible part, all five end fixed, and Chapter 2's dish is half

### How it was checked
- `npm test`: 50/50 pass. `rules.js` and `memory.js` are unchanged, and so are `THRESHOLD`/`MARGIN`.
- Played **the whole story in the browser** (Draw mode, real CLIP, through the normal buttons and the offline command parser), from Chapter 1 to the ending and Free play. Because the stage is tiny in the pane, I CSS-scaled the stage canvas for inspection only, and reverted it.
  - **Ch1 start:** "Ship 0/5 repaired". Magnified, all five broken parts are visible on the tilted saucer.
  - **Ch1 complete** (second "friend", then a face): toast "Comms repaired: ZIBO fixed the antenna!", "1/5", and the card shows "Comms (antenna)". At Ch2 start the antenna stands upright with its beacon and the first hull light is green.
  - **Ch2:** "a new cup" was recognised, but the chapter correctly waited for the second cup example. Teaching it finished the chapter. Screenshot caught the dish mid-pop (white flash, enlarged, amber ring), then settled with the amber eye. "1/5 · 1 half-way".
  - **Ch3** (test book → teach book → book → ball): "Scanner repaired: ZIBO fixed the scanner dish!", "2/5". At Ch4 start the cyan sweep ring is visible and the ship sits straighter.
  - **Ch4** (teach "blue" ×2, then "take blue cup" and "push ball"): "Fuel repaired… fuel tank!" (3/5), then "Engine repaired… engine nozzle!" (4/5). The card lists both.
  - **Ch5** exam (cup, ball, book, face): "Nav repaired: ZIBO fixed the tail fin!", "Ship 5/5 repaired", all chips green, launch, then "ZIBO made it home".
  - **Free play:** the fully repaired, level ship with all five parts in their fixed looks, the fin included (the speech bubble had covered it in Ch5).
- **Older features re-tested in Free play:**
  - **"???":** a spiral → three "?" marks, ZIBO said "blip?" (evolving language).
  - **Fix it:** "Fix it" → teach "spiral" → re-run "Fixed! … was a new word, now 98%".
  - **Accuracy meter:** chart 8 → 9 dots, 100%.
  - **Brain Map:** nearest list.
  - **Counter:** 11 words.
  - **Reactions:** "learned" logs ring, "!", ring; success logs double rings.
  - Console: no script errors.

### Kept / changed / rejected
- **Changed (real bug, found by looking at the ship):** a stray green arc floated next to the antenna from Chapter 2 on. It was a ring left over from a reaction. `scene.setup()` runs `flush()`, which kills all tweens, so any ring, "?", "!" or shooting star caught mid-fade never reached its `destroy` step and stayed frozen on screen. This also affected the *existing* floating "?" and shooting stars. Short-lived effects are now tracked and destroyed in `flush()`, and parts are reset to normal scale and tint in `setup()` in case a repair pop is cut short. Checked by creating a success ring and restarting the chapter while it was animating: 1 ring alive at restart, 0 after.
- **Kept:** repairs follow the existing story data (`fixes` / `shipBefore`), so the ship state is the same whether you play straight through, restart or jump via Chapters.
- **Investigated, not a bug:** in Free play the "learned" reaction twice seemed not to play, which looked like a stuck reaction queue. I reproduced it and logged every tween on ZIBO, and found two causes in my **test method**:
  1. "Restart chapter" replays Free play's one-line intro, which keeps the controls locked until clicked. My Teach click hit a disabled button.
  2. In this pane, Phaser's loop barely advances while one of my long test scripts is awaiting (263 frames in 76s), so effects looked for inside such scripts hadn't happened yet.

  With the intro dismissed and the page left to run between short calls, "learned" (ring, "!", ring and its hop tweens) played right after a restart during a success reaction. No code change.
- **Rejected:** a safety timeout on the reaction queue. Nothing showed it was needed, and it would hide real problems.
- **Noted:** someone clicked in the page during that check (the browser reported it). It didn't change the outcome.

---

## 2026-11-28 · Synthesized alien voice (replaces speech synthesis)

**Goal:** replace the speech-synthesis voice with a Web Audio alien voice:
- a babble of per-letter tones with fast vibrato, glides and short envelopes, pitches mapped deterministically from letters
- noisier, glitchier sound for "zrrk"-style unknown concepts
- a subtle ring modulation and echo
- body/mouth animation synced to the sound, plus a mute toggle
- the vocabulary guard unchanged, and audio started on the first user interaction

### What was written
- `public/alienvoice.js` (new), replacing `public/voice.js` + `test/voice.test.js` (both deleted; nothing references `speechSynthesis` any more).
  - **`planVoice(text)`** (pure): one note per letter. Letters map to a pentatonic-ish "alien scale" (letter × 7 mod 10 → semitones above 330 Hz), so the same word always gets the same notes. Vowels are held longer (110 ms) with a glide up or down; consonants are short (60 ms) with a quick drop. There's a gap between words. A line ending in "?" rises at the end, and one ending in "…" is lower and falls.
  - **Noise words** (zrrk / blip / meep, ZIBO's sound for unknown concepts) become glitch notes: three stepped pitch jumps from a deterministic hash.
  - **`playPlan(ctx, dest, plan)`** works on the live context or an `OfflineAudioContext`.
    - Tones: a triangle oscillator with a **22 Hz LFO on its frequency** (vibrato depth 5%), an exponential **glide** to the target pitch, and a short attack/decay envelope.
    - Noise notes: a **band-passed noise burst** (filter sweeping down) plus **two sawtooth oscillators detuned ±35 cents** that jump between the glitch pitches. The noise is from a seeded buffer, so noise words also sound the same every time.
  - **`buildChain()`**: dry voice + a **ring-modulated copy** (a 340 Hz carrier driving a gain node, i.e. signal × sine, mixed at 35%) + a **110 ms echo** with feedback 0.28 through a 2.4 kHz low-pass (25%).
  - **`guardedPlan(text, words)` / `speakLine()`**: the voice runs `guardSpeech` itself before planning, so a line with untaught words is voiced as its guarded version. That's in addition to the dialog's existing guard. It stops the previous line instead of talking over it.
  - **`voiceLevel()`**: RMS of the *real output* through an `AnalyserNode`, used for the animation. `lastSpoken()` reports which words were voiced last (used for checks).
- `public/scene.js`: `setTalkSource(fn)`. Each frame, ZIBO's body squashes and stretches with the voice's loudness (up to −8% wide / +14% tall, fast attack and smooth release), and the antenna glow brightens with it. This multiplies with reaction poses, so it doesn't fight them. It's off with reduced motion. ZIBO's sprite has no mouth (the face is eyes only), so "mouth sync" is done as body and antenna sync.
- `public/audio.js`: shares its `AudioContext` (`audioContext()`), and `unlockAudio()` now returns the resume promise. A capture-phase pointerdown/keydown listener resumes audio on the first interaction anywhere, and stays active, so audio also recovers if the browser suspends it later.
- `public/dialog.js`: `zibBlips()`. ZIBO's per-letter typewriter beeps are skipped while the voice is on, so the two don't overlap.
- `public/main.js`:
  - `onZibLine` → `speakLine(text, words(), { ctx, muted })`.
  - The top-bar chat button is now ZIBO's voice **mute toggle** ("Mute/Unmute ZIBO's voice", `aria-pressed`, saved). It's **on by default**: it's now the game's own sound, not a text-to-speech reader. Unmuting plays a sample.
  - The main sound mute also stops the voice.
- `test/alienvoice.test.js` (new, 9 tests):
  - same word → identical notes; different words differ; letters → fixed pitches, one note per letter
  - taught words are gliding tones, noise words are glitch notes; vowels are longer
  - "?" rises, "…" falls; notes never overlap; empty lines plan nothing
  - silent without a running context
  - **the guard rule: "I love the cup" with only "cup" taught is voiced as zrrk + cup, and an allowed line is voiced exactly as written**

### How it was checked
- `npm test`: 55/55 pass. `rules.js` and `memory.js` are unchanged, and so are THRESHOLD/MARGIN. No remaining `speechSynthesis` or `voice.js` references.
- **Offline audio analysis in the browser** (the page's own module rendered into `OfflineAudioContext` at 44.1 kHz):
  - **Deterministic:** "cup!", "friend ball?" and "zrrk meep!" each rendered 3×. The largest sample difference was 3e-8 (float rounding, about −150 dB). "cup" vs "ball" differ.
  - **Noisier unknown concepts:** zero-crossing rate of "zrrk" 2965/s vs "cup" 697/s.
  - **Pitch mapping:** the "c" note, mapped to 555 Hz, measured about 525 Hz by zero crossings, within that crude method's error with vibrato and glide.
  - **Echo:** a tail after the line ends (RMS 0.0017) with the chain, exactly 0 dry.
  - **Ring modulation:** a 600 Hz test tone through the chain shows sidebands at 260 and 940 Hz (600 ± 340) of 0.0096 / 0.0095 vs 0.0002 / 0.0003 dry. Present but about −15 dB under the main tone, as intended.
- **Live game** (Free play):
  - Teach → the bubble said "ball ball!" and the voice played exactly that: 8 tone notes, words ["ball"].
  - The voice toggle's sample "meep blip!" played as 8 noise notes.
  - After "???" the bubble said "blip?", voiced as noise. A new word "web" was voiced as tones.
- **Body sync:** this pane throttles the page's animation frames when the app window isn't focused (about 1 fps), so I drove Phaser's real game loop myself at 60 Hz (`game.loop.step`) and sampled each step. For the sample line, loudness vs ZIBO's vertical stretch correlated at **0.83**, and loudness vs antenna glow at **0.61**. Body scale is exactly 1.0 when silent.
- **Mute:** with the voice toggle off, `speakLine` returns null and the level stays 0. With the main sound mute on, a Teach still shows "ball ball!" in the bubble but nothing is voiced.
- **First-interaction start:** after suspending the context, one real mouse click on empty title-screen space resumed it (suspended → running, logged by `onstatechange`). Limitation: this embedded browser allows autoplay, so it doesn't reproduce a normal browser's gesture block. That path is the same listener, but it wasn't seen blocked here.
- **Older features re-tested in the same session:**
  - "???" → three "?" marks
  - Fix it → "Fixed! … web"
  - Accuracy meter: 19 → 20 dots
  - Brain Map: nearest list
  - Counter: 12 words
  - "learned" reaction: "!" plus rings
  - Ship chips intact
  - Console: no script errors

### Kept / changed / rejected
- **Changed:** my first determinism check used exact equality, which floating-point rounding fails. Repeat renders match to within 3e-8. I'm reporting it as "identical within float rounding", not "bit-identical".
- **Changed:** noise words were too quiet next to tones (RMS 0.011 vs 0.027), so I raised the noise burst and saws. Re-measured: 0.017 vs 0.027 with similar peaks and no clipping (noise sounds louder per unit of RMS).
- **Changed:** the unlock listener started as once-only. If the browser suspended audio later (e.g. after the computer sleeps), nothing would bring it back, so it's now a permanent listener that only acts while suspended.
- **Kept:** the dialog's guard **and** a second guard inside the voice. `guardSpeech` itself is unchanged.
- **Kept:** sound effects and the voice share one AudioContext. The voice has its own mute and also follows the main mute.
- **Rejected:** keeping speech synthesis as a fallback. The request was to replace it, and Web Audio is available wherever the game's sound effects already work.
- **Not verified:** what it actually *sounds* like to a person. Everything above is measured from samples and timings; I can't listen from here.

---

## 2026-11-28 · Fix Draw mode (layout task 2 not started yet)

**Goal:**
- strokes exactly under the pointer at any canvas/display size
- a solid white background with thick, dark strokes
- mouse, touch and pen with smooth lines
- Clear and Undo
- Draw (not the camera) feeds Teach / + Test / "What is this?", and the camera stops
- switching works both ways
- a blocked camera falls back to Draw with a clear message, keeping what was taught

### Diagnosis (measured before changing anything)
- **Alignment was *not* broken in the current layout.** A real mouse stroke landed within 2 px of where expected. But the code relied on `offsetX` and on the canvas having no border, padding or transform, which is fragile with the coming layout change.
- **A single tap drew nothing:** pointer-down only started a path (0 ink pixels at the tap).
- **No `pointercancel` / `lostpointercapture` handling,** so a cancelled touch or pen could leave the pen "down".
- **Every move re-stroked the whole path** as straight segments, ignoring the coalesced in-between points, so fast lines were jagged.
- **Soft strokes:** 280 internal px stretched to 559 CSS px on a 1.5× screen.
- **The yellow pen** (#f5c518) was faint on white.
- **A blank pad could be taught** as a plain white image.
- **No Undo.**
- **The camera stream kept running in Draw mode** (`setMode` only hid the video).
- **One vague message** ("No camera available…") for every camera failure, including `NotAllowedError`.

### What was written
- `public/drawpad.js` (new, pure apart from a `render` that takes a context):
  - `toUnit()` maps a pointer to 0..1 of the drawable area from `getBoundingClientRect()` + `clientLeft/Top` + `clientWidth/Height`, so internal size, CSS size, border, zoom and scroll all cancel out.
  - `createStrokes()` keeps a stroke history with undo; Clear can be undone, and a new stroke after Clear forgets the cleared drawing.
  - `pathFor()` builds smooth quadratic curves through midpoints, and a single point becomes a dot.
  - `render()` always paints solid white first, then round-capped strokes at 4.5% of the pad width (12.6 px at the old 280 px size, so never thinner than before).
- `public/main.js`:
  - **Pad:** strokes are stored as fractions, so the canvas's internal pixels follow its on-screen size × screen density (capped at 2×) via a ResizeObserver, and redraw sharply.
  - **Pointer events:** `pointerdown` (left button for mouse; any touch or pen) begins a stroke and draws a dot. `pointermove` uses `getCoalescedEvents()`. `pointerup` / `pointercancel` / `lostpointercapture` all end it. One pointer at a time. `setPointerCapture` is wrapped in try/catch so an already-gone pointer can't leave a stroke stuck.
  - **Shortcuts:** Undo and Clear buttons (disabled when there's nothing to undo or clear), and Ctrl/Cmd+Z on the focused pad.
  - **Pens:** darker colours, all readable on white (yellow is now #c98f00).
  - **`grab()`:** in Draw mode it renders the strokes fresh at 224×224 for CLIP (white background, sharp). A blank pad throws "Draw something first" instead of sending a white image. In Camera mode it uses the video frame as before.
  - **Camera:** `stopCamera()` stops all tracks and cancels a pending request. `setMode('draw')` stops the camera, `setMode('camera')` starts it (only on the game screen), and leaving the game screen stops it. A late camera answer after switching to Draw is stopped at once. If the track ends (camera unplugged), the game switches to Draw with its own message.
  - **`cameraProblem()`** gives specific messages: blocked (with how to allow it), not found, busy in another app, or needs https/localhost. All say "Switched to Draw, and everything ZIBO learned is kept".
  - **Hints:** "Draw something first" and "camera isn't ready" are now marked as hints. `work()` shows them as a warning toast and doesn't log them with `console.error`.
- `public/index.html` / `style.css`: an Undo button next to Clear, the pad focusable with a descriptive label, and smooth (not pixelated) rendering for the pad. No text selection while drawing.
- `test/drawpad.test.js` (new, 5 tests): pointer mapping with a scaled display, an offset page and a border; undo, clear, undo-of-clear, and no surprise restore; tap = dot and smooth curves; white background painted first; strokes at least as thick as before.

### How it was checked
- `npm test`: 60/60 pass. `rules.js` and `memory.js` are unchanged, and so are THRESHOLD/MARGIN.
- **Blocked camera** (this browser pane denies it with `NotAllowedError`): Continue → Draw, with "Camera access is blocked. Switched to Draw, and everything ZIBO learned is kept. To use the camera, allow it…". Vocabulary was 12 words before and after.
- **Real mouse input** (the browser's mouse tool):
  - A stroke and a tap landed within 1 px horizontally.
  - Vertically both were about 5 px low by the same amount, which matched my screenshot-to-page conversion factor (1.254), not the pad. So I re-checked with pointer events at **exact** page coordinates through the same handlers: the mouse dot centred at (99.7, 99.7) for (100, 100) and the pen dot at (299.7, 399.7) for (300, 400). A touch stroke ended by `pointercancel` left **no** stray ink on a following hover move.
  - Background fully opaque.
  - The pane's pixel density changed between calls (1× and 1.5×), and the pad resized to 558 and 839 internal px to match.
- **Undo / Clear:** 3 strokes → Undo removed one → Clear emptied it → Undo restored the cleared strokes. Buttons enable and disable to match.
- **Blank pad:** Teach and "What is this?" refused with "Draw something first"; nothing taught. After the hint change: a warning toast and no console error.
- **Draw feeds CLIP:**
  - Drew rings centred at (0.3, 0.3) and taught "ball": the saved thumbnail's ink centre is (0.29, 0.29) and it's fully opaque.
  - + Test added a ball test picture.
  - "What is this?" → "ball" 100%.
- **Camera ↔ Draw** with a test-only stand-in camera (a magenta canvas stream in place of `getUserMedia`, since the real camera is blocked here):
  - Camera on: live track, 320×240 frames.
  - → Draw: track `ended`, no source, drawing kept.
  - → Camera: new live track.
  - Teach in Camera mode saved a magenta thumbnail (192, 0, 192), so the camera frame was used, not the drawing.
  - Firing `ended` on the track (unplugged) → Draw, with "The camera stopped…".
  - Going to the title screen ended the track.
  - Afterwards I reloaded to remove the stand-in, and removed the test word "magenta" with the normal Forget button.
- **Screenshot:** a thick, smooth, crisp curve plus a tap dot, the darker yellow swatch, and the Undo and Clear buttons.
- **Older features re-tested with drawings:**
  - "???" with a Fix it button, and the voice said "blip"
  - Brain Map nearest list
  - Fix it → teach "zigzag" → "Fixed! … now 98%"
  - Accuracy meter: 23 → 24 dots
  - Counter: 13 words
  - The voice spoke "zigzag"

### Kept / changed / rejected
- **Kept:** pointer events (already used), the five pen colours (now darker), the 224×224 CLIP input size, and the 48×48 thumbnails.
- **Changed while verifying:** the blank-pad message first showed as a red error and was logged with `console.error`. It's guidance, so it's now a warning hint and not logged.
- **Rejected:** mirroring the Draw pad or the capture to match the mirrored camera preview. That would change what CLIP sees for camera examples already taught.
- **Not verifiable here:** a real webcam (blocked in this browser) and real touchscreen or pen hardware. The camera paths were exercised with a stand-in stream, and touch and pen with pointer events through the same handlers.

---

## 2026-11-28 · Layout reorganisation (no functionality changes)

**Goal:**
- The right column holds only the teaching console (Camera/Draw, name box, Teach, + Test, What is this?) and the dictionary.
- Brain Map and ZIBO's Mind sit side by side under the command bar.
- The accuracy meter becomes compact, with its instructions behind a "?" toggle.
- Panels are collapsible, with short hints instead of empty boxes.
- Same pixel style; fits a laptop screen where possible; stacks on narrow screens.

### What was written
- `public/index.html`:
  - The console now ends with the dictionary.
  - A new `#panels` area, a sibling of the stage column and the console, holds:
    - **Fix it** (full width, only shown when active)
    - **ZIBO's brain map**, **ZIBO's mind** and **Accuracy**, each a `<details class="panel">` with a header row (collapse arrow, title, "?" button)
  - The longer explanations moved into "?" help boxes: the map's PCA text, the mind's sure/??? rule, and the accuracy instructions.
  - The map count moved into its legend line, and the accuracy count is screen-reader-only (the meter already says "x of y right"), so headers stay on one line.
  - Element ids are unchanged, so all existing code still finds them.
- `public/style.css`:
  - `.layout` is a grid with areas "stage console" / "panels console". The console spans both rows, stays sticky, and scrolls internally.
  - The stage column's width follows the window height (`--stage-w: min(100%, max(560px, (100vh − 520px) × 240/110))`), so stage + command bar + panels fit a laptop. The command bar, quick words and dialog share that width.
  - The camera/draw square also follows the height (`min(100%, max(240px, 100vh − 470px))`).
  - The panels row is `1fr 1fr 250px` (map | mind | compact accuracy). The brain map canvas is a fixed 160px tall, and Mind pictures are capped at 84px.
  - Panel styles reuse the existing palette, borders, VT323/Silkscreen fonts and amber titles. A pixel triangle shows collapse state.
  - **At ≤1100px** the layout is one column in the order stage → console → panels, with map | mind side by side and accuracy full width.
  - **At ≤720px** the panels stack.
- `public/main.js`:
  - `renderBrainMap()` shows "Teach ZIBO a word, and each picture appears here as a dot." until there are examples.
  - `renderMindHint()` shows "Teach ZIBO a word, then ask “What is this?”", or "Ask “What is this?”…" once words exist, until the first test.
  - The empty accuracy meter says "Mark a few pictures with “+ Test”…".
  - The accuracy meter's test pictures sit behind "Test pictures (n, k wrong)", which remembers whether it's open.
  - "?" buttons toggle their help without collapsing the panel (they're inside the header).
  - Panel open/closed state is saved in `localStorage` (`alien-panels-v1`), and reopening the map redraws it at its real size.
  - The Fix it text now says "with the Teach button" instead of "below".

### How it was checked
- `npm test`: 60/60 pass. `rules.js` and `memory.js` are unchanged, and so are THRESHOLD/MARGIN.
- **Laptop, 1440×800 (emulated):**
  - stage 698→611px wide / 280px tall
  - command bar under it
  - panels row from y = 550: map, mind and accuracy at 350/350/250px wide
  - console on the right with only teaching controls and the dictionary
  - All three panel headers are one line (44px).
  - The first pass had wrapping headers and a 996px page. After the tweaks below it's 886px, with the extra coming from this profile's 13 words (two rows of quick-word chips, three legend rows). With a short vocabulary those are one row each, and the panels end about 20px above the bottom of an 800px screen. So it fits where possible, not always.
- **1024×768:** stage → console → panels; map and mind 475px each side by side, accuracy full width; no horizontal scroll.
- **Phone, 375×812:** everything stacked at 343px, no horizontal scroll, nothing wider than the screen. Screenshot checked.
- **Interactions:**
  - The accuracy "?" opened its help with the panel still open, and closed it again.
  - Collapsing the map and accuracy panels saved `{"map":false,"acc":false}`, and they stayed collapsed after a reload.
  - Reopened, the map redrew at 315×155 CSS px (×1.5 backing).
  - A "???" test showed the Fix it panel at the top of the panels area, full width.
- **Empty states** (new game in this test profile, which only held my test data):
  - map hint shown, canvas hidden
  - mind: "Teach ZIBO a word, then ask “What is this?”"
  - accuracy: the "+ Test" hint
  - dictionary: "ZIBO doesn't know any words yet."
- **Full re-test from scratch with drawings:**
  - Teach "friend" → the map replaced its hint, the mind hint changed, ZIBO said "blip friend meep" (evolving language + synthesized voice), counter 1.
  - Second "friend" + a test picture → accuracy 100%.
  - A face → "friend" with the nearest list at 99%, Chapter 1 complete, "Ship repaired this chapter: Comms (antenna)", "Ship 1/5 repaired".
  - Chapter 2: zigzag → "???" (voiced "blip") → Fix it → teach "zigzag" → Before/After → "Fixed!", and the accuracy chart gained a dot.
  - Screenshot at 1440×800 with Fix it open.
- **Console:** the only error entries are two from the *previous* task's blank-pad check (they point at old line numbers, before the hint change). The pane keeps console history across reloads, and nothing new was logged.

### Kept / changed / rejected
- **Kept:** every element id and every render function, so teaching, testing, Brain Map, accuracy, Fix it, "???", the guard, the voice, reactions and ship repair work unchanged. Their content just lives in new containers.
- **Changed after the first measurement:** headers wrapped ("ZIBO's brain map" + count + "?", "Accuracy" + count) and the page was 996px tall at 1440×800. I moved the counts out of the headers, kept titles on one line with an ellipsis, shrank the map canvas from 190 to 160px, made legend text smaller, and let the stage give up more height. Re-measured: one-line headers, 886px page.
- **Decided:** Fix it moved out of the right column (the brief allows only console + dictionary there) to a full-width slot at the top of the panels, next to the Mind panel that triggers it.
- **Decided:** accuracy is a third, narrower column beside map | mind on wide screens rather than a row below them, because the row below would push the main view well past a laptop screen.
- **Not done:** making the quick words or map legend scroll sideways to save height. That would change how they behave, and the brief said layout only.
- **Testing mistake, reported:** one script started before the Chapter 1 intro had finished, hit the time limit and kept running. Its clicks landed on locked buttons, so nothing was taught or changed. I checked the state and split later steps into short calls.

---

## 2026-11-28 · Generated background music (Web Audio, no files)

**Goal:**
- a calm, spacey, gapless loop (slow pad, soft arpeggio, low drone)
- more layers as the vocabulary grows, and a bright sting on ship repairs
- start on the first click
- low default volume, ducked while ZIBO speaks
- separate music and voice mutes plus a volume slider, all saved
- pause when the tab is hidden
- no audio lag

### What was written
- `public/music.js` (new):
  - **`planBars(from, to, layers)`** (pure) lists notes per bar at 72 BPM over an 8-bar progression: Am(add9) → Fmaj7 → C(add9) → Em7, two bars each.
    - **Pad:** four detuned, low-passed saws per chord, starting 0.5 s early and ringing 1 s past their two bars, so chords cross-fade.
    - **Arpeggio:** a soft triangle-wave up-and-down eighth-note figure over the chord, an octave up.
    - **Sparkle:** a high sine bell every two bars.
    - **Bass:** soft sub notes on beats 1 and 3.
  - **`layersFor(words)`:**
    - 0 words: drone only
    - 1+: + pad
    - 3+: + arpeggio
    - 6+: + sparkle
    - 10+: + bass
  - **`STING`:** a quick rising A-major figure, A5 → C♯7.
  - **`volumeGain(v)`** = 0.32·v². The default slider is 45% (gain ≈ 0.065).
  - **Sound:**
    - `buildMix()`: one gain bus per layer, faded with `setTargetAtTime`, and a dotted-eighth echo on the arpeggio and sparkle.
    - `startDrone()`: two detuned sines on A1 plus a triangle on E2, through a low-pass whose cutoff breathes on a 0.06 Hz LFO.
    - `playNotes()`: the pad swells and releases slowly; the plucks have short exponential envelopes.
  - **Live engine (`createMusic`):**
    - Gapless by design: it schedules bars **1.6 s ahead** on the AudioContext clock every 250 ms. Bar 8 follows bar 7 exactly like any other bar, so the loop never restarts.
    - Gain chain: layers → duck → output (0 when paused or muted) → volume → speakers. The sting has its own path, so it isn't ducked.
    - `duck(seconds)` drops to 0.3 and glides back. `setHidden` / `setMuted` / `setOn` stop and start the scheduler and fade the output.
    - Settings `{on, volume}` are saved in `alien-music-v1`.
    - A read-only `debug()` and an `instances` list exist for checks.
- `public/main.js`:
  - `startMusic()` runs on the first `pointerdown`/`keydown` (capture phase), resumes the shared AudioContext, then starts the engine.
  - `visibilitychange` → `music.setHidden(document.hidden)`.
  - `renderLanguage()` → `music.setWords()`, so layers follow the vocabulary.
  - `announceRepair()` → `music.sting()`.
  - **New helper `voiceLine(text)`**, used for *every* ZIBO line including the voice sample: it speaks through the guarded synthesized voice and ducks the music for exactly the line's length.
  - The main sound mute also mutes the music and greys out the slider.
- `public/index.html` / `style.css` / `sprites.js`: an `.audio-controls` group in the top bar with a **music button** (new pixel note icon, `aria-pressed`, "Mute/Unmute music"), a pixel-styled **volume slider** (label and `aria-valuetext`), the existing **voice button**, and the main **sound button**. The slider is narrower on phones.
- `test/music.test.js` (new, 7 tests):
  - layers by vocabulary
  - **the loop repeats exactly every 8 bars**
  - **the pad has no silent moment across three loops**, checked every 50 ms
  - arpeggio notes come from the current chord; inactive layers get no notes
  - the sting rises and sits above the loop
  - the default volume is low and 0 is silent

### How it was checked
- `npm test`: 67/67 pass. `rules.js` and `memory.js` are unchanged, and so are THRESHOLD/MARGIN.
- **Gapless loop (offline render in the page):**
  - All layers rendered for two loops (55 s).
  - The quietest 50 ms window anywhere was RMS 0.11, and 0.17–0.43 around the loop point. No silence anywhere.
  - Without the drone, loop 2 vs loop 3 envelopes match within 0.018 of a 0.215 peak. The remainder is because the 26.67 s loop isn't a whole number of 50 ms windows.
- **First click:**
  - After a reload, before any click, the music hadn't started.
  - One real mouse click on empty title-screen space started it: running, drone + pad for 2 words, volume gain 0.065. The first scheduling pass took 1.2 ms.
  - (My first post-reload click landed before the page's listeners were set up, so it didn't count. Re-clicked once the page was loaded.)
- **Pause when hidden (live):**
  - In this session the app window wasn't in front, so the page was genuinely `hidden` except briefly after each real click.
  - Sampled every 100 ms: while visible the scheduler ran and the output faded up (0.026 after about 200 ms); within 200 ms of going hidden it stopped and the output faded to 0.
  - For the remaining live checks I set the engine's own `setHidden(false)` from the page, check-only, so it could be observed running.
- **Ducking:** ZIBO's sample line (0.74 s) took the duck to 0.305 within 0.2 s, held it at 0.30 while speaking, then back to 0.99 about 1.5 s later.
- **Layers:** with real teaching in Chapter 2 (cup ×2, ball ×2), the third word added the arpeggio (drone + pad → drone + pad + arp).
- **Sting:** finishing Chapter 1 again (a face → "friend") repaired the antenna and played the sting once (count 0 → 1). Offline, the sting measures 2,723 zero crossings per second vs 605 for the arpeggio.
- **No lag:**
  - 8 s with music on vs 8 s off, measured with a MessageChannel ping every 20 ms (not throttled in hidden pages) and a long-task observer.
  - Median event-loop delay was 0.1 ms in both; the 99th percentile was 0.2 ms in both. The worst single delay was 3.6 ms with music (0.3 ms without), well under one 16.7 ms frame.
  - **No long tasks** in either run.
  - The scheduler averaged **0.09 ms per pass** (32 passes, 40 notes). Its slowest ever was 8.7 ms, probably the first pass.
  - Audio thread: one full 8-bar loop with all layers at 48 kHz rendered offline in 816 ms for 26.7 s of audio, **33× faster than real time (about 3% load)**.
- **Controls and saving:**
  - The slider at 20% → gain 0.0132 (target 0.0128, still easing in).
  - The music button mutes the music, sets aria-pressed to false, greys out the slider, and leaves the voice on.
  - The main sound mute stops the music and greys out the slider.
  - After a reload, volume 20% and music off were restored, voice still on. I then set the music back to the defaults (on, 45%).
- **Older features re-tested:**
  - star → "???" (voiced "blip zrrk meep")
  - Fix it → "Fixed!"
  - + Test → accuracy chart 6 → 7 dots
  - Brain Map nearest list
  - counter and music both at 5 words
  - Earlier in the session: drawing, chapter completion with ship repairs and the toast, and the reactions ran during the music checks.
  - Console: no music errors. The only errors are the expected offline `503`s and one stale entry from an old line number.

### Kept / changed / rejected
- **Changed (found while verifying):** the voice button's sample line didn't duck the music. It called the voice directly, not the dialog path where I'd added ducking. Both now go through one `voiceLine()` helper. Re-checked: duck to 0.30 during the sample.
- **Changed:** the first sting started at A6 per my plan but ended up overlapping the arpeggio's top note (the unit test caught it). It now runs A5 → C♯7, entirely above the loop's main range.
- **Kept:** the drone's slow filter breathing (16.7 s cycle) doesn't line up with the 26.7 s loop, so the drone never sounds exactly repeated. That's deliberate for a "drifting in space" feel, and it's why loop-to-loop comparisons were done without the drone.
- **Kept:** "pause when hidden" pauses only the music (scheduler stopped, output faded), not the whole AudioContext, so sound effects and the voice behave exactly as before.
- **Kept:** the main sound button is still the master mute (effects, voice and music). Music and voice each have their own mute too, as asked.
- **Rejected:** `AudioBufferSourceNode` loops of a pre-rendered bar. That risks a click at the seam and can't grow layers smoothly; scheduling ahead avoids both.
- **Not verified:** how it *sounds* to a person, since I can't listen from here. Everything above is measured.
- **Testing mistakes, reported:**
  - I again ran a test step while a chapter intro had the buttons locked (`ready: false`). The click did nothing; I finished the intro and redid it.
  - My check-only "visible" override was reset by real visibility changes during one repair, so that sting was correctly suppressed. I re-ran it with the override held for the step.

---

## 2026-11-28 · Layout fix: one grid, aligned edges (layout only)

**Goal:**
- one two-column grid where the mission, scene, narrator and panel row share the same edges
- Brain Map and Mind at equal width and height
- the mission as a one-line strip above the scene
- a 4:3 camera box of about 180 px
- Accuracy compact in the right column under a compact dictionary
- a one-line narrator bar
- a clear button hierarchy with readable disabled buttons
- one panel style
- fits 1366×768, looks good at 1920×1080, stacks on narrow screens

### Diagnosis (measured at 1366×768 before changing anything)
- **Scene narrower than the panels.** `.stage-col > * { width: var(--stage-w) }` set the scene's width from the window *height* (`max(560px, (100vh−520px)·240/110)` → 560 px), centred in a 903 px column, while the panel row used the full column. Result: scene at x 193–753, panels at 22–925. I introduced this rule in the previous layout round. The scene's offset shadow (`9px 9px 0 3px`) also pushed its visual edge out by about 12 px.
- **Unequal panels:** `.panels { align-items: start }` let each panel size to its content (334 / 394 / 272 px).
- **Mission covering the scene:** `position: absolute` inside the scene, `width: min(380px, 50%)` → 277×247 on a 257 px-tall scene.
- **Camera too big:** a square sized `min(100%, max(240px, 100vh−470px))` → 298×298. The console's content was 977 px in a 736 px column.
- **Other causes:** Accuracy was a third column in the bottom row; dictionary cards were at least 76 px wide; the narrator was at least 104 px tall; "What is this?" was a full-width block, louder than Teach; disabled buttons were `opacity .45` + grayscale; `.card` and `.panel` used different headers and padding; `.glass` added a 6 px offset shadow; the page was 1370 px tall.

### What was changed
- **`index.html`** (all element ids kept, each exactly once; checked with a script):
  - **Main column:** a mission strip, then a `stage-frame` holding the scene, then the narrator bar, the command bar and quick words, then `#panels` (Fix it full width; Brain Map | Mind).
  - **Right column:**
    - `teach-box`, with the Camera/Draw tabs in the header row (the "Teaching console" heading kept for screen readers)
    - the 4:3 camera/draw box and pen tools
    - name + **Teach**
    - **What is this?** + quiet "+ Test"
    - the dictionary and Accuracy as `details.panel`s
  - "Go" in the command bar is now a quiet small button.
- **`style.css`:**
  - **Grid and spacing:** `.layout` is one grid, `minmax(0,1fr) 340px`, with shared `--gap`/`--pad` (12 px) tokens. The main column is a flex column whose blocks all span its full width. No offset shadows on layout boxes.
  - **Scene:** sits in a full-width bordered frame. Its height is capped (`--stage-h: clamp(200px, 100vh − 480px, 640px)`) and it keeps its 240:110 pixel ratio, centred in the frame. That letterboxing is what lets every edge line up while the scene still fits a laptop.
  - **Mission:** a one-line flex strip. CSS shows only the current objective (or the last one when all are done), plus a step count and small ship chips.
  - **Narrator:** a flex bar with the speaker tag, the text, and Continue on the right.
  - **Panels:** `align-items: stretch`, equal heights. Brain Map canvas is 130 px tall.
  - **Right column:** sticky, height = the screen minus the top bar and padding, so it never stretches the page.
  - **Camera box:** `aspect-ratio: 4/3; width: min(100%, 240px)` (→ 240×180), with `contain: size` so the draw canvas's internal pixels can't widen it. The draw pad is the centred square inside it, and the finder corners frame that square (what CLIP sees).
  - **Buttons:** Teach gets `.btn-teach` (largest green); "What is this?" is violet at normal size; "+ Test", Undo, Clear and Go are small ghost buttons. Disabled buttons are flat, dashed and muted grey, readable, with no opacity fade.
  - **Panel style:** `.card` and `.panel` share the same border, header size and colour, padding and gaps.
  - **Dictionary:** a one-row grid of 40 px thumbnails with labels that scrolls when ZIBO knows more.
  - **Accuracy:** the number beside a small chart, plus the "Test pictures" toggle. The "x of y right" sentence stays for screen readers; the instructions are behind "?".
  - **Responsive:** at ≤1100 px it's one column, and the console splits into teach box | dictionary + accuracy. At ≤720 px everything stacks, the mission strip wraps, and the top bar shrinks to fit 375 px.
- **`main.js`** (display only): the mission strip gets a "2/3" step count and the full objective list as a tooltip, so the one-line view hides nothing.

### How it was checked
- `npm test`: 67/67 pass. `rules.js` and `memory.js` are unchanged, and so are THRESHOLD/MARGIN. No logic module was edited this round.
- **1366×768** (emulated in the browser pane, edges measured with `getBoundingClientRect`):
  - Every main-column block (mission, scene frame, narrator, command bar, panels) starts at x 16 and ends at x 994; the right column runs 1010–1350; 16 px between them.
  - No overlaps between neighbouring blocks. The mission strip ends above the scene.
  - Brain Map and Mind are both 215 px tall. The camera box is 240×180. Teach, "What is this?" and "+ Test" are on screen.
  - **The page doesn't scroll (exactly 768 px) and the right column doesn't scroll** (Accuracy ends at its bottom, 752).
  - Screenshots taken.
- **1920×1080:** main-column blocks at 36–1528, right column 1544–1884; the scene is 1310×600 centred in its frame; equal panels; no scrolling. Screenshot taken.
- **1024×768:** one column; mission, scene, panels and console all at 16–993; map | mind side by side; teach box | side panels side by side.
- **Phone (375×812):** everything stacked at 12–363. Found and fixed two overflows (see below). Final: page width 375, nothing wider than the screen, camera box 240×180, draw pad 175×175.
- **Narrator:** restarting the chapter showed the bar 12 px under the scene with the same edges, the command bar hidden, and Continue vertically centred 11 px from the right. A very long line (about 110 characters) wraps to two lines (74 px) rather than being cut off.
- **Functional re-test at 1366×768:**
  - Teach (drawing) → "ZIBO learned “ball” · 3 examples", and ZIBO said "meep ball".
  - "What is this?" on a triangle → "???" (star 82 / friend 82 / cup 81), with the Fix it button, the Brain Map nearest list, and equal panels.
  - Fix it → pre-filled "star", retyped as "tent" → "Fixed!", with Before/After. The Fix it panel sits above Brain Map | Mind with the scene's exact edges, and the accuracy chart gained a dot.
  - A dot drawn at pad (60, 40) landed at (59.8, 39.8) on the resized pad.
  - Music, voice and sound buttons still toggle.
  - Locked buttons during the chapter intro showed the new readable disabled style.
- **Screenshot limitation:** the browser pane only repaints while the app window is in front. The final "Fix it open" screenshot came back stale (it showed 5 words while the page had 6), so that state is verified by measurements and DOM reads, not an image.

### Kept / changed / rejected
- **Changed while verifying:**
  1. **Page 818 px at 1366×768.** The sticky right column used `max-height: 100vh − 24px` but starts under the 58 px top bar, so it stretched the page. It's now `100vh − 74px`.
  2. **Right column 820 px of content in 694 px.** Fixed by putting the Camera/Draw tabs in the console header row, making Accuracy number + chart only, using one-row 40 px dictionary thumbnails, and evenly trimming header and button padding. The 180 px camera box was kept.
  3. **Dictionary scrollbar with only 5 words.** Cards were 79 px in a 66 px row because thumbnails stretched to the card width. Thumbnails are now 40 px.
  4. **Phone top bar was 420 px wide** (the music button and slider were added last round). Smaller icon buttons and slider, word count without the "words" label, and the chapter title truncates.
  5. **Phone teaching box was 381 px in a 351 px column.** The draw canvas's internal pixel width counted toward its box's minimum width. Fixed with `contain: size` on the box.
- **Kept:** every element id and every JS behaviour. Fix it stays a full-width panel in the main column (the brief didn't place it). It still pushes the page longer while it's open, which is expected.
- **Decided:** the narrator is one line when the text fits, and wraps to a second line for long story lines instead of truncating them.
- **Rejected:** stretching the scene to the full column width at laptop sizes. Its 240:110 ratio would make it too tall to fit 768 px. The full-width frame gives aligned edges instead, with letterboxing at the sides.
- **Rejected:** a separate horizontal scroll for the dictionary. A one-row grid that scrolls vertically keeps thumbnails in reading order.
