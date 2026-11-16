---
inclusion: always
---

# Product — SheetSynth

## What it is

SheetSynth is a Frankenstein app: a spreadsheet that is also a music
step-sequencer. The grid is the instrument. Every design decision should
reinforce the fusion — if a feature makes it feel more like a spreadsheet
*or* more like a sequencer, it belongs; if it pulls toward a generic DAW
or a generic spreadsheet clone, it does not.

## Who it is for

- Musicians who love spreadsheets (and spreadsheet users who are curious
  about music).
- Hackathon judges evaluating impact, implementation, design, innovation,
  and presentation in a sub-3-minute demo.

## Product principles

1. **Instant gratification**: a first-time user presses Play within 5
   seconds of loading and hears a real song (presets load by default).
2. **The formula bar is the star**: formulas are the differentiator. Every
   formula must be discoverable (hint text, examples) and forgiving
   (clear errors, never a broken grid).
3. **No setup, no account, no cost**: the app runs from a single static
   host with zero dependencies. Never add a backend, a paid API, or a
   login wall.
4. **Honest sound**: everything is synthesized live in the browser. No
   audio files, no samples, no external assets.
5. **Demo-first**: any feature that cannot be shown in a 3-minute video
   is a lower priority than one that can.

## Non-goals

- Full DAW features (automation lanes, effects chains, MIDI export).
- Collaboration / cloud sync / user accounts.
- Mobile-first design (desktop browser is the target; small screens get a
  usable but not primary layout).
