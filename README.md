# Teach the Alien

> **ZIBO crash-landed in your backyard. It doesn't know a single Earth word. You're its only teacher.**

A story-driven pixel-art browser game where an AI alien knows **only what you teach it**. You show it things through your webcam, or draw them, and watch a real AI learn, guess, get it wrong, and improve. All of the vision runs inside your browser.

<p align="center">
  <a href="https://www.youtube.com/watch?v=6Tjezu6M97s"><b>▶ Watch the demo video</b></a>
  &nbsp;·&nbsp;
  <a href="LIVE_URL"><b>🎮 Play it live</b></a>
  &nbsp;·&nbsp;
  <a href="#quick-start"><b>💻 Run it locally</b></a>
</p>

![Node.js >=20.12](https://img.shields.io/badge/Node.js-%3E%3D20.12-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Zero Dependencies](https://img.shields.io/badge/npm_dependencies-0-4fa36a?style=flat-square)
![Phaser 3.80.1](https://img.shields.io/badge/Phaser-3.80.1-7f5af0?style=flat-square)
![In-Browser CLIP](https://img.shields.io/badge/Vision-CLIP_in--browser-f2c46d?style=flat-square)
![Gemini](https://img.shields.io/badge/Language-Gemini-4285F4?style=flat-square)
![Tests](https://img.shields.io/badge/tests-71_passing-8fd48a?style=flat-square)

<p align="center">
  <a href="https://www.youtube.com/watch?v=6Tjezu6M97s">
    <img src="https://img.youtube.com/vi/6Tjezu6M97s/maxresdefault.jpg" alt="Teach the Alien demo video on YouTube" width="820">
  </a>
  <br><sub>Click to watch the 3-minute demo on YouTube</sub>
</p>

---

## Contents

- [Why we built it](#why-we-built-it)
- [Features](#features)
- [How ZIBO learns](#how-zibo-learns)
- [The story](#the-story)
- [Quick start](#quick-start)
- [How to play](#how-to-play)
- [Project structure](#project-structure)
- [Safeguards](#safeguards)
- [Testing and accessibility](#testing-and-accessibility)
- [Built with](#built-with)
- [Team](#team)

---

## Why we built it

A quarter of U.S. teens already use ChatGPT for schoolwork (Pew Research Center, 2024). Almost none of them have seen how an AI actually learns. The AI4K12 guidelines say every student should understand that *computers can learn from data*.

Teach the Alien flips the relationship. Instead of using an AI, you **teach** one, starting from nothing. Every blank stare is a lesson about training data, and every confident mistake is a lesson about bias. It's built for students aged 11–16, and for classrooms.

---

## Features

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/devpost/03-teaching-friend.png" alt="Drawing a face on the pad and teaching ZIBO the word friend">
      <p><b>Teach by drawing or webcam.</b> Show ZIBO something, name it, press Teach. Two examples are enough for a first word.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/devpost/06-zibos-mind-and-brain-map.png" alt="ZIBO's mind panel showing cup 98% and the brain map">
      <p><b>See inside its head.</b> <i>ZIBO's mind</i> shows what it saw, its closest memory, and its top three guesses against a "sure" line.</p>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="docs/devpost/07-brain-map-closeup.png" alt="Brain map with a new picture linked to its three nearest memories">
      <p><b>Brain map.</b> Every taught example becomes a dot. A new picture lands next to its three closest memories, with their real similarity scores.</p>
    </td>
    <td valign="top">
      <img src="docs/devpost/05-accuracy-meter.png" alt="Accuracy meter at 100% with a climbing chart and test pictures">
      <p><b>Accuracy meter.</b> Mark "+ Test" pictures that ZIBO never learns from, then watch its real accuracy climb as you teach.</p>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="docs/devpost/08-never-seen-a-book.png" alt="ZIBO unsure about a book it has never seen">
      <p><b>Honest mistakes.</b> ZIBO has never seen a book, so it calls one a cup. When it isn't sure, it says "???" instead of guessing.</p>
    </td>
    <td valign="top">
      <img src="docs/devpost/09-fix-it-before-after.png" alt="Fix it panel: before ??? and after book 98%, Fixed!">
      <p><b>Fix it.</b> After a wrong answer, teach one more example and the same picture is re-tested automatically, with before and after side by side.</p>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="docs/devpost/10-talk-in-plain-english.png" alt="Typing could you grab the blue cup please">
      <p><b>Talk in plain English.</b> Gemini turns "could you grab the blue cup please" into an action. A code filter means ZIBO only acts on, and only says, words you taught it.</p>
    </td>
    <td valign="top">
      <img src="docs/devpost/13-launch.png" alt="The repaired saucer lifting off, Ship 5/5 repaired">
      <p><b>A story with stakes.</b> Every chapter repairs a visible part of the ship. A final exam on pictures ZIBO has never seen sends it home.</p>
    </td>
  </tr>
</table>

**Also:**
- **Evolving language:** with one word ZIBO babbles in alien noises ("zrrk blip friend meep!"). By five words, it's talking ("blue cup! ball!").
- **Its own voice and music, made in code:** the voice and music are generated with the Web Audio API. There are no audio files.
- **Reactions:** rings when it learns, "?" marks when it's confused, a flip when it gets it right.
- **Works offline:** without a Gemini key, ZIBO babbles in alien and uses a local command parser. The game stays fully playable.

<details>
<summary><b>More screenshots</b></summary>
<br>

| | |
|---|---|
| ![Title screen](docs/devpost/01-title-screen.png) | ![How ZIBO learns](docs/devpost/02-how-zibo-learns.png) |
| ![ZIBO recognises you](docs/devpost/04-zibo-recognises-you.png) | ![ZIBO beside the repaired ship](docs/devpost/11-zibo-fetches-the-blue-cup.png) |
| ![Final exam](docs/devpost/12-final-exam.png) | ![ZIBO made it home](docs/devpost/14-zibo-made-it-home.png) |
| ![Free play with every panel](docs/devpost/15-free-play-full-game.png) | |

</details>

---

## How ZIBO learns

ZIBO doesn't retrain a model. Its whole memory is the list of examples you taught it.

1. **Eyes.** [CLIP](https://huggingface.co/Xenova/clip-vit-base-patch32) runs in your browser through Transformers.js. It turns each picture into a list of 512 numbers (an *embedding*). Pictures never leave your device.
2. **Memory.** Each Teach stores that embedding under the word you typed (in `localStorage`).
3. **Recognition.** A new picture is compared with every stored example by cosine similarity. Each word scores its closest example:

$$
s_w = \max_{\mathbf{e} \in \mathcal{E}_w} \frac{\mathbf{q} \cdot \mathbf{e}}{\lVert \mathbf{q} \rVert \lVert \mathbf{e} \rVert}
$$

4. **"I don't know."** A guess only counts as sure if it clears **80%** *and* beats the runner-up by at least **4 points**. Otherwise ZIBO answers `"???"`.
5. **Voice.** Gemini receives only text: the situation and the list of taught words. Every reply passes through `guardSpeech()`, which swaps any untaught word for an alien noise (`zrrk`, `blip`, `meep`).

The **brain map** projects the embeddings to 2D with PCA, written from scratch with power iteration (no maths library). The **accuracy meter** keeps its test pictures in a separate store, so they can never match themselves.

---

## The story

ZIBO's saucer has five damaged systems. Every chapter pairs a repair with a core AI idea.

| Chapter | What you do | Ship part repaired | AI lesson |
|---|---|---|---|
| **1 · The Crash** | Teach `friend` from your face (or a drawing), then check ZIBO knows it | Comms (antenna) | Starting from zero |
| **2 · A Strange New World** | Teach `cup` and `ball`, then test a new cup | Scanner (half: amber) | Labels |
| **3 · The Great Confusion** | ZIBO calls a book a cup. Test it, teach `book`, re-check `book` and `ball` | Scanner (calibrated: green) | Mistakes and missing data |
| **4 · Mission Home** | Teach `blue`, then say `take blue cup` and `push ball` | Fuel tank and engine nozzle | From words to actions |
| **5 · The Journey Home** | Final exam: a cup, ball, book and your face it has never seen | Nav (tail fin) | Testing and bias |
| **Free play** | Teach anything, give any order | All systems online | Open experimentation |

Progress and ZIBO's vocabulary are saved in `localStorage`, so you can resume any time.

---

## Quick start

**Play online:** [LIVE_URL](LIVE_URL)

**Run it locally.** You need **Node.js 20.12+** and Chrome or Edge. There is no `npm install`, because the project has zero dependencies.

```bash
git clone https://github.com/Omee1612/Knowhere.git
cd Knowhere
cp .env.example .env      # optional: add a Gemini key for ZIBO's online voice
npm start
```

Open **http://localhost:3000**. The first load fetches Phaser, the fonts and the CLIP model from CDNs, and the browser then caches them.

| Variable (`.env`) | Default | What it does |
|---|---|---|
| `GEMINI_API_KEY` | *(empty)* | Optional key from [Google AI Studio](https://aistudio.google.com/apikey). Without it, ZIBO uses offline replies and a local command parser. |
| `GEMINI_MODEL` | `gemini-flash-latest` | Any Gemini model name. `gemini-flash-lite-latest` is fast and cheap. |
| `PORT` | `3000` | Local server port. |

**Deploy to Netlify:** `netlify.toml` publishes `public/`, and `netlify/functions/api.mjs` serves `/api/say` and `/api/command`. Set `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) in the site's environment variables. The key never reaches the browser.

---

## How to play

1. **Teach:** hold an object up to the webcam, or switch to **Draw** and sketch it. Type a one-word name and press **Teach**. The word box suggests the next word the mission needs.
2. **Check:** press **What is this?**. *ZIBO's mind* and the *brain map* show how it decided.
3. **Fix:** if it's wrong, press **Fix it**, teach another example, and the same picture is re-tested automatically.
4. **Measure:** use **+ Test** to save pictures ZIBO never learns from, and watch the accuracy meter.
5. **Command:** type orders like `take cup` or `could you push the ball`, or tap the **Quick words** chips.

---

## Project structure

```text
├── server.js                 # Static server + Gemini relay (/api/say, /api/command); no npm dependencies
├── lib/alien-api.js          # Shared Gemini prompts, input cleaning and the speech guard (server + Netlify)
├── netlify/functions/api.mjs # Netlify serverless version of the API
├── public/
│   ├── index.html, style.css # Screens, pixel UI, layout, reduced-motion rules
│   ├── main.js               # Game flow, missions, teaching console, panels
│   ├── story.js              # Five chapters, objectives, ship repairs, AI lessons
│   ├── scene.js, sprites.js  # Phaser stage; all pixel art is generated in code
│   ├── vision.js             # CLIP embeddings in the browser (Transformers.js)
│   ├── memory.js             # Taught examples + cosine-similarity ranking
│   ├── brainmap.js, brainview.js  # PCA to 2D + the brain map drawing
│   ├── accuracy.js           # Test set and accuracy scoring
│   ├── fixit.js              # Fix it rules (failed? which word? fixed?)
│   ├── language.js           # Evolving alien language
│   ├── rules.js              # Vocabulary guard, command checks, offline parser
│   ├── alien.js              # Client for the API, with offline fallback
│   ├── alienvoice.js, music.js, audio.js  # Synthesized voice, music and sound effects
│   ├── drawpad.js, dialog.js # Draw pad; narration and speech bubbles
├── test/                     # 71 automated tests (node --test)
├── docs/devpost/             # Screenshots
├── video/                    # How the demo film was made (recorder + HyperFrames scenes)
└── DEV_AI_LOG.md             # Every AI-assisted change: what, how it was checked, what was kept
```

---

## Safeguards

| Situation | What happens |
|---|---|
| **No camera, or permission denied** | The console switches to the Draw pad and says why. |
| **Unsure recognition** | Under 80%, or within 4 points of the runner-up, means `"???"` and a prompt to teach more varied examples. |
| **Gemini uses an untaught word** | The server retries once with a stricter prompt. Any remaining forbidden words become alien noises. |
| **No API key, offline or timeout** | Offline replies and the local command parser take over, and the badge shows `AI voice: offline`. |
| **Unknown word in a command** | ZIBO looks confused and names the exact word you haven't taught yet. |
| **Wrong item delivered to the ship** | The ship spits it back out, so you can retry straight away. |
| **Fix it re-test** | A "fixed" re-run never completes a "show ZIBO a *new* …" goal. A fair test needs a picture ZIBO hasn't learned from. |

---

## Testing and accessibility

```bash
npm test
```

**71 tests** cover:
- the vocabulary guard and command parsing
- similarity ranking, the PCA maths and accuracy scoring
- the Fix it rules
- the voice, music and draw pad logic
- the language generator, which never produces an untaught word across 0–10 words × 4 moods × 19 seeds
- that every chapter is winnable and every ship part visibly changes when repaired

**Accessibility:**
- Full keyboard play. `Enter` or `Space` advances dialogue.
- Live ARIA regions announce ZIBO's speech, toasts and scene changes.
- Separate mutes for sound, music and ZIBO's voice, plus a volume slider.
- `prefers-reduced-motion` turns off shake, hops and flips. Story-critical changes still happen.

---

## Built with

- [Phaser 3.80.1](https://phaser.io/): 2D game engine
- [Transformers.js 3.0.2](https://huggingface.co/docs/transformers.js) + [`Xenova/clip-vit-base-patch32`](https://huggingface.co/Xenova/clip-vit-base-patch32): in-browser vision
- [Google Gemini API](https://ai.google.dev/): optional dialogue and command parsing
- Web Audio API: voice, music and sound effects, synthesized in code
- Node.js (built-in modules only) and Netlify Functions
- [VT323](https://fonts.google.com/specimen/VT323) and [Silkscreen](https://fonts.google.com/specimen/Silkscreen) fonts

---

## Team

Made by **Sajid Alam Chowdhury** and **Nazifa Jahan** for the **Global AI Builder's Challenge 2026** (Nov 21–28).

We built it with AI-assisted development (Claude Code). Every AI-written change is logged in [`DEV_AI_LOG.md`](DEV_AI_LOG.md), with what was written, how it was checked in the running game, and what we kept, changed or rejected.
