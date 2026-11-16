# Design — SheetSynth

## Overview

SheetSynth is a single-page web app with zero dependencies and no build step:
one `index.html`, one stylesheet, and five ES modules. The architecture splits
cleanly into three layers:

1. **State** (`js/state.js`) — the single source of truth: grid, transport
   settings, selection. Pure functions for mutation, serialization, and
   URL-hash encoding.
2. **Engines** (`js/audio.js`, `js/formulas.js`) — side-effect-free where
   possible. The audio engine owns the `AudioContext` and the lookahead
   scheduler; the formula engine parses and applies `=fn(args)` expressions to
   a row.
3. **UI** (`js/app.js`, `index.html`, `css/style.css`) — renders state to the
   DOM, translates user gestures into state mutations, and keeps the
   playhead in sync with the scheduler.

## Components

### State model

```js
state = {
  bpm: 112, swing: 0, volume: 0.8,
  selected: { row: 0, col: 0 },
  tracks: [
    { id: "kick", name: "KICK", type: "drum", color: "#f472b6",
      muted: false, solo: false,
      cells: [ { on, note, vel } x 16 ] },
    // ... snare, hat, bass, lead, pluck, pad, arp
  ]
}
```

- Melodic tracks store a `note` per cell (e.g. `"C4"`); drum tracks store
  `note: null` and use `vel` only.
- `noteToFreq(note)` converts scientific pitch notation to Hz
  (`A4 = 440`, equal temperament).
- Serialization: `JSON.stringify(state)` for export; `btoa(encodeURIComponent(json))`
  for the URL hash (with a `s=` prefix and version field for future-proofing).

### Audio engine (`js/audio.js`)

- One `AudioContext`, created lazily on first user gesture (browser autoplay
  policy). Master chain: `GainNode` -> `DynamicsCompressor` -> destination.
- **Scheduler**: `setInterval` every 25 ms schedules notes 0.12 s ahead.
  Step duration = `60 / bpm / 4`. Swing delays odd 16th steps by
  `swing * stepDuration * 0.5`.
- **Voices** (all synthesized, no samples):
  - Kick: sine oscillator, frequency ramp 150 -> 50 Hz, 0.25 s gain decay.
  - Snare: white-noise buffer through bandpass (~1800 Hz) + 180 Hz tone,
    0.15 s decay.
  - Hat: white-noise buffer through highpass (~7000 Hz), 0.05 s decay.
  - Bass: sawtooth + lowpass (300 Hz), 0.22 s decay.
  - Lead: two detuned saws + lowpass (2400 Hz), 0.25 s decay.
  - Pluck: triangle, fast exponential decay, 0.18 s.
  - Pad: two detuned saws + lowpass (900 Hz), 0.15 s attack, 0.9 s release.
  - Arp: sine + 2nd harmonic, 0.15 s decay.
- **Playhead sync**: the scheduler records `(step, audioTime)` pairs; a
  `requestAnimationFrame` loop maps `audioContext.currentTime` to the current
  step and highlights the column. This keeps the visual in sync with audio,
  not with wall-clock timers.

### Formula engine (`js/formulas.js`)

Pure, DOM-free, unit-tested in Node. API:

```js
parseFormula(input)        // "=euclid(5,16)" -> { name: "euclid", args: [5, 16] }
applyFormula(row, formula) // mutates a row's cells; returns { ok, error? }
```

- Functions: `seq`, `arp`, `scale`, `euclid`, `rand`, `repeat`, `clear`,
  `shift`, `invert`.
- Note parsing: `C4`, `C#4`, `Db3`, octave 0-8. Chord names: `C major`,
  `A minor`, `G7`, `Cmaj7`, `Dmin7`. Scale names: `major`, `minor`,
  `dorian`, `pentatonic`, `blues`.
- `euclid(pulses, steps)` uses the Bjorklund algorithm.
- `rand(p)` accepts an optional seedable PRNG (defaults to `Math.random`)
  so tests are deterministic.
- Errors are returned as values (`{ ok: false, error }`), never thrown, so
  the UI can show them in the status bar and leave the grid untouched.

### UI (`js/app.js` + `index.html` + `css/style.css`)

- Grid rendered as a `<table>`-like structure of divs: header row (A-P),
  8 track rows. Each row: row header (track name, mute/solo buttons) + 16 cells.
- Cells show note text on melodic tracks; drum cells show a dot when on.
  Active cells use the track's accent color; the playing column gets a
  highlight ring.
- Formula bar: cell address + input. Enter applies the formula (or a bare
  note name) to the selected row/cell.
- Transport: Play/Stop, BPM slider + numeric input, swing slider, volume
  slider, preset selector, Export / Import / Share / Clear buttons.
- Keyboard: arrows move selection, Space toggles playback, typing a note
  name edits the selected cell, Enter focuses the formula bar.
- Status bar: current step, BPM, last formula result or error, shortcut hints.

## Data flow

```
user gesture -> app.js handler -> state mutation -> render()
                                  -> localStorage autosave (debounced)
scheduler tick -> audio.js voices (reads state at schedule time)
```

Rendering is a full re-render of the grid on state change (the grid is tiny:
128 cells), except the playhead highlight, which is updated by class toggling
in the rAF loop to avoid layout churn.

## Testing strategy

- **Unit tests** (`tests/formulas.test.js`, Node built-in `node:test`):
  parser, every formula function, note/chord/scale parsing, error paths.
  Run with `npm test` (zero dependencies).
- **End-to-end smoke test** (Playwright, local only, not shipped as a
  dependency): serve the repo on localhost, load the page, click Play,
  verify the playhead advances, apply a formula, verify grid state changes.
  See `DEMO_SCRIPT.md` for the manual verification checklist.
- **Manual verification**: open `index.html` via a static server, run through
  the demo script (preset -> play -> edit cell -> formula -> export/share).

## Deployment

Static hosting only: GitHub Pages (repo Settings -> Pages -> deploy from
branch), Netlify Drop, or any static file server. No environment variables,
no secrets, no server-side code.
