// SheetSynth unit tests — run with: npm test  (node --test, zero deps)
import test from "node:test";
import assert from "node:assert/strict";

import {
  STEPS, TRACK_DEFS, createDefaultState, createTrack,
  parseNote, midiToNote, noteToFreq, cellAddress,
  serializeState, deserializeState,
  encodeStateToHash, decodeStateFromHash,
} from "../js/state.js";
import {
  parseFormula, applyFormula, runFormula,
  parseChord, parseScale, euclidPattern,
} from "../js/formulas.js";
import { PRESETS } from "../js/presets.js";

function melodicTrack() {
  return createTrack(TRACK_DEFS.find((d) => d.id === "lead"));
}
function drumTrack() {
  return createTrack(TRACK_DEFS.find((d) => d.id === "kick"));
}
function onCount(track) {
  return track.cells.filter((c) => c.on).length;
}

// ------------------------------------------------------------ notes ---

test("parseNote handles naturals, sharps, flats, and rejects junk", () => {
  assert.equal(parseNote("C4"), 60);
  assert.equal(parseNote("A4"), 69);
  assert.equal(parseNote("C#4"), 61);
  assert.equal(parseNote("Db4"), 61);
  assert.equal(parseNote("c4"), 60);
  assert.equal(parseNote("H4"), null);
  assert.equal(parseNote("C9"), null);
  assert.equal(parseNote("C"), null);
  assert.equal(parseNote(""), null);
});

test("midiToNote and noteToFreq round-trip", () => {
  assert.equal(midiToNote(60), "C4");
  assert.equal(midiToNote(69), "A4");
  assert.equal(midiToNote(61), "C#4");
  assert.equal(midiToNote(200), null);
  assert.ok(Math.abs(noteToFreq("A4") - 440) < 0.001);
  assert.ok(Math.abs(noteToFreq("C4") - 261.63) < 0.01);
  assert.equal(noteToFreq("Z9"), null);
});

test("cellAddress uses spreadsheet notation", () => {
  assert.equal(cellAddress(0, 0), "A1");
  assert.equal(cellAddress(2, 4), "E3");
  assert.equal(cellAddress(7, 15), "P8");
});

// ---------------------------------------------------------- formulas ---

test("parseFormula accepts valid forms and rejects the rest", () => {
  assert.deepEqual(parseFormula("=euclid(5,16)"), { ok: true, name: "euclid", rawArgs: "5,16" });
  assert.deepEqual(parseFormula("=ARP(C major)"), { ok: true, name: "arp", rawArgs: "C major" });
  assert.deepEqual(parseFormula("=clear()"), { ok: true, name: "clear", rawArgs: "" });
  assert.equal(parseFormula("euclid(5,16)").ok, false);
  assert.equal(parseFormula("=nope(1)").ok, false);
  assert.equal(parseFormula("=euclid").ok, false);
  assert.equal(parseFormula("").ok, false);
});

test("parseChord understands common qualities", () => {
  assert.deepEqual(parseChord("C major").intervals, [0, 4, 7]);
  assert.deepEqual(parseChord("A minor").intervals, [0, 3, 7]);
  assert.deepEqual(parseChord("Am").intervals, [0, 3, 7]);
  assert.deepEqual(parseChord("G7").intervals, [0, 4, 7, 10]);
  assert.deepEqual(parseChord("Cmaj7").intervals, [0, 4, 7, 11]);
  assert.deepEqual(parseChord("Dmin7").intervals, [0, 3, 7, 10]);
  assert.equal(parseChord("H major"), null);
  assert.equal(parseChord("C weird"), null);
});

test("parseScale understands common scales", () => {
  assert.deepEqual(parseScale("C major").intervals, [0, 2, 4, 5, 7, 9, 11]);
  assert.deepEqual(parseScale("A minor").intervals, [0, 2, 3, 5, 7, 8, 10]);
  assert.deepEqual(parseScale("D dorian").intervals, [0, 2, 3, 5, 7, 9, 10]);
  assert.deepEqual(parseScale("E pentatonic").intervals, [0, 2, 4, 7, 9]);
  assert.equal(parseScale("C locrian-ish"), null);
});

test("euclidPattern distributes hits evenly (Bjorklund)", () => {
  assert.deepEqual(euclidPattern(3, 8), [1, 0, 0, 1, 0, 0, 1, 0]);
  const p5 = euclidPattern(5, 16);
  assert.equal(p5.length, 16);
  assert.equal(p5.filter(Boolean).length, 5);
  assert.equal(p5[0], 1);
  assert.deepEqual(euclidPattern(0, 8), [0, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(euclidPattern(8, 8), [1, 1, 1, 1, 1, 1, 1, 1]);
});

test("=seq cycles notes across the row", () => {
  const t = melodicTrack();
  const r = runFormula(t, "=seq(C4 E4 G4)");
  assert.equal(r.ok, true);
  assert.equal(onCount(t), 16);
  assert.equal(t.cells[0].note, "C4");
  assert.equal(t.cells[1].note, "E4");
  assert.equal(t.cells[3].note, "C4");
  assert.equal(runFormula(melodicTrack(), "=seq(C4 Z9)").ok, false);
  assert.equal(runFormula(melodicTrack(), "=seq()").ok, false);
});

test("=seq on a drum track uses x / . tokens", () => {
  const t = drumTrack();
  assert.equal(runFormula(t, "=seq(x . x .)").ok, true);
  assert.equal(onCount(t), 8);
  assert.equal(t.cells[0].on, true);
  assert.equal(t.cells[1].on, false);
});

test("=arp fills the row with chord tones", () => {
  const t = melodicTrack();
  assert.equal(runFormula(t, "=arp(C major)").ok, true);
  assert.equal(onCount(t), 16);
  const notes = new Set(t.cells.map((c) => c.note.replace(/\d$/, "")));
  assert.deepEqual([...notes].sort(), ["C", "E", "G"]);
  assert.equal(runFormula(melodicTrack(), "=arp(C nope)").ok, false);
});

test("=scale fills ascending scale notes", () => {
  const t = melodicTrack();
  assert.equal(runFormula(t, "=scale(C major)").ok, true);
  assert.equal(t.cells[0].note, "C4");
  assert.equal(t.cells[1].note, "D4");
  assert.equal(t.cells[7].note, "C5");
  assert.equal(runFormula(melodicTrack(), "=scale(C nope)").ok, false);
});

test("=euclid spreads hits", () => {
  const t = drumTrack();
  assert.equal(runFormula(t, "=euclid(5,16)").ok, true);
  assert.equal(onCount(t), 5);
  assert.equal(t.cells[0].on, true);
  assert.equal(runFormula(drumTrack(), "=euclid(99,16)").ok, false);
  assert.equal(runFormula(drumTrack(), "=euclid(5,99)").ok, false);
});

test("=rand is deterministic with an injected PRNG", () => {
  const alwaysLow = () => 0.1;
  const alwaysHigh = () => 0.9;
  const t1 = melodicTrack();
  assert.equal(runFormula(t1, "=rand(0.5)", alwaysLow).ok, true);
  assert.equal(onCount(t1), 16);
  const t2 = melodicTrack();
  assert.equal(runFormula(t2, "=rand(0.5)", alwaysHigh).ok, true);
  assert.equal(onCount(t2), 0);
  assert.equal(runFormula(melodicTrack(), "=rand(2)").ok, false);
});

test("=repeat places a note every N steps", () => {
  const t = melodicTrack();
  assert.equal(runFormula(t, "=repeat(C4,4)").ok, true);
  assert.equal(onCount(t), 4);
  assert.equal(t.cells[0].note, "C4");
  assert.equal(t.cells[4].note, "C4");
  assert.equal(t.cells[1].on, false);
  assert.equal(runFormula(melodicTrack(), "=repeat(Z9,4)").ok, false);
  assert.equal(runFormula(melodicTrack(), "=repeat(C4,0)").ok, false);
});

test("=clear, =shift, and =invert transform the row", () => {
  const t = melodicTrack();
  runFormula(t, "=repeat(C4,4)");
  assert.equal(onCount(t), 4);

  assert.equal(runFormula(t, "=shift(1)").ok, true);
  assert.equal(t.cells[1].on, true);
  assert.equal(t.cells[0].on, false);

  assert.equal(runFormula(t, "=invert()").ok, true);
  assert.equal(onCount(t), 12);

  assert.equal(runFormula(t, "=clear()").ok, true);
  assert.equal(onCount(t), 0);

  assert.equal(runFormula(t, "=shift(x)").ok, false);
});

test("failed formulas leave the grid unchanged", () => {
  const t = melodicTrack();
  runFormula(t, "=repeat(C4,4)");
  const before = JSON.stringify(t.cells);
  assert.equal(runFormula(t, "=seq(C4 Z9)").ok, false);
  assert.equal(JSON.stringify(t.cells), before);
});

// ------------------------------------------------------- humanize ---

test("=humanize nudges velocity of active cells", () => {
  const t = melodicTrack();
  runFormula(t, "=repeat(C4,4)");
  // Set all active cells to a known velocity before humanizing.
  t.cells.forEach((c) => { if (c.on) c.vel = 0.8; });
  const alwaysHalf = () => 0.5; // nudge = (0.5 * 2 - 1) * amount = 0 when rng() = 0.5
  const r = runFormula(t, "=humanize(0.2)", alwaysHalf);
  assert.equal(r.ok, true);
  // rng = 0.5 → nudge = 0 → vel stays 0.8
  assert.ok(t.cells.filter((c) => c.on).every((c) => Math.abs(c.vel - 0.8) < 0.001));
  // Off cells must remain unaffected.
  assert.ok(t.cells.filter((c) => !c.on).every((c) => c.vel === 0.9));
});

test("=humanize clamps velocity to [0.1, 1]", () => {
  const t = melodicTrack();
  runFormula(t, "=repeat(C4,1)"); // every step on
  t.cells.forEach((c) => { if (c.on) c.vel = 0.05; });
  const alwaysLow = () => 0; // nudge = (0 * 2 - 1) * 1 = -1
  runFormula(t, "=humanize(1)", alwaysLow);
  // 0.05 - 1 would be -0.95, clamped to 0.1
  assert.ok(t.cells.filter((c) => c.on).every((c) => c.vel >= 0.1));
});

test("=humanize rejects amount out of range", () => {
  assert.equal(runFormula(melodicTrack(), "=humanize(2)").ok, false);
  assert.equal(runFormula(melodicTrack(), "=humanize(-0.1)").ok, false);
  assert.equal(runFormula(melodicTrack(), "=humanize(abc)").ok, false);
});

test("=humanize on an empty track succeeds with 0 changed cells", () => {
  const t = melodicTrack();
  const r = runFormula(t, "=humanize(0.3)");
  assert.equal(r.ok, true);
  assert.match(r.message, /0 cells/);
});

// ----------------------------------------------------------- fill ---

test("=fill places a note every N steps (alias for =repeat)", () => {
  const t = melodicTrack();
  const r = runFormula(t, "=fill(E4,4)");
  assert.equal(r.ok, true);
  assert.equal(t.cells.filter((c) => c.on).length, 4);
  assert.equal(t.cells[0].note, "E4");
  assert.equal(t.cells[4].note, "E4");
  assert.equal(t.cells[1].on, false);
});

test("=fill with invalid note returns error", () => {
  assert.equal(runFormula(melodicTrack(), "=fill(Z9,4)").ok, false);
});

test("=fill with step 0 returns error", () => {
  assert.equal(runFormula(melodicTrack(), "=fill(C4,0)").ok, false);
});

test("=fill works on a drum track", () => {
  const t = drumTrack();
  const r = runFormula(t, "=fill(x,2)");
  assert.equal(r.ok, true);
  assert.equal(t.cells.filter((c) => c.on).length, 8); // every 2 steps = 8 hits
});

// ------------------------------------------------------------ state ---

test("state serializes and deserializes losslessly", () => {
  const s = createDefaultState();
  s.bpm = 140;
  s.tracks[0].cells[0].on = true;
  s.tracks[3].cells[5] = { on: true, note: "G2", vel: 0.7 };
  const back = deserializeState(JSON.parse(serializeState(s)));
  assert.equal(back.ok, true);
  assert.equal(back.state.bpm, 140);
  assert.equal(back.state.tracks[0].cells[0].on, true);
  assert.equal(back.state.tracks[3].cells[5].note, "G2");
});

test("deserializeState rejects bad data", () => {
  assert.equal(deserializeState(null).ok, false);
  assert.equal(deserializeState({}).ok, false);
  assert.equal(deserializeState({ tracks: [] }).ok, false);
  const bad = JSON.parse(serializeState(createDefaultState()));
  bad.tracks[0].cells = bad.tracks[0].cells.slice(0, 4);
  assert.equal(deserializeState(bad).ok, false);
});

test("URL hash round-trips state", () => {
  const s = createDefaultState();
  s.tracks[4].cells[2] = { on: true, note: "E5", vel: 1 };
  const hash = encodeStateToHash(s);
  assert.ok(hash.startsWith("s="));
  const back = decodeStateFromHash("#" + hash);
  assert.equal(back.ok, true);
  assert.equal(back.state.tracks[4].cells[2].note, "E5");
  assert.equal(decodeStateFromHash("#nonsense").ok, false);
});

// ---------------------------------------------------------- presets ---

test("every preset is a valid complete song", () => {
  assert.ok(PRESETS.length >= 4, "at least 4 presets");
  for (const preset of PRESETS) {
    const s = preset.state;
    assert.equal(s.tracks.length, 8, `${preset.name}: 8 tracks`);
    assert.ok(s.bpm >= 60 && s.bpm <= 180, `${preset.name}: bpm in range`);
    for (const track of s.tracks) {
      assert.equal(track.cells.length, STEPS, `${preset.name}/${track.id}: 16 cells`);
      for (const cell of track.cells) {
        if (cell.on && track.type === "melodic") {
          assert.notEqual(parseNote(cell.note), null, `${preset.name}/${track.id}: note ${cell.note} valid`);
        }
      }
    }
    const totalOn = s.tracks.reduce((n, t) => n + onCount(t), 0);
    assert.ok(totalOn > 16, `${preset.name}: has audible content (${totalOn} cells on)`);
  }
});
