# How Kiro was used — SheetSynth (draft for the Devpost submission)

## Phase 5 — Kiro agent session, 16 November 2026

This session was run by a Kiro agent (Autopilot mode) working from the spec
at `.kiro/specs/sheetsynth/`. Four tasks were implemented and verified:

**Task 14 — New formula functions.**
Added `=humanize(amount)` and `=fill(note, every)` to `js/formulas.js`.
`humanize` randomly nudges the velocity of every active cell by up to `amount`
(0–1), clamped to `[0.1, 1]`. `fill` is a user-friendlier alias for `repeat`.
Eight new unit tests were added in `tests/formulas.test.js`.

**Task 15 — Per-track volume sliders.**
Each row header in the sequencer grid now contains a compact `<input
type="range">` slider (0–100 %) styled with the track's accent colour. The
per-track volume is stored on `track.volume`, persisted through
`portableState` / `deserializeState` and the URL-hash share link, and
applied in the audio engine by scaling cell velocity at schedule time.

**Task 16 — Random song generator.**
A "🎲 Random" button was added to the header. Clicking it picks a random
root note and scale name, sets a random BPM (80–159) and swing, then fills
every track using existing formula functions (`=euclid`, `=repeat`, `=arp`,
`=scale`) and finishes with a `=humanize` pass on all melodic tracks.

**Task 17 — Verification.**
Both test suites were run to completion with no failures.

## Test results

- **Unit tests** (`npm test`, Node built-in runner): **28 / 28 pass.**
  Covers the formula parser, every formula function (including the new
  `humanize` and `fill`), chord/scale parsing, state serialization,
  URL-hash round-trip, and preset validity.

- **Playwright E2E smoke test** (`node sheetsynth-test.mjs`): **18 / 18 checks pass.**
  Checks grid render, playback + playhead sync, formula application,
  error handling, note typing, arrow navigation, BPM control, preset
  switching, share link, and mute toggle.

No page errors were logged during the E2E run.

## Phase 6 — Kiro agent session, 2 December 2026

This session was run by a Kiro agent (Autopilot mode) working from the spec
at `.kiro/specs/sheetsynth/`. Four tasks were implemented and verified:

**Task 18 — MIDI export.**
Added a new DOM-free module `js/midi.js` that writes a Standard MIDI File
(SMF format 0, single track). The encoder handles: a tempo meta-event (FF 51
03) derived from BPM via microseconds-per-quarter-note, three drum tracks
mapped to General MIDI channel 10 (Kick = 36, Snare = 38, Hat = 42), melodic
tracks on channel 0 with note names resolved via `parseNote` from `state.js`,
velocity clamped to `[1, 127]` as `round(cell.vel * track.volume * 127)`, and
mute / solo logic matching the audio engine. Each note lasts exactly one 16th
step (ppq/4 ticks). A "MIDI" button (`id="midiBtn"`) was added to the header
next to Export; clicking it downloads `sheetsynth-song.mid` using the same
Blob / `<a download>` pattern as `exportSong`. Fourteen unit tests were added
in `tests/midi.test.js` covering the SMF header, tempo encoding at multiple
BPMs, drum channel and note mapping, melodic note-to-MIDI mapping, velocity
scaling and clamping, mute and solo export filtering, and an empty-song
validity check.

**Task 19 — Two new presets (6 total).**
Added "Aurora Drift" (68 BPM, D major, wide pad chords, sparse kick and hat,
slow melodic phrases — the ambient extreme of the preset range) and
"Hyperfunk" (142 BPM, G minor, syncopated kick/snare/hat, locked bass with
passing tones, rapid plucks — the fast-funk extreme). Both presets pass the
existing preset validity test: 8 tracks, 16 cells each, BPM 60–180, valid
note names, and more than 16 cells on (Aurora Drift: 31, Hyperfunk: 62).

**Task 20 — First-run onboarding hint bar.**
A dismissible blue hint bar was added above the grid (`id="onboardingBar"`)
with three short steps: (1) click cells to toggle notes, (2) try
`=euclid(5,16)` in the formula bar, (3) press Play or Space. The bar uses
the HTML `hidden` attribute; `app.js` removes `hidden` on first load and
sets it back when the dismiss button is clicked, persisting the choice in
`localStorage` under the new key `sheetsynth-onboarding-dismissed-v1`. The
grid layout and cell count are unchanged.

**Task 21 — Verification.**
Both test suites were run to completion with no failures.

## Test results (Phase 6)

- **Unit tests** (`npm test`, Node built-in runner): **42 / 42 pass.**
  28 original tests (formula engine, state, presets) + 14 new MIDI tests.

- **Playwright E2E smoke test** (`node sheetsynth-test.mjs`): **18 / 18 checks pass.**
  All prior checks unchanged; zero page errors. The new features (MIDI
  button, two extra presets in the `<select>`, onboarding bar) produce no
  errors and do not interfere with any existing check.

---

**Spec-driven development.** Before any code was written, the feature was
specified in `.kiro/specs/sheetsynth/`:

- `requirements.md` — 6 requirements with EARS-format acceptance criteria
  (grid, playback, synthesis, formulas, presets/sharing, zero-dependency
  deployment).
- `design.md` — architecture (state / engines / UI), component contracts,
  the audio scheduler design, and the testing strategy.
- `tasks.md` — a phased implementation plan; every task references the
  requirement it satisfies and is checked off only when verified.

**Steering files** (`.kiro/steering/`, `inclusion: always`) kept every
decision aligned: `product.md` (the Frankenstein fusion principle, instant
gratification, demo-first), `tech.md` (zero dependencies, no runtime network
calls, lazy AudioContext, errors-as-values), and `structure.md` (module
layout and conventions — e.g. only `app.js` touches the DOM, the formula
engine stays DOM-free so it is unit-testable in Node).

**Agent hooks** (v1 JSON schema, `.kiro/hooks/`):

- `test-on-save.json` — runs `npm test` on every `PostFileSave` of a JS file
  under `js/` or `tests/`, so regressions surface immediately.
- `check-secrets.json` — runs `scripts/check-secrets.mjs` on every saved
  source/doc/config file and fails loudly if an API key, token, or private
  key was pasted by accident.

**Kiro CLI.** The project was developed against Kiro CLI 3.3.0
(`kiro-cli --version`), installed from the official installer
(`https://cli.kiro.dev/install`). The `.kiro/` directory at the repo root is
the real, working Kiro project configuration — open this repo in Kiro IDE
or Kiro CLI and the specs, steering, and hooks load as-is.

## What Kiro did not need

- **No MCP servers.** The app is zero-dependency and fully client-side;
  there was no external system worth connecting, so no MCP configuration
  was added rather than adding one for show.
- **No custom agents.** The single-feature scope fit the default agent
  plus steering; a custom agent would have been decoration.

## Verification Kiro enforced

- 42 unit tests (`npm test`, Node built-in runner, zero dependencies)
  covering the formula parser, every formula function (including `humanize`,
  `fill`, and the MIDI writer), chord/scale parsing, state serialization,
  URL-hash round-trip, preset validity, and MIDI format correctness.
- An 18-check Playwright end-to-end smoke test over the real UI (grid,
  playback + playhead sync, formulas, error handling, note typing,
  presets, share link, mute) — all passing, zero page errors.
