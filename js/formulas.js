// SheetSynth — formula engine.
// Pure, DOM-free: parses "=fn(args)" expressions and applies them to a row.
// Errors are returned as values, never thrown.

import { STEPS, parseNote, midiToNote } from "./state.js";

export const FORMULA_NAMES = [
  "seq", "arp", "scale", "euclid", "rand", "repeat", "clear", "shift", "invert",
  "humanize", "fill",
];

const CHORD_INTERVALS = {
  major: [0, 4, 7], maj: [0, 4, 7], "": [0, 4, 7],
  minor: [0, 3, 7], min: [0, 3, 7], m: [0, 3, 7],
  "7": [0, 4, 7, 10], dom7: [0, 4, 7, 10],
  maj7: [0, 4, 7, 11], major7: [0, 4, 7, 11],
  min7: [0, 3, 7, 10], m7: [0, 3, 7, 10],
  dim: [0, 3, 6], aug: [0, 4, 8], sus4: [0, 5, 7],
  "6": [0, 4, 7, 9],
};

const SCALE_INTERVALS = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  pentatonic: [0, 2, 4, 7, 9],
  "major pentatonic": [0, 2, 4, 7, 9],
  "minor pentatonic": [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
};

/** Split "C major" / "F#min7" / "Bb" into { rootMidi, quality }. */
function parseRootAndQuality(str) {
  const m = /^\s*([A-Ga-g])([#b]?)\s*(.*)\s*$/.exec(str || "");
  if (!m) return null;
  const letter = m[1].toUpperCase();
  const acc = m[2] || "";
  const rootMidi = parseNote(letter + acc + "4");
  if (rootMidi === null) return null;
  return { rootMidi, quality: m[3] };
}

/** "C major" / "Am" / "G7" / "Cmaj7" -> { rootMidi, intervals } or null. */
export function parseChord(str) {
  const p = parseRootAndQuality(str);
  if (!p) return null;
  // Case matters for "m" (minor) vs "M" (major).
  let q = p.quality;
  if (q !== "m" && q !== "M") q = q.toLowerCase().replace(/\s+/g, "");
  const intervals = CHORD_INTERVALS[q];
  if (!intervals) return null;
  return { rootMidi: p.rootMidi, intervals };
}

/** "C major" / "A minor" / "D dorian" / "E pentatonic" -> { rootMidi, intervals } or null. */
export function parseScale(str) {
  const p = parseRootAndQuality(str);
  if (!p) return null;
  const q = p.quality.toLowerCase().replace(/\s+/g, " ").trim();
  const intervals = SCALE_INTERVALS[q];
  if (!intervals) return null;
  return { rootMidi: p.rootMidi, intervals };
}

/** Bjorklund algorithm: distribute `pulses` hits evenly over `steps` slots. */
export function euclidPattern(pulses, steps) {
  if (pulses <= 0) return Array(steps).fill(0);
  if (pulses >= steps) return Array(steps).fill(1);
  let pattern = [];
  let counts = [];
  let remainders = [];
  let divisor = steps - pulses;
  remainders.push(pulses);
  let level = 0;
  while (true) {
    counts.push(Math.floor(divisor / remainders[level]));
    remainders.push(divisor % remainders[level]);
    divisor = remainders[level];
    level += 1;
    if (remainders[level] <= 1) break;
  }
  counts.push(divisor);
  function build(l) {
    if (l === -1) return [0];
    if (l === -2) return [1];
    let res = [];
    for (let i = 0; i < counts[l]; i++) res = res.concat(build(l - 1));
    if (remainders[l] !== 0) res = res.concat(build(l - 2));
    return res;
  }
  pattern = build(level);
  // Rotate so the pattern starts with a hit.
  while (pattern[0] !== 1) pattern.push(pattern.shift());
  return pattern.slice(0, steps);
}

/** Parse "=fn(args)" -> { ok, name, rawArgs } or { ok: false, error }. */
export function parseFormula(input) {
  if (typeof input !== "string") return { ok: false, error: "Not text" };
  const text = input.trim();
  if (!text.startsWith("=")) return { ok: false, error: 'Formulas start with "="' };
  const m = /^=\s*([A-Za-z]+)\s*\((.*)\)\s*$/.exec(text);
  if (!m) return { ok: false, error: 'Use the form =name(args), e.g. =euclid(5,16)' };
  const name = m[1].toLowerCase();
  if (!FORMULA_NAMES.includes(name)) {
    return { ok: false, error: `Unknown function "${name}" — try ${FORMULA_NAMES.join(", ")}` };
  }
  return { ok: true, name, rawArgs: m[2].trim() };
}

function setCell(track, step, on, note) {
  const cell = track.cells[step];
  cell.on = on;
  cell.note = track.type === "melodic" && on ? note : null;
  if (on && typeof cell.vel !== "number") cell.vel = 0.9;
}

function defaultMidi(track) {
  const midi = parseNote(track.defaultNote || "C4");
  return midi === null ? 60 : midi;
}

function applySeq(track, rawArgs) {
  const tokens = rawArgs.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return { ok: false, error: "=seq needs notes, e.g. =seq(C4 E4 G4)" };
  if (track.type === "melodic") {
    for (const t of tokens) {
      if (parseNote(t) === null) return { ok: false, error: `Unknown note "${t}"` };
    }
    for (let s = 0; s < STEPS; s++) setCell(track, s, true, tokens[s % tokens.length]);
  } else {
    for (let s = 0; s < STEPS; s++) {
      const t = tokens[s % tokens.length];
      setCell(track, s, t !== "." && t !== "-" && t !== "0", null);
    }
  }
  return { ok: true, message: `Sequence of ${tokens.length} across ${STEPS} steps` };
}

function applyArp(track, rawArgs) {
  const chord = parseChord(rawArgs);
  if (!chord) return { ok: false, error: `Unknown chord "${rawArgs}" — try "C major", "A minor", "G7"` };
  const base = track.type === "melodic" ? defaultMidi(track) : chord.rootMidi;
  const rootPc = chord.rootMidi % 12;
  const baseOctave = Math.floor(base / 12);
  for (let s = 0; s < STEPS; s++) {
    const cycle = Math.floor(s / chord.intervals.length);
    const tone = chord.intervals[s % chord.intervals.length];
    const midi = (baseOctave + Math.min(cycle, 1)) * 12 + ((rootPc + tone) % 12);
    setCell(track, s, true, midiToNote(midi));
  }
  return { ok: true, message: `Arpeggio of ${rawArgs}` };
}

function applyScale(track, rawArgs) {
  const scale = parseScale(rawArgs);
  if (!scale) return { ok: false, error: `Unknown scale "${rawArgs}" — try "C major", "A minor", "D dorian"` };
  const base = track.type === "melodic" ? defaultMidi(track) : scale.rootMidi;
  const rootPc = scale.rootMidi % 12;
  const baseOctave = Math.floor(base / 12);
  for (let s = 0; s < STEPS; s++) {
    const cycle = Math.floor(s / scale.intervals.length);
    const tone = scale.intervals[s % scale.intervals.length];
    const midi = (baseOctave + Math.min(cycle, 2)) * 12 + ((rootPc + tone) % 12);
    setCell(track, s, true, midiToNote(midi));
  }
  return { ok: true, message: `Scale ${rawArgs} across ${STEPS} steps` };
}

function applyEuclid(track, rawArgs) {
  const parts = rawArgs.split(",").map((p) => p.trim());
  const pulses = parseInt(parts[0], 10);
  const len = parts.length > 1 ? parseInt(parts[1], 10) : STEPS;
  if (!Number.isInteger(pulses) || pulses < 0 || pulses > STEPS) {
    return { ok: false, error: "=euclid needs pulses 0-16, e.g. =euclid(5,16)" };
  }
  if (!Number.isInteger(len) || len < 1 || len > STEPS) {
    return { ok: false, error: "=euclid length must be 1-16" };
  }
  const pattern = euclidPattern(pulses, len);
  const note = track.defaultNote;
  for (let s = 0; s < STEPS; s++) setCell(track, s, pattern[s % len] === 1, note);
  return { ok: true, message: `${pulses} hits spread over ${len} steps` };
}

function applyRand(track, rawArgs, rng) {
  const p = parseFloat(rawArgs);
  if (Number.isNaN(p) || p < 0 || p > 1) {
    return { ok: false, error: "=rand needs a probability 0-1, e.g. =rand(0.5)" };
  }
  const penta = [0, 2, 4, 7, 9];
  const base = defaultMidi(track);
  let count = 0;
  for (let s = 0; s < STEPS; s++) {
    const on = rng() < p;
    if (on) count++;
    const note = track.type === "melodic"
      ? midiToNote(base + penta[Math.floor(rng() * penta.length)])
      : null;
    setCell(track, s, on, note);
  }
  return { ok: true, message: `${count} random hits (p=${p})` };
}

function applyRepeat(track, rawArgs) {
  const parts = rawArgs.split(",").map((p) => p.trim());
  if (parts.length !== 2) return { ok: false, error: "=repeat needs a note and a step count, e.g. =repeat(C4,4)" };
  const every = parseInt(parts[1], 10);
  if (!Number.isInteger(every) || every < 1 || every > STEPS) {
    return { ok: false, error: "=repeat step count must be 1-16" };
  }
  if (track.type === "melodic" && parseNote(parts[0]) === null) {
    return { ok: false, error: `Unknown note "${parts[0]}"` };
  }
  for (let s = 0; s < STEPS; s++) {
    setCell(track, s, s % every === 0, parts[0]);
  }
  return { ok: true, message: `${parts[0]} every ${every} steps` };
}

function applyClear(track) {
  for (let s = 0; s < STEPS; s++) setCell(track, s, false, null);
  return { ok: true, message: "Row cleared" };
}

function applyShift(track, rawArgs) {
  const n = parseInt(rawArgs, 10);
  if (!Number.isInteger(n)) return { ok: false, error: "=shift needs a whole number, e.g. =shift(2)" };
  const rot = ((n % STEPS) + STEPS) % STEPS;
  if (rot === 0) return { ok: true, message: "No shift" };
  const old = track.cells.map((c) => ({ ...c }));
  for (let s = 0; s < STEPS; s++) track.cells[s] = old[(s - rot + STEPS) % STEPS];
  return { ok: true, message: `Pattern shifted ${n > 0 ? "+" : ""}${n} steps` };
}

function applyInvert(track) {
  for (let s = 0; s < STEPS; s++) {
    const cell = track.cells[s];
    const wasOn = cell.on;
    setCell(track, s, !wasOn, cell.note || track.defaultNote);
  }
  return { ok: true, message: "Pattern inverted" };
}

/**
 * =humanize(amount) — nudge each active cell's velocity by a random amount.
 * amount is 0-1; e.g. 0.2 varies velocity ±20% of its current value.
 * Cells that are off are unaffected. Velocities are clamped to [0.1, 1].
 */
function applyHumanize(track, rawArgs, rng) {
  const amount = parseFloat(rawArgs);
  if (Number.isNaN(amount) || amount < 0 || amount > 1) {
    return { ok: false, error: "=humanize needs an amount 0-1, e.g. =humanize(0.2)" };
  }
  let count = 0;
  for (let s = 0; s < STEPS; s++) {
    const cell = track.cells[s];
    if (!cell.on) continue;
    const base = typeof cell.vel === "number" ? cell.vel : 0.9;
    // nudge: uniform in [-amount, +amount]
    const nudge = (rng() * 2 - 1) * amount;
    cell.vel = Math.min(1, Math.max(0.1, base + nudge));
    count++;
  }
  return { ok: true, message: `Humanized ${count} cells (±${Math.round(amount * 100)}%)` };
}

/**
 * =fill(note, every) — alias for =repeat, filling every Nth step with a note.
 * Provided as a user-friendlier alias: "fill the grid with C4 every 2 steps".
 */
function applyFill(track, rawArgs) {
  // Delegate to repeat — same semantics, different name.
  return applyRepeat(track, rawArgs);
}

/**
 * Apply a parsed formula to a track row.
 * @param {object} track - track object with `cells` and `type`
 * @param {{name: string, rawArgs: string}} formula - from parseFormula
 * @param {function} [rng=Math.random] - random source (injectable for tests)
 * @returns {{ok: boolean, message?: string, error?: string}}
 */
export function applyFormula(track, formula, rng = Math.random) {
  switch (formula.name) {
    case "seq": return applySeq(track, formula.rawArgs);
    case "arp": return applyArp(track, formula.rawArgs);
    case "scale": return applyScale(track, formula.rawArgs);
    case "euclid": return applyEuclid(track, formula.rawArgs);
    case "rand": return applyRand(track, formula.rawArgs, rng);
    case "repeat": return applyRepeat(track, formula.rawArgs);
    case "clear": return applyClear(track);
    case "shift": return applyShift(track, formula.rawArgs);
    case "invert": return applyInvert(track);
    case "humanize": return applyHumanize(track, formula.rawArgs, rng);
    case "fill": return applyFill(track, formula.rawArgs);
    default: return { ok: false, error: `Unknown function "${formula.name}"` };
  }
}

/** Convenience: parse + apply in one call. */
export function runFormula(track, input, rng = Math.random) {
  const parsed = parseFormula(input);
  if (!parsed.ok) return parsed;
  return applyFormula(track, parsed, rng);
}
