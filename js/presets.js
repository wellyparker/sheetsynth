// SheetSynth — built-in presets (complete songs).
// Drum tracks use 16-char strings ("x" = hit, "." = rest).
// Melodic tracks use 16-element arrays of note names (null = rest).

import { createDefaultState, cloneState, STEPS } from "./state.js";

function buildPreset(def) {
  const state = createDefaultState();
  state.bpm = def.bpm;
  state.swing = def.swing || 0;
  for (const track of state.tracks) {
    const pattern = def.tracks[track.id];
    if (!pattern) continue;
    if (typeof pattern === "string") {
      for (let s = 0; s < STEPS; s++) track.cells[s].on = pattern[s] === "x";
    } else {
      for (let s = 0; s < STEPS; s++) {
        const note = pattern[s];
        if (note) {
          track.cells[s].on = true;
          track.cells[s].note = note;
        }
      }
    }
  }
  return state;
}

const DEFS = [
  {
    id: "midnight-drive",
    name: "Midnight Drive",
    bpm: 100,
    swing: 0,
    description: "Synthwave cruiser in C minor — four-on-the-floor and neon arps.",
    tracks: {
      kick: "x...x...x...x...",
      snare: "....x.......x...",
      hat: "x.x.x.x.x.x.x.x.",
      bass: ["C2", null, null, "C2", null, null, "G1", null, "C2", null, null, "C2", null, "Eb2", null, "G1"],
      lead: ["Eb4", null, null, null, "G4", null, null, null, "Ab4", null, null, "G4", null, "F4", null, null],
      pluck: [null, null, "C5", null, null, null, "G4", null, null, null, "Eb5", null, null, null, "G4", null],
      pad: ["C3", null, null, null, null, null, null, null, "Ab2", null, null, null, null, null, null, null],
      arp: ["C4", "Eb4", "G4", "C5", "C4", "Eb4", "G4", "C5", "C4", "Eb4", "G4", "C5", "C4", "Eb4", "G4", "C5"],
    },
  },
  {
    id: "ghost-waltz",
    name: "Ghost Waltz",
    bpm: 120,
    swing: 0.12,
    description: "A haunted A-minor waltz — sparse drums, eerie high plucks. Very Kiroween.",
    tracks: {
      kick: "x.......x.......",
      snare: "........x.......",
      hat: "x...x...x...x...",
      bass: ["A1", null, null, null, "A1", null, null, null, "F1", null, null, null, "E1", null, null, null],
      lead: ["A4", null, "C5", null, null, "B4", null, null, "A4", null, "G4", null, "E4", null, null, null],
      pluck: ["E5", null, null, "D5", null, null, "C5", null, null, "B4", null, null, "A4", null, null, null],
      pad: ["A2", null, null, null, null, null, null, null, "F2", null, null, null, null, null, null, null],
      arp: ["A4", "C5", "E5", "A5", "A4", "C5", "E5", "A5", "A4", "C5", "E5", "A5", "A4", "C5", "E5", "A5"],
    },
  },
  {
    id: "neon-rain",
    name: "Neon Rain",
    bpm: 85,
    swing: 0.2,
    description: "Laid-back F-major groove with swung hats and a soft pad.",
    tracks: {
      kick: "x......x..x.....",
      snare: "....x.......x...",
      hat: "x.x.x.xx.x.x.x.x",
      bass: ["F2", null, null, null, null, null, "C3", null, null, null, "F2", null, null, null, "G2", null],
      lead: ["A4", null, null, "C5", null, null, null, null, "D5", null, null, "C5", null, "A4", null, null],
      pluck: ["F4", null, "A4", null, "C5", null, null, null, null, "F4", null, "A4", null, null, null, null],
      pad: ["F3", null, null, null, null, null, null, null, "C3", null, null, null, null, null, null, null],
      arp: ["F4", "A4", "C5", "F5", "F4", "A4", "C5", "F5", "F4", "A4", "C5", "F5", "F4", "A4", "C5", "F5"],
    },
  },
  {
    id: "factory-funk",
    name: "Factory Funk",
    bpm: 116,
    swing: 0.1,
    description: "E-minor funk with syncopated kicks and a busy hat.",
    tracks: {
      kick: "x..x....x..x....",
      snare: "....x.......x..x",
      hat: "x.xx.xxxx.xx.xxx",
      bass: ["E2", null, null, "G2", null, null, "E2", null, null, null, "A2", null, "G2", null, null, null],
      lead: ["B4", null, null, null, null, "D5", null, null, null, "E5", null, null, "D5", null, "B4", null],
      pluck: ["E4", "G4", null, null, "A4", null, null, "G4", null, "E4", null, null, "D4", null, null, null],
      pad: ["E3", null, null, null, null, null, null, null, "A2", null, null, null, null, null, null, null],
      arp: ["E4", "G4", "B4", "E5", "E4", "G4", "B4", "E5", "E4", "G4", "B4", "E5", "E4", "G4", "B4", "E5"],
    },
  },
  {
    id: "aurora-drift",
    name: "Aurora Drift",
    bpm: 68,
    swing: 0,
    description: "Slow ambient dreamscape in D major — wide pads, sparse kick, long melodic phrases.",
    tracks: {
      kick:  "x...............",
      snare: "................",
      hat:   "x.......x.......",
      bass:  ["D2", null, null, null, null, null, null, null, "A1", null, null, null, null, null, null, null],
      lead:  ["D4", null, null, null, "F#4", null, null, null, "A4", null, null, null, "E4", null, null, null],
      pluck: [null, null, "A4", null, null, null, "D5", null, null, null, "F#4", null, null, null, "E4", null],
      pad:   ["D3", null, null, null, null, null, null, null, "A2", null, null, null, null, null, null, null],
      arp:   ["D4", "F#4", "A4", "D5", "D4", "F#4", "A4", "D5", "A3", "D4", "F#4", "A4", "A3", "D4", "F#4", "A4"],
    },
  },
  {
    id: "hyperfunk",
    name: "Hyperfunk",
    bpm: 142,
    swing: 0.15,
    description: "Fast G-minor funk — syncopated kick and snare, locked bass, quick-fire plucks.",
    tracks: {
      kick:  "x..x.x..x...x...",
      snare: "....x..x....x..x",
      hat:   "x.x.xxxx.x.xxxxx",
      bass:  ["G1", null, "G1", null, "D2", null, "G1", null, "F1", null, "F1", null, "G1", null, "D2", null],
      lead:  ["G4", null, null, "Bb4", null, "D5", null, null, "G4", null, "F4", null, "D4", null, null, null],
      pluck: ["G4", "Bb4", null, "D5", null, "G4", "Bb4", null, "F4", null, "G4", null, "D4", "F4", null, null],
      pad:   ["G2", null, null, null, null, null, null, null, "F2", null, null, null, null, null, null, null],
      arp:   ["G4", "Bb4", "D5", "G5", "G4", "Bb4", "D5", "G5", "F4", "A4", "C5", "F5", "G4", "Bb4", "D5", "G5"],
    },
  },
];

export const PRESETS = DEFS.map((def) => ({
  id: def.id,
  name: def.name,
  bpm: def.bpm,
  swing: def.swing,
  description: def.description,
  state: buildPreset(def),
}));

export function getPreset(id) {
  return PRESETS.find((p) => p.id === id) || null;
}

/** Load a preset into a live state object (mutates in place). */
export function applyPreset(state, preset) {
  const fresh = cloneState(preset.state);
  state.bpm = fresh.bpm;
  state.swing = fresh.swing;
  state.volume = fresh.volume;
  for (let i = 0; i < state.tracks.length; i++) {
    state.tracks[i].muted = fresh.tracks[i].muted;
    state.tracks[i].solo = fresh.tracks[i].solo;
    state.tracks[i].cells = fresh.tracks[i].cells;
  }
}
