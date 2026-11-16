---
inclusion: always
---

# Tech — SheetSynth

## Stack

- **Vanilla HTML / CSS / JavaScript (ES modules)**. No framework, no
  bundler, no build step, no npm dependencies.
- **Web Audio API** for all sound synthesis (no audio files).
- **Node.js built-in test runner** (`node:test`) for unit tests.
- **Target**: modern desktop browsers (Chrome, Edge, Firefox, Safari).
  The app must run when served by any static file server.

## Rules

1. **Zero dependencies, always.** Do not add a package.json dependency.
   If a library seems necessary, implement the small part we need instead.
2. **No network calls at runtime.** The app must work fully offline after
   the page loads. No CDNs, no fonts from Google Fonts, no analytics.
3. **Pure logic where possible.** The formula engine and state helpers
   must be DOM-free so they are unit-testable in Node.
4. **Errors are values.** Functions that can fail (formula parsing,
   import, URL decoding) return `{ ok, error }` — never throw across a
   UI boundary.
5. **AudioContext is lazy.** Create it only on a user gesture (Play
   click / Space). Never create it on page load (autoplay policy).
6. **Keep the grid fast.** Full re-renders are fine for 128 cells, but
   the playhead highlight must use class toggling in a rAF loop, not
   re-rendering.
7. **Accessibility basics**: buttons have labels, cells are keyboard
   reachable via arrow navigation, color is never the only signal
   (note text / dot accompanies color).

## Commands

- Run the app: `python3 -m http.server 8000` (or any static server),
  then open `http://localhost:8000`.
- Run tests: `npm test` (Node >= 18, uses `node --test`).
- Deploy: push to GitHub, enable Pages (deploy from branch). No build.
