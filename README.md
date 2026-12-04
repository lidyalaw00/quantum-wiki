# Quantum Wiki

A small wiki on quantum mechanics and quantum information, written in plain words, with neat equations, pictures and minigames.

**Live site:** https://lidyalaw00.github.io/quantum-wiki/

## What is inside

The wiki follows the three parts of the NCKU Quantum Mechanics I course (based on Sakurai's *Modern Quantum Mechanics*): fundamental concepts, quantum dynamics and angular momentum. Every chapter has plain-word explanations, neat equations, interactive figures and a quiz. Each part has an overview page with a concept map, a formula sheet and a review quiz.

### Start

| # | Page | File |
| --- | --- | --- |
|  | Home | `index.html` |
|  | Glossary (word list) | `glossary.html` |

### Part I · Fundamental concepts

| # | Page | File |
| --- | --- | --- |
|  | Overview and review quiz | `part-1.html` |
| 1.1 | The Stern–Gerlach experiment | `stern-gerlach.html` |
| 1.2 | Polarised light: an analogy | `polarization.html` |
| 1.3 | Kets, bras and state space | `kets.html` |
| 1.4 | Operators and observables | `operators.html` |
| 1.5 | Eigenkets, bases and matrices | `eigenkets.html` |
| 1.5+ | Projectors | `projectors.html` |
| 1.6 | Measurement | `measurement.html` |
| 1.7 | Spin ½ operators | `spin-half.html` |
| 1.7+ | Qubit projectors and the Bloch sphere | `qubit-projectors.html` |
| 1.8 | Compatible and incompatible observables | `compatible.html` |
| 1.9 | Variance and uncertainty | `uncertainty.html` |
| 1.10 | Change of basis | `change-of-basis.html` |
| 1.11 | Position, momentum and translation | `position-momentum.html` |
| 1.12 | Wave functions and wave packets | `wave-functions.html` |

### Part II · Quantum dynamics

| # | Page | File |
| --- | --- | --- |
|  | Overview and review quiz | `part-2.html` |
| 2.1 | Time evolution | `time-evolution.html` |
| 2.2 | Stationary states and spin precession | `stationary-states.html` |
| 2.3 | Time–energy uncertainty | `time-energy.html` |
| 2.4 | Schrödinger and Heisenberg pictures | `heisenberg-picture.html` |
| 2.5 | The harmonic oscillator | `harmonic-oscillator.html` |
| 2.6 | Oscillator motion and coherent states | `coherent-states.html` |
| 2.7 | The wave equation and probability flow | `wave-equation.html` |
| 2.8 | Gauge freedom and Aharonov–Bohm | `aharonov-bohm.html` |

### Part III · Angular momentum

| # | Page | File |
| --- | --- | --- |
|  | Overview and review quiz | `part-3.html` |
| 3.1 | Rotations and angular momentum | `rotations.html` |
| 3.2 | Rotating a spin ½ | `spin-rotations.html` |
| 3.3 | Mixed states and the density operator | `density-operator.html` |

### Minigames

| # | Page | File |
| --- | --- | --- |
|  | All minigames | `minigames.html` |
|  | Stern–Gerlach Lab | `sg-lab-game.html` |
|  | Polariser Puzzle | `polarizer-game.html` |
|  | Guess the Qubit | `guess-state-game.html` |
|  | Commute or Not? | `commute-game.html` |
|  | Bloch Sphere Explorer | `bloch-sphere-game.html` |
|  | Spin Pilot | `precession-game.html` |
|  | Ladder Climber | `oscillator-game.html` |
|  | Quantum Circuit Challenge | `circuit-game.html` |
|  | CHSH Bell Test | `chsh-game.html` |
|  | BB84 Secret Key Game | `bb84-game.html` |

Other folders:

- `assets/` — shared style (`style.css`), shared script (`site.js`: menu, search, dark mode, maths), quizzes (`quiz.js`), plots (`plot.js`) and one script per page in `assets/js/`.
- `games/` — the four QNFI minigames (Bloch sphere, BB84, quantum circuit, CHSH Bell test) as stand-alone pages. They are shown inside their game pages and can also be opened full screen.

## Run it on your computer

Open `index.html` in a browser. For everything to work (the games are loaded in frames), it is best to use a tiny local server:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## Add a new page

1. Copy an existing page, for example `projectors.html`, and change its content.
2. Give its `<body>` a new `data-page="your-id"`.
3. Add the page to the `NAV` list (and a few lines to `SEARCH`) at the top of `assets/site.js`.
4. For a quiz, load `assets/quiz.js` after `site.js` and follow the example at the top of `quiz.js`.

Write maths with `\( ... \)` for inline formulas and `\[ ... \]` for display formulas. They are typeset by [KaTeX](https://katex.org). The "On this page" list is built automatically from the `<h2 id="...">` headings.

## Credits

The minigames come from the [minigames page](https://quantumncku.wixstudio.com/qnfi/blank-2) of the QNFI group at National Cheng Kung University (NCKU). The 3D sphere uses [three.js](https://threejs.org). The chapter content follows the course slides of NCKU Quantum Mechanics I (Prof. Yeong-Cherng Liang), which are based on J. J. Sakurai and J. Napolitano, *Modern Quantum Mechanics*.

## License

Original educational content, including lesson subpages, is licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) by Lidya (lidyalaw00), except where otherwise noted. Third-party materials and software code are excluded. See [LICENSE.md](LICENSE.md) for scope, attribution, and exceptions, or the [website license page](https://lidyalaw00.github.io/quantum-wiki/license.html).
