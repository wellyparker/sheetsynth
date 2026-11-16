// SheetSynth — state model, serialization, storage.
// DOM-free: safe to import in Node tests.

export const STEPS = 16;
export const STORAGE_KEY = "sheetsynth-state-v1";
export const STATE_VERSION = 1;

export const TRACK_DEFS = [
  { id: "kick",  name: "KICK",  type: "drum",    color: "#f472b6", defaultNote: null },
  { id: "snare", name: "SNARE", type: "drum",    color: "#fb923c", defaultNote: null },
  { id: "hat",   name: "HAT",   type: "drum",    color: "#facc15", defaultNote: null },
  { id: "bass",  name: "BASS",  type: "melodic", color: "#4ade80", defaultNote: "C2" },
  { id: "lead",  name: "LEAD",  type: "melodic", color: "#22d3ee", defaultNote: "C4" },
  { id: "pluck", name: "PLUCK", type: "melodic", color: "#a78bfa", defaultNote: "C5" },
  { id: "pad",   name: "PAD",   type: "melodic", color: "#60a5fa", defaultNote: "C3" },
  { id: "arp",   name: "ARP",   type: "melodic", color: "#fb7185", defaultNote: "C4" },
];

// ---------------------------------------------------------------- notes ---

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Parse "C4", "C#4", "Db3" -> MIDI number, or null if invalid. */
export function parseNote(str) {
  if (typeof str !== "string") return null;
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(str.trim());
  if (!m) return null;
  const letter = m[1].toUpperCase();
  let semi = SEMITONES[letter];
  if (m[2] === "#") semi += 1;
  if (m[2] === "b") semi -= 1;
  const octave = parseInt(m[3], 10);
  if (octave < 0 || octave > 8) return null;
  const midi = (octave + 1) * 12 + semi;
  return midi >= 0 && midi <= 127 ? midi : null;
}

/** MIDI number -> note name, e.g. 60 -> "C4". */
export function midiToNote(midi) {
  if (!Number.isInteger(midi) || midi < 0 || midi > 127) return null;
  return NOTE_NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
}

/** Note name -> frequency in Hz (A4 = 440), or null if invalid. */
export function noteToFreq(note) {
  const midi = parseNote(note);
  if (midi === null) return null;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Column index -> spreadsheet letter (0 -> "A"). */
export function colLetter(col) {
  return String.fromCharCode(65 + col);
}

/** Cell address, e.g. row 2 col 4 -> "E3". */
export function cellAddress(row, col) {
  return colLetter(col) + (row + 1);
}

// ---------------------------------------------------------------- state ---

export function createEmptyCells() {
  return Array.from({ length: STEPS }, () => ({ on: false, note: null, vel: 0.9 }));
}

export function createTrack(def) {
  return {
    id: def.id,
    name: def.name,
    type: def.type,
    color: def.color,
    defaultNote: def.defaultNote,
    muted: false,
    solo: false,
    volume: 1.0,
    cells: createEmptyCells(),
  };
}

export function createDefaultState() {
  return {
    version: STATE_VERSION,
    bpm: 112,
    swing: 0,
    volume: 0.8,
    selected: { row: 0, col: 0 },
    tracks: TRACK_DEFS.map(createTrack),
  };
}

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

// ---------------------------------------------------------- serialize ---

/** Strip UI-only fields and produce a portable state object. */
export function portableState(state) {
  return {
    version: STATE_VERSION,
    bpm: state.bpm,
    swing: state.swing,
    volume: state.volume,
    tracks: state.tracks.map((t) => ({
      id: t.id,
      muted: !!t.muted,
      solo: !!t.solo,
      volume: typeof t.volume === "number" ? t.volume : 1.0,
      cells: t.cells.map((c) => ({
        on: !!c.on,
        note: c.note,
        vel: typeof c.vel === "number" ? c.vel : 0.9,
      })),
    })),
  };
}

export function serializeState(state) {
  return JSON.stringify(portableState(state));
}

/** Validate + rebuild a full state from parsed JSON. Returns { ok, state?, error? }. */
export function deserializeState(data) {
  try {
    if (!data || typeof data !== "object") return { ok: false, error: "Not a state object" };
    if (!Array.isArray(data.tracks) || data.tracks.length !== TRACK_DEFS.length) {
      return { ok: false, error: `Expected ${TRACK_DEFS.length} tracks` };
    }
    const state = createDefaultState();
    if (typeof data.bpm === "number") state.bpm = Math.min(180, Math.max(60, data.bpm));
    if (typeof data.swing === "number") state.swing = Math.min(0.75, Math.max(0, data.swing));
    if (typeof data.volume === "number") state.volume = Math.min(1, Math.max(0, data.volume));
    for (let i = 0; i < TRACK_DEFS.length; i++) {
      const src = data.tracks[i];
      const dst = state.tracks[i];
      if (!src || !Array.isArray(src.cells) || src.cells.length !== STEPS) {
        return { ok: false, error: `Track ${i + 1} must have ${STEPS} cells` };
      }
      dst.muted = !!src.muted;
      dst.solo = !!src.solo;
      dst.volume = typeof src.volume === "number" ? Math.min(1, Math.max(0, src.volume)) : 1.0;
      for (let s = 0; s < STEPS; s++) {
        const c = src.cells[s] || {};
        const note = typeof c.note === "string" && parseNote(c.note) !== null ? c.note : null;
        dst.cells[s] = {
          on: !!c.on,
          note: dst.type === "melodic" ? note : null,
          vel: typeof c.vel === "number" ? Math.min(1, Math.max(0.1, c.vel)) : 0.9,
        };
      }
    }
    return { ok: true, state };
  } catch (e) {
    return { ok: false, error: String(e && e.message ? e.message : e) };
  }
}

// ------------------------------------------------------------ url hash ---

function toBase64Url(str) {
  const b64 = btoa(unescape(encodeURIComponent(str)));
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str) {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  return decodeURIComponent(escape(atob(padded)));
}

export function encodeStateToHash(state) {
  return "s=" + toBase64Url(serializeState(state));
}

export function decodeStateFromHash(hash) {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!raw.startsWith("s=")) return { ok: false, error: "No state in URL" };
  try {
    const data = JSON.parse(fromBase64Url(raw.slice(2)));
    return deserializeState(data);
  } catch (e) {
    return { ok: false, error: "Could not decode shared link" };
  }
}

// ----------------------------------------------------------- storage ---

function storage() {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function saveToStorage(state) {
  const ls = storage();
  if (!ls) return;
  try {
    ls.setItem(STORAGE_KEY, serializeState(state));
  } catch {
    /* storage full or unavailable — ignore */
  }
}

export function loadFromStorage() {
  const ls = storage();
  if (!ls) return { ok: false, error: "No storage" };
  const raw = ls.getItem(STORAGE_KEY);
  if (!raw) return { ok: false, error: "Nothing saved yet" };
  try {
    return deserializeState(JSON.parse(raw));
  } catch {
    return { ok: false, error: "Saved state is corrupt" };
  }
}
