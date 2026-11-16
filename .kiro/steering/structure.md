---
inclusion: always
---

# Structure — SheetSynth

```
.
├── index.html              # Page structure (header, formula bar, grid, status bar)
├── css/
│   └── style.css           # All styling (dark spreadsheet theme)
├── js/
│   ├── state.js            # State model, serialization, storage, URL hash
│   ├── formulas.js         # Formula parser + pattern generators (DOM-free)
│   ├── audio.js            # Web Audio synth voices + lookahead scheduler
│   ├── presets.js          # 4 built-in songs
│   └── app.js              # UI wiring: rendering, events, transport
├── tests/
│   └── formulas.test.js    # Unit tests (node:test, zero dependencies)
├── scripts/
│   └── check-secrets.mjs   # Hook script: scans a saved file for secrets
├── .kiro/
│   ├── specs/sheetsynth/   # requirements.md, design.md, tasks.md
│   ├── steering/           # product.md, tech.md, structure.md
│   └── hooks/              # v1 hook JSON files
├── README.md
├── DEMO_SCRIPT.md          # Sub-3-minute video shot list
├── KIRO_USAGE.md           # Draft Devpost "How Kiro was used" write-up
├── LICENSE                 # MIT
├── package.json            # Scripts only (no dependencies)
└── .gitignore              # Never ignores .kiro/
```

## Conventions

- ES modules with explicit `.js` extensions in imports (browser-native).
- One module, one responsibility; `app.js` is the only module that
  touches the DOM.
- `formulas.js` and `state.js` must stay DOM-free (importable in Node
  tests without a browser).
- File names are lowercase kebab-case; test files end in `.test.js`.
- Keep functions small and named after what they do (`applyFormula`,
  `scheduleStep`, `renderGrid`).
