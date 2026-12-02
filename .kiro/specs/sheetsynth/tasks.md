# Tasks — SheetSynth

Implementation plan for the SheetSynth spec. Each task references the
requirement it satisfies. Check off a task only when its acceptance criteria
are verified (unit test, manual check, or both).

## Phase 1 — Core state and formula engine

- [x] 1. Create repo skeleton: `index.html`, `css/style.css`, `js/`,
      `tests/`, `scripts/`, `LICENSE` (MIT), `.gitignore` (must NOT ignore
      `.kiro/`), `package.json` with a zero-dependency `npm test` script.
      _Requirements: 6.1, 6.3_
- [x] 2. Implement `js/state.js`: track definitions (8 tracks), cell model,
      default state, note<->frequency helpers, JSON export/import,
      URL-hash encode/decode, localStorage autosave/load.
      _Requirements: 1.1, 5.2, 5.3, 5.4, 5.5_
- [x] 3. Implement `js/formulas.js`: formula parser (`=fn(args)`), note /
      chord / scale parsing, `seq`, `arp`, `scale`, `euclid` (Bjorklund),
      `rand`, `repeat`, `clear`, `shift`, `invert`; errors returned as
      values, never thrown. _Requirements: 4.1-4.10_
- [x] 4. Implement `js/presets.js`: 4 complete songs (Midnight Drive,
      Ghost Waltz, Neon Rain, Factory Funk) as full state objects.
      _Requirement: 5.1_
- [x] 5. Write `tests/formulas.test.js` covering the parser, every formula
      function, note/chord/scale parsing, and error paths; verify with
      `npm test`. _Requirements: 4.1-4.10, 6.3_

## Phase 2 — Audio engine

- [x] 6. Implement `js/audio.js`: lazy `AudioContext`, master gain +
      compressor chain, synthesized voices (kick, snare, hat, bass, lead,
      pluck, pad, arp), note-to-frequency mapping.
      _Requirements: 3.1-3.4_
- [x] 7. Implement the lookahead scheduler (25 ms tick, 0.12 s horizon),
      swing, mute/solo handling, and playhead time mapping for UI sync.
      _Requirements: 2.1, 2.2, 2.4, 2.5, 2.6_

## Phase 3 — UI

- [x] 8. Build `index.html` structure: header + transport, formula bar,
      grid (column headers A-P, row headers with mute/solo), status bar.
      _Requirements: 1.1, 2.3_
- [x] 9. Implement `js/app.js`: grid rendering, cell toggle/select,
      arrow-key navigation, note typing, formula bar wiring, transport
      controls, preset loading, export/import/share/clear, playhead
      highlight loop, autosave. _Requirements: 1.2-1.5, 2.1-2.6, 5.1-5.5_
- [x] 10. Style with `css/style.css`: dark spreadsheet aesthetic, per-track
      accent colors, step-group separators every 4 columns, responsive
      layout down to 720 px wide.

## Phase 4 — Verification and submission assets

- [x] 11. End-to-end verification: serve locally, run Playwright smoke test
      (load, play, playhead advances, formula applies, export works);
      fix any failures. _Requirements: 2.1, 2.2, 4.x_
- [x] 12. Write `README.md` (setup/run/deploy), `DEMO_SCRIPT.md` (sub-3-minute
      video shot list), `KIRO_USAGE.md` (draft Devpost write-up).
- [x] 13. Author `.kiro/` workflow assets: steering files, v1 hooks
      (test-on-save, secret-check), this spec. Verify hooks validate as JSON.

## Phase 5 — For a real Kiro session (needs user sign-in)

The tasks below are intentionally left open for a genuine Kiro agent session
after the user signs in with `kiro-cli login --use-device-flow`. They are
small, well-scoped, and safe for an agent to implement against this spec:

- [x] 14. Add a second formula function family: `=humanize(amount)` (random
      velocity/timing variation) and `=fill(note, every)` (alias polish).
      Add unit tests. _Requirement: 4.x_
- [x] 15. Add per-track volume sliders in the row headers. _Requirement: 3.4_
- [x] 16. Add a "random song" generator button that composes a full grid from
      formulas + a random scale. _Requirement: 5.1_
- [x] 17. Run the full test suite and the E2E smoke test via Kiro hooks and
      confirm both pass; record the results in `KIRO_USAGE.md`.

## Phase 6 — MIDI export, new presets, and onboarding (2 December 2026)

- [x] 18. MIDI export — `js/midi.js` (DOM-free SMF format-0 writer), "MIDI"
      download button (`id="midiBtn"`) in the header next to Export. Drum
      tracks to GM channel 10, melodic to channel 0, velocity clamped 1–127,
      mute/solo respected, one 16th-step note duration, 14 unit tests in
      `tests/midi.test.js`.
      _Requirements: 5.x_
- [x] 19. Two new presets (6 total) — "Aurora Drift" (68 BPM, sparse ambient
      pad-driven, D major) and "Hyperfunk" (142 BPM, syncopated G-minor funk).
      Both pass the existing preset validity test.
      _Requirements: 5.1_
- [x] 20. First-run onboarding hint bar — dismissible blue bar above the grid
      (3 short steps: click cells / =euclid / Play or Space). Shown on first
      load; dismissal persisted in localStorage under
      `sheetsynth-onboarding-dismissed-v1`. Grid layout and cell count
      unchanged.
      _Requirements: 1.x_
- [x] 21. Verification — 42 unit tests pass (`npm test`), 18 / 18 E2E checks
      pass (zero page errors). README and KIRO_USAGE.md updated.
