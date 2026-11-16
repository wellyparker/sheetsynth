// SheetSynth — UI controller. The only module that touches the DOM.

import {
  STEPS, TRACK_DEFS, createDefaultState, cloneState,
  parseNote, midiToNote, cellAddress, colLetter,
  serializeState, deserializeState,
  encodeStateToHash, decodeStateFromHash,
  saveToStorage, loadFromStorage,
} from "./state.js";
import { runFormula } from "./formulas.js";
import { AudioEngine } from "./audio.js";
import { PRESETS, getPreset, applyPreset } from "./presets.js";

// ------------------------------------------------------------ state ---

const audio = new AudioEngine();
let state = createDefaultState();
let currentPresetId = "midnight-drive";

function replaceState(next) {
  state.bpm = next.bpm;
  state.swing = next.swing;
  state.volume = next.volume;
  for (let i = 0; i < state.tracks.length; i++) {
    state.tracks[i].muted = next.tracks[i].muted;
    state.tracks[i].solo = next.tracks[i].solo;
    state.tracks[i].cells = next.tracks[i].cells;
  }
}

function loadInitialState() {
  if (window.location.hash) {
    const decoded = decodeStateFromHash(window.location.hash);
    if (decoded.ok) {
      replaceState(decoded.state);
      currentPresetId = "";
      return "Loaded a shared song from the link.";
    }
  }
  const saved = loadFromStorage();
  if (saved.ok) {
    replaceState(saved.state);
    currentPresetId = "";
    return "Restored your last session.";
  }
  const preset = getPreset("midnight-drive");
  applyPreset(state, preset);
  return "Loaded preset: Midnight Drive. Press Play!";
}

// -------------------------------------------------------------- dom ---

const $ = (id) => document.getElementById(id);
const gridEl = $("grid");
const playBtn = $("playBtn");
const bpmRange = $("bpmRange");
const bpmValue = $("bpmValue");
const swingRange = $("swingRange");
const swingValue = $("swingValue");
const volRange = $("volRange");
const volValue = $("volValue");
const presetSelect = $("presetSelect");
const presetDesc = $("presetDesc");
const formulaAddr = $("formulaAddr");
const formulaInput = $("formulaInput");
const statusText = $("statusText");
const stepIndicator = $("stepIndicator");

let saveTimer = null;
function autosave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveToStorage(state), 300);
}

function setStatus(msg, isError = false) {
  statusText.textContent = msg;
  statusText.classList.toggle("error", isError);
}

// ----------------------------------------------------------- render ---

function renderTransport() {
  bpmRange.value = state.bpm;
  bpmValue.value = state.bpm;
  swingRange.value = Math.round(state.swing * 100);
  swingValue.textContent = Math.round(state.swing * 100) + "%";
  volRange.value = Math.round(state.volume * 100);
  volValue.textContent = Math.round(state.volume * 100) + "%";
  presetSelect.value = currentPresetId;
  const preset = currentPresetId ? getPreset(currentPresetId) : null;
  presetDesc.textContent = preset ? preset.description : "";
  formulaAddr.textContent = cellAddress(state.selected.row, state.selected.col);
}

function renderGrid() {
  const { row: selRow, col: selCol } = state.selected;
  let html = '<div class="corner"></div>';
  for (let c = 0; c < STEPS; c++) {
    html += `<div class="col-head${c > 0 && c % 4 === 0 ? " group-start" : ""}" data-col="${c}">${colLetter(c)}</div>`;
  }
  state.tracks.forEach((track, r) => {
    html += `<div class="row-head${track.muted ? " muted" : ""}" style="--tc:${track.color}">
      <span class="swatch"></span>
      <span class="track-name">${r + 1} ${track.name}</span>
      <button class="mini-btn${track.muted ? " active-m" : ""}" data-action="mute" data-row="${r}" title="Mute ${track.name}" aria-label="Mute ${track.name}">M</button>
      <button class="mini-btn${track.solo ? " active-s" : ""}" data-action="solo" data-row="${r}" title="Solo ${track.name}" aria-label="Solo ${track.name}">S</button>
    </div>`;
    for (let c = 0; c < STEPS; c++) {
      const cell = track.cells[c];
      const classes = ["cell"];
      if (cell.on) classes.push("on");
      if (r === selRow && c === selCol) classes.push("selected");
      if (c > 0 && c % 4 === 0) classes.push("group-start");
      const label = cell.on ? (track.type === "melodic" ? (cell.note || "") : "●") : "";
      html += `<div class="${classes.join(" ")}" role="gridcell" data-row="${r}" data-col="${c}" style="--tc:${track.color}" aria-label="${cellAddress(r, c)} ${track.name}${cell.on ? " on" : " off"}">${label}</div>`;
    }
  });
  gridEl.innerHTML = html;
}

function render() {
  renderTransport();
  renderGrid();
}

// ---------------------------------------------------------- playhead ---

let lastStep = -1;
function playheadLoop() {
  const step = audio.currentPlayingStep();
  if (step !== lastStep) {
    gridEl.querySelectorAll(".playing").forEach((el) => el.classList.remove("playing"));
    if (step >= 0) {
      gridEl.querySelectorAll(`[data-col="${step}"]`).forEach((el) => el.classList.add("playing"));
      stepIndicator.textContent = `Step ${step + 1}/16`;
    } else {
      stepIndicator.textContent = audio.playing ? "Step –" : "Stopped";
    }
    lastStep = step;
  }
  requestAnimationFrame(playheadLoop);
}

// --------------------------------------------------------- transport ---

function togglePlay() {
  if (audio.playing) {
    audio.stop();
    playBtn.textContent = "▶ Play";
    playBtn.classList.remove("playing");
    stepIndicator.textContent = "Stopped";
    setStatus("Stopped.");
  } else {
    audio.ensure();
    audio.setVolume(state.volume);
    audio.start(() => state);
    playBtn.textContent = "■ Stop";
    playBtn.classList.add("playing");
    setStatus(`Playing at ${state.bpm} BPM.`);
  }
}

// ---------------------------------------------------------- formulas ---

function applyFormulaInput() {
  const input = formulaInput.value.trim();
  if (!input) return;
  const track = state.tracks[state.selected.row];
  if (input.startsWith("=")) {
    const result = runFormula(track, input);
    if (!result.ok) {
      setStatus(`Formula error: ${result.error}`, true);
      return;
    }
    currentPresetId = "";
    render();
    autosave();
    setStatus(`${track.name}: ${result.message}`);
  } else if (parseNote(input) !== null) {
    const cell = track.cells[state.selected.col];
    if (track.type === "melodic") {
      cell.on = true;
      cell.note = midiToNote(parseNote(input));
      setStatus(`${cellAddress(state.selected.row, state.selected.col)} = ${cell.note}`);
    } else {
      cell.on = !cell.on;
      setStatus(`${cellAddress(state.selected.row, state.selected.col)} ${cell.on ? "on" : "off"}`);
    }
    currentPresetId = "";
    render();
    autosave();
  } else {
    setStatus(`Not a formula or a note: "${input}". Try =euclid(5,16) or C4.`, true);
  }
}

// ------------------------------------------------------------- share ---

function shareLink() {
  const url = window.location.origin + window.location.pathname + "#" + encodeStateToHash(state);
  const done = () => setStatus("Share link copied to clipboard.");
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done).catch(() => fallbackCopy(url, done));
  } else {
    fallbackCopy(url, done);
  }
}

function fallbackCopy(text, done) {
  const ta = document.createElement("textarea");
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    done();
  } catch {
    window.prompt("Copy this link:", text);
  }
  document.body.removeChild(ta);
}

function exportSong() {
  const blob = new Blob([serializeState(state)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "sheetsynth-song.json";
  a.click();
  URL.revokeObjectURL(a.href);
  setStatus("Song exported as JSON.");
}

function importSong(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const result = deserializeState(JSON.parse(reader.result));
      if (!result.ok) {
        setStatus(`Import failed: ${result.error}`, true);
        return;
      }
      replaceState(result.state);
      currentPresetId = "";
      render();
      autosave();
      setStatus(`Imported "${file.name}".`);
    } catch {
      setStatus("Import failed: not a valid SheetSynth JSON file.", true);
    }
  };
  reader.readAsText(file);
}

// ------------------------------------------------------------ events ---

gridEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".mini-btn");
  if (btn) {
    const track = state.tracks[+btn.dataset.row];
    if (btn.dataset.action === "mute") track.muted = !track.muted;
    if (btn.dataset.action === "solo") track.solo = !track.solo;
    render();
    autosave();
    return;
  }
  const cellEl = e.target.closest(".cell");
  if (!cellEl) return;
  const r = +cellEl.dataset.row;
  const c = +cellEl.dataset.col;
  const track = state.tracks[r];
  const cell = track.cells[c];
  state.selected = { row: r, col: c };
  cell.on = !cell.on;
  if (cell.on && track.type === "melodic" && !cell.note) cell.note = track.defaultNote;
  if (!cell.on) cell.note = null;
  currentPresetId = "";
  autosave();
  render();
});

playBtn.addEventListener("click", togglePlay);

bpmRange.addEventListener("input", () => {
  state.bpm = +bpmRange.value;
  bpmValue.value = state.bpm;
  autosave();
});
bpmValue.addEventListener("change", () => {
  state.bpm = Math.min(180, Math.max(60, +bpmValue.value || 112));
  renderTransport();
  autosave();
});
swingRange.addEventListener("input", () => {
  state.swing = +swingRange.value / 100;
  swingValue.textContent = swingRange.value + "%";
  autosave();
});
volRange.addEventListener("input", () => {
  state.volume = +volRange.value / 100;
  volValue.textContent = volRange.value + "%";
  audio.setVolume(state.volume);
  autosave();
});

presetSelect.addEventListener("change", () => {
  const preset = getPreset(presetSelect.value);
  if (!preset) return;
  applyPreset(state, preset);
  currentPresetId = preset.id;
  render();
  autosave();
  setStatus(`Loaded preset: ${preset.name}.`);
});

$("formulaApply").addEventListener("click", applyFormulaInput);
formulaInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") applyFormulaInput();
});

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    formulaInput.value = chip.dataset.formula;
    formulaInput.focus();
  });
});

$("exportBtn").addEventListener("click", exportSong);
$("importBtn").addEventListener("click", () => $("importFile").click());
$("importFile").addEventListener("change", (e) => {
  if (e.target.files[0]) importSong(e.target.files[0]);
  e.target.value = "";
});
$("shareBtn").addEventListener("click", shareLink);
$("clearBtn").addEventListener("click", () => {
  if (!window.confirm("Clear the whole grid?")) return;
  const fresh = createDefaultState();
  state.tracks.forEach((t, i) => { t.cells = fresh.tracks[i].cells; });
  currentPresetId = "";
  render();
  autosave();
  setStatus("Grid cleared.");
});

// ---------------------------------------------------------- keyboard ---

let noteBuffer = "";
let noteBufferTimer = null;

function clearNoteBuffer() {
  noteBuffer = "";
  clearTimeout(noteBufferTimer);
}

document.addEventListener("keydown", (e) => {
  const tag = (document.activeElement && document.activeElement.tagName) || "";
  const inField = ["INPUT", "TEXTAREA", "SELECT"].includes(tag);

  if (e.code === "Space" && !inField && tag !== "BUTTON") {
    e.preventDefault();
    togglePlay();
    return;
  }
  if (inField) return;

  if (e.key.startsWith("Arrow")) {
    e.preventDefault();
    const { row, col } = state.selected;
    if (e.key === "ArrowUp") state.selected.row = Math.max(0, row - 1);
    if (e.key === "ArrowDown") state.selected.row = Math.min(TRACK_DEFS.length - 1, row + 1);
    if (e.key === "ArrowLeft") state.selected.col = Math.max(0, col - 1);
    if (e.key === "ArrowRight") state.selected.col = Math.min(STEPS - 1, col + 1);
    render();
    return;
  }

  if (e.key === "Enter") {
    e.preventDefault();
    formulaInput.focus();
    return;
  }

  // Note typing: accumulate characters until they form a valid note name.
  if (/^[a-gA-G0-9#b]$/.test(e.key) && !e.ctrlKey && !e.metaKey) {
    noteBuffer += e.key;
    clearTimeout(noteBufferTimer);
    noteBufferTimer = setTimeout(clearNoteBuffer, 900);
    const midi = parseNote(noteBuffer);
    if (midi !== null) {
      const track = state.tracks[state.selected.row];
      const cell = track.cells[state.selected.col];
      if (track.type === "melodic") {
        cell.on = true;
        cell.note = midiToNote(midi);
      } else {
        cell.on = !cell.on;
      }
      setStatus(`${cellAddress(state.selected.row, state.selected.col)} = ${track.type === "melodic" ? cell.note : cell.on ? "on" : "off"}`);
      clearNoteBuffer();
      currentPresetId = "";
      render();
      autosave();
    } else if (noteBuffer.length > 3) {
      clearNoteBuffer();
    }
  }
});

// -------------------------------------------------------------- init ---

for (const preset of PRESETS) {
  const opt = document.createElement("option");
  opt.value = preset.id;
  opt.textContent = preset.name;
  presetSelect.appendChild(opt);
}

const initMsg = loadInitialState();
render();
setStatus(initMsg);
requestAnimationFrame(playheadLoop);
