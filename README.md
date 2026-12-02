# SheetSynth — the spreadsheet that makes music

**Kiroween 2026 entry · Category: Frankenstein** — a fusion of two
technologies that were never meant to meet: the spreadsheet and the music
step-sequencer.

The grid *is* the spreadsheet — column letters, row numbers, a formula bar,
arrow-key navigation — and every cell is a musical event. Compose by clicking
cells, typing note names, or writing spreadsheet formulas that generate
rhythms and melodies. All sound is synthesized live in the browser with the
Web Audio API. No backend, no build step, no paid services, no accounts.

![SheetSynth grid](screenshots/grid.png)

## Features

- **8 tracks × 16 steps** — Kick, Snare, Hat (synthesized drums) + Bass,
  Lead, Pluck, Pad, Arp (synthesized melodic voices).
- **Formula bar** — real spreadsheet formulas generate music:
  `=euclid(5,16)`, `=arp(C major)`, `=seq(C4 E4 G4)`,
  `=scale(A minor)`, `=rand(0.5)`, `=repeat(C4,4)`, `=shift(2)`,
  `=invert()`, `=clear()`, `=humanize(0.2)`, `=fill(C4,4)`.
- **Live playback** — lookahead scheduler, BPM 60–180, swing, per-track
  mute/solo, master volume, playhead synced to the audio clock.
- **6 built-in presets** — Midnight Drive, Ghost Waltz, Neon Rain,
  Factory Funk, Aurora Drift, Hyperfunk.
- **MIDI export** — download the current song as a standard `.mid` file
  (SMF format 0, GM drum channel, tempo meta-event).
- **Save & share** — autosave to localStorage, JSON export/import, and
  shareable links that encode the whole song in the URL hash.
- **First-run onboarding** — a dismissible three-step hint bar shown on
  first load until dismissed (persisted in localStorage).
- **Zero dependencies** — vanilla HTML/CSS/JS. Works offline after load.

## Quick start

```bash
# any static server works; no npm install needed
python3 -m http.server 8000
# open http://localhost:8000
```

Or: `npm start` (same thing).

Press **Play** — the Midnight Drive preset loads by default. Click cells to
toggle them, type a note name (e.g. `E5`) to set a cell, or type a formula
in the formula bar and press Enter.

## Formulas

| Formula | What it does |
|---|---|
| `=seq(C4 E4 G4)` | Cycle the notes across the row |
| `=arp(C major)` | Arpeggio of a chord (`major`, `minor`, `7`, `maj7`, `min7`, `dim`, `aug`, `sus4`) |
| `=scale(A minor)` | Ascending scale (`major`, `minor`, `dorian`, `phrygian`, `lydian`, `mixolydian`, `pentatonic`, `blues`) |
| `=euclid(5,16)` | 5 hits spread evenly over 16 steps (Euclidean rhythm) |
| `=rand(0.5)` | Random hits with probability 0.5 |
| `=repeat(C4,4)` | Note every 4th step |
| `=shift(2)` | Rotate the pattern 2 steps right |
| `=invert()` | Flip every cell on/off |
| `=clear()` | Empty the row |
| `=humanize(0.2)` | Nudge each active cell's velocity by up to ±20% |
| `=fill(C4,4)` | Alias for `=repeat` — place a note every 4th step |

Formulas apply to the selected row. On drum tracks, `=seq` uses `x` / `.`
tokens and melodic functions apply their rhythm with notes ignored. A bad
formula shows an error in the status bar and leaves the grid untouched.

## Deploy

Static hosting only — no build step:

- **GitHub Pages**: push this repo, then Settings → Pages → Deploy from
  branch (`main`, `/ (root)`).
- **Netlify Drop**: drag the repo folder onto <https://app.netlify.com/drop>.
- Any static file server.

## Tests

```bash
npm test   # 42 unit tests, Node built-in runner, zero dependencies
```

End-to-end smoke test (Playwright, local only — not a repo dependency):

```bash
cd ~/workspace/playwright && node sheetsynth-test.mjs
```

18 checks: grid render, playback + playhead, cell toggle, formulas,
error handling, note typing, arrow navigation, BPM, presets, share link,
mute — all passing, zero page errors.

## Project structure

```
index.html            Page structure
css/style.css         Dark spreadsheet theme
js/
  state.js            State model, serialization, storage, URL hash
  formulas.js         Formula parser + pattern generators (DOM-free)
  audio.js            Web Audio synth voices + lookahead scheduler
  presets.js          6 built-in songs
  midi.js             Standard MIDI File (SMF format 0) writer (DOM-free)
  app.js              UI wiring (the only DOM-touching module)
tests/                Unit tests (node:test)
scripts/              check-secrets.mjs (Kiro hook script)
.kiro/                Kiro spec, steering, and hooks (see KIRO_USAGE.md)
```

## How Kiro was used

See [KIRO_USAGE.md](KIRO_USAGE.md) — spec-driven development with
`.kiro/specs/sheetsynth/` (requirements, design, tasks), steering files,
and v1 agent hooks (test-on-save, secret-check).

## License

MIT — see [LICENSE](LICENSE).
