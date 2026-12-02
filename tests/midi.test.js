// SheetSynth — MIDI export unit tests (node:test, zero deps).
import test from "node:test";
import assert from "node:assert/strict";

import { buildMidi } from "../js/midi.js";
import { createDefaultState, createTrack, TRACK_DEFS, parseNote } from "../js/state.js";

// ---------------------------------------------------------------- helpers ---

function midiTrack(id) {
  return createTrack(TRACK_DEFS.find((d) => d.id === id));
}

/** Read the SMF header fields out of the returned Uint8Array. */
function readHeader(buf) {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const tag  = String.fromCharCode(buf[0], buf[1], buf[2], buf[3]);
  const len  = view.getUint32(4,  false);
  const fmt  = view.getUint16(8,  false);
  const ntrk = view.getUint16(10, false);
  const ppq  = view.getUint16(12, false);
  return { tag, len, fmt, ntrk, ppq };
}

/** Extract the tempo (us/beat) from the first meta-event in the track chunk. */
function readTempo(buf) {
  // Track chunk starts at byte 14 (after 14-byte header).
  // MTrk tag at 14, length at 18, data starts at 22.
  // First event: delta(0)=0x00, then FF 51 03 tt tt tt
  const offset = 22; // 14 (MThd) + 8 (MTrk tag+len) = 22
  // delta byte at offset, then FF 51 03 at offset+1
  if (buf[offset + 1] !== 0xff || buf[offset + 2] !== 0x51) return null;
  return (buf[offset + 4] << 16) | (buf[offset + 5] << 8) | buf[offset + 6];
}

/** Collect all note-on events (status 0x9n, velocity > 0) from the track chunk. */
function readNoteOns(buf) {
  const noteOns = [];
  // Track data starts at offset 22 (skip MThd + MTrk header).
  let pos = 22;
  const end = buf.byteLength;
  let absoluteTick = 0;

  while (pos < end) {
    // Read VLQ delta time.
    let delta = 0;
    while (pos < end) {
      const b = buf[pos++];
      delta = (delta << 7) | (b & 0x7f);
      if (!(b & 0x80)) break;
    }
    absoluteTick += delta;

    if (pos >= end) break;
    const status = buf[pos++];

    if (status === 0xff) {
      // Meta event: skip.
      const type = buf[pos++];
      let metaLen = 0;
      while (pos < end) {
        const b = buf[pos++];
        metaLen = (metaLen << 7) | (b & 0x7f);
        if (!(b & 0x80)) break;
      }
      pos += metaLen;
      continue;
    }

    const kind = (status & 0xf0) >> 4;
    const ch   = status & 0x0f;
    const d1   = buf[pos++];
    const d2   = buf[pos++];

    if (kind === 0x9 && d2 > 0) {
      noteOns.push({ tick: absoluteTick, channel: ch, note: d1, velocity: d2 });
    }
  }
  return noteOns;
}

// ----------------------------------------------------------------- tests ---

test("buildMidi returns a Uint8Array", () => {
  const state = createDefaultState();
  const buf = buildMidi(state);
  assert.ok(buf instanceof Uint8Array);
  assert.ok(buf.byteLength > 14, "must be longer than just the header");
});

test("SMF header is valid (MThd, format 0, 1 track)", () => {
  const state = createDefaultState();
  const buf = buildMidi(state);
  const hdr = readHeader(buf);
  assert.equal(hdr.tag,  "MThd");
  assert.equal(hdr.len,  6);
  assert.equal(hdr.fmt,  0);    // format 0
  assert.equal(hdr.ntrk, 1);   // single merged track
});

test("tempo meta-event encodes BPM correctly", () => {
  const state = createDefaultState();
  state.bpm = 120;
  const buf = buildMidi(state);
  const us = readTempo(buf);
  // 120 BPM → 500 000 µs/beat
  assert.ok(us !== null, "tempo event present");
  assert.equal(us, 500_000);
});

test("tempo meta-event encodes 100 BPM correctly", () => {
  const state = createDefaultState();
  state.bpm = 100;
  const buf = buildMidi(state);
  const us = readTempo(buf);
  // 100 BPM → 600 000 µs/beat
  assert.equal(us, 600_000);
});

test("empty song produces a valid, non-empty SMF", () => {
  const state = createDefaultState();
  // All cells default to off — no note events, but the file is still valid.
  const buf = buildMidi(state);
  const hdr = readHeader(buf);
  assert.equal(hdr.tag, "MThd");
  assert.equal(hdr.fmt, 0);
  // Should have only the tempo meta and end-of-track meta, no note events.
  const noteOns = readNoteOns(buf);
  assert.equal(noteOns.length, 0);
});

test("drum tracks go to MIDI channel 9", () => {
  const state = createDefaultState();
  // Turn on kick step 0.
  state.tracks[0].cells[0].on = true; // kick
  const buf = buildMidi(state);
  const noteOns = readNoteOns(buf);
  assert.ok(noteOns.length > 0, "at least one note-on");
  assert.ok(noteOns.every((e) => e.channel === 9), "all drum notes on channel 9");
});

test("drum note mapping: kick=36, snare=38, hat=42", () => {
  const state = createDefaultState();
  // Enable one hit on each drum track.
  state.tracks[0].cells[0].on = true; // kick
  state.tracks[1].cells[1].on = true; // snare
  state.tracks[2].cells[2].on = true; // hat
  const buf = buildMidi(state);
  const noteOns = readNoteOns(buf);
  const noteNums = noteOns.map((e) => e.note).sort((a, b) => a - b);
  assert.deepEqual(noteNums, [36, 38, 42]);
});

test("melodic tracks go to MIDI channel 0", () => {
  const state = createDefaultState();
  // Enable one bass note.
  state.tracks[3].cells[0].on   = true;
  state.tracks[3].cells[0].note = "C2";
  const buf = buildMidi(state);
  const noteOns = readNoteOns(buf);
  assert.ok(noteOns.length > 0);
  assert.ok(noteOns.every((e) => e.channel === 0), "melodic notes on channel 0");
});

test("note name maps to correct MIDI number", () => {
  const state = createDefaultState();
  // C4 = MIDI 60, E4 = MIDI 64, G4 = MIDI 67.
  const lead = state.tracks.find((t) => t.id === "lead");
  lead.cells[0].on   = true;
  lead.cells[0].note = "C4";
  lead.cells[1].on   = true;
  lead.cells[1].note = "E4";
  lead.cells[2].on   = true;
  lead.cells[2].note = "G4";
  const buf = buildMidi(state);
  const noteOns = readNoteOns(buf);
  const nums = noteOns.map((e) => e.note).sort((a, b) => a - b);
  assert.deepEqual(nums, [60, 64, 67]);
});

test("velocity is clamped to [1, 127]", () => {
  const state = createDefaultState();
  const kick = state.tracks[0];
  // vel=1.0, volume=1.0 → 127.
  kick.cells[0].on  = true;
  kick.cells[0].vel = 1.0;
  kick.volume = 1.0;
  // vel=0.0 → would be 0, clamped to 1.
  kick.cells[1].on  = true;
  kick.cells[1].vel = 0.0;
  const buf = buildMidi(state);
  const noteOns = readNoteOns(buf);
  const vels = noteOns.map((e) => e.velocity).sort((a, b) => a - b);
  assert.ok(vels.every((v) => v >= 1 && v <= 127), `velocities out of range: ${vels}`);
  assert.equal(vels[vels.length - 1], 127, "max velocity should be 127");
  assert.equal(vels[0], 1, "min velocity should be clamped to 1");
});

test("velocity scales by track volume", () => {
  const state = createDefaultState();
  const kick = state.tracks[0];
  kick.cells[0].on  = true;
  kick.cells[0].vel = 1.0;
  kick.volume = 0.5;
  const buf = buildMidi(state);
  const noteOns = readNoteOns(buf);
  // 1.0 * 0.5 * 127 = 63 (rounded).
  assert.equal(noteOns.length, 1);
  assert.ok(noteOns[0].velocity >= 62 && noteOns[0].velocity <= 64,
    `expected ~63, got ${noteOns[0].velocity}`);
});

test("muted tracks are excluded from export", () => {
  const state = createDefaultState();
  state.tracks[0].cells[0].on = true; // kick
  state.tracks[0].muted = true;
  const buf = buildMidi(state);
  const noteOns = readNoteOns(buf);
  assert.equal(noteOns.length, 0, "muted track must produce no notes");
});

test("when a track is soloed, only soloed tracks are exported", () => {
  const state = createDefaultState();
  // Enable kick and snare hits.
  state.tracks[0].cells[0].on = true; // kick
  state.tracks[1].cells[1].on = true; // snare
  // Solo only the kick.
  state.tracks[0].solo = true;
  const buf = buildMidi(state);
  const noteOns = readNoteOns(buf);
  // Only kick (note 36) should appear.
  assert.equal(noteOns.length, 1);
  assert.equal(noteOns[0].note, 36);
});

test("ppq option is respected in the SMF header", () => {
  const state = createDefaultState();
  const buf = buildMidi(state, { ppq: 480 });
  const hdr = readHeader(buf);
  assert.equal(hdr.ppq, 480);
});
