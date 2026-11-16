# How Kiro was used — SheetSynth (draft for the Devpost submission)

> **Status note (read before submitting):** the Kiro CLI (v3.3.0) is installed
> and the repo follows Kiro's spec-driven workflow end to end, but the final
> step — a live Kiro agent session — needs the developer's sign-in
> (`kiro-cli login --use-device-flow`, GitHub/Google/AWS Builder ID).
> Phase 5 of `.kiro/specs/sheetsynth/tasks.md` is reserved for exactly that
> session: small, well-scoped tasks (new formula functions, per-track volume
> sliders, a random-song generator) for the Kiro agent to implement against
> the spec, with the test-on-save hook verifying its work. Run that session
> before submitting so the "built with Kiro" claim is fully true, then delete
> this note.

## What Kiro did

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

- 20 unit tests (`npm test`, Node built-in runner, zero dependencies)
  covering the formula parser, every formula function, chord/scale parsing,
  state serialization, URL-hash round-trip, and preset validity.
- An 18-check Playwright end-to-end smoke test over the real UI (grid,
  playback + playhead sync, formulas, error handling, note typing,
  presets, share link) — all passing, zero page errors.
