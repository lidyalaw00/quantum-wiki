# Quantum Wiki

A small wiki on quantum mechanics and quantum information, written in plain words, with neat equations, pictures and minigames.

**Live site:** https://lidyalaw00.github.io/quantum-wiki/

## What is inside

| Page | File | What it covers |
| --- | --- | --- |
| Home | `index.html` | Map of the site, suggested reading order, symbols used |
| Topic 1 · Projectors | `projectors.html` | What a projector is, rank, measurement, four-level demo |
| Topic 2 · Qubit projectors | `qubit-projectors.html` | Why every rank-one qubit projector is (I + r·σ)/2 with \|r\| = 1, step by step, plus a projector builder |
| Minigames | `minigames.html` | Overview of the games |
| Game · Bloch Sphere Explorer | `bloch-sphere-game.html` | 3D qubit state explorer, explanation and challenges |
| Game · BB84 Secret Key Game | `bb84-game.html` | Quantum key distribution simulator, explanation and challenges |
| Glossary | `glossary.html` | Plain-word meanings of every term |

Other folders:

- `assets/` — shared style (`style.css`), shared script (`site.js`: menu, search, dark mode, maths) and the two page widgets.
- `games/` — the two minigames as stand-alone pages. They are shown inside the game pages and can also be opened full screen.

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

Write maths with `\( ... \)` for inline formulas and `\[ ... \]` for display formulas. They are typeset by [KaTeX](https://katex.org). The "On this page" list is built automatically from the `<h2 id="...">` headings.

## Credits

The minigames come from the [minigames page](https://quantumncku.wixstudio.com/qnfi/blank-2) of the QNFI group at National Cheng Kung University (NCKU). The 3D sphere uses [three.js](https://threejs.org).

## License

Original educational content, including lesson subpages, is licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) by Lidya (lidyalaw00), except where otherwise noted. Third-party materials and software code are excluded. See [LICENSE.md](LICENSE.md) for scope, attribution, and exceptions, or the [website license page](https://lidyalaw00.github.io/quantum-wiki/license.html).
