// SheetSynth — Web Audio synth engine + lookahead scheduler.
// All sound is synthesized live. No audio files, no samples.

import { STEPS, noteToFreq } from "./state.js";

const LOOKAHEAD_SECS = 0.12;
const TICK_MS = 25;

function makeNoiseBuffer(ctx, seconds = 1) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.playing = false;
    this.currentStep = 0;
    this.nextNoteTime = 0;
    this.timerID = null;
    this.stepTimes = []; // [{ step, time }] scheduled recently, for playhead sync
    this.getState = null;
  }

  /** Create the AudioContext lazily (must be called from a user gesture). */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return this.ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 6;
    comp.connect(this.ctx.destination);
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(comp);
    this.noiseBuffer = makeNoiseBuffer(this.ctx);
    return this.ctx;
  }

  setVolume(v) {
    if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
  }

  start(getState) {
    this.ensure();
    this.getState = getState;
    if (this.playing) return;
    this.playing = true;
    this.currentStep = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.06;
    this.stepTimes = [];
    this.timerID = setInterval(() => this.scheduler(), TICK_MS);
  }

  stop() {
    this.playing = false;
    if (this.timerID) clearInterval(this.timerID);
    this.timerID = null;
    this.stepTimes = [];
  }

  stepDuration() {
    const bpm = this.getState ? this.getState().bpm : 112;
    return 60 / bpm / 4; // 16th notes
  }

  scheduler() {
    if (!this.playing) return;
    while (this.nextNoteTime < this.ctx.currentTime + LOOKAHEAD_SECS) {
      const step = this.currentStep;
      let time = this.nextNoteTime;
      const state = this.getState();
      // Swing: delay odd 16th steps.
      if (state && state.swing > 0 && step % 2 === 1) {
        time += state.swing * this.stepDuration() * 0.5;
      }
      this.scheduleStep(step, time);
      this.stepTimes.push({ step, time });
      if (this.stepTimes.length > 64) this.stepTimes.splice(0, this.stepTimes.length - 64);
      this.nextNoteTime += this.stepDuration();
      this.currentStep = (this.currentStep + 1) % STEPS;
    }
  }

  /** The step sounding right now (for the playhead highlight). */
  currentPlayingStep() {
    if (!this.playing || !this.ctx || this.stepTimes.length === 0) return -1;
    const now = this.ctx.currentTime;
    let current = -1;
    for (const entry of this.stepTimes) {
      if (entry.time <= now) current = entry.step;
      else break;
    }
    return current;
  }

  scheduleStep(step, time) {
    const state = this.getState();
    if (!state) return;
    const anySolo = state.tracks.some((t) => t.solo);
    for (const track of state.tracks) {
      if (track.muted) continue;
      if (anySolo && !track.solo) continue;
      const cell = track.cells[step];
      if (!cell || !cell.on) continue;
      this.playVoice(track, cell, time);
    }
  }

  playVoice(track, cell, time) {
    const ctx = this.ctx;
    const trackVol = typeof track.volume === "number" ? track.volume : 1.0;
    const vel = (cell.vel || 0.9) * trackVol;
    switch (track.id) {
      case "kick": this.kick(time, vel); break;
      case "snare": this.snare(time, vel); break;
      case "hat": this.hat(time, vel); break;
      default: {
        const freq = noteToFreq(cell.note || track.defaultNote || "C4");
        if (freq) this.melodic(track.id, freq, time, vel);
        break;
      }
    }
  }

  // ------------------------------------------------------------ drums ---

  kick(time, vel) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(50, time + 0.12);
    gain.gain.setValueAtTime(0.9 * vel, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.25);
    osc.connect(gain).connect(this.master);
    osc.start(time);
    osc.stop(time + 0.3);
  }

  snare(time, vel) {
    const ctx = this.ctx;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1800;
    bp.Q.value = 0.8;
    const ngain = ctx.createGain();
    ngain.gain.setValueAtTime(0.6 * vel, time);
    ngain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
    noise.connect(bp).connect(ngain).connect(this.master);
    noise.start(time);
    noise.stop(time + 0.2);
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = 180;
    const ogain = ctx.createGain();
    ogain.gain.setValueAtTime(0.4 * vel, time);
    ogain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
    osc.connect(ogain).connect(this.master);
    osc.start(time);
    osc.stop(time + 0.12);
  }

  hat(time, vel) {
    const ctx = this.ctx;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 7000;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.35 * vel, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
    noise.connect(hp).connect(gain).connect(this.master);
    noise.start(time);
    noise.stop(time + 0.08);
  }

  // ---------------------------------------------------------- melodic ---

  melodic(voice, freq, time, vel) {
    const ctx = this.ctx;
    const out = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.connect(out).connect(this.master);

    const mkOsc = (type, detune, gainVal, dur, attack = 0.005) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = detune;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, time);
      g.gain.linearRampToValueAtTime(gainVal * vel, time + attack);
      g.gain.exponentialRampToValueAtTime(0.001, time + dur);
      osc.connect(g).connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    };

    switch (voice) {
      case "bass":
        filter.frequency.value = 300;
        mkOsc("sawtooth", 0, 0.55, 0.22);
        break;
      case "lead":
        filter.frequency.value = 2400;
        mkOsc("sawtooth", -6, 0.22, 0.25);
        mkOsc("sawtooth", 6, 0.22, 0.25);
        break;
      case "pluck":
        filter.frequency.value = 3200;
        mkOsc("triangle", 0, 0.5, 0.18);
        break;
      case "pad":
        filter.frequency.value = 900;
        mkOsc("sawtooth", -8, 0.16, 0.9, 0.15);
        mkOsc("sawtooth", 8, 0.16, 0.9, 0.15);
        break;
      case "arp":
        filter.frequency.value = 4000;
        mkOsc("sine", 0, 0.4, 0.15);
        mkOsc("sine", 1200, 0.12, 0.12);
        break;
      default:
        filter.frequency.value = 2000;
        mkOsc("square", 0, 0.25, 0.2);
    }
    out.gain.value = 1;
  }
}
