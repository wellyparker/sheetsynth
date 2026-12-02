// SheetSynth — MIDI export (Standard MIDI File format 0, single track).
// DOM-free: safe to import in Node tests.
// Returns a Uint8Array containing the .mid file bytes.

import { parseNote, TRACK_DEFS } from "./state.js";

// General MIDI drum channel (0-indexed channel 9 = MIDI channel 10).
const DRUM_CHANNEL = 9;

// General MIDI drum note numbers for the three drum tracks.
const DRUM_NOTE = {
  kick:  36, // C1 — Bass Drum 1
  snare: 38, // D1 — Acoustic Snare
  hat:   42, // F#1 — Closed Hi-Hat
};

// --------------------------------------------------------- helpers ---

/** Write a 4-byte big-endian unsigned integer into `buf` at `offset`. */
function writeU32(buf, offset, value) {
  buf[offset]     = (value >>> 24) & 0xff;
  buf[offset + 1] = (value >>> 16) & 0xff;
  buf[offset + 2] = (value >>>  8) & 0xff;
  buf[offset + 3] =  value         & 0xff;
}

/** Write a 2-byte big-endian unsigned integer into `buf` at `offset`. */
function writeU16(buf, offset, value) {
  buf[offset]     = (value >>> 8) & 0xff;
  buf[offset + 1] =  value        & 0xff;
}

/** Encode a variable-length quantity (MIDI delta-time encoding). */
function vlq(value) {
  if (value < 0x80) return [value];
  const bytes = [];
  let v = value;
  while (v > 0) {
    bytes.unshift(v & 0x7f);
    v >>>= 7;
  }
  for (let i = 0; i < bytes.length - 1; i++) bytes[i] |= 0x80;
  return bytes;
}

/** Clamp a number to [lo, hi]. */
function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// -------------------------------------------------------- exporter ---

/**
 * Build a Standard MIDI File (format 0) from a SheetSynth state object.
 *
 * @param {object}  state  - full SheetSynth state (bpm, tracks[])
 * @param {object}  [opts]
 * @param {number}  [opts.ppq=96]  - pulses per quarter-note (resolution)
 * @returns {Uint8Array}  raw .mid file bytes
 */
export function buildMidi(state, { ppq = 96 } = {}) {
  const bpm = (state && typeof state.bpm === "number") ? state.bpm : 120;

  // Microseconds per quarter-note.
  const usPerBeat = Math.round(60_000_000 / bpm);

  // Duration of one 16th-note step in ticks.  One beat = 1 quarter-note = ppq ticks.
  // A 16th note = ppq / 4 ticks.
  const stepTicks = Math.round(ppq / 4);

  // Total steps.
  const STEPS = 16;

  // Collect active tracks.
  const tracks = (state && Array.isArray(state.tracks)) ? state.tracks : [];

  // Determine which tracks to export (mute / solo logic mirrors audio.js).
  const anySolo = tracks.some((t) => t.solo);
  function isActive(track) {
    if (track.muted) return false;
    if (anySolo && !track.solo) return false;
    return true;
  }

  // Build MIDI events array: { tick, type, channel, note, velocity }.
  const events = [];

  for (const track of tracks) {
    if (!isActive(track)) continue;

    const isDrum = track.type === "drum";
    const channel = isDrum ? DRUM_CHANNEL : 0;
    const trackVol = typeof track.volume === "number" ? track.volume : 1.0;

    for (let s = 0; s < STEPS; s++) {
      const cell = track.cells[s];
      if (!cell || !cell.on) continue;

      // Note number.
      let noteNum;
      if (isDrum) {
        noteNum = DRUM_NOTE[track.id] ?? 36;
      } else {
        const midi = parseNote(cell.note);
        if (midi === null) continue; // skip cells without a valid note
        noteNum = midi;
      }

      // Velocity.
      const rawVel = typeof cell.vel === "number" ? cell.vel : 0.9;
      const velocity = clamp(Math.round(rawVel * trackVol * 127), 1, 127);

      const startTick = s * stepTicks;
      const endTick   = startTick + stepTicks;

      events.push({ tick: startTick, type: "on",  channel, note: noteNum, velocity });
      events.push({ tick: endTick,   type: "off", channel, note: noteNum, velocity: 0 });
    }
  }

  // Sort events by tick, note-off before note-on at the same tick.
  events.sort((a, b) => {
    if (a.tick !== b.tick) return a.tick - b.tick;
    if (a.type !== b.type) return a.type === "off" ? -1 : 1;
    return 0;
  });

  // ---- Encode the track chunk ----

  const trackBytes = [];

  // Tempo meta-event at tick 0 (delta = 0).
  // Format: FF 51 03 tt tt tt
  trackBytes.push(...vlq(0));           // delta time 0
  trackBytes.push(0xff, 0x51, 0x03);
  trackBytes.push((usPerBeat >>> 16) & 0xff);
  trackBytes.push((usPerBeat >>>  8) & 0xff);
  trackBytes.push( usPerBeat         & 0xff);

  // Note events.
  let currentTick = 0;
  for (const ev of events) {
    const delta = ev.tick - currentTick;
    currentTick = ev.tick;
    trackBytes.push(...vlq(delta));

    const statusByte = (ev.type === "on" ? 0x90 : 0x80) | (ev.channel & 0x0f);
    trackBytes.push(statusByte, ev.note & 0x7f, ev.velocity & 0x7f);
  }

  // End-of-track meta-event (delta = 0).
  trackBytes.push(0x00, 0xff, 0x2f, 0x00);

  // ---- Assemble the full SMF ----

  const headerSize = 14; // MThd chunk: 4 tag + 4 len + 6 data
  const trackChunkSize = 8 + trackBytes.length; // MTrk: 4 tag + 4 len + data

  const buf = new Uint8Array(headerSize + trackChunkSize);
  let pos = 0;

  // MThd tag.
  buf[pos++] = 0x4d; buf[pos++] = 0x54; buf[pos++] = 0x68; buf[pos++] = 0x64; // "MThd"
  writeU32(buf, pos, 6); pos += 4; // chunk length always 6
  writeU16(buf, pos, 0); pos += 2; // format 0
  writeU16(buf, pos, 1); pos += 2; // 1 track
  writeU16(buf, pos, ppq); pos += 2; // ticks per quarter-note

  // MTrk tag.
  buf[pos++] = 0x4d; buf[pos++] = 0x54; buf[pos++] = 0x72; buf[pos++] = 0x6b; // "MTrk"
  writeU32(buf, pos, trackBytes.length); pos += 4;
  buf.set(trackBytes, pos);

  return buf;
}
